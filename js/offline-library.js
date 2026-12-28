(() => {
  const store = window.CourseHubOfflineStore;
  const list = document.getElementById("offline-list");
  const view = document.getElementById("offline-view");
  const status = document.getElementById("offline-status");
  const notesList = document.getElementById("offline-notes-list");
  const notesCount = document.getElementById("offline-notes-count");
  const themeToggle = document.getElementById("offline-theme-toggle");
  const libraryTools = document.getElementById("offline-library-tools");
  const searchInput = document.getElementById("offline-search-input");
  const searchClear = document.getElementById("offline-search-clear");
  const searchCount = document.getElementById("offline-search-count");
  let objectUrl = null;
  let activeId = null;
  let savedFiles = [];
  let generalNotesReady = Promise.resolve();

  const ICONS = {
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    open: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
    download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    folder: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  };

  function syncThemeButton() {
    if (!themeToggle) return;
    const isDark = document.documentElement.dataset.theme === "dark";
    themeToggle.innerHTML = isDark ? ICONS.sun : ICONS.moon;
    themeToggle.setAttribute("aria-pressed", String(isDark));
    themeToggle.setAttribute("aria-label", isDark ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن");
    themeToggle.title = isDark ? "الوضع الفاتح" : "الوضع الداكن";
  }

  if (themeToggle) {
    syncThemeButton();
    themeToggle.onclick = () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      document.documentElement.style.colorScheme = next;
      try { localStorage.setItem("coursehub_theme", next); } catch (_) {}
      syncThemeButton();
    };
  }

  window.addEventListener("storage", event => {
    if (event.key === "coursehub_offline_owner" || event.key === null) location.reload();
  });

  function formatExtension(fileName) {
    const ext = String(fileName || "").split(".").pop()?.trim().toUpperCase();
    return ext && ext.length <= 5 ? ext : "FILE";
  }

  function formatSize(bytes) {
    const num = Number(bytes);
    if (!Number.isFinite(num) || num <= 0) return "";
    if (num < 1024 * 1024) return `${Math.max(1, Math.round(num / 1024))} KB`;
    return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  }

  function renderEmpty({ icon, title, text, ctaHref, ctaText }) {
    const box = document.createElement("div");
    box.className = "offline-empty";
    box.innerHTML = `<span class="offline-empty__icon">${icon}</span><h2></h2><p></p>`;
    box.querySelector("h2").textContent = title;
    box.querySelector("p").textContent = text;
    if (ctaHref && ctaText) {
      const cta = document.createElement("a");
      cta.className = "offline-btn offline-btn--primary";
      cta.href = ctaHref;
      cta.textContent = ctaText;
      box.append(cta);
    }
    list.replaceChildren(box);
  }

  async function renderNotes() {
    if (!notesList) return;
    const notes = await store.listNotes();
    notes.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    if (notesCount) notesCount.textContent = `${notes.length} ${notes.length === 1 ? "ملاحظة" : "ملاحظات"}`;
    if (!notes.length) {
      notesList.innerHTML = '<p class="offline-notes__empty">أي ملاحظة تكتبها وإنت بتقرأ ملف هتظهر هنا، وتقدر ترجع لها أوفلاين.</p>';
      return;
    }
    notesList.replaceChildren();
    notes.forEach(note => {
      const card = document.createElement("article");
      card.className = "offline-note-card";
      const heading = document.createElement("h3");
      heading.className = "offline-note-card__title";
      heading.textContent = note.title || `ملاحظات على الملف ${note.resourceId}`;
      const excerpt = document.createElement("p");
      excerpt.className = "offline-note-card__excerpt";
      excerpt.textContent = window.CourseHub.notes.toPlainText(note.text).slice(0, 180) || "ملاحظة فاضية";
      const meta = document.createElement("span");
      meta.className = "offline-note-card__meta";
      const updated = note.updatedAt ? window.CourseHub.utils.formatDateTime(note.updatedAt) : "";
      meta.textContent = `${window.CourseHub.utils.formatNumber(excerpt.textContent.length)} حرف${updated ? ` · آخر تعديل ${updated}` : ""}`;
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "offline-btn offline-btn--secondary offline-note-card__open";
      edit.textContent = "فتح وتعديل";
      edit.onclick = () => window.CourseHub.notes.mount(note.resourceId, note.title, { open: true });
      card.append(heading, excerpt, meta, edit);
      notesList.append(card);
    });
  }
  window.addEventListener("coursehub:note-saved", () => { renderNotes().catch(showError); });

  function showGeneralNotes() {
    generalNotesReady = window.CourseHub.notes?.mount("offline:general", "ملاحظاتي العامة") || Promise.resolve();
    return generalNotesReady;
  }
  showGeneralNotes();

  if (!store.hasOwner()) {
    status.textContent = "لم يتم تسجيل الدخول بعد";
    renderNotes().catch(showError);
    renderEmpty({
      icon: ICONS.lock,
      title: "لا يوجد حساب محفوظ على هذا الجهاز",
      text: "سجّل الدخول بالإنترنت أول مرة، وبعدها احفظ ملفاتك عشان تفتحها هنا في أي وقت بدون نت.",
      ctaHref: "index.html#auth",
      ctaText: "تسجيل الدخول",
    });
    return;
  }

  function closeView(restoreGeneralNotes = true) {
    window.CourseHub.notes?.unmount();
    window.CourseHub.pdfPreview.dispose();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    activeId = null;
    view.replaceChildren();
    view.hidden = true;
    document.querySelectorAll(".offline-card.is-selected").forEach(el => el.classList.remove("is-selected"));
    if (restoreGeneralNotes) showGeneralNotes();
  }

  function button(label, className, iconSvg, handler) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = className;
    el.innerHTML = `${iconSvg}<span></span>`;
    el.querySelector("span").textContent = label;
    el.onclick = handler;
    return el;
  }

  async function open(id) {
    await generalNotesReady;
    const file = await store.get(id);
    if (!file) return;
    closeView(false);
    activeId = String(file.id);
    view.hidden = false;

    const header = document.createElement("div");
    header.className = "offline-view__header";

    const info = document.createElement("div");
    const title = document.createElement("h2");
    title.className = "offline-view__title";
    title.textContent = file.title;
    const meta = document.createElement("p");
    meta.className = "offline-view__meta";
    meta.textContent = [file.subject, formatExtension(file.fileName), formatSize(file.blob?.size)].filter(Boolean).join(" · ");
    info.append(title, meta);

    const actions = document.createElement("div");
    actions.className = "offline-actions";
    const download = document.createElement("a");
    download.className = "offline-btn offline-btn--primary";
    objectUrl = URL.createObjectURL(file.blob);
    download.href = objectUrl;
    download.download = file.fileName;
    download.innerHTML = `${ICONS.download}<span>تحميل نسخة</span>`;
    actions.append(download, button("إغلاق المعاينة", "offline-btn offline-btn--secondary", ICONS.close, closeView));
    header.append(info, actions);
    await window.CourseHub.notes?.mount(file.id, file.title);

    const studyTip = document.createElement("p");
    studyTip.className = "study-orientation-tip";
    studyTip.setAttribute("role", "note");
    studyTip.innerHTML = '<span aria-hidden="true">📱</span><span>لفّ موبايلك بالعرض، وخلي الملخص ياخد راحته… يلا ننجز صفحة كمان 📚</span>';

    const preview = document.createElement("div");
    preview.className = "offline-view__body";
    view.append(header, studyTip, preview);

    document.querySelectorAll(".offline-card").forEach(card => {
      card.classList.toggle("is-selected", card.dataset.offlineCardId === activeId);
    });

    if (/\.pdf$/i.test(file.fileName)) {
      await window.CourseHub.pdfPreview.mount(preview, file.blob);
    } else if (/\.(jpg|jpeg|png|webp)$/i.test(file.fileName)) {
      const image = document.createElement("img");
      image.src = objectUrl;
      image.alt = file.title;
      preview.append(image);
    } else if (/\.html?$/i.test(file.fileName) || /text\/html/i.test(file.contentType || "")) {
      const frame = document.createElement("iframe");
      frame.className = "offline-view__html-frame";
      frame.title = file.title;
      frame.setAttribute("sandbox", "allow-scripts allow-forms allow-modals allow-popups allow-downloads");
      frame.setAttribute("referrerpolicy", "no-referrer");
      frame.srcdoc = await file.blob.text();
      preview.append(frame);
    } else {
      const note = document.createElement("p");
      note.className = "offline-card__subject";
      note.textContent = "المعاينة غير متاحة لهذا النوع، تقدر تحمّل النسخة المحفوظة من الزر بالأعلى.";
      preview.append(note);
    }
    view.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function normalizeSearch(value) {
    return String(value || "").normalize("NFKC").toLocaleLowerCase("ar")
      .replace(/[\u064b-\u065f\u0670\u0640]/g, "").replace(/\s+/g, " ").trim();
  }

  function renderSearchEmpty() {
    const box = document.createElement("div");
    box.className = "offline-empty offline-empty--search";
    box.innerHTML = `<span class="offline-empty__icon">${ICONS.search}</span><h2></h2><p></p>`;
    box.querySelector("h2").textContent = "ملقيناش الملف ده";
    box.querySelector("p").textContent = "جرّب كلمة تانية من اسم الملف أو عنوانه.";
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "offline-btn offline-btn--secondary";
    clear.textContent = "مسح البحث";
    clear.onclick = () => { searchInput.value = ""; renderVisibleFiles(); searchInput.focus(); };
    box.append(clear);
    list.replaceChildren(box);
  }

  function renderVisibleFiles() {
    list.replaceChildren();
    const query = normalizeSearch(searchInput?.value);
    const files = query
      ? savedFiles.filter(file => normalizeSearch(`${file.title || ""} ${file.fileName || ""}`).includes(query))
      : savedFiles;
    if (searchClear) searchClear.hidden = !query;
    if (searchCount) searchCount.textContent = query
      ? `${files.length} من ${savedFiles.length} ملف`
      : `${savedFiles.length} ${savedFiles.length === 1 ? "ملف محفوظ" : "ملفات محفوظة"}`;

    if (query && files.length === 0) {
      renderSearchEmpty();
      return;
    }

    files.forEach((file, index) => {
      const card = document.createElement("article");
      card.className = "offline-card";
      card.style.animationDelay = `${Math.min(index, 8) * 45}ms`;
      card.dataset.offlineCardId = String(file.id);
      if (activeId === String(file.id)) card.classList.add("is-selected");

      const top = document.createElement("div");
      top.className = "offline-card__top";

      const heading = document.createElement("div");
      const title = document.createElement("h2");
      title.className = "offline-card__title";
      title.textContent = file.title;
      const subject = document.createElement("p");
      subject.className = "offline-card__subject";
      subject.textContent = file.subject || "ملف محفوظ";
      heading.append(title, subject);

      const badge = document.createElement("span");
      badge.className = "offline-card__format";
      badge.textContent = formatExtension(file.fileName);
      top.append(heading, badge);

      const meta = document.createElement("div");
      meta.className = "offline-card__meta";
      const sizeText = formatSize(file.blob?.size);
      const dateText = file.savedAt ? window.CourseHub.utils.formatDate(file.savedAt) : "";
      meta.textContent = [sizeText, dateText].filter(Boolean).join(" · ") || "محفوظ على الجهاز";

      const actions = document.createElement("div");
      actions.className = "offline-card__actions";
      actions.append(
        button("فتح", "offline-btn offline-btn--primary", ICONS.open, () => open(file.id).catch(showError)),
        button("حذف", "offline-btn offline-btn--danger", ICONS.trash, async () => {
          if (!await window.CourseHub.dialogs.confirm("تمسح النسخة المحفوظة على الجهاز؟", {
            title: "حذف النسخة الأوفلاين", danger: true, confirmText: "حذف النسخة",
          })) return;
          try { closeView(); await store.remove(file.id); await render(); } catch (error) { showError(error); }
        })
      );

      card.append(top, meta, actions);
      list.append(card);
    });
  }

  if (searchInput) searchInput.addEventListener("input", renderVisibleFiles);
  if (searchClear) searchClear.addEventListener("click", () => {
    searchInput.value = "";
    renderVisibleFiles();
    searchInput.focus();
  });

  async function render() {
    savedFiles = await store.list();
    savedFiles.sort((a, b) => String(b.savedAt || "").localeCompare(String(a.savedAt || "")));
    await renderNotes();
    status.textContent = savedFiles.length ? `${savedFiles.length} ملف محفوظ أوفلاين` : "لا توجد ملفات محفوظة";
    if (libraryTools) libraryTools.hidden = savedFiles.length === 0;

    if (!savedFiles.length) {
      renderEmpty({
        icon: ICONS.folder,
        title: "لسه مفيش ملفات محفوظة أوفلاين",
        text: "افتح مكتبة الملفات لما النت يكون شغال واضغط «حفظ أوفلاين» على أي ملف عشان يظهر هنا.",
        ctaHref: "index.html#resources",
        ctaText: "تصفح مكتبة الملفات",
      });
      return;
    }
    renderVisibleFiles();
  }

  function showError() { status.textContent = "تعذر الوصول للملفات المحفوظة في المتصفح."; }
  render().then(() => {
    if (location.hash.length > 1) return open(decodeURIComponent(location.hash.slice(1)));
  }).catch(showError);
})();
