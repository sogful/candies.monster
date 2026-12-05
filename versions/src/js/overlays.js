import {updateoverlay} from "/assets/static/js/overlays.js";

const active = new Set();

export function setoverlay(element, visible) {
    if (!element) return;
    if (visible) active.add(element);
    else active.delete(element);
    const covered = active.size > 0;
    document.body.classList.toggle("archiveoverlayopen", covered);
    for (const back of document.querySelectorAll(".versionhome, .backbutton")) {
        back.toggleAttribute("inert", covered);
    }
    updateoverlay(element, visible);
}
