import {clicksound} from "../../../assets/static/js/clicksound.js";
import {parsegamescsv, hasdownload, resolveiconpath} from "./catalogue/load.js";
import {loadcataloguedata} from "./catalogue/data.js";
import {isdownloadbuttonvisible, loadversions} from "./catalogue/versions.js";
import {gameplatformicons, platformbadges} from "./catalogue/platforms.js";
import {orbits, fangameorbits, packorbits} from "./packing.js";
import {downloadflags} from "./catalogue.js";
import {updatecounts} from "./counts.js";
import {startsearch} from "./search.js";
import {gamecluster, relatedgametabs, updateversiontabs, versionscroller} from "./versiontabs.js";
import {expandroute, preparekeys, packagekey, gameroute, readhash, revealroute, startlinks} from "./links.js";
import {startlayers} from "./layers.js";
import {startcamera} from "./camera.js";
import {startsettings} from "./settings.js";
import {startinfo} from "./info.js";
import {startarrows} from "./arrows.js";
import {startroom} from "./room.js";
import {fittitle} from "./titlefit.js";
import {startgamehover} from "./gamehover.js";
import "/assets/static/js/images/favicon.js";
import "./quality.js";

/*//////////////////////////////////////////////////////////////////////*/

const platforms = startlayers();
const room = startroom(platforms.find(platform => platform.layer === "fangames" && platform.name === "ios").screen);
const viewport = document.querySelector(".archiveviewport");
const labels = viewport.querySelector(".archivelabels");
const positionhover = startgamehover(viewport, labels);
const info = startinfo((open, write) => {
    if (open) {
        for (const platform of platforms) {
            if (!platform.games) void fetchplatform(platform);
        }
    }
    if (write) links.write({...readhash(), info: open});
});
const roomdialog = document.querySelector(".secretroom");
const settings = startsettings(applysettings);
applysettingclasses();
const camera = startcamera(viewport, updateview, () => settings.layout === "simple" || blocked());
const showarrows = startarrows(viewport, platforms, platform => {
    activateplatform(platform, true, true, Boolean(search?.shown || currentgame));
    if (search?.shown) void search.scenechange();
    else if (!currentgame) links.write({platform: platform.name, layer: platform.layer});
}, blocked, () => {
    room.prepare();
    const route = {platform: "ios", layer: "fangames", room: true};
    links.write(route);
    void restoreview(route);
});
const elements = new WeakMap();
const landing = platforms.find(platform => platform.layer === "omnom" && platform.name === "android");
let activeplatform = landing;
let currentgame = null;
let currentloadid = 0;
let resizeframe = 0;
let navigation = 0;
let iconstimer = 0;
let previousscale = 1;
let latestview = null;
let positions = new Map();
let heading = null;
let search = null;
let detailtabs = new Map();
let detailanchor = null;
const detailchoices = new Map();
const detailscreen = document.querySelector(".versionscreen");
const detailbuttons = [...detailscreen.querySelectorAll(".detailplatforms .searchplatform")];
const clusterbuttons = detailscreen.querySelector(".detailclusters");
versionscroller(detailscreen);

document.body.classList.add("archivepage");
document.querySelector(".loading")?.remove();

function getplatform(layer, name) {
    return platforms.find(platform => platform.layer === layer && platform.name === name) || landing;
}

function platformstatus(platform, failed = false) {
    const status = document.createElement("div");
    status.className = "platformstatus";
    const message = document.createElement("p");
    message.setAttribute("role", failed ? "alert" : "status");
    // message.textContent = failed ? `Unable to load ${platform.label} games.` : `Loading ${platform.label} games...`;
    status.appendChild(message);
    if (failed) {
        const retry = document.createElement("button");
        retry.className = "retryplatform clickable";
        retry.type = "button";
        retry.dataset.platform = platform.name;
        retry.dataset.layer = platform.layer;
        retry.textContent = "Retry";
        status.appendChild(retry);
    }
    platform.circle.replaceChildren(status);
}

function platformfailure(platform, error) {
    platform.text = null;
    platform.games = null;
    platform.nodes = null;
    platform.stamp = null;
    platform.error = error;
    updatecounts(platform.layer, platform.name, null);
    console.error(`Unable to load ${platform.url}`, error);
    if (platform.inview || platform === activeplatform) platformstatus(platform, true);
}

