let lasttap = -Infinity;
let fallback;

export function clicksound(event, create = false) {
    if (event?.soundplayed || typeof document === "undefined") return;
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
