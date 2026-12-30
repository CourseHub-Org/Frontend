window.CourseHub = window.CourseHub || {};
window.CourseHub.reports = (() => {
  const { api, store, utils, ui } = window.CourseHub;
  const { escapeHtml: e, icon } = utils;
  const reasons = {
    IncorrectContent: "محتوى غلط أو مش متعلق بالمادة",
    Duplicate: "ملف مكرر",
    Copyright: "مشكلة حقوق نشر",
    Inappropriate: "محتوى غير مناسب",
    BrokenFile: "الملف مش بيفتح",
    Other: "سبب تاني",
  };
  const statuses = { Pending: "مستني المراجعة", Reviewed: "تمت المراجعة سابقًا", Accepted: "مقبول", Dismissed: "مرفوض" };

  async function open(id, title) {
    if (!store.getCurrentUser()) {
      if (await utils.confirm("سجّل الدخول الأول عشان تبلغ عن الملف. تحب تسجّل دلوقتي؟", { title: "تسجيل الدخول", confirmText: "تسجيل الدخول" })) {
        window.CourseHub.features?.auth?.rememberReturnHash?.(location.hash);
        location.hash = "auth";
      }
      return;
    }
    const dialog = document.createElement("dialog");
    dialog.className = "card report-dialog";
    dialog.dir = "rtl";
    dialog.innerHTML = `
      <form class="grid gap-3">
        <h2 class="text-xl font-bold">إبلاغ عن ملف</h2>
        <p class="text-mu">${e(title)}</p>
        <label>سبب البلاغ <textarea class="input" name="details" required maxlength="1000" rows="4" placeholder="اكتب سبب البلاغ والمشكلة عشان الأدمن يقدر يراجعها"></textarea></label>
        <div class="flex flex-wrap gap-2">
          <button class="btn" type="submit">${icon("report")} إرسال البلاغ</button>
          <button class="btn2" type="button" data-close>إلغاء</button>
        </div>
      </form>`;
    document.body.append(dialog);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.querySelector("[data-close]").onclick = () => dialog.close();
    const form = dialog.querySelector("form");
    form.onsubmit = async event => {
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      const details = form.elements.details.value.trim();
      if (!details) return;
      utils.setLoading(button, true, "جارٍ الإرسال...");
      try {
        await api.request(`/api/resources/${encodeURIComponent(id)}/reports`, {
          method: "POST", body: { reason: "Other", details }
        });
        dialog.close();
        utils.toast("البلاغ وصل للأدمنز", "ok");
      } catch (error) {
        utils.toast(error?.code === "duplicate_report" ? "إنت بلغت عن الملف ده قبل كده." : error?.message || "تعذر إرسال البلاغ", "err");
      } finally { utils.setLoading(button, false); }
    };
    dialog.showModal();
  }

  function renderAdmin() {
    queueMicrotask(() => {
      const host = document.getElementById("admin-resource-reports");
      if (host) load(host, 1);
    });
    return `<section id="admin-resource-reports" class="card grid gap-3">جارٍ تحميل البلاغات...</section>`;
  }
  async function load(host, page) {
    host.textContent = "جارٍ تحميل البلاغات...";
    try {
      const data = await api.request(`/api/admin/resource-reports?page=${page}&pageSize=10`);
      if (!host.isConnected) return;
      host.innerHTML = `
        <h2 class="text-xl font-bold">بلاغات الملفات</h2>
        <p class="text-mu">${utils.formatNumber(data.totalCount)} بلاغ</p>
        ${data.items.length ? data.items.map(r => `
          <article class="feedback-entry grid gap-2">
            <div class="flex flex-wrap justify-between gap-2">
              <a class="font-bold text-p" href="#file/${r.resourceId}">${e(r.resourceTitle)}</a>
              <span class="tag">${e(statuses[r.status] || r.status)}</span>
            </div>
            ${r.reason && r.reason !== "Other" ? `<p><strong>السبب</strong> · ${e(reasons[r.reason] || r.reason)}</p>` : ""}
            <p class="feedback-review"><strong>${r.reason && r.reason !== "Other" ? "التفاصيل" : "سبب البلاغ"}</strong> · ${e(r.details)}</p>
            <p class="text-mu">المبلّغ · ${e(r.reporter)} · ${e(utils.formatDate(r.createdAt))}</p>
            <div class="flex flex-wrap gap-2">
              ${["Accepted", "Dismissed", "Pending"].filter(s => s !== r.status).map(s =>
                `<button type="button" class="btn2" data-report-id="${r.id}" data-status="${s}">${e(statuses[s])}</button>`).join("")}
            </div>
          </article>`).join("") : `<p class="text-mu">مفيش بلاغات لسه.</p>`}
        <div class="flex flex-wrap justify-center gap-2">
          ${data.totalPages > 1 ? `
            <button class="btn2" data-page="${data.page - 1}" ${data.page <= 1 ? "disabled" : ""}>السابق</button>
            <span>صفحة ${data.page} من ${data.totalPages}</span>
            <button class="btn2" data-page="${data.page + 1}" ${data.page >= data.totalPages ? "disabled" : ""}>التالي</button>` : ""}
        </div>`;
      host.querySelectorAll("[data-page]").forEach(b => b.onclick = () => load(host, Number(b.dataset.page)));
      host.querySelectorAll("[data-report-id]").forEach(b => b.onclick = async () => {
        b.disabled = true;
        try {
          await api.request(`/api/admin/resource-reports/${b.dataset.reportId}`, { method: "PUT", body: { status: b.dataset.status } });
          utils.toast("اتحدثت حالة البلاغ", "ok");
          await load(host, page);
        } catch (error) { utils.toast(error?.message || "تعذر تحديث البلاغ", "err"); b.disabled = false; }
      });
    } catch (error) {
      if (!host.isConnected) return;
      host.textContent = error?.message || "تعذر تحميل البلاغات.";
      const retry = document.createElement("button");
      retry.className = "btn2";
      retry.textContent = "إعادة المحاولة";
      retry.onclick = () => load(host, page);
      host.append(retry);
    }
  }
  return { open, renderAdmin };
})();
