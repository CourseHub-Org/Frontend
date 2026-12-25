window.CourseHub = window.CourseHub || {};
window.CourseHub.changes = (() => {
  const { api, utils, store } = window.CourseHub;
  const { escapeHtml: e } = utils;
  const local = window.CourseHubOfflineStore;
  const kinds = { Upload: "رفع ملف", DriveLink: "نشر رابط Drive", Delete: "حذف ملف" };
  const statuses = { Pending: "مستني المراجعة", Processing: "بيتم مراجعته", Approved: "مقبول", Rejected: "مرفوض" };

  function section(admin) {
    const id = admin ? "admin-resource-changes" : "my-resource-changes";
    queueMicrotask(() => {
      const host = document.getElementById(id);
      if (host) load(host, admin, 1);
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

  async function load(host, admin, page) {
    try {
      const data = await api.request(admin ? `/api/resource-changes?page=${page}&pageSize=25` : "/api/resource-changes/mine");
      const rows = admin ? data.items : data;
      if (!admin) await reconcile(rows).catch(() => {});
      if (!host.isConnected) return;
      host.innerHTML = `
        <h2 class="text-xl font-bold">${admin ? "طلبات مراجعة الملفات" : "طلباتي"}</h2>
        <p class="text-mu">${admin ? "راجع طلبات الرفع والحذف قبل تنفيذها." : "تابع حالة طلبات رفع وحذف ملفاتك وأسباب الرفض هنا."}</p>
        ${rows.length ? rows.map(r => `
          <article class="feedback-entry grid gap-2">
            <div class="flex flex-wrap justify-between gap-2"><strong>${e(r.title)}</strong><span class="tag">${e(statuses[r.status] || r.status)}</span></div>
            <p class="text-mu">${e(kinds[r.kind] || r.kind)} · ${e(r.subject)} · ${e((r.createdAt || "").slice(0, 10))}</p>
            ${admin ? `<p class="text-mu">صاحب الطلب · ${e(r.requester)}</p>` : ""}
            ${r.rejectionReason ? `<p><strong>سبب الرفض</strong> · ${e(r.rejectionReason)}</p>` : ""}
            ${r.externalUrl ? `<a class="btn2" href="${e(r.externalUrl)}" target="_blank" rel="noopener noreferrer">فتح رابط Drive</a>` : ""}
            ${admin && r.fileName && r.status === "Pending" ? `<button class="btn2" data-file="${r.id}">تنزيل الملف للمراجعة</button>` : ""}
            ${r.resourceId && r.kind !== "Delete" && r.status === "Approved" ? `<a class="btn2" href="#file/${r.resourceId}">فتح الملف</a>` : ""}
            ${admin && r.status === "Pending" ? `<div class="flex flex-wrap gap-2">
              <button class="btn" data-review="${r.id}" data-approve="true">موافقة</button>
              <button class="btn2 !text-er" data-review="${r.id}" data-approve="false">رفض بسبب</button></div>` : ""}
          </article>`).join("") : `<p class="text-mu">مفيش طلبات لسه.</p>`}
        ${admin && data.totalPages > 1 ? `<div class="flex justify-center gap-2">
          <button class="btn2" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>السابق</button>
          <span>صفحة ${page} من ${data.totalPages}</span>
          <button class="btn2" data-page="${page + 1}" ${page >= data.totalPages ? "disabled" : ""}>التالي</button></div>` : ""}`;
      host.querySelectorAll("[data-page]").forEach(b => b.onclick = () => load(host, admin, Number(b.dataset.page)));
      host.querySelectorAll("[data-file]").forEach(b => b.onclick = async () => {
        b.disabled = true;
        try { await download(b.dataset.file, rows.find(r => r.id === Number(b.dataset.file))?.fileName); }
        catch (error) { utils.toast(error.message || "تعذر تنزيل الملف", "err"); }
        finally { b.disabled = false; }
      });
      host.querySelectorAll("[data-review]").forEach(b => b.onclick = async () => {
        const approve = b.dataset.approve === "true";
        let reason = null;
        if (approve) { if (!confirm("متأكد إنك عايز توافق على الطلب؟")) return; }
        else {
          reason = prompt("اكتب سبب الرفض عشان صاحب الطلب يشوفه", "");
          if (!reason?.trim()) return;
          reason = reason.trim().slice(0, 1000);
        }
        b.disabled = true;
        try {
          await api.request(`/api/resource-changes/${b.dataset.review}/review`, { method: "PUT", body: { approve, reason } });
          utils.toast(approve ? "اتقبل الطلب" : "اترفض الطلب", "ok");
          await window.CourseHub.data.loadResources().catch(() => {});
          await load(host, admin, page);
        } catch (error) { utils.toast(error.message || "تعذر مراجعة الطلب", "err"); b.disabled = false; }
      });
    } catch (error) {
      if (host.isConnected) host.textContent = error.message || "تعذر تحميل الطلبات.";
    }
  }
  return { renderAdmin: () => section(true), renderMine: () => section(false) };
})();
