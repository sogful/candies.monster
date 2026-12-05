import {credits} from "/src/js/site/credits.js";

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

export async function opendocument(trigger, view) {
    if (document.querySelector(".sitedocument")) return;
    const creditview = view === "credits";
    const dialog = document.createElement("dialog");
    dialog.className = "sitedocument " + (creditview ? "sitedocumentcredits" : "sitedocumentation");
    const dismiss = document.createElement("button");
    dismiss.type = "button";
    dismiss.className = creditview ? "documentclose clickable" : "documentback clickable";
    const icon = document.createElement("img");
    icon.src = creditview ? "/assets/images/icons/x.svg" : "/assets/images/buttons/back.png";
    icon.alt = creditview ? "close credits" : "back";
    icon.draggable = false;
    dismiss.append(icon);

    const scroll = document.createElement("div");
    scroll.className = "documentscroll";
    scroll.tabIndex = 0;
    scroll.setAttribute("aria-busy", "true");
    const status = document.createElement("p");
    status.className = "documentpage documentloadstatus";
    status.setAttribute("role", "status");
    status.textContent = "loading…";
    scroll.append(status);

    let roll;
    dismiss.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
        roll?.destroy();
        dialog.remove();
        if (trigger.isConnected) trigger.focus({preventScroll: true});
    }, {once: true});
    dialog.append(dismiss, scroll);
    document.body.append(dialog);
    dialog.showModal();
    dismiss.focus({preventScroll: true});
    trigger.setAttribute("aria-expanded", "false");

    try {
        const content = (await documents()).querySelector("." + view + "view");
        if (!content) throw new Error("missing site information");
        if (!dialog.open) return;
        const article = document.importNode(content, true);
        scroll.replaceChildren(article);
        if ("ariaLabelledByElements" in dialog) dialog.ariaLabelledByElements = [article.querySelector(".documenttitle")];
        if (creditview) {
            roll = credits(scroll, article);
            await roll.open();
        }
    } catch {
        status.textContent = "could not load " + view;
        scroll.replaceChildren(status);
        source = null;
    } finally {
        scroll.removeAttribute("aria-busy");
    }
}
