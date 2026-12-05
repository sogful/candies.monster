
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

    const legacyfooter = () => document.documentElement.classList.contains("oldhome");

    const menu = document.querySelector(".sitemap") || element("nav", "sitemap");
    const drawer = homepage ? document.querySelector(".buttondrawer") : null;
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
    const buttons = homepage ? element("button", "sitemapbuttons clickable", "buttons") :
        link("buttons", live + "/?buttons=1");
    if (homepage) buttons.setAttribute("aria-expanded", String(!drawer.hidden));
    const feedbackbutton = offline ? link("feedback", live + "/?feedback=1") : element("button", "clickable", "feedback");
    feedbackbutton.classList.add("sitemapsection");
    const download = offline ? link("download", live + "/") : element("button", "clickable", "download");
    menu.prepend(docs, credits, github, feedbackbutton, buttons);
    // buttons.before(download);
    const status = element("small", "sitemapstatus");
    status.setAttribute("role", "status");
    menu.append(status);

    function close() {
        menu.hidden = !legacyfooter();
        trigger.setAttribute("aria-expanded", "false");
        if (drawer && !drawer.hidden) document.dispatchEvent(new Event("closesitebuttons"));
    }
    trigger.addEventListener("click", () => {
        if (!menu.hidden) close();
        else {
            menu.hidden = false;
            trigger.setAttribute("aria-expanded", "true");
        }
    });
    document.dispatchEvent(new Event("sitemapready"));
    menu.addEventListener("click", event => {
        if (event.target.closest("a, .archiveinfobutton")) close();
    });
    document.addEventListener("pointerdown", event => {
        if (!menu.contains(event.target) && !trigger.contains(event.target) && !drawer?.contains(event.target)) close();
    });
    document.addEventListener("keydown", event => {
        if (event.key !== "Escape" || menu.hidden || legacyfooter() || drawer && !drawer.hidden) return;
        close();
        trigger.focus({preventScroll: true});
    });
    for (const type of ["closesitemap", "homeviewchange"]) document.addEventListener(type, close);

    if (homepage) buttons.addEventListener("click", () => {
        document.dispatchEvent(new Event(drawer.hidden ? "showsitebuttons" : "closesitebuttons"));
    });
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
