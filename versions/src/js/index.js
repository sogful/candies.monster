import {parsegamescsv, hasdownload, resolveiconpath, resolveiconsrcset} from "./catalogue/load.js";
import {loadcataloguedata} from "./catalogue/data.js";
import {isdownloadbuttonvisible, loadversions, versionsfor} from "./catalogue/versions.js";
import {gameplatformicons, platformbadges} from "./catalogue/platforms.js";
import {orbits, fangameorbits, packorbits} from "./packing.js";
import {downloadflags} from "./catalogue.js";
import {updatecounts} from "./counts.js";
import {startsearch} from "./search.js";
import {preparekeys, packagekey, gameroute, readhash, revealroute, startlinks} from "./links.js";
import {startlayers} from "./layers.js";
import {startroom} from "./room.js";
import "/assets/static/js/images/favicon.js";
import "./quality.js";

/*//////////////////////////////////////////////////////////////////////*/

const layers = startlayers();
const room = startroom();
const platforms = layers.groups.flatMap(group => group.platforms);
const elements = new WeakMap();
const left = document.querySelector(".scrollnav.left");
const right = document.querySelector(".scrollnav.right");
const availability = document.querySelector(".archiveavailability input");
const landing = platforms.find(platform => platform.layer === "omnom" && platform.name === "android");
let activeplatform = landing;
let currentgame = null;
let currentloadid = 0;
let resizeframe = 0;
let navigation = 0;
let scrolltarget = null;
let search = null;

availability.checked = false;
document.body.classList.add("archivepage");
document.querySelector(".loading")?.remove();
layers.show(activeplatform.layer);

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
    if (platform === activeplatform) platformstatus(platform, true);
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
        const icon = [game.icon].flat()[0];
        if (!game.available || names[0] === "[unknown title]" || !icon || icon === placeholder) game.importance = 0;
        game.unknown = names.every(name => name === "[unknown title]") &&
            !game.available && [game.icon].flat().every(icon => !icon || icon === placeholder);
        if (game.unknown) game.icon = Array.isArray(game.icon) ? game.icon.map(() => placeholder) : placeholder;
        game.circle = game.channel || gamecircle(game, downloads);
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
    if (game.layer === "fangames") return game.circle || "primary";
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
            icon.className = "gameicon clickable";
            const key = game.verkey ?? game.package;
            icon.classList.toggle("unavailable", !game.available);
            icon.classList.toggle("unknown", game.unknown);
            icon.dataset.gameid = Array.isArray(key) ? key[0] : key;
            icon.dataset.circle = game.circle;
            const image = document.createElement("img");
            image.loading = "lazy";
            image.decoding = "async";
            image.fetchPriority = index === 0 ? "high" : "low";
            image.draggable = false;
            image.alt = Array.isArray(game.name) ? game.name[0] : game.name;
            image.addEventListener("error", () => {
                image.dataset.source = "unknown/default";
                updateicon(image, image.getBoundingClientRect().width);
            }, {once: true});
            const source = (Array.isArray(game.icon) ? game.icon[0] : game.icon) || "unknown/default";
            image.dataset.source = source;
            icon.appendChild(image);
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
            platform.orbitlabels.set(key, label);
            fragment.appendChild(label);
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
    if (platform === activeplatform) {
        platform.nodes.filter(node => !node.hidden)
            .forEach(node => updateicon(node.querySelector("img"), parseFloat(node.style.width)));
    }
}

