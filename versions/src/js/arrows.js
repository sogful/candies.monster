import {layers, platformlabels} from "./layers.js";

export function startarrows(viewport, platforms, select, blocked, openroom) {
    const nav = document.querySelector(".archivearrows");
    const buttons = [...nav.querySelectorAll("button")];
    const names = Object.keys(platformlabels);
    let active;
    let swipe;
    let ignoreclickuntil = 0;

    function neighbor(x, y) {
        if (!active) return;
        const column = names.indexOf(active.name) + x;
        const row = layers.findIndex(layer => layer.name === active.layer) + y;
        return platforms.find(platform => platform.layer === layers[row]?.name && platform.name === names[column]);
    }

    function roomarrow(y) {
        return y === 1 && active?.layer === "fangames" && active.name === "ios" &&
            viewport.classList.contains("archivesimple");
    }

    function move(x, y) {
        if (nav.hidden || blocked()) return false;
        const next = neighbor(x, y);
        if (roomarrow(y)) openroom();
        else if (next) select(next);
        else return false;
        return true;
    }

    for (const button of buttons) {
        button.addEventListener("click", () => move(+button.dataset.x || 0, +button.dataset.y || 0));
    }

    viewport.addEventListener("keydown", event => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const x = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
        const y = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
        if ((x || y && !viewport.classList.contains("archivesimple")) && move(x, y)) event.preventDefault();
    });

    viewport.addEventListener("pointerdown", event => {
        ignoreclickuntil = 0;
        if (nav.hidden || blocked() || viewport.classList.contains("archivedefault") || !event.isPrimary ||
            event.button !== 0 || event.target.closest("a,button")) return;
        swipe = {id: event.pointerId, x: event.clientX, y: event.clientY};
    });
    viewport.addEventListener("pointerup", event => {
        if (swipe?.id !== event.pointerId) return;
        const x = event.clientX - swipe.x;
        const y = event.clientY - swipe.y;
        swipe = null;
        if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y) * 1.35 && move(Math.sign(-x), 0)) {
            ignoreclickuntil = performance.now() + 350;
        }
    });
    viewport.addEventListener("pointercancel", () => {swipe = null});
    viewport.addEventListener("pointerleave", () => {swipe = null});
    viewport.addEventListener("click", event => {
        if (performance.now() > ignoreclickuntil) return;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, true);

    return function show(platform, paged) {
        active = platform;
        nav.hidden = !paged;
        if (!paged) return;
        const simple = viewport.classList.contains("archivesimple");
        nav.classList.toggle("archivesimplearrows", simple);
        for (const button of buttons) {
            const y = +button.dataset.y || 0;
            const next = neighbor(+button.dataset.x || 0, y);
            const egg = roomarrow(y);
            button.hidden = !simple && !next;
            button.disabled = !next && !egg;
            button.querySelector("span").textContent = egg ? "???" : next
                ? (button.dataset.y ? layers.find(layer => layer.name === next.layer).label : platformlabels[next.name])
                : "";
        }
    };
}
