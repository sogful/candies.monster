import {architecturekey, downloadarchitectures, downloadbutton} from "./downloads.js";
import {releaseplatform, releaseplatformkeys} from "./platforms.js";

/*//////////////////////////////////////////////////////////////////////*/

const units = {
    b: 1,
    kb: 1000, mb: 1000000, gb: 1000000000, tb: 1000000000000,
    kib: 1024, mib: 1048576, gib: 1073741824, tib: 1099511627776
};

const groups = new Set(["android", "ios", "other"]);
const aliases = {macos: "apple", mac: "apple", win: "windows"};

const facts = new WeakMap();

function sizebytes(amount, unit = "mb") {
    const bytes = Number(amount) * units[unit];
    return Number.isFinite(bytes) ? Math.round(bytes) : null;
}

function urlsource(value) {
    try {
        const url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
        return {
            host: url.hostname.toLowerCase().replace(/^www\./, ""),
            path: url.pathname.toLowerCase().replace(/\/$/, ""),
            suffix: (url.search + url.hash).toLowerCase()
        };
    } catch {return null}
}

function downloadfacts(download) {
    if (!facts.has(download)) facts.set(download, {});
    return facts.get(download);
}

function downloadbytes(download) {
    const cached = downloadfacts(download);
    if ("bytes" in cached) return cached.bytes;
    const size = download.size?.trim().match(/^(\d*\.?\d+)\s*([a-z]+)$/i);
    return cached.bytes = size ? sizebytes(size[1], size[2].toLowerCase()) : null;
}

function sizefilter(value) {
    const parsed = value.match(/^(<=|>=|[<>=])?(\d*\.?\d+)([a-z]+)?$/);
    const target = parsed && sizebytes(parsed[2], parsed[3]);
    if (target === null) return () => false;
    const compare = parsed[1] || "=";
    return download => {
        const bytes = downloadbytes(download);
        if (bytes === null) return false;
        if (compare === "<") return bytes < target;
        if (compare === ">") return bytes > target;
        if (compare === "<=") return bytes <= target;
        if (compare === ">=") return bytes >= target;
        return bytes === target;
    };
}

function sourcefilter(value) {
    const icon = /^[\w-]+(?:\.(?:png|webp))?$/i.test(value) ? value.replace(/\.(?:png|webp)$/i, "") : "";
    const requested = urlsource(value);
    return download => {
        const cached = downloadfacts(download);
        if (icon) {
            cached.icon ??= downloadbutton(download).toLowerCase().replace(/\.(?:png|webp)$/i, "");
            if (cached.icon === icon) return true;
        }
        if (!requested) return false;
        cached.urls ??= (download.urls?.length ? download.urls : [download.url]).map(urlsource).filter(Boolean);
        return cached.urls.some(url => {
            if (url.host !== requested.host && !url.host.endsWith("." + requested.host)) return false;
            if (requested.suffix) return url.path === requested.path && url.suffix === requested.suffix;
            return !requested.path || url.path === requested.path || url.path.startsWith(requested.path + "/");
        });
    };
}

export function platformfilter(value) {
    if (groups.has(value)) return "group";
    const system = aliases[value] || value;
    return releaseplatformkeys.has(system) ? system : "";
}

export function releasematches(systems, version) {
    if (!systems.length) return true;
    const {icons} = releaseplatform(version);
    return systems.every(system => icons.includes(system));
}

export function downloadfilter(name, value) {
    if (name === "size") return sizefilter(value);
    if (name === "arch" || name === "architecture") {
        const key = architecturekey(value);
        return download => {
            const cached = downloadfacts(download);
            cached.architectures ??= downloadarchitectures(download.arch);
            return cached.architectures.has(key);
        };
    }
    return sourcefilter(value);
}
