const stylesheet = "/assets/static/css/controls/spinner.css";
if (!document.querySelector('link[rel="stylesheet"][href$="' + stylesheet + '"]')) {
    const style = document.createElement("link");
    style.rel = "stylesheet";
    style.href = stylesheet;
    document.head.append(style);
}

const candy = new Image();
candy.alt = "";
candy.setAttribute("aria-hidden", "true");
candy.src = "/assets/images/candies/spinner.svg";
void candy.decode?.().catch(() => {});

/*//////////////////////////////////////////////////////////////////////*/

export function spinnerimage() {
    return candy.cloneNode();
}

export function spinner(container, label = "Loading") {
    const element = document.createElement("span");
    element.className = "candyloading";
    element.setAttribute("role", "status");
    element.setAttribute("aria-label", label);
    element.append(spinnerimage());
    container.replaceChildren(element);
    return element;
}

/*//////////////////////////////////////////////////////////////////////*/

function watchimages() {
    const pending = new Set();
    const overlays = new WeakMap();
    const positions = new WeakMap();
    /*//////////////////////////////////////////////////////////////////////*/

    function gameimage(image) {
        return /\/assets\/images\/icons\/games\//.test(image.currentSrc || image.getAttribute("src") || "") || image.matches(".gameicon img");
    }

    function hide(image) {
        overlays.get(image)?.remove();
        overlays.delete(image);
        image.classList.remove("imageloading");
        const parent = image.parentElement;
        if (parent && positions.has(parent)) {
            parent.style.position = positions.get(parent);
            positions.delete(parent);
        }
    }

    function finish(image) {
        pending.delete(image);
        viewport.unobserve(image);
        hide(image);
    }

    function show(image, parent, relative) {
        if (overlays.has(image)) return;
        if (!parent) return;
        if (relative) {
            positions.set(parent, parent.style.position);
            parent.style.position = "relative";
        }
        const spinner = document.createElement("span");
        spinner.className = "imageloadingspinner";
        spinner.setAttribute("aria-hidden", "true");
        overlays.set(image, spinner);
        image.classList.add("imageloading");
        parent.appendChild(spinner);
    }

    function watch(image) {
        if (image.hasAttribute("data-no-spinner")) return;
        if (!image.isConnected || image.complete || !gameimage(image)) {
            finish(image);
            return;
        }
        if (!pending.has(image)) {
            pending.add(image);
            viewport.observe(image);
        }
    }

    function inspect(node) {
        if (node.nodeType !== 1) return;
        if (node.matches("img")) watch(node);
        for (const image of node.querySelectorAll("img")) watch(image);
    }

    const viewport = new IntersectionObserver(entries => {
        const prepared = entries.map(entry => {
            const image = entry.target;
            const parent = image.parentElement;
            const shown = !image.complete && image.isConnected && entry.isIntersecting && entry.boundingClientRect.width > 0 && entry.boundingClientRect.height > 0;
            const relative = shown && parent && !overlays.has(image) && getComputedStyle(parent).position === "static";
            return {image, parent, shown, relative};
        });
        for (const {image, parent, shown, relative} of prepared) {
            if (image.complete || !image.isConnected) finish(image);
            else if (shown) show(image, parent, relative);
            else hide(image);
        }
    });

    document.addEventListener("load", event => {
        if (event.target instanceof HTMLImageElement) watch(event.target);
    }, true);
    document.addEventListener("error", event => {
        if (event.target instanceof HTMLImageElement) watch(event.target);
    }, true);

    new MutationObserver(mutations => {
        for (const mutation of mutations) {
            if (mutation.type === "attributes") watch(mutation.target);
            else {
                for (const node of mutation.addedNodes) inspect(node);
                for (const node of mutation.removedNodes) inspect(node);
            }
        }
    }).observe(document.documentElement, {childList: true, subtree: true, attributes: true, attributeFilter: ["src", "srcset"]});

    for (const image of document.querySelectorAll("img")) watch(image);
}

if (window.IntersectionObserver && window.MutationObserver) watchimages();
