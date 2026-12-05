const badgeassets = [
    "/assets/images/buttons/88x31/default.png",
    "/assets/images/buttons/88x31/tasty.png",
    "/assets/images/buttons/88x31/game1.gif",
];
const cutbadge = "/assets/images/buttons/88x31/game2.gif";

export function createbadges() {
    const drawer = document.createElement("div");
    drawer.className = "sbuttons buttondrawer";
    drawer.hidden = true;
    const labels = ["Om Nom in front of a gift box", "this page is TASTY!", "drag across the rope to cut it"];
    badgeassets.forEach((src, index) => {
        const badge = document.createElement("a");
        const image = document.createElement("img");
        image.className = "badgeimage";
        image.src = src;
        image.alt = labels[index];
        image.title = labels[index];
        image.draggable = false;
        badge.append(image);
        if (index === 2) {
            badge.className = "ctrgame";
            image.classList.add("ctrimg");
            const slider = document.createElement("input");
            slider.className = "ctrslider";
            slider.type = "range";
            slider.min = "0";
            slider.max = "100";
            slider.step = "10";
            slider.value = "50";
            slider.title = "cut the rope";
            badge.append(slider);
        }
        drawer.append(badge);
    });
    const hint = document.createElement("img");
    hint.className = "middleclick";
    hint.src = "/assets/images/middleclick.png";
    hint.alt = "middle click to copy";
    hint.draggable = false;
    drawer.append(hint);
    return drawer;
}

/*//////////////////////////////////////////////////////////////////////*/

export function bindbadges(drawer) {
    const slider = drawer.querySelector(".ctrslider");
    slider.addEventListener("input", () => {
        if (![0,100].includes(Number(slider.value))) return;
        drawer.querySelector(".ctrimg").src = cutbadge;
        slider.disabled = true;
    });

    let timer;
    drawer.addEventListener("auxclick", async event => {
        const badge = event.target.closest(".sbutton, .badgeimage, .ctrgame")?.closest("a");
        if (!badge || event.button !== 1) return;
        event.preventDefault();
        const clone = badge.cloneNode(true);
        const image = clone.querySelector("img");
        image.src = "https://candies.monster" + badgeassets[[...drawer.querySelectorAll("a")].indexOf(badge)];
        clone.removeAttribute("class");
        image.removeAttribute("class");
        if (badge.classList.contains("ctrgame")) {
            clone.style.cssText = "position:relative;display:inline-block;width:88px;height:31px";
            image.style.cssText = "width:88px;height:31px;pointer-events:none;image-rendering:pixelated";
            const input = clone.querySelector("input");
            input.removeAttribute("class");
            input.disabled = false;
            input.setAttribute("value", "50");
            input.style.cssText = "position:absolute;left:0;top:0;width:40px;height:15px;opacity:0";
            const script = document.createElement("script");
            script.textContent = `(() => {
    const badge = document.currentScript.parentElement;
    const slider = badge.querySelector("input");
    slider.addEventListener("input", () => {
        if (![0,100].includes(Number(slider.value))) return;
        badge.querySelector("img").src = "https://candies.monster/assets/images/buttons/88x31/game2.gif";
        slider.disabled = true;
    });
})();`;
            clone.append(script);
        }
        let status = document.querySelector(".badgecopied, .homepage .copied");
        if (!status) {
            status = document.createElement("div");
            status.className = "badgecopied";
            status.setAttribute("role", "status");
            document.body.append(status);
        }
        try {
            await navigator.clipboard.writeText(clone.outerHTML);
            status.textContent = "copied!";
        } catch {
            status.textContent = "could not copy";
        }
        status.style.opacity = "1";
        clearTimeout(timer);
        timer = setTimeout(() => {status.style.opacity = "0"}, 1000);
    });
}
