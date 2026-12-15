import {packagekey, shareheading} from "../links.js";
import {downloadattribute, downloadidentity, orbitdescription, renderdownloads, secondarydownload} from "./downloads.js";
import {hasdownload, resolveiconpath, resolveiconsrcset, resolverawiconpath, resolveversionlabel} from "./load.js";
import {platformbadges, releaseplatform} from "./platforms.js";
import {fittitle} from "../titlefit.js";
import {formatversioncounts} from "../versiontabs.js";
import {loadcataloguedata} from "./data.js";
import {scrollrow} from "/assets/static/js/scrollrow.js";

/*//////////////////////////////////////////////////////////////////////*/

const debugshowleaks = true;
const debugshowapks = false;
const prepared = new WeakMap();
let lastview = null;
let legacyicons = null;
let legacypromise = null;

function packageiconhtml(game, index) {
    const list = game.pkgIconsList;
    const urls = list && (list[index] ?? list[0]);
    if (!urls || urls.length < 2) return "";
    return `<div class="packageiconstrip"><div class="packageicons">${urls.map(url => `<a class="clickable" href="${downloadattribute(resolverawiconpath(url))}" target="_blank" rel="noopener"><img src="${downloadattribute(resolveiconpath(url, iconpixels(32)))}" alt="open original icon" draggable="false" loading="lazy" decoding="async" width="32" height="32"></a>`).join("")}</div></div>`;
}

function iconpixels(size) {
    return Math.min(128, size * (window.devicePixelRatio || 1) * (window.visualViewport?.scale || 1));
}

function versionpixels() {
    return iconpixels(window.innerWidth <= 650 ? 60 : 50);
}

export function isdownloadbuttonvisible(download) {
    if (download.arch && download.size) {
        if (download.url.includes("cdn.candies.monster/leaks/") && !debugshowleaks) return false;
        if (download.url.includes("cdn.candies.monster/apks/") && !debugshowapks && download.kind !== "archive") return false;
    }
    return true;
}

function uniquedownloads(downloads) {
    const seen = new Map();
    for (const download of downloads || []) {
        if (!download?.url) continue;
        const key = downloadidentity(download);
        const urls = download.urls || [download.url];
        if (!seen.has(key)) seen.set(key, {...download, urls: [...urls]});
        else {
            const existing = seen.get(key);
            existing.urls = [...new Set([...existing.urls, ...urls])];
            existing.arch ||= download.arch;
            existing.size ||= download.size;
            for (const field of ["note", "label", "flags"]) {
                const separator = field === "flags" ? " " : "; ";
                existing[field] = Array.from(new Set([existing[field], download[field]].filter(Boolean))).join(separator);
            }
        }
    }
    return Array.from(seen.values());
}

/*//////////////////////////////////////////////////////////////////////*/

export function versionsfor(cache, key) {
    if (!prepared.has(cache)) prepared.set(cache, new Map());
    const packages = prepared.get(cache);
    if (packages.has(key)) return packages.get(key);
    const merged = new Map();
    for (const item of cache.get(key) || []) {
        const version = resolveversionlabel(item.version);
        const normalized = version.toLowerCase();
        if (!merged.has(normalized)) {
            merged.set(normalized, {...item, version});
        } else {
            const existing = merged.get(normalized);
            const oldcount = (existing.downloads || []).length;
            const newcount = (item.downloads || []).length;
            existing.downloads = uniquedownloads([...(existing.downloads || []), ...(item.downloads || [])]);
            existing.changelogs = [...new Set([...(existing.changelogs || []), ...(item.changelogs || [])])];
            existing.changelogmarkdown ||= item.changelogmarkdown;
            existing.zeptoapp ||= item.zeptoapp;
            if (newcount > oldcount) {
                if (item.icon) existing.icon = item.icon;
                if (item.details) existing.details = item.details;
            }
        }
    }
    const versions = Array.from(merged.values()).map(version => {
        const downloads = uniquedownloads(version.downloads).filter(isdownloadbuttonvisible)
            .sort((first, second) => Number(secondarydownload(first)) - Number(secondarydownload(second)));
        return {
            ...version, downloads,
            starred: downloads.some(download => /(?:^|\s)recommended(?:\s|$)/i.test(download.flags || "")),
            recordonly: !version.downloads?.length,
            unavailable: !hasdownload(downloads),
            order: version.version.replace(/^v/i, "").split(".").map(value => parseInt(value) || 0)
        };
    }).filter(version => version.downloads.length || version.recordonly);
    versions.sort((first, second) => {
        for (let index = 0; index < Math.max(first.order.length, second.order.length); index++) {
            const difference = (second.order[index] || 0) - (first.order[index] || 0);
            if (difference) return difference;
        }
        return 0;
    });
    packages.set(key, versions);
    return versions;
}

