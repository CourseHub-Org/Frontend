/**
 * Feature: Profile
 * Own account summary, plus a public uploader profile opened from a file card.
 * File lists are read with the existing search endpoint and are not written
 * back into the library store, so browsing a profile does not change loaded files.
 */

window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.profile = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const { escapeHtml: e, icon } = window.CourseHub.utils;
  let profileSequence = 0;

  function item(symbol, label, value, direction = "") {
    return `
      <div class="profile-item">
        <span class="profile-icon">${icon(symbol)}</span>
        <div class="profile-copy">
          <div class="profile-label">${label}</div>
          <div class="profile-value" ${direction ? `dir="${direction}"` : ""}>${value}</div>
        </div>
      </div>`;
  }

  function decodeId(value) {
    try {
      return decodeURIComponent(String(value || "")).trim();
    } catch (_) {
      return String(value || "").trim();
    }
  }

  function sameId(left, right) {
    return String(left || "") === String(right || "");
  }

  function filesByUploader(resources, userId) {
    return (resources || []).filter((resource) => sameId(resource.uploader?.id, userId));
  }

  function publishedOnly(resources) {
    return (resources || []).filter((resource) => store.isPublishedResource(resource));
  }

  function mergeResources(primary, extra) {
    const merged = new Map();
    for (const resource of [...(extra || []), ...(primary || [])]) {
      if (resource?.id == null) continue;
      merged.set(String(resource.id), resource);
    }
    return [...merged.values()];
  }

  async function fetchOwnResources() {
    try {
      const result = await api.listMyResources();
      if (Array.isArray(result)) return result;
      if (Array.isArray(result?.items)) return result.items;
      if (Array.isArray(result?.resources)) return result.resources;
      return [];
    } catch (_) {
      return [];
    }
  }

  function personFromResources(resources, userId) {
    const match = filesByUploader(resources, userId)[0];
    if (!match?.uploader) return null;
    return {
      id: match.uploader.id,
      fullName: match.uploader.fullName || "—",
    };
  }

  function filesHtml(resources) {
    if (!resources.length) {
      return `<div class="card text-center text-mu py-10">لا توجد ملفات مرفوعة بعد.</div>`;
    }
    const card = window.CourseHub.features.resources.resourceCard;
    return `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${resources
      .map((resource) => card(resource, false))
      .join("")}</div>`;
  }

  /**
   * Read the same paged catalog the library already uses.
   * Results stay local to this page.
   */
  async function fetchCatalog() {
    const collected = [];
    let page = 1;
    let totalPages = 1;

    do {
      const result = await api.searchResources({
        page,
        pageSize: 50,
        order: "desc",
      });
      const items = Array.isArray(result) ? result : result?.items || [];
      collected.push(...items);
      totalPages = Number(result?.totalPages) || 1;
      page += 1;
    } while (page <= totalPages && page <= 20);

    return Array.from(new Map(collected.map((resource) => [resource.id, resource])).values());
  }

  function render(userId) {
    const viewId = ++profileSequence;
    const requestedId = decodeId(userId);
    const current = store.getCurrentUser();
    const isOwn = !requestedId || (current && sameId(current.id, requestedId));

    if (isOwn && !current) {
      return `<div class="card">سجّل الدخول لعرض ملفك الشخصي. <a href="#auth" class="text-p underline">تسجيل الدخول</a></div>`;
    }

    const knownResources = store.getState().resources || [];
    const targetId = isOwn ? current.id : requestedId;
    const person = isOwn ? current : personFromResources(knownResources, targetId);
    const uploaded = filesByUploader(knownResources, targetId);

    if (!isOwn && !person && !knownResources.length) {
      setTimeout(() => hydrate(viewId, targetId, false), 0);
      return `<div class="card">جارٍ تحميل الملف الشخصي...</div>`;
    }

    if (!isOwn && !person) {
      setTimeout(() => hydrate(viewId, targetId, false), 0);
      return `
        <div class="card" id="profile-missing">
          جارٍ البحث عن هذا الملف...
          <a href="#resources" class="text-p underline">العودة للملفات</a>
        </div>`;
    }

    setTimeout(() => hydrate(viewId, targetId, isOwn), 0);
    return pageHtml(person, uploaded, isOwn);
  }

  function pageHtml(person, uploaded, isOwn) {
    const specialization = isOwn ? store.getSpecializationById(person.specialization?.id) : null;
    const level = person.suggestedLevel ? `Year ${e(person.suggestedLevel)}` : "—";
    const countLabel = isOwn ? "عدد الملفات التي رفعتها" : "عدد الملفات التي رفعها";
    const title = isOwn ? "ملفي الشخصي" : e(person.fullName || "ملف الطالب");

    const details = isOwn
      ? `
          <div class="profile-row">
            ${item("person", "الاسم", e(person.fullName))}
            ${item("mail", "البريد الإلكتروني", e(person.email), "ltr")}
          </div>
          <div class="profile-row">
            ${item("code", "التخصص", e(specialization?.name || person.specialization?.name || "—"))}
            ${item("badge", "الرقم الجامعي", e(person.studentCode || "—"), "ltr")}
          </div>
          <div class="profile-row">
            ${item("calendar_month", "المستوى المقترح", level, "ltr")}
            ${item("school", countLabel, `<span id="profile-file-count">${uploaded.length}</span>`, "ltr")}
          </div>`
      : `
          <div class="profile-row">
            ${item("person", "الاسم", e(person.fullName))}
            ${item("school", countLabel, `<span id="profile-file-count">${uploaded.length}</span>`, "ltr")}
          </div>`;

    return `
      <section class="profile-page" dir="rtl">
        <header class="profile-banner">
          <img src="assets/o6u-logo.svg" alt="شعار جامعة 6 أكتوبر" class="profile-university-logo">
          <div class="profile-banner-copy">
            <h1>${title}</h1>
            <p>جامعة 6 أكتوبر · O6U</p>
          </div>
          <div class="profile-avatar" aria-hidden="true">${icon("school")}</div>
        </header>

        <div class="profile-card card">
          ${details}
        </div>

        <section class="profile-files">
          <h2>الملفات المرفوعة</h2>
          <div id="profile-files">${filesHtml(uploaded)}</div>
        </section>

        <footer class="profile-footer"><b>O6U</b></footer>
      </section>
    `;
  }

  function paintFiles(person, uploaded, isOwn) {
    const count = document.getElementById("profile-file-count");
    const files = document.getElementById("profile-files");
    if (!count || !files) {
      const host = document.getElementById("app");
      if (host) host.innerHTML = pageHtml(person, uploaded, isOwn);
      return;
    }
    count.textContent = String(uploaded.length);
    files.innerHTML = filesHtml(uploaded);
  }

  async function hydrate(viewId, targetId, isOwn) {
    const stillCurrent = () => viewId === profileSequence && location.hash.startsWith("#profile");
    let ownUploads = [];

    if (isOwn) {
      try {
        ownUploads = await fetchOwnResources();
      } catch (_) {
        ownUploads = [];
      }
      if (!stillCurrent()) return;
      const person = store.getCurrentUser();
      if (person) paintFiles(person, ownUploads, true);
    }

    let catalog = [];
    try {
      catalog = await fetchCatalog();
    } catch (_) {
      catalog = [];
    }
    if (!stillCurrent()) return;

    const uploaded = isOwn
      ? mergeResources(ownUploads, filesByUploader(catalog, targetId))
      : publishedOnly(filesByUploader(catalog, targetId));
    const person = isOwn
      ? store.getCurrentUser()
      : personFromResources(catalog, targetId);

    if (!person) {
      const host = document.getElementById("app");
      if (host && stillCurrent()) {
        host.innerHTML = `<div class="card">هذا الملف غير موجود. <a href="#resources" class="text-p underline">العودة للملفات</a></div>`;
      }
      return;
    }

    paintFiles(person, uploaded, isOwn);
  }

  return { render, actions: {} };
})();
