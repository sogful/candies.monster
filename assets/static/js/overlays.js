const selector = [
    ".sitemap", ".buttondrawer", ".dropdownmenu", ".downloadpopup", ".tooltip", ".unsupportednotice",
    ".archivesearchhelp", ".versionbackdrop", ".documentviews", ".levelshare", ".linkpopup", ".drag",
    ".features",
    ".fatal", ".failuredetails", ".editorpage .status", ".mediacontrols", ".mediaplayerror", ".discordmembership"
].join(",");
const watched = new Set();
const manual = new Set();
const masked = new Map();
const shapes = new WeakMap();
const linked = window.CSS?.supports("mask-image", "url(#overlaymask)");
const modalquery = window.CSS?.supports("selector(:modal)") ? "dialog:modal" : "dialog[open]";
const translucency = "rgba(0, 0, 0, 0.5)";
const stylesheet = "/assets/static/css/overlays.css";

let definitions = null;
let sequence = 0;
let frame = 0;
let covering = false;
let scrollaware = false;

/*//////////////////////////////////////////////////////////////////////*/

function measure(element, style = getComputedStyle(element)) {
    if (!element.isConnected || !element.getClientRects().length || style.visibility === "hidden") return null;
    const bounds = element.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    const width = element.offsetWidth || bounds.width;
    const height = element.offsetHeight || bounds.height;
    return {element, bounds, width, height, scalex: bounds.width / width, scaley: bounds.height / height,
        radius: parseFloat(style.borderTopLeftRadius) || 0};
}

function modalroot(element) {
    return element.closest(modalquery);
}

function level(element) {
    for (let node = element; node; node = node.parentElement) {
        const value = getComputedStyle(node).zIndex;
        if (value !== "auto") return Number(value) || 0;
    }
    return 0;
}

function fullscreen(element, z, backdrop = false) {
    return {element, bounds: {left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight},
        level: z, radius: 0, fullscreen: true, backdrop};
}

function foreground(element) {
    const style = getComputedStyle(element);
    if (element.matches("dialog[open]") && modalroot(element) === element) {
        if (getComputedStyle(element, "::backdrop").backgroundColor === translucency) return fullscreen(element, Infinity, true);
    }
    if (style.backgroundColor !== translucency) return null;
    const panel = measure(element, style);
    return panel && {...panel, level: level(element), modal: modalroot(element)};
}

function behind(element, cover) {
    if (element === cover.element || element.contains(cover.element) || cover.element.contains(element)) return false;
    const modal = modalroot(element);
    if (cover.backdrop) {
        if (!modal) return true;
        return Boolean(cover.element.compareDocumentPosition(modal) & Node.DOCUMENT_POSITION_PRECEDING);
    }
    if (modal !== (cover.modal || null)) return false;
    const current = level(element);
    return current < cover.level || current === cover.level &&
        Boolean(cover.element.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING);
}

/*//////////////////////////////////////////////////////////////////////*/

function number(value) {
    return Math.round(value * 1000) / 1000;
}

function svgnode(tag, attributes) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
}