function loadlegacyicons() {
    if (legacyicons) return Promise.resolve(legacyicons);
    if (!legacypromise) {
        legacypromise = (async () => {
            const response = await fetch("/assets/static/data/versions/legacyicons.json");
            if (!response.ok) throw new Error(`data/legacyicons.json: HTTP ${response.status}`);
            legacyicons = await response.json();
            return legacyicons;
        })().catch(error => {
            console.warn("unable to load legacy version icons?!", error);
            return {};
        }).finally(() => {
            legacypromise = null;
        });
    }
    return legacypromise;
}

function updatelegacyicons(list) {
    if (!legacyicons) return;
    list.querySelectorAll("[data-legacyversion]").forEach(image => {
        const icon = legacyicons[image.dataset.legacyversion];
        if (icon) {
            const size = versionpixels();
            image.srcset = resolveiconsrcset(icon, size);
            image.src = resolveiconpath(icon, size);
            image.closest(".versionicon").href = resolverawiconpath(icon);
        }
    });
}

/*//////////////////////////////////////////////////////////////////////*/

export function packageheader(game, index, pkg, wraptitle = false) {
    const value = key => Array.isArray(game[key]) ? game[key][index] : game[key];
    const header = document.createElement("div");
    header.className = "gameinfo";
    header.dataset.routepackage = packagekey(game, index);
    const name = document.createElement("div");
    name.className = "gamename";
    if (wraptitle) {
        const title = document.createElement("span");
        title.className = "wrappedgametitle";
        title.textContent = value("name");
        name.append(title);
    } else {
        name.append(fittitle(value("name")));
    }
    name.classList.toggle("unknowntitle", name.textContent === "[unknown title]");
    shareheading(name, game, index);
    header.appendChild(name);
    const internal = value("internal");
    if (pkg || internal) {
        const identifier = document.createElement("div");
        identifier.className = "package";
        identifier.textContent = pkg || "";
        if (internal) {
            const alias = document.createElement("span");
            alias.className = "internalname";
            if (pkg) alias.append(" (");
            alias.append(internal);
            if (pkg) alias.append(")");
            identifier.append(alias);
        }
        header.appendChild(identifier);
    }
    const summary = game.available === false ? value("description") : orbitdescription(value("description"), game.circle);
    const evidence = value("evidence");
    const hassource = /^https?:\/\//i.test(evidence || "");
    if (summary || hassource) {
        const description = document.createElement("div");
        description.className = "description";
        description.textContent = summary;
        if (hassource) {
            const source = document.createElement("a");
            source.className = "descriptionsource clickable";
            source.href = evidence;
            source.target = "_blank";
            source.rel = "noopener";
            source.textContent = "(source)";
            if (summary) description.append("\u00a0");
            description.append(source);
        }
        header.appendChild(description);
    }
    const strip = packageiconhtml(game, index);
    if (strip) {
        header.insertAdjacentHTML("beforeend", strip);
        const frame = header.lastElementChild;
        scrollrow(frame.firstElementChild, {frame});
    }
    return header;
}

