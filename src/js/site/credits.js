import {spinner} from "/assets/static/js/images/spinner.js";

let loading;
const names = new Intl.Collator("en", {sensitivity: "base", numeric: true});
const sizes = {largest: 0, large: 1, small: 3};

function sortentries(entries) {
    const plain = text => String(text || "").replace(/\[([^\]\n]+)\]\([^\s)]+\)/g, "$1");
    return [...entries].sort((first, second) => (sizes[first.size] ?? 2) - (sizes[second.size] ?? 2) || names.compare(plain(first.name), plain(second.name)));
}

function link(text, address) {
    let url;
    try {url = new URL(address, location.href)} catch {return document.createTextNode(text)}
    if (!["http:", "https:"].includes(url.protocol)) return document.createTextNode(text);
    const anchor = document.createElement("a");
    anchor.className = "clickable";
    anchor.textContent = text;
    anchor.href = url.href;
    if (url.origin !== location.origin) {
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
    }
    return anchor;
}

function richtext(text) {
    const content = document.createDocumentFragment();
    const source = String(text || "");
    const pattern = /\[([^\]\n]+)\]\(([^\s)]+)\)/g;
    let offset = 0;
    for (const match of source.matchAll(pattern)) {
        content.append(source.slice(offset, match.index), link(match[1], match[2]));
        offset = match.index + match[0].length;
    }
    content.append(source.slice(offset));
    return content;
}

/*//////////////////////////////////////////////////////////////////////*/

export function rendercredits(data) {
    const content = document.createDocumentFragment();
    for (const section of data.sections || []) {
        if (section.title) {
            const heading = document.createElement(section.heading === "major" ? "h1" : "h2");
            heading.className = "documentheading" + (section.heading === "major" ? " documentmajor" : "");
            heading.append(richtext(section.title));
            content.append(heading);
        }
        const list = document.createElement("ul");
        list.className = "documentcontributors";
        if (section.entries?.length > 8) list.classList.add("creditscolumns");
        for (const entry of sortentries(section.entries || [])) {
            const item = document.createElement("li");
            item.className = "documententry";
            const heading = ["largest", "large"].includes(entry.size) ? "h2" : entry.size === "small" ? "h3" : "div";
            const name = document.createElement(heading);
            name.className = "creditname";
            if (heading !== "div") name.classList.add("documentheading");
            if (heading === "h3") name.classList.add("documentminor");
            if (entry.size === "largest") name.classList.add("creditlargest");
            name.append(entry.url ? link(entry.name, entry.url) : richtext(entry.name));
            item.append(name);
            if (entry.subtitle) {
                const subtitle = document.createElement("i");
                subtitle.className = "documenttiny creditsubtitle";
                subtitle.append(richtext(entry.subtitle));
                item.append(subtitle);
            }
            list.append(item);
        }
        content.append(list);
    }
    return content;
}

export async function loadcredits(container) {
    if (container.dataset.ready) return;
    const status = document.createElement("div");
    status.className = "creditsloading";
    status.setAttribute("role", "status");
    spinner(status, "Loading credits");
    container.replaceChildren(status);
    loading ||= fetch("/assets/static/data/credits.json").then(response => {
        if (!response.ok) throw new Error("Credits unavailable");
        return response.json();
    }).catch(error => {loading = null; throw error});
    try {
        container.replaceChildren(rendercredits(await loading));
        container.dataset.ready = "true";
    } catch (error) {
        status.textContent = "could not load credits";
        throw error;
    }
}

/*//////////////////////////////////////////////////////////////////////*/

export function credits(scroll, article) {
    const sequence = article.querySelector(".creditssequence");
    let ready = false;
    let active = false;
    let period = 0;
    let position = 0;
    let frame = 0;
    let previous = 0;
    let pointer = null;
    let generation = 0;

    function measure() {
        if (!ready) return;
        const offset = period ? position % period : 0;
        period = sequence.offsetHeight;
        if (active && period) {
            position = period + offset % period;
            scroll.scrollTop = position;
        }
    }

    function normalize(value) {
        return period ? period + (value % period + period) % period : value;
    }

    function tick(time) {
        frame = 0;
        if (!active || document.hidden) return;
        if (previous && time - previous < 32) {
            frame = requestAnimationFrame(tick);
            return;
        }
        if (previous && period) {
            position = normalize(position + Math.min(time - previous, 100) * 0.024);
            scroll.scrollTop = position;
            if (pointer) {pointer.start = position; pointer.y = pointer.current}
        }
        previous = time;
        frame = requestAnimationFrame(tick);
    }

    function resume() {
        cancelAnimationFrame(frame);
        frame = 0;
        previous = 0;
        if (active && !document.hidden) frame = requestAnimationFrame(tick);
    }

    function stopdrag(event) {
        if (!pointer || event.pointerId !== pointer.id) return;
        pointer = null;
    }

    /*//////////////////////////////////////////////////////////////////////*/

    scroll.addEventListener("scroll", () => {
        if (!active || !period || Math.abs(scroll.scrollTop - position) < 2) return;
        position = normalize(scroll.scrollTop);
        scroll.scrollTop = position;
    }, {passive: true});
    scroll.addEventListener("pointerdown", event => {
        if (!active) return;
        if (event.pointerType === "touch" || event.button || event.target.closest("a, button")) return;
        pointer = {id: event.pointerId, y: event.clientY, current: event.clientY, start: position};
        scroll.setPointerCapture(event.pointerId);
    });
    scroll.addEventListener("pointermove", event => {
        if (!pointer || event.pointerId !== pointer.id) return;
        pointer.current = event.clientY;
        position = normalize(pointer.start + pointer.y - event.clientY);
        scroll.scrollTop = position;
    });
    scroll.addEventListener("pointerup", stopdrag);
    scroll.addEventListener("pointercancel", stopdrag);
    scroll.addEventListener("lostpointercapture", stopdrag);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("resize", measure, {passive: true});
    const resize = window.ResizeObserver ? new ResizeObserver(measure) : null;
    resize?.observe(sequence);
    document.fonts?.ready.then(measure);

    function close() {
        active = false;
        generation++;
        pointer = null;
        resume();
    }

    return {
        async open() {
            active = true;
            const request = ++generation;
            if (!ready) {
                for (const image of sequence.querySelectorAll(".creditsart img, .creditslogo")) image.loading = "eager";
                try {await loadcredits(sequence.querySelector(".creditscontent"))} catch {return}
                await document.fonts?.ready;
                if (!active || request !== generation) return;
                for (let count = 0; count < 2; count++) {
                    const clone = sequence.cloneNode(true);
                    clone.setAttribute("aria-hidden", "true");
                    clone.inert = true;
                    if (count) article.append(clone);
                    else article.prepend(clone);
                }
                ready = true;
            }
            active = true;
            position = 0;
            measure();
            article.classList.add("creditsready");
            resume();
        },
        close,
        destroy() {
            close();
            document.removeEventListener("visibilitychange", resume);
            window.removeEventListener("resize", measure);
            resize?.disconnect();
        }
    };
}
