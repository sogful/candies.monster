import {updateoverlay} from "/assets/static/js/overlays.js";

const active = new Set();

export function setoverlay(element, visible) {
    if (!element) return;
    if (visible) active.add(element);
    else active.delete(element);
    document.body.classList.toggle("archiveoverlayopen", active.size > 0);
    updateoverlay(element, visible);
}
