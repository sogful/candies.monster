import {artwork, background, parse} from "/src/js/browser/renderer/data.js";
import {draw, framing} from "/src/js/browser/renderer/draw.js";
import {hintview} from "../hints/hintview.js";
import {levelgame, staticboxcover} from "./levelpicker.js";

const tilewidth = 320;
const tileheight = 480;

function basename(path) {
    return path.split("/").at(-1).toLowerCase();
}

function firstframe(image, path, game) {
    const {width, height} = image;
    const resolution = /_(\d+)_(\d+)\.(?:jpe?g|raw)(?:\.zst)?$/.exec(basename(path));
    if (resolution && (game !== "timetravel" || resolution[1] === "320")) {
        const [w, h] = resolution.slice(1).map(Number);
        if (w <= width && h <= height) return {x: 0, y: 0, w, h};
    }
    if (game === "original" && /\/640x960\/game\//i.test(path) && width >= 770 && height >= 1026) {
        return {x: 1, y: 1, w: 768, h: 1024};
    }
    if (width / height >= 0.58 && width / height <= 0.83) return {x: 0, y: 0, w: width, h: height};
    return null;
}

/*//////////////////////////////////////////////////////////////////////*/

function tiles(image, base, frames, map) {
    const xscale = tilewidth / base.w;
    const yscale = tileheight / base.h;
    const left = Math.min(0, (map.width - tilewidth) / 2);
    const columns = Math.ceil((map.width - left) / tilewidth);
    const rows = Math.ceil(map.height / tileheight);
    const continuations = frames.slice(1).map(frame => {
        const x = (frame.xoffset ?? 0) - (base.xoffset ?? 0);
        const y = (frame.yoffset ?? 0) - (base.yoffset ?? 0);
        return {frame, x, y, across: x > 0 && x + frame.w > base.w, down: y > 0 && y + frame.h > base.h};
    }).filter(({across, down}) => across || down);

    function paint(context, view) {
        const firstcolumn = Math.floor((view.x - left) / tilewidth);
        const firstrow = Math.floor(view.y / tileheight);
        for (let y = firstrow * tileheight; y < view.y + view.height; y += tileheight) {
            for (let x = left + firstcolumn * tilewidth; x < view.x + view.width; x += tilewidth) {
                context.drawImage(image, base.x, base.y, base.w, base.h, x, y, tilewidth, tileheight);
            }
        }
        for (let row = 0; row < rows; row++) {
            for (let column = 0; column < columns; column++) {
                for (const {frame, x, y, across, down} of continuations) {
                    if (across && column === columns - 1 || down && row === rows - 1) continue;
                    context.drawImage(image, frame.x, frame.y, frame.w, frame.h,
                        left + column * tilewidth + x * xscale, row * tileheight + y * yscale, frame.w * xscale, frame.h * yscale);
                }
            }
        }
    }
    return {paint, close: () => image.close()};
}

async function levelbackground(map, box, packageid, boxart) {
    const game = levelgame(packageid);
    try {
        const media = await boxart?.(box, false, map.settings?.background);
        if (media) {
            const {blob, frames, path} = media;
            const image = await createImageBitmap(blob);
            try {
                const base = frames[0] ?? firstframe(image, path, game);
                if (base) return tiles(image, base, frames, map);
            } catch (error) {
                image.close();
                throw error;
            }
            image.close();
        }
    } catch {}
    if (game === "original") {
        return background(`/assets/images/level/box${box}.webp`, map)
            .catch(() => background("/assets/images/level/box1.webp", map).catch(() => null));
    }
    const fallback = staticboxcover(packageid, box);
    return fallback ? background(fallback, map).catch(() => null) : null;
}

/*//////////////////////////////////////////////////////////////////////*/

const pending = new WeakMap();

function element(tag, classname = "", text = "") {
    const node = document.createElement(tag);
    if (classname) node.className = classname;
    if (text) node.textContent = text;
    return node;
}

function limit(value, min, max) {
    return Math.min(max, Math.max(min, value));
}

