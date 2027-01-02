/**
 * Feature: Upload
 * PDF/HTML upload form (Student + Admin) with built-in Sliding-Window
 * smart search on the Subject Name field.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.upload = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const ui = window.CourseHub.ui;
  const config = window.CourseHub.config;
  const { icon, escapeHtml: e } = utils;

  /** Last suggestion list per field, so picks are done by index (no quoting issues). */
  const lastResults = { subject: [] };
  let uploadItemSequence = 0;
  let draftDatabasePromise = null;
  let draftSaveTimer = 0;
  let isRestoringDraft = false;

  function openDraftDatabase() {
    if (draftDatabasePromise) return draftDatabasePromise;
    draftDatabasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open("coursehub-upload-drafts", 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("drafts")) db.createObjectStore("drafts", { keyPath: "key" });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error || new Error("تعذر فتح المسودات المحلية."));
      request.onblocked = () => reject(new Error("تخزين المسودات مشغول في نافذة تانية."));
    });
    return draftDatabasePromise;
  }

  function draftKey() {
    return String(store.getCurrentUser()?.id || "");
  }

  async function readDraft(key) {
    const db = await openDraftDatabase();
    return new Promise((resolve, reject) => {
      const request = db.transaction("drafts", "readonly").objectStore("drafts").get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error("تعذر استرجاع المسودة."));
    });
  }

  async function writeDraft(key, items) {
    const db = await openDraftDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("drafts", "readwrite");
      tx.objectStore("drafts").put({ key, items, savedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("تعذر حفظ المسودة."));
      tx.onabort = () => reject(tx.error || new Error("تعذر حفظ المسودة."));
    });
  }

  async function deleteDraft(key) {
    if (!key || !draftDatabasePromise) return;
    const db = await draftDatabasePromise;
    return new Promise((resolve, reject) => {
      const tx = db.transaction("drafts", "readwrite");
      tx.objectStore("drafts").delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("تعذر مسح المسودة."));
    });
  }

  function draftItemsFromForm(form) {
    return [...form.querySelectorAll("[data-upload-item]")]
      .filter(item => item.dataset.uploadComplete !== "true")
      .map(item => ({
        source: item.querySelector("[data-upload-source]").value,
        visibility: item.querySelector("[data-upload-visibility]").value,
        title: item.querySelector('input[name^="title_"]').value,
        subjectText: item.querySelector('.smart-field input[name^="subjectSearch_"]').value,
        subjectId: item.querySelector("[data-subject-id]").value,
        academicYear: item.querySelector('select[name^="academicYear_"]').value,
        category: item.querySelector("[data-upload-category]").value,
        description: item.querySelector('textarea[name^="description_"]').value,
        driveUrl: item.querySelector('input[type="url"]').value,
        file: item.querySelector('input[type="file"]').files?.[0] || null,
        fileName: item.querySelector('input[type="file"]').files?.[0]?.name || "",
        fileType: item.querySelector('input[type="file"]').files?.[0]?.type || "",
        fileLastModified: item.querySelector('input[type="file"]').files?.[0]?.lastModified || 0,
      }));
  }

  function scheduleDraftSave(form) {
    if (isRestoringDraft || !form?.isConnected) return;
    window.clearTimeout(draftSaveTimer);
    draftSaveTimer = window.setTimeout(async () => {
      const key = draftKey();
      if (!key || !form.isConnected) return;
      const status = form.querySelector("[data-upload-draft-status]");
      try {
        const items = draftItemsFromForm(form);
        if (items.length > 1 || items.some(item => item.title || item.subjectText || item.file || item.driveUrl || item.description)) {
          await writeDraft(key, items);
          if (status) status.textContent = "المسودة محفوظة على الجهاز تلقائيًا.";
        } else {
          await deleteDraft(key);
          if (status) status.textContent = "تُحفظ التغييرات تلقائيًا على الجهاز.";
        }
      } catch (_) {
        if (status) status.textContent = "تعذر حفظ المسودة محليًا.";
      }
    }, 300);
  }

  async function restoreDraft(form) {
    const key = draftKey();
    if (!key || !form?.isConnected) return;
    isRestoringDraft = true;
    try {
      const draft = await readDraft(key);
      if (!form.isConnected || !Array.isArray(draft?.items) || !draft.items.length) return;
      const host = form.querySelector("[data-upload-items]");
      while (host.querySelectorAll("[data-upload-item]").length < draft.items.length) addUploadItem({ focus: false });
      const cards = [...host.querySelectorAll("[data-upload-item]")];
      draft.items.forEach((saved, index) => {
        const item = cards[index];
        if (!item) return;
        const set = (selector, value) => { const input = item.querySelector(selector); if (input && value != null) input.value = value; };
        set("[data-upload-source]", saved.source || "file");
        set("[data-upload-visibility]", saved.visibility || "public");
        set('input[name^="title_"]', saved.title || "");
        set('.smart-field input[name^="subjectSearch_"]', saved.subjectText || "");
        set("[data-subject-id]", saved.subjectId || "");
        set('select[name^="academicYear_"]', saved.academicYear || "");
        set('textarea[name^="description_"]', saved.description || "");
        set('input[type="url"]', saved.driveUrl || "");
        toggleUploadSource(item.querySelector("[data-upload-source]"));
        toggleUploadVisibility(item.querySelector("[data-upload-visibility]"));
        set("[data-upload-category]", saved.category || "");
        if (saved.file) {
          const input = item.querySelector('input[type="file"]');
          const file = saved.file instanceof File ? saved.file : new File([saved.file], saved.fileName || "upload-file", {
            type: saved.fileType || saved.file.type || "application/octet-stream",
            lastModified: saved.fileLastModified || Date.now(),
          });
          const transfer = new DataTransfer();
          transfer.items.add(file);
          input.files = transfer.files;
          updateUploadFileName(input);
        }
      });
      const status = form.querySelector("[data-upload-draft-status]");
      if (status) status.textContent = "رجّعنا المسودة المحفوظة على الجهاز.";
    } catch (_) {
      const status = form.querySelector("[data-upload-draft-status]");
      if (status) status.textContent = "تعذر استرجاع المسودة المحفوظة.";
    } finally {
      isRestoringDraft = false;
    }
  }

  function bindDraftEvents() {
    if (window.CourseHub._uploadDraftBound) return;
    window.CourseHub._uploadDraftBound = true;
    const schedule = event => {
      const form = event.target.closest?.(".upload-form");
      if (form) scheduleDraftSave(form);
    };
    document.addEventListener("input", schedule);
    document.addEventListener("change", schedule);
  }
  bindDraftEvents();

  // ---------- Smart search engine (Sliding Window) ----------
  // Slides a window (query length -1, 0, +1) across the text and keeps the
  // smallest edit distance. Exact substrings score 0; typos still match.

  /** Normalize Arabic/Latin text so أحمد == احمد, مادة == مادّه, etc. */
  function normalize(value) {
    return String(value ?? "")
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // diacritics + tatweel
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/\s+/g, " ")
      .trim();
  }

  /** Levenshtein distance (two-row DP). */
  function editDistance(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const curr = [i];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      prev = curr;
    }
    return prev[b.length];
  }

  /** Lowest normalized distance between query and any window of text. */
  function windowScore(query, text) {
    const q = query.length;
    if (!q || !text) return 1;
    if (text.includes(query)) return text.startsWith(query) ? -0.1 : 0;

    let best = Infinity;
    for (const size of [q - 1, q, q + 1]) {
      if (size < 1) continue;
      if (text.length <= size) {
        best = Math.min(best, editDistance(query, text));
        continue;
      }
      for (let i = 0; i + size <= text.length; i++) {
        best = Math.min(best, editDistance(query, text.slice(i, i + size)));
        if (best === 0) return 0;
      }
    }
    return best / q;
  }

  /** Returns items sorted by relevance. getTexts(item) -> string[] fields. */
  function smartSearch(query, items, getTexts, { limit = 50, threshold = 0.34 } = {}) {
    const q = normalize(query);
    if (!q) return [];
    // Very short queries: exact substring only (avoid noisy fuzzy matches)
    const maxScore = q.length < 3 ? 0 : threshold;

    return items
      .map((item) => ({
        item,
        score: Math.min(...getTexts(item).map((t) => windowScore(q, normalize(t)))),
      }))
      .filter((r) => r.score <= maxScore)
      .sort((a, b) => a.score - b.score)
      .slice(0, limit)
      .map((r) => r.item);
  }

  // ---------- Data sources ----------

  function getSubjects() {
    const subjects = store.getState().subjects || [];
    const user = store.getCurrentUser();
    return store.isCohortAdmin()
      ? subjects.filter((subject) => subject.specializations?.some((link) => Number(link.level) === Number(user?.suggestedLevel)))
      : subjects;
  }

  // ---------- Render ----------

  function suggestionsHtml(kind, items) {
    lastResults[kind] = items;
    if (!items.length) {
      return `<li class="smart-empty">لا توجد نتائج مطابقة</li>`;
    }
    return items
      .map((item, index) => {
        const label = `${item.code ? item.code + " · " : ""}${item.name}`;
        return `<li class="smart-item" role="option" data-index="${index}">${e(label)}</li>`;
      })
      .join("");
  }

  function smartInput({ kind, name, placeholder, required, value = "" }) {
    return `
      <div class="smart-field" data-kind="${kind}">
        <input class="input" type="text" name="${name}" autocomplete="off"
               value="${e(value)}" ${required ? "required" : ""} placeholder="${placeholder}">
        <button type="button" class="smart-toggle" tabindex="-1" aria-label="عرض القائمة">
          ${icon("expand_more")}
        </button>
        <ul class="smart-list" role="listbox" hidden></ul>
      </div>`;
  }

  function render(preselectedSubjectId = "") {
    if (!store.canUpload()) {
      const user = store.getCurrentUser();
      const guestOrVisitor = store.isGuest() || !user;
      return `
        <div class="card max-w-lg mx-auto text-center py-10">
          <div class="text-p mb-3">${icon("lock")}</div>
          <h1 class="text-xl font-bold">${guestOrVisitor ? "سجّل الدخول لرفع ملف" : "ليس لديك صلاحية رفع الملفات"}</h1>
          <p class="text-xs text-mu mt-2">${guestOrVisitor ? "لازم تسجل الدخول أو تنشئ حساب طالب عشان ترفع ملف. تقدر تفضل تتصفح وتحمل الملفات كضيف." : "حسابك الحالي لا يمتلك صلاحية رفع الملفات."}</p>
          ${guestOrVisitor ? `
            <div class="flex flex-wrap justify-center gap-2 mt-4">
              <a href="#auth" class="btn" onclick="App.setAuthTab('login')">${icon("login")} تسجيل الدخول</a>
              <a href="#auth" class="btn2" onclick="App.setAuthTab('register')">إنشاء حساب</a>
            </div>` : ""}
        </div>`;
    }

    const categoryOptions = ui.optionsHtml(
      [{ value: "", label: "اختر النوع" }, ...config.CATEGORIES.filter((item) => item.value !== "Material")],
      ""
    );
    const preselected = preselectedSubjectId
      ? store.getSubjectById(preselectedSubjectId)
      : null;
    const preselectedLabel = preselected
      ? `${preselected.code ? preselected.code + " · " : ""}${preselected.name}`
      : "";

    const html = `
      <div class="upload-page">
        <header class="upload-page__intro">
          <span class="upload-page__eyebrow">مكتبة CourseHub</span>
          <h1 class="text-2xl font-extrabold">رفع ملفاتك</h1>
          <p id="file-accept-note" class="upload-hint">PDF أو HTML أو صور JPG وPNG وWEBP · حتى 3 ميجابايت لكل ملف.</p>
        </header>
        <form class="upload-form card grid" onsubmit="App.submitUpload(event)">
          <div class="upload-items" data-upload-items>${uploadItemHtml({ categoryOptions, preselectedLabel, preselectedId: preselected?.id || "" })}</div>
          <button class="upload-add-btn" type="button" onclick="App.addUploadItem()">${icon("add_circle")} إضافة ملف آخر</button>
          <button class="btn upload-submit-btn justify-center" type="submit">${icon("upload")} حفظ المحتوى</button>
        </form>
      </div>
    `;
    queueMicrotask(() => { void restoreDraft(document.querySelector(".upload-form")); });
    return html;
  }

  function uploadItemHtml({ categoryOptions = "", preselectedLabel = "", preselectedId = "" } = {}) {
    const index = uploadItemSequence++;
    const yearOptions = ui.optionsHtml(
      [{ value: "", label: "اختر السنة" }, ...Array.from({ length: new Date().getFullYear() - 2019 }, (_, i) => {
        const year = new Date().getFullYear() - i;
        return { value: year, label: String(year) };
      })], ""
    );
    return `<section class="upload-item" data-upload-item data-upload-index="${index}" aria-label="الملف ${index + 1}">
      <header class="upload-item__header"><span class="upload-item__number">${icon("description")} ملف ${index + 1}</span>
        ${index ? `<button class="upload-item__remove" type="button" onclick="App.removeUploadItem(this)" aria-label="حذف الملف ${index + 1}">${icon("close")}</button>` : ""}
      </header>
      <div class="upload-item__top">
        ${ui.field("مصدر الملف", `<select class="input" name="sourceType_${index}" data-upload-source onchange="App.toggleUploadSource(this)"><option value="file">من الجهاز</option><option value="drive">رابط Google Drive</option></select>`)}
        ${ui.field("النشر", `<select class="input" name="visibility_${index}" data-upload-visibility onchange="App.toggleUploadVisibility(this)"><option value="public">نشر للكل</option><option value="local">ليا فقط</option></select>`)}
        <div class="upload-item__source upload-item__picker" data-upload-file>
          ${ui.field("الملف", `<label class="upload-source-panel">
            <span class="upload-source-file-copy">${icon("cloud_upload")}<span class="upload-source-file-copy__text"><span data-upload-file-name>اختار ملف من جهازك</span><small class="upload-source-file-hint">PDF · HTML · JPG · PNG · WEBP (3 ميجابايت كحد أقصى)</small></span></span>
            <span class="upload-file-button">اختيار ملف</span>
            <input name="file_${index}" type="file" accept=".pdf,.html,.htm,.jpg,.jpeg,.png,.webp" required onchange="App.updateUploadFileName(this)">
          </label>`)}
        </div>
        <div class="upload-item__source" data-upload-drive hidden>
          <label class="grid gap-1 text-sm font-semibold">رابط Google Drive<input class="input" name="driveUrl_${index}" type="url" dir="ltr" placeholder="https://drive.google.com/..." disabled></label>
        </div>
      </div>
      <div class="upload-item__title-year">
        <div class="upload-item__title">${ui.field("عنوان الملف", `<input class="input" name="title_${index}" required maxlength="55" placeholder="مثال: ملخص الفصل الأول">`)}</div>
        ${ui.field("السنة", `<select class="input" name="academicYear_${index}" required>${yearOptions}</select>`)}
      </div>
      <div class="upload-item__meta">
        ${ui.field("اسم المادة", `${smartInput({ kind: "subject", name: `subjectSearch_${index}`, placeholder: "اكتب اسم المادة أو كودها…", required: true, value: preselectedLabel })}<input type="hidden" name="subjectId_${index}" data-subject-id value="${e(preselectedId)}">`)}
        ${ui.field("النوع", `<select class="input" name="category_${index}" data-upload-category required>${categoryOptions}</select>`)}
      </div>
      <div class="upload-item__description">
        <label class="upload-item__description-label" for="upload-description-${index}">الوصف <span>اختياري</span></label>
        <textarea class="input" id="upload-description-${index}" name="description_${index}" rows="2" maxlength="1000" placeholder="وصف مختصر للملف"></textarea>
      </div>
    </section>`;
  }

  function addUploadItem({ focus = true } = {}) {
    const host = document.querySelector("[data-upload-items]");
    if (!host) return;
    host.insertAdjacentHTML("beforeend", uploadItemHtml({ categoryOptions: ui.optionsHtml(
      [{ value: "", label: "اختر النوع" }, ...config.CATEGORIES.filter(item => item.value !== "Material")], ""
    ) }));
    if (focus) host.lastElementChild?.querySelector('input[name^="title_"]')?.focus();
    scheduleDraftSave(host.closest(".upload-form"));
  }

  function removeUploadItem(button) {
    const items = document.querySelectorAll("[data-upload-item]");
    if (items.length <= 1) return;
    button.closest("[data-upload-item]")?.remove();
    document.querySelectorAll("[data-upload-item]").forEach((item, index) => {
      item.setAttribute("aria-label", `الملف ${index + 1}`);
      const heading = item.querySelector(".upload-item__number");
      if (heading) heading.innerHTML = `${icon("description")} ملف ${index + 1}`;
    });
    scheduleDraftSave(document.querySelector(".upload-form"));
  }

  function sourceFields() {
    return `
      <label>مصدر المحتوى <select class="input" name="sourceType" data-upload-source onchange="App.toggleUploadSource(this)">
        <option value="file">رفع ملف</option><option value="drive">رابط Google Drive</option>
      </select></label>
      <label data-upload-file>الملف <input class="input" name="file" type="file" accept=".pdf,.html,.htm,.jpg,.jpeg,.png,.webp" required></label>
      <div data-upload-drive hidden>
        <label>رابط Google Drive <input class="input" name="driveUrl" type="url" placeholder="https://drive.google.com/..." disabled></label>
        <p class="upload-hint mt-2">اتأكد إن إعداد المشاركة في Google Drive هو Anyone with the link عشان باقي الطلبة يقدروا يفتحوا الرابط.</p>
      </div>`;
  }

  function toggleUploadSource(select) {
    const item = select.closest("[data-upload-item]") || select.form;
    if (!item) return;
    const drive = select.value === "drive";
    const category = item.querySelector("[data-upload-category]");
    if (category) {
      const materialOption = category.querySelector('option[value="Material"]');
      if (drive && !materialOption) {
        category.add(new Option("ماتيريال", "Material"));
      } else if (!drive && materialOption) {
        if (category.value === "Material") category.value = "";
        materialOption.remove();
      }
    }
    const fileInput = item.querySelector('input[type="file"]');
    const driveInput = item.querySelector('input[type="url"]');
    item.querySelector("[data-upload-file]").hidden = drive;
    item.querySelector("[data-upload-drive]").hidden = !drive;
    fileInput.required = !drive;
    fileInput.disabled = drive;
    driveInput.required = drive;
    driveInput.disabled = !drive;
  }

  function updateUploadFileName(input) {
    const scope = input.closest("[data-upload-item]") || input.form;
    const name = scope?.querySelector("[data-upload-file-name]");
    if (name) name.textContent = input.files?.[0]?.name || "اختار ملف من جهازك";
  }

  function toggleUploadVisibility(select) {
    const item = select.closest("[data-upload-item]");
    const source = item?.querySelector("[data-upload-source]");
    const localOnly = select.value === "local";
    if (!source) return;
    source.querySelector('option[value="drive"]').disabled = localOnly;
    if (localOnly && source.value === "drive") {
      source.value = "file";
      toggleUploadSource(source);
    }
  }

  // ---------- Smart search actions ----------

  function showList(input, kind, query) {
    const list = input.parentElement.querySelector(".smart-list");
    const q = query.trim();

    let results;
    if (kind === "subject") {
      const all = [...getSubjects()].sort((a, b) =>
        String(a.name).localeCompare(String(b.name), "ar")
      );
      results = q
        ? smartSearch(q, all, (s) => [s.name, s.code || ""])
        : all;
    }

    list.innerHTML = suggestionsHtml(kind, results);
    list.hidden = false;
  }

  /** Typing: a previously picked subject is no longer valid. */
  function smartSuggest(input, kind) {
    if (kind === "subject") {
      const id = input.closest("[data-upload-item]")?.querySelector("[data-subject-id]");
      if (id) id.value = "";
    }
    showList(input, kind, input.value);
  }

  /** Focus / click: open the menu without touching the current selection. */
  function openSuggestions(input, kind) {
    const hasPick = kind === "subject" && input.closest("[data-upload-item]")?.querySelector("[data-subject-id]")?.value;
    showList(input, kind, hasPick ? "" : input.value);
  }

  function pickItem(li) {
    const wrapper = li.closest(".smart-field");
    const kind = wrapper.dataset.kind;
    const item = lastResults[kind][Number(li.dataset.index)];
    if (item === undefined) return;
    const input = wrapper.querySelector("input");

    if (kind === "subject") {
      input.value = `${item.code ? item.code + " · " : ""}${item.name}`;
      input.closest("[data-upload-item]").querySelector("[data-subject-id]").value = item.id;
      scheduleDraftSave(input.form);
    }
    wrapper.querySelector(".smart-list").hidden = true;
  }

  // ---------- Delegated events (no dependency on App registration) ----------
  // The menu closes only when you click outside, press Esc or Tab, or pick an
  // item. Scrolling or dragging the list's scrollbar never closes it.

  function bindEvents() {
    if (window.CourseHub._smartUploadBound) return;
    window.CourseHub._smartUploadBound = true;

    const fieldOf = (el) => el?.closest?.(".smart-field");

    const closeAll = (except) => {
      document.querySelectorAll(".smart-field").forEach((wrapper) => {
        if (wrapper !== except) {
          const list = wrapper.querySelector(".smart-list");
          if (list) list.hidden = true;
        }
      });
    };

    document.addEventListener("input", (ev) => {
      const wrapper = fieldOf(ev.target);
      if (wrapper && ev.target.matches("input")) {
        smartSuggest(ev.target, wrapper.dataset.kind);
      }
    });

    document.addEventListener("focusin", (ev) => {
      const wrapper = fieldOf(ev.target);
      if (wrapper && ev.target.matches("input")) {
        closeAll(wrapper);
        openSuggestions(ev.target, wrapper.dataset.kind);
      }
    });

    document.addEventListener("click", (ev) => {
      const wrapper = fieldOf(ev.target);
      if (wrapper && ev.target.matches("input")) {
        openSuggestions(ev.target, wrapper.dataset.kind);
      }
    });

    document.addEventListener("mousedown", (ev) => {
      const wrapper = fieldOf(ev.target);

      // Clicked outside any smart field: close every menu.
      if (!wrapper) {
        closeAll();
        return;
      }
      closeAll(wrapper);

      const item = ev.target.closest(".smart-item");
      if (item) {
        ev.preventDefault();
        pickItem(item);
        return;
      }

      const toggle = ev.target.closest(".smart-toggle");
      if (toggle) {
        ev.preventDefault();
        const input = wrapper.querySelector("input");
        const list = wrapper.querySelector(".smart-list");
        if (!list.hidden) {
          list.hidden = true;
        } else {
          input.focus();
          openSuggestions(input, wrapper.dataset.kind);
        }
        return;
      }

      // Scrollbar, padding or the "no results" row: keep focus in the input.
      if (ev.target.closest(".smart-list")) ev.preventDefault();
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" || ev.key === "Tab") closeAll();
    });
  }

  bindEvents();

  // ---------- Submit ----------

  async function submitUpload(event) {
    event.preventDefault();
    if (!store.canUpload()) return utils.toast("ليس لديك صلاحية رفع الملفات.", "err");
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const items = [...form.querySelectorAll("[data-upload-item]")].filter(item => item.dataset.uploadComplete !== "true");
    if (!items.length) return utils.toast("كل الملفات اتعالجت بالفعل.", "info");

    const currentYear = new Date().getFullYear();
    const prepared = [];
    for (const item of items) {
      const source = item.querySelector("[data-upload-source]").value;
      const visibility = item.querySelector("[data-upload-visibility]").value;
      const title = item.querySelector('input[name^="title_"]').value.trim();
      const subjectId = item.querySelector("[data-subject-id]").value;
      const category = item.querySelector("[data-upload-category]").value;
      const academicYear = Number(item.querySelector('select[name^="academicYear_"]').value);
      const description = item.querySelector('textarea[name^="description_"]').value.trim();
      if (!subjectId) return utils.toast(`اختر المادة للملف ${Number(item.dataset.uploadIndex) + 1}.`, "err");
      if (!Number.isInteger(academicYear) || academicYear < 2020 || academicYear > currentYear) {
        return utils.toast(`السنة للملف ${Number(item.dataset.uploadIndex) + 1} لازم تكون بين 2020 و${currentYear}.`, "err");
      }
      let file = null;
      if (source === "file") {
        file = item.querySelector('input[type="file"]').files[0];
        if (!file) return utils.toast(`اختار ملف للملف ${Number(item.dataset.uploadIndex) + 1}.`, "err");
        const extension = utils.fileExtension(file.name);
        if (!config.ALLOWED_EXTENSIONS.includes(extension)) return utils.toast("الملفات المقبولة: PDF أو HTML أو صور JPG وPNG وWEBP", "err");
        if (!file.size) return utils.toast("فيه ملف فاضي. اختار ملف صالح.", "err");
        if (file.size > config.MAX_FILE_SIZE) return utils.toast("الحد الأقصى لحجم كل ملف هو 3 ميجابايت", "err");
      }
      prepared.push({ item, source, visibility, title, subjectId: Number(subjectId), category, academicYear, description, file,
        driveUrl: item.querySelector('input[type="url"]').value.trim() });
    }
    if (!form.reportValidity()) return;

    utils.setLoading(button, true, "جارٍ حفظ الملفات...");
    let completed = 0;
    let allLocal = true;
    try {
      for (const entry of prepared) {
        const details = { title: entry.title, subject: store.getSubjectName(entry.subjectId) };
        if (entry.visibility === "local") {
          const id = "local-" + crypto.randomUUID();
          await window.CourseHub.offline.saveOwnUpload(entry.file, { ...details, id, personal: true,
            subjectId: entry.subjectId, category: entry.category, academicYear: entry.academicYear, description: entry.description });
        } else if (entry.source === "drive") {
          await api.addDriveLink({ title: entry.title, description: entry.description, subjectId: entry.subjectId,
            category: entry.category, academicYear: entry.academicYear, url: entry.driveUrl });
          allLocal = false;
        } else {
          const body = new FormData();
          body.append("file", utils.blobWithMime(entry.file, entry.file.name), entry.file.name);
          body.append("title", entry.title);
          body.append("subjectId", String(entry.subjectId));
          body.append("category", entry.category);
          body.append("academicYear", String(entry.academicYear));
          if (entry.description) body.append("description", entry.description);
          const result = await api.uploadResource(body);
          await window.CourseHub.offline.rememberUpload(entry.file, result, details);
          allLocal = false;
        }
        entry.item.dataset.uploadComplete = "true";
        entry.item.classList.add("is-complete");
        entry.item.insertAdjacentHTML("beforeend", `<p class="upload-item__success" role="status">${icon("check_circle")} تم حفظ الملف</p>`);
        completed++;
        scheduleDraftSave(form);
      }
      await deleteDraft(draftKey()).catch(() => {});
      utils.toast(allLocal ? `اتحفظ ${completed} ملف على الجهاز.` : `تم حفظ ${completed} ملف بنجاح.`, "ok");
      location.hash = allLocal ? "personal-files" : "profile";
    } catch (error) {
      utils.toast(completed
        ? `تم حفظ ${completed} ملف، وتعذر حفظ الملف التالي: ${error?.message || "خطأ غير معروف"}`
        : error?.message || "تعذر حفظ الملفات.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return {
    render,
    sourceFields,
    actions: { submitUpload, toggleUploadSource, toggleUploadVisibility, updateUploadFileName, addUploadItem, removeUploadItem },
  };
})();