function fetchplatform(platform) {
    if (platform.promise) return platform.promise;
    if (platform.games || platform.text != null) {
        try {
            if (platform === activeplatform) mountplatform(platform);
        } catch (error) {
            platformfailure(platform, error);
        }
        return Promise.resolve();
    }
    if (platform === activeplatform) platformstatus(platform);
    platform.promise = (async () => {
        const [response] = await Promise.all([fetch(platform.url), loadcataloguedata()]);
        if (!response.ok) throw new Error(`${platform.url}: HTTP ${response.status}`);
        platform.text = await response.text();
        platform.error = null;
        if (platform === activeplatform) mountplatform(platform);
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

function updateicon(image, size) {
    const pixels = size * (window.devicePixelRatio || 1) * (window.visualViewport?.scale || 1);
    const source = resolveiconpath(image.dataset.source, pixels);
    if (image.getAttribute("src") === source) return;
    image.srcset = resolveiconsrcset(image.dataset.source, pixels);
    image.src = source;
}

function layoutplatform(platform) {
    if (!platform.nodes) return;
    if (platform === activeplatform && !currentgame) {
        let gutter = 0;
        for (const button of [left, right]) {
            if (!button.getClientRects().length) continue;
            for (const part of [button, button.querySelector("span")]) {
                const rect = part.getBoundingClientRect();
                gutter = Math.max(gutter, button === left ? rect.right : window.innerWidth - rect.left);
            }
        }
        platform.screen.style.setProperty("--platformgutter", `${Math.ceil(gutter + 5)}px`);
    }
    const nodes = [...platform.nodes];
    const visiblecircles = new Set();
    for (const node of nodes) {
        const game = elements.get(node);
        node.hidden = !availability.checked && !game.available;
        if (!node.hidden) visiblecircles.add(game.circle);
    }
    for (const [key, label] of platform.orbitlabels) label.hidden = !visiblecircles.has(key);
    platform.empty.hidden = visiblecircles.size > 0;
    if (!nodes.length) return;
    const mobile = window.innerWidth <= 650;
    const bounds = platform.circle.getBoundingClientRect();
    const width = bounds.width || Math.min(window.innerWidth * 0.9, 800);
    const style = getComputedStyle(platform.screen);
    const height = Math.max(1, platform.screen.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom));
    const stamp = `${width},${height},${mobile}`;
    if (platform.stamp === stamp) return;
    platform.stamp = stamp;
    if (mobile) nodes.sort((first, second) => Number(elements.get(second).available) - Number(elements.get(first).available));
    nodes.forEach((node, index) => {
        if (platform.circle.children[index] !== node) platform.circle.insertBefore(node, platform.circle.children[index] || null);
    });
    /*
    if (mobile) {
        const size = Math.min(80, Math.max(50, 50 + 30 * ((window.innerWidth - 220) / 380)));
        platform.nodes.forEach(node => {
            node.removeAttribute("style");
            updateicon(node.querySelector("img"), size);
        });
        return;
    }
    */
    const packed = packorbits(nodes.map(node => elements.get(node)), width, height, platform.orbits);
    platform.circle.style.setProperty("--circleheight", `${packed.height}px`);
    for (const position of packed.labels || []) {
        const label = platform.orbitlabels.get(position.key);
        label.style.left = `${position.left}px`;
        label.style.top = `${position.top}px`;
        label.style.width = `${position.width}px`;
        label.style.fontSize = `${16 * position.scale}px`;
    }
    nodes.forEach((node, index) => {
        const position = packed.positions[index];
        node.style.width = `${position.size}px`;
        node.style.height = `${position.size}px`;
        node.style.left = `${position.left}px`;
        node.style.top = `${position.top}px`;
        node.style.position = "absolute";
        if (platform === activeplatform) updateicon(node.querySelector("img"), position.size);
    });
}

/*//////////////////////////////////////////////////////////////////////*/

function containerscroll() {
    activeplatform.container.scrollTo({left: activeplatform.screen.offsetLeft, behavior: "instant"});
}

function platformarrow(button, platform) {
    button.hidden = !platform;
    button.dataset.platform = platform?.name || "";
    button.querySelector("span").textContent = platform?.label || "";
}

function activateplatform(platform, scroll = true, write = true, animate = false) {
    if (currentgame) return;
    const changed = activeplatform.layer !== platform.layer;
    activeplatform = platform;
    room.available(platform.layer === "fangames" && platform.name === "ios");
    if (changed) layers.show(platform.layer, animate);
    if (write) {
        navigation++;
        document.documentElement.classList.remove("routepending");
        links.write({platform: platform.name, layer: platform.layer});
    }
    const group = layers.groups.find(group => group.name === platform.layer);
    const index = group.platforms.indexOf(platform);
    group.platforms.forEach(item => {item.screen.inert = item !== platform});
    platformarrow(left, group.platforms[index - 1]);
    platformarrow(right, group.platforms[index + 1]);
    void fetchplatform(platform);
    const offset = platform.screen.offsetLeft;
    const animated = scroll && !changed && !matchMedia("(max-width: 650px), (pointer: coarse), (prefers-reduced-motion: reduce)").matches;
    scrolltarget = animated && Math.abs(platform.container.scrollLeft - offset) > 1 ? platform : null;
    if (changed || scroll) platform.container.scrollTo({left: offset, behavior: animated ? "smooth" : "instant"});
}

async function selectgame(game, write = true) {
    if (!availability.checked && !game.available) return;
    search?.hide(false);
    if (write) {navigation++; document.documentElement.classList.remove("routepending"); links.write(gameroute(game))}
    const loadid = ++currentloadid;
    const platform = getplatform(game.layer, game.platform);
    activeplatform = platform;
    currentgame = game;
    document.body.classList.add("gameopen");
    const alreadyshown = document.querySelector("#versionscreen").classList.contains("active");
    const packages = Array.isArray(game.package) ? game.package : [game.package];
    await loadversions(packages, game, loadid, alreadyshown, platform.cache, id => id === currentloadid, containerscroll, platform.screen, availability.checked);
}

function goback(write = true) {
    if (write) {navigation++; document.documentElement.classList.remove("routepending")}
    currentloadid++;
    const game = currentgame;
    platforms.forEach(platform => platform.screen.classList.remove("slideleft"));
    document.querySelector("#versionscreen").classList.remove("active");
    document.querySelector(".backbutton").classList.remove("active");
    currentgame = null;
    activateplatform(activeplatform, false, false);
    if (write) links.write({platform: activeplatform.name, layer: activeplatform.layer});
    layoutplatform(activeplatform);
    if (game) containerscroll();
    document.body.classList.remove("gameopen");
}

document.addEventListener("click", event => {
    const control = event.target.closest?.(".clickable, .scrollnav");
    if (!control) return;
    const sound = document.querySelector(".click");
    if (sound) {
        sound.currentTime = 0;
        sound.play().catch(() => {});
    }
    if (control.classList.contains("gameicon")) {
        const game = elements.get(control);
        if (game) void selectgame(game);
    } else if (control.classList.contains("backbutton")) {
        event.preventDefault();
        if (search.shown) search.hide();
        else goback();
    } else if (control.classList.contains("retryplatform")) {
        const platform = getplatform(activeplatform.layer, control.dataset.platform);
        if (platform) void fetchplatform(platform).then(() => links.restore(true));
    } else if (control.classList.contains("scrollnav")) {
        if (control.dataset.platform) activateplatform(getplatform(activeplatform.layer, control.dataset.platform));
    } else if (control.classList.contains("layerarrow")) {
        document.querySelector(".archiveinfo").open = false;
        activateplatform(getplatform(control.dataset.layer, activeplatform.name), true, true, true);
    }
});

const viewport = document.querySelector(".archiveviewport");
const info = document.querySelector(".archiveinfo");
const layerup = document.querySelector(".layerup");
const layerdown = document.querySelector(".layerdown");
let swipe = null;

viewport.addEventListener("touchstart", event => {
    swipe = null;
    const screen = activeplatform.screen;
    if (event.touches.length !== 1 || currentgame || search?.shown || info.open || !screen.contains(event.target)) return;
    const touch = event.touches[0];
    swipe = {
        screen, x: touch.clientX, y: touch.clientY, id: touch.identifier,
        top: screen.scrollTop <= 1,
        bottom: screen.scrollTop + screen.clientHeight >= screen.scrollHeight - 1
    };
}, {passive: true});

viewport.addEventListener("touchmove", event => {
    if (!swipe || event.touches.length !== 1) return;
    if (!swipe.arrow) {
        const touch = event.touches[0];
        const dx = touch.clientX - swipe.x;
        const dy = touch.clientY - swipe.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.25) {
            swipe.axis = "x";
            swipe.arrow = dx < 0 ? right : left;
        } else if (Math.abs(dy) > Math.abs(dx) * 1.25) {
            swipe.axis = "y";
            swipe.arrow = dy < 0 ? (swipe.bottom && layerdown) : (swipe.top && layerup);
        } else return;
        if (!swipe.arrow || swipe.arrow.hidden) {swipe = null; return}
        swipe.direction = Math.sign(swipe.axis === "x" ? dx : dy);
    }
    if (event.cancelable) event.preventDefault();
});

viewport.addEventListener("touchend", event => {
    const gesture = swipe;
    swipe = null;
    if (!gesture?.arrow || gesture.arrow.hidden || gesture.screen !== activeplatform.screen
        || currentgame || search?.shown || info.open) return;
    const touch = Array.from(event.changedTouches).find(item => item.identifier === gesture.id);
    if (!touch) return;
    const distance = gesture.axis === "x" ? touch.clientX - gesture.x : touch.clientY - gesture.y;
    if (distance * gesture.direction < 56) return;
    if (event.cancelable) event.preventDefault();
    gesture.arrow.click();
});
viewport.addEventListener("touchcancel", () => {swipe = null}, {passive: true});

let swipeclicktimer = 0;

document.addEventListener("click", event => {
    if (!swipeclicktimer || !event.isTrusted) return;
    clearTimeout(swipeclicktimer);
    swipeclicktimer = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
}, true);

viewport.addEventListener("pointerdown", event => {
    swipe = null;
    const screen = activeplatform.screen;
    if (event.pointerType === "touch" || event.button !== 0 || currentgame || search?.shown || info.open
        || !screen.contains(event.target)) return;
    swipe = {
        pointer: true, screen, x: event.clientX, y: event.clientY, id: event.pointerId,
        top: screen.scrollTop <= 1,
        bottom: screen.scrollTop + screen.clientHeight >= screen.scrollHeight - 1
    };
});

viewport.addEventListener("pointermove", event => {
    if (!swipe?.pointer || event.pointerId !== swipe.id) return;
    if (!swipe.arrow) {
        const dx = event.clientX - swipe.x;
        const dy = event.clientY - swipe.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.25) {
            swipe.axis = "x";
            swipe.arrow = dx < 0 ? right : left;
        } else if (Math.abs(dy) > Math.abs(dx) * 1.25) {
            swipe.axis = "y";
            swipe.arrow = dy < 0 ? (swipe.bottom && layerdown) : (swipe.top && layerup);
        } else return;
        if (!swipe.arrow || swipe.arrow.hidden) {swipe = null; return}
        swipe.direction = Math.sign(swipe.axis === "x" ? dx : dy);
        try {viewport.setPointerCapture(event.pointerId)} catch {}
    }
    if (event.cancelable) event.preventDefault();
});

