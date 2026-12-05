export function pagetips(scroller) {
    if (document.documentElement.classList.contains("oldmode")) return;

    const tip = document.createElement("div");
    tip.className = "downloadpopup sitepagetip";
    tip.hidden = true;
    const title = document.createElement("div");
    title.className = "downloadheading";
    const description = document.createElement("div");
    description.className = "downloadnotes";
    const visit = document.createElement("a");
    visit.className = "sitevisit buttonart clickable";
    visit.textContent = "visit";
    tip.append(title, description, visit);
    document.body.append(tip);

    const topbar = matchMedia("(max-width: 700px) and (min-height: 501px)");
    const sidebar = scroller.closest(".sidebar");
    let current;
    let touch = false;
    const descriptions = new WeakMap();
    const navlink = target => target.closest(".navlink");
    function hide() {
        current = null;
        tip.hidden = true;
    }
    function show(link, tapped) {
        const name = link.querySelector("img")?.alt;
        if (!name) return;
        if (!descriptions.has(link)) {
            descriptions.set(link, link.title || "");
            link.removeAttribute("title");
        }
        current = link;
        touch = tapped;
        tip.classList.toggle("tapped", tapped);
        title.textContent = name;
        description.textContent = descriptions.get(link);
        visit.href = link.href;
        visit.hidden = !tapped;
        tip.hidden = false;
        const bounds = link.getBoundingClientRect();
        const beside = bounds.right + 10 + tip.offsetWidth < innerWidth &&
            scroller.offsetHeight > scroller.offsetWidth;
        const left = beside ? bounds.right + 10 : bounds.left + (bounds.width - tip.offsetWidth) / 2;
        const below = Math.max(bounds.bottom, topbar.matches ? sidebar.getBoundingClientRect().bottom : 0) + 8;
        const top = beside ? bounds.top : below + tip.offsetHeight < innerHeight ?
            below : bounds.top - tip.offsetHeight - 8;
        tip.style.left = Math.max(8, Math.min(left, innerWidth - tip.offsetWidth - 8)) + "px";
        tip.style.top = Math.max(8, Math.min(top, innerHeight - tip.offsetHeight - 8)) + "px";
    }

    scroller.addEventListener("pointerover", event => {
        const link = navlink(event.target);
        if (link && event.pointerType === "mouse" && !link.contains(event.relatedTarget)) show(link, false);
    });
    scroller.addEventListener("pointerout", event => {
        if (!touch && current?.contains(event.target) && !current.contains(event.relatedTarget)) hide();
    });
    let touchlink;
    scroller.addEventListener("pointerdown", event => {
        touchlink = event.pointerType === "touch" || event.pointerType === "pen" ? navlink(event.target) : null;
    });
    scroller.addEventListener("pointercancel", () => {touchlink = null});
    scroller.addEventListener("click", event => {
        const link = navlink(event.target);
        if (!link || link !== touchlink || event.detail === 0 || event.defaultPrevented) return;
        touchlink = null;
        if (touch && current === link) return;
        event.preventDefault();
        show(link, true);
    }, true);
    scroller.addEventListener("focusin", event => {
        const link = navlink(event.target);
        if (link && link.matches(":focus-visible")) show(link, false);
    });
    scroller.addEventListener("focusout", event => {if (!touch && current === event.target) hide()});
    document.addEventListener("pointerdown", event => {
        if (!tip.contains(event.target) && !current?.contains(event.target)) hide();
    });
    document.addEventListener("keydown", event => {if (event.key === "Escape") hide()});
    document.addEventListener("homeviewchange", hide);
    document.addEventListener("closesitemap", hide);
    window.addEventListener("resize", hide, {passive: true});
    scroller.addEventListener("scroll", hide, {passive: true});
}
