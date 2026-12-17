/*
import {popup} from "/src/js/browser/popup.js";
import {composer, element} from "/src/js/browser/detail/editor/composer.js";

const cooldown = 300000;
const key = "cdmfeedbackuntil";
let until = 0;

try {until = Number(localStorage.getItem(key)) || 0} catch {}

function remember(milliseconds) {
    until = Date.now() + milliseconds;
    try {localStorage.setItem(key, String(until))} catch {}
}

export function feedback(logo) {
    const {dialog, actions, open} = popup(logo, "Submit Feedback", "Submit Feedback", {dismissible: false});
    dialog.classList.add("feedbackdialog");
    const intro = document.createElement("p");
    intro.innerHTML = 'You can contact me on <a href="https://discord.com/users/763502120333869116">Discord</a> or <a href="https://x.com/cvsilly_">Twitter</a>!';
    const fields = element("div", "feedbackfields");
    const label = element("p", "", "If you don't use those but still have suggestions/bug reports, you can write them down below. Include any link of your profile and I'll also credit you!");
    const editor = composer({label: "Feedback text", changed: refresh});
    const {status} = editor;
    const input = element("div", "feedbackeditor");
    input.append(editor.heading, editor.surface);
    const note = document.createElement("small");
    note.className = "feedbacknote sitetiny";
    note.textContent = "This website's Cut the Rope DX and raw2png  anonymously send error logs, so you don't have to paste them here. Also, I can't really help if you send in gibberish or vague clues.. You can send in other fun stuff though if you want!";
    const submit = document.createElement("button");
    submit.className = "membershipbutton buttonart clickable";
    submit.type = "button";
    submit.textContent = "Submit";
    fields.append(label, input, note, submit);
    actions.append(intro, fields);
    let pending = false;
    let timer;
    const lengtherror = "A bit too long! Please use 2000 characters or less.";

    function refresh() {
        clearTimeout(timer);
        const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
        const toolong = editor.read().length > 2000;
        submit.disabled = pending || left > 0 || [...editor.root.textContent.trim()].length < 10 || toolong;
        if (toolong) status.textContent = lengtherror;
        else if (status.textContent === lengtherror) status.textContent = "";
        if (left) {
            submit.textContent = "Submit (" + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") + ")";
            if (dialog.isConnected) timer = setTimeout(refresh, 1000);
        } else {
            submit.textContent = pending ? "Submitting…" : "Submit";
        }
    }

    submit.addEventListener("click", async () => {
        refresh();
        if (submit.disabled) return;
        pending = true;
        status.textContent = "";
        editor.busy(true);
        refresh();
        try {
            const response = await fetch("https://feedback.candies.monster/", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({message: editor.read()}),
            });
            if (response.status === 429) {
                const retry = Number(response.headers.get("Retry-After"));
                remember(retry > 0 ? retry * 1000 : cooldown);
                status.textContent = "Please wait before sending more..";
            } else if (response.ok) {
                remember(cooldown);
                editor.clear();
                status.textContent = "Feedback sent!";
            } else {
                status.textContent = "Could not send feedback, perhaps the endpoint is temporarily down..";
            }
        } catch {
            status.textContent = "Could not send feedback, please check your connection..";
        } finally {
            pending = false;
            if (dialog.isConnected) {
                editor.busy(false);
                refresh();
            }
        }
    });
    dialog.addEventListener("keydown", event => {
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && editor.root.contains(event.target)) {
            event.preventDefault();
            submit.click();
        }
    });
    dialog.addEventListener("close", () => {
        clearTimeout(timer);
        editor.dispose();
    }, {once: true});
    dialog.querySelector(".membershipclose").autofocus = true;
    open();
    logo.setAttribute("aria-expanded", "false");
    editor.update();
}
*/