/*//////////////////////////////////////////////////////////////////////*/

function scene(map, art, image) {
    const bounds = framing(map);
    const scale = Math.min(2, 1800 / Math.max(bounds.width, bounds.height));
    const backing = document.createElement("canvas");
    const width = Math.round(bounds.width * scale);
    const height = Math.round(bounds.height * scale);
    draw(backing, map, art, image, width, height, 1, false, true);
    const projection = Math.min(width / bounds.width, height / bounds.height);
    const canvas = element("canvas", "pkglevelcanvas");
    canvas.width = Math.ceil(map.width * projection);
    canvas.height = Math.ceil(map.height * projection);
    canvas.getContext("2d").drawImage(backing, -bounds.x * projection, -bounds.y * projection,
        map.width * projection, map.height * projection, 0, 0, canvas.width, canvas.height);
    return canvas;
}

function levelcamera(viewport, stage) {
    const pointers = new Map();
    let x = 0;
    let y = 0;
    let scale = 1;

    function render() {
        stage.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    }

    function zoom(factor, clientx, clienty) {
        const bounds = viewport.getBoundingClientRect();
        const anchorx = clientx - bounds.left - bounds.width / 2;
        const anchory = clienty - bounds.top - bounds.height / 2;
        const next = limit(scale * factor, 0.25, 8);
        x = anchorx - (anchorx - x) * next / scale;
        y = anchory - (anchory - y) * next / scale;
        scale = next;
    }

    viewport.addEventListener("wheel", event => {
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1;
        zoom(Math.exp(-limit(event.deltaY * unit, -300, 300) / 450), event.clientX, event.clientY);
        render();
    }, {passive: false});

    viewport.addEventListener("pointerdown", event => {
        if (event.defaultPrevented || event.button || pointers.size >= 2) return;
        pointers.set(event.pointerId, {x: event.clientX, y: event.clientY});
        viewport.setPointerCapture(event.pointerId);
        viewport.classList.add("levelpanning");
    });

    viewport.addEventListener("pointermove", event => {
        const previous = pointers.get(event.pointerId);
        if (!previous) return;
        const point = {x: event.clientX, y: event.clientY};
        const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
        if (other) {
            const before = Math.hypot(previous.x - other.x, previous.y - other.y);
            const after = Math.hypot(point.x - other.x, point.y - other.y);
            if (before > 1 && after > 1) zoom(after / before, (previous.x + other.x) / 2, (previous.y + other.y) / 2);
        }
        const count = other ? 2 : 1;
        x += (point.x - previous.x) / count;
        y += (point.y - previous.y) / count;
        pointers.set(event.pointerId, point);
        render();
    });

    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
        viewport.addEventListener(name, event => {
            pointers.delete(event.pointerId);
            if (!pointers.size) viewport.classList.remove("levelpanning");
        });
    }

    viewport.addEventListener("dblclick", () => {
        x = y = 0;
        scale = 1;
        render();
    });
}

export function clearlevel(container) {
    pending.get(container)?.stophint?.();
    pending.delete(container);
    container.replaceChildren();
}

export async function renderlevel(container, {xml, box = 1, packageid, boxart, replays = []}) {
    clearlevel(container);
    const current = {};
    pending.set(container, current);
    const map = {...parse(xml), box};
    const backdrop = await levelbackground(map, box, packageid, boxart);
    try {
        const art = await artwork("normal");
        if (pending.get(container) !== current) return;
        const root = element("div", "pkglevelview");
        const holder = element("div", "pkglevelholder");
        const stage = element("div", "pkglevelstage");
        stage.style.setProperty("--levelratio", map.width / map.height);
        const canvas = scene(map, art, backdrop?.paint ?? backdrop);
        stage.append(canvas);
        holder.append(stage);
        root.append(holder);
        current.stophint = hintview(root, stage, canvas, map, replays);
        levelcamera(holder, stage);
        container.replaceChildren(root);
    } finally {
        backdrop?.close?.();
    }
}