function prepareplatform(platform) {
    if (platform.games || platform.text == null) return;
    const parsed = parsegamescsv(platform.text, platform.name === "android" && platform.layer !== "fangames");
    if (!parsed.games.length && platform.layer === "omnom") throw new Error(`No games in ${platform.url}`);
    platform.games = parsed.games.map(game => ({...game, layer: platform.layer, platform: platform.name}));
    platform.cache = parsed.versionscache;
    platform.orbits = platform.layer === "fangames" ? fangameorbits : orbits;
    const placeholder = resolveiconpath("unknown/default");
    platform.games.forEach(game => {
        const key = game.verkey ?? game.package;
        const keys = Array.isArray(key) ? key : [key];
        const versions = keys.flatMap(value => platform.cache.get(value) || []);
        const downloads = versions.flatMap(version => version.downloads);
        if (platform.name === "other") game.platformicons = gameplatformicons(versions, game.system);
        game.available = hasdownload(downloads.filter(isdownloadbuttonvisible));
        const titles = [game.name].flat();
        const packages = [game.package].flat();
        const names = titles.map((title, index) =>
            /^(?:unknown(?: game)?|\[unknown title\]|\?+)$/i.test(title) || title === packages[index] ? "[unknown title]" : title);
        game.name = Array.isArray(game.name) ? names : names[0];
        const icon = [game.icon].flat().find(value => value && value !== placeholder);
        game.cover = icon || placeholder;
        if (!game.available || names[0] === "[unknown title]" || !icon) game.importance = 0;
        game.unknown = names.every(name => name === "[unknown title]") &&
            !game.available && [game.icon].flat().every(icon => !icon || icon === placeholder);
        if (game.unknown) game.icon = Array.isArray(game.icon) ? game.icon.map(() => placeholder) : placeholder;
        game.circle = game.channel || game.circle || gamecircle(game, downloads);
    });
    platform.games.sort((first, second) => {
        const importance = second.importance - first.importance;
        if (importance) return importance;
        const firstkey = JSON.stringify([first.package, first.name]);
        const secondkey = JSON.stringify([second.package, second.name]);
        return firstkey < secondkey ? -1 : firstkey > secondkey ? 1 : 0;
    });
    preparekeys(platform.games);
    updatecounts(platform.layer, platform.name, platform.cache, platform.games);
    platform.text = null;
}

function gamecircle(game, downloads) {
    if (game.layer === "fangames") return game.circle || "other";
    if (game.layer === "omnom" && game.platform === "other") {
        const name = [game.name].flat()[0];
        return /^Cut the Rope(?: \([^)]+\))?$/i.test(name) ? "primary" : "other";
    }
    let circle = "primary";
    for (const download of downloads) {
        if (!hasdownload([download])) continue;
        const flags = downloadflags(download);
        if (flags.has("zeptoapp")) circle = "zeptoapp";
        else if (!flags.has("teraleak")) return "primary";
        else if (circle === "primary") circle = "teraleak";
    }
    return circle;
}

function mountplatform(platform) {
    prepareplatform(platform);
    if (!platform.games) return;
    if (!platform.nodes) {
        const fragment = document.createDocumentFragment();
        platform.circle.classList.toggle("orbitcircle", platform.games.some(game => game.circle !== "primary"));
        platform.nodes = platform.games.map((game, index) => {
            const icon = document.createElement("div");
            icon.className = "gameicon clickable iconpending";
            const key = game.verkey ?? game.package;
            icon.classList.toggle("unavailable", !game.available);
            icon.classList.toggle("unknown", game.unknown);
            icon.dataset.gameid = Array.isArray(key) ? key[0] : key;
            icon.dataset.circle = game.circle;
            const image = document.createElement("img");
            image.loading = index === 0 ? "eager" : "lazy";
            image.decoding = "async";
            image.fetchPriority = index === 0 ? "high" : "low";
            image.draggable = false;
            image.setAttribute("data-no-spinner", "");
            image.alt = Array.isArray(game.name) ? game.name[0] : game.name;
            image.addEventListener("load", () => icon.classList.remove("iconpending"), {once: true});
            image.addEventListener("error", () => {
                if (!image.hasAttribute("src")) return;
                if (image.dataset.source === "unknown/default") {
                    icon.classList.remove("iconpending");
                    return;
                }
                image.dataset.source = "unknown/default";
                updateicon(image, parseFloat(icon.style.width));
            });
            image.dataset.source = game.cover;
            const name = fittitle(image.alt);
            name.classList.add("gameiconname");
            name.setAttribute("aria-hidden", "true");
            icon.append(image, name);
            if (game.platformicons?.length) icon.insertAdjacentHTML("beforeend", platformbadges(game.platformicons));
            elements.set(icon, game);
            fragment.appendChild(icon);
            return icon;
        });
        platform.orbitlabels = new Map();
        for (const [key, text] of platform.orbits) {
            if (!text || !platform.games.some(game => game.circle === key)) continue;
            const label = document.createElement("span");
            label.className = "orbitlabel";
            label.dataset.circle = key;
            label.textContent = text;
            label.hidden = true;
            platform.orbitlabels.set(key, label);
            labels.appendChild(label);
        }
        const empty = document.createElement("p");
        empty.className = "layerempty";
        empty.textContent = "no versions yet";
        platform.empty = empty;
        fragment.appendChild(empty);
        platform.circle.replaceChildren(fragment);
        platform.circle.classList.remove("rendering");
    }
    layoutplatform(platform);
    schedulelayout();
    if (platform.inview || platform === activeplatform) {
        platform.nodes.filter(node => !node.hidden)
            .forEach(node => updateicon(node.querySelector("img"), parseFloat(node.style.width)));
    }
}

