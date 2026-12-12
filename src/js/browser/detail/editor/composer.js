import {serialize} from "./serialize.js";

export function element(tag, classname, text) {
    const node = document.createElement(tag);
    node.className = classname;
    if (text !== undefined) node.textContent = text;
    return node;
}

export function composer({label, html = "", close, changed}) {
    const events = new AbortController();
    const heading = element("div", "editorheading");
    const toolbar = element("div", "editortoolbar");
    toolbar.setAttribute("role", "toolbar");
    toolbar.title = "Text formatting";
    heading.append(toolbar);
    if (close) heading.append(close);
    const surface = element("div", "editorsurface");
    const root = element("div", "editorcontent");
    root.contentEditable = "true";
    root.setAttribute("role", "textbox");
    root.setAttribute("aria-multiline", "true");
    const placeholder = "Write something here...";
    root.setAttribute("aria-placeholder", placeholder);
    root.dataset.placeholder = placeholder;
    root.title = label;
    root.spellcheck = true;
    root.innerHTML = html;
    const status = element("p", "editorstatus");
    status.setAttribute("role", "status");
    surface.append(root, status);
    const controls = [];
    let range = null;
    let linkbox;

    function selectedtext(current) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        const nodes = [];
        for (let node; (node = walker.nextNode());) {
            if (!current.intersectsNode(node)) continue;
            const start = node === current.startContainer ? current.startOffset : 0;
            const end = node === current.endContainer ? current.endOffset : node.length;
            if (node.data.slice(start, end).trim()) nodes.push(node.parentElement);
        }
        return nodes;
    }

    function selection() {
        if (!root.isConnected) {
            events.abort();
            return;
        }
        const current = getSelection();
        const inside = current.rangeCount && root.contains(current.anchorNode) && root.contains(current.focusNode);
        if (inside) range = current.getRangeAt(0).cloneRange();
        const nodes = inside && !range.collapsed ? selectedtext(range) : [];
        const anchor = inside && current.anchorNode;
        if (!nodes.length && anchor) nodes.push(anchor.nodeType === Node.ELEMENT_NODE ? anchor : anchor.parentElement);
        const within = (node, selector) => root.contains(node.closest(selector));
        for (const {item, name, selector} of controls) {
            let active = false;
            if (inside) {
                if (name && range.collapsed) active = document.queryCommandState(name);
                else if (selector === "normal") active = nodes.every(node => !within(node, "h1,h2,h3,pre,blockquote,.editorsmall,li"));
                else active = nodes.every(node => within(node, selector));
            }
            item.setAttribute("aria-pressed", String(active));
        }
    }

    function update() {
        root.classList.toggle("editorempty", !root.textContent && !root.querySelector(".editorattachment"));
        selection();
        changed();
    }

    function restore() {
        root.focus({preventScroll: true});
        if (range) {
            const selected = getSelection();
            selected.removeAllRanges();
            selected.addRange(range);
        }
    }

    function command(name, value) {
        restore();
        document.execCommand(name, false, value);
        update();
    }

    function control(label, icon, action, selector, name) {
        const item = element("button", "editortool clickable");
        item.type = "button";
        item.title = label;
        const image = element("img", "");
        image.src = "/assets/images/icons/editor/" + icon + (/^h[123]$/.test(icon) ? ".svg" : ".png");
        image.alt = label;
        item.append(image);
        item.addEventListener("pointerdown", event => {selection(); event.preventDefault()});
        item.addEventListener("click", action);
        toolbar.append(item);
        if (selector) {
            item.setAttribute("aria-pressed", "false");
            controls.push({item, name, selector});
        }
    }

    const inline = [
        ["Bold", "bold", "bold", "b,strong,[style*='font-weight: bold']"],
        ["Italic", "italic", "italic", "i,em,[style*='font-style: italic']"],
        ["Underline", "underline", "underline", "u,[style*='underline']"],
        ["Strikethrough", "strikethrough", "strikeThrough", "s,strike,del,[style*='line-through']"],
        ["Bullet list", "list", "insertUnorderedList", "ul"]
    ];
    for (const [label, icon, name, selector] of inline) control(label, icon, () => command(name), selector, name);
    for (const [label, icon, tag, selector] of [["Heading 1", "h1", "h1", "h1"], ["Heading 2", "h2", "h2", "h2"], ["Heading 3", "h3", "h3", "h3"], ["Normal text", "text", "p", "normal"]]) {
        control(label, icon, () => {
            command("formatBlock", tag);
            const current = getSelection();
            for (const node of root.querySelectorAll(".editorsmall")) {
                if (current.rangeCount && current.getRangeAt(0).intersectsNode(node)) node.classList.remove("editorsmall");
            }
            update();
        }, selector);
    }
    control("Small text", "tiny", () => {
        command("formatBlock", "p");
        const current = getSelection();
        if (!current.rangeCount) return;
        const blocks = [...root.querySelectorAll("p")].filter(node => current.getRangeAt(0).intersectsNode(node));
        const active = !blocks.every(node => node.classList.contains("editorsmall"));
        for (const node of blocks) node.classList.toggle("editorsmall", active);
        update();
    }, ".editorsmall");
    control("Link", "link", () => {
        if (linkbox?.isConnected) {
            linkbox.querySelector("input").focus();
            return;
        }
        linkbox = element("form", "editorlinkbox");
        const input = element("input", "editorlinkinput");
        input.type = "url";
        input.placeholder = "https://";
        input.required = true;
        input.title = "Link address";
        const add = element("button", "clickable", "Add link");
        const cancel = element("button", "clickable", "Cancel");
        add.type = "submit";
        cancel.type = "button";
        cancel.addEventListener("click", () => {linkbox.remove(); restore()});
        input.addEventListener("input", () => input.setCustomValidity(""));
        linkbox.addEventListener("submit", event => {
            event.preventDefault();
            const url = new URL(input.value);
            if (!["https:", "http:"].includes(url.protocol)) {
                input.setCustomValidity("Use an HTTP or HTTPS link");
                input.reportValidity();
                return;
            }
            linkbox.remove();
            restore();
            if (getSelection().isCollapsed) command("insertText", url.href);
            else command("createLink", url.href);
        });
        linkbox.append(input, add, cancel);
        heading.after(linkbox);
        input.focus();
    }, "a");

    document.addEventListener("selectionchange", selection, {signal: events.signal});
    root.addEventListener("input", update);
    root.addEventListener("paste", event => {
        event.preventDefault();
        selection();
        command("insertText", event.clipboardData.getData("text/plain"));
    });
    root.addEventListener("drop", event => event.preventDefault());

    function unbullet(event) {
        if (event.type === "keydown" ? event.key !== "Backspace" : event.inputType !== "deleteContentBackward") return;
        const selected = getSelection();
        if (!selected.isCollapsed || !selected.rangeCount) return;
        const node = selected.anchorNode;
        const item = (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest("li");
        if (!item || !root.contains(item)) return;
        const before = selected.getRangeAt(0).cloneRange();
        before.selectNodeContents(item);
        before.setEnd(selected.anchorNode, selected.anchorOffset);
        if (before.toString().replace(/\u200b/g, "")) return;
        event.preventDefault();
        selection();
        command("outdent");
    }
    root.addEventListener("keydown", unbullet);
    root.addEventListener("beforeinput", unbullet);

    return {
        heading, surface, root, status, control, update,
        read: () => serialize(root),
        clear() {
            root.replaceChildren();
            range = null;
            update();
        },
        busy(active) {
            root.contentEditable = String(!active);
            for (const button of toolbar.querySelectorAll("button")) button.disabled = active;
            if (linkbox?.isConnected) linkbox.inert = active;
        },
        dispose: () => events.abort()
    };
}
