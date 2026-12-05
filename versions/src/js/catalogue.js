import {versionsfor} from "./catalogue/versions.js";
import {downloadfilter, platformfilter, releasematches} from "./catalogue/searchfilters.js";

/*//////////////////////////////////////////////////////////////////////*/

const indexes = new WeakMap();

function values(value) {
    return Array.isArray(value) ? value : [value];
}

function text(values) {
    return values.filter(value => value != null).join(" ").normalize("NFKC").toLowerCase();
}

export function downloadflags(download) {
    const flags = new Set((download.flags || "").toLowerCase().split(/\s+/));
    if (/\bteraleak\b|\/leaks\/teraleak\//i.test(text([download.label, download.note, download.url]))) flags.add("teraleak");
    if (/\bzeptoapp\b|\/leaks\/zeptoapp\//i.test(text([download.label, download.note, download.url]))) flags.add("zeptoapp");
    if (/\bunlocked\b|\bunlock(?:s|ing)? all\b|\b(?:free|unlimited|infinite) (?:money|coins|currency|gems)\b/i.test(text([download.label, download.note]))) flags.add("unlocked");
    return flags;
}

function searchbranches(query) {
    return text([query]).trim().split(/\s+or\s+/).map(branch => {
        const terms = [];
        const flags = [];
        const availability = [];
        const starred = [];
        const filters = [];
        const platforms = [];
        const releases = [];
        for (const token of branch.split(/\s+/).filter(Boolean)) {
            const flag = token.match(/^is(teraleak|zeptoapp|unlocked):(true|false)$/);
            const downloads = token.match(/^hasdownloads:(true|false)$/);
            const recommendation = token.match(/^isstarred:(true|false)$/);
            const parameter = token.match(/^(size|arch|architecture|platform|source):(.+)$/);
            if (parameter) {
                const [, name, value] = parameter;
                const platform = name === "platform" && platformfilter(value);
                if (platform === "group") platforms.push(value);
                else if (platform) releases.push(platform);
                else filters.push(downloadfilter(name, value));
            } else if (flag) flags.push([flag[1], flag[2] === "true"]);
            else if (downloads) availability.push(downloads[1] === "true");
            else if (recommendation) starred.push(recommendation[1] === "true");
            else terms.push(token);
        }
        return {terms, flags, availability, starred, filters, platforms, releases};
    }).filter(branch => Object.values(branch).some(values => values.length));
}

export function searchindex(platforms) {
    return platforms.flatMap(platform => {
        if (!platform.cache || !platform.games) return [];
        if (!indexes.has(platform.cache)) {
            const records = platform.games.flatMap(game => values(game.package).map((pkg, index) => {
                const value = name => values(game[name])[index] || "";
                const name = value("name");
                const description = value("description");
                const key = value("verkey") || pkg;
                const heading = text([name, pkg, value("internal").replaceAll("?", ""), description]);
                const versions = versionsfor(platform.cache, key).map(version => {
                    const common = text([heading, version.version, version.details]);
                    const downloads = version.downloads.map(download => ({download, text: text(Object.values(download)), flags: downloadflags(download)}));
                    return {version, common, downloads, text: text([common, ...downloads.map(download => download.text)])};
                });
                return {game, index, platform: platform.name, name, package: pkg, description, heading, versions};
            }));
            indexes.set(platform.cache, records);
        }
        return indexes.get(platform.cache);
    });
}

export function findresults(records, query, showunavailable) {
    const branches = searchbranches(query);
    const matches = (branch, value) => branch.terms.every(term => value.includes(term));
    const needsdownload = branch => branch.flags.length || branch.filters.length;
    const headingmatches = (record, branches) => branches.some(branch => !needsdownload(branch) && !branch.starred.length &&
        !branch.releases.length &&
        (!branch.availability.length || !record.versions.length && branch.availability.every(value => !value)) &&
        matches(branch, record.heading));
    const detailmatches = (value, branches) => branches.some(branch => branch.terms.length && matches(branch, text([value])));
    const games = new Set();
    const results = [];
    for (const record of records) {
        if (!showunavailable && !record.versions.some(item => !item.version.unavailable)) continue;
        const applicable = branches.filter(branch => branch.platforms.every(value => value === record.platform));
        if (!applicable.length) continue;
        const heading = headingmatches(record, applicable);
        const versions = record.versions.flatMap(item => {
            const downloadable = !item.version.unavailable;
            if (!showunavailable && !downloadable) return [];
            let found = false;
            let all = false;
            const downloads = new Set();
            for (const branch of applicable) {
                if (!releasematches(branch.releases, item.version.version)) continue;
                if (!branch.availability.every(value => value === downloadable)) continue;
                if (!branch.starred.every(value => value === item.version.starred)) continue;
                if (!matches(branch, item.text)) continue;
                const required = branch.terms.filter(term => !item.common.includes(term));
                const filtered = needsdownload(branch);
                if (!filtered) {
                    found = true;
                    if (!required.length) {
                        all = true;
                        break;
                    }
                }
                for (const download of item.downloads) {
                    if (!branch.flags.every(([flag, enabled]) => download.flags.has(flag) === enabled)) continue;
                    if (filtered && !required.every(term => download.text.includes(term))) continue;
                    if (!filtered && !required.some(term => download.text.includes(term))) continue;
                    if (!branch.filters.every(filter => filter(download.download))) continue;
                    downloads.add(download.download);
                    found = true;
                }
            }
            if (!found) return [];
            return {
                version: item.version,
                details: detailmatches(item.version.details, applicable),
                downloads: !all && downloads.size ? downloads : null
            };
        });
        if (!heading && !versions.length) continue;
        games.add(record.game);
        results.push({
            record, versions,
            description: detailmatches(record.description, applicable)
        });
    }
    return {results, games};
}
