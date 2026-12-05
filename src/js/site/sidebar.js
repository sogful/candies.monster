import {pagetips} from "./pagetips.js";

const navigation = document.querySelector(".sidebar");
const logo = navigation.querySelector(".sidebarlogo");
const compact = matchMedia("(max-width: 700px) and (min-height: 501px)");
const toggle = document.createElement("button");
toggle.type = "button";
toggle.className = "sidebartoggle clickable";
toggle.title = "hide navigation";
toggle.setAttribute("aria-expanded", "true");
const arrow = document.createElement("img");
arrow.src = "/assets/images/buttons/back.png";
arrow.alt = "";
arrow.draggable = false;
toggle.append(arrow);

function placetoggle() {
    if (document.documentElement.classList.contains("navigationhidden")) navigation.after(toggle);
    else if (compact.matches) navigation.prepend(toggle);
    else logo.append(toggle);
}

placetoggle();
compact.addEventListener("change", placetoggle);

toggle.addEventListener("click", () => {
    const hidden = document.documentElement.classList.toggle("navigationhidden");
    placetoggle();
    toggle.setAttribute("aria-expanded", String(!hidden));
    toggle.title = hidden ? "show navigation" : "hide navigation";
    for (const section of navigation.querySelectorAll(".sitenavigation, .resourceblurb")) {
        section.inert = hidden;
        section.setAttribute("aria-hidden", String(hidden));
    }
    if (hidden) {
        closebuttons();
        document.dispatchEvent(new Event("closesitemap"));
    }
});

const homelink = document.querySelector(".homelink");
const drawer = document.querySelector(".buttondrawer");

function positionbuttons() {
    if (drawer.hidden) return;
    const bounds = homelink.getBoundingClientRect();
    const side = navigation.getBoundingClientRect();
    const below = compact.matches || document.documentElement.classList.contains("oldhome");
    const left = below ? bounds.left : side.right + 4;
    const top = below ? bounds.bottom + 4 : bounds.top;
    drawer.style.left = Math.max(4, Math.min(left, innerWidth - drawer.offsetWidth - 4)) + "px";
    drawer.style.top = Math.max(4, Math.min(top, innerHeight - drawer.offsetHeight - 4)) + "px";
}

function closebuttons() {
    drawer.hidden = true;
}

document.addEventListener("closesitebuttons", closebuttons);
document.addEventListener("showsitebuttons", () => {
    drawer.hidden = false;
    positionbuttons();
});
document.addEventListener("pointerdown", event => {
    if (!drawer.contains(event.target) && !event.target.closest(".sitemapbuttons")) closebuttons();
});
document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !drawer.hidden) {
        closebuttons();
        homelink.focus({preventScroll: true});
    }
});

window.addEventListener("resize", positionbuttons, {passive: true});
navigation.addEventListener("scroll", positionbuttons, {passive: true});
document.addEventListener("homeviewchange", closebuttons);

/*//////////////////////////////////////////////////////////////////////*/

const scroller = document.querySelector(".sitenavigation");
const items = [...scroller.querySelectorAll(".bignav .navlink:not([fun])")];

function fitnavigation() {
    if (document.documentElement.classList.contains("oldmode")) return;
    for (const item of items) item.classList.remove("navcompact");
    scroller.classList.remove("navminimal");
    const exceeds = () => compact.matches ? scroller.scrollWidth > scroller.clientWidth + 1 : scroller.scrollHeight > scroller.clientHeight + 1;
    for (let index = items.length - 1; index >= 0 && exceeds(); index -= 2) {
        items[index].classList.add("navcompact");
        items[index - 1]?.classList.add("navcompact");
    }
    if (items.every(item => item.classList.contains("navcompact"))) scroller.classList.add("navminimal");
}

window.addEventListener("resize", fitnavigation, {passive: true});
if (window.ResizeObserver) new ResizeObserver(fitnavigation).observe(scroller);
for (const image of scroller.querySelectorAll("img")) image.addEventListener("load", fitnavigation, {once: true});
fitnavigation();
pagetips(scroller);
if (new URLSearchParams(location.search).has("buttons")) document.dispatchEvent(new Event("showsitebuttons"));

/*//////////////////////////////////////////////////////////////////////*/

document.addEventListener("click", event => {
    if (event.soundplayed) return;
    const control = event.target.closest(".clickable, button, a[href]");
    if (!control || control.disabled || control.getAttribute("aria-disabled") === "true") return;
    if (control.closest(".level") && !getSelection().isCollapsed) return;
    const sound = document.querySelector(".click");
    if (!sound) return;
    sound.currentTime = 0;
    sound.play().catch(() => {});
});

/*//////////////////////////////////////////////////////////////////////*/

