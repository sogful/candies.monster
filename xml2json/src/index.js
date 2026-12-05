import {clicksound} from "../../assets/static/js/clicksound.js";

function savecursorpos(element) {
    const selection = window.getSelection();
    if (selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    const precaretrange = range.cloneRange();
    precaretrange.selectNodeContents(element);
    precaretrange.setEnd(range.endContainer, range.endOffset);
    return precaretrange.toString().length;
}

function restorecursorpos(element, offset) {
    if (offset === null || offset === undefined) return;
    try {
        const selection = window.getSelection();
        const range = document.createRange();
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null, false);
        let cur = 0;
        let node;
        while (node = walker.nextNode()) {
            const len = node.textContent.length;
            if (cur + len >= offset) {
                range.setStart(node, Math.max(0, offset - cur));
                range.collapse(true);
                selection.removeAllRanges();
                selection.addRange(range);
                break;
            }
            cur += len;
        }
    } catch (e) {}
}

function highlight(element) {
    if (!element || !Prism) return;
    const text = element.textContent || element.innerText || "";
    if (!text.trim()) {
        element.innerHTML = "";
        return;
    }
    const cursorpos = savecursorpos(element);
    try {
        const highlighted = Prism.highlight(text, Prism.languages.xml, 'xml');
        element.innerHTML = highlighted;
        if (cursorpos !== null) {
            restorecursorpos(element, cursorpos);
        }
    } catch (e) {
        console.error("prism.js error?!", e);
        element.textContent = text;
    }
}

function highlightjson(element) {
    if (!element || !Prism) return;
    const text = element.textContent || element.innerText || "";
    if (!text.trim()) {
        element.innerHTML = "";
        return;
    }
    const cursorpos = savecursorpos(element);
    try {
        const highlighted = Prism.highlight(text, Prism.languages.json, 'json');
        element.innerHTML = highlighted;
        if (cursorpos !== null) {
            restorecursorpos(element, cursorpos);
        }
    } catch (e) {
        console.error("prism.js error?!", e);
        element.textContent = text;
    }
}

/*//////////////////////////////////////////////////////////////////////*/

function convertxmltojson(xmlstring) {
    try {
        const parser = new DOMParser();
        const xmldoc = parser.parseFromString(xmlstring, "text/xml");
        const mapelement = xmldoc.querySelector("map");

        if (!mapelement) {
            throw new Error("no <map> element found in xml");
        }
        const level = {
            settings: [],
            objects: []
        };

        const settingslayer = mapelement.querySelector("layer[name='settings']");
        if (settingslayer) {
            const mapsettings = settingslayer.querySelector("map");
            if (mapsettings) {
                level.settings.push({
                    name: 0,
                    height: parseInt(mapsettings.getAttribute("height")) || 480,
                    gridSize: parseInt(mapsettings.getAttribute("gridSize")) || 32,
                    width: parseInt(mapsettings.getAttribute("width")) || 320
                });
            }

            const gamedesign = settingslayer.querySelector("gameDesign");
            if (gamedesign) {
                const gamedesignsettings = {
                    name: 1,
                    ropePhysicsSpeed: parseFloat(gamedesign.getAttribute("ropePhysicsSpeed")) || 1,
                    special: parseInt(gamedesign.getAttribute("special")) || 1,
                    twoParts: gamedesign.getAttribute("twoParts") === "true"
                };

                gamedesignsettings.special = 2;

                if (gamedesign.getAttribute("twoParts") !== "true") {
                    delete gamedesignsettings.twoParts;
                }

                if (gamedesign.getAttribute("nightLevel")) gamedesignsettings.nightLevel = gamedesign.getAttribute("nightLevel") === "true";
                if (gamedesign.getAttribute("water")) gamedesignsettings.water = parseInt(gamedesign.getAttribute("water"));
                if (gamedesign.getAttribute("waterSpeed")) gamedesignsettings.waterSpeed = parseInt(gamedesign.getAttribute("waterSpeed"));

                level.settings.push(gamedesignsettings);
            }
        }

        const objectlayer = mapelement.querySelector("layer[name='Objects']");
        if (objectlayer) {
            const objects = objectlayer.querySelectorAll("*");
            let objectcount = 0;

            objects.forEach(obj => {
                const tagname = obj.tagName.toLowerCase();
                const x = parseInt(obj.getAttribute("x")) || 0;
                const y = parseInt(obj.getAttribute("y")) || 0;

                let ctrobject = { name: 0, x: x, y: y };

                const idmapping = window.ctrconversion?.getidmapping();
                const jsonid = idmapping?.xmltojson?.[tagname];
                if (jsonid === undefined) {
                    return;
                }
                ctrobject.name = jsonid;

                if (window.ctrconversion?.specialattributes) {
                    window.ctrconversion.specialattributes(ctrobject, tagname, obj);
                }

                level.objects.push(ctrobject); objectcount++;
            });
        }

        if (level.settings.length === 0) {
            level.settings = [
                { name: 0, height: 480, gridSize: 32, width: 320 },
                { name: 1, ropePhysicsSpeed: 1, special: 2 }
            ];
        }

        return level;
    } catch (error) {
        console.error("error while converting:", error);
        throw error;
    }
}

/*//////////////////////////////////////////////////////////////////////*/

document.querySelectorAll(".clickable").forEach(function(element) {
    element.addEventListener("click", clicksound);
});

