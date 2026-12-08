const button = document.querySelector(".pageback");
const backsound = button && import("./clicksound.js");
if (button) button.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void backsound.then(({clicksound}) => clicksound(event, true));
    if (button.hasAttribute("data-previewback") && window.parent !== window) {
        const origin = document.body.classList.contains("shareonly") ? "*" : location.origin;
        setTimeout(() => window.parent.postMessage("exitpreview", origin), 150);
        return;
    }
    setTimeout(() => location.assign(button.href), 150);
});
