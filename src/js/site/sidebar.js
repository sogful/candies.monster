import {clicksound} from "../../../assets/static/js/clicksound.js";

const navigation = document.querySelector(".sidebar");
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
    else navigation.append(toggle);
}

placetoggle();

toggle.addEventListener("click", () => {
    const hidden = document.documentElement.classList.toggle("navigationhidden");
    placetoggle();
    toggle.setAttribute("aria-expanded", String(!hidden));
    toggle.title = hidden ? "show navigation" : "hide navigation";
    navigation.inert = hidden;
    navigation.setAttribute("aria-hidden", String(hidden));
    toggle.focus({preventScroll: true});
    if (hidden) {
        document.dispatchEvent(new Event("closesitemap"));
    }
});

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

/*//////////////////////////////////////////////////////////////////////*/

document.addEventListener("click", event => {
    const control = event.target.closest(".clickable, button, a[href]");
    if (!control || control.disabled || control.getAttribute("aria-disabled") === "true") return;
    if (control.closest(".level") && !getSelection().isCollapsed) return;
    clicksound(event);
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

function pagetips(scroller) {
    if (document.documentElement.classList.contains("oldmode")) return;

    const tip = document.createElement("div");
    tip.className = "downloadpopup sitepagetip";
    tip.hidden = true;
    const title = document.createElement("div");
    title.className = "downloadheading";
    const description = document.createElement("div");
    description.className = "downloadnotes";
    const visit = document.createElement("a");
    visit.className = "sitevisit buttonart clickable";
    visit.textContent = "visit";
    tip.append(title, description, visit);
    document.body.append(tip);

    let current;
    let touch = false;
    const descriptions = new WeakMap();
    const navlink = target => target.closest(".navlink");
    function hide() {
        current = null;
        tip.hidden = true;
    }
    function show(link, tapped) {
        const name = link.querySelector("img")?.alt;
        if (!name) return;
        if (!descriptions.has(link)) {
            descriptions.set(link, link.title || "");
            link.removeAttribute("title");
        }
        current = link;
        touch = tapped;
        tip.classList.toggle("tapped", tapped);
        title.textContent = name;
        description.textContent = descriptions.get(link);
        visit.href = link.href;
        visit.hidden = !tapped;
        tip.hidden = false;
        const bounds = link.getBoundingClientRect();
        const beside = bounds.right + 10 + tip.offsetWidth < innerWidth &&
            scroller.offsetHeight > scroller.offsetWidth;
        const left = beside ? bounds.right + 10 : bounds.left + (bounds.width - tip.offsetWidth) / 2;
        const below = Math.max(bounds.bottom, compact.matches ? navigation.getBoundingClientRect().bottom : 0) + 8;
        const top = beside ? bounds.top : below + tip.offsetHeight < innerHeight ?
            below : bounds.top - tip.offsetHeight - 8;
        tip.style.left = Math.max(8, Math.min(left, innerWidth - tip.offsetWidth - 8)) + "px";
        tip.style.top = Math.max(8, Math.min(top, innerHeight - tip.offsetHeight - 8)) + "px";
    }

    scroller.addEventListener("pointerover", event => {
        const link = navlink(event.target);
        if (link && event.pointerType === "mouse" && !link.contains(event.relatedTarget)) show(link, false);
    });
    scroller.addEventListener("pointerout", event => {
        if (!touch && current?.contains(event.target) && !current.contains(event.relatedTarget)) hide();
    });
    let touchlink;
    scroller.addEventListener("pointerdown", event => {
        touchlink = event.pointerType === "touch" || event.pointerType === "pen" ? navlink(event.target) : null;
    });
    scroller.addEventListener("pointercancel", () => {touchlink = null});
    scroller.addEventListener("click", event => {
        const link = navlink(event.target);
        if (!link || link !== touchlink || event.detail === 0 || event.defaultPrevented) return;
        touchlink = null;
        if (touch && current === link) return;
        event.preventDefault();
        show(link, true);
    }, true);
    scroller.addEventListener("focusin", event => {
        const link = navlink(event.target);
        if (link && link.matches(":focus-visible")) show(link, false);
    });
    scroller.addEventListener("focusout", event => {if (!touch && current === event.target) hide()});
    document.addEventListener("pointerdown", event => {
        if (!tip.contains(event.target) && !current?.contains(event.target)) hide();
    });
    document.addEventListener("keydown", event => {if (event.key === "Escape") hide()});
    document.addEventListener("homeviewchange", hide);
    document.addEventListener("closesitemap", hide);
    window.addEventListener("resize", hide, {passive: true});
    scroller.addEventListener("scroll", hide, {passive: true});
}