viewport.addEventListener("pointerup", event => {
    const gesture = swipe;
    if (!gesture?.pointer || event.pointerId !== gesture.id) return;
    swipe = null;
    if (!gesture.arrow || gesture.arrow.hidden || gesture.screen !== activeplatform.screen
        || currentgame || search?.shown || info.open) return;
    const distance = gesture.axis === "x" ? event.clientX - gesture.x : event.clientY - gesture.y;
    if (distance * gesture.direction < 56) return;
    event.preventDefault();
    swipeclicktimer = setTimeout(() => {swipeclicktimer = 0}, 500);
    gesture.arrow.click();
});

viewport.addEventListener("pointercancel", () => {if (swipe?.pointer) swipe = null});

for (const group of layers.groups) {
    const container = group.container;
    function scrollplatform(event) {
        if (currentgame || search?.shown || activeplatform.layer !== group.name) return;
        if (event.type === "scrollend") scrolltarget = null;
        if (scrolltarget) {
            if (Math.abs(container.scrollLeft - scrolltarget.screen.offsetLeft) < 1) scrolltarget = null;
            return;
        }
        const platform = group.platforms.reduce((closest, item) => (
            Math.abs(container.scrollLeft - item.screen.offsetLeft) < Math.abs(container.scrollLeft - closest.screen.offsetLeft) ? item : closest
        ));
        if (platform !== activeplatform) activateplatform(platform, false);
    }
    container.addEventListener("scroll", scrollplatform, {passive: true});
    container.addEventListener("scrollend", scrollplatform, {passive: true});
}

