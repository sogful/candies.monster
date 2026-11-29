import {popup} from "/src/js/browser/popup.js";

export function startsettings(change) {
    const button = document.querySelector(".archivesettings");
    const template = document.querySelector(".archivesettingstemplate");
    const settings = {layout: "default", unavailable: false, larger: false, reduced: false};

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
            change(input.name);
        });
        panel.open();
    });

    return settings;
}
