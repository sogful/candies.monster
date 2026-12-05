export async function findpreset(file, width, height, commonxml) {
    const filename = file.name.toLowerCase();
    const matches = Object.values(commonxml).flatMap(section => {
        const entries = section[filename];
        if (!Array.isArray(entries)) return [];
        return entries.filter(entry => entry.width === width &&
            entry.height === height && entry.size === file.size);
    });
    if (!matches.length || !globalThis.crypto?.subtle) return null;

    const bytes = await file.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
    const layouts = new Set(matches.filter(entry => entry.sha256 === sha256).map(entry => entry.xml));
    return layouts.size === 1 ? layouts.values().next().value : null;
}
