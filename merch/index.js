const tapsound = import("/assets/static/js/clicksound.js");

document.addEventListener("click", function(e) {
    if (e.target.closest(".clickable")) void tapsound.then(({clicksound}) => clicksound(e));
});

/*//////////////////////////////////////////////////////////////////////*/

function listingsize(value) {
    const size = [75, 100, 150, 200, 250].includes(Number(value)) ? Number(value) : 150;
    document.querySelector(".products").parentElement.style.setProperty("--productsize", size + "px");
    for (const image of document.querySelectorAll(".productphoto > img[srcset]")) image.sizes = size + "px";
}
document.addEventListener("DOMContentLoaded", () => {
    for (const link of document.querySelectorAll(".scalelink")) {
        link.addEventListener("click", event => {
            event.preventDefault();
            localStorage.setItem("productsize", link.dataset.size);
            listingsize(link.dataset.size);
        });
    }
    listingsize(localStorage.getItem("productsize"));
});

/*//////////////////////////////////////////////////////////////////////*/

// image expand
const overlay = document.createElement("div");
overlay.className = "imageoverlay";
const overlayLink = document.createElement("a");
overlayLink.target = "_blank";
overlayLink.style.display = "flex";
const overlayimage = document.createElement("img");
overlayLink.appendChild(overlayimage);
overlay.appendChild(overlayLink);
document.body.appendChild(overlay);
overlay.addEventListener("click", function(e) {
    if (e.target === overlay) {
        overlay.classList.remove("active");
    }
});
for (const product of document.querySelectorAll(".product")) {
    const photo = product.querySelector(":scope > img");
    if (!photo) continue;

    const frame = document.createElement("div");
    frame.className = "productphoto";
    photo.before(frame);
    frame.append(photo);
    photo.classList.add("clickable");
    photo.addEventListener("click", () => {
        overlayimage.src = photo.dataset.raw || photo.src;
        overlayLink.href = photo.dataset.raw || photo.src;
        overlay.classList.add("active");
    });

    const buttons = document.createElement("div");
    buttons.className = "searchcontainer";
    for (const group of product.querySelectorAll(":scope > .search, :scope > div[search]")) {
        const query = group.getAttribute("search");
        if (query && !group.hasAttribute("nogoogle")) {
            const terms = encodeURIComponent(query + " -site:youtube.* -site:fandom.*");
            buttons.append(searchbutton("google", `https://www.google.com/search?q=${terms}&nfpr=1`, "search google"));
        }
        if (query && !group.hasAttribute("noebay")) {
            buttons.append(searchbutton("picclick", `https://picclick.com/?q=${encodeURIComponent(query)}`, "search picclick"));
        }
        for (const link of group.querySelectorAll(".searchbutton")) {
            link.classList.add("clickable");
            const icon = link.querySelector("img");
            if (icon && !icon.alt) icon.alt = link.title || icon.src.split("/").pop().split(".")[0];
            buttons.append(link);
        }
        group.remove();
    }
    if (buttons.childElementCount) {
        frame.classList.add("withsearch");
        frame.append(buttons);
    }

    for (const link of product.querySelectorAll(":scope > a[href], :scope > .tiny > a[href]")) {
        const text = link.textContent.trim();
        if (!text) continue;
        const description = link.parentElement;
        if (description !== product) {
            const before = linksibling(link, "previousSibling");
            const after = linksibling(link, "nextSibling");
            if ((before && before.nodeName !== "BR") || (after && after.nodeName !== "BR")) continue;
            (after || before)?.remove();
        }
        link.classList.add("tiny");
        if (!text.startsWith("🔗")) link.prepend("🔗\u00a0");
        product.append(link);
        if (description !== product && !description.textContent.trim() && !description.children.length) description.remove();
    }
}

/*//////////////////////////////////////////////////////////////////////*/

function linksibling(link, direction) {
    let node = link[direction];
    while (node?.nodeType === Node.TEXT_NODE && !node.textContent.trim()) node = node[direction];
    return node;
}

function searchbutton(platform, url, label) {
    const link = document.createElement("a");
    link.className = "searchbutton clickable";
    link.href = url;
    link.title = label;
    const icon = document.createElement("img");
    icon.src = `/assets/images/icons/platforms/${platform}.svg`;
    icon.alt = label;
    link.append(icon);
    return link;
}

document.querySelectorAll("a:not([target])").forEach(function(link) {
    const href = link.getAttribute("href");
    if (href && href !== "#" && !href.startsWith("#")) {link.target = "_blank"}
});