export function versionpanel(version, legacy, game, index) {
    const panel = document.createElement("div");
    panel.className = "versionpanel";
    const release = game.platform === "other" ? releaseplatform(version.version) : {label: version.version, icons: []};
    panel.classList.toggle("otherrelease", release.icons.length > 0);
    panel.dataset.routepackage = packagekey(game, index);
    panel.dataset.version = version.version;
    panel.classList.toggle("unavailable", version.unavailable);
    const historical = !version.icon && legacy;
    const fallback = Array.isArray(game.icon) ? game.icon[index] : game.icon;
    const source = version.icon || (historical && legacyicons?.[version.version]) || fallback || "unknown/default";
    const pixels = versionpixels();
    const icon = resolveiconpath(source, pixels);
    const srcset = resolveiconsrcset(source, pixels);
    const badges = platformbadges(release.icons);
    const title = downloadattribute(version.version);
    const recommendation = version.starred ? "recommended by Cut the Rope Home" : "";
    const changelog = downloadattribute((version.changelogs || []).join("\n\n"));
    const markdown = downloadattribute(version.changelogmarkdown);
    const date = downloadattribute(version.zeptoapp?.date);
    const size = downloadattribute(version.zeptoapp?.size);
    const label = downloadattribute(release.label);
    const details = orbitdescription(version.details, game.circle);
    panel.innerHTML = `
        <div class="versionidentity" style="--platformbadges:${release.icons.length}">
        <a class="versionicon clickable" href="${downloadattribute(resolverawiconpath(source))}" target="_blank" rel="noopener" aria-haspopup="dialog"
            data-versiontitle="${title}" data-versionrecommendation="${recommendation}" data-versionchangelog="${changelog}"
            data-versionmarkdown="${markdown}" data-versiondate="${date}" data-versionsize="${size}">
            <img src="${icon}" srcset="${srcset}" alt="open original icon for ${title}" draggable="false" loading="lazy" decoding="async" width="60" height="60"${historical ? ` data-legacyversion="${version.version}"` : ""}>
            ${badges}
        </a>
            ${version.starred ? '<span class="versionstar" aria-hidden="true"></span>' : ""}
            <div class="version" style="--versionlength:${release.label.length || 1}">${label}</div>
        </div>
        <div class="versioninfo">
            ${details && !version.downloads.length ? `<div class="details">${downloadattribute(details)}</div>` : ""}
            <div class="versionbuttons">${renderdownloads(version.downloads, version.version, version.details, game)}</div>
        </div>
    `;
    shareheading(panel.querySelector(".versionidentity"), game, index, version.version);
    const content = document.createElement("div");
    content.className = "versioncontent";
    content.dataset.routepackage = panel.dataset.routepackage;
    content.dataset.version = panel.dataset.version;
    content.append(...panel.childNodes);
    panel.appendChild(content);
    return panel;
}

function fitpackagegrid(list, width, rebuild = false) {
    if (!width) return;
    const cell = parseFloat(getComputedStyle(list).getPropertyValue("--versioncell"));
    const columns = Math.max(1, Math.floor(width / cell));
    if (!rebuild && list.style.getPropertyValue("--versioncolumns") === String(columns)) return;
    list.style.setProperty("--versioncolumns", columns);
    for (const section of list.children) {
        if (!section.classList.contains("packagecolumn")) continue;
        const count = Number(section.dataset.versioncount);
        section.style.setProperty("--packagecolumns", Math.max(1, Math.min(columns, count)));
    }
}

const packagegrid = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) fitpackagegrid(target, contentRect.width);
});

function showversions(list) {
    const screen = list.closest(".versionscreen");
    screen.classList.add("active");
    document.querySelector(".backbutton").classList.add("active");
    if (list.classList.contains("multipackage")) fitpackagegrid(list, list.getBoundingClientRect().width, true);
}

function versionempty() {
    const empty = document.createElement("div");
    empty.className = "versionstatus versionempty";
    const image = document.createElement("img");
    image.src = "/assets/images/omnom/404/sad-still.webp";
    image.alt = "";
    image.draggable = false;
    empty.append(image, "no versions available :(");
    return empty;
}

