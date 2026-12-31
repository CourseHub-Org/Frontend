window.CourseHub = window.CourseHub || {};
window.CourseHub.notes = (() => {
  const store = window.CourseHubOfflineStore;
  const utils = window.CourseHub.utils;
  const limit = 5000;
  const allowedTags = new Set(["P", "DIV", "BR", "STRONG", "B", "EM", "I", "U", "UL", "OL", "LI", "H3", "BLOCKQUOTE", "HR", "PRE", "CODE", "MARK", "IMG"]);
  let activeCleanup = null;

  function sanitize(html) {
    const documentCopy = new DOMParser().parseFromString(String(html || ""), "text/html");
    function clean(parent) {
      [...parent.childNodes].forEach(node => {
        if (node.nodeType !== Node.ELEMENT_NODE) {
          if (node.nodeType !== Node.TEXT_NODE) node.remove();
          return;
        }
        if (!allowedTags.has(node.tagName)) {
          node.replaceWith(...node.childNodes);
          return;
        }
        [...node.attributes].forEach(attribute => {
          if (node.tagName === "OL" && attribute.name === "start" && /^\d{1,5}$/.test(attribute.value)) return;
          if (node.tagName === "IMG" && attribute.name === "src" && /^data:image\/(png|jpeg|gif|webp);base64,[a-z\d+/=]+$/i.test(attribute.value)) return;
          if (node.tagName === "IMG" && attribute.name === "alt") return;
          if (attribute.name === "data-indent" && /^[1-6]$/.test(attribute.value)) return;
          node.removeAttribute(attribute.name);
        });
        if (node.tagName === "IMG" && !node.hasAttribute("src")) { node.remove(); return; }
        clean(node);
      });
    }
    clean(documentCopy.body);
    return documentCopy.body.innerHTML;
  }

  function plainText(html) {
    const box = document.createElement("div");
    box.innerHTML = sanitize(html);
    box.querySelectorAll("ul > li").forEach(item => item.insertBefore(document.createTextNode("• "), item.firstChild));
    box.querySelectorAll("ol").forEach(list => [...list.children].filter(item => item.tagName === "LI").forEach((item, index) => {
      item.insertBefore(document.createTextNode(`${index + 1}. `), item.firstChild);
    }));
    box.querySelectorAll("img").forEach(image => image.replaceWith(document.createTextNode(image.alt || "[صورة]")));
    box.querySelectorAll("br, p, div, li, h3, blockquote").forEach(node => node.append(document.createTextNode("\n")));
    return (box.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
  }

  function bidiSafeText(html) {
    return plainText(html).split("\n").map(line => {
      const hasArabic = /[\u0600-\u06ff]/.test(line);
      return hasArabic ? `\u200f${line}` : line;
    }).join("\n");
  }

  function blockBeforeCaret(editor) {
    const selection = window.getSelection();
    if (!selection?.rangeCount || !selection.isCollapsed) return null;
    const range = selection.getRangeAt(0);
    let block = range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
    while (block && block !== editor && !["P", "DIV", "LI", "H3", "BLOCKQUOTE"].includes(block.tagName)) block = block.parentElement;
    if (!block || block === editor || range.startContainer.nodeType !== Node.TEXT_NODE) return null;
    const before = document.createRange();
    before.selectNodeContents(block);
    before.setEnd(range.startContainer, range.startOffset);
    return { range, block, beforeText: before.toString() };
  }

  async function mount(resourceId, title, options = {}) {
    unmount();
    const root = document.createElement("aside");
    root.className = "study-notes";
    root.innerHTML = `
      <button class="study-notes__launcher" type="button" aria-expanded="false" aria-controls="study-notes-panel" aria-label="فتح ملاحظات الملف" title="ملاحظاتي على الملف">
        <span class="i" aria-hidden="true">edit_note</span><span class="study-notes__launcher-label">ملاحظاتي</span>
      </button>
      <section class="study-notes__panel" id="study-notes-panel" aria-label="ملاحظاتي على الملف" hidden>
        <header class="study-notes__head"><span class="study-notes__head-icon i" aria-hidden="true">sticky_note_2</span><div class="study-notes__heading"><h2>ملاحظاتي</h2><p></p></div>
          <button type="button" class="study-notes__close" aria-label="إغلاق الملاحظات"><span class="i" aria-hidden="true">close</span></button>
        </header>
        <label class="study-notes__label" id="study-notes-editor-label">اكتب ملاحظتك وأنت بتذاكر</label>
        <div class="study-notes__toolbar" role="toolbar" aria-label="تنسيق الملاحظة">
          <button type="button" data-command="bold" aria-label="غامق" title="غامق"><b>B</b></button>
          <button type="button" data-command="italic" aria-label="مائل" title="مائل"><i>I</i></button>
          <span class="study-notes__toolbar-divider" aria-hidden="true"></span>
          <button type="button" data-command="insertUnorderedList" aria-label="قائمة نقطية" title="قائمة نقطية"><span class="i" aria-hidden="true">format_list_bulleted</span></button>
          <button type="button" data-command="insertOrderedList" aria-label="قائمة مرقمة" title="قائمة مرقمة"><span class="i" aria-hidden="true">format_list_numbered</span></button>
          <button type="button" data-command="formatBlock" data-value="H3" aria-label="عنوان فرعي" title="عنوان فرعي"><span class="i" aria-hidden="true">title</span></button>
          <button type="button" data-command="formatBlock" data-value="BLOCKQUOTE" aria-label="اقتباس" title="اقتباس"><span class="i" aria-hidden="true">format_quote</span></button>
          <button type="button" data-action="rule" aria-label="خط فاصل" title="خط فاصل"><span class="i" aria-hidden="true">horizontal_rule</span></button>
          <button type="button" data-action="code" aria-label="تنسيق كود" title="تنسيق كود"><span class="i" aria-hidden="true">code</span></button>
          <button type="button" data-action="highlight" aria-label="تظليل النص" title="تظليل النص"><span class="i" aria-hidden="true">ink_highlighter</span></button>
          <button type="button" data-action="image" aria-label="إضافة صورة" title="إضافة صورة"><span class="i" aria-hidden="true">image</span></button>
          <button type="button" data-action="indent" aria-label="زيادة المسافة البادئة" title="زيادة المسافة البادئة"><span class="i" aria-hidden="true">format_indent_increase</span></button>
          <button type="button" data-action="outdent" aria-label="تقليل المسافة البادئة" title="تقليل المسافة البادئة"><span class="i" aria-hidden="true">format_indent_decrease</span></button>
          <button type="button" data-command="undo" aria-label="تراجع عن الكتابة" title="تراجع"><span class="i" aria-hidden="true">undo</span></button>
        </div>
        <input class="study-notes__image-input" type="file" accept="image/*" hidden>
        <div class="study-notes__editor" id="study-notes-editor" contenteditable="true" role="textbox" aria-labelledby="study-notes-editor-label" aria-multiline="true" data-placeholder="اكتب فكرة، سؤال، أو حاجة ترجع لها بعدين..."></div>
        <footer class="study-notes__foot"><span class="study-notes__status" role="status" aria-live="polite">بتتحفظ على الجهاز تلقائيًا</span><span class="study-notes__count">0 / ${utils.formatNumber(limit)}</span></footer>
        <div class="study-notes__actions">
          <button type="button" class="study-notes__action study-notes__action--copy"><span class="i" aria-hidden="true">content_copy</span>نسخ الكل</button>
          <button type="button" class="study-notes__action study-notes__action--download"><span class="i" aria-hidden="true">download</span>تنزيل TXT</button>
          <button type="button" class="study-notes__action study-notes__action--html"><span class="i" aria-hidden="true">description</span>تنزيل منسّق</button>
          <button type="button" class="study-notes__action study-notes__action--clear"><span class="i" aria-hidden="true">delete_outline</span>مسح</button>
        </div>
      </section>`;
    document.body.append(root);

    const launcher = root.querySelector(".study-notes__launcher");
    const panel = root.querySelector(".study-notes__panel");
    const editor = root.querySelector(".study-notes__editor");
    const status = root.querySelector(".study-notes__status");
    const count = root.querySelector(".study-notes__count");
    const imageInput = root.querySelector(".study-notes__image-input");
    let protectedHighlights = new Set();
    let drag = null;
    let dockPosition = null;
    const setOpen = (open, focus = false) => {
      if (!open && document.activeElement === editor) editor.blur();
      panel.hidden = !open;
      launcher.setAttribute("aria-expanded", String(open));
      launcher.setAttribute("aria-label", open ? "إغلاق ملاحظات الملف" : "فتح ملاحظات الملف");
      if (!open) {
        dockPosition = null;
        panel.style.position = "";
        panel.style.left = "";
        panel.style.top = "";
        panel.style.right = "";
        panel.style.bottom = "";
      }
      if (open && dockPosition) requestAnimationFrame(() => {
        if (!root.isConnected || root.classList.contains("is-keyboard-open")) return;
        placePanel(dockPosition.left, dockPosition.top);
      });
      if (open && focus) editor.focus();
    };
    root.querySelector(".study-notes__heading p").textContent = title || "ملف دراسي";
    try {
      const saved = await store.getNote(resourceId);
      editor.innerHTML = sanitize(saved?.text || "");
      protectedHighlights = new Set(editor.querySelectorAll("mark"));
      status.textContent = saved?.updatedAt ? `آخر حفظ ${utils.formatTime(saved.updatedAt)} · على الجهاز` : "بتتحفظ على الجهاز تلقائيًا";
    } catch (_) { status.textContent = "التخزين المحلي مش متاح حاليًا"; editor.contentEditable = "false"; }
    count.textContent = `${utils.formatNumber(plainText(editor.innerHTML).length)} / ${utils.formatNumber(limit)}`;
    if (options.open) setOpen(true);

    let timer = 0;
    let saveSequence = 0;
    let savePromise = null;
    let revision = 0;
    let savedRevision = 0;
    const hasUnsavedChanges = () => savedRevision < revision;
    function handleBeforeUnload(event) {
      if (!hasUnsavedChanges()) return;
      event.preventDefault();
      event.returnValue = "";
    }
    function handleVisibilityChange() {
      if (document.visibilityState === "hidden" && hasUnsavedChanges()) void save();
    }
    function handlePageHide() {
      if (hasUnsavedChanges()) void save();
    }
    function save() {
      clearTimeout(timer);
      timer = 0;
      if (savePromise) {
        return hasUnsavedChanges() ? savePromise.then(() => save()) : savePromise;
      }
      const sequence = ++saveSequence;
      const targetRevision = revision;
      const value = sanitize(editor.innerHTML);
      const text = plainText(value);
      if (text.length > limit) {
        status.textContent = "وصلت الحد الأقصى؛ امسح شوية نص عشان نحفظ.";
        return Promise.resolve(false);
      }
      status.textContent = "بيتحفظ...";
      const operation = (async () => {
        try {
          if (text) await store.putNote(resourceId, value, title);
          else await store.removeNote(resourceId);
          if (targetRevision > savedRevision) savedRevision = targetRevision;
          window.dispatchEvent(new CustomEvent("coursehub:note-saved", { detail: { resourceId: String(resourceId), title: title || "ملف دراسي" } }));
          if (sequence === saveSequence) {
            status.textContent = hasUnsavedChanges() ? "تغييرك هيتحفظ تلقائيًا" : "اتحفظ على الجهاز";
          }
          return true;
        } catch (_) {
          if (sequence === saveSequence) status.textContent = "ماقدرناش نحفظ الملاحظة. جرّب تاني.";
          return false;
        }
      })();
      savePromise = operation;
      operation.then(
        () => { if (savePromise === operation) savePromise = null; },
        () => { if (savePromise === operation) savePromise = null; },
      );
      return operation;
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);
    editor.addEventListener("input", () => {
      revision += 1;
      if (protectedHighlights.size) {
        [...editor.querySelectorAll("mark")].filter(mark => !protectedHighlights.has(mark)).forEach(mark => mark.replaceWith(...mark.childNodes));
        const containsProtectedHighlight = element => [...protectedHighlights].some(mark => mark.isConnected && element.contains(mark));
        [...editor.querySelectorAll("span[style*='background-color'], font[color]")].forEach(element => {
          if (containsProtectedHighlight(element)) return;
          if (element.tagName === "SPAN" && element.style.backgroundColor === "rgb(255, 237, 133)") {
            element.style.removeProperty("background-color");
            if (!element.getAttribute("style")?.trim()) element.replaceWith(...element.childNodes);
          } else if (element.tagName === "FONT" && ["#302b12", "rgb(48, 43, 18)"].includes(element.getAttribute("color")?.toLowerCase())) {
            element.removeAttribute("color");
            if (!element.attributes.length) element.replaceWith(...element.childNodes);
          }
        });
      }
      const length = plainText(editor.innerHTML).length;
      count.textContent = `${utils.formatNumber(length)} / ${utils.formatNumber(limit)}`;
      status.textContent = length > limit ? "وصلت الحد الأقصى؛ امسح شوية نص عشان نحفظ." : "تغييرك هيتحفظ تلقائيًا";
      clearTimeout(timer);
      if (length <= limit) timer = setTimeout(() => { timer = 0; void save(); }, 500);
    });
    editor.addEventListener("beforeinput", event => {
      if ((event.inputType === "insertParagraph" || event.inputType === "deleteContentBackward") && exitEmptyListItem(editor)) {
        event.preventDefault();
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
      if (event.inputType === "insertParagraph" && splitListItemAtCaret(editor)) {
        event.preventDefault();
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
      if (event.inputType === "insertParagraph" && exitEmptyBlock(editor, "BLOCKQUOTE")) {
        event.preventDefault();
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
      if (event.inputType === "insertText" && event.data === " " && convertListShortcut(editor)) {
        event.preventDefault();
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
      if (!event.inputType?.startsWith("insert")) return;
      const selection = window.getSelection();
      const replaced = selection?.rangeCount ? selection.toString().length : 0;
      if (plainText(editor.innerHTML).length - replaced >= limit && event.inputType !== "insertFromPaste") event.preventDefault();
    });
    editor.addEventListener("keydown", event => {
      if ((event.key === "Enter" || event.key === "Backspace") && (exitEmptyListItem(editor) || (event.key === "Enter" && exitEmptyBlock(editor, "BLOCKQUOTE")))) {
        event.preventDefault();
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
      if (event.key === "Tab") {
        const selection = window.getSelection();
        const insideList = selection?.anchorNode?.parentElement?.closest("li");
        if (insideList) {
          event.preventDefault();
          document.execCommand(event.shiftKey ? "outdent" : "indent");
          editor.dispatchEvent(new Event("input", { bubbles: true }));
        }
        return;
      }
      if (event.key !== " ") return;
      if (convertListShortcut(editor)) {
        event.preventDefault();
        editor.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    editor.addEventListener("paste", event => {
      const clipboard = event.clipboardData;
      const imageItem = [...(clipboard?.items || [])].find(item => item.kind === "file" && item.type.startsWith("image/"));
      const pastedImage = imageItem?.getAsFile() || [...(clipboard?.files || [])].find(file => file.type.startsWith("image/"));
      if (pastedImage) {
        event.preventDefault();
        const selection = window.getSelection();
        const range = selection?.rangeCount && editor.contains(selection.anchorNode) ? selection.getRangeAt(0).cloneRange() : null;
        insertImageFile(pastedImage, "صورة ملصقة", range);
        return;
      }
      event.preventDefault();
      const pasted = clipboard?.getData("text/plain") || "";
      const selection = window.getSelection();
      const replaced = selection?.rangeCount ? selection.toString().length : 0;
      const room = Math.max(0, limit - (plainText(editor.innerHTML).length - replaced));
      const text = pasted.slice(0, room);
      document.execCommand("insertText", false, text);
    });
    editor.addEventListener("blur", () => { if (hasUnsavedChanges()) void save(); });
    root.querySelectorAll(".study-notes__toolbar button").forEach(button => {
      button.addEventListener("pointerdown", event => event.preventDefault());
      button.addEventListener("click", () => {
        editor.focus();
        if (button.dataset.action === "image") { imageInput.click(); return; }
        if (button.dataset.action === "rule") { document.execCommand("insertHorizontalRule"); editor.dispatchEvent(new Event("input", { bubbles: true })); return; }
        if (button.dataset.action === "indent" || button.dataset.action === "outdent") { adjustIndent(editor, button.dataset.action === "indent" ? 1 : -1); editor.dispatchEvent(new Event("input", { bubbles: true })); return; }
        if (button.dataset.action === "code") { toggleCodeAtCaret(editor); editor.dispatchEvent(new Event("input", { bubbles: true })); return; }
        if (button.dataset.action === "highlight") {
          toggleHighlightAtSelection(editor);
          protectedHighlights = new Set(editor.querySelectorAll("mark"));
          editor.dispatchEvent(new Event("input", { bubbles: true }));
          return;
        }
        let value = button.dataset.value || undefined;
        const listTag = button.dataset.command === "insertUnorderedList" ? "UL"
          : button.dataset.command === "insertOrderedList" ? "OL" : "";
        const headingHandled = button.dataset.command === "formatBlock" && value === "H3"
          ? toggleHeadingAtCaret(editor)
          : false;
        const quoteHandled = button.dataset.command === "formatBlock" && value === "BLOCKQUOTE" ? toggleQuoteAtCaret(editor) : false;
        if (!headingHandled && !quoteHandled && (!listTag || !toggleListAtCaret(editor, listTag))) {
          document.execCommand(button.dataset.command, false, value);
        }
        editor.dispatchEvent(new Event("input", { bubbles: true }));
        updateToolbarState();
      });
    });
    function insertImageFile(file, alt = file?.name || "صورة", targetRange = null) {
      if (!file || !file.type.startsWith("image/")) return;
      if (file.size > 3 * 1024 * 1024) { status.textContent = "حجم الصورة لازم يكون أقل من 3 ميجابايت"; return; }
      const reader = new FileReader();
      reader.onload = () => {
        editor.focus();
        const image = document.createElement("img");
        image.src = reader.result;
        image.alt = alt || "صورة";
        const selection = window.getSelection();
        let range = targetRange && editor.contains(targetRange.commonAncestorContainer) ? targetRange : null;
        if (!range && selection?.rangeCount && editor.contains(selection.anchorNode)) range = selection.getRangeAt(0).cloneRange();
        if (range) {
          range.deleteContents();
          range.insertNode(image);
        } else editor.append(image);
        const caret = document.createRange();
        caret.setStartAfter(image);
        caret.collapse(true);
        selection?.removeAllRanges();
        selection?.addRange(caret);
        image.scrollIntoView({ block: "nearest", behavior: "smooth" });
        editor.dispatchEvent(new Event("input", { bubbles: true }));
      };
      reader.readAsDataURL(file);
    }
    imageInput.addEventListener("change", () => {
      const file = imageInput.files?.[0];
      imageInput.value = "";
      insertImageFile(file);
    });
    function updateToolbarState() {
      const selection = window.getSelection();
      const anchor = selection?.anchorNode?.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection?.anchorNode?.parentElement;
      const heading = anchor?.closest("h3");
      const headingButton = root.querySelector('.study-notes__toolbar button[data-command="formatBlock"][data-value="H3"]');
      const active = Boolean(heading && editor.contains(heading));
      headingButton?.classList.toggle("is-active", active);
      headingButton?.setAttribute("aria-pressed", String(active));
      const listItem = anchor?.closest("li");
      root.querySelectorAll('.study-notes__toolbar button[data-command="insertUnorderedList"], .study-notes__toolbar button[data-command="insertOrderedList"]').forEach(button => {
        const activeList = listItem?.parentElement?.tagName === (button.dataset.command === "insertUnorderedList" ? "UL" : "OL");
        button.classList.toggle("is-active", Boolean(activeList));
        button.setAttribute("aria-pressed", String(Boolean(activeList)));
      });
    }
    document.addEventListener("selectionchange", updateToolbarState);
    function placePanel(left, top) {
      const maxLeft = Math.max(0, innerWidth - panel.offsetWidth);
      const maxTop = Math.max(0, innerHeight - panel.offsetHeight);
      dockPosition = { left: Math.max(0, Math.min(maxLeft, left)), top: Math.max(0, Math.min(maxTop, top)) };
      Object.assign(panel.style, { position: "fixed", left: `${dockPosition.left}px`, top: `${dockPosition.top}px`, right: "auto", bottom: "auto" });
    }
    function startDrag(event) {
      if ((event.pointerType === "mouse" && event.button !== 0) || event.target.closest("button")) return;
      const bounds = panel.getBoundingClientRect();
      drag = { x: event.clientX, y: event.clientY, left: bounds.left, top: bounds.top };
      event.currentTarget.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    }
    function moveDrag(event) {
      if (!drag) return;
      placePanel(drag.left + event.clientX - drag.x, drag.top + event.clientY - drag.y);
    }
    function endDrag() { drag = null; }
    let tabGesture = null;
    let tabDragged = false;
    launcher.addEventListener("pointerdown", event => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      tabDragged = false;
      tabGesture = { x: event.clientX, y: event.clientY, id: event.pointerId };
      launcher.setPointerCapture?.(event.pointerId);
    });
    launcher.addEventListener("pointerup", event => {
      if (!tabGesture || tabGesture.id !== event.pointerId) return;
      tabDragged = Math.hypot(event.clientX - tabGesture.x, event.clientY - tabGesture.y) >= 24;
      tabGesture = null;
      if (tabDragged) setOpen(true);
    });
    launcher.addEventListener("pointercancel", () => { tabGesture = null; tabDragged = false; });
    launcher.addEventListener("click", event => {
      if (tabDragged && event.detail !== 0) { tabDragged = false; return; }
      tabDragged = false;
      setOpen(panel.hidden);
    });
    root.querySelector(".study-notes__head").addEventListener("pointerdown", startDrag);
    window.addEventListener("pointermove", moveDrag);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    root.querySelector(".study-notes__close").addEventListener("click", () => setOpen(false));
    root.querySelector(".study-notes__action--copy").addEventListener("click", async event => {
      const button = event.currentTarget;
      const text = bidiSafeText(editor.innerHTML);
      if (!text) { status.textContent = "اكتب ملاحظاتك الأول"; return; }
      try {
        if (navigator.clipboard?.write && window.ClipboardItem) {
          const html = `<div dir="rtl" style="unicode-bidi:plaintext">${sanitize(editor.innerHTML)}</div>`;
          await navigator.clipboard.write([new ClipboardItem({
            "text/plain": new Blob([text], { type: "text/plain" }),
            "text/html": new Blob([html], { type: "text/html" }),
          })]);
        } else {
          await navigator.clipboard.writeText(text);
        }
        button.classList.add("is-done");
        button.innerHTML = '<span class="i" aria-hidden="true">check</span>اتنسخت';
        setTimeout(() => { button.classList.remove("is-done"); button.innerHTML = '<span class="i" aria-hidden="true">content_copy</span>نسخ الكل'; }, 1600);
      } catch (_) {
        const temporary = document.createElement("textarea");
        temporary.value = text;
        temporary.style.position = "fixed";
        temporary.style.opacity = "0";
        document.body.append(temporary);
        temporary.select();
        document.execCommand("copy");
        temporary.remove();
        status.textContent = "اتنسخت الملاحظات";
      }
    });
    root.querySelector(".study-notes__action--download").addEventListener("click", () => {
      const text = bidiSafeText(editor.innerHTML);
      if (!text) { status.textContent = "اكتب ملاحظاتك الأول"; return; }
      const blob = new Blob([`ملاحظاتي على: ${title || "ملف CourseHub"}\n\n${text}`], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${String(title || "coursehub-notes").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 70)}-notes.txt`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    root.querySelector(".study-notes__action--html").addEventListener("click", () => {
      if (!plainText(editor.innerHTML)) { status.textContent = "اكتب ملاحظاتك الأول"; return; }
      const safeTitle = String(title || "ملف CourseHub").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
      const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>ملاحظاتي على ${safeTitle}</title><style>body{max-width:760px;margin:40px auto;padding:0 20px;font:18px/1.9 system-ui,sans-serif;color:#1b2737}h1{font-size:1.35rem;color:#0759c7;border-bottom:1px solid #d5e4f5;padding-bottom:12px}ul,ol{padding-inline-start:2rem}blockquote{margin:1rem 0;padding:.5rem 1rem;border-inline-start:4px solid #0759c7;background:#eef5ff}p,h3,li{unicode-bidi:plaintext}img{display:block;width:min(100%,26rem);max-width:min(100%,26rem);height:auto;max-height:32rem;margin:.75rem auto;border-radius:.7rem;object-fit:contain;object-position:center}</style><h1>ملاحظاتي على: ${safeTitle}</h1>${sanitize(editor.innerHTML)}</html>`;
      const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${String(title || "coursehub-notes").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 70)}-notes.html`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    root.querySelector(".study-notes__action--clear").addEventListener("click", async () => {
      if (!plainText(editor.innerHTML)) return;
      const confirmed = await window.CourseHub.dialogs.confirm("تمسح كل ملاحظات الملف ده؟", { title: "مسح الملاحظات", danger: true, confirmText: "مسح الكل" });
      if (!confirmed) return;
      editor.replaceChildren();
      revision += 1;
      count.textContent = `0 / ${utils.formatNumber(limit)}`;
      await save();
      editor.focus();
    });
    const onKey = event => { if (event.key === "Escape" && !panel.hidden) setOpen(false); };
    document.addEventListener("keydown", onKey);
    let normalViewportHeight = Math.max(window.innerHeight, window.visualViewport?.height || 0);
    function updateKeyboardViewport() {
      const viewport = window.visualViewport;
      if (viewport && document.activeElement !== editor) normalViewportHeight = Math.max(window.innerHeight, viewport.height);
      const keyboardOpen = Boolean(viewport && normalViewportHeight - viewport.height > 110 && document.activeElement === editor);
      root.classList.toggle("is-keyboard-open", keyboardOpen);
      if (keyboardOpen) {
        Object.assign(root.style, {
          top: `${viewport.offsetTop}px`, left: `${viewport.offsetLeft}px`, right: "auto", bottom: "auto",
          width: `${viewport.width}px`, height: `${viewport.height}px`,
        });
        Object.assign(panel.style, { position: "", left: "", top: "", right: "", bottom: "" });
      } else {
        root.style.width = "";
        root.style.height = "";
        root.style.left = "";
        root.style.right = "";
        root.style.bottom = "";
        root.style.top = "";
        if (dockPosition && !panel.hidden) placePanel(dockPosition.left, dockPosition.top);
      }
    }
    editor.addEventListener("focus", () => { setTimeout(updateKeyboardViewport, 80); });
    editor.addEventListener("blur", () => { setTimeout(updateKeyboardViewport, 120); });
    window.visualViewport?.addEventListener("resize", updateKeyboardViewport);
    window.visualViewport?.addEventListener("scroll", updateKeyboardViewport);
    activeCleanup = () => {
      if (hasUnsavedChanges()) void save();
      clearTimeout(timer);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("selectionchange", updateToolbarState);
      window.visualViewport?.removeEventListener("resize", updateKeyboardViewport);
      window.visualViewport?.removeEventListener("scroll", updateKeyboardViewport);
      window.removeEventListener("pointermove", moveDrag);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      root.remove();
      activeCleanup = null;
    };
    return activeCleanup;
  }

  function convertListShortcut(editor) {
    const caret = blockBeforeCaret(editor);
    if (!caret) return false;
    const marker = caret.beforeText.trim();
    const number = marker.match(/^(\d+)[.)]$/)?.[1];
    const listTag = marker === "-" || marker === "*" ? "UL" : number ? "OL" : "";
    if (!listTag || caret.range.startOffset < marker.length) return false;
    const remove = document.createRange();
    remove.setStart(caret.range.startContainer, caret.range.startOffset - marker.length);
    remove.setEnd(caret.range.startContainer, caret.range.startOffset);
    remove.deleteContents();

    if (caret.block.tagName === "LI" && ["UL", "OL"].includes(caret.block.parentElement?.tagName)) {
      replaceListItem(caret.block, listTag, number);
    } else {
      const item = document.createElement("li");
      while (caret.block.firstChild) item.append(caret.block.firstChild);
      const replacement = document.createElement(listTag.toLowerCase());
      if (number) replacement.start = Number(number);
      replacement.append(item);
      caret.block.replaceWith(replacement);
      placeCaretAtEnd(item);
    }
    return true;
  }

  function placeCaretAtEnd(node) {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function placeCaretAtStart(node) {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function splitListItemAtCaret(editor) {
    const selection = window.getSelection();
    if (!selection?.rangeCount || !selection.isCollapsed) return false;
    const range = selection.getRangeAt(0);
    const anchor = range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
    const item = anchor?.closest("li");
    const list = item?.parentElement;
    if (!item || !editor.contains(item) || !["UL", "OL"].includes(list?.tagName)) return false;

    const trailingRange = document.createRange();
    trailingRange.selectNodeContents(item);
    try { trailingRange.setStart(range.startContainer, range.startOffset); }
    catch (_) { return false; }
    const nextItem = document.createElement("li");
    nextItem.append(trailingRange.extractContents());
    if (!nextItem.childNodes.length) nextItem.append(document.createElement("br"));
    item.after(nextItem);
    placeCaretAtStart(nextItem);
    return true;
  }

  function replaceListItem(item, tagName, number) {
    const source = item.parentElement;
    if (!source || !["UL", "OL"].includes(source.tagName)) return false;
    const children = [...source.children];
    const itemIndex = children.indexOf(item);
    const following = itemIndex >= 0 ? children.slice(itemIndex + 1) : [];
    const sourceStart = source?.tagName === "OL" ? Number(source.getAttribute("start") || 1) : 1;
    following.forEach(child => child.remove());
    item.remove();

    const tail = following.length ? source.cloneNode(false) : null;
    following.forEach(child => tail.append(child));
    if (tail?.tagName === "OL") tail.start = sourceStart + itemIndex + 1;

    let replacements;
    if (!tagName) {
      const paragraph = document.createElement("p");
      const nestedLists = [...item.children].filter(child => ["UL", "OL"].includes(child.tagName));
      [...item.childNodes].forEach(child => {
        if (!nestedLists.includes(child)) paragraph.append(child);
      });
      if (!paragraph.childNodes.length) paragraph.append(document.createElement("br"));
      replacements = [paragraph, ...nestedLists];
    } else {
      const replacement = document.createElement(tagName.toLowerCase());
      if (number) replacement.start = Number(number);
      replacement.append(item);
      replacements = [replacement];
    }

    const nodes = [...replacements, ...(tail ? [tail] : [])];
    if (source.children.length) source.after(...nodes);
    else source.replaceWith(...nodes);
    placeCaretAtEnd(replacements[0].querySelector?.("li") || replacements[0]);
    return true;
  }

  function ensureEditableBlock(editor) {
    const current = currentBlock(editor);
    if (current) return current;
    const selection = window.getSelection();
    if (!selection?.rangeCount) return null;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.startContainer)) return null;

    let directChild = range.startContainer;
    while (directChild && directChild.parentNode !== editor && directChild !== editor) directChild = directChild.parentNode;
    const paragraph = document.createElement("p");
    if (directChild && directChild !== editor && directChild.parentNode === editor) {
      editor.insertBefore(paragraph, directChild);
      paragraph.append(directChild);
    } else {
      const reference = range.startContainer === editor ? editor.childNodes[range.startOffset] || null : null;
      editor.insertBefore(paragraph, reference);
      paragraph.append(document.createElement("br"));
      const caret = document.createRange();
      caret.selectNodeContents(paragraph);
      caret.collapse(false);
      selection.removeAllRanges();
      selection.addRange(caret);
    }
    return paragraph;
  }

  function toggleListAtCaret(editor, tagName) {
    const selection = window.getSelection();
    if (!selection?.rangeCount) return false;
    const anchor = selection.anchorNode?.nodeType === Node.ELEMENT_NODE
      ? selection.anchorNode
      : selection.anchorNode?.parentElement;
    const item = anchor?.closest("li");
    if (item && editor.contains(item) && ["UL", "OL"].includes(item.parentElement?.tagName)) {
      const currentTag = item.parentElement.tagName;
      return replaceListItem(item, currentTag === tagName ? "" : tagName);
    }

    const caret = blockBeforeCaret(editor);
    const block = caret?.block || ensureEditableBlock(editor);
    if (!block || !["P", "DIV", "H3", "BLOCKQUOTE"].includes(block.tagName)) return false;
    const itemFromBlock = document.createElement("li");
    while (block.firstChild) itemFromBlock.append(block.firstChild);
    if (!itemFromBlock.childNodes.length) itemFromBlock.append(document.createElement("br"));
    const replacement = document.createElement(tagName.toLowerCase());
    replacement.append(itemFromBlock);
    block.replaceWith(replacement);
    placeCaretAtEnd(itemFromBlock);
    return true;
  }

  function toggleHeadingAtCaret(editor) {
    const selection = window.getSelection();
    if (!selection?.rangeCount) return false;
    const anchor = selection.anchorNode?.nodeType === Node.ELEMENT_NODE
      ? selection.anchorNode
      : selection.anchorNode?.parentElement;
    let block = anchor;
    while (block && block !== editor && !["H3", "P", "DIV", "LI", "BLOCKQUOTE"].includes(block.tagName)) {
      block = block.parentElement;
    }
    if (!block || block === editor || !editor.contains(block)) return false;

    const heading = block.tagName === "H3";
    const insideListItem = block.closest("li");
    const target = document.createElement(heading ? "p" : "h3");
    if (heading || block.tagName !== "LI") {
      while (block.firstChild) target.append(block.firstChild);
      block.replaceWith(target);
    } else {
      const nestedLists = [...block.children].filter(child => ["UL", "OL"].includes(child.tagName));
      [...block.childNodes].forEach(child => {
        if (!nestedLists.includes(child)) target.append(child);
      });
      if (!target.childNodes.length) target.append(document.createElement("br"));
      block.insertBefore(target, nestedLists[0] || null);
    }

    if (insideListItem && heading && target.parentElement?.tagName !== "LI") {
      insideListItem.insertBefore(target, insideListItem.firstChild);
    }
    placeCaretAtEnd(target);
    return true;
  }

  function currentBlock(editor) {
    const selection = window.getSelection();
    const anchor = selection?.anchorNode?.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection?.anchorNode?.parentElement;
    let block = anchor;
    while (block && block !== editor && !["P", "DIV", "LI", "H3", "BLOCKQUOTE", "PRE"].includes(block.tagName)) block = block.parentElement;
    return block && block !== editor && editor.contains(block) ? block : null;
  }

  function adjustIndent(editor, delta) {
    const selection = window.getSelection();
    if (!currentBlock(editor)) document.execCommand("formatBlock", false, "P");
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    let blocks = [];
    if (range && !range.collapsed) {
      blocks = [...editor.querySelectorAll("p, div, li, h3, blockquote, pre")]
        .filter(block => !block.querySelector("p, div, li, h3, blockquote, pre") && range.intersectsNode(block));
    }
    if (!blocks.length) {
      const block = currentBlock(editor);
      if (block && block !== editor) blocks = [block];
    }
    blocks.forEach(block => {
      const current = Number(block.dataset.indent || 0);
      const next = Math.max(0, Math.min(6, current + delta));
      if (next) block.dataset.indent = String(next);
      else block.removeAttribute("data-indent");
    });
  }

  function toggleQuoteAtCaret(editor) {
    const block = currentBlock(editor);
    if (!block) { document.execCommand("formatBlock", false, "BLOCKQUOTE"); return true; }
    const replacement = document.createElement(block.tagName === "BLOCKQUOTE" ? "p" : "blockquote");
    while (block.firstChild) replacement.append(block.firstChild);
    block.replaceWith(replacement);
    placeCaretAtEnd(replacement);
    return true;
  }

  function exitEmptyBlock(editor, tagName) {
    const block = currentBlock(editor);
    if (!block || block.tagName !== tagName || block.textContent.trim() || block.querySelector("img,hr,ul,ol")) return false;
    const paragraph = document.createElement("p");
    paragraph.append(document.createElement("br"));
    block.after(paragraph);
    block.remove();
    placeCaretAtEnd(paragraph);
    return true;
  }

  function toggleCodeAtCaret(editor) {
    const block = currentBlock(editor);
    if (block?.tagName === "PRE") {
      const paragraph = document.createElement("p");
      paragraph.textContent = block.textContent;
      block.replaceWith(paragraph);
      placeCaretAtEnd(paragraph);
      return;
    }
    const selection = window.getSelection();
    const text = selection?.toString();
    if (text) {
      const code = document.createElement("code");
      code.textContent = text;
      selection.getRangeAt(0).deleteContents();
      selection.getRangeAt(0).insertNode(code);
      placeCaretAtEnd(code);
      return;
    }
    document.execCommand("formatBlock", false, "PRE");
  }

  function toggleHighlightAtSelection(editor) {
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed || !editor.contains(selection.anchorNode)) return;
    const range = selection.getRangeAt(0);
    const parent = selection.anchorNode.nodeType === Node.ELEMENT_NODE ? selection.anchorNode : selection.anchorNode.parentElement;
    const mark = parent?.closest("mark");
    if (mark && editor.contains(mark)) {
      const formattingParents = [];
      let ancestor = mark.parentElement;
      while (ancestor && ancestor !== editor && ["SPAN", "FONT"].includes(ancestor.tagName) && ancestor.childNodes.length === 1) {
        formattingParents.push(ancestor);
        ancestor = ancestor.parentElement;
      }
      const caretAnchor = document.createTextNode("");
      mark.after(caretAnchor);
      mark.replaceWith(...mark.childNodes);
      const caret = document.createRange();
      caret.setStart(caretAnchor, 0);
      caret.collapse(true);
      editor.blur();
      editor.focus({ preventScroll: true });
      selection.removeAllRanges();
      selection.addRange(caret);
      formattingParents.forEach(wrapper => { if (wrapper.isConnected) wrapper.replaceWith(...wrapper.childNodes); });
      return;
    }
    const wrapper = document.createElement("mark");
    try { range.surroundContents(wrapper); }
    catch (_) { wrapper.append(range.extractContents()); range.insertNode(wrapper); }
    const caret = document.createRange();
    caret.setStartAfter(wrapper);
    caret.collapse(true);
    editor.blur();
    editor.focus({ preventScroll: true });
    selection.removeAllRanges();
    selection.addRange(caret);
  }

  function exitEmptyListItem(editor) {
    const selection = window.getSelection();
    if (!selection?.rangeCount) return false;
    const anchor = selection.anchorNode?.nodeType === Node.ELEMENT_NODE
      ? selection.anchorNode
      : selection.anchorNode?.parentElement;
    const item = anchor?.closest("li");
    if (!item || !editor.contains(item)) return false;
    const content = item.cloneNode(true);
    content.querySelectorAll("ul, ol").forEach(list => list.remove());
    if (content.textContent.trim()) return false;
    const list = item.parentElement;
    if (!list || !["UL", "OL"].includes(list.tagName)) return false;

    const paragraph = document.createElement("p");
    paragraph.append(document.createElement("br"));
    const nextItems = [];
    let sibling = item.nextElementSibling;
    while (sibling) { nextItems.push(sibling); sibling = sibling.nextElementSibling; }
    const previousCount = [...list.children].indexOf(item);
    const listStart = list.tagName === "OL" ? Number(list.getAttribute("start") || 1) : 1;
    item.remove();

    if (!list.children.length) {
      list.replaceWith(paragraph);
    } else if (nextItems.length) {
      const tail = list.cloneNode(false);
      nextItems.forEach(next => tail.append(next));
      if (tail.tagName === "OL") tail.start = listStart + previousCount + 1;
      if (list.children.length) list.after(paragraph, tail);
      else list.replaceWith(paragraph, tail);
    } else {
      list.after(paragraph);
    }

    const range = document.createRange();
    range.selectNodeContents(paragraph);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    return true;
  }

  function unmount() { activeCleanup?.(); }
  return { mount, unmount, toPlainText: plainText };
})();
