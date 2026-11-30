const observer = new ResizeObserver(entries => {
    const labels = new Set(entries.map(({target}) => target.closest(".gametitlefit")));
    for (const label of labels) {
        const text = label.firstElementChild;
        if (!label.isConnected) {
            observer.unobserve(label);
            observer.unobserve(text);
            continue;
        }
        if (!label.clientWidth || !text.offsetWidth) continue;
        const scale = String(Math.min(1, Math.max(0, label.clientWidth - 2) / text.offsetWidth));
        if (text.style.getPropertyValue("--titlescale") !== scale) text.style.setProperty("--titlescale", scale);
    }
});

export function fittitle(value) {
    const label = document.createElement("span");
    label.className = "gametitlefit";
    const text = document.createElement("span");
    text.className = "gametitletext";
    text.textContent = value;
    label.append(text);
    observer.observe(label);
    observer.observe(text);
    return label;
}
