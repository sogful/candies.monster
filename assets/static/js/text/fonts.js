(function () {
    const root = document.documentElement;
    const chromium = /(?:Chrome|Chromium|Edg|OPR)\//.test(navigator.userAgent);
    const safari = navigator.userAgent.match(/Version\/(\d+)\.(\d+).*Safari\//);
    const legacy = !window.CSS || !CSS.supports || !CSS.supports("paint-order", "stroke fill") ||
        chromium && !CSS.supports("field-sizing", "content") ||
        !chromium && safari && (Number(safari[1]) < 17 || Number(safari[1]) === 17 && Number(safari[2]) < 4);
    const sheets = new WeakMap();
    const normalized = new WeakMap();
    const rings = new Map();
    const black = /^(?:black|#(?:000|000000|000[\da-f]|000000[\da-f]{2})|rgba?\(\s*0\s*,\s*0\s*,\s*0(?:\s*,\s*[\d.]+)?\s*\))$/i;
    const shadowparts = /,(?![^()]*\))/;
    const shadowlength = /^-?(?:\d*\.\d+|\d+)(?:px|em)$/;
    let pending = false;

    const linkstyle = document.createElement("style");
    linkstyle.className = "linkcolors";
    linkstyle.textContent = ":any-link {-webkit-text-stroke-color: #000}";
    document.head.appendChild(linkstyle);

    /*//////////////////////////////////////////////////////////////////////*/

    function shadows(width, color) {
        const result = [];
        for (const [radius, count] of [[width / 4, 8], [width / 2, 16]]) {
            for (let index = 0; index < count; index++) {
                const angle = index * Math.PI * 2 / count;
                const left = (Math.cos(angle) * radius).toFixed(4);
                const top = (Math.sin(angle) * radius).toFixed(4);
                const horizontal = (Math.cos(angle) * 0.25).toFixed(4);
                const vertical = (Math.sin(angle) * 0.25).toFixed(4);
                result.push(`calc(${left}em - ${horizontal}px) calc(${top}em - ${vertical}px) 0 ${color}`);
            }
        }
        return result;
    }

    function shadowring(style) {
        const stroke = style.getPropertyValue("-webkit-text-stroke-width");
        const color = style.getPropertyValue("-webkit-text-stroke-color");
        const width = parseFloat(stroke);
        if (!(width > 0) || !shadowlength.test(stroke) || !black.test(color) || /\bmonospace\b/i.test(style.fontFamily)) return "";
        const source = style.textShadow;
        if (!source) return "";
        const key = stroke + " " + source;
        if (rings.has(key)) return rings.get(key);
        const parts = source.split(shadowparts).map(shadow => shadow.match(/(?:rgba?\([^()]+\)|[^\s]+)/g) || []);
        const offsets = parts.map(part => part.filter(value => !black.test(value)));
        if (!parts.every((part, index) => part.length === offsets[index].length + 1 &&
            offsets[index].length >= 2 && offsets[index].length <= 3 &&
            offsets[index].every(value => shadowlength.test(value)) &&
            (!offsets[index][2] || parseFloat(offsets[index][2]) === 0))) return "";
        const [left, top] = offsets[0];
        if (parseFloat(top) <= 0) return "";
        const x = offsets.length === 1 ? left : "0px";
        const unit = stroke.endsWith("em") ? "em" : "px";
        const radius = width / 2;
        const height = `calc(${top} - 1px)`;
        const ring = [x + " " + height + " #000"];
        for (let index = 0; index < 8; index++) {
            const angle = index * Math.PI / 4;
            const dx = +(Math.cos(angle) * radius).toFixed(4);
            const dy = +(Math.sin(angle) * radius).toFixed(4);
            const horizontal = dx ? `calc(${x} + ${dx}${unit})` : x;
            const vertical = dy ? `calc(${top} + ${dy}${unit} - 1px)` : height;
            ring.push(horizontal + " " + vertical + " #000");
        }
        const result = ring.join(",");
        rings.set(key, result);
        return result;
    }

    function outline(rule) {
        const style = rule.style;
        if (!legacy) {
            if (normalized.get(rule) !== style.textShadow) {
                const corrected = shadowring(style);
                if (corrected) style.setProperty("text-shadow", corrected, style.getPropertyPriority("text-shadow"));
                normalized.set(rule, style.textShadow);
            }
            return "";
        }
        const stroke = style.getPropertyValue("-webkit-text-stroke-width");
        const width = parseFloat(stroke);
        if (!width || !stroke.endsWith("em")) return "";
        const color = style.getPropertyValue("-webkit-text-stroke-color") || "#000";
        const parts = shadows(width, color);
        const drop = shadowring(style) || style.textShadow;
        if (drop && !/^(none|inherit|initial|unset|revert|revert-layer)$/.test(drop)) parts.push(drop);
        return `${rule.selectorText} {\n` +
            `    paint-order: normal !important; -webkit-text-stroke: 0 !important;\n` +
            `    text-shadow: ${parts.join(",")} !important;\n}`;
    }

    function rules(list) {
        const result = [];
        for (const rule of list) {
            if (rule.styleSheet) {
                try {
                    const content = rules(rule.styleSheet.cssRules);
                    const media = rule.media && rule.media.mediaText;
                    if (content) result.push(media ? "@media " + media + " {\n" + content + "\n}" : content);
                } catch (error) {}
            } else if (rule.cssRules && rule.cssRules.length) {
                const content = rules(rule.cssRules);
                if (content) result.push(`${rule.cssText.slice(0, rule.cssText.indexOf("{"))}{${content}}`);
            } else if (rule.selectorText && rule.style) {
                const content = outline(rule);
                if (content) result.push(content);
            }
        }
        return result.join("\n");
    }

    function refresh() {
        pending = false;
        for (const sheet of document.styleSheets) {
            const owner = sheet.ownerNode;
            if (!owner || owner.classList.contains("fontcompat")) continue;
            let content;
            try {content = rules(sheet.cssRules)} catch (error) {continue}
            const previous = sheets.get(sheet);
            if (previous && previous.content === content) continue;
            if (!content && !previous) continue;
            const node = previous ? previous.node : document.createElement("style");
            node.className = "fontcompat";
            node.media = sheet.media.mediaText;
            node.disabled = sheet.disabled;
            node.textContent = content;
            sheets.set(sheet, {node, content});
            if (!node.parentNode) owner.parentNode.insertBefore(node, owner.nextSibling);
        }
    }

    function schedule() {
        if (pending) return;
        pending = true;
        Promise.resolve().then(refresh);
    }

    /*//////////////////////////////////////////////////////////////////////*/

    if (legacy) root.classList.add("fontlegacy");
    document.head.addEventListener("load", event => {
        if (event.target.matches("link[rel=stylesheet]")) schedule();
    }, true);
    document.addEventListener("DOMContentLoaded", schedule, {once: true});
    refresh();
    new MutationObserver(records => {
        let changed = false;
        for (const record of records) {
            if (record.target.closest && record.target.closest(".fontcompat")) continue;
            for (const node of record.addedNodes) {
                if (node.nodeType !== 1 || node.classList.contains("fontcompat")) continue;
                if (node.matches("style,link[rel=stylesheet]")) changed = true;
            }
            if (record.target.nodeName === "STYLE") changed = true;
        }
        if (changed) schedule();
    }).observe(document.head, {childList: true, subtree: true, characterData: true});

    /*//////////////////////////////////////////////////////////////////////*/

    if (document.fonts) {
        const faces = Array.from(document.fonts).filter(face => face.family.replace(/["']/g, "") === "Good Dog");
        if (faces.some(face => face.status !== "loaded")) {
            root.style.setProperty("--sitefont", "Arial,sans-serif");
            Promise.all(faces.map(face => face.load().catch(() => {}))).then(() => {
                root.style.removeProperty("--sitefont");
            });
        }
    }
})();
