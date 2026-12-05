(() => {
    const archive = window.cdmarchivedata;
    delete window.cdmarchivedata;
    window.cdmoffline = true;
    document.documentElement.classList.add("cdmoffline");

    if (!location.search && !location.hash && (archive.search || archive.hash)) {
        try {history.replaceState(null, "", "index.html" + archive.search + archive.hash)}
        catch {location.replace("index.html" + archive.search + archive.hash)}
    }
    const page = new URL(archive.page, archive.origin);
    const folder = new URL("./", location.href);
    const networkfetch = window.fetch.bind(window);
    const attrs = ["src", "poster", "href", "srcset", "data-src", "data-srcset"];
    const assets = new Set(archive.assets);
    const songpaths = [...assets].filter(path => path.startsWith("/assets/audio/music/"));
    const iconpaths = [...assets].filter(path => path.startsWith("/assets/images/icons/") && /\/(?:64|128|256)\.webp$/.test(path));
    const songs = new Map(songpaths.map(path => [path.replace(/\.[^/]+$/, ""), path]));
    const icons = new Map(iconpaths.map(path => [path.replace(/\/(?:64|128|256)\.webp$/, ""), path]));
    const virtual = path => archive.origin + path;
    const online = value => {
        const text = String(value);
        try {
            if (text.startsWith(folder.href + "files/")) return new URL("/" + text.slice(folder.href.length + 6), page);
            if (text.startsWith("files/")) return new URL("/" + text.slice(6), page);
            return new URL(text, page);
        } catch {return null}
    };

    function bytesencoded(text) {
        const decoded = atob(text);
        const output = new Uint8Array(decoded.length);
        for (let index = 0; index < decoded.length; index++) output[index] = decoded.charCodeAt(index);
        return output;
    }

    const moduleurls = {};
    for (const [path, text] of Object.entries(archive.modules)) {
        moduleurls[virtual(path)] = URL.createObjectURL(new Blob([text], {type: "text/javascript"}));
    }
    const imports = document.createElement("script");
    imports.type = "importmap";
    imports.textContent = JSON.stringify({imports: moduleurls});
    document.head.append(imports);

    /*//////////////////////////////////////////////////////////////////////*/

    window.fetch = (input, options) => {
        const url = online(input instanceof Request ? input.url : input);
        if (url?.origin !== archive.origin) return networkfetch(input, options);
        const method = options?.method || input?.method || "GET";
        if (method === "GET") {
            const entry = archive.data[url.pathname];
            if (entry) return Promise.resolve(new Response(entry[2] ? bytesencoded(entry[1]) : entry[1], {headers: {"content-type": entry[0]}}));
        }
        if (url.pathname === "/offline/status") return Promise.resolve(new Response(JSON.stringify({offline: !navigator.onLine})));
        return networkfetch(input instanceof Request ? new Request(url, input) : url, options);
    };

    /*//////////////////////////////////////////////////////////////////////*/

    function asset(value, navigation = false) {
        if (!value || /^(?:#|blob:|data:|file:|mailto:|tel:|javascript:)/i.test(value) || value.startsWith("files/")) return value;
        const url = online(value);
        if (url?.origin !== archive.origin) return value;
        if (navigation && url.pathname === page.pathname) return (url.search || "") + (url.hash || "#");
        const local = assets.has(url.pathname) ? url.pathname : songs.get(url.pathname.replace(/\.[^/]+$/, "")) ||
            icons.get(url.pathname.replace(/\/(?:64|128|256)\.webp$/, ""));
        if (local && !archive.data[local]) return new URL("files" + local + url.hash, folder).href;
        return url.href;
    }

    function assetset(value) {
        if (/^\s*data:/i.test(value)) return value;
        return value.split(",").map(item => item.trim().replace(/^\S+/, path => asset(path))).join(", ");
    }

    function cssvalue(value) {
        return value.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (whole, quote, url) => "url(" + JSON.stringify(asset(url)) + ")");
    }

    function mapped(element, key, value) {
        if (key === "style") return cssvalue(value);
        if (key.endsWith("srcset")) return assetset(value);
        return asset(value, key === "href" && element.matches("a,area"));
    }

    const setattribute = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (key, value) {
        return setattribute.call(this, key, attrs.includes(key) || key === "style" ? mapped(this, key, String(value)) : value);
    };

    const sources = [
        [HTMLImageElement, ["src", "srcset"]],
        [HTMLMediaElement, ["src"]],
        [HTMLVideoElement, ["poster"]],
        [HTMLScriptElement, ["src"]],
        [HTMLSourceElement, ["src", "srcset"]],
        [HTMLLinkElement, ["href"]],
        [HTMLAnchorElement, ["href"]],
        [HTMLIFrameElement, ["src"]]
    ];
    for (const [type, keys] of sources) {
        for (const key of keys) {
            const property = Object.getOwnPropertyDescriptor(type.prototype, key);
            if (!property?.configurable || !property.set) continue;
            Object.defineProperty(type.prototype, key, {
                ...property,
                set(value) {property.set.call(this, mapped(this, key, String(value)))}
            });
        }
    }

    const setstyle = CSSStyleDeclaration.prototype.setProperty;
    CSSStyleDeclaration.prototype.setProperty = function (name, value, priority) {
        return setstyle.call(this, name, value == null ? value : cssvalue(String(value)), priority);
    };

    for (const key of ["background", "backgroundImage", "mask", "maskImage", "webkitMaskImage", "cursor", "cssText"]) {
        const type = [CSSStyleDeclaration, window.CSSStyleProperties].find(candidate => Object.hasOwn(candidate?.prototype || {}, key));
        const property = type && Object.getOwnPropertyDescriptor(type.prototype, key);
        if (!property?.configurable || !property.set) continue;
        Object.defineProperty(type.prototype, key, {
            ...property,
            set(value) {property.set.call(this, value == null ? value : cssvalue(String(value)))}
        });
    }

    const selector = "[src],[srcset],[poster],[data-src],[data-srcset],[href],[style],style";
    function scan(element) {
        if (element.matches("style")) {
            const text = cssvalue(element.textContent);
            if (text !== element.textContent) element.textContent = text;
        }
        for (const key of [...attrs, "style"]) {
            const value = element.getAttribute(key);
            if (value === null) continue;
            const result = mapped(element, key, value);
            if (result !== value) setattribute.call(element, key, result);
        }
    }

    const observer = new MutationObserver(changes => {
        for (const change of changes) {
            if (change.type === "attributes") scan(change.target);
            if (change.target instanceof Element && change.target.matches("style")) scan(change.target);
            for (const node of change.addedNodes) {
                if (!(node instanceof Element)) continue;
                if (node.matches(selector)) scan(node);
                for (const child of node.querySelectorAll(selector)) scan(child);
            }
        }
    });
    observer.observe(document.documentElement, {childList: true, subtree: true, attributes: true, attributeFilter: [...attrs, "style"]});
})();
