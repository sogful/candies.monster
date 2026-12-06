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
    levels.className = "navlink";
    levels.href = "#levels";
    const levelsicon = document.createElement("img");
    levelsicon.className = "button clickable";
    levelsicon.src = "/assets/images/buttons/pages/levels.webp";
    levelsicon.alt = "levels";
    levelsicon.width = levelsicon.height = 220;
    levelsicon.draggable = false;
    levels.append(levelsicon);
    reload(levels, "levels");
    const site = document.querySelector(".site");
    const links = new Map([...document.querySelectorAll(".navlink")].map(link => [new URL(link.href).pathname, link]));
    const big = ["/raw2png/", "/versions/", "/music/", "/split/", "/fonts/"];
    const small = ["/preview/", "/cards.html", "/comics.html", "/snow.html", "/merch/", "/xml2json/", "/edit/", "/leaderboards/"];
    document.querySelector(".bignav").replaceChildren(...big.map(path => links.get(path)));
    document.querySelector(".smallnav").replaceChildren(...small.map(path => links.get(path)), levels);
    const labels = new Map([
        ["/versions/", "game versions"], ["/preview/", "preview"], ["/split/", "sheet splitter"],
        ["/fonts/", "font generator"], ["/music/", "music player"],
        ["/cards.html", "cards"], ["/comics.html", "comics"], ["/snow.html", "snow!"]
    ]);
    for (const link of document.querySelectorAll(".navlink")) {
        const icon = link.querySelector("img");
        const name = labels.get(new URL(link.href).pathname) || icon?.alt;
        if (!name) continue;
        if (icon) icon.alt = name;
        const label = document.createElement("span");
        label.className = "buttonlabel";
        label.setAttribute("aria-hidden", "true");
        label.textContent = name;
        link.append(label);
    }
    const bottom = document.createElement("footer");
    bottom.className = "legacyfooter";
    const badges = document.querySelector(".buttondrawer");
    bottom.append(badges);
    site.append(bottom);
    const song = new Audio();
    song.preload = "none";
    song.src = "/assets/audio/music/theme.opus";
    song.loop = true;
    const music = document.createElement("button");
    music.type = "button";
    music.className = "legacymusic clickable";
    const musicicon = document.createElement("img");
    musicicon.draggable = false;
    music.append(musicicon);
    bottom.append(music);
    function updatemusic() {
        const playing = !song.paused;
        musicicon.src = playing ? "/assets/images/misc/music.png" : "/assets/images/misc/nomusic.png";
        musicicon.alt = playing ? "pause theme music" : "play theme music";
        music.setAttribute("aria-pressed", String(playing));
    }
    music.addEventListener("click", () => {
        if (song.paused) void song.play().catch(updatemusic);
        else song.pause();
    });
    song.addEventListener("play", updatemusic);
    song.addEventListener("pause", updatemusic);
    updatemusic();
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
        badges.hidden = !home;
        if (!home) song.pause();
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
