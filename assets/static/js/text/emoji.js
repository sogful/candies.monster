(() => {
    const stylesheet = document.createElement("link");
    stylesheet.rel = "stylesheet";
    stylesheet.href = "/assets/static/css/text/emoji.css";
    document.head.append(stylesheet);
    const excluded = "script,style,textarea,input,select,option,code,pre,svg,math,[contenteditable],.siteemoji,[data-noemoji]";
    const failed = new Set();
    const pending = new Set();
    const imagebases = [
        "https://cdn.jsdelivr.net/gh/jdecked/twemoji@17.0.3/assets/svg/",
        "https://raw.githubusercontent.com/jdecked/twemoji/v17.0.3/assets/svg/"
    ];
    let scheduled = false;
    let parser;
    let names;
    let sprite;
    const svgspace = "http://www.w3.org/2000/svg";
    const sheet = document.createElementNS(svgspace, "svg");
    sheet.setAttribute("class", "twemojisprite");
    sheet.setAttribute("aria-hidden", "true");
    sheet.innerHTML = `
        <filter id="siteemojioutline" x="-20%" y="-20%" width="140%" height="150%" primitiveUnits="objectBoundingBox">
            <feGaussianBlur in="SourceAlpha" stdDeviation=".042"/>
            <feComponentTransfer result="outline">
                <feFuncA type="linear" slope="6.5" intercept="-.47"/>
            </feComponentTransfer>
            <feOffset in="outline" dy=".095" result="shadow"/>
            <feMerge>
                <feMergeNode in="shadow"/>
                <feMergeNode in="outline"/>
                <feMergeNode in="SourceGraphic"/>
            </feMerge>
        </filter>`;

    function spriteicons() {
        sprite ||= fetch("/assets/images/twemoji.svg").then(async response => {
            if (!response.ok) throw new Error("Emoji sprite unavailable");
            const source = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
            if (source.querySelector("parsererror")) throw new Error("Emoji sprite invalid");
            const symbols = [...source.querySelectorAll("symbol[id^='twemoji-']")];
            for (const symbol of symbols) sheet.append(document.importNode(symbol, true));
            return new Set(symbols.map(symbol => symbol.id.slice(8)));
        }).catch(() => new Set());
        return sprite;
    }

    function remoteimage(wrapper, code, emoji) {
        if (failed.has(code)) return;
        const image = document.createElement("img");
        image.className = "siteemojiimage";
        image.alt = emoji;
        image.draggable = false;
        image.decoding = "async";
        image.onload = () => {image.title = wrapper.title; wrapper.replaceChildren(image)};
        let base = 0;
        image.onerror = () => {
            base++;
            if (base < imagebases.length && wrapper.isConnected) image.src = imagebases[base] + code + ".svg";
            else if (base === imagebases.length) failed.add(code);
        };
        image.src = imagebases[base] + code + ".svg";
    }

    function spriteimage(wrapper, code, emoji) {
        spriteicons().then(icons => {
            if (!icons.has(code)) {
                if (wrapper.isConnected) remoteimage(wrapper, code, emoji);
                return;
            }
            const svg = document.createElementNS(svgspace, "svg");
            svg.classList.add("siteemojiimage");
            svg.setAttribute("viewBox", "0 0 36 36");
            svg.setAttribute("role", "img");
            svg.setAttribute("aria-label", emoji);
            svg.title = wrapper.title;
            const use = document.createElementNS(svgspace, "use");
            use.setAttribute("href", "#twemoji-" + code);
            use.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "#twemoji-" + code);
            svg.append(use);
            wrapper.replaceChildren(svg);
        });
    }

    function title(wrapper, emoji) {
        wrapper.title = emoji;
        if (!names) names = fetch("/assets/static/data/emojinames.json").then(response => response.ok ? response.json() : {}).catch(() => ({}));
        names.then(data => {
            const name = data[emoji.replace(/\ufe0f/g, "")];
            if (!name) return;
            wrapper.title = ":" + name + ":";
            const image = wrapper.querySelector("img");
            if (image) image.title = wrapper.title;
        });
    }

    function custom(root) {
        const selector = "img[src*='/emojis/']";
        const images = root.matches(selector) ? [root] : [...root.querySelectorAll(selector)];
        for (const image of images) {
            if (image.title) continue;
            const url = new URL(image.src, location.href);
            if (!["cdn.discordapp.com", "media.discordapp.net"].includes(url.hostname)) continue;
            const name = image.alt.replace(/^:|:$/g, "");
            if (/^[a-z\d_]+$/i.test(name)) image.title = ":" + name + ":";
        }
    }

    function replace(text) {
        if (!text.parentElement || text.parentElement.closest(excluded)) return;
        const original = text.data;
        if (!parser.test(original)) return;
        const fragment = document.createDocumentFragment();
        let cursor = 0;
        parser.replace(original, (emoji, ...argumentslist) => {
            const offset = argumentslist[argumentslist.length - 2];
            fragment.append(document.createTextNode(original.slice(cursor, offset)));
            const code = parser.convert.toCodePoint(emoji.includes("\u200d") ? emoji : emoji.replace(/\ufe0f/g, ""));
            const wrapper = document.createElement("span");
            wrapper.className = "siteemoji";
            wrapper.textContent = emoji;
            title(wrapper, emoji);
            spriteimage(wrapper, code, emoji);
            fragment.append(wrapper);
            cursor = offset + emoji.length;
            return emoji;
        });
        fragment.append(document.createTextNode(original.slice(cursor)));
        text.replaceWith(fragment);
    }

    function render(root = document.body) {
        if (!parser || !root) return;
        if (root.nodeType === Node.TEXT_NODE) {replace(root); return}
        if (root.nodeType !== Node.ELEMENT_NODE || root.closest(excluded)) return;
        custom(root);
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
            acceptNode: text => text.parentElement.closest(excluded) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
        });
        const texts = [];
        while (walker.nextNode()) texts.push(walker.currentNode);
        for (const text of texts) replace(text);
    }

    function flush() {
        scheduled = false;
        const roots = Array.from(pending);
        pending.clear();
        for (const root of roots) {
            if (root.isConnected && !roots.some(parent => parent !== root && parent.contains(root))) render(root);
        }
    }

    function start() {
        parser = window.twemoji;
        if (!parser) return;
        document.body.append(sheet);
        window.siteemoji = render;
        render();
        new MutationObserver(records => {
            for (const record of records) {
                if (record.target.parentElement?.closest(excluded)) continue;
                if (record.type === "characterData") pending.add(record.target);
                else for (const node of record.addedNodes) pending.add(node);
            }
            if (pending.size && !scheduled) {
                scheduled = true;
                queueMicrotask(flush);
            }
        }).observe(document.body, {childList: true, characterData: true, subtree: true});
    }

    const library = document.createElement("script");
    library.src = "/assets/static/dependencies/twemoji.js";
    library.onload = () => {
        if (document.body) start();
        else document.addEventListener("DOMContentLoaded", start, {once: true});
    };
    document.head.append(library);
})();
