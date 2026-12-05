import {popup} from "/src/js/browser/popup.js";

export const infocontent = document.querySelector(".archiveinfotemplate").content.querySelector(".archiveinfocontent");

export function startinfo(change) {
    const button = document.querySelector(".archiveinfobutton");
    let panel = null;

    function show(open, write = false) {
        if (open === Boolean(panel)) return;
        if (!open) {
            const previous = panel;
            panel = null;
            previous.close();
        } else {
            const opener = document.querySelector(".sitesettings") || button;
            const next = popup(opener, "", "app archive");
            next.dialog.classList.add("archiveinfodialog");
            next.actions.append(infocontent);
            next.dialog.querySelector(".membershipclose").autofocus = true;
            next.dialog.addEventListener("close", () => {
                if (panel !== next) return;
                panel = null;
                change(false, true);
            });
            panel = next;
            next.open();
        }
        change(open, write);
    }

    button.addEventListener("click", () => show(true, true));
    return {get open() {return Boolean(panel)}, show};
}
