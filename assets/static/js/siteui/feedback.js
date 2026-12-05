import {popup} from "/src/js/browser/popup.js";

const cooldown = 300000;
const key = "cdmfeedbackuntil";
let until = 0;

try {until = Number(localStorage.getItem(key)) || 0} catch {}

function remember(milliseconds) {
    until = Date.now() + milliseconds;
    try {localStorage.setItem(key, String(until))} catch {}
}

export function feedback(logo) {
    const {dialog, actions, open} = popup(logo, "Submit Feedback");
    dialog.classList.add("feedbackdialog");
    const intro = document.createElement("p");
    intro.innerHTML = 'I\'m currently the only person developing this website, you can contact me on <a href="https://discord.com/users/763502120333869116">Discord</a> or <a href="https://x.com/cvsilly_">Twitter</a>!';
    const form = document.createElement("form");
    const label = document.createElement("label");
    label.append("If you don't use either but still want to suggest additions/changes, you can do so here:");
    const message = document.createElement("textarea");
    message.className = "textbox";
    message.maxLength = 2000;
    message.required = true;
    label.append(message);
    const note = document.createElement("small");
    note.className = "feedbacknote sitetiny";
    note.textContent = "Note that this website's Cut the Rope DX copy and raw2png converter already anonymously send error logs, so you don't have to mirror them here.";
    const submit = document.createElement("button");
    submit.className = "membershipbutton buttonart clickable";
    submit.type = "submit";
    submit.textContent = "Submit";
    const status = document.createElement("small");
    status.className = "feedbackstatus";
    status.setAttribute("role", "status");
    form.append(label, note, submit, status);
    actions.append(intro, form);
    let pending = false;
    let timer;

    function refresh() {
        clearTimeout(timer);
        const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
        submit.disabled = pending || left > 0 || [...message.value.trim()].length < 10;
        if (left) {
            submit.textContent = "Submit (" + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") + ")";
            if (dialog.isConnected) timer = setTimeout(refresh, 1000);
        } else {
            submit.textContent = pending ? "Submitting…" : "Submit";
        }
    }

    form.addEventListener("input", refresh);
    form.addEventListener("submit", async event => {
        event.preventDefault();
        refresh();
        if (submit.disabled) return;
        pending = true;
        status.textContent = "";
        refresh();
        try {
            const response = await fetch("https://feedback.candies.monster/", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({message: message.value.trim()}),
            });
            if (response.status === 429) {
                const retry = Number(response.headers.get("Retry-After"));
                remember(retry > 0 ? retry * 1000 : cooldown);
                status.textContent = "please wait before sending more feedback";
            } else if (response.ok) {
                remember(cooldown);
                message.value = "";
                status.textContent = "feedback sent!";
            } else {
                status.textContent = "could not send feedback. please try again.";
            }
        } catch {
            status.textContent = "could not send feedback. please check your connection.";
        } finally {
            pending = false;
            refresh();
        }
    });
    dialog.addEventListener("close", () => clearTimeout(timer), {once: true});
    open();
    logo.setAttribute("aria-expanded", "false");
    refresh();
}