function schedulelayout() {
    if (resizeframe) return;
    resizeframe = requestAnimationFrame(() => {
        resizeframe = 0;
        if (!currentgame) platforms.forEach(layoutplatform);
        containerscroll();
    });
}

window.addEventListener("resize", schedulelayout);
window.addEventListener("resize", () => layers.show(activeplatform.layer), {passive: true});
const boundsobserver = new ResizeObserver(schedulelayout);
platforms.forEach(platform => boundsobserver.observe(platform.circle));
for (const button of [left, right]) {
    boundsobserver.observe(button);
    boundsobserver.observe(button.querySelector("span"));
}

async function restoreview(route) {
    const request = ++navigation;
    search?.hide(false);
    room.show(route.room === true);
    document.documentElement.classList.add("routepending");
    try {
        if (currentgame) goback(false);
        const platform = getplatform(route.layer, route.platform);
        activateplatform(platform, false, false);
        containerscroll();
        await fetchplatform(platform);
        if (request !== navigation) return;
        prepareplatform(platform);
        if (route.search && !route.game) {
            document.documentElement.classList.remove("routepending");
            await search.restore(route.search);
            return;
        }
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
                versionsfor(platform.cache, key).some(version => version.version === route.version))) :
                matches.length === 1 ? matches[0] : undefined;
            if (migrated) {
                game = migrated;
                route = {...route, game: game.routekey};
            }
        }
        if (route.package && ![game?.package].flat().includes(route.package)) {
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
        if (game && (availability.checked || game.available)) {
            await selectgame(game, false);
            if (request !== navigation) return;
            containerscroll();
            await revealroute(game, route, () => request === navigation);
        } else {
            containerscroll();
        }
        if (request !== navigation) return;
        document.querySelector(".archiveinfo").open = route.info;
    } finally {
        if (request === navigation) document.documentElement.classList.remove("routepending");
    }
}