function fetchplatform(platform) {
    if (platform.promise) return platform.promise;
    if (platform.nodes) return Promise.resolve();
    if (platform.games || platform.text != null) {
        try {
            if (platform.inview || platform === activeplatform) mountplatform(platform);
        } catch (error) {
            platformfailure(platform, error);
        }
        return Promise.resolve();
    }
    if (platform.inview || platform === activeplatform) platformstatus(platform);
    platform.promise = (async () => {
        const response = await fetch(platform.url);
        if (!response.ok) throw new Error(`${platform.url}: HTTP ${response.status}`);
        platform.text = await response.text();
        platform.error = null;
        if (platform.inview || platform === activeplatform) mountplatform(platform);
        else {
            const prepare = () => {
                try {
                    prepareplatform(platform);
                } catch (error) {
                    platformfailure(platform, error);
                }
            };
            if ("requestIdleCallback" in window) requestIdleCallback(prepare, {timeout: 1500});
            else setTimeout(prepare, 0);
        }
    })().catch(error => platformfailure(platform, error)).finally(() => {
        platform.promise = null;
    });
    return platform.promise;
}

/*//////////////////////////////////////////////////////////////////////*/

function slowconnection() {
    const connection = navigator.connection;
    return connection && (connection.saveData || connection.effectiveType === "2g" ||
        connection.effectiveType === "slow-2g" || (connection.downlink > 0 && connection.downlink <= 0.7));
}

function updateicon(image, size) {
    let pixels = size * camera.scale * (window.devicePixelRatio || 1) * (window.visualViewport?.scale || 1);
    if (settings.layout === "simple") {
        const minimum = image.parentElement.classList.contains("unavailable") ? 128 : 256;
        pixels = Math.max(minimum, pixels * 1.7);
    }
    const source = resolveiconpath(image.dataset.source, slowconnection() && camera.scale <= 2 ? Math.min(128, pixels) : pixels);
    const current = image.getAttribute("src");
    if (current === source) return;
    const tier = /^(.*)\/(64|128|256)\.webp$/;
    const existing = current?.match(tier);
    const requested = source.match(tier);
    if (existing && requested && existing[1] === requested[1] && Number(existing[2]) > Number(requested[2])) return;
    image.src = source;
}

function updatevisibleicons() {
    for (const platform of platforms) {
        if (settings.layout === "map" ? !platform.inview : platform !== activeplatform) continue;
        for (const node of platform.nodes || []) {
            if (!node.hidden) updateicon(node.querySelector("img"), parseFloat(node.style.width));
        }
    }
}

function updatesimplefade(circle) {
    circle.classList.toggle("simplepast", circle.scrollTop > 1);
    circle.classList.toggle("simplemore", circle.scrollTop + circle.clientHeight < circle.scrollHeight - 1);
}

