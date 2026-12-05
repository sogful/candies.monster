import {feedback} from "./feedback.js";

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
    if (/^\/(?:preview|edit)(?:\/|$)/.test(location.pathname)) return;
    const homepage = document.body.classList.contains("homepage");
    const offline = window.cdmoffline || location.protocol === "file:";
    const live = offline ? "https://candies.monster" : "";
    await stylesheet("/assets/static/css/sitemenu.css");

    const logo = document.querySelector(".sitemaplogo") || element("button", "sitemaplogo innerlogo clickable");
    if (!homepage) {
        const picture = element("picture");
        const source = element("source");
        source.media = "(min-width: 800px)";
        source.srcset = "/assets/images/branding/logo.svg";
        source.width = 4717;
        source.height = 2362;
        const image = element("img");
        image.src = "/assets/images/branding/logotiny.webp";
        image.alt = "candies.monster";
        image.draggable = false;
        picture.append(source, image);
        logo.append(picture);
        const back = document.querySelector(".pageback");
        if (!back) logo.classList.add("logowithoutback");
        document.body.append(logo);
        document.documentElement.classList.add("sitehaslogo");
    }
    logo.setAttribute("aria-expanded", "false");

    const menu = document.querySelector(".sitemap") || element("nav", "sitemap");
    menu.hidden = true;
    document.body.append(menu);
    const docs = link("docs", homepage ? "#documentation" : live + "/#documentation");
    const credits = link("credits", homepage ? "#credits" : live + "/#credits");
    const github = link("github", "https://github.com/sogful/candies.monster");
    const buttons = homepage ? element("button", "sitemapbuttons clickable", "buttons") :
        link("buttons", live + "/?buttons=1");
    const feedbackbutton = offline ? link("feedback", live + "/?feedback=1") : element("button", "clickable", "feedback");
    feedbackbutton.classList.add("sitemapsection");
    const download = offline ? link("download", live + "/") : element("button", "clickable", "download");
    menu.prepend(docs, credits, github, feedbackbutton, download, buttons);
    const status = element("small", "sitemapstatus");
    status.setAttribute("role", "status");
    menu.append(status);

    function position() {
        if (menu.hidden) return;
        const bounds = logo.getBoundingClientRect();
        const beside = homepage && !matchMedia("(max-width: 700px) and (min-height: 501px)").matches &&
            !document.documentElement.classList.contains("oldhome");
        const left = beside ? bounds.right + 5 : bounds.left;
        const top = beside ? bounds.top : bounds.bottom + 5;
        menu.style.left = Math.max(5, Math.min(left, innerWidth - menu.offsetWidth - 5)) + "px";
        menu.style.top = Math.max(5, Math.min(top, innerHeight - menu.offsetHeight - 5)) + "px";
    }
    function close() {
        menu.hidden = true;
        logo.setAttribute("aria-expanded", "false");
    }
    logo.addEventListener("click", () => {
        menu.hidden = !menu.hidden;
        logo.setAttribute("aria-expanded", String(!menu.hidden));
        if (!menu.hidden) document.dispatchEvent(new Event("closesitebuttons"));
        position();
    });
    menu.addEventListener("click", event => {
        if (event.target.closest("a")) close();
    });
    document.addEventListener("pointerdown", event => {
        if (!menu.contains(event.target) && !logo.contains(event.target)) close();
    });
    document.addEventListener("keydown", event => {
        if (event.key !== "Escape" || menu.hidden) return;
        close();
        logo.focus({preventScroll: true});
    });
    for (const type of ["closesitemap", "homeviewchange"]) document.addEventListener(type, close);
    window.addEventListener("resize", position, {passive: true});
    document.addEventListener("scroll", position, {capture: true, passive: true});

    if (homepage) buttons.addEventListener("click", () => {
        close();
        document.dispatchEvent(new Event("showsitebuttons"));
    });
    if (!homepage) {
        for (const [control, view] of [[docs, "documentation"], [credits, "credits"]]) {
            control.addEventListener("click", async event => {
                if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                close();
                await Promise.all([
                    stylesheet("/src/css/browser/discord.css"),
                    stylesheet("/src/css/site/documents.css"),
                ]);
                const {opendocument} = await import("./documentoverlay.js");
                opendocument(logo, view);
            });
        }
    }
    if (offline) return;

    let opening = false;
    async function openfeedback() {
        if (opening || document.querySelector(".feedbackdialog[open]")) return;
        opening = true;
        close();
        await stylesheet("/src/css/browser/discord.css");
        opening = false;
        feedback(logo);
    }
    feedbackbutton.addEventListener("click", openfeedback);
    if (new URLSearchParams(location.search).has("feedback")) openfeedback();

    download.addEventListener("click", async () => {
        download.disabled = true;
        status.textContent = "preparing download…";
        try {
            const {downloadpage} = await import("./offline.js");
            await downloadpage(text => {status.textContent = text; position()});
            status.textContent = "download ready";
        } catch (error) {
            console.error("could not prepare offline download", error);
            status.textContent = "could not prepare the download";
        } finally {
            download.disabled = false;
            position();
        }
    });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, {once: true});
else initialize();
