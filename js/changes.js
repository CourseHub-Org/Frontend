window.CourseHub = window.CourseHub || {};
window.CourseHub.changes = (() => {
  const { api, utils, store } = window.CourseHub;
  const { escapeHtml: e } = utils;
  const local = window.CourseHubOfflineStore;
  const kinds = { Upload: "رفع ملف", DriveLink: "نشر رابط Drive", Delete: "حذف ملف", ReplaceFile: "استبدال ملف" };
  const statuses = { Pending: "مستني المراجعة", Processing: "بيتم مراجعته", Approved: "مقبول", Rejected: "مرفوض" };
  const adminViews = { Pending: "\u0644\u0633\u0647 \u0645\u0627 \u0627\u062a\u0648\u0627\u0641\u0642\u0634 \u0639\u0644\u064a\u0647\u0627", Approved: "\u0627\u0644\u0637\u0644\u0628\u0627\u062a \u0627\u0644\u0644\u064a \u0627\u062a\u0648\u0627\u0641\u0642 \u0639\u0644\u064a\u0647\u0627", Rejected: "\u0627\u0644\u0637\u0644\u0628\u0627\u062a \u0627\u0644\u0645\u0631\u0641\u0648\u0636\u0629" };

  function section(admin) {
    const id = admin ? "admin-resource-changes" : "my-resource-changes";
    queueMicrotask(() => {
      const host = document.getElementById(id);
      if (host) load(host, admin, 1, "Pending");
    });
    return `<section id="${id}" class="card grid gap-3">جارٍ تحميل الطلبات...</section>`;
  }

  async function reconcile(rows) {
    if (!local.hasOwner()) return;
    const owner = local.owner();
    let changed = false;
    for (const file of await local.list()) {
      if (!file.pendingRequestId || owner !== local.owner()) continue;
      const row = rows.find(r => r.id === file.pendingRequestId);
      if (row?.status === "Approved" && row.resourceId) {
        await local.put({ ...file, id: String(row.resourceId), personal: false, pendingRequestId: null, publishedId: null });
        if (String(file.id) !== String(row.resourceId)) await local.remove(file.id);
        changed = true;
      } else if (row?.status === "Rejected") {
        await local.put({ ...file, pendingRequestId: null });
        changed = true;
      }
    }
    if (changed && owner === local.owner()) utils.refresh();
  }

  async function download(id, name) {
    const headers = {};
    const token = api.getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    let response = await fetch(api.getBaseUrl() + `/api/resource-changes/${id}/file`, { headers, credentials: "include" });
    if (response.status === 401) {
      await api.refreshToken();
      headers.Authorization = `Bearer ${api.getAccessToken()}`;
      response = await fetch(api.getBaseUrl() + `/api/resource-changes/${id}/file`, { headers, credentials: "include" });
    }
    if (!response.ok) throw new Error("تعذر فتح الملف للمراجعة.");
    utils.downloadBlob(await response.blob(), name || "file");
  }

  async function load(host, admin, page, status = "Pending") {
    try {
      const data = await api.request(admin
        ? `/api/resource-changes?page=${page}&pageSize=10&status=${encodeURIComponent(status)}`
        : "/api/resource-changes/mine");
      const rows = admin ? data.items : data;
      if (!admin) await reconcile(rows).catch(() => {});
      if (!host.isConnected) return;
      host.innerHTML = `
        <h2 class="text-xl font-bold">${admin ? "طلبات مراجعة الملفات" : "طلباتي"}</h2>
        <p class="text-mu">${admin ? "راجع الطلبات حسب حالتها." : "تابع حالة طلبات رفع وحذف ملفاتك وأسباب الرفض هنا."}</p>
        ${admin ? `<nav class="flex flex-wrap gap-2" aria-label="\u062d\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628\u0627\u062a">
          ${Object.entries(adminViews).map(([key, label]) => `<button type="button" class="btn2 ${status === key ? "!bg-p !text-white" : ""}" data-status="${key}">${label}${status === key ? ` (${data.totalCount})` : ""}</button>`).join("")}
        </nav>` : ""}
        ${rows.length ? rows.map(r => `
          <article class="feedback-entry grid gap-2">
            <div class="flex flex-wrap justify-between gap-2"><strong>${e(r.title)}</strong><span class="tag">${e(statuses[r.status] || r.status)}</span></div>
            <p class="text-mu">${e(kinds[r.kind] || r.kind)} · ${e(r.subject)} · ${e(utils.formatDate(r.createdAt))}</p>
            ${admin ? `<p class="text-mu">\u0635\u0627\u062d\u0628 \u0627\u0644\u0637\u0644\u0628 \u00b7 ${r.requesterId ? `<a class="tag tag--uploader" href="#profile/${encodeURIComponent(r.requesterId)}">${e(r.requester)}</a>` : e(r.requester)}</p>` : ""}
            ${admin && r.reviewedById ? `<p class="text-mu">${r.status === "Approved" ? "\u0648\u0627\u0641\u0642 \u0639\u0644\u0649 \u0627\u0644\u0637\u0644\u0628" : "\u0631\u0627\u062c\u0639 \u0627\u0644\u0637\u0644\u0628"} \u00b7 <a class="tag tag--uploader" href="#profile/${encodeURIComponent(r.reviewedById)}">${e(r.reviewedBy || "\u062d\u0633\u0627\u0628 \u0627\u0644\u0623\u062f\u0645\u0646")}</a></p>` : ""}
            ${r.rejectionReason ? `<p><strong>سبب الرفض</strong> · ${e(r.rejectionReason)}</p>` : ""}
            ${r.externalUrl ? `<a class="btn2" href="${e(r.externalUrl)}" target="_blank" rel="noopener noreferrer">فتح رابط Drive</a>` : ""}
            ${admin && r.fileName && r.status === "Pending" ? `<button class="btn2" data-file="${r.id}">تنزيل الملف للمراجعة</button>` : ""}
            ${r.resourceId && r.kind !== "Delete" && r.status === "Approved" ? `<a class="btn2" href="#file/${r.resourceId}">فتح الملف</a>` : ""}
            ${admin && r.status === "Pending" ? `<div class="flex flex-wrap gap-2">
              <button class="btn" data-review="${r.id}" data-approve="true">موافقة</button>
              <button class="btn2 btn2--danger" data-review="${r.id}" data-approve="false">رفض بسبب</button></div>` : ""}
          </article>`).join("") : ""}
        ${!rows.length ? `<p class="text-mu">${admin ? `\u0645\u0641\u064a\u0634 ${status === "Pending" ? "\u0637\u0644\u0628\u0627\u062a \u0645\u0639\u0644\u0642\u0629" : status === "Approved" ? "\u0637\u0644\u0628\u0627\u062a \u0645\u062a\u0648\u0627\u0641\u0642 \u0639\u0644\u064a\u0647\u0627" : "\u0637\u0644\u0628\u0627\u062a \u0645\u0631\u0641\u0648\u0636\u0629"} \u062f\u0644\u0648\u0642\u062a\u064a.` : "\u0645\u0641\u064a\u0634 \u0637\u0644\u0628\u0627\u062a \u0644\u0633\u0647."}</p>` : ""}
        ${admin && data.totalPages > 1 ? `<div class="flex justify-center gap-2">
          <button class="btn2" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>السابق</button>
          <span>صفحة ${page} من ${data.totalPages}</span>
          <button class="btn2" data-page="${page + 1}" ${page >= data.totalPages ? "disabled" : ""}>التالي</button></div>` : ""}`;
      host.querySelectorAll("[data-status]").forEach(b => b.onclick = () => load(host, admin, 1, b.dataset.status));
      host.querySelectorAll("[data-page]").forEach(b => b.onclick = () => load(host, admin, Number(b.dataset.page), status));
      host.querySelectorAll("[data-file]").forEach(b => b.onclick = async () => {
        b.disabled = true;
        try { await download(b.dataset.file, rows.find(r => r.id === Number(b.dataset.file))?.fileName); }
        catch (error) { utils.toast(error.message || "تعذر تنزيل الملف", "err"); }
        finally { b.disabled = false; }
      });
      host.querySelectorAll("[data-review]").forEach(b => b.onclick = async () => {
        const approve = b.dataset.approve === "true";
        let reason = null;
        if (approve) { if (!await utils.confirm("متأكد إنك عايز توافق على الطلب؟", { title: "موافقة على الطلب" })) return; }
        else {
          reason = await utils.prompt("اكتب سبب الرفض عشان صاحب الطلب يشوفه.", {
            title: "سبب رفض الطلب", placeholder: "اكتب سببًا واضحًا", multiline: true,
            required: true, confirmText: "رفض الطلب", danger: true,
          });
          if (!reason?.trim()) return;
          reason = reason.trim().slice(0, 1000);
        }
        b.disabled = true;
        try {
          await api.request(`/api/resource-changes/${b.dataset.review}/review`, { method: "PUT", body: { approve, reason } });
          utils.toast(approve ? "اتقبل الطلب" : "اترفض الطلب", "ok");
          await window.CourseHub.data.loadResources().catch(() => {});
          await load(host, admin, 1, status);
        } catch (error) { utils.toast(error.message || "تعذر مراجعة الطلب", "err"); b.disabled = false; }
      });
    } catch (error) {
      if (host.isConnected) host.textContent = error.message || "تعذر تحميل الطلبات.";
    }
  }
  return { renderAdmin: () => section(true), renderMine: () => section(false) };
})();