document.querySelector(".archiveinfo").addEventListener("toggle", event => {
    if (!event.target.open) return;
    for (const platform of platforms) {
        if (!platform.games) void fetchplatform(platform);
    }
});

const links = startlinks(restoreview);
search = startsearch({
    platforms,
    showunavailable: () => availability.checked,
    selected: () => activeplatform.name,
    select: name => {
        activateplatform(getplatform(activeplatform.layer, name), false, false);
        containerscroll();
    },
    ready: async () => {
        const selected = platforms.filter(platform => platform.name === activeplatform.name);
        await Promise.all(selected.map(fetchplatform));
        selected.forEach(prepareplatform);
        if (!selected.some(platform => platform.games)) throw selected[0].error;
        return selected;
    },
    close: () => {
        navigation++;
        document.documentElement.classList.remove("routepending");
        if (currentgame) goback(false);
    },
    write: (query, replace) => links.write({platform: activeplatform.name, layer: activeplatform.layer, search: query}, replace),
    open: async route => {links.write(route); await restoreview(route)}
});
availability.addEventListener("change", () => {
    for (const platform of platforms) {
        if (platform === activeplatform && platform.nodes) mountplatform(platform);
        else layoutplatform(platform);
    }
    if (search.shown) void search.refresh();
    else if (!currentgame && readhash().game) void links.restore(true);
});
const initial = new URL(location.href);
const prefill = initial.searchParams.get("search");
if (prefill !== null) {
    initial.searchParams.delete("search");
    history.replaceState(null, "", initial);
    if (!readhash().game) links.write({...readhash(), search: prefill}, true);
} else if (!location.hash) links.write({platform: "android"}, true);
if (readhash().game) document.documentElement.classList.add("routepending");
void links.restore(true);
