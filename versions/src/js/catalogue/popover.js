import {setoverlay} from "../overlays.js";
import {discordmd} from "/src/js/browser/detail/markdown.js";

/*//////////////////////////////////////////////////////////////////////*/

let popup = null;
let trigger = null;
let closing = 0;
let frame = 0;
let lasttap = null;
let restoring = false;
let crossing = null;
let selecting = false;

/*//////////////////////////////////////////////////////////////////////*/

function popupbutton(target) {
    return target instanceof Element ? target.closest(".versionbuttons .downloadbutton,.versionicon[data-versiontitle]") : null;
}

function touchinput(event) {
    return event?.pointerType === "touch" || matchMedia("(hover: none), (pointer: coarse)").matches;
}

function keepopen() {
    clearTimeout(closing);
    closing = 0;
}

function closepopup(focus = false) {
    keepopen();
    crossing = null;
    selecting = false;
    if (!popup || popup.hidden) return;
    popup.hidden = true;
    setoverlay(popup, false);
    const previous = trigger;
    trigger = null;
    previous?.setAttribute("aria-expanded", "false");
    if (focus && previous?.isConnected) {
        restoring = true;
        previous.focus({preventScroll: true});
        restoring = false;
    }
}

function delayedclose(button = null) {
    keepopen();
    if (crossing && !button) return;
    closing = setTimeout(() => {
        if (button?.isConnected && button.matches(":hover")) showpopup(button);
        else closepopup();
    }, crossing ? 550 : 140);
}

/*//////////////////////////////////////////////////////////////////////*/

function begincrossing(event) {
    const placement = popup.dataset.placement;
    const horizontal = placement === "left" || placement === "right";
    const reverse = placement === "left" || placement === "above";
    const bounds = popup.getBoundingClientRect();
    const anchor = trigger.getBoundingClientRect();
    const edge = horizontal ? (reverse ? bounds.right : bounds.left) : (reverse ? bounds.bottom : bounds.top);
    const start = horizontal ? (reverse ? anchor.left : anchor.right) : (reverse ? anchor.top : anchor.bottom);
    if ((edge - start) * (reverse ? -1 : 1) <= 0) return;
    const axis = horizontal ? event.clientY : event.clientX;
    const minimum = horizontal ? anchor.top : anchor.left;
    const maximum = horizontal ? anchor.bottom : anchor.right;
    crossing = {
        start, edge, horizontal,
        side: Math.max(minimum, Math.min(axis, maximum)),
        low: horizontal ? bounds.top : bounds.left,
        high: horizontal ? bounds.bottom : bounds.right
    };
}

function movingtowardpopup(event) {
    if (!crossing) return false;
    const {start, edge, horizontal, side, low, high} = crossing;
    const primary = horizontal ? event.clientX : event.clientY;
    const secondary = horizontal ? event.clientY : event.clientX;
    const progress = (primary - start) / (edge - start);
    return progress >= -0.04 && progress <= 1.04 &&
        secondary >= side + (low - side) * progress - 8 && secondary <= side + (high - side) * progress + 8;
}

function positionpopup() {
    frame = 0;
    if (!trigger || !popup || popup.hidden) return;
    if (!trigger.isConnected) return closepopup();
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft || 0;
    const top = viewport?.offsetTop || 0;
    const width = viewport?.width || innerWidth;
    const height = viewport?.height || innerHeight;
    const anchor = trigger.getBoundingClientRect();
    if (anchor.bottom <= top || anchor.top >= top + height || anchor.right <= left || anchor.left >= left + width) return closepopup();
    const panel = !touchinput() ? trigger.closest(".versionscreen,.searchresults")?.getBoundingClientRect() : null;
    const before = panel ? panel.left - left - 16 : 0;
    const after = panel ? left + width - panel.right - 16 : 0;
    const beside = Math.max(before, after) >= 240;
    const preceding = before >= after;
    popup.style.maxWidth = `${Math.max(0, beside ? Math.min(width - 16, preceding ? before : after) : width - 16)}px`;
    popup.style.maxHeight = `${Math.max(0, height - 16)}px`;
    const measured = popup.getBoundingClientRect();
    if (beside) {
        popup.dataset.placement = preceding ? "left" : "right";
        popup.style.left = `${preceding ? panel.left - measured.width - 8 : panel.right + 8}px`;
        popup.style.top = `${Math.max(top + 8, Math.min(anchor.top, top + height - measured.height - 8))}px`;
        setoverlay(popup, true);
        return;
    }
    const below = top + height - anchor.bottom - 16;
    const above = anchor.top - top - 16;
    const underneath = measured.height <= below || (measured.height > above && below >= above);
    popup.dataset.placement = underneath ? "below" : "above";
    popup.style.maxHeight = `${Math.max(0, underneath ? below : above)}px`;
    const actual = popup.getBoundingClientRect();
    popup.style.left = `${Math.max(left + 8, Math.min(anchor.left, left + width - actual.width - 8))}px`;
    popup.style.top = `${underneath ? anchor.bottom + 8 : anchor.top - actual.height - 8}px`;
    setoverlay(popup, true);
}

