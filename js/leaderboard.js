window.CourseHub = window.CourseHub || {};
window.CourseHub.leaderboard = (() => {
  const { api, store, utils, ui } = window.CourseHub;
  const { escapeHtml: e } = utils;
  let scope = "global";
  function render() {
    queueMicrotask(() => {
      const host = document.getElementById("leaderboard");
      if (host) load(host, scope, 1);
    });
    return `<section id="leaderboard" class="card grid gap-3">جارٍ تحميل الترتيب...</section>`;
  }
  async function load(host, selected, page) {
    scope = selected;
    host.textContent = "جارٍ تحميل الترتيب...";
    try {
      const data = await api.request(`/api/leaderboard?scope=${selected}&page=${page}`, { omitAuth: selected === "global" });
      if (!host.isConnected) return;
      host.innerHTML = `
        <h1 class="text-2xl font-bold">ترتيب الطلاب</h1>
        <div class="flex flex-wrap gap-2">
          <button class="${selected === "global" ? "btn" : "btn2"}" data-scope="global">كل الموقع</button>
          <button class="${selected === "cohort" ? "btn" : "btn2"}" data-scope="cohort" ${store.getCurrentUser()?.id ? "" : "disabled"}>دفعتي</button>
        </div>
        <p class="text-mu">كل لايك أو مراجعة مكتوبة بنقطة، وكل بلاغ مقبول على ملفك بخصم 3 نقط. تفاعلك مع ملفاتك مش بيتحسب.</p>
        ${data.items.length ? data.items.map(s => `<article class="feedback-entry grid gap-1">
          <div class="flex flex-wrap justify-between gap-2"><strong>#${s.rank} · <a class="text-p" href="#profile/${encodeURIComponent(s.id)}">${e(s.fullName)}</a></strong><span class="tag">${s.score} نقطة</span></div>
          <p class="text-mu">${s.likes} لايك · ${s.reviews} مراجعة · ${s.acceptedReportCount} بلاغ مقبول</p>
        </article>`).join("") : '<p class="text-mu">مفيش طلاب في الترتيب ده لسه.</p>'}
        ${data.totalPages > 1 ? `<div class="flex justify-center gap-2">
          <button class="btn2" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>السابق</button>
          <span>${page} / ${data.totalPages}</span>
          <button class="btn2" data-page="${page + 1}" ${page >= data.totalPages ? "disabled" : ""}>التالي</button></div>` : ""}`;
      host.querySelectorAll("[data-scope]").forEach(b => b.onclick = () => load(host, b.dataset.scope, 1));
      host.querySelectorAll("[data-page]").forEach(b => b.onclick = () => load(host, selected, Number(b.dataset.page)));
    } catch (error) {
      if (!host.isConnected) return;
      host.innerHTML = `<p>${e(error.message || "تعذر تحميل الترتيب.")}</p>
        <button class="btn2" data-retry>إعادة المحاولة</button><button class="btn2" data-global>ترتيب الموقع</button>`;
      host.querySelector("[data-retry]").onclick = () => load(host, selected, page);
      host.querySelector("[data-global]").onclick = () => load(host, "global", 1);
    }
  }
  return { render };
})();