export async function loadversions(packages, game, loadid, cache, iscurrent, showunavailable) {
    if (!iscurrent(loadid)) return;
    const list = document.querySelector("#versionslist");
    const info = document.querySelector("#gameinfo");
    const status = document.querySelector(".detailstatus");
    if (lastview?.game === game && lastview.cache === cache && lastview.showunavailable === showunavailable && lastview.complete) {
        updatelegacyicons(list);
        showversions(list);
        return;
    }
    const view = {game, cache, showunavailable, complete: false};
    lastview = view;
    try {
        await loadcataloguedata();
        if (!iscurrent(loadid)) return;
        const packagelist = Array.isArray(packages) ? packages : [packages];
        const sections = packagelist.map((pkg, index) => {
            const key = Array.isArray(game.verkey) ? game.verkey[index] ?? pkg : index === 0 ? game.verkey ?? pkg : pkg;
            const versions = versionsfor(cache, key).filter(version => showunavailable || !version.unavailable);
            return {pkg, index, versions, target: list};
        }).filter(section => showunavailable || section.versions.length);
        status.textContent = formatversioncounts(sections.length, sections.reduce((count, section) => count + section.versions.length, 0));
        const grouped = sections.length > 1;
        list.classList.toggle("multipackage", grouped);
        if (grouped) packagegrid.observe(list);
        else packagegrid.unobserve(list);
        info.replaceChildren();
        info.dataset.routepackage = packagekey(game, sections[0]?.index);
        info.style.display = grouped ? "none" : "";
        if (sections.length === 1) {
            const {index, pkg} = sections[0];
            const header = packageheader(game, index, pkg);
            info.append(...header.childNodes);
        }
        list.replaceChildren();
        const screen = document.querySelector(".versionscreen");
        const scroll = screen.querySelector(".archivescroll") || screen;
        scroll.scrollTop = 0;
        const fragment = document.createDocumentFragment();
        if (grouped) {
            for (const section of sections) {
                const column = document.createElement("div");
                column.className = "packagecolumn";
                column.dataset.versioncount = section.versions.length;
                column.appendChild(packageheader(game, section.index, section.pkg, section.versions.length === 1));
                section.target = document.createElement("div");
                section.target.className = "packageversions";
                column.appendChild(section.target);
                fragment.appendChild(column);
            }
            list.appendChild(fragment);
        }
        const needslegacy = sections.some(section => section.pkg === "com.zeptolab.ctr.ads" &&
            section.versions.some(version => !version.icon));
        if (needslegacy && !legacyicons) {
            void loadlegacyicons().then(() => {if (iscurrent(loadid)) updatelegacyicons(list)});
        }
        let shown = false;
        for (const section of sections) {
            for (let offset = 0; offset < section.versions.length; offset += 32) {
                if (!iscurrent(loadid)) return;
                const batch = document.createDocumentFragment();
                section.versions.slice(offset, offset + 32).forEach(version => {
                    batch.appendChild(versionpanel(version, section.pkg === "com.zeptolab.ctr.ads", game, section.index));
                });
                section.target.appendChild(batch);
                if (!shown) {
                    showversions(list);
                    shown = true;
                }
                if (offset + 32 < section.versions.length) await new Promise(resolve => setTimeout(resolve, 0));
            }
            if (grouped && !section.versions.length) section.target.appendChild(versionempty());
        }
        if (!iscurrent(loadid)) return;
        if (!grouped && !sections[0]?.versions.length) list.appendChild(versionempty());
        if (!shown) showversions(list);
        view.complete = true;
    } catch (error) {
        if (!iscurrent(loadid)) return;
        console.error("Unable to show game versions", error);
        status.textContent = "";
        const message = document.createElement("div");
        message.className = "versionstatus";
        message.setAttribute("role", "alert");
        message.textContent = "showing versions failed?! please report this to cv";
        list.replaceChildren(message);
        showversions(list);
    }
}
