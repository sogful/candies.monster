const rows = new WeakMap();
const stylesheet = "/assets/static/css/controls/scrollrow.css";
const sizing = window.ResizeObserver && new ResizeObserver(entries => {
    for (const {target} of entries) rows.get(target)?.();
});

function styles() {
    if (document.querySelector(`link[href="${stylesheet}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = stylesheet;
    document.head.append(link);
}

function arrow(direction) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `scrollrowarrow scrollrow${direction} clickable`;
    button.hidden = true;
    const image = document.createElement("img");
    image.src = "/assets/images/buttons/back.png";
    image.alt = "";
    image.draggable = false;
    button.append(image);
    return button;
}

/*//////////////////////////////////////////////////////////////////////*/

export function scrollrow(viewport, {frame, feather = true, axis = "x", wheel = true} = {}) {
    if (rows.has(viewport)) return rows.get(viewport);
    if (!frame) {
        frame = document.createElement("div");
        viewport.before(frame);
        frame.append(viewport);
    }
    styles();
    frame.classList.add("scrollrow");
    frame.classList.toggle("scrollrowfeather", feather);
    viewport.classList.add("scrollrowviewport");
    const previous = arrow("previous");
    const next = arrow("next");
    frame.append(previous, next);

    let vertical = null;
    let attached = false;
    let watching = false;
    let pending = false;
    let drag = null;
    let ignoreclick = false;
    const position = () => vertical ? viewport.scrollTop : viewport.scrollLeft;
    const extent = () => vertical ? viewport.clientHeight : viewport.clientWidth;
    const maximum = () => (vertical ? viewport.scrollHeight : viewport.scrollWidth) - extent();
    const coordinate = event => vertical ? event.clientY : event.clientX;
    const move = value => {
        if (vertical) viewport.scrollTop = value;
        else viewport.scrollLeft = value;
        refresh();
    };

    function refresh() {
        pending = false;
        if (viewport.isConnected) attached = true;
        else if (attached) {
            if (watching) {
                sizing?.unobserve(viewport);
                mutations.disconnect();
                watching = false;
            }
            return;
        }
        if (!watching) {
            sizing?.observe(viewport);
            mutations.observe(viewport, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden"]});
            watching = true;
        }
        const rotated = (typeof axis === "function" ? axis() : axis) === "y";
        if (vertical !== rotated) {
            vertical = rotated;
            frame.classList.toggle("scrollrowvertical", vertical);
            previous.querySelector("img").alt = vertical ? "scroll up" : "scroll left";
            next.querySelector("img").alt = vertical ? "scroll down" : "scroll right";
        }
        const shown = !viewport.hidden && extent() > 0;
        const before = shown && position() > 1;
        const after = shown && maximum() - position() > 1;
        previous.hidden = !before;
        next.hidden = !after;
        frame.classList.toggle("scrollrowbefore", before);
        frame.classList.toggle("scrollrowafter", after);
    }

    function schedule() {
        if (pending) return;
        pending = true;
        queueMicrotask(refresh);
    }
    const mutations = new MutationObserver(schedule);
    rows.set(viewport, refresh);
    viewport.addEventListener("scroll", refresh, {passive: true});
    viewport.addEventListener("load", schedule, true);
    previous.addEventListener("click", () => move(position() - Math.max(36, extent() * 0.65)));
    next.addEventListener("click", () => move(position() + Math.max(36, extent() * 0.65)));
    frame.addEventListener("pointerdown", event => {
        if (event.button !== 0 || maximum() <= 1 || (event.pointerType === "touch" && !event.target.closest(".scrollrowarrow"))) return;
        drag = {id: event.pointerId, coordinate: coordinate(event), position: position(), moved: false};
        ignoreclick = false;
    });
    frame.addEventListener("pointermove", event => {
        if (!drag || event.pointerId !== drag.id) return;
        const distance = coordinate(event) - drag.coordinate;
        if (!drag.moved && Math.abs(distance) < 5) return;
        if (!drag.moved) {
            drag.moved = true;
            if (event.isTrusted) frame.setPointerCapture(event.pointerId);
            frame.classList.add("scrollrowdragging");
        }
        move(drag.position - distance);
        event.preventDefault();
    });
    const release = event => {
        if (drag?.id !== event.pointerId) return;
        ignoreclick = drag.moved;
        drag = null;
        frame.classList.remove("scrollrowdragging");
        if (frame.hasPointerCapture(event.pointerId)) frame.releasePointerCapture(event.pointerId);
    };
    frame.addEventListener("pointerup", release);
    frame.addEventListener("pointercancel", release);
    frame.addEventListener("lostpointercapture", release);
    frame.addEventListener("pointerleave", event => {if (!drag?.moved) release(event)});
    frame.addEventListener("click", event => {
        if (!ignoreclick || !event.detail) return;
        ignoreclick = false;
        event.preventDefault();
        event.stopPropagation();
    }, true);
    if (wheel) frame.addEventListener("wheel", event => {
        if (event.ctrlKey || maximum() <= 1) return;
        const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        const distance = delta * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? extent() : 1);
        const before = position();
        move(before + distance);
        if (position() !== before) event.preventDefault();
    }, {passive: false});
    refresh();
    return refresh;
}
