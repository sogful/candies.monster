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
    const options = document.querySelector(".archivesiteoptions");
    const settings = readsettings();
    for (const input of options.querySelectorAll("input")) {
        input.checked = input.type === "radio" ? settings.layout === input.value : settings[input.name];
    }
    options.addEventListener("change", event => {
        const input = event.target;
        settings[input.name] = input.type === "radio" ? input.value : input.checked;
        try {localStorage.setItem(storagekey, JSON.stringify(settings))} catch {}
        change(input.name);
    });
    return settings;
}
