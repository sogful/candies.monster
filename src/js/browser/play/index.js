import {createcontroller} from "/preview/src/game.js";
import {analyzexml, calculategzipped, renderlevelstats} from "/preview/src/data.js";
import {source} from "../catalogue/source.js";
import {loading} from "./loading.js";
import {played} from "../catalogue/statistics.js";
import {crash} from "./errors.js";
import {completelevel, rememberlevel} from "../catalogue/storage.js";
import {parse} from "../renderer/data.js";
import {requiredgame, objectrequirements} from "../catalogue/unsupported.js";
import {offline} from "../catalogue/offline.js";

export function player() {
    const root = document.documentElement;
    const progress = loading();
    const frame = document.createElement("iframe");
    frame.className = "levelgame";
    frame.title = "Cut the Rope DX";
    frame.allow = "autoplay; fullscreen";
    frame.src = "about:blank";
    frame.inert = true;
    frame.setAttribute("aria-hidden", "true");
    document.body.append(frame);
    const pause = document.createElement("div");
    pause.className = "levelpause";
    pause.hidden = true;
    const pauseactions = document.createElement("div");
    pauseactions.className = "sharecorner";
    const pausestats = document.createElement("div");
    pausestats.className = "gamelevelstats";
    pause.append(pauseactions, pausestats);
    frame.after(pause);
    let sequence = 0;
    let control = null;
    let status = null;
    let timeout;
    let selected = null;
    let stage = "";
    let shareactions = null;
    let pauselevel = null;

    function showpause(paused) {
        if (!paused) {
            if (pause.hidden) return;
            const focused = pause.contains(document.activeElement);
            const sharing = pauseactions.querySelector(".levelsharebutton");
            sharing?.setAttribute("aria-expanded", "false");
            const popup = pauseactions.querySelector(".levelshare");
            if (popup) popup.hidden = true;
            if (shareactions?.isConnected) shareactions.append(...pauseactions.children);
            else pauseactions.replaceChildren();
            pause.hidden = true;
            if (focused) frame.contentDocument?.querySelector("canvas")?.focus({preventScroll: true});
            return;
        }
        if (!pause.hidden || !pauselevel || !shareactions?.isConnected || !root.classList.contains("gameopen")) return;
        const sharing = shareactions.querySelector(".levelsharebutton");
        const popup = shareactions.querySelector(".levelshare");
        if (!sharing || !popup) return;
        popup.hidden = true;
        sharing.setAttribute("aria-expanded", "false");
        pauseactions.append(sharing, popup);
        pause.hidden = false;

        const current = pauselevel;
        if (!current.stats) {
            current.stats = analyzexml(current.xml);
            void calculategzipped(current.xml).then(size => {
                if (size == null || pauselevel !== current) return;
                current.stats.gzippedbytes = size;
                renderlevelstats(pausestats, current.stats);
            });
        }
        renderlevelstats(pausestats, current.stats);
    }

    function stop(focus = false) {
        sequence++;
        clearTimeout(timeout);
        game.close();
        showpause(false);
        shareactions = pauselevel = null;
        root.classList.remove("gameloading", "gameopen");
        document.dispatchEvent(new Event("gameviewchange"));
        frame.inert = true;
        frame.setAttribute("aria-hidden", "true");
        progress.stop();
        stage = "";
        if (focus && control?.isConnected) control.focus({preventScroll: true});
        control = status = selected = null;
    }

    function fail(error) {
        const message = status;
        const title = selected ? selected.title + " by " + selected.creator : "";
        const context = {phase: root.classList.contains("gameopen") ? "gameplay" : "loading", stage};
        if (typeof error === "string" && error) {
            try {context.quality = frame.contentWindow?.ctrdxquality?.get()} catch {}
        }
        stop();
        if (message?.isConnected) message.textContent = "game could not load. try again.";
        if (typeof error === "string" && error) crash(error, title, context);
    }

    function watch() {
        clearTimeout(timeout);
        timeout = setTimeout(fail, 180000);
    }

    const game = createcontroller({
        frame, onerror: fail, ontoolong: fail,
        onclose: () => stop(true),
        onpause: showpause,
        oncomplete(stars) {
            if (selected && root.classList.contains("gameopen")) completelevel(selected.id, stars);
        },
        onprogress(value) {
            if (!root.classList.contains("gameloading")) return;
            stage = value.stage;
            const label = {runtime: "game", metadata: "level", images: "images", sounds: "audio"}[stage] || "preparing game";
            const counts = Number.isFinite(value.loaded) && value.total > 0 ? ` ${value.loaded}/${value.total}` : "";
            progress.update(value.percent, label + counts);
            watch();
        },
        onreload() {
            if (!selected || !control) return;
            stage = "";
            root.classList.remove("gameopen");
            root.classList.add("gameloading");
            frame.inert = true;
            frame.setAttribute("aria-hidden", "true");
            progress.start(control);
            document.dispatchEvent(new Event("gameviewchange"));
            watch();
        },
        onready() {
            if (!root.classList.contains("gameloading")) return;
            stage = "";
            clearTimeout(timeout);
            const entry = selected;
            if (entry) rememberlevel(entry);
            if (entry) void played(entry).then(() => document.dispatchEvent(new CustomEvent("levelstatistics", {detail: entry}))).catch(() => {});
            progress.update(100, "ready");
            root.classList.add("gameopen");
            root.classList.remove("gameloading");
            document.dispatchEvent(new Event("gameviewchange"));
            progress.stop();
            frame.inert = false;
            frame.removeAttribute("aria-hidden");
            frame.contentWindow.document.querySelector("canvas")?.focus({preventScroll: true});
        }
    });

    async function open(entry, button, message, actions) {
        if (root.classList.contains("gameloading")) {progress.press(); return}
        if (offline() && !root.dataset.offlinedx) {
            message.textContent = "connect to download the game";
            return;
        }
        stop();
        const current = sequence;
        selected = entry;
        control = button;
        status = message;
        shareactions = actions;
        status.textContent = "";
        root.classList.add("gameloading");
        document.dispatchEvent(new Event("gameviewchange"));
        progress.start(button);
        watch();
        try {
            const xml = await source(entry.file);
            if (current !== sequence) return;
            if (requiredgame({...entry, requirements: objectrequirements(parse(xml))})) {stop(); return}
            pauselevel = {xml, stats: null};
            await game.open("dx", {xml, view: "level"});
        } catch {
            if (current === sequence) fail();
        }
    }

    window.addEventListener("hashchange", () => stop());
    window.addEventListener("popstate", () => stop());
    document.addEventListener("homeviewchange", () => stop());
    window.addEventListener("pagehide", () => stop());
    document.addEventListener("keydown", event => {
        if (event.key !== "Escape" || !root.classList.contains("gameloading")) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        stop(true);
    }, true);
    return {open, stop};
}
