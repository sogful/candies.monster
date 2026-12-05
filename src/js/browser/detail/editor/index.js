import {feather} from "/assets/static/js/controls/feather.js";
import {composer, element} from "./composer.js";
import {attachments} from "./media.js";
import {spinner} from "/assets/static/js/images/spinner.js";

const drafts = new Map();

export function commenteditor(entry, submit, section, posting = true) {
    if (document.querySelector(".commenteditor")) return;
    const dialog = element("section", "commenteditor");
    const layout = element("div", "editorlayout");
    const loading = element("div", "editorloading");
    loading.hidden = true;
    spinner(loading, "Uploading comment");
    const view = section.querySelector(".commentview");
    const thread = section.querySelector(".commentthread");
    const position = thread.scrollTop;
    view.hidden = true;
    section.classList.add("commentediting");
    const close = element("button", "editorclose clickable");
    close.type = "button";
    const cross = element("img", "");
    cross.src = "/assets/images/icons/x.svg";
    cross.alt = "Close editor";
    close.append(cross);
    const draft = drafts.get(entry.id);
    const editor = composer({label: "Comment text", html: draft?.html, close, changed});
    const {root, status} = editor;
    const footer = element("footer", "editorfooter");
    const count = element("span", "editorcount");
    const send = element("button", "editorsend descbutton clickable", "Send");
    send.type = "button";
    footer.append(count);
    if (posting) footer.append(send);
    else {
        const notice = element("p", "editorunavailable", "Comments are temporarily unavailable");
        notice.setAttribute("role", "status");
        footer.append(notice);
    }
    layout.append(editor.heading, editor.surface, footer);
    dialog.append(layout, loading);
    section.append(dialog);
    feather(root);
    let busy = false;

    function changed() {
        const text = editor.read();
        count.textContent = text.length + "/2000";
        send.disabled = !posting || busy || text.length > 2000 || !text && !media.values().length;
        editor.busy(busy);
        close.disabled = busy;
        dialog.setAttribute("aria-busy", String(busy));
        layout.inert = busy;
        loading.hidden = !busy;
        const copy = root.cloneNode(true);
        copy.querySelectorAll(".editorattachment").forEach(node => node.remove());
        drafts.set(entry.id, {html: copy.innerHTML, files: media.saved()});
    }

    const media = attachments(root, status, () => editor.update(), draft?.files || []);
    editor.control("Add attachments", "media", () => media.open());
    send.addEventListener("click", async () => {
        if (send.disabled) return;
        busy = true;
        changed();
        status.textContent = "";
        let complete = false;
        try {
            await submit(editor.read(), media.values());
            drafts.delete(entry.id);
            complete = true;
            finish(true);
        } catch (error) {
            status.textContent = error.message;
        } finally {
            busy = false;
            if (!complete) changed();
        }
    });
    function finish(posted = false) {
        editor.dispose();
        dialog.remove();
        view.hidden = false;
        section.classList.remove("commentediting");
        thread.scrollTop = posted ? thread.scrollHeight : position;
    }
    close.addEventListener("click", () => {if (!busy) finish()});
    dialog.addEventListener("keydown", event => {
        if (event.key === "Escape") {event.preventDefault(); if (!busy) finish()}
        if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {event.preventDefault(); send.click()}
    });
    root.focus();
    editor.update();
}