function maskimage(target, covers) {
    const width = number(target.width + 32);
    const height = number(target.height + 32);
    const cutouts = covers.map(cover => ({
        x: number((cover.bounds.left - target.bounds.left) / target.scalex),
        y: number((cover.bounds.top - target.bounds.top) / target.scaley),
        width: number(cover.bounds.width / target.scalex), height: number(cover.bounds.height / target.scaley),
        rx: number(Math.min(cover.radius, cover.bounds.width / 2) / target.scalex),
        ry: number(Math.min(cover.radius, cover.bounds.height / 2) / target.scaley)
    }));
    const key = JSON.stringify([width, height, cutouts]);
    let shape = shapes.get(target.element);
    if (shape?.key === key) return shape.url;
    if (!shape) {
        if (!definitions) {
            definitions = svgnode("svg", {class: "overlaydefinitions", "aria-hidden": "true", focusable: "false"});
            document.body.appendChild(definitions);
        }
        const suffix = ++sequence;
        const cut = svgnode("mask", {id: `overlaycut${suffix}`, maskUnits: "userSpaceOnUse", "mask-type": "luminance"});
        const mask = svgnode("mask", {id: `overlaymask${suffix}`, maskUnits: "userSpaceOnUse", "mask-type": "alpha"});
        const space = svgnode("rect", {fill: "#fff"});
        const holes = svgnode("g", {fill: "#000"});
        const base = svgnode("rect", {fill: "#fff", opacity: "0.25"});
        const outside = svgnode("rect", {fill: "#fff", mask: `url(#overlaycut${suffix})`});
        cut.append(space, holes);
        mask.append(base, outside);
        definitions.append(cut, mask);
        shape = {cut, mask, space, holes, base, outside, url: `url("#overlaymask${suffix}")`};
        shapes.set(target.element, shape);
    }
    for (const node of [shape.cut, shape.mask, shape.space, shape.base, shape.outside]) {
        for (const [name, value] of Object.entries({x: -16, y: -16, width, height})) node.setAttribute(name, value);
    }
    shape.holes.replaceChildren(...cutouts.map(attributes => svgnode("rect", attributes)));
    if (!linked) {
        const image = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="-16 -16 ${width} ${height}"><defs>${shape.cut.outerHTML}</defs>${shape.base.outerHTML}${shape.outside.outerHTML}</svg>`;
        shape.url = `url("data:image/svg+xml,${encodeURIComponent(image)}")`;
    }
    shape.key = key;
    return shape.url;
}

/*//////////////////////////////////////////////////////////////////////*/

function candidate(element, targets, cover) {
    if (element.classList.contains("archiveviewport")) {
        for (const content of element.querySelectorAll(".gamepanels,.archivelabels")) targets.add(content);
    } else if (cover.fullscreen && cover.element === document.documentElement && element.classList.contains("site")) {
        for (const content of element.querySelectorAll(".sidebar,.levelfilters,.levels")) targets.add(content);
    } else if (!element.matches("script,style,link,template,.overlaydefinitions")) targets.add(element);
}

function below(cover) {
    const targets = new Set();
    if (cover.fullscreen) {
        for (const element of document.body.children) candidate(element, targets, cover);
    } else {
        for (let node = cover.element; node && node !== document.body; node = node.parentElement) {
            for (const sibling of node.parentElement.children) {
                if (sibling !== node) candidate(sibling, targets, cover);
            }
        }
    }
    return targets;
}

function intersect(target, cover) {
    return cover.bounds.left < target.bounds.right && cover.bounds.right > target.bounds.left &&
        cover.bounds.top < target.bounds.bottom && cover.bounds.bottom > target.bounds.top;
}

function update() {
    frame = 0;
    const panels = [...new Set([...watched.keys(), ...manual])].filter(element => element.isConnected).map(foreground).filter(Boolean);
    if (document.documentElement.classList.contains("gameloading") &&
        getComputedStyle(document.body, "::after").backgroundColor === translucency) {
        panels.push(fullscreen(document.documentElement, 80));
    }
    covering = panels.length > 0;
    scrollaware = panels.some(panel => !panel.fullscreen && !panel.element.matches(".versionbackdrop,.drag"));
    const changes = new Map();
    const measurements = new Map();
    for (const panel of panels) {
        for (const element of below(panel)) {
            if (panel.element === document.documentElement) {
                if (modalroot(element) || level(element) >= panel.level) continue;
            } else if (!behind(element, panel)) continue;
            if (!measurements.has(element)) {
                const style = getComputedStyle(element);
                measurements.set(element, style.maskImage && style.maskImage !== "none" && !masked.has(element) ? null : measure(element, style));
            }
            const target = measurements.get(element);
            if (!target || !intersect(target, panel)) continue;
            if (!changes.has(element)) changes.set(element, {target, covers: []});
            changes.get(element).covers.push(panel);
        }
    }
    for (const element of masked.keys()) {
        if (changes.has(element)) continue;
        element.classList.remove("overlaymasked", "overlayimage");
        element.style.removeProperty("--overlaymask");
        masked.delete(element);
    }
    for (const [element, {target, covers}] of changes) {
        const image = maskimage(target, covers);
        if (masked.get(element) === image) continue;
        element.style.setProperty("--overlaymask", image);
        element.classList.add("overlaymasked");
        element.classList.toggle("overlayimage", !linked);
        masked.set(element, image);
    }
}

function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
}

const sizing = window.ResizeObserver ? new ResizeObserver(schedule) : null;
const panelchanges = new MutationObserver(schedule);

function syncwatch() {
    panelchanges.disconnect();
    panelchanges.observe(document.documentElement, {attributes: true, attributeFilter: ["class"]});
    panelchanges.observe(document.body, {attributes: true, attributeFilter: ["class"]});
    for (const element of watched.keys()) {
        panelchanges.observe(element, {attributes: true, attributeFilter: ["class", "hidden", "open", "style"], childList: true});
    }
}

function watch(element) {
    if (watched.has(element)) return;
    watched.add(element);
    sizing?.observe(element);
    element.addEventListener("transitionend", schedule);
}

function initialize() {
    if (!document.querySelector("link[href='" + stylesheet + "']")) {
        const style = document.createElement("link");
        style.rel = "stylesheet";
        style.href = stylesheet;
        document.head.append(style);
    }
    for (const element of document.querySelectorAll(selector)) watch(element);
    syncwatch();
    const bodychanges = new MutationObserver(records => {
        let changed = false;
        for (const record of records) {
            for (const node of record.addedNodes) {
                if (node.nodeType !== Node.ELEMENT_NODE) continue;
                const panels = node.matches(selector) ? [node] : node.querySelectorAll(selector);
                for (const panel of panels) {
                    if (watched.has(panel)) continue;
                    watch(panel);
                    changed = true;
                }
            }
            for (const node of record.removedNodes) {
                if (node.nodeType !== Node.ELEMENT_NODE || node.isConnected) continue;
                for (const panel of watched) {
                    if (!node.contains(panel)) continue;
                    watched.delete(panel);
                    sizing?.unobserve(panel);
                    panel.removeEventListener("transitionend", schedule);
                    changed = true;
                }
            }
        }
        if (changed) syncwatch();
        if (changed || covering) schedule();
    });
    bodychanges.observe(document.body, {childList: true});
    for (const container of document.querySelectorAll(".levelcontent,.editorcontent")) {
        bodychanges.observe(container, {childList: true, subtree: true});
    }
    schedule();
}

export function updateoverlay(element, visible) {
    if (visible) {
        manual.add(element);
        sizing?.observe(element);
    } else {
        manual.delete(element);
        if (!watched.has(element)) sizing?.unobserve(element);
    }
    schedule();
}

function onmove() {
    if (covering || manual.size) schedule();
}

document.addEventListener("scroll", () => {
    if (scrollaware) schedule();
}, {capture: true, passive: true});
window.addEventListener("resize", onmove, {passive: true});
window.visualViewport?.addEventListener("resize", onmove, {passive: true});
window.visualViewport?.addEventListener("scroll", onmove, {passive: true});

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, {once: true});
else initialize();
