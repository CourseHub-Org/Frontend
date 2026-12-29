window.CourseHub = window.CourseHub || {};
window.CourseHub.leaderboard = (() => {
  const { api, store, utils } = window.CourseHub;
  const { escapeHtml: e, icon } = utils;
  let scope = "global";
  const places = { 1: "المركز الأول", 2: "المركز الثاني", 3: "المركز الثالث" };

  function render() {
    queueMicrotask(() => {
      const host = document.getElementById("leaderboard");
      if (host) load(host, scope);
    });
    return `<section id="leaderboard" class="leaderboard-shell"><div class="leaderboard-loading"><span class="leaderboard-loading__mark">${icon("emoji_events")}</span><strong>بنجهز منصة الترتيب...</strong></div></section>`;
  }

  function profileHref(student) {
    return `#profile/${encodeURIComponent(window.CourseHub.roleBadges.personId(student))}`;
  }

  function statsText(student) {
    return `${e(student.likes)} لايك · ${e(student.reviews)} مراجعة · ${e(student.acceptedReportCount)} بلاغ مقبول`;
  }

  function podiumStudent(student) {
    const rank = Number(student.rank);
    const initials = Array.from(String(student.fullName || "").trim())[0] || "";
    return `
      <article class="leaderboard-podium leaderboard-podium--${rank}" aria-label="${places[rank]}: ${e(student.fullName)}، ${e(student.score)} نقطة">
        <div class="leaderboard-podium__card">
          <span class="leaderboard-podium__medal" aria-hidden="true">${icon(rank === 1 ? "workspace_premium" : "military_tech")}</span>
          <span class="leaderboard-podium__avatar" aria-hidden="true">${e(initials)}
            ${rank === 1 ? `<svg class="leaderboard-podium__crown" viewBox="0 0 64 36" aria-hidden="true">
              <defs><linearGradient id="podium-crown-gold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff2b1"/><stop offset=".55" stop-color="#ffc64d"/><stop offset="1" stop-color="#d88a18"/></linearGradient></defs>
              <path d="M8 12 20 22 32 5 44 22 56 12 51 30H13Z" fill="url(#podium-crown-gold)" stroke="#ffe9a0" stroke-width="2" stroke-linejoin="round"/>
              <path d="M14 31H50" stroke="#ffc64d" stroke-width="4" stroke-linecap="round"/>
              <g fill="#fff2b1"><circle cx="8" cy="10" r="3"/><circle cx="32" cy="4" r="3"/><circle cx="56" cy="10" r="3"/></g>
            </svg>` : ""}
          </span>
          <span class="leaderboard-podium__place">${places[rank]}</span>
            <a class="leaderboard-podium__name" href="${profileHref(student)}">${e(student.fullName)} ${window.CourseHub.roleBadges.badge(student)}</a>
            <span class="leaderboard-podium__score">${icon("stars")} <strong>${e(student.score)}</strong> نقطة</span>
            <span class="leaderboard-podium__stats">${statsText(student)}</span>
        </div>
        <div class="leaderboard-podium__base" aria-hidden="true"><span>${rank}</span></div>
      </article>`;
  }

  function leaderboardRow(student, maxScore) {
    const initial = Array.from(String(student.fullName || "").trim())[0] || "";
    const progress = maxScore > 0 ? Math.max(0, Math.min(100, Number(student.score) / maxScore * 100)) : 0;
    return `
      <li class="leaderboard-list__row">
        <span class="leaderboard-list__rank" aria-label="المركز ${e(student.rank)}">${e(student.rank)}</span>
        <span class="leaderboard-list__avatar" aria-hidden="true">${e(initial)}</span>
        <div class="leaderboard-list__person">
          <a class="leaderboard-list__name" href="${profileHref(student)}">${e(student.fullName)} ${window.CourseHub.roleBadges.badge(student)}</a>
          <p>${statsText(student)}</p>
          <span class="leaderboard-list__meter" aria-hidden="true"><span style="width:${progress}%"></span></span>
        </div>
        <span class="leaderboard-list__score"><strong>${e(student.score)}</strong><small>نقطة</small></span>
      </li>`;
  }

  function leaderboardContent(data, selected) {
    const items = Array.isArray(data?.items) ? data.items : [];
    const topThree = [2, 1, 3].map((rank) => items.find((student) => Number(student.rank) === rank)).filter(Boolean);
    const remaining = items.filter((student) => Number(student.rank) >= 4 && Number(student.rank) <= 10);
    const maxScore = Math.max(0, ...items.map((student) => Number(student.score) || 0));

    return `
      <header class="leaderboard-header">
        <div class="leaderboard-header__copy">
          <span class="leaderboard-eyebrow">${icon("workspace_premium")} لوحة الشرف</span>
          <h1>أفضل 10 مساهمين</h1>
          <p>تقدير لكل طالب بيشارك المعرفة ويساعد مجتمع CourseHub يكبر.</p>
          ${items.length ? `<div class="leaderboard-header__highlights">
            <span>${icon("groups")} <strong>${items.length}</strong> مساهم في القائمة</span>
            <span>${icon("stars")} أعلى نتيجة <strong>${e(maxScore)}</strong> نقطة</span>
          </div>` : ""}
        </div>
        <svg class="leaderboard-header__art" viewBox="0 0 180 130" aria-hidden="true">
          <defs>
            <linearGradient id="leader-trophy-gold" x1="0" y1="0" x2="1" y2="1">
              <stop stop-color="#fff2b1"/><stop offset=".55" stop-color="#ffc64d"/><stop offset="1" stop-color="#d88a18"/>
            </linearGradient>
            <linearGradient id="leader-trophy-base" x1="0" y1="0" x2="1" y2="1">
              <stop stop-color="#42b8ff"/><stop offset="1" stop-color="#0759c7"/>
            </linearGradient>
          </defs>
          <g fill="none" stroke="#8ed6ff" opacity=".4">
            <ellipse cx="90" cy="112" rx="61" ry="12"/>
            <ellipse cx="90" cy="112" rx="45" ry="8"/>
          </g>
          <g class="leaderboard-header__trophy">
            <path d="M60 29H43v9c0 15 9 23 23 25M120 29h17v9c0 15-9 23-23 25" fill="none" stroke="#ffc64d" stroke-width="6" stroke-linecap="round"/>
            <path d="M58 21h64l-5 32c-3 18-14 28-27 28S66 71 63 53Z" fill="url(#leader-trophy-gold)" stroke="#ffe8a0" stroke-width="2"/>
            <path d="m90 35 4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1Z" fill="#b87413" opacity=".8"/>
            <path d="M85 79h10v15h-10z" fill="url(#leader-trophy-gold)"/>
            <path d="M73 93h34l5 9H68z" fill="url(#leader-trophy-gold)"/>
            <path d="M62 102h56l5 10H57z" fill="url(#leader-trophy-base)"/>
          </g>
          <g class="leaderboard-header__twinkle" fill="#ffe29a">
            <path d="m31 19 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>
            <path d="m146 47 1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z"/>
            <circle cx="130" cy="14" r="2"/>
          </g>
        </svg>
        <div class="leaderboard-scope" role="group" aria-label="نطاق الترتيب">
          <button class="${selected === "global" ? "is-active" : ""}" data-scope="global" aria-pressed="${selected === "global"}">${icon("public")} كل الموقع</button>
          <button class="${selected === "cohort" ? "is-active" : ""}" data-scope="cohort" aria-pressed="${selected === "cohort"}" ${store.getCurrentUser()?.id || window.CourseHub.data.isLocalPreview ? "" : "disabled"}>${icon("groups")} دفعتي</button>
        </div>
      </header>
      <div class="leaderboard-scoring-note">${icon("stars")}<span>كل لايك أو مراجعة مكتوبة بنقطة، والبلاغ المقبول على ملفك بيخصم 3 نقط. التفاعل على ملفاتك مش بيتحسب.</span></div>
      ${items.length ? `
        ${topThree.length ? `<section class="leaderboard-podium-section" aria-labelledby="leaderboard-podium-title">
          <div class="leaderboard-section-heading"><span>${icon("emoji_events")}</span><div><h2 id="leaderboard-podium-title">أبطال المنصة</h2><p>أعلى المساهمين في الترتيب</p></div></div>
          <div class="leaderboard-stage">
            <div class="leaderboard-stage__label"><span class="leaderboard-stage__pulse"></span> قاعة الأبطال</div>
            <div class="leaderboard-stage__halo" aria-hidden="true"></div>
            <div class="leaderboard-stage__sparks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
            ${topThree.map(podiumStudent).join("")}
          </div>
        </section>` : ""}
        ${remaining.length ? `<section class="leaderboard-rest" aria-labelledby="leaderboard-rest-title">
          <div class="leaderboard-section-heading leaderboard-section-heading--rest"><span>${icon("leaderboard")}</span><div><h2 id="leaderboard-rest-title">المراكز من 4 إلى 10</h2><p>مساهمات بتصنع فرق في مجتمعنا</p></div></div>
          <ol class="leaderboard-list">${remaining.map((student) => leaderboardRow(student, maxScore)).join("")}</ol>
        </section>` : ""}
      ` : `<div class="leaderboard-empty"><span>${icon("emoji_events")}</span><h2>لسه مفيش مساهمين في الترتيب ده</h2><p>ابدأ شارك ملفات مفيدة وساعد زملاءك عشان يظهر اسمك هنا.</p></div>`}`;
  }

  async function load(host, selected) {
    scope = selected;
    host.innerHTML = `<div class="leaderboard-loading"><span class="leaderboard-loading__mark">${icon("emoji_events")}</span><strong>بنجهز منصة الترتيب...</strong></div>`;
    try {
      const data = window.CourseHub.data.isLocalPreview
        ? window.CourseHub.data.previewLeaderboard()
        : await api.request(`/api/leaderboard?scope=${selected}`, { omitAuth: selected === "global" });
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
  return { render, renderContent: leaderboardContent };
})();
