function placeicon(placed, ordered, size, width, stretch, gap) {
    const rows = new Set([-size / 2]);
    for (const other of placed) {
        rows.add(other.top - size - gap);
        rows.add(other.top + other.size + gap);
        rows.add(other.top + (other.size - size) / 2);
    }
    let best = null;
    function consider(left, right, top) {
        if (right < left - 0.001) return;
        const x = Math.max(left, Math.min(-size / 2, right));
        const radius = Math.hypot(Math.max(Math.abs(x), Math.abs(x + size)), Math.max(Math.abs(top), Math.abs(top + size)) / stretch);
        const score = radius + Math.hypot(x + size / 2, (top + size / 2) / stretch) * 0.01;
        if (!best || score < best.score) best = {left: x, top, size, score};
    }
    for (const top of rows) {
        let left = -width / 2;
        for (const other of ordered) {
            if (top >= other.top + other.size + gap - 0.001 || top + size + gap <= other.top + 0.001) continue;
            consider(left, other.left - size - gap, top);
            left = Math.max(left, other.left + other.size + gap);
        }
        consider(left, width / 2 - size, top);
    }
    return best;
}

/*//////////////////////////////////////////////////////////////////////*/

function seedrows(sizes) {
    const ranked = sizes.slice(0, 4).map((size, index) => ({size, index}))
        .sort((first, second) => second.size - first.size);
    return [[ranked[0], ranked[3]], [ranked[2], ranked[1]]];
}

function seedwidth(sizes) {
    return Math.max(...seedrows(sizes).map(([first, second]) => first.size + second.size));
}

function seedicons(sizes, width, gap) {
    const rows = seedrows(sizes);
    const spans = rows.map(([first, second]) => first.size + second.size + gap);
    if (Math.max(...spans) > width) return [];
    const positions = [];
    rows.forEach(([first, second], index) => {
        const span = spans[index];
        const depth = Math.max(first.size, second.size);
        const centery = (depth + gap) / 2 * (index === 0 ? -1 : 1);
        positions[first.index] = {left: -span / 2, top: centery - first.size / 2, size: first.size};
        positions[second.index] = {left: span / 2 - second.size, top: centery - second.size / 2, size: second.size};
    });
    return positions;
}

function packicons(sizes, width, height, gap) {
    const area = sizes.reduce((total, size) => total + (size + gap) ** 2, 0);
    const diameter = Math.sqrt(area * 4 / (Math.PI * 0.85));
    const ellipsewidth = Math.min(width, diameter);
    const ellipseheight = Math.min(height, diameter ** 2 / ellipsewidth);
    const stretch = ellipseheight / ellipsewidth;
    const positions = sizes.length > 3 ? seedicons(sizes, width, gap) : [];
    const ordered = positions.slice().sort((first, second) => first.left - second.left);
    for (const size of sizes.slice(positions.length)) {
        const position = placeicon(positions, ordered, size, width, stretch, gap);
        positions.push(position);
        let index = ordered.findIndex(other => other.left > position.left);
        if (index < 0) index = ordered.length;
        ordered.splice(index, 0, position);
    }
    const top = Math.min(...positions.map(position => position.top));
    const bottom = Math.max(...positions.map(position => position.top + position.size));
    const extent = Math.max(-top, bottom);
    return {
        positions: positions.map(position => ({left: position.left + width / 2, top: position.top + extent, size: position.size})),
        height: extent * 2
    };
}

/*//////////////////////////////////////////////////////////////////////*/

function iconsize(game) {
    if (game.importance <= 0) return 20;
    return Math.max(24, 50 + (game.importance - 3) * 5.7);
}

export function packcircle(games, width, height = Infinity, factor = 1) {
    if (!games.length) return {positions: [], height: 0};
    width = Math.max(1, width);
    height = Math.max(1, height);
    const gap = Math.min(4 * factor, Math.sqrt(width * height / (games.length * 4)));
    const sizes = games.map(game => iconsize(game) * factor);
    const area = sizes.reduce((total, size) => total + (size + gap) ** 2, 0);
    const widest = sizes.length > 3 ? seedwidth(sizes) : Math.max(...sizes);
    const scale = Math.min(1, (sizes.length > 3 && width > gap ? width - gap : width) / widest, Math.sqrt(width * height * Math.PI * 0.85 / (4 * area)));
    const packed = packicons(sizes.map(size => size * scale), width, height, gap);
    if (packed.height <= height) return packed;
    const fit = height / packed.height;
    return {
        positions: packed.positions.map(position => ({left: (position.left - width / 2) * fit + width / 2, top: position.top * fit, size: position.size * fit})),
        height
    };
}

/*//////////////////////////////////////////////////////////////////////*/

