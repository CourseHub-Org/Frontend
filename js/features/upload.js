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
    const academicYearMax = new Date().getFullYear() + 1;

    const preselected = preselectedSubjectId
      ? store.getSubjectById(preselectedSubjectId)
      : null;
    const preselectedLabel = preselected
      ? `${preselected.code ? preselected.code + " · " : ""}${preselected.name}`
      : "";

    return `
      <div class="upload-page max-w-2xl mx-auto">
        <h1 class="text-2xl font-extrabold mb-1">رفع ملف جديد</h1>
        <p id="file-accept-note" class="upload-hint mb-5">الملفات المقبولة: PDF أو HTML أو صور JPG وPNG وWEBP. الحد الأقصى للملف 3 ميجابايت، ولكل حساب مساحة رفع إجمالية 50 ميجابايت.</p>

        <form class="upload-form card grid" onsubmit="App.submitUpload(event)">
          <section class="upload-source-step" aria-labelledby="upload-source-title">
            <h2 id="upload-source-title">1. اختر مصدر المحتوى</h2>
            ${sourceFields()}
          </section>

          <div class="upload-primary-fields">
            ${ui.field("عنوان الملف", `<input class="input" name="title" required maxlength="55" placeholder="مثال: ملخص الفصل الأول"><p class="upload-hint mt-1">الحد الأقصى للعنوان 55 حرفًا.</p>`)}
            ${ui.field("مكان الملف", `<select class="input" name="visibility" onchange="App.toggleUploadVisibility(this)">
              <option value="public">نشر للكل</option>
              <option value="local">ملف شخصي (محفوظ في المتصفح)</option>
            </select><p class="upload-hint mt-2">الملف الشخصي هيتحفظ في المتصفح ده بس ومش هيتنشر. أي حد بيستخدم نفس المتصفح يقدر يشوف ملفات آخر حساب محفوظ.</p>`)}
          </div>

          <div class="upload-metadata-grid">
            ${ui.field(
              "اسم المادة (بحث ذكي)",
              `${smartInput({ kind: "subject", name: "subjectSearch", placeholder: "ابدأ بكتابة اسم المادة أو كودها…", required: true, value: preselectedLabel })}
               <input type="hidden" name="subjectId" value="${e(preselected ? preselected.id : "")}">`
            )}
            <div class="upload-details-fields">
              ${ui.field("النوع", `<select class="input" name="category" data-upload-category required>${categoryOptions}</select>`)}
              ${ui.field("السنة الدراسية", `<input class="input" type="number" name="academicYear" required min="2000" max="${academicYearMax}" step="1" inputmode="numeric" placeholder="مثال: 2026">`)}
            </div>
          </div>
          ${ui.field("وصف (اختياري)", `<textarea class="input" name="description" rows="2" maxlength="1000" placeholder="وصف مختصر للملف"></textarea>`)}
          <button class="btn justify-center" type="submit">${icon("upload")} حفظ المحتوى</button>
        </form>
      </div>
    `;
  }

  function sourceFields() {
    return `
      <select name="sourceType" hidden aria-hidden="true" tabindex="-1">
        <option value="file">رفع ملف</option><option value="drive">رابط Google Drive</option>
      </select>
      <div class="upload-source-switch" role="group" aria-label="مصدر المحتوى">
        <button class="upload-source-choice is-active" type="button" data-upload-source-choice="file" aria-pressed="true" onclick="App.toggleUploadSource(this)">${icon("upload_file")} رفع ملف من الجهاز</button>
        <button class="upload-source-choice" type="button" data-upload-source-choice="drive" aria-pressed="false" onclick="App.toggleUploadSource(this)">${icon("add_to_drive")} رابط Google Drive</button>
      </div>
      <label class="upload-source-panel" data-upload-file>
        <span class="upload-source-file-copy">${icon("cloud_upload")}<span class="upload-source-file-copy__text"><span data-upload-file-name>اختار ملف من جهازك</span><small class="upload-source-file-hint">PDF · HTML · JPG · PNG · WEBP</small></span></span>
        <span class="upload-file-button">اختيار ملف</span>
        <input name="file" type="file" accept=".pdf,.html,.htm,.jpg,.jpeg,.png,.webp" required onchange="App.updateUploadFileName(this)">
      </label>
      <div data-upload-drive hidden>
        <label>رابط Google Drive <input class="input" name="driveUrl" type="url" dir="ltr" placeholder="https://drive.google.com/..." disabled></label>
        <p class="upload-hint mt-2">اتأكد إن إعداد المشاركة في Google Drive هو Anyone with the link عشان باقي الطلبة يقدروا يفتحوا الرابط.</p>
      </div>`;
  }

  function toggleUploadSource(select) {
    const form = select.form;
    const source = form.elements.sourceType;
    const choice = select.matches?.("[data-upload-source-choice]") ? select.dataset.uploadSourceChoice : select.value;
    const drive = choice === "drive";
    source.value = drive ? "drive" : "file";
    form.querySelectorAll("[data-upload-source-choice]").forEach((button) => {
      const active = button.dataset.uploadSourceChoice === source.value;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const category = form.querySelector("[data-upload-category]");
    if (category) {
      const materialOption = category.querySelector('option[value="Material"]');
      if (drive && !materialOption) {
        category.add(new Option("ماتيريال", "Material"));
      } else if (!drive && materialOption) {
        if (category.value === "Material") category.value = "";
        materialOption.remove();
      }
    }
    form.querySelector("[data-upload-file]").hidden = drive;
    form.querySelector("[data-upload-drive]").hidden = !drive;
    const fileAcceptNote = form.querySelector("#file-accept-note");
    if (fileAcceptNote) fileAcceptNote.hidden = drive;
    form.elements.file.required = !drive;
    form.elements.file.disabled = drive;
    form.elements.driveUrl.required = drive;
    form.elements.driveUrl.disabled = !drive;
  }

  function updateUploadFileName(input) {
    const name = input.form.querySelector("[data-upload-file-name]");
    if (name) name.textContent = input.files?.[0]?.name || "اختار ملف من جهازك";
  }

  function toggleUploadVisibility(select) {
    const source = select.form.elements.sourceType;
    const localOnly = select.value === "local";
    source.querySelector('option[value="drive"]').disabled = localOnly;
    select.form.querySelector('[data-upload-source-choice="drive"]').disabled = localOnly;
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
    if (kind === "subject" && input.form.elements.subjectId) {
      input.form.elements.subjectId.value = "";
    }
    showList(input, kind, input.value);
  }

  /** Focus / click: open the menu without touching the current selection. */
  function openSuggestions(input, kind) {
    const hasPick = kind === "subject" && input.form.elements.subjectId?.value;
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
      input.form.elements.subjectId.value = item.id;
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
    if (!store.canUpload()) {
      return utils.toast("ليس لديك صلاحية رفع الملفات.", "err");
    }
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    if (form.elements.sourceType.value === "drive") {
      if (!form.subjectId.value) return utils.toast("اختر المادة من نتائج البحث", "err");
      utils.setLoading(button, true, "جارٍ الحفظ...");
      try {
        await api.addDriveLink({ title: form.title.value.trim(), description: form.description.value.trim(),
          subjectId: Number(form.subjectId.value), category: form.category.value,
          academicYear: form.academicYear.value ? Number(form.academicYear.value) : null, url: form.driveUrl.value.trim() });
        utils.toast(store.isAdmin() ? "تم نشر رابط المادة مباشرة" : "اترسل طلب نشر الرابط للمراجعة", "ok");
        location.hash = "profile";
      } catch (error) { utils.toast(error.message || "تعذر حفظ الرابط", "err"); }
      finally { utils.setLoading(button, false); }
      return;
    }
    const file = form.file.files[0];

    if (!form.subjectId.value) {
      return utils.toast("اختر المادة من نتائج البحث", "err");
    }
    if (!file) return utils.toast("اختر ملفاً أولاً", "err");

    const extension = utils.fileExtension(file.name);
    if (!config.ALLOWED_EXTENSIONS.includes(extension)) {
      return utils.toast("الملفات المقبولة: PDF أو HTML أو صور JPG وPNG وWEBP", "err");
    }
    if (file.size === 0) {
      return utils.toast("الملف فارغ. اختر ملفاً صالحاً.", "err");
    }
    if (file.size > config.MAX_FILE_SIZE) {
      return utils.toast("الحد الأقصى لحجم الملف هو 3 ميجابايت", "err");
    }

    const formData = new FormData();
    // Browsers sometimes leave File.type empty for .html files; normalize the MIME
    // so the backend accepts HTML uploads consistently.
    formData.append("file", utils.blobWithMime(file, file.name), file.name);
    formData.append("title", form.title.value.trim());
    formData.append("subjectId", form.subjectId.value);
    formData.append("category", form.category.value);

    const description = form.description.value.trim();
    if (description) formData.append("description", description);

    const academicYearMax = new Date().getFullYear() + 1;
    const academicYear = form.academicYear?.value?.trim();
    const academicYearNumber = Number(academicYear);
    if (!Number.isInteger(academicYearNumber) || academicYearNumber < 2000 || academicYearNumber > academicYearMax) {
      return utils.toast(`أدخل السنة الدراسية، من 2000 حتى ${academicYearMax}`, "err");
    }
    formData.append("academicYear", String(academicYearNumber));

    utils.setLoading(button, true, "جارٍ الرفع...");
    try {
      const details = { title: form.title.value.trim(), subject: store.getSubjectName(form.subjectId.value) };
      if (form.elements.visibility.value === "local") {
        utils.setLoading(button, true, "جارٍ الحفظ على الجهاز...");
        const id = "local-" + crypto.randomUUID();
        await window.CourseHub.offline.saveOwnUpload(file, { ...details, id, personal: true,
          subjectId: Number(form.subjectId.value), category: form.category.value, academicYear: academicYearNumber, description });
        utils.toast("اتحفظ الملف على الجهاز بس", "ok");
        location.href = "offline.html#" + encodeURIComponent(id);
        return;
      }
      const result = await api.uploadResource(formData);
      const saved = await window.CourseHub.offline.rememberUpload(file, result, details);
      const published = store.isAdmin();
      utils.toast(saved
        ? (published ? "تم نشر الملف مباشرة واتحفظت نسخة أوفلاين" : "اترسل طلب النشر للمراجعة واتحفظت نسخة أوفلاين")
        : (published ? "تم نشر الملف مباشرة، لكن النسخة الأوفلاين متحفظتش." : "اترسل طلب النشر للمراجعة، لكن النسخة الأوفلاين متحفظتش."), saved ? "ok" : "info");
      form.reset();
      location.hash = "profile";
    } catch (error) {
      const message = form.elements.visibility.value === "local"
        ? "تعذر حفظ الملف على الجهاز. اتأكد إن المتصفح بيسمح بالتخزين وفيه مساحة كفاية."
        : error.message || "فشل رفع الملف";
      utils.toast(message, "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return {
    render,
    sourceFields,
    actions: { submitUpload, toggleUploadSource, toggleUploadVisibility, updateUploadFileName },
  };
})();