function layoutsimplenodes(platform, nodes, width, larger) {
    const gap = 6;
    const regular = Math.max(1, Math.round((width + gap) / (larger ? 152 : 116)));
    const columns = Math.round(regular * 1.4) * 2;
    const cell = Math.max(1, (width - (columns - 1) * gap) / columns);
    platform.circle.style.setProperty("--simplecolumns", columns);
    platform.circle.style.setProperty("--simplecell", cell + "px");
    platform.labelpositions = null;
    for (const node of nodes) {
        node.style.cssText = "";
        node.style.position = "relative";
        const size = elements.get(node).available ? 2 * cell + gap : cell;
        node.style.width = node.style.height = size + "px";
        if (platform === activeplatform) updateicon(node.querySelector("img"), size);
    }
    updatesimplefade(platform.circle);
}

function simplefamilies(games) {
    const families = new Map();
    for (const game of games) {
        if (!settings.unavailable && !game.available) continue;
        const current = families.get(game.familykey);
        if (!current || (!current.available && game.available) ||
            (current.available === game.available && current.channel && !game.channel)) {
            families.set(game.familykey, game);
        }
    }
    return families;
}

function markselection(platform) {
    const selected = currentgame?.platform === platform.name && currentgame.layer === platform.layer;
    for (const node of platform.nodes || []) {
        const game = elements.get(node);
        const match = settings.layout === "simple"
            ? game.familykey === currentgame?.familykey : game === currentgame;
        node.classList.toggle("gameselected", Boolean(selected && match && !node.hidden));
    }
}

function layoutplatform(platform) {
    if (!platform.nodes) return;
    const nodes = [...platform.nodes];
    const simple = settings.layout === "simple";
    const defaultlayout = settings.layout === "default";
    const families = simple ? simplefamilies(platform.games) : null;
    const visiblecircles = new Set();
    for (const node of nodes) {
        const game = elements.get(node);
        node.hidden = (!settings.unavailable && !game.available) ||
            (simple && families.get(game.familykey) !== game);
        if (!node.hidden) visiblecircles.add(game.circle);
    }
    markselection(platform);
    platform.visiblecircles = visiblecircles;
    platform.empty.hidden = visiblecircles.size > 0;
    if (!nodes.length) return;
    const mobile = window.innerWidth <= 650;
    const larger = mobile || settings.larger;
    const width = platform.circle.clientWidth;
    const style = getComputedStyle(platform.screen);
    const sceneheight = simple ? viewport.clientHeight : document.body.clientHeight;
    const height = Math.max(1, sceneheight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom));
    const reflow = defaultlayout && larger && !mobile;
    const stamp = `${width},${height},${mobile},${settings.layout},${larger},${reflow && settings.unavailable}`;
    if (platform.stamp === stamp) {
        if (simple) updatesimplefade(platform.circle);
        return;
    }
    platform.stamp = stamp;
    if (mobile) nodes.sort((first, second) => Number(elements.get(second).available) - Number(elements.get(first).available));
    nodes.forEach((node, index) => {
        if (platform.circle.children[index] !== node) platform.circle.insertBefore(node, platform.circle.children[index] || null);
    });
    if (simple) {
        layoutsimplenodes(platform, nodes, width, larger);
        return;
    }
    const packednodes = reflow ? nodes.filter(node => !node.hidden) : nodes;
    if (!packednodes.length) {
        platform.labelpositions = null;
        platform.circle.style.setProperty("--circleheight", "0px");
        return;
    }
    const packed = packorbits(packednodes.map(node => elements.get(node)), width,
        height * (larger && !defaultlayout ? 1.35 : 1), platform.orbits, larger ? 1.23 : 1, platform.layer + "/" + platform.name);
    const fit = defaultlayout ? Math.min(1, height / packed.height) : 1;
    const left = width * (1 - fit) / 2;
    platform.circle.style.setProperty("--circleheight", `${packed.height * fit}px`);
    platform.labelpositions = new Map((packed.labels || []).map(position => [position.key, {
        ...position, left: left + position.left * fit, top: position.top * fit,
        width: position.width * fit, scale: position.scale * fit
    }]));
    packednodes.forEach((node, index) => {
        const {size, left: x, top} = packed.positions[index];
        const position = {size: size * fit, left: left + x * fit, top: top * fit};
        node.style.width = `${position.size}px`;
        node.style.height = `${position.size}px`;
        node.style.left = `${position.left}px`;
        node.style.top = `${position.top}px`;
        node.style.position = "absolute";
        if (platform.inview || platform === activeplatform) updateicon(node.querySelector("img"), position.size);
    });
}

/*//////////////////////////////////////////////////////////////////////*/