const regionalorbit = ["regional", "regional"];
export const orbits = [
    ["zeptoapp", "zeptoapp"], ["androidtv", "android tv"], ["primary", ""],
    ["other", "other"], ["amazon", "amazon"], ["tiertwo", "tiertwo"], regionalorbit, ["teraleak", "testflight"]
];
const primaryorbit = ["primary", ""];
const puddingorbit = ["pudding", "pudding monsters", 120];
const otherorbit = ["other", "other"];
const portsorbit = ["ports", "ports"];
const discordorbit = ["discord", "discord ports", 106];
const toolsorbit = ["tools", "tools"];
const protoplayorbit = ["protoplay", "protoplay", 84];
const enhancementorbit = ["enhancement", "enhancement", 99];
const wiporbit = ["wip", "wip"];
export const fangameorbits = [
    primaryorbit, wiporbit, enhancementorbit, protoplayorbit, portsorbit, discordorbit, toolsorbit, puddingorbit, otherorbit, regionalorbit
];
const labelheight = 20;
const labelwidth = 72;
const minimum = 18;
const orbitgap = 14;

/*//////////////////////////////////////////////////////////////////////*/

function orbitangle(seed, key) {
    let hash = 2166136261;
    for (const character of seed + "/" + key) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
    hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
    hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
    return ((hash ^ (hash >>> 16)) >>> 0) * (Math.PI * 2 / 4294967296);
}

function orbitclusters(groups, order, width, boost, density) {
    const clusters = [];
    for (const [key, label, headingwidth = labelwidth] of order) {
        const items = groups.get(key);
        if (!items.length) continue;
        const scale = key === "discord" ? 0.58 : label ? 0.72 : 1;
        const factor = scale * boost * density;
        const sizes = items.map(({game}) => game.available === false ? minimum : Math.max(minimum, iconsize(game) * factor));
        const gap = Math.min(4, 4 * density);
        const area = sizes.reduce((sum, size) => sum + (size + gap) ** 2, 0);
        const labelspan = label ? Math.min(width, headingwidth) : 0;
        const iconspan = sizes.length > 3 ? seedwidth(sizes) + gap : Math.max(...sizes);
        const wrap = Math.min(width, Math.max(labelspan, iconspan, Math.sqrt(area * 1.25)));
        const packed = packicons(sizes, wrap, Infinity, gap);
        const bounds = orbitbounds(packed.positions);
        const iconwidth = bounds.right - bounds.left;
        const labelspace = label ? labelheight : 0;
        clusters.push({
            key, items, labelspan, bounds, icons: packed.positions,
            width: Math.max(iconwidth, labelspan), height: bounds.bottom - bounds.top + labelspace
        });
    }
    clusters.sort((first, second) => Number(second.key === "primary") - Number(first.key === "primary") ||
        second.width * second.height - first.width * first.height);
    const ports = clusters.find(cluster => cluster.key === "ports");
    const discord = clusters.find(cluster => cluster.key === "discord");
    if (!ports || !discord) return clusters;
    const remaining = clusters.filter(cluster => cluster !== ports && cluster !== discord);
    remaining.splice(clusters[0] === ports ? 0 : 1, 0, ports, discord);
    return remaining;
}

function orbitposition(cluster, placed, bounds, width, height, angle, constrained) {
    const neighbor = cluster.key === "discord" ? placed.find(({key}) => key === "ports") : null;
    const {width: span, height: depth} = cluster;
    const ovalwidth = height * Math.max(0.76, Math.min(1.48, width / height));
    const directionx = Math.cos(angle);
    const directiony = Math.sin(angle);
    const xs = new Set([-span / 2, (bounds.left + bounds.right - span) / 2]);
    const ys = new Set([-depth / 2, bounds.top - depth - orbitgap, bounds.bottom + orbitgap]);
    for (const item of placed) {
        const centerx = item.left + (item.width - span) / 2;
        const centery = item.top + (item.height - depth) / 2;
        const dx = Math.max(28, Math.min(item.width, span)) * (0.42 + Math.abs(directionx) * 0.32);
        const dy = Math.max(28, Math.min(item.height, depth)) * (0.42 + Math.abs(directiony) * 0.32);
        xs.add(item.left - span - orbitgap).add(item.left + item.width + orbitgap).add(centerx - dx).add(centerx + dx);
        ys.add(item.top - depth - orbitgap).add(item.top + item.height + orbitgap).add(centery - dy).add(centery + dy);
    }
    let best;
    for (const left of xs) {
        const right = left + span;
        const leftedge = Math.min(bounds.left, left);
        const xspan = Math.max(bounds.right, right) - leftedge;
        const centerx = leftedge + xspan / 2;
        if (constrained && xspan > width + 0.001) continue;
        for (const top of ys) {
            const bottom = top + depth;
            if (placed.some(item => left < item.left + item.width + orbitgap - 0.001 &&
                right + orbitgap > item.left + 0.001 && top < item.top + item.height + orbitgap - 0.001 &&
                bottom + orbitgap > item.top + 0.001)) continue;
            const x = (left + span / 2) / width;
            const y = (top + depth / 2) / height;
            const topedge = Math.min(bounds.top, top);
            const yspan = Math.max(bounds.bottom, bottom) - topedge;
            const centery = topedge + yspan / 2;
            const oval = ovalextent(placed, centerx, centery, ovalwidth, height,
                {left, top, width: span, height: depth});
            const relativewidth = xspan / width;
            const relativeheight = yspan / height;
            const extent = Math.max(relativewidth, relativeheight);
            const alignment = (x * directionx + y * directiony) / Math.max(0.001, Math.hypot(x, y));
            const stagger = Math.min(1, Math.min(Math.abs(x * width), Math.abs(y * height)) / 48);
            const separation = neighbor ? Math.hypot(
                Math.max(0, neighbor.left - right, left - neighbor.left - neighbor.width),
                Math.max(0, neighbor.top - bottom, top - neighbor.top - neighbor.height)
            ) / Math.min(width, height) : 0;
            const score = extent * (1 - 0.12 * alignment - 0.12 * stagger) +
                0.8 * oval + 0.12 * (relativewidth + relativeheight) + 5 * separation;
            if (!best || score < best.score) best = {left, top, score};
        }
    }
    return best;
}

