let old = false;
try {old = localStorage.getItem("homeversion") === "old"} catch {}
const footer = document.querySelector(".sitemap");
const switcher = document.createElement("a");
switcher.className = "sitemapsection";
switcher.href = location.pathname;
switcher.textContent = old ? "new site" : "old site";
switcher.addEventListener("click", event => {
    event.preventDefault();
    try {localStorage.setItem("homeversion", old ? "new" : "old")} catch {}
    const destination = new URL(location.href);
    destination.searchParams.delete("old");
    destination.hash = "";
    location.replace(destination.href);
});
footer.append(switcher);

/*//////////////////////////////////////////////////////////////////////*/

if (old) {
    document.documentElement.classList.add("oldmode");
    function reload(anchor, view) {
        anchor.addEventListener("click", event => {
            if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            const destination = new URL(location.href);
            destination.hash = view;
            history.pushState(null, "", destination);
            location.reload();
        });
    }
    const levels = document.createElement("a");
    levels.className = "navlink legacylevels";
    levels.href = "#levels";
    reload(levels, "levels");
    const image = document.createElement("img");
    image.className = "button clickable";
    image.src = "/assets/images/buttons/pages/levels.webp";
    image.alt = "levels";
    levels.title = "browse custom Cut the Rope levels";
    levels.append(image);
    const site = document.querySelector(".site");
    document.querySelector(".bignav").prepend(levels);
    const labels = new Map([
        ["/versions/", "game versions"], ["/preview/", "preview"], ["/split/", "splitter"],
        ["/fonts/", "font gen"], ["/leaderboards/", "scores"], ["/music/", "music"],
        ["/cards.html", "cards"], ["/comics.html", "comics"], ["/snow.html", "snow!"]
    ]);
    for (const link of document.querySelectorAll(".navlink")) {
        const icon = link.querySelector("img");
        const name = labels.get(new URL(link.href).pathname) || icon?.alt;
        if (!name) continue;
        if (icon) icon.alt = "";
        const label = document.createElement("span");
        label.className = "buttonlabel";
        label.textContent = name;
        link.append(label);
    }
    const bottom = document.createElement("footer");
    bottom.className = "legacyfooter";
    site.append(bottom);
    const back = document.createElement("a");
    back.className = "legacyback clickable";
    back.href = "#";
    back.setAttribute("aria-label", "back to home");
    const arrow = document.createElement("img");
    arrow.src = "/assets/images/buttons/back.png";
    arrow.alt = "";
    back.append(arrow);
    reload(back, "");
    const exit = back.cloneNode(true);
    exit.className = "legacyexit clickable";
    reload(exit, "");
    site.append(exit);
    const logo = document.querySelector(".homelink source");
    logo.media = "all";
    function render() {
        const home = !location.hash || location.hash === "#";
        document.documentElement.classList.toggle("oldhome", home);
        bottom.hidden = !home;
        if (home && footer.parentElement !== bottom) bottom.append(footer);
        if (!home && footer.parentElement === bottom) document.body.append(footer);
        footer.hidden = !home;
        back.hidden = !location.hash.startsWith("#levels");
        window.dispatchEvent(new Event("resize"));
    }
    window.addEventListener("hashchange", render);
    window.addEventListener("popstate", render);
    render();
    const top = document.querySelector(".filtertop") || await new Promise(resolve => {
        const observer = new MutationObserver(() => {
            const top = document.querySelector(".filtertop");
            if (top) {observer.disconnect(); resolve(top)}
        });
        observer.observe(document.querySelector(".levelbrowser"), {childList: true, subtree: true});
    });
    top.prepend(back);
}
