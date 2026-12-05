export function startroom(screen) {
    const entry = document.querySelector(".roomentry");
    const dialog = document.querySelector(".secretroom");
    const exit = dialog.querySelector(".roomexit");
    const ambience = startaudio();
    let loading;
    let player;

    screen.append(entry);
    entry.hidden = false;
    entry.addEventListener("click", ambience.prepare);
    dialog.addEventListener("cancel", event => {
        event.preventDefault();
        exit.click();
    });

    function show(open) {
        if (dialog.hasAttribute("open") === open) return;
        ambience.show(open);
        if (!open) {
            player?.show(false);
            if (dialog.close) dialog.close();
            else dialog.removeAttribute("open");
            return;
        }
        if (dialog.showModal) dialog.showModal();
        else dialog.setAttribute("open", "");
        if (player) player.show(true);
        else if (!loading) {
            const canvas = dialog.querySelector(".roomtreasure");
            loading = import("./roommodel.js").then(module => module.roommodel(canvas)).then(model => {
                player = model;
                player.show(dialog.hasAttribute("open"));
            }).catch(() => {
                dialog.classList.add("roomfallback");
            });
        }
    }

    return {show, prepare: ambience.prepare};
}

/*//////////////////////////////////////////////////////////////////////*/

const src = "/assets/audio/ambience.mp3";
const fadein = 0.035;
/*//////////////////////////////////////////////////////////////////////*/

function startaudio() {
    let context;
    let loading;
    let playing;
    let visible = false;

    function listen(open) {
        const method = open ? "addEventListener" : "removeEventListener";
        document[method]("pointerdown", prepare, true);
        document[method]("keydown", prepare, true);
    }

    function load() {
        if (!loading) {
            loading = fetch(src).then(response => {
                if (!response.ok) throw new Error("Ambience unavailable");
                return response.arrayBuffer();
            }).then(bytes => context.decodeAudioData(bytes)).catch(() => {
                loading = null;
                return null;
            });
        }
        return loading;
    }

    async function play() {
        if (!visible || context.state !== "running") return;
        listen(false);
        const buffer = await load();
        if (!buffer || !visible || context.state !== "running" || playing) return;

        const now = context.currentTime;

        const source = context.createBufferSource();
        const gain = context.createGain();
        source.buffer = buffer;
        source.loop = true;
        source.loopEnd = buffer.duration;
        source.connect(gain);
        gain.connect(context.destination);
        source.onended = () => {
            source.disconnect();
            gain.disconnect();
        };

        playing = source;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(1, now + fadein);
        source.start(now);
    }

    function prepare() {
        const audio = window.AudioContext || window.webkitAudioContext;
        if (!audio) return;
        try {
            context ||= new audio();
            if (context.state === "running") void play();
            else void context.resume().then(play).catch(() => {});
        } catch {}
    }

    function show(open) {
        if (visible === open) return;
        visible = open;
        listen(open);
        if (open) {
            if (context || navigator.userActivation?.hasBeenActive) prepare();
        } else if (playing) {
            playing.stop();
            playing = null;
        }
    }

    return {prepare, show};
}
