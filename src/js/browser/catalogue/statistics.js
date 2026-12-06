import {requiredgame} from "./unsupported.js";
import {offline} from "./offline.js";
import {confirmcreator} from "./creator.js";

export async function refresh(entry) {
    if (!entry.detailurl || offline()) return entry;
    const response = await fetch(entry.detailurl, {credentials: "omit"});
    if (!response.ok) throw new Error("Level information unavailable");
    const data = await response.json();
    if (data.id !== entry.id) throw new Error("Invalid level information");
    entry.revisions = Array.isArray(data.revisions) ? data.revisions : entry.revisions;
    if (!entry.revision && data.primaryfile !== undefined) {
        const file = data.files?.find(file => file.id === data.primaryfile);
        const url = file ? new URL("/levels/" + entry.id + "/files/" + file.id, entry.detailurl).href : "";
        if (url !== entry.file) {entry.file = url; entry.filename = file?.name || ""; entry.objects = null; entry.filechanged = true}
    }
    entry.title = typeof data.title === "string" ? data.title : entry.title;
    entry.tags = Array.isArray(data.tags) ? data.tags : entry.tags;
    entry.created = typeof data.created === "string" ? data.created : entry.created;
    entry.rating = Number.isSafeInteger(data.rating) && data.rating >= 0 ? data.rating : entry.rating;
    if (data.discordrating !== undefined) {entry.discordrating = data.discordrating; entry.sitefavourites = data.sitefavourites}
    entry.reactions = Array.isArray(data.reactions) ? data.reactions : entry.reactions;
    entry.plays = Number.isSafeInteger(data.plays) && data.plays >= 0 ? data.plays : entry.plays;
    entry.description = typeof data.description === "string" ? data.description : entry.description;
    if (!entry.revision && entry.requirementsfile !== entry.file && Array.isArray(data.requirements)) entry.requirements = data.requirements;
    const engine = requiredgame(entry);
    if (engine !== entry.engine) {entry.engine = engine; entry.filechanged = true}
    entry.creatorid = data.author?.id || entry.creatorid;
    const name = data.author?.name;
    const verified = confirmcreator({...data.author, checked: data.author?.checked || data.reactionsupdated});
    entry.creator = verified?.name || (name && !/^\d{17,22}$/.test(name) ? name : entry.creator);
    return entry;
}

/*//////////////////////////////////////////////////////////////////////*/

export async function played(entry) {
    if (!entry.playurl || offline()) return entry;
    const response = await fetch(entry.playurl, {method: "POST", credentials: "omit", keepalive: true});
    if (!response.ok) throw new Error("Play count unavailable");
    const data = await response.json();
    if (Number.isSafeInteger(data.plays) && data.plays >= 0) entry.plays = data.plays;
    return entry;
}
