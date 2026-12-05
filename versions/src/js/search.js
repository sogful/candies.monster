import {gameroute, readhash, routehash} from "./links.js";
import {packageheader, versionpanel} from "./catalogue/versions.js";
import {findresults, searchindex} from "./catalogue.js";
import {setoverlay} from "./overlays.js";
import {isregionalgame, updateversiontabs, versionscroller, versiontab} from "./versiontabs.js";

/*//////////////////////////////////////////////////////////////////////*/

const toggles = ["true", "false"];
const filters = [
    ["isstarred", "/assets/images/level/star.webp", toggles, "versions recommended by cut the rope home"],
    ["hasdownloads", "/assets/images/icons/download.svg", toggles, "versions with available download links"],
    ["isteraleak", "/assets/images/buttons/download/48/appstore.webp", toggles, "links from the testflight teraleak"],
    ["iszeptoapp", "/assets/images/icons/games/zeptoapp/enterprise/ios/64.webp", toggles, "links from the zeptoapp leak"],
    ["isdebugsymbols", "/assets/images/buttons/download/48/symbols.webp", toggles, "links for separate or embedded debug symbols"],
    ["isunlocked", "/assets/images/icons/archive/unlock.webp", toggles, "links for sketchy infinite money mods"],
    ["size", "/assets/images/icons/archive/emptybox.webp", [">100mb", "<100mb", "=100mb"], "download size above, below or equal to a value in kb, mb or gb"],
    ["arch", null, ["arm64", "x64"], "download architecture, such as arm64, x64 or x86"],
    ["source", "/assets/images/icons/link.svg", ["mega.nz", "mega.webp"], "download source by URL, domain or button filename"]
];

function parambutton(param, value, label = "") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "searchparam clickable";
    button.dataset.query = param + ":" + value;
    if (label) {
        const name = document.createElement("span");
        name.className = "searchparamname";
        name.textContent = label;
        button.append(name);
    }
    const argument = document.createElement("span");
    argument.className = "searchparamvalue";
    argument.textContent = value;
    button.append(argument);
    return button;
}

