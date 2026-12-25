window.CourseHub = window.CourseHub || {};
window.CourseHub.leaderboard = (() => {
  const { api, store, utils } = window.CourseHub;
  const { escapeHtml: e } = utils;
  let scope = "global";
  const medals = ["🥇", "🥈", "🥉"];

  function render() {
    queueMicrotask(() => {
      const host = document.getElementById("leaderboard");
      if (host) load(host, scope);
    });
    return `<section id="leaderboard" class="card grid gap-3">جارٍ تحميل الترتيب...</section>`;
  }

  async function load(host, selected) {
    scope = selected;
    host.textContent = "جارٍ تحميل الترتيب...";
    try {
      const data = await api.request(`/api/leaderboard?scope=${selected}`, { omitAuth: selected === "global" });
      if (!host.isConnected) return;
      host.innerHTML = `
        <h1 class="text-2xl font-bold">أفضل 10 مساهمين</h1>
        <div class="flex flex-wrap gap-2">
          <button class="${selected === "global" ? "btn" : "btn2"}" data-scope="global">كل الموقع</button>
          <button class="${selected === "cohort" ? "btn" : "btn2"}" data-scope="cohort" ${store.getCurrentUser()?.id ? "" : "disabled"}>دفعتي</button>
        </div>
        <p class="text-mu">كل لايك أو مراجعة مكتوبة بنقطة، وكل بلاغ مقبول على ملفك بخصم 3 نقط. تفاعلك مع ملفاتك مش بيتحسب.</p>
        ${data.items.length ? data.items.map(s => `<article class="feedback-entry leaderboard-row ${s.rank <= 3 ? "leaderboard-row--" + s.rank : ""}">
          ${s.rank <= 3 ? `<span class="leaderboard-medal" aria-hidden="true">${medals[s.rank - 1]}</span>` : `<span class="leaderboard-number">#${s.rank}</span>`}
          <div class="leaderboard-person"><strong><a class="text-p" href="#profile/${encodeURIComponent(s.id)}">${e(s.fullName)}</a></strong>
            <p class="text-mu">${s.likes} لايك · ${s.reviews} مراجعة · ${s.acceptedReportCount} بلاغ مقبول</p></div>
          <span class="tag">${s.score} نقطة</span>
        </article>`).join("") : '<p class="text-mu">مفيش مساهمين في الترتيب ده لسه.</p>'}`;
      host.querySelectorAll("[data-scope]").forEach(b => b.onclick = () => load(host, b.dataset.scope));
    } catch (error) {
      if (!host.isConnected) return;
      host.innerHTML = `<p>${e(error.message || "تعذر تحميل الترتيب.")}</p>
        <button class="btn2" data-retry>إعادة المحاولة</button><button class="btn2" data-global>ترتيب الموقع</button>`;
      host.querySelector("[data-retry]").onclick = () => load(host, selected);
      host.querySelector("[data-global]").onclick = () => load(host, "global");
    }
  }
  return { render };
})();