function ovalextent(placed, centerx, centery, width, height, candidate) {
    function corner({left, top, width: span, height: depth}) {
        const x = (Math.abs(left + span / 2 - centerx) + span / 2) / width;
        const y = (Math.abs(top + depth / 2 - centery) + depth / 2) / height;
        return x * x + y * y;
    }
    let radius = corner(candidate);
    for (const item of placed) radius = Math.max(radius, corner(item));
    return Math.sqrt(radius);
}

function packlayout(clusters, count, width, height, seed, constrained) {
    const [main, ...satellites] = clusters;
    const placed = [{...main, left: -main.width / 2, top: -main.height / 2}];
    for (const cluster of satellites) {
        const bounds = orbitbounds(placed);
        const angle = orbitangle(seed, cluster.key);
        placed.push({...cluster, ...orbitposition(cluster, placed, bounds, width, height, angle, constrained)});
    }

    const bounds = orbitbounds(placed);
    const span = bounds.right - bounds.left;
    const depth = bounds.bottom - bounds.top;
    const scale = Math.min(1.3, width / span, (constrained ? Math.max(height, depth) : height) / depth);
    const fullheight = Math.max(height, depth * scale);
    const left = (width - span * scale) / 2 - bounds.left * scale;
    const top = (fullheight - depth * scale) / 2 - bounds.top * scale;
    const positions = new Array(count);
    const labels = [];
    for (const cluster of placed) {
        const {key, items, icons, labelspan, bounds: inner} = cluster;
        const labelspace = labelspan ? labelheight : 0;
        const shiftleft = cluster.left + (cluster.width - (inner.right - inner.left)) / 2 - inner.left;
        const shifttop = cluster.top + labelspace - inner.top;
        items.forEach(({index}, position) => {
            const icon = icons[position];
            positions[index] = {left: (shiftleft + icon.left) * scale + left, top: (shifttop + icon.top) * scale + top, size: icon.size * scale};
        });
        if (labelspace) labels.push({
            key, left: (cluster.left + (cluster.width - labelspan) / 2) * scale + left,
            top: cluster.top * scale + top, width: labelspan * scale, scale
        });
    }
    return {positions, labels, height: fullheight, scale};
}

export function packorbits(games, width, height, orbitorder = orbits, boost = 1, seed = "") {
    if (!games.length) return {positions: [], labels: [], height};
    width = Math.max(minimum, width);
    height = Math.max(1, height);
    const groups = new Map(orbitorder.map(([key]) => [key, []]));
    games.forEach((game, index) => (groups.get(game.circle) || groups.get("primary")).push({game, index}));
    if (groups.get("primary").length === games.length) {
        const packed = packcircle(games, width, height, 1.12 * boost);
        if (packed.positions.every(position => position.size >= minimum)) return centerunavailable(packed, games);
    }
    const initial = packlayout(orbitclusters(groups, orbitorder, width, boost, 1), games.length, width, height, seed, false);
    if (initial.positions.every(position => position.size >= minimum)) return centerunavailable(initial, games);
    const density = Math.min(1, initial.scale);
    const compact = orbitclusters(groups, orbitorder, width, boost, density);
    return centerunavailable(packlayout(compact, games.length, width, height, seed, true), games);
}

function centerunavailable(packed, games) {
    packed.positions = packed.positions.map((position, index) => {
        if (games[index].available !== false) return position;
        const inset = (position.size - minimum) / 2;
        return {left: position.left + inset, top: position.top + inset, size: minimum};
    });
    return packed;
}

function orbitbounds(items) {
    return {
        left: Math.min(...items.map(item => item.left)),
        top: Math.min(...items.map(item => item.top)),
        right: Math.max(...items.map(item => item.left + (item.width ?? item.size))),
        bottom: Math.max(...items.map(item => item.top + (item.height ?? item.size)))
    };
}
