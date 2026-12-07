import {clicksound} from "../../assets/static/js/clicksound.js";
import {createsession} from "./playtest.js";

/*//////////////////////////////////////////////////////////////////////*/

function withspikeassets(xml) {
    if (!/<(?:[\w.-]+:)?(?:electro|spike[1-4])\b/.test(xml)) return xml;
    const parsed = new DOMParser().parseFromString(xml, "application/xml");
    const map = parsed.documentElement;
    if (map.localName !== "map") return xml;
    const hazards = Array.from(map.children).flatMap(layer => Array.from(layer.children));
    const spikes = hazards.filter(node => /^spike[1-4]$/.test(node.localName));
    const electro = hazards.some(node => node.localName === "electro");
    const missing = electro ? !spikes.length && "spike1"
        : spikes.some(node => /^\+?0*5$/.test(node.getAttribute("size")?.trim())) && "electro";
    if (!missing) return xml;
    // The resource scanner walks nested XML. Gameplay only loads direct layer children.
    const layer = map.appendChild(parsed.createElement("previewassets"));
    const assets = layer.appendChild(parsed.createElement("images"));
    assets.appendChild(parsed.createElement(missing));
    return new XMLSerializer().serializeToString(parsed);
}

/*//////////////////////////////////////////////////////////////////////*/

export function createcontroller({frame, onerror, onclose, ontoolong, onprogress = () => {}, onready = () => {}, onpause = () => {}, onreload = () => {}, oncomplete = () => {}}) {
    const session = createsession({onerror, onclose: leave});
    let sequence = 0;
    let nonce = null;
    let runtime = false;
    let level = false;
    let ready = false;
    let paused = false;
    const keys = new Set(["KeyQ", "Escape", "KeyP", "KeyM", "KeyR", "Space", "Enter", "ArrowLeft", "ArrowRight"]);
    const held = new Set();

    function leave() {
        if (!nonce) return;
        clicksound();
        onclose();
    }

    function forward(event, down) {
        if (event.defaultPrevented || !ready || !nonce || !frame.classList.contains("active") || !keys.has(event.code)
            || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
        const target = event.target;
        if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName)) return;
        if (typeof frame.contentWindow.ctrdxPreviewKey !== "function") return;
        event.preventDefault();
        if (down) held.add(event.code);
        else held.delete(event.code);
        frame.contentWindow.ctrdxPreviewKey(event.code, down);
    }

    function release() {
        for (const code of held) frame.contentWindow.ctrdxPreviewKey?.(code, false);
        held.clear();
    }

    window.addEventListener("keydown", (event) => forward(event, true));
    window.addEventListener("keyup", (event) => forward(event, false));
    window.addEventListener("blur", release);

    function pause(visible) {
        if (paused === visible) return;
        paused = visible;
        onpause(visible);
    }

    function close() {
        release();
        sequence++;
        session.close();
        nonce = null;
        runtime = level = ready = false;
        pause(false);
        frame.classList.remove("active");
        frame.src = "about:blank";
    }

    async function open(game, {xml, base64, nomusic, candy, jolly, background, view}) {
        close();
        const current = sequence;
        const sources = {
            dx: "/preview/dx/dist/wwwroot/index.html",
            h5dx: "/preview/h5dx/dist/index.html",
            famobi: "/preview/famobi/index.html",
        };
        if (!sources[game]) throw new Error("Unknown preview version.");
        const url = new URL(sources[game], location.origin);
        if (game === "dx") {
            nonce = session.start(withspikeassets(xml));
            url.searchParams.set("playtest", nonce);
            const quality = document.documentElement.dataset.offlinedx;
            if (document.documentElement.classList.contains("offline") && quality) url.searchParams.set("offlinequality", quality);
        } else {
            url.searchParams.set("data", base64);
        }
        if (nomusic) url.searchParams.set("nomusic", "");
        if (candy) url.searchParams.set("candy", candy);
        if (jolly) url.searchParams.set("jolly", "");
        if (background != null) url.searchParams.set("background", String(background));
        if (["level", "editor"].includes(view)) url.searchParams.set("view", view);
        url.searchParams.set("_", Date.now().toString());
        if (game !== "dx" && new TextEncoder().encode(url.href).length > 16384) {
            ontoolong();
            return;
        }
        if (game !== "dx") {
            try {
                const response = await fetch(url, {cache: "no-store", credentials: "same-origin"});
                if (current !== sequence) return;
                if (response.status === 414 || response.status === 431) {
                    ontoolong();
                    return;
                }
            } catch {}
        }
        if (current !== sequence) return;
        frame.src = url.href;
        frame.classList.add("active");
    }

    window.addEventListener("message", (event) => {
        if (event.origin !== location.origin || event.source !== frame.contentWindow
            || !nonce || event.data?.nonce !== nonce) return;
        const data = event.data;
        if (data.type === "ctrdx-reload") {
            runtime = level = ready = false;
            release();
            pause(false);
            onreload();
            return;
        }
        if (data.type === "ctrdx-exit") {
            leave();
        }
        else if (data.type === "ctrdx-pause" && ready && typeof data.visible === "boolean") pause(data.visible);
        else if (data.type === "ctrdx-level-completed" && ready && Number.isSafeInteger(data.stars) && data.stars >= 0) oncomplete(data.stars);
        else if (data.type === "ctrdx-error") {
            onerror(typeof data.message === "string" && data.message.trim()
                ? data.message.slice(0, 8192) : "Game could not load.");
        }
        else if (data.type === "ctrdx-progress" && Number.isFinite(data.percent)) {
            onprogress({percent: Math.max(0, Math.min(99, data.percent)), stage: String(data.stage || ""), loaded: data.loaded, total: data.total});
        } else if (data.type === "ctrdx-runtime-ready") runtime = true;
        else if (data.type === "ctrdx-level-ready") level = true;
        if (runtime && level && !ready) {
            ready = true;
            onready();
        }
    });
    window.addEventListener("pagehide", (event) => {
        if (!event.persisted) session.close();
    });

    return {open, close};
}