export function startsearch(options) {
    const form = document.querySelector(".archivesearch");
    const input = form.querySelector(".archivequery");
    const help = document.createElement("ul");
    help.className = "archivesearchhelp";
    help.hidden = true;
    for (const [param, icon, values, description] of filters) {
        const row = document.createElement("li");
        const picture = document.createElement(icon ? "img" : "span");
        if (icon) {
            picture.className = "searchparamicon";
            picture.src = icon;
            picture.alt = "";
            picture.decoding = "async";
            picture.draggable = false;
        }
        const content = document.createElement("div");
        const choices = document.createElement("div");
        choices.className = "searchparamchoices";
        values.forEach((value, index) => {
            if (index) {
                const separator = document.createElement("span");
                separator.className = "searchparamvalue";
                separator.textContent = "/";
                choices.append(separator);
            }
            const button = parambutton(param, value, index ? "" : param + ": ");
            button.title = button.dataset.query;
            choices.append(button);
        });
        const note = document.createElement("small");
        note.className = "searchparamdescription";
        note.textContent = description;
        content.append(choices, note);
        row.append(picture, content);
        help.append(row);
    }
    form.append(help);
    const screen = document.querySelector(".searchresults");
    const scroll = versionscroller(screen);
    const status = screen.querySelector(".searchstatus");
    const empty = screen.querySelector(".searchempty");
    const clear = form.querySelector(".searchclear");
    const list = screen.querySelector(".searchmatches");
    const more = screen.querySelector(".searchmore");
    const platforms = [...screen.querySelectorAll(".searchplatform")];
    const columns = new Map();
    let shown = false;
    let request = 0;
    let frame = 0;
    let entries = [];
    let offset = 0;
    let regional = false;

    function showhelp(target = document.activeElement) {
        const visible = (target === input || help.contains(target)) && !input.value.trim();
        if (help.hidden === !visible) return;
        help.hidden = !visible;
        setoverlay(help, visible);
    }

    function dim(games = new Set()) {
        for (const platform of options.platforms) {
            const matches = platform.games?.some(game => games.has(game));
            for (let index = 0; index < (platform.nodes?.length || 0); index++) {
                platform.nodes[index].classList.toggle("searchdim", matches && !games.has(platform.games[index]));
            }
        }
    }

    function hide(write = true) {
        request++;
        regional = false;
        if (!shown) return;
        shown = false;
        screen.hidden = true;
        dim();
        document.body.classList.remove("searchopen");
        options.resize();
        document.querySelector(".backbutton").classList.remove("active");
        if (write) options.write("", false);
    }

    function jump(text, route) {
        const link = document.createElement("a");
        link.className = "searchjump clickable";
        link.href = routehash(route);
        link.draggable = false;
        link.textContent = text;
        return link;
    }

    function header(match) {
        const record = match.record;
        const group = document.createElement("section");
        group.className = "packagecolumn searchgroup";
        const heading = packageheader(record.game, record.index, record.package);
        const route = gameroute(record.game, record.index);
        const title = heading.querySelector(".gamename");
        title.querySelector(".gametitletext").replaceChildren(jump(record.name, route));
        if (!match.description && !heading.querySelector(".descriptionsource")) heading.querySelector(".description")?.remove();
        const versions = document.createElement("div");
        versions.className = "packageversions searchversions";
        group.append(heading, versions);
        columns.set(record, versions);
        return group;
    }

    function append() {
        if (!shown || offset >= entries.length) return;
        const fragment = document.createDocumentFragment();
        const end = Math.min(offset + 40, entries.length);
        while (offset < end) {
            const entry = entries[offset++];
            const {record, version} = entry;
            if (!version) {
                fragment.appendChild(header(entry));
                continue;
            }
            const game = record.game;
            const panel = versionpanel(version, record.package === "com.zeptolab.ctr.ads", game, record.index);
            if (!entry.details) panel.querySelector(".details")?.remove();
            if (entry.downloads) {
                panel.querySelectorAll(".downloadbutton").forEach((button, index) => {
                    button.classList.toggle("searchdim", !entry.downloads.has(version.downloads[index]));
                });
            }
            const title = panel.querySelector(".version");
            const route = gameroute(game, record.index, version.version);
            if (title.textContent) title.replaceChildren(jump(title.textContent, route));
            else {
                const artwork = panel.querySelector(".versionicon");
                artwork.href = routehash(route);
                artwork.classList.add("searchjump");
                artwork.removeAttribute("target");
                artwork.setAttribute("aria-label", version.version);
            }
            columns.get(record).appendChild(panel);
        }
        list.appendChild(fragment);
        more.hidden = offset >= entries.length;
    }

    async function run(write = true, pick = true) {
        const query = input.value.trim();
        showhelp();
        clear.hidden = !input.value;
        empty.hidden = true;
        if (!query) {
            options.close();
            hide(false);
            if (write) options.write("", true);
            return;
        }
        const replace = shown;
        options.close();
        shown = true;
        screen.hidden = false;
        document.body.classList.add("searchopen");
        if (!replace) options.resize();
        document.querySelector(".backbutton").classList.add("active");
        if (write) options.write(query, replace, regional ? "regional" : "");
        const current = ++request;
        updateversiontabs(platforms, options.selected(), new Set(), regional);
        entries = [];
        offset = 0;
        columns.clear();
        list.replaceChildren();
        more.hidden = true;
        scroll.scrollTop = 0;
        scroll.classList.remove("fadeabove");
        status.textContent = "searching...";
        try {
            const ready = await options.ready();
            if (current !== request) return;
            const found = findresults(searchindex(ready), query, options.showunavailable());
            const bytab = new Map();
            for (const result of found.results) {
                const tab = versiontab(result.record.platform, isregionalgame(result.record.game));
                if (!bytab.has(tab)) bytab.set(tab, []);
                bytab.get(tab).push(result);
            }
            const names = platforms.map(button => button.dataset.platform).filter(tab => tab !== "regional");
            let device = options.selected();
            if (pick && bytab.size && !bytab.has(versiontab(device, regional))) {
                const same = names.find(name => bytab.has(versiontab(name, regional)));
                const next = same || (bytab.has(versiontab(device, !regional)) ? device :
                    names.find(name => bytab.has(versiontab(name, !regional))));
                if (next) {
                    if (!same) regional = !regional;
                    if (next !== device) options.select(next);
                    device = next;
                    if (write) options.write(query, true, regional ? "regional" : "");
                }
            }
            const available = new Set(names.filter(name => bytab.has(versiontab(name, regional))));
            if (regional || bytab.has(versiontab(device, true))) available.add("regional");
            updateversiontabs(platforms, device, available, regional);
            dim(new Set(found.results.filter(result => isregionalgame(result.record.game) === regional)
                .map(result => result.record.game)));
            const results = bytab.get(versiontab(device, regional)) || [];
            for (let index = 0; index < results.length; index += 2) {
                const pair = results.slice(index, index + 2);
                entries.push(...pair.map(result => ({...result, version: null})));
                const length = Math.max(...pair.map(result => result.versions.length));
                for (let position = 0; position < length; position++) {
                    for (const {record, versions} of pair) {
                        if (versions[position]) entries.push({record, ...versions[position]});
                    }
                }
            }
            const versions = results.reduce((count, result) => count + result.versions.length, 0);
            const games = new Set(results.map(result => result.record.game)).size;
            status.textContent = `${games} ${games === 1 ? "game" : "games"}\n${versions} ${versions === 1 ? "version" : "versions"}`;
            empty.hidden = games > 0;
            append();
        } catch (error) {
            if (current !== request) return;
            console.error("Unable to search versions", error);
            status.textContent = "unable to search versions";
        }
    }

    /*//////////////////////////////////////////////////////////////////////*/

    for (const button of platforms) {
        button.addEventListener("click", () => {
            const tab = button.dataset.platform;
            if (button.disabled || tab === options.selected()) return;
            cancelAnimationFrame(frame);
            if (tab === "regional") regional = !regional;
            else options.select(tab);
            void run(true, false);
        });
    }

    input.addEventListener("input", event => {
        showhelp();
        if (event.isComposing) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {frame = 0; void run()});
    });
    input.addEventListener("focus", () => {
        if (input.value.trim() && !shown) void run();
    });
    form.addEventListener("focusin", event => showhelp(event.target));
    form.addEventListener("focusout", event => showhelp(event.relatedTarget));
    help.addEventListener("mousedown", event => {event.preventDefault()});
    help.addEventListener("click", event => {
        const param = event.target.closest(".searchparam");
        if (!param) return;
        input.focus();
        input.value = param.dataset.query;
        cancelAnimationFrame(frame);
        void run();
    });
    clear.addEventListener("click", () => {
        input.value = "";
        cancelAnimationFrame(frame);
        void run();
        input.focus();
    });
    form.addEventListener("submit", event => {
        event.preventDefault();
        screen.querySelector(".searchjump")?.click();
    });
    document.addEventListener("click", event => {
        const link = event.target.closest?.(".searchjump");
        if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (!getSelection().isCollapsed) return;
        hide(false);
        void options.open(readhash(link.hash));
    });
    document.addEventListener("keydown", event => {
        if (event.defaultPrevented || event.key !== "Escape" || document.querySelector(".downloadpopup")?.hidden === false) return;
        if (!help.hidden) {
            event.preventDefault();
            document.activeElement.blur();
        } else if (shown) {
            event.preventDefault();
            hide();
        }
    });
    scroll.addEventListener("scroll", () => {
        if (scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 500) append();
    }, {passive: true});
    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(items => {
            if (items.some(item => item.isIntersecting)) append();
        }, {root: scroll, rootMargin: "400px"});
        observer.observe(more);
    }
    return {
        hide,
        refresh: () => run(false),
        scenechange: () => run(true, false),
        get shown() {return shown},
        restore: async (value, tab) => {
            regional = tab === "regional";
            input.value = value;
            await run(false);
        }
    };
}
