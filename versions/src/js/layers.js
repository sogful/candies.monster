export const layers = [
    {name: "zeptolab", label: "Zeptolab"},
    {name: "omnom", label: "Om Nom"},
    {name: "fangames", label: "Fan Projects"}
];

export const platformlabels = {other: "Other", android: "Android", ios: "iOS"};

export function startlayers() {
    const canvas = document.querySelector(".archivecanvas");
    const background = document.querySelector(".archiveart");
    const labels = document.querySelector(".archivelabels");
    const template = document.querySelector(".layertemplate");
    return layers.flatMap(layer => {
        const element = template.content.firstElementChild.cloneNode(true);
        element.dataset.layer = layer.name;
        const art = element.cloneNode(false);
        art.append(element.querySelector(".layerart"));
        background.append(art);
        canvas.append(element);
        return [...element.querySelectorAll(".gamescreen")].map(screen => {
            const name = screen.dataset.platform;
            const directory = layer.name === "omnom" ? "" : layer.name + "/";
            const heading = document.createElement("h2");
            heading.className = "platformheading";
            heading.textContent = layer.label + " (" + platformlabels[name] + ")";
            heading.hidden = true;
            labels.append(heading);
            return {name, layer: layer.name, element, art, screen, heading,
                circle: screen.querySelector(".gamecircle"), url: `/assets/static/data/versions/${directory}${name}.csv`};
        });
    });
}
