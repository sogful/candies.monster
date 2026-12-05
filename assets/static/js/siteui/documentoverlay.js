import {popup} from "/src/js/browser/popup.js";
import {loadcredits} from "/src/js/site/credits.js";

let source;

function documents() {
    source ||= fetch("/index.html").then(async response => {
        if (!response.ok) throw new Error("site information unavailable");
        return new DOMParser().parseFromString(await response.text(), "text/html");
    }).catch(error => {
        source = null;
        throw error;
    });
    return source;
}

export async function opendocument(logo, view) {
    if (document.querySelector(".sitedocument[open]")) return;
    const {dialog, actions, open} = popup(logo, "", view);
    dialog.classList.add("sitedocument");
    const scroll = document.createElement("div");
    scroll.className = "documentscroll";
    scroll.tabIndex = 0;
    scroll.textContent = "loading…";
    scroll.setAttribute("aria-busy", "true");
    actions.append(scroll);
    open();
    logo.setAttribute("aria-expanded", "false");
    try {
        const content = (await documents()).querySelector("." + view + "view");
        if (!content) throw new Error("missing site information");
        if (!dialog.open) return;
        const article = document.importNode(content, true);
        scroll.replaceChildren(article);
        const credits = article.querySelector(".creditscontent");
        if (credits) {
            await loadcredits(credits);
            article.classList.add("creditsready");
        }
    } catch {
        scroll.textContent = "could not load " + view;
        source = null;
    } finally {
        scroll.removeAttribute("aria-busy");
    }
}