document.addEventListener("auxclick", (e) => {
    let el = e.target.closest(".sbutton, .ctrgame"); if (!el) return;
    if (e.button === 1) {
        e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();

        let copiablebutton;
        if (el.tagName === "IMG") {copiablebutton = el.parentElement}
        else {copiablebutton = el}
        let clone = copiablebutton.cloneNode(true);

        function fixsrc(node) {
            if (node.tagName === "IMG" && node.src) {
                let src = node.getAttribute("src");
                if (src && src.includes("/assets/") && !src.includes("//candies.monster/")) {
                    if (src.startsWith("/")) {node.setAttribute("src", "//candies.monster" + src)}
                    else {node.setAttribute("src", "//candies.monster/" + src)}
                }
            } else if (node.tagName === "SCRIPT") {
                let scripttext = node.textContent;
                if (scripttext && scripttext.includes("/assets/") && !scripttext.includes("//candies.monster/")) {
                    scripttext = scripttext.replace(/(['"])\/assets\//g, "$1//candies.monster/assets/");
                    scripttext = scripttext.replace(/(['"])assets\//g, "$1//candies.monster/assets/");
                    node.textContent = scripttext;
                }
            }
            for (let child of node.childNodes) {if (child.nodeType === 1) fixsrc(child)}
        }; fixsrc(clone);

        function removegarbage(node) {
            if (node.removeAttribute) {
                node.removeAttribute("style");
                node.removeAttribute("class");
            }
            for (let child of node.childNodes) {removegarbage(child)}
        }; removegarbage(clone);

        if (copiablebutton.classList.contains("ctrgame")) {
            clone.style.cssText = "position:relative;display:inline-block;width:88px;height:31px";
            const image = clone.querySelector("img");
            image.src = "//candies.monster/assets/images/buttons/88x31/game1.gif";
            image.style.cssText = "width:88px;height:31px;pointer-events:none;image-rendering:pixelated";
            const slider = clone.querySelector("input");
            slider.disabled = false;
            slider.value = "50";
            slider.setAttribute("value", "50");
            slider.style.cssText = "position:absolute;left:0;top:0;width:40px;height:15px;opacity:0";
            const script = document.createElement("script");
            script.textContent = `(() => {
    const badge = document.currentScript.parentElement;
    const slider = badge.querySelector("input");
    slider.addEventListener("input", () => {
        if (![0,100].includes(Number(slider.value))) return;
        badge.querySelector("img").src = "//candies.monster/assets/images/buttons/88x31/game2.gif";
        slider.disabled = true;
    });
})();`;
            clone.appendChild(script);
        }
        navigator.clipboard.writeText(clone.outerHTML).catch(() => {});
        document.querySelector(".copied a").textContent = "copied!";
        document.querySelector(".copied").style.opacity = "1";
        setTimeout(function() {document.querySelector(".copied").style.opacity = "0"}, 1000);
        return false;
    }
});

/*//////////////////////////////////////////////////////////////////////*/

(function() {
    let funn = false;
    document.querySelector(".fun").addEventListener("click", function() {
        if (funn) return;
        funn = true;

        document.querySelectorAll("[fun]").forEach(function(element) {
            element.style.display = "inline-flex";
        });
        document.documentElement.style.filter = "invert(1)";
        document.documentElement.style.animation = "shake 2s ease-in-out infinite";
        if (window.sheetimg) window.sheetimg.src = "/assets/images/wonderful.png";

        document.querySelector(".sbuttons").remove();
        document.querySelector(".github")?.remove();
        document.querySelector(".effects").remove();
        document.querySelector("p").remove();
        var weird = new Audio("assets/audio/music/weird.ogg");
        weird.loop = true; weird.play();
        if ("Notification" in window && Notification.requestPermission) {
            Notification.requestPermission().catch(()=>{});
        }
        if (navigator.permissions) {
            const geopermissions = [
                {name: "geolocation"},
                {name: "background-fetch"},
                {name: "background-sync"},
                {name: "persistent-storage"}
            ];
            for (const perm of geopermissions) {
                navigator.permissions.query(perm).catch(() => {});
            }
        }
        if (navigator.geolocation && navigator.geolocation.getCurrentPosition) {
            try { navigator.geolocation.getCurrentPosition(()=>{}, ()=>{}); } catch (e) {}
        }
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
            navigator.mediaDevices.getUserMedia({video: true}).catch(()=>{});
        }
        if (document.documentElement.requestFullscreen) {
            try { document.documentElement.requestFullscreen(); } catch (e) {}
        } else if (document.documentElement.webkitRequestFullscreen) {
            try { document.documentElement.webkitRequestFullscreen(); } catch (e) {}
        }
        if (document.body && document.body.requestPointerLock) {
            try { document.body.requestPointerLock(); } catch (e) {}
        } else if (document.body && document.body.webkitRequestPointerLock) {
            try { document.body.webkitRequestPointerLock(); } catch (e) {}
        }
        if (window.documentPictureInPicture && window.documentPictureInPicture.requestWindow) {
            window.documentPictureInPicture.requestWindow().then(function(pipwindow){
                pipwindow.document.body.innerHTML = "Hello from PiP";
            }).catch(()=>{});
        }
        navigator.vibrate(); document.hasFocus(); navigator.keyboard.lock();
        navigator.permissions.query({name: "notifications"}).catch(()=>{});
        navigator.permissions.query({name: "camera"}).catch(()=>{});
        navigator.permissions.query({name: "microphone"}).catch(()=>{});
        navigator.permissions.query({name: "clipboard-read"}).catch(()=>{});
        navigator.permissions.query({name: "midi"}).catch(()=>{});
        navigator.permissions.query({name: "push"}).catch(()=>{});
    });
})();


/*//////////////////////////////////////////////////////////////////////*/

const slider = document.querySelector(".ctrslider");
let activated = false;
slider.addEventListener("input", () => {
    if (activated || ![0,100].includes(Number(slider.value))) return;
    document.querySelector(".ctrimg").src = "/assets/images/buttons/88x31/game2.gif";
    activated = true;
    slider.disabled = true;
});