/*//////////////////////////////////////////////////////////////////////*/

let converting = false;

const xmleditor = document.querySelector(".thexml");
const jsoneditor = document.querySelector(".thejson");

if (xmleditor) {
    highlight(xmleditor);
    xmleditor.addEventListener("input", function() {
        clearTimeout(this._t); this._t = setTimeout(() => {
            highlight(this);
            if (!converting) {
                converting = true;
                try {
                    const xmltext = this.textContent.trim();
                    if (xmltext) {
                        const jsonobj = convertxmltojson(xmltext);
                        const jsonstr = JSON.stringify(jsonobj, null, 2);
                        jsoneditor.textContent = jsonstr;
                        highlightjson(jsoneditor);
                    }
                } catch (e) {
                    console.error("xml2json error?!", e);
                }
                converting = false;
            }
        }, 300);
    });
    xmleditor.addEventListener("paste", function() {
        setTimeout(() => {
            highlight(this);
            if (!converting) {
                converting = true;
                try {
                    const xmltext = this.textContent.trim();
                    if (xmltext) {
                        const jsonobj = convertxmltojson(xmltext);
                        const jsonstr = JSON.stringify(jsonobj, null, 2);
                        jsoneditor.textContent = jsonstr;
                        highlightjson(jsoneditor);
                    }
                } catch (e) {
                    console.error("xml2json error?!", e);
                }
                converting = false;
            }
        }, 10);
    });
}

if (jsoneditor) {
    highlightjson(jsoneditor);
    jsoneditor.addEventListener("input", function() {
        clearTimeout(this._t); this._t = setTimeout(() => {
            highlightjson(this);
            if (!converting) {
                converting = true;
                try {
                    const jsontext = this.textContent.trim();
                    if (jsontext) {
                        const jsonobj = JSON.parse(jsontext);
                        const xmlstr = window.ctrconversion.jsonleveltoxml(jsonobj);
                        xmleditor.textContent = xmlstr;
                        highlight(xmleditor);
                    }
                } catch (e) {
                    console.error("json2xml error?!", e);
                }
                converting = false;
            }
        }, 300);
    });
    jsoneditor.addEventListener("paste", function() {
        setTimeout(() => {
            highlightjson(this);
            if (!converting) {
                converting = true;
                try {
                    const jsontext = this.textContent.trim();
                    if (jsontext) {
                        const jsonobj = JSON.parse(jsontext);
                        const xmlstr = window.ctrconversion.jsonleveltoxml(jsonobj);
                        xmleditor.textContent = xmlstr;
                        highlight(xmleditor);
                    }
                } catch (e) {
                    console.error("conversion error?! ", e);
                }
                converting = false;
            }
        }, 10);
    });
}

const xmlpicker = document.querySelector(".xmlfile");
const loadxmllink = document.querySelector(".loadxmllink");
const jsonpicker = document.querySelector(".jsonfile");
const loadjsonlink = document.querySelector(".loadjsonlink");
if (xmlpicker && loadxmllink) {
    loadxmllink.addEventListener("click", function(e) {
        e.preventDefault();
        xmlpicker.click();
    });
    xmlpicker.addEventListener("change", e => {
        const f = e.target.files[0];
        if (f) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const content = e.target.result || "";
                xmleditor.textContent = content;
                highlight(xmleditor);
                if (!converting) {
                    converting = true;
                    try {
                        const jsonobj = convertxmltojson(content);
                        const jsonstr = JSON.stringify(jsonobj, null, 2);
                        jsoneditor.textContent = jsonstr;
                        highlightjson(jsoneditor);
                    } catch (err) {
                        console.error("xml2json error?!", err);
                    }
                    converting = false;
                }
            };
            reader.readAsText(f);
        }
        e.target.value = "";
    });
}
if (jsonpicker && loadjsonlink) {
    loadjsonlink.addEventListener("click", function(e) {
        e.preventDefault();
        jsonpicker.click();
    });
    jsonpicker.addEventListener("change", e => {
        const f = e.target.files[0];
        if (f) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const content = e.target.result || "";
                if (!converting) {
                    converting = true;
                    try {
                        const jsonobj = JSON.parse(content);
                        const jsonstr = JSON.stringify(jsonobj, null, 2);
                        const xmlstr = window.ctrconversion.jsonleveltoxml(jsonobj);
                        jsoneditor.textContent = jsonstr;
                        xmleditor.textContent = xmlstr;
                        highlightjson(jsoneditor);
                        highlight(xmleditor);
                    } catch (err) {
                        console.error("load/conversion error?!", err);
                    }
                    converting = false;
                }
            };
            reader.readAsText(f);
        }
        e.target.value = "";
    });
}

/*//////////////////////////////////////////////////////////////////////*/

function savefile(content, filename, mime) {
    const blob = new Blob([content], {type: mime});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const savexmllink = document.querySelector(".savexmllink");
const savejsonlink = document.querySelector(".savejsonlink");
if (savexmllink) {
    savexmllink.addEventListener("click", function(e) {
        e.preventDefault();
        const content = (xmleditor.textContent || "").trim();
        if (content) savefile(content, "level.xml", "application/xml");
    });
}
if (savejsonlink) {
    savejsonlink.addEventListener("click", function(e) {
        e.preventDefault();
        const content = (jsoneditor.textContent || "").trim();
        if (content) savefile(content, "level.json", "application/json");
    });
}
