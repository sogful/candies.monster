import {popup} from "/src/js/browser/popup.js";

const storagekey = "cdm.versions.settings";

function readsettings() {
    const settings = {layout: "default", unavailable: false, larger: false, reduced: false};
    try {
        const saved = JSON.parse(localStorage.getItem(storagekey));
        if (["default", "map", "simple"].includes(saved?.layout)) settings.layout = saved.layout;
        for (const key of ["unavailable", "larger", "reduced"]) settings[key] = saved?.[key] === true;
    } catch {}
    return settings;
}

export function startsettings(change) {
    const button = document.querySelector(".archivesettings");
    const template = document.querySelector(".archivesettingstemplate");
    const settings = readsettings();

    button.addEventListener("click", () => {
        const panel = popup(button, "settings");
        panel.dialog.classList.add("archivesettingsdialog");
        panel.actions.append(template.content.cloneNode(true));
        for (const input of panel.actions.querySelectorAll("input")) {
            input.checked = input.type === "radio" ? settings.layout === input.value : settings[input.name];
        }
        panel.actions.addEventListener("change", event => {
            const input = event.target;
            settings[input.name] = input.type === "radio" ? input.value : input.checked;
            try {localStorage.setItem(storagekey, JSON.stringify(settings))} catch {}
            change(input.name);
        });
        panel.open();
    });

    return settings;
}