function blocked() {
    return info.open || roomdialog.open
        || document.documentElement.classList.contains("routepending");
}

function measurepanel(platform) {
    const {screen, element, circle} = platform;
    const left = screen.offsetLeft;
    const top = element.offsetTop;
    return {left, top, right: left + screen.offsetWidth, bottom: top + screen.offsetHeight,
        circleleft: circle.offsetLeft, circletop: circle.offsetTop};
}

function panelcenter({left, right, top, bottom}) {
    return {x: (left + right) / 2, y: (top + bottom) / 2};
}

function activateplatform(platform, focus = false, animate = false, keepscale = false) {
    const previous = activeplatform;
    activeplatform = platform;
    if (previous.layer !== platform.layer) {
        const art = getComputedStyle(platform.element).getPropertyValue("--layerart");
        if (art) document.body.style.setProperty("--bg", art.trim());
    }
    document.body.dataset.archivelayer = platform.layer;
    const paged = settings.layout !== "map";
    if (paged && previous !== platform && slowconnection()) {
        for (const node of previous.nodes || []) {
            const image = node.querySelector("img");
            if (!image.complete) image.removeAttribute("src");
        }
    }
    for (const item of platforms) item.screen.inert = paged && item !== platform;
    showarrows(platform, paged);
    if (focus) {
        viewport.classList.toggle("archivestepping", paged && animate && !settings.reduced &&
            !matchMedia("(pointer: coarse), (prefers-reduced-motion: reduce)").matches);
        const bounds = measurepanel(platform);
        const center = panelcenter(bounds);
        positions.set(platform, bounds);
        camera.focus(center.x, center.y, settings.layout === "default" ? platform.circle : undefined, keepscale);
    }
    if (paged && previous !== platform) {
        for (const node of platform.nodes || []) {
            const image = node.querySelector("img");
            if (!node.hidden && !image.hasAttribute("src")) updateicon(image, parseFloat(node.style.width));
        }
    }
    void fetchplatform(platform);
}

function projectlabel(label, view, raster, left, top, width, size) {
    const x = (left - view.x) * view.scale + view.width / 2;
    const y = (top - view.y) * view.scale + view.height / 2;
    const span = width * view.scale;
    const hidden = x + span < 0 || x > view.width || y + size * view.scale * 1.3 < 0 || y > view.height;
    if (label.hidden !== hidden) label.hidden = hidden;
    if (hidden) return;
    const font = Math.round(size * raster * 100) / 100;
    if (parseFloat(label.style.fontSize) !== font) label.style.fontSize = font + "px";
    label.style.transform = "translate(" + (x + span / 2) + "px," + y + "px) scale(" +
        (view.scale / raster) + ") translateX(-50%)";
}

function positionlabels({platform, near, bounds}, view, raster) {
    const {left, top, right, circleleft, circletop} = bounds;
    if (near) projectlabel(platform.heading, view, raster, left, top + heading.top, right - left, heading.size);
    else if (!platform.heading.hidden) platform.heading.hidden = true;
    for (const [key, label] of platform.orbitlabels || []) {
        const position = platform.labelpositions?.get(key);
        if (near && position && platform.visiblecircles.has(key)) {
            const x = left + circleleft + position.left;
            const scroll = settings.layout === "map" ? 0 : platform.screen.scrollTop;
            const y = top + circletop + position.top - scroll;
            projectlabel(label, view, raster, x, y, position.width, 16 * position.scale);
        } else if (!label.hidden) label.hidden = true;
    }
}

