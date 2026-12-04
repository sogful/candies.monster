export function startgamehover(viewport, labels) {
    const tooltip = document.createElement("div");
    tooltip.className = "archivegametooltip";
    tooltip.hidden = true;
    tooltip.setAttribute("aria-hidden", "true");
    tooltip.hidden = true;
    tooltip.setAttribute("aria-hidden", "true");
    const title = tooltip.appendChild(document.createElement("span"));
    labels.appendChild(tooltip);
    let icon = null;
    let scale = 1;

    function position(zoom = scale) {
        scale = zoom;
        if (!icon) return;
        if (!icon.isConnected || icon.hidden) {
            icon = null;
            tooltip.hidden = true;
            return;
        }
        const view = viewport.getBoundingClientRect();
        const box = icon.getBoundingClientRect();
        if (box.right <= view.left || box.left >= view.right || box.bottom >= view.bottom || box.bottom <= view.top) {
            tooltip.hidden = true;
            return;
        }
        const font = Math.max(10, Math.min(56, 14 * scale));
        const x = box.left - view.left + box.width / 2;
        tooltip.style.fontSize = font + "px";
        tooltip.style.left = x + "px";
        tooltip.style.top = (box.bottom - view.top) + "px";
        tooltip.hidden = false;
    }

    viewport.addEventListener("pointerover", event => {
        if (event.pointerType === "touch" || !matchMedia("(hover: hover) and (pointer: fine)").matches ||
            viewport.classList.contains("archivesimple")) return;
        const target = event.target.closest(".gameicon");
        if (!target || target === icon) return;
        const name = target.querySelector("img")?.alt;
        if (!name) return;
        icon = target;
        title.textContent = name;
        position();
    });

    viewport.addEventListener("pointerout", event => {
        if (!icon?.contains(event.target) || icon.contains(event.relatedTarget)) return;
        icon = null;
        tooltip.hidden = true;
    });

    return position;
}
