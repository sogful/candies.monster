const stylesheet = document.createElement("link");
stylesheet.rel = "stylesheet";
stylesheet.href = "/assets/static/css/buttons.css";
document.head.append(stylesheet);
const tracked = new Set();
const holdassets = new Set();
const selector = ".buttonart, .descbutton, .roundbutton";

function preparehold(classname, source) {
    if (holdassets.has(classname)) return;
    holdassets.add(classname);
    const art = new Image();
    const ready = () => document.documentElement.classList.add(classname);
    if (!art.decode) art.addEventListener("load", ready, {once: true});
    art.src = source;
    if (art.decode) art.decode().then(ready, () => {});
}

function resize(node) {
    const width = node.clientWidth;
    const height = node.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(height / 138, width / 328);
    node.style.setProperty("--buttonvertical", Math.min(48 * scale, height / 2) + "px");
    node.style.setProperty("--buttonhorizontal", Math.min(105 * scale, width / 2) + "px");
}

const sizes = window.ResizeObserver ? new ResizeObserver(entries => {
    for (const entry of entries) resize(entry.target);
}) : null;

function track(node) {
    if (node.matches(".roundbutton")) {
        preparehold("roundholdready", "/assets/images/buttons/emptybuttongold.webp");
        return;
    }
    preparehold("buttonholdready", "/assets/images/buttons/gold.webp");
    if (tracked.has(node)) return;
    tracked.add(node);
    sizes?.observe(node);
    resize(node);
}

function scan(root) {
    if (root.matches?.(selector)) track(root);
    for (const node of root.querySelectorAll(selector)) track(node);
}

new MutationObserver(changes => {
    for (const node of tracked) if (!node.isConnected) {sizes?.unobserve(node); tracked.delete(node)}
    for (const change of changes) for (const node of change.addedNodes) if (node.nodeType === 1) scan(node);
}).observe(document.documentElement, {childList: true, subtree: true});
window.addEventListener("resize", () => {for (const node of tracked) resize(node)}, {passive: true});
scan(document);

/*//////////////////////////////////////////////////////////////////////*/

function iconpress(event) {
    const node = event.target.closest?.("button,a,[role=button]");
    if (!node || node.textContent.trim() || !node.querySelector("img,svg") || node.matches(".leveldownload,.levelsharebutton,.levelplay")) return;
    node.classList.add("iconpress");
}
document.addEventListener("pointerdown", iconpress, {passive: true});
document.addEventListener("focusin", iconpress);
