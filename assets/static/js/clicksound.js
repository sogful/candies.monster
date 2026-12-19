const key = "cdmclicksounds";
let lasttap = -Infinity;
let fallback;
let localpreference;

export function clicksoundsenabled() {
    if (localpreference !== undefined) return localpreference;
    try {return localStorage.getItem(key) !== "off"} catch {return true}
}

export function setclicksounds(enabled) {
    try {
        localStorage.setItem(key, enabled ? "on" : "off");
        localpreference = undefined;
    } catch {
        localpreference = enabled;
    }
    if (!enabled) {
        fallback?.pause();
        document.querySelector("audio.click")?.pause();
    }
}

/*//////////////////////////////////////////////////////////////////////*/

export function clicksound(event, create = false) {
    if (event?.soundplayed || typeof document === "undefined" || !clicksoundsenabled()) return;
    let audio = document.querySelector("audio.click");
    if (!audio && create) audio = fallback ||= new Audio("/assets/audio/tap.mp3");
    if (!audio) return;
    if (event) event.soundplayed = true;

    const now = performance.now();
    if (now - lasttap < 100) return;
    lasttap = now;
    audio.currentTime = 0;
    void audio.play()?.catch(() => {});
}
