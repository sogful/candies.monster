import {clicksound, clicksoundsenabled, setclicksounds} from "../clicksound.js";
import {createbadges, bindbadges} from "./badges.js";

function element(tag, classname, text) {
    const node = document.createElement(tag);
    if (classname) node.className = classname;
    if (text) node.textContent = text;
    if (tag === "button") node.type = "button";
    return node;
}

function link(text, href) {
    const node = element("a", "clickable", text);
    node.href = href;
    return node;
}

function stylesheet(href) {
    const existing = document.querySelector('link[href="' + href + '"]');
    if (existing?.sheet) return Promise.resolve();
    const css = existing || element("link");
    return new Promise(resolve => {
        css.addEventListener("load", resolve, {once: true});
        css.addEventListener("error", resolve, {once: true});
        if (!existing) {
            css.rel = "stylesheet";
            css.href = href;
            document.head.append(css);
        }
    });
}

async function initialize() {
    const homepage = document.body.classList.contains("homepage");
    const offline = window.cdmoffline || location.protocol === "file:";
    const live = offline ? "https://candies.monster" : "";
    await stylesheet("/assets/static/css/sitemenu.css");

    const trigger = element("button", "sitesettings roundbutton clickable");
    trigger.setAttribute("aria-expanded", "false");
    const gear = element("img");
    gear.src = "/assets/images/icons/settings.svg";
    gear.alt = "settings";
    gear.draggable = false;
    trigger.title = "settings";
    trigger.append(gear);
    const controls = homepage ? document.querySelector(".sidebar") : document.body;
    controls.append(trigger);
    if (homepage && !document.documentElement.classList.contains("oldmode")) {
        const mobile = matchMedia("(max-width: 700px) and (min-height: 501px)");
        const place = () => {
            const searchrow = mobile.matches && document.querySelector(".filtertop");
            const search = searchrow && searchrow.querySelector(".levelsearchfield");
            if (search) {
                if (search.nextElementSibling !== trigger) search.after(trigger);
            } else if (trigger.parentElement !== controls) controls.append(trigger);
        };
        mobile.addEventListener("change", place);
        document.addEventListener("levelfiltersready", place, {once: true});
        place();
    }

    const legacyfooter = () => document.documentElement.classList.contains("oldhome");

    const menu = document.querySelector(".sitemap") || element("nav", "sitemap");
    let drawer = homepage ? document.querySelector(".buttondrawer") : null;
    if (drawer) bindbadges(drawer);
    menu.hidden = !legacyfooter();
    if (homepage && !document.documentElement.classList.contains("oldmode")) {
        const attachments = element("div", "siteattachments");
        attachments.classList.toggle("draweropen", !drawer.hidden);
        attachments.append(menu, drawer);
        document.body.append(attachments);
    } else if (!legacyfooter()) document.body.append(menu);
    const docs = link("docs", homepage ? "#documentation" : live + "/#documentation");
    const credits = link("credits", homepage ? "#credits" : live + "/#credits");
    const github = link("github", "https://github.com/sogful/candies.monster");
    const buttons = element("button", "sitemapbuttons clickable", "buttons");
    buttons.setAttribute("aria-expanded", String(Boolean(drawer && !drawer.hidden)));
    const soundoption = element("label", "sitemapchoice sitemapsection sitemapsound");
    const soundcheck = element("input");
    soundcheck.type = "checkbox";
    soundcheck.autocomplete = "off";
    const showsoundsetting = () => {soundcheck.checked = clicksoundsenabled()};
    showsoundsetting();
    soundoption.append(soundcheck, element("span", "", "click sounds"));
    soundcheck.addEventListener("change", () => {
        setclicksounds(soundcheck.checked);
        if (soundcheck.checked) clicksound(null, true);
    });
    window.addEventListener("storage", showsoundsetting);
    // const feedbackbutton = offline ? link("feedback", live + "/?feedback=1") : element("button", "clickable", "feedback");
    // feedbackbutton.classList.add("sitemapsection");
    const download = offline ? link("download", live + "/") : element("button", "clickable", "download");
    menu.prepend(docs, credits, github, /* feedbackbutton, */ buttons, soundoption);
    // buttons.before(download);
    const status = element("small", "sitemapstatus");
    status.setAttribute("role", "status");
    menu.append(status);

    function placedrawer() {
        if (drawer.hidden) return;
        const bounds = menu.getBoundingClientRect();
        const style = getComputedStyle(menu);
        const shown = bounds.width && bounds.height && style.visibility !== "hidden";
        drawer.style.visibility = shown ? "" : "hidden";
        if (!shown) return;
        const edge = 8;
        const width = drawer.offsetWidth;
        const height = drawer.scrollHeight;
        const archive = document.body.matches(".archivepage:is(.gameopen,.searchopen)");
        const scene = archive && document.querySelector(".archiveviewport")?.getBoundingClientRect();
        const right = scene?.right ?? document.documentElement.clientWidth;
        const bottom = scene?.bottom ?? innerHeight;
        const leftspace = bounds.left - edge;
        const rightspace = right - bounds.right - edge;
        const side = Math.max(leftspace, rightspace) < width ? "below" : leftspace >= rightspace ? "left" : "right";
        drawer.classList.toggle("drawerleft", side === "left");
        drawer.classList.toggle("drawerright", side === "right");
        drawer.classList.toggle("drawerbelow", side === "below");
        let left = side === "left" ? bounds.left - width : bounds.right;
        const entry = buttons.getBoundingClientRect();
        const center = Math.max(bounds.top, Math.min(bounds.bottom, entry.top + entry.height / 2));
        let top = Math.max(edge, Math.min(center - height / 2, bottom - height - edge));
        if (side === "below") {
            menu.style.setProperty("--sitemapdrawerlimit", `${Math.max(40, bottom - bounds.top - height - edge)}px`);
            const anchor = menu.getBoundingClientRect();
            left = leftspace >= rightspace ? Math.max(edge, anchor.right - width) : anchor.left;
            top = anchor.bottom;
        } else {
            menu.style.removeProperty("--sitemapdrawerlimit");
        }
        const available = Math.max(0, bottom - top - edge);
        drawer.classList.toggle("drawerscroll", height > available);
        drawer.style.maxHeight = height > available ? `${available}px` : "";
        drawer.style.left = `${left}px`;
        drawer.style.top = `${top}px`;
        drawer.style.zIndex = style.zIndex;
    }

    function showbuttons(visible) {
        if (legacyfooter()) return;
        if (!drawer && visible) {
            drawer = createbadges();
            drawer.classList.add("sitemenudrawer");
            bindbadges(drawer);
            menu.after(drawer);
            let frame = 0;
            const reposition = () => {
                if (drawer.hidden || frame) return;
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    placedrawer();
                });
            };
            window.addEventListener("resize", reposition, {passive: true});
            menu.addEventListener("scroll", reposition, {passive: true});
            if (window.ResizeObserver) {
                const sizing = new ResizeObserver(reposition);
                sizing.observe(menu);
                sizing.observe(drawer);
            }
            const layout = new MutationObserver(reposition);
            layout.observe(document.body, {attributes: true, attributeFilter: ["class"]});
        }
        if (!drawer) return;
        drawer.hidden = !visible;
        drawer.closest(".siteattachments")?.classList.toggle("draweropen", visible);
        if (drawer.classList.contains("sitemenudrawer")) {
            if (visible) placedrawer();
            else menu.style.removeProperty("--sitemapdrawerlimit");
        }
        buttons.setAttribute("aria-expanded", String(visible));
    }

    function close() {
        menu.hidden = !legacyfooter();
        trigger.setAttribute("aria-expanded", "false");
        showbuttons(false);
    }
    function open() {
        showsoundsetting();
        menu.hidden = false;
        trigger.setAttribute("aria-expanded", "true");
    }
    trigger.addEventListener("click", event => {
        clicksound(event, true);
        if (!menu.hidden) close();
        else open();
    });
    document.dispatchEvent(new Event("sitemapready"));
    menu.addEventListener("click", event => {
        const control = event.target.closest("button, a[href]");
        if (control && !control.disabled && control.getAttribute("aria-disabled") !== "true") clicksound(event, true);
        if (event.target.closest("a[href], .archiveinfobutton")) close();
    }, true);
    document.addEventListener("pointerdown", event => {
        if (!menu.contains(event.target) && !trigger.contains(event.target) && !drawer?.contains(event.target)) close();
    });
    document.addEventListener("keydown", event => {
        if (event.key !== "Escape" || menu.hidden || legacyfooter()) return;
        if (drawer && !drawer.hidden) {
            showbuttons(false);
            buttons.focus({preventScroll: true});
            event.stopImmediatePropagation();
            return;
        }
        close();
        trigger.focus({preventScroll: true});
    });
    for (const type of ["closesitemap", "homeviewchange"]) document.addEventListener(type, close);

    buttons.addEventListener("click", () => showbuttons(!drawer || drawer.hidden));
    if (!legacyfooter() && new URLSearchParams(location.search).has("buttons")) {
        open();
        showbuttons(true);
    }
    if (!homepage) {
        for (const [control, view] of [[docs, "documentation"], [credits, "credits"]]) {
            control.addEventListener("click", async event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                close();
                await stylesheet("/src/css/site/documents.css");
                const {opendocument} = await import("./documentoverlay.js");
                opendocument(trigger, view);
            });
        }
    }
    if (offline) return;

    /*
    let opening = false;
    async function openfeedback() {
        if (opening || document.querySelector(".feedbackdialog[open]")) return;
        opening = true;
        close();
        const [{feedback}] = await Promise.all([
            import("./feedback.js"),
            stylesheet("/src/css/browser/discord.css"),
            stylesheet("/src/css/browser/editor.css"),
        ]);
        opening = false;
        feedback(trigger);
    }
    feedbackbutton.addEventListener("click", openfeedback);
    if (new URLSearchParams(location.search).has("feedback")) openfeedback();
    */

    download.addEventListener("click", async () => {
        download.disabled = true;
        status.textContent = "preparing download…";
        try {
            const {downloadpage} = await import("./offline.js");
            await downloadpage(text => {status.textContent = text});
            status.textContent = "download ready";
        } catch (error) {
            console.error("could not prepare offline download", error);
            status.textContent = "could not prepare the download";
        } finally {
            download.disabled = false;
        }
    });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, {once: true});
else initialize();
