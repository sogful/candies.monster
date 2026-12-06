const profiles = new WeakMap();
const artgroups = new WeakMap();
const tabfitters = new WeakMap();

export function isregionalgame(game) {
    return game.circle === "regional" || game.channel === "regional";
}

export function versiontab(platform, regional) {
    return regional ? platform + "/regional" : platform;
}

export function gamecluster(game) {
    return game.circle || game.channel || "primary";
}

export function updateversiontabs(buttons, selected, available, regional = false) {
    for (const button of buttons) {
        const tab = button.dataset.platform;
        const active = tab === "regional" ? regional : tab === selected;
        button.classList.toggle("gold", active);
        button.setAttribute("aria-pressed", String(active));
        button.disabled = !available.has(tab);
    }
}

export function versionscroller(panel) {
    const tabs = panel.querySelector(".searchplatforms");
    const mobile = matchMedia("(max-width: 650px)");
    function fitplatforms() {
        if (!tabs?.clientWidth) return;
        const left = tabs.scrollLeft;
        tabs.classList.remove("compactplatformicons");
        tabs.classList.toggle("compactplatformicons", mobile.matches && tabs.scrollWidth > tabs.clientWidth + 1);
        if (left) tabs.scrollLeft = left;
    }
    if (tabs) {
        tabfitters.set(panel, fitplatforms);
        new ResizeObserver(fitplatforms).observe(tabs);
        const clusters = tabs.querySelector(".detailclusters");
        if (clusters) {
            new MutationObserver(fitplatforms).observe(clusters, {childList: true, attributes: true, attributeFilter: ["hidden"]});
        }
        window.addEventListener("resize", fitplatforms, {passive: true});
        document.fonts?.addEventListener("loadingdone", fitplatforms);
    }
    const scroll = panel.querySelector(".archivescroll") || panel;
    scroll.addEventListener("scroll", () => scroll.classList.toggle("fadeabove", scroll.scrollTop > 0), {passive: true});
    return scroll;
}

export function fitversiontabs(panel) {
    tabfitters.get(panel)?.();
}

export function formatversioncounts(games, versions) {
    return `${games} ${games === 1 ? "game" : "games"}\n${versions} ${versions === 1 ? "version" : "versions"}`;
}

/*//////////////////////////////////////////////////////////////////////*/

function cataloguetitle(value, system) {
    let title = String(value || "").normalize("NFKC").toLowerCase();
    const suffix = system && " (" + system.toLowerCase() + ")";
    if (suffix && title.endsWith(suffix)) title = title.slice(0, -suffix.length);
    return title.replace(/\s+free$/, "").replace(/[^\p{L}\p{N}]+/gu, "");
}

function familyprofile(game) {
    if (profiles.has(game)) return profiles.get(game);
    const titles = [game.name].flat().map(name => cataloguetitle(name, game.system)).filter(name => name && name !== "unknowntitle");
    const art = [game.icon].flat().map(icon => icon?.match(/\/icons\/games\/([^/]+)\//)?.[1])
        .filter(icon => icon && icon !== "unknown");
    const profile = {
        titles: new Set(titles),
        art: new Set(art),
        packages: new Set([game.package].flat().filter(Boolean))
    };
    profiles.set(game, profile);
    return profile;
}

function platformart(games) {
    if (artgroups.has(games)) return artgroups.get(games);
    const seen = new Set();
    const shared = new Set();
    for (const game of games.filter(game => !game.channel)) {
        for (const icon of familyprofile(game).art) {
            if (seen.has(icon)) shared.add(icon);
            seen.add(icon);
        }
    }
    artgroups.set(games, shared);
    return shared;
}

function familymatch(left, right, sharedart) {
    const title = [...left.titles].some(value => right.titles.has(value));
    const art = [...left.art].filter(value => right.art.has(value));
    if ([...left.packages].some(value => right.packages.has(value))) return 4;
    if (title && art.length) return 3;
    if (title && (!left.titles.has("cuttherope") || !left.art.size || !right.art.size)) return 2;
    return art.some(value => !sharedart.has(value)) ? 1 : 0;
}

export function relatedgametabs(game, home, platforms, showunavailable) {
    const tabs = new Map();
    const homefamily = home.games.find(candidate => candidate.familykey === game.familykey && !candidate.channel);
    const identity = familyprofile(homefamily || game);
    const related = platforms.filter(platform => platform.layer === game.layer && platform.games);
    const sharedart = new Set(related.flatMap(platform => [...platformart(platform.games)]));
    for (const platform of related) {
        const matches = new Map();
        const scores = new Map();
        const families = new Map(platform.games.filter(candidate => !candidate.channel).map(candidate => [candidate.familykey, candidate]));
        for (const candidate of platform.games) {
            if (!showunavailable && !candidate.available) continue;
            if (platform === home && candidate.familykey !== game.familykey) continue;
            const cluster = gamecluster(candidate);
            const similarity = platform === home ? 5 : familymatch(identity, familyprofile(families.get(candidate.familykey) || candidate), sharedart);
            if (!similarity) continue;
            const score = similarity * 100 + candidate.importance;
            if (score <= (scores.get(cluster) || 0)) continue;
            scores.set(cluster, score);
            matches.set(cluster, candidate);
        }
        if (platform === home && (showunavailable || game.available)) matches.set(gamecluster(game), game);
        if (matches.size) tabs.set(platform.name, matches);
    }
    return tabs;
}