function scheduleposition() {
    if (!frame && trigger) frame = requestAnimationFrame(positionpopup);
}

function textnode(tag, classname, text) {
    const node = document.createElement(tag);
    node.className = classname;
    node.textContent = text;
    return node;
}

function showpopup(button) {
    keepopen();
    crossing = null;
    if (!popup) {
        popup = document.createElement("section");
        popup.className = "downloadpopup";
        popup.setAttribute("role", "dialog");
        document.body.appendChild(popup);
    }
    trigger?.setAttribute("aria-expanded", "false");
    trigger = button;
    button.setAttribute("aria-expanded", "true");
    const data = button.dataset;
    const heading = textnode("div", "downloadheading", data.versiontitle || data.downloadversion);
    popup.replaceChildren(heading);
    popup.ariaLabelledByElements = [heading];
    if (data.versiontitle) {
        if (data.versiondate) {
            const details = document.createElement("dl");
            details.className = "downloaddata";
            details.append(textnode("dt", "downloadlabel", "ZeptoApp date"), textnode("dd", "downloadvalue", data.versiondate),
                textnode("dt", "downloadlabel", "Listed size"), textnode("dd", "downloadvalue", data.versionsize));
            popup.appendChild(details);
        }
        if (data.versionrecommendation) popup.appendChild(textnode("div", "downloadnotes", data.versionrecommendation));
        if (data.versionmarkdown) {
            const changelog = discordmd(data.versionmarkdown);
            changelog.classList.add("downloadchangelog");
            popup.appendChild(changelog);
        }
        if (data.versionchangelog) popup.appendChild(textnode("div", "downloadnotes", data.versionchangelog));
        const original = textnode("a", "downloadurl clickable", "open original icon");
        original.href = button.href;
        original.target = "_blank";
        original.rel = "noopener";
        popup.appendChild(original);
        popup.hidden = false;
        positionpopup();
        return;
    }
    const details = document.createElement("dl");
    details.className = "downloaddata";
    for (const [label, value] of [["Size", data.downloadsize], ["Architecture", data.downloadarch]]) {
        if (!value) continue;
        details.append(textnode("dt", "downloadlabel", label), textnode("dd", "downloadvalue", value));
    }
    if (details.childElementCount) popup.appendChild(details);
    if (data.downloadsymbols) popup.appendChild(textnode("div", "downloadnotes", data.downloadsymbols));
    if (data.downloadnote) popup.appendChild(textnode("div", "downloadnotes", data.downloadnote));
    if (data.downloadwarning) {
        const warning = document.createElement("div");
        warning.className = "downloadwarning";
        const icon = document.createElement("img");
        icon.src = "/assets/images/icons/warning.png";
        icon.alt = "";
        icon.width = 16;
        icon.height = 16;
        icon.draggable = false;
        warning.append(icon, textnode("span", "downloadwarningtext", data.downloadwarning));
        popup.appendChild(warning);
    }
    const links = downloadurls(button);
    if (data.downloadtopic) links.push(data.downloadtopic);
    for (const address of links) {
        const url = textnode("a", "downloadurl clickable", address);
        url.href = address;
        if (!address.startsWith("magnet:")) url.target = "_blank";
        url.rel = "noopener";
        popup.appendChild(url);
    }
    popup.hidden = false;
    positionpopup();
}

/*//////////////////////////////////////////////////////////////////////*/

function downloadurls(button) {
    return button.dataset.downloadurls ? JSON.parse(button.dataset.downloadurls) : [button.href];
}

function choosemirror(button) {
    if (!button.dataset.downloadurls) return;
    const urls = downloadurls(button);
    button.href = urls[Math.floor(Math.random() * urls.length)];
}

