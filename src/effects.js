import {startfavicon} from "/assets/static/js/images/favicon.js";

if (document.documentElement.classList.contains("oldhome")) void import("./js/site/effects.js");

startfavicon({onimage(image) {
    window.sheetimg = image;
    if (document.documentElement.style.filter === "invert(1)") image.src = "/assets/images/omnom/wonderful.png";
}}).catch(() => {});
