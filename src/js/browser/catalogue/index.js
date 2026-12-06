import {requiredgame} from "./unsupported.js";
import {attach, candydata} from "../candylist/data.js";
import {tagdata, canonicaltags} from "./metadata.js";
import {communitybase} from "../detail/community.js";
import {configuration} from "./service.js";
import {synclibrary} from "./library.js";
import {offline} from "./offline.js";
import {confirmcreator, trackcreators} from "./creator.js";

export async function catalogue() {
    const {endpoint, forum} = await configuration;
    if (!endpoint) return [];
    const base = new URL(communitybase || endpoint);
    const library = await synclibrary(base).catch(() => null);
    const data = library || await live(base);
    const additional = candydata(base);
    await tagdata;
    if (!Array.isArray(data.levels)) throw new Error("Invalid catalogue");
    const names = new Map(data.levels.filter(level => level.author?.name && !/^\d{17,22}$/.test(level.author.name)).map(level => [level.author.id, level.author.name]));
    for (const author of new Map(data.levels.filter(level => level.author?.checked).map(level => [level.author.id, level.author])).values()) {
        confirmcreator(author);
    }
    const entries = data.levels.flatMap(level => {
        if (!/^\d{17,22}$/.test(level.id) || !Array.isArray(level.files)) return [];
        const file = level.files.find(file => /^\d{17,22}$/.test(file.id) && (level.primaryfile === undefined ? /\.(xml|json)$/i.test(file.name) : file.id === level.primaryfile));
        if (!file) return [];
        return [{
            id: level.id, title: level.title, creator: names.get(level.author?.id) || "Deleted User",
            creatorid: level.author?.id || "", duplicateof: level.duplicateof || null,
            forum: level.forum || forum, locked: level.locked === true,
            contests: Array.isArray(level.contests) ? level.contests : [],
            notable: Array.isArray(level.features) ? level.features : [], levelerror: level.levelerror || null,
            description: level.description || "", file: file ? new URL(`/levels/${level.id}/files/${file.id}`, base).href : "",
            engine: requiredgame(level),
            requirements: Array.isArray(level.requirements) ? level.requirements : [],
            filename: file?.name || "", revisions: Array.isArray(level.revisions) ? level.revisions : [], background: "/assets/images/level/box1.webp", features: [],
            detailurl: new URL(`/levels/${level.id}`, base).href,
            playurl: new URL(`/levels/${level.id}/plays`, base).href,
            rating: Number.isSafeInteger(level.rating) && level.rating >= 0 ? level.rating : null,
            discordrating: level.discordrating, sitefavourites: level.sitefavourites,
            tags: canonicaltags(Array.isArray(level.tags) ? level.tags : []),
            created: level.created || new Date(Number((BigInt(level.id) >> 22n) + 1420070400000n)).toISOString(),
            reactions: Array.isArray(level.reactions) ? level.reactions : [],
            plays: Number.isSafeInteger(level.plays) && level.plays >= 0 ? level.plays : null,
            downloads: null, likes: null, objects: Number.isSafeInteger(level.objects) ? level.objects : null
        }];
    });
    trackcreators(entries);
    return attach(entries, await additional);
}

async function live(base) {
    if (offline()) throw new Error("Levels have not been downloaded on this device");
    const response = await fetch(new URL("/levels", base));
    if (!response.ok) throw new Error("Levels unavailable");
    return response.json();
}