function updateview(view, user) {
    latestview = view;
    if (!heading || heading.width !== view.width) {
        const style = getComputedStyle(landing.screen);
        heading = {width: view.width, top: parseFloat(style.getPropertyValue("--headingtop")),
            size: parseFloat(style.getPropertyValue("--headingsize"))};
    }
    const width = view.width / (2 * view.scale);
    const height = view.height / (2 * view.scale);
    const visible = platforms.map(platform => {
        const bounds = positions.get(platform) || measurepanel(platform);
        const {left, right, top, bottom} = bounds;
        const near = settings.layout === "map"
            ? right > view.x - width && left < view.x + width && bottom > view.y - height && top < view.y + height
            : platform === activeplatform;
        return {platform, bounds, near,
            centered: view.x >= left && view.x < right && view.y >= top && view.y < bottom};
    });
    for (const {platform, near} of visible) {
        const entering = near && !platform.inview;
        platform.inview = near;
        if (entering && !platform.error) void fetchplatform(platform);
    }
    if (previousscale !== view.scale) {
        previousscale = view.scale;
        clearTimeout(iconstimer);
        iconstimer = setTimeout(() => {
            iconstimer = 0;
            updateview(latestview, false);
            updatevisibleicons();
        }, 200);
    }
    const raster = Math.min(8, iconstimer ? 2 ** (Math.ceil(Math.log2(view.scale) * 4) / 4) : view.scale);
    visible.forEach(slot => positionlabels(slot, view, raster));
    positionhover(view.scale);
    if (!user || settings.layout !== "map" || blocked()) return;
    const centered = visible.find(slot => slot.centered)?.platform;
    if (centered && centered !== activeplatform) {
        activateplatform(centered);
        if (search?.shown) void search.scenechange();
        else if (!currentgame) links.write({platform: centered.name, layer: centered.layer}, true);
    }
}

function showdetailclusters(game, platform) {
    const clusters = detailtabs.get(game.platform) || new Map();
    clusterbuttons.hidden = !clusters.size || (clusters.size === 1 && clusters.has("primary"));
    const labels = new Map([["primary", "main"], ...platform.orbits.filter(([key]) => key !== "primary")]);
    const order = [...new Set([...labels.keys(), ...clusters.keys()])].filter(key => clusters.has(key));
    if (order.length !== clusterbuttons.children.length ||
        order.some((key, index) => clusterbuttons.children[index].dataset.cluster !== key)) {
        clusterbuttons.replaceChildren(...order.map(key => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "searchplatform buttonart clickable";
            button.dataset.cluster = key;
            button.textContent = labels.get(key) || key;
            return button;
        }));
    }
    for (const button of clusterbuttons.children) {
        const selected = button.dataset.cluster === gamecluster(game);
        button.classList.toggle("gold", selected);
        button.setAttribute("aria-pressed", String(selected));
    }
}

async function updatedetailtabs(game, platform, loadid) {
    const anchor = detailanchor;
    const home = getplatform(anchor.layer, anchor.platform);
    const related = platforms.filter(item => item.layer === anchor.layer);
    function update() {
        detailtabs = relatedgametabs(anchor, home, related, settings.unavailable);
        updateversiontabs(detailbuttons, game.platform, detailtabs);
        showdetailclusters(game, platform);
    }
    update();
    const pending = related.filter(platform => !platform.games && !platform.error);
    if (!pending.length) return;
    await Promise.all(pending.map(fetchplatform));
    if (loadid !== currentloadid) return;
    for (const platform of pending) {
        try {
            prepareplatform(platform);
        } catch (error) {
            platformfailure(platform, error);
        }
    }
    update();
}

for (const button of detailbuttons) {
    button.addEventListener("click", () => {
        if (!currentgame) return;
        const name = button.dataset.platform;
        const clusters = detailtabs.get(name);
        if (!clusters) return;
        const last = detailchoices.get(name);
        const game = (last && clusters.get(gamecluster(last))) || clusters.get(gamecluster(currentgame)) ||
            clusters.get("primary") || clusters.values().next().value;
        if (game && game !== currentgame) void selectgame(game, true, true);
    });
}

clusterbuttons.addEventListener("click", event => {
    const button = event.target.closest("[data-cluster]");
    if (!button || !currentgame) return;
    const game = detailtabs.get(currentgame.platform)?.get(button.dataset.cluster);
    if (game && game !== currentgame) void selectgame(game, true, true);
});

async function selectgame(game, write = true, keeptabs = false) {
    if (!settings.unavailable && !game.available) return;
    search?.hide(false);
    if (!keeptabs || !detailanchor) {
        detailanchor = game;
        detailchoices.clear();
    }
    detailchoices.set(game.platform, game);
    if (write) {navigation++; document.documentElement.classList.remove("routepending"); links.write(gameroute(game))}
    const loadid = ++currentloadid;
    const platform = getplatform(game.layer, game.platform);
    activateplatform(platform, platform !== activeplatform, false, true);
    const previous = currentgame;
    currentgame = game;
    if (previous && (previous.layer !== game.layer || previous.platform !== game.platform)) {
        markselection(getplatform(previous.layer, previous.platform));
    }
    markselection(platform);
    void updatedetailtabs(game, platform, loadid);
    document.body.classList.add("gameopen");
    const packages = Array.isArray(game.package) ? game.package : [game.package];
    await loadversions(packages, game, loadid, platform.cache, id => id === currentloadid, settings.unavailable);
}