document.addEventListener("pointerover", event => {
    if (touchinput(event) || selecting) return;
    if (popup?.contains(event.target) || trigger?.contains(event.target)) {
        crossing = null;
        keepopen();
        return;
    }
    const button = popupbutton(event.target);
    if (trigger?.contains(event.relatedTarget) && !crossing) begincrossing(event);
    if (movingtowardpopup(event)) return delayedclose(button);
    if (button && button !== popupbutton(event.relatedTarget)) showpopup(button);
});

document.addEventListener("pointerout", event => {
    if (touchinput(event) || !trigger || selecting) return;
    if (!event.relatedTarget) {
        crossing = null;
        delayedclose();
        return;
    }
    if (popup?.contains(event.relatedTarget) || trigger.contains(event.relatedTarget)) return;
    if (trigger.contains(event.target)) {
        begincrossing(event);
        if (crossing && !movingtowardpopup(event)) crossing = null;
        delayedclose();
    } else if (popup?.contains(event.target)) delayedclose();
});

document.addEventListener("pointermove", event => {
    if (!crossing || selecting || touchinput(event)) return;
    const button = popupbutton(event.target);
    if (movingtowardpopup(event)) return delayedclose(button);
    crossing = null;
    if (button) showpopup(button);
    else delayedclose();
}, {passive: true});

document.addEventListener("pointerup", event => {
    if (!selecting) return;
    selecting = false;
    if (!popup?.contains(event.target) && getSelection()?.isCollapsed) delayedclose();
});

document.addEventListener("pointercancel", () => {
    if (selecting) {
        selecting = false;
        delayedclose();
    }
});

document.addEventListener("focusin", event => {
    if (selecting) return;
    const button = popupbutton(event.target);
    if (button && !restoring && !touchinput()) showpopup(button);
    else if (popup && !popup.hidden && !popup.contains(event.target)) closepopup();
});

document.addEventListener("focusout", event => {
    if (!trigger || touchinput() || selecting) return;
    if (popup?.contains(event.relatedTarget) || trigger.contains(event.relatedTarget)) return;
    delayedclose();
});

document.addEventListener("pointerdown", event => {
    if (popup?.hidden !== false) return;
    const target = event.pointerType === "touch" ? document.elementFromPoint(event.clientX, event.clientY) : event.target;
    if (popup.contains(target)) {
        if (event.button === 0 && !touchinput(event)) {
            selecting = true;
            keepopen();
        }
    } else if (!trigger?.contains(target)) {
        lasttap = null;
        closepopup();
    }
});

document.addEventListener("touchend", event => {
    if (!event.cancelable || event.touches.length || event.changedTouches.length !== 1) return;
    const adjusted = popupbutton(event.target);
    if (!adjusted) return;
    const {clientX, clientY} = event.changedTouches[0];
    const button = popupbutton(document.elementFromPoint(clientX, clientY));
    if (button === adjusted) return;
    event.preventDefault();
    if (!button) return;
    const click = window.PointerEvent || MouseEvent;
    button.dispatchEvent(new click("click", {
        bubbles: true, cancelable: true, detail: 1,
        pointerType: "touch", clientX, clientY
    }));
}, {capture: true, passive: false});

document.addEventListener("click", event => {
    const button = popupbutton(event.target);
    if (!button) {
        if (popup?.contains(event.target) && event.target.closest("a")) closepopup();
        return;
    }
    if (!touchinput(event) || event.detail === 0 || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        choosemirror(button);
        closepopup();
        return;
    }
    const now = event.timeStamp;
    if (lasttap?.button === button && (event.detail > 1 || now - lasttap.time < 450)) {
        lasttap = null;
        choosemirror(button);
        closepopup();
        return;
    }
    event.preventDefault();
    lasttap = {button, time: now};
    showpopup(button);
});

document.addEventListener("auxclick", event => {
    const button = popupbutton(event.target);
    if (button && event.button === 1) choosemirror(button);
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && popup?.hidden === false) {
        event.preventDefault();
        closepopup(true);
    } else if (event.key === "ArrowDown") {
        const button = popupbutton(event.target);
        if (!button) return;
        event.preventDefault();
        showpopup(button);
        popup.querySelector(".downloadurl").focus({preventScroll: true});
    }
});

document.addEventListener("scroll", event => {
    if (!popup?.contains(event.target)) closepopup();
}, {capture: true, passive: true});
window.addEventListener("resize", scheduleposition, {passive: true});
window.visualViewport?.addEventListener("resize", scheduleposition, {passive: true});
window.visualViewport?.addEventListener("scroll", scheduleposition, {passive: true});
window.addEventListener("hashchange", () => closepopup());
