import {spinner} from "/assets/static/js/images/spinner.js";
import {offline} from "./offline.js";
const requests = new Map();
const known = new Map();
const profiles = new Map();
const records = new Map();
const storageprefix = "cdm.creator.";
const validid = id => /^\d{17,22}$/.test(id || "");

function savedprofile(id) {
    if (!validid(id)) return null;
    if (!profiles.has(id)) {
        let saved = null;
        try {saved = JSON.parse(localStorage.getItem(storageprefix + id))} catch {}
        profiles.set(id, saved);
    }
    return profiles.get(id);
}

function drawprofile(node, data) {
    if (node.dataset.creatorfield === "avatar") {
        if (/^https:\/\/cdn\.discordapp\.com\/(?:guilds\/|avatars\/|embed\/avatars\/)/.test(data?.avatar || "") &&
            node.getAttribute("src") !== data.avatar) node.src = data.avatar;
    } else if (node.dataset.creatorfield === "username") {
        const value = data?.username ? "@" + data.username : (node.dataset.creatorfallback || "");
        if (node.textContent !== value) node.textContent = value;
    } else {
        const value = data?.name || node.dataset.creatorfallback || "";
        if (node.textContent !== value) node.textContent = value;
    }
}

export function bindcreator(node, id, fallback = "", field = "name") {
    if (!validid(id)) {node.textContent = fallback; return}
    node.dataset.creatorprofile = id;
    node.dataset.creatorfield = field;
    node.dataset.creatorfallback = fallback || "";
    drawprofile(node, savedprofile(id));
}

export function trackcreators(entries) {
    records.clear();
    for (const entry of entries) {
        if (!validid(entry.creatorid)) continue;
        if (!records.has(entry.creatorid)) records.set(entry.creatorid, []);
        records.get(entry.creatorid).push(entry);
        entry.creator = savedprofile(entry.creatorid)?.name || entry.creator;
    }
}

export function confirmcreator(data, persist = true) {
    const id = data?.id;
    if (!validid(id) || !Number.isFinite(data.checked)) return;
    const previous = savedprofile(id);
    if ((previous?.checked || 0) >= data.checked) return previous;
    const name = typeof data.name === "string" && data.name.trim() && !validid(data.name) ? data.name : previous?.name || "";
    const profile = {id, checked: data.checked, name, username: data.username ?? previous?.username, avatar: data.avatar || previous?.avatar};
    profiles.set(id, profile);
    if (persist) {
        try {localStorage.setItem(storageprefix + id, JSON.stringify(profile))} catch {}
    }
    if (name !== previous?.name || profile.username !== previous?.username || profile.avatar !== previous?.avatar) {
        if (name) for (const entry of records.get(id) || []) entry.creator = name;
        for (const node of document.querySelectorAll(`[data-creatorprofile="${id}"]`)) drawprofile(node, profile);
    }
    return profile;
}

window.addEventListener("storage", event => {
    if (!event.key?.startsWith(storageprefix) || !event.newValue) return;
    try {confirmcreator(JSON.parse(event.newValue), false)} catch {}
});

export function refreshcreator(id, endpoint) {
    if (!validid(id) || !endpoint || offline()) return Promise.resolve();
    if (!requests.has(id)) {
        const url = new URL("/creators/" + id, endpoint);
        const request = fetch(url).then(response => {
            if (!response.ok) throw new Error("Profile unavailable");
            return response.json().then(data => {
                if (data.id !== id) return;
                return confirmcreator({...data, checked: data.checked || Date.parse(response.headers.get("Date")) || Date.now()});
            });
        }).finally(() => requests.delete(id));
        requests.set(id, request);
    }
    return requests.get(id);
}

/*//////////////////////////////////////////////////////////////////////*/

export function creatorlink(entry, classname, prefix = "by ") {
    const row = document.createElement("p");
    row.className = classname;
    row.append(prefix);
    if (!validid(entry.creatorid)) {row.append(entry.creator); return row}
    if (!known.has(entry.creatorid)) known.set(entry.creatorid, entry);
    const link = document.createElement("a");
    link.className = "creatorlink clickable";
    bindcreator(link, entry.creatorid, entry.creator);
    link.href = "/?author=" + entry.creatorid;
    link.draggable = false;
    link.addEventListener("click", event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !getSelection().isCollapsed) return;
        event.preventDefault();
        document.dispatchEvent(new CustomEvent("levelcreator", {detail: entry.creatorid}));
    });
    row.append(link);
    return row;
}

/*//////////////////////////////////////////////////////////////////////*/

export function profile(container, id, entries) {
    container.replaceChildren();
    const entry = entries.find(entry => entry.creatorid === id) || known.get(id);
    container.hidden = !id;
    if (!id) return;
    const back = document.createElement("button");
    back.type = "button";
    back.className = "creatorback clickable";
    back.setAttribute("aria-label", "Back to levels");
    const arrow = document.createElement("img");
    arrow.src = "/assets/images/buttons/back.png";
    arrow.alt = "";
    back.append(arrow);
    back.addEventListener("click", () => document.dispatchEvent(new Event("levelprofileback")));
    const avatar = document.createElement("div");
    avatar.className = "creatoravatar";
    if (!offline()) spinner(avatar, "Loading profile");
    const image = document.createElement("img");
    image.className = "creatorpicture";
    image.addEventListener("load", () => {
        image.hidden = false;
        avatar.querySelector(".candyloading")?.remove();
    });
    avatar.append(image);
    image.alt = "";
    image.hidden = true;
    bindcreator(image, id, "", "avatar");
    const text = document.createElement("div");
    text.className = "creatortext";
    const name = document.createElement("p");
    name.className = "creatorname";
    bindcreator(name, id, entry?.creator || "Deleted User");
    const username = document.createElement("p");
    username.className = "creatorusername";
    bindcreator(username, id, offline() ? "" : "@...", "username");
    const identifier = document.createElement("span");
    identifier.className = "creatorid";
    identifier.textContent = "(" + id + ")";
    const line = document.createElement("div");
    line.className = "creatorsubline";
    line.append(username, identifier);
    text.append(name, line);
    container.append(back, avatar, text);
    void refreshcreator(id, entry?.detailurl).catch(() => {});
}