function goback(write = true) {
    if (write) {navigation++; document.documentElement.classList.remove("routepending")}
    currentloadid++;
    detailscreen.classList.remove("active");
    document.querySelector(".backbutton").classList.remove("active");
    const previous = currentgame && getplatform(currentgame.layer, currentgame.platform);
    currentgame = null;
    detailanchor = null;
    detailchoices.clear();
    if (previous && previous !== activeplatform) markselection(previous);
    if (write) links.write({platform: activeplatform.name, layer: activeplatform.layer});
    layoutplatform(activeplatform);
    document.body.classList.remove("gameopen");
    if (write) viewport.focus({preventScroll: true});
}

document.addEventListener("click", event => {
    const control = event.target.closest?.(".clickable");
    if (!control) return;
    clicksound(event);
    if (control.classList.contains("gameicon")) {
        const game = elements.get(control);
        if (game) void selectgame(game);
    } else if (control.classList.contains("backbutton")) {
        event.preventDefault();
        if (search.shown) {
            search.hide();
            viewport.focus({preventScroll: true});
        } else goback();
    } else if (control.classList.contains("retryplatform")) {
        const platform = getplatform(control.dataset.layer, control.dataset.platform);
        if (platform) void fetchplatform(platform).then(() => links.restore(true));
    }
});

/*//////////////////////////////////////////////////////////////////////*/

function schedulelayout() {
    if (resizeframe) return;
    resizeframe = requestAnimationFrame(() => {
        resizeframe = 0;
        const previousbounds = positions.get(activeplatform);
        const previous = previousbounds && panelcenter(previousbounds);
        platforms.forEach(layoutplatform);
        positions = new Map(platforms.map(platform => [platform, measurepanel(platform)]));
        const next = panelcenter(positions.get(activeplatform));
        camera.reflow(previous ? next.x - previous.x : 0, previous ? next.y - previous.y : 0);
    });
}

viewport.addEventListener("scroll", event => {
    if (settings.layout === "simple" && event.target === activeplatform.circle) updatesimplefade(activeplatform.circle);
    if (latestview && event.target === activeplatform.screen && settings.layout === "default") updateview(latestview, false);
}, {capture: true, passive: true});
window.addEventListener("resize", schedulelayout, {passive: true});
window.visualViewport?.addEventListener("resize", updatevisibleicons, {passive: true});
const boundsobserver = new ResizeObserver(entries => {
    for (const {target, contentRect} of entries) {
        const platform = platforms.find(item => item.element === target);
        if (platform) platform.art.style.setProperty("--layerheight", contentRect.height + "px");
    }
    schedulelayout();
});
boundsobserver.observe(viewport);
for (const layer of new Set(platforms.map(platform => platform.element))) boundsobserver.observe(layer);

