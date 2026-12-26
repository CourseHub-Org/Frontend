window.CourseHub = window.CourseHub || {};
window.CourseHub.leaderboard = (() => {
  const { api, store, utils } = window.CourseHub;
  const { escapeHtml: e, icon } = utils;
  let scope = "global";
  const medals = { 1: "🥇", 2: "🥈", 3: "🥉" };
  const places = { 1: "المركز الأول", 2: "المركز الثاني", 3: "المركز الثالث" };

  function render() {
    queueMicrotask(() => {
      const host = document.getElementById("leaderboard");
      if (host) load(host, scope);
    });
    return `<section id="leaderboard" class="leaderboard-shell"><div class="leaderboard-loading"><span class="leaderboard-loading__mark">${icon("emoji_events")}</span><strong>بنجهز منصة الترتيب...</strong></div></section>`;
  }

  function profileHref(student) {
    return `#profile/${encodeURIComponent(student.id)}`;
  }

  function statsText(student) {
    return `${e(student.likes)} لايك · ${e(student.reviews)} مراجعة · ${e(student.acceptedReportCount)} بلاغ مقبول`;
  }

  function podiumStudent(student) {
    const rank = Number(student.rank);
    return `
      <article class="leaderboard-podium leaderboard-podium--${rank}" aria-label="${places[rank]}: ${e(student.fullName)}، ${e(student.score)} نقطة">
        <span class="leaderboard-podium__medal" aria-hidden="true">${medals[rank]}</span>
        <div class="leaderboard-podium__cube">
          <div class="leaderboard-podium__face">
            <span class="leaderboard-podium__rank">${rank}</span>
            <span class="leaderboard-podium__place">${places[rank]}</span>
            <a class="leaderboard-podium__name" href="${profileHref(student)}">${e(student.fullName)}</a>
            <span class="leaderboard-podium__score"><strong>${e(student.score)}</strong> نقطة</span>
            <span class="leaderboard-podium__stats">${statsText(student)}</span>
          </div>
          <span class="leaderboard-podium__side" aria-hidden="true"></span>
          <span class="leaderboard-podium__top" aria-hidden="true"></span>
        </div>
      </article>`;
  }

  function leaderboardRow(student) {
    return `
      <li class="leaderboard-list__row">
        <span class="leaderboard-list__rank" aria-label="المركز ${e(student.rank)}">${e(student.rank)}</span>
        <div class="leaderboard-list__person">
          <a class="leaderboard-list__name" href="${profileHref(student)}">${e(student.fullName)}</a>
          <p>${statsText(student)}</p>
        </div>
        <span class="leaderboard-list__score"><strong>${e(student.score)}</strong><small>نقطة</small></span>
      </li>`;
  }

  function leaderboardContent(data, selected) {
    const items = Array.isArray(data?.items) ? data.items : [];
    const topThree = [2, 1, 3].map((rank) => items.find((student) => Number(student.rank) === rank)).filter(Boolean);
    const remaining = items.filter((student) => Number(student.rank) >= 4 && Number(student.rank) <= 10);

    return `
      <header class="leaderboard-header">
        <div class="leaderboard-header__copy">
          <span class="leaderboard-eyebrow">${icon("workspace_premium")} لوحة الشرف</span>
          <h1>أفضل 10 مساهمين</h1>
          <p>تقدير لكل طالب بيشارك المعرفة ويساعد مجتمع CourseHub يكبر.</p>
        </div>
        <div class="leaderboard-scope" role="group" aria-label="نطاق الترتيب">
          <button class="${selected === "global" ? "is-active" : ""}" data-scope="global" aria-pressed="${selected === "global"}">${icon("public")} كل الموقع</button>
          <button class="${selected === "cohort" ? "is-active" : ""}" data-scope="cohort" aria-pressed="${selected === "cohort"}" ${store.getCurrentUser()?.id ? "" : "disabled"}>${icon("groups")} دفعتي</button>
        </div>
      </header>
      <div class="leaderboard-scoring-note">${icon("stars")}<span>كل لايك أو مراجعة مكتوبة بنقطة، والبلاغ المقبول على ملفك بيخصم 3 نقط. التفاعل على ملفاتك مش بيتحسب.</span></div>
      ${items.length ? `
        ${topThree.length ? `<section class="leaderboard-podium-section" aria-labelledby="leaderboard-podium-title">
          <div class="leaderboard-section-heading"><span>${icon("emoji_events")}</span><div><h2 id="leaderboard-podium-title">أبطال المنصة</h2><p>أعلى المساهمين في الترتيب</p></div></div>
          <div class="leaderboard-stage">${topThree.map(podiumStudent).join("")}</div>
        </section>` : ""}
        ${remaining.length ? `<section class="leaderboard-rest" aria-labelledby="leaderboard-rest-title">
          <div class="leaderboard-section-heading leaderboard-section-heading--rest"><span>${icon("leaderboard")}</span><div><h2 id="leaderboard-rest-title">المراكز من 4 إلى 10</h2><p>مساهمات بتصنع فرق في مجتمعنا</p></div></div>
          <ol class="leaderboard-list">${remaining.map(leaderboardRow).join("")}</ol>
        </section>` : ""}
      ` : `<div class="leaderboard-empty"><span>${icon("emoji_events")}</span><h2>لسه مفيش مساهمين في الترتيب ده</h2><p>ابدأ شارك ملفات مفيدة وساعد زملاءك عشان يظهر اسمك هنا.</p></div>`}`;
  }

  async function load(host, selected) {
    scope = selected;
    host.innerHTML = `<div class="leaderboard-loading"><span class="leaderboard-loading__mark">${icon("emoji_events")}</span><strong>بنجهز منصة الترتيب...</strong></div>`;
    try {
      const data = await api.request(`/api/leaderboard?scope=${selected}`, { omitAuth: selected === "global" });
      if (!host.isConnected) return;
      host.innerHTML = leaderboardContent(data, selected);
      host.querySelectorAll("[data-scope]").forEach((button) => {
        button.onclick = () => load(host, button.dataset.scope);
      });
    } catch (error) {
      if (!host.isConnected) return;
      host.innerHTML = `<div class="leaderboard-error"><span>${icon("cloud_off")}</span><p>${e(error.message || "تعذر تحميل الترتيب.")}</p>
        <button class="btn2" data-retry>${icon("refresh")} إعادة المحاولة</button><button class="btn2" data-global>ترتيب الموقع</button></div>`;
      host.querySelector("[data-retry]").onclick = () => load(host, selected);
      host.querySelector("[data-global]").onclick = () => load(host, "global");
    }
  }
  return { render };
})();
