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