async function restoreview(route) {
    const request = ++navigation;
    if (!route.info || route.room || route.search || route.game) info.show(false);
    search?.hide(false);
    room.show(route.room === true);
    document.documentElement.classList.add("routepending");
    try {
        if (currentgame) goback(false);
        const platform = getplatform(route.layer, route.platform);
        activateplatform(platform, !latestview || platform !== activeplatform, false, true);
        await fetchplatform(platform);
        if (request !== navigation) return;
        prepareplatform(platform);
        if (route.search && !route.game) {
            document.documentElement.classList.remove("routepending");
            await search.restore(route.search, route.searchtab);
            return;
        }
        route = expandroute(route, platform.games || []);
        let game = platform.games?.find(item => item.routekey === route.game);
        if (!game && route.game && !route.package) {
            const migrated = platform.games?.find(item => item.packagelegacyroutes?.includes(route.game));
            if (migrated) {
                const index = migrated.packagelegacyroutes.indexOf(route.game);
                game = migrated;
                route = {...route, game: game.routekey, package: packagekey(game, index)};
            }
        }
        if (route.game && !route.package && (route.version || !game)) {
            const matches = (platform.games || []).filter(item => item.legacyroute === route.game);
            const migrated = route.version ? matches.find(item => [item.verkey].flat().some(key =>
                platform.cache.get(key)?.some(version => version.version === route.version))) :
                matches.length === 1 ? matches[0] : undefined;
            if (migrated) {
                game = migrated;
                route = {...route, game: game.routekey};
            }
        }
        const requestedpackage = route.package || (!game && route.game);
        if (requestedpackage && route.version) {
            const candidates = (platform.games || []).filter(item => !game || item !== game && item.familykey === game.familykey);
            if (game) candidates.unshift(game);
            for (const candidate of candidates) {
                const keys = [candidate.verkey].flat();
                const index = [candidate.package].flat().findIndex((pkg, index) =>
                    (pkg === requestedpackage || packagekey(candidate, index) === requestedpackage) &&
                    platform.cache.get(keys[index])?.some(version => version.version === route.version));
                if (index < 0) continue;
                game = candidate;
                route = {...route, game: game.routekey, package: packagekey(game, index)};
                break;
            }
        }
        if (route.package && (!game || ![game.package].flat().some((_, index) => packagekey(game, index) === route.package))) {
            const satellite = platform.games?.find(item => item.channel && [item.package].flat().some((_, index) => packagekey(item, index) === route.package));
            if (satellite) game = satellite;
        }
        if (!game && route.game) {
            const routeindex = item => [item.package].flat().findIndex((pkg, index) => pkg === route.game || packagekey(item, index) === route.game);
            game = platform.games?.find(item => routeindex(item) >= 0);
            if (game) {
                const index = routeindex(game);
                route = {...route, game: game.routekey, package: route.package || (index ? packagekey(game, index) : "")};
            }
        }
        if (game && (settings.unavailable || game.available)) {
            await selectgame(game, false);
            if (request !== navigation) return;
            await revealroute(game, route, () => request === navigation);
        }
        if (request !== navigation) return;
        info.show(Boolean(route.info && !currentgame && !route.room));
    } finally {
        if (request === navigation) document.documentElement.classList.remove("routepending");
    }
}

const links = startlinks(restoreview);
search = startsearch({
    platforms,
    showunavailable: () => settings.unavailable,
    selected: () => activeplatform.name,
    select: name => activateplatform(getplatform(activeplatform.layer, name), true, false, true),
    ready: async () => {
        await Promise.all([...platforms.map(fetchplatform), loadcataloguedata()]);
        platforms.forEach(prepareplatform);
        if (!platforms.some(platform => platform.games)) throw activeplatform.error;
        return platforms;
    },
    resize: schedulelayout,
    close: () => {
        navigation++;
        document.documentElement.classList.remove("routepending");
        if (currentgame) goback(false);
    },
    write: (query, replace, searchtab) => links.write({
        platform: activeplatform.name, layer: activeplatform.layer, search: query, searchtab
    }, replace),
    open: async route => {links.write(route); await restoreview(route)}
});
function applysettingclasses() {
    viewport.classList.toggle("archivedefault", settings.layout === "default");
    viewport.classList.toggle("archivemap", settings.layout === "map");
    document.body.classList.toggle("archivemapbackground", settings.layout === "map");
    viewport.classList.toggle("archivepaged", settings.layout !== "map");
    viewport.classList.toggle("archivesimple", settings.layout === "simple");
    document.body.classList.toggle("archivestill", settings.reduced);
}

function applysettings(name) {
    applysettingclasses();
    if (name === "layout") {
        viewport.classList.remove("archivestepping");
        for (const platform of platforms) {
            platform.screen.scrollTop = 0;
            platform.circle.scrollTop = 0;
            layoutplatform(platform);
        }
        activateplatform(activeplatform, true);
        schedulelayout();
    } else if (name === "larger") schedulelayout();
    else if (name === "unavailable") {
        for (const platform of platforms) layoutplatform(platform);
        camera.reflow(0, 0, window.innerWidth <= 650);
        if (search.shown) void search.refresh();
        else if (currentgame?.available || currentgame && settings.unavailable) void selectgame(currentgame, false, true);
        else if (readhash().game) void links.restore(true);
    }
}
const initial = new URL(location.href);
const prefill = initial.searchParams.get("search");
if (prefill !== null) {
    initial.searchParams.delete("search");
    history.replaceState(null, "", initial);
    if (!readhash().game) links.write({...readhash(), search: prefill}, true);
} else if (!location.hash) links.write({platform: "android"}, true);
if (readhash().game) document.documentElement.classList.add("routepending");
void links.restore(true);
