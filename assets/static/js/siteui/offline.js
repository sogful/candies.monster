const documentpath = "/index.html";
const assettype = /\.(?:avif|css|csv|cur|eot|gif|glb|ico|jpe?g|js|json|mjs|mp3|mp4|ogg|otf|png|svg|ttf|wasm|wav|webm|webp|woff2?|xml|zip)$/i;
const fonttype = /\.(?:eot|otf|ttf|woff2?)$/i;
const datatype = /\.(?:csv|glb|json|wasm|xml|zip)$/i;
const roomaudio = "/assets/audio/ambience.mp3";
const importpattern = /(\b(?:from|import)\s+|\bimport\s*\(\s*)(["'])([^"'\r\n]+)\2/g;
const csspattern = /url\(\s*(["']?)([^"')]+)\1\s*\)|(@import\s+)(["'])([^"']+)\4/g;
const quotepaths = /(["'\x60])((?:\/(?!\/)|\.\.?\/)[^"'\x60\r\n<>\s]*?\.[a-z\d]+)(?=[?"'\x60#])/gi;
const assetattributes = ["src", "poster", "href", "srcset", "data-src", "data-srcset"];
const staticroute = /^\/(?:assets\/|src\/|(?:cards|comics|edit|fonts|leaderboards|merch|music|raw2png|snow|split|versions|xml2json)\/(?:src\/|(?:index|style)\.))/;

function serialized(value) {
    return JSON.stringify(value).replace(/</g, "\\u003c");
}

function fileurl(path) {
    return "files" + path;
}

function relative(from, to) {
    const prefix = from.split("/").slice(0, -1);
    const target = to.split("/");
    while (prefix.length && prefix[0] === target[0]) {
        prefix.shift();
        target.shift();
    }
    return "../".repeat(prefix.length) + target.join("/");
}

function srcset(value, rewrite) {
    if (/^\s*data:/i.test(value)) return value;
    return value.split(",").map(item => item.trim().replace(/^\S+/, rewrite)).join(", ");
}

function containsnode(root) {
    const nodes = [...root.querySelectorAll("*")];
    for (const template of root.querySelectorAll("template")) nodes.push(...containsnode(template.content));
    return nodes;
}

/*//////////////////////////////////////////////////////////////////////*/

async function zipclass() {
    if (window.JSZip) return window.JSZip;
    await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "/assets/static/dependencies/jszip.min.js";
        script.onload = resolve;
        script.onerror = () => reject(new Error("couldn't load the ZIP tools"));
        document.head.append(script);
    });
    return window.JSZip;
}

function base64(bytes) {
    const data = new Uint8Array(bytes);
    const chunks = [];
    for (let index = 0; index < data.length; index += 8192) chunks.push(String.fromCharCode(...data.subarray(index, index + 8192)));
    return btoa(chunks.join(""));
}

/*//////////////////////////////////////////////////////////////////////*/

export async function downloadpage(report = () => {}) {
    const page = new URL(location.href);
    if (!/^https?:$/.test(page.protocol)) throw new Error("open the live page to download a new copy");
    const start = new URL(page.pathname, page.origin);
    const zip = new (await zipclass())();
    const queued = new Map();
    const found = new Map();
    const modules = new Set();
    const pending = [];

    function urlfor(value, base = start) {
        try {return new URL(value.trim(), base)}
        catch {return null}
    }

    function asset(value, base = start, role = "") {
        const url = urlfor(value, base);
        if (!url || url.origin !== page.origin || (url.pathname !== documentpath && !assettype.test(url.pathname)) || url.pathname.startsWith("/preview/") && !url.pathname.startsWith("/preview/src/")) return null;
        const path = url.pathname;
        if (path === documentpath && ["/", documentpath].includes(start.pathname)) return null;
        if (/(?:^|\/)\.[$\w-]|%2f|%5c/i.test(path) || path.endsWith("/siteui/offline.js")) return null;
        if (role === "module") modules.add(path);
        if (!queued.has(path)) {
            queued.set(path, url);
            pending.push(path);
        }
        return url;
    }

    function scriptrefs(source, base) {
        for (const match of source.matchAll(importpattern)) asset(match[3], base, "module");
        for (const match of source.matchAll(quotepaths)) {
            const url = urlfor(match[2], base);
            if (url && (url.pathname === documentpath || staticroute.test(url.pathname))) asset(match[2], base);
        }
    }

    function cssrefs(source, base) {
        for (const match of source.matchAll(csspattern)) {
            const path = match[2] || match[5];
            if (!path.trim().startsWith("#")) asset(path, base);
        }
    }

    report("collecting page files...");
    const source = await fetch(start);
    if (!source.ok) throw new Error("couldn't open the current page");
    const markup = await source.text();
    const template = new DOMParser().parseFromString(markup, "text/html");
    const elements = containsnode(template);
    for (const node of elements) {
        if (node.matches("base,link[rel=modulepreload],link[rel=preconnect],link[rel=dns-prefetch],link[rel=prefetch],link[rel=preload][as=font],link[rel=preload][as=fetch]")) {
            node.remove();
            continue;
        }
        if (node.matches("script")) {
            if (node.hasAttribute("src")) asset(node.getAttribute("src"), start, node.type === "module" ? "module" : "");
            else if (!node.type || node.type === "module") scriptrefs(node.textContent, start);
        }
        if (node.matches("style")) cssrefs(node.textContent, start);
        if (node.hasAttribute("style")) cssrefs(node.getAttribute("style"), start);
        for (const name of assetattributes) {
            if (!node.hasAttribute(name) || name === "href" && !node.matches("link[rel=icon],link[rel=stylesheet],link[rel=preload],image,use")) continue;
            const value = node.getAttribute(name);
            if (name.endsWith("srcset")) srcset(value, path => {asset(path); return path});
            else asset(value);
        }
    }
    for (const entry of performance.getEntriesByType("resource")) asset(entry.name);
    if (start.pathname === "/cards.html") {
        const count = Number(markup.match(/\btotalCards\s*=\s*(\d+)/)?.[1]);
        for (let index = 1; index <= count; index++) {
            for (const quality of ["hq", "lq"]) asset("/assets/images/cards/" + quality + "/card" + index + ".png");
        }
    }
    if (start.pathname === "/comics.html") {
        for (const [name] of markup.matchAll(/\bch\d+p\d+\b/g)) asset("/assets/images/omnom/comics/" + name + ".png");
        asset("/assets/images/omnom/comics/comingnever.png");
    }

    if (page.pathname.startsWith("/versions/")) {
        const root = "/assets/static/data/versions/";
        for (const group of ["", "fangames/", "zeptolab/"]) {
            for (const platform of ["android", "ios", "other"]) asset(root + group + platform + ".csv");
        }
        for (const path of ["downloads.json", "icons.json", "legacyicons.json"]) asset(root + path);
        asset("/assets/images/omnom/omnom.glb");
        asset("/assets/images/omnom/omnom.png");
        asset(roomaudio);
    }

    async function readasset(path) {
        const url = queued.get(path);
        try {
            const response = await fetch(url, {signal: AbortSignal.timeout(20000)});
            if (!response.ok || path !== documentpath && response.headers.get("content-type")?.includes("text/html")) return;
            if (path === documentpath) {
                const source = new DOMParser().parseFromString(await response.text(), "text/html");
                const articles = [...source.querySelectorAll(".documentpage")];
                if (!articles.length) return;
                for (const article of articles) {
                    for (const image of article.querySelectorAll("img[src]")) asset(image.getAttribute("src"), url);
                }
                const text = articles.map(article => article.outerHTML).join("");
                found.set(path, {text, type: "text/html"});
                return;
            }
            const type = response.headers.get("content-type") || "application/octet-stream";
            if (/\.(?:css|js|mjs|json|csv|xml)$/i.test(path)) {
                const text = await response.text();
                found.set(path, {text, type});
                if (/\.css$/i.test(path)) cssrefs(text, url);
                if (/\.m?js$/i.test(path)) scriptrefs(text, url);
                if (datatype.test(path) && !path.endsWith("/levels/bundle.json")) {
                    for (const match of text.matchAll(quotepaths)) {
                        const link = urlfor(match[2], url);
                        if (link && staticroute.test(link.pathname)) asset(match[2], url);
                    }
                }
            } else {
                found.set(path, {bytes: await response.arrayBuffer(), type});
            }
        } catch {}
    }

    async function collect() {
        let completed = 0;
        while (pending.length) {
            const paths = pending.splice(0, 16);
            await Promise.all(paths.map(readasset));
            completed += paths.length;
            if (completed >= 48) {
                report("collecting page files (" + found.size + ")...");
                completed = 0;
            }
        }
    }

    await collect();
    if (page.pathname.startsWith("/music/")) {
        const categories = JSON.parse(found.get("/assets/static/data/music.json")?.text || "[]");
        for (const category of categories) {
            const groups = [category, ...(category.subcategories || [])];
            for (const group of groups) {
                if (group.icon) asset(group.icon);
                for (const track of group.tracks || []) {
                    if (track.path) asset(track.path.startsWith("/") ? track.path : "/assets/audio/music/" + track.path);
                    if (track.background) asset(track.background.startsWith("/") ? track.background : "/assets/images/bgs/" + track.background);
                }
            }
        }
        await collect();
    }
    if (page.pathname.startsWith("/versions/")) {
        const {parsegamescsv} = await import("/versions/src/js/catalogue/load.js");
        const sizes = new Map();
        function icons(path) {
            if (!path || !path.startsWith("/assets/images/")) return;
            const preferred = path.replace(/\/(?:64|128|256)\.webp$/, "/128.webp");
            if (preferred !== path) sizes.set(preferred, path);
            asset(preferred);
        }
        for (const [path, file] of found) {
            if (!path.startsWith("/assets/static/data/versions/") || !path.endsWith(".csv")) continue;
            const {games, versionscache} = parsegamescsv(file.text);
            for (const game of games) {
                for (const icon of [game.icon].flat()) icons(icon);
                for (const group of game.pkgIconsList || []) {
                    for (const icon of group) icons(icon.path || icon);
                }
            }
            for (const versions of versionscache.values()) for (const version of versions) icons(version.icon);
        }
        const buttons = JSON.parse(found.get("/assets/static/data/versions/downloads.json")?.text || "{}");
        const sprites = [buttons.fallback, buttons.symbols, buttons.torrent, ...(buttons.secondary || []),
            ...(buttons.domains || []).map(domain => domain.icon + ".webp"),
            ...(buttons.mirrors || []).map(mirror => mirror.button)];
        for (const sprite of sprites) if (sprite) asset("/assets/images/buttons/download/" + sprite);
        await collect();
        for (const [preferred, original] of sizes) if (!found.has(preferred)) asset(original);
        await collect();
    }

    function rewritecss(text, base, output) {
        return text.replace(csspattern, (original, quote, url, prefix, importquote, importurl) => {
            const value = url || importurl;
            if (value.trim().startsWith("#")) return original;
            const target = urlfor(value, base);
            if (!target || target.origin !== page.origin || !target.pathname || target.protocol !== page.protocol) return original;
            const file = found.get(target.pathname);
            if (!file) return prefix ? prefix + JSON.stringify(target.href) : "url(" + JSON.stringify(target.href) + ")";
            const path = fonttype.test(target.pathname) ? "data:" + file.type + ";base64," + base64(file.bytes) :
                relative(output, fileurl(target.pathname)) + target.hash;
            return prefix ? prefix + JSON.stringify(path) : "url(" + JSON.stringify(path) + ")";
        });
    }

    function translatescript(text, base) {
        return text.replace(importpattern, (full, prefix, quote, value) => {
            const url = urlfor(value, base);
            return url?.origin === page.origin && modules.has(url.pathname) ? prefix + JSON.stringify(page.origin + url.pathname) : full;
        }).replace(/\bimport\.meta\.url\b/g, JSON.stringify(base.href));
    }

    const data = {origin: page.origin, page: start.pathname, search: page.search, hash: page.hash, assets: [], modules: {}, data: {}};

    for (const [path, file] of found) {
        const url = queued.get(path);
        const output = fileurl(path);
        if (/\.css$/i.test(path)) {
            zip.file(output, rewritecss(file.text, url, output));
        } else if (/\.m?js$/i.test(path)) {
            let text = translatescript(file.text, url);
            if (path === "/versions/src/js/catalogue/data.js") text = text.replace(/\blocation\.origin\b/g, JSON.stringify(page.origin));
            if (modules.has(path)) data.modules[path] = text;
            zip.file(output, text);
        } else if (datatype.test(path) || path === documentpath || path === roomaudio) {
            data.data[path] = [file.type, file.text ?? base64(file.bytes), file.text === undefined];
        } else {
            zip.file(output, file.bytes, {compression: "STORE"});
        }
        data.assets.push(path);
    }

    function rewritehtml(value, navigation = false) {
        const target = urlfor(value);
        if (!target || value.startsWith("#") || target.origin !== page.origin) return value;
        if (found.has(target.pathname) && !navigation) return fileurl(target.pathname) + target.hash;
        if (navigation && target.pathname === start.pathname) return (target.search || "") + (target.hash || "#");
        return target.href;
    }

    for (const node of elements) {
        if (!node.parentNode) continue;
        if (node.matches("script[type=module][src]")) {
            const target = urlfor(node.getAttribute("src"));
            if (target?.origin === page.origin && data.modules[target.pathname]) {
                node.removeAttribute("src");
                node.textContent = "import " + serialized(page.origin + target.pathname) + ";";
                continue;
            }
        }
        if (node.matches("script:not([src])") && (!node.type || node.type === "module")) {
            node.textContent = translatescript(node.textContent, start);
        } else if (node.matches("style")) node.textContent = rewritecss(node.textContent, start, "index.html");
        if (node.hasAttribute("style")) node.setAttribute("style", rewritecss(node.getAttribute("style"), start, "index.html"));
        for (const name of assetattributes) {
            const value = node.getAttribute(name);
            if (!value) continue;
            if (name.endsWith("srcset")) node.setAttribute(name, srcset(value, path => rewritehtml(path)));
            else if (!node.matches("link[rel=canonical]")) node.setAttribute(name, rewritehtml(value, node.matches("a,area")));
        }
    }

    const loader = template.createElement("script");
    loader.textContent = "(" + offlineruntime.toString() + ")(" + serialized(data) + ");";
    const charset = template.head.querySelector("meta[charset]");
    if (charset) {
        template.head.prepend(charset);
        charset.after(loader);
    } else template.head.prepend(loader);

    report("packing ZIP...");
    zip.file("index.html", "<!DOCTYPE html>\n" + template.documentElement.outerHTML);
    zip.file("open me.txt", "extract all files, then open index.html in your browser.\r\nlive links still use the internet.\r\n");
    const blob = await zip.generateAsync({type: "blob", compression: "DEFLATE", compressionOptions: {level: 3}}, info => {
        if (info.percent === 100 || info.percent % 5 < 0.15) report("packing ZIP (" + Math.floor(info.percent) + "%)...");
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "candies.monster" + (page.pathname === "/" ? "" : " " + page.pathname.replace(/^\/|\/$/g, "").replace(/[^a-z0-9. -]+/gi, "-").replace(/\.html$/i, "")) + ".zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

/*//////////////////////////////////////////////////////////////////////*/

function offlineruntime(archive) {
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
}
