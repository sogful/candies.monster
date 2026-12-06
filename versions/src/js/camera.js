const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function startcamera(viewport, onview, blocked) {
    const canvas = viewport.querySelector(".archivecanvas");
    const art = document.querySelector(".archiveart");
    const hint = document.querySelector(".archivegesture");
    const pointers = new Map();
    const limit = 4;
    let x = 0;
    let y = 0;
    let scale = 1;
    let surface;
    let bounds;
    let centerx = 0;
    let centery = 0;
    let frame = 0;
    let gesture = false;
    let moved = false;
    let ignoreclickuntil = 0;
    let hinttimer = 0;
    let viewportbounds;
    let worldwidth;
    let worldheight;
    let artwidth;
    let artheight;
    let map;
    let simple;

    function measure() {
        viewportbounds = viewport.getBoundingClientRect();
        worldwidth = canvas.offsetWidth;
        worldheight = canvas.offsetHeight;
        map = viewport.classList.contains("archivemap");
        simple = viewport.classList.contains("archivesimple");
        artwidth = map ? art.parentElement.clientWidth : viewportbounds.width;
        artheight = map ? art.parentElement.clientHeight : viewportbounds.height;
        if (surface) {
            const panel = surface.parentElement;
            const left = centerx - panel.offsetWidth / 2 + surface.offsetLeft;
            const top = centery - panel.offsetHeight / 2 + surface.offsetTop - panel.scrollTop;
            surface.style.transformOrigin = `${centerx - left}px ${centery - top}px`;
            bounds = {left: centerx, right: centerx, top: centery, bottom: centery};
            for (const icon of surface.querySelectorAll(".gameicon:not([hidden])")) {
                const x = left + icon.offsetLeft;
                const y = top + icon.offsetTop;
                bounds.left = Math.min(bounds.left, x);
                bounds.right = Math.max(bounds.right, x + icon.offsetWidth);
                bounds.top = Math.min(bounds.top, y);
                bounds.bottom = Math.max(bounds.bottom, y + icon.offsetHeight);
            }
        }
    }
    measure();

    const minimum = () => Math.min(limit, Math.max(artwidth / worldwidth, artheight / worldheight));
    const zoomscale = value => surface ? clamp(value, 0.125, 16) : clamp(value, minimum(), limit);
    const fit = (value, span, size, artspan) => clamp(value, span / 2, Math.max(span / 2, size - artspan + span / 2));

    function paint() {
        frame = 0;
        const {width, height} = viewportbounds;
        const canvasscale = surface ? 1 : scale;
        const paintwidth = simple ? art.parentElement.clientWidth : width;
        const paintheight = simple ? art.parentElement.clientHeight : height;
        const transform = "translate(" + (paintwidth / 2 - (surface ? centerx : x * scale)) + "px,"
            + (paintheight / 2 - (surface ? centery : y * scale)) + "px) scale(" + canvasscale + ")";
        canvas.style.transform = transform;
        if (map) art.style.transform = transform;
        if (surface) {
            surface.style.transform = `translate(${(centerx - x) * scale}px,${(centery - y) * scale}px) scale(${scale})`;
        }
        const changed = moved;
        moved = false;
        onview({x, y, scale, width, height}, changed);
    }

    function move(nextx, nexty, nextscale, user = false) {
        scale = zoomscale(nextscale);
        const width = viewportbounds.width / scale;
        const height = viewportbounds.height / scale;
        x = surface ? clamp(nextx, bounds.left - width, bounds.right + width) : fit(nextx, width, worldwidth, artwidth / scale);
        y = surface ? clamp(nexty, bounds.top - height, bounds.bottom + height) : fit(nexty, height, worldheight, artheight / scale);
        moved ||= user;
        if (!frame) frame = requestAnimationFrame(paint);
    }

    function zoom(nextscale, fromx = 0, fromy = 0, tox = fromx, toy = fromy) {
        const target = zoomscale(nextscale);
        if (target !== scale && !surface) dismisshint();
        move(x + fromx / scale - tox / target, y + fromy / scale - toy / target, target, true);
    }

    function dismisshint() {
        if (!hinttimer) hinttimer = setTimeout(() => {hint.hidden = true}, 1000);
    }

    function relative(clientx, clienty) {
        const {left, top, width, height} = viewportbounds;
        return [clientx - left - width / 2, clienty - top - height / 2];
    }

    viewport.addEventListener("wheel", event => {
        if (blocked()) return;
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewportbounds.height : 1;
        const dx = event.deltaX * unit;
        const dy = event.deltaY * unit;
        if (surface || event.ctrlKey || event.metaKey) {
            zoom(scale * Math.exp(-dy * 0.002), ...relative(event.clientX, event.clientY));
        } else {
            move(x + (event.shiftKey && !dx ? dy : dx) / scale,
                y + (event.shiftKey && !dx ? 0 : dy) / scale, scale, true);
        }
    }, {passive: false});

    const point = event => ({x: event.clientX, y: event.clientY});
    const distance = (first, second) => Math.hypot(first.x - second.x, first.y - second.y);
    const middle = (first, second) => relative((first.x + second.x) / 2, (first.y + second.y) / 2);

    function capture() {
        gesture = true;
        viewport.classList.add("dragging");
        for (const id of pointers.keys()) {
            if (!viewport.hasPointerCapture(id)) viewport.setPointerCapture(id);
        }
    }

    viewport.addEventListener("pointerdown", event => {
        if (blocked() || event.button !== 0 || pointers.size >= 2 || event.target.closest("button, a")) return;
        const start = point(event);
        if (!pointers.size) ignoreclickuntil = 0;
        pointers.set(event.pointerId, {start, last: start});
        if (pointers.size === 2) capture();
    });

    viewport.addEventListener("pointermove", event => {
        const pointer = pointers.get(event.pointerId);
        if (!pointer || blocked()) return;
        const next = point(event);
        const previous = pointer.last;
        pointer.last = next;
        if (!gesture) {
            if (distance(next, pointer.start) < 6) return;
            capture();
        }
        if (!surface) dismisshint();
        if (pointers.size === 2) {
            const other = [...pointers.values()].find(item => item !== pointer).last;
            const ratio = distance(next, other) / Math.max(1, distance(previous, other));
            zoom(scale * ratio, ...middle(previous, other), ...middle(next, other));
        } else {
            move(x - (next.x - previous.x) / scale, y - (next.y - previous.y) / scale, scale, true);
        }
    });

    function release(event) {
        if (!pointers.delete(event.pointerId)) return;
        if (gesture && event.type === "pointerup") ignoreclickuntil = performance.now() + 400;
        if (!pointers.size) {
            gesture = false;
            viewport.classList.remove("dragging");
        }
    }
    for (const event of ["pointerup", "pointercancel"]) viewport.addEventListener(event, release);
    viewport.addEventListener("lostpointercapture", event => {if (event.target === viewport) release(event)});
    viewport.addEventListener("pointerleave", event => {if (!gesture) release(event)});
    viewport.addEventListener("click", event => {
        if (performance.now() > ignoreclickuntil) return;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, true);

    viewport.addEventListener("keydown", event => {
        if (blocked() || event.altKey || event.ctrlKey || event.metaKey) return;
        const dx = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
        const dy = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
        if (surface && (dx || dy)) return;
        if (dx || dy) move(x + dx * viewportbounds.width * 0.35 / scale,
            y + dy * viewportbounds.height * 0.35 / scale, scale, true);
        else if (["+", "=", "-", "0"].includes(event.key)) {
            zoom(event.key === "0" ? 1 : scale * (event.key === "-" ? 0.8 : 1.25));
        } else return;
        event.preventDefault();
    });

    return {
        focus(left, top, nextsurface, keepscale = false) {
            if (surface && surface !== nextsurface) {
                surface.style.removeProperty("transform");
                surface.style.removeProperty("transform-origin");
            }
            surface = nextsurface;
            centerx = left;
            centery = top;
            measure();
            move(left, top, keepscale ? scale : 1);
        },
        reflow(dx = 0, dy = 0, keepposition = false) {
            centerx += dx;
            centery += dy;
            measure();
            if (keepposition) {
                x += dx;
                y += dy;
            } else {
                move(x + dx, y + dy, scale);
            }
            cancelAnimationFrame(frame);
            paint();
        },
        get scale() {return scale}
    };
}
