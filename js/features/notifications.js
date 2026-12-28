window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.notifications = (() => {
  const { api, store, utils } = window.CourseHub;
  const { escapeHtml: e, icon } = utils;
  let unreadCount = 0;
  let pollTimer = null;
  let currentPage = 1;

  function paintBadge() {
    document.querySelectorAll("[data-notification-badge]").forEach((badge) => {
      badge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
      badge.hidden = unreadCount <= 0;
      badge.setAttribute("aria-label", `${unreadCount} \u0646\u0648\u062a\u064a\u0641\u064a\u0643\u064a\u0634\u0646 \u063a\u064a\u0631 \u0645\u0642\u0631\u0648\u0621`);
    });
  }

  async function refreshSummary() {
    if (!store.getCurrentUser()?.id || store.isGuest()) {
      unreadCount = 0;
      paintBadge();
      return;
    }
    try {
      const data = await api.listNotifications(1, 1);
      unreadCount = Number(data.unreadCount || 0);
      paintBadge();
    } catch (_) {
      // Notifications can be refreshed the next time the app is online.
    }
  }

  async function loadPage(host, page = 1) {
    if (!host?.isConnected) return;
    currentPage = Math.max(1, page);
    host.innerHTML = `<div class="notification-center__loading">\u062c\u0627\u0631\u064a \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a...</div>`;
    try {
      const data = await api.listNotifications(currentPage, 30);
      unreadCount = Number(data.unreadCount || 0);
      paintBadge();
      if (!host.isConnected) return;
      host.innerHTML = `
        <header class="notification-center__header">
          <div><h1 class="text-2xl font-bold">\u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a</h1><p class="text-mu mt-1">\u0622\u062e\u0631 \u0627\u0644\u062a\u062d\u062f\u064a\u062b\u0627\u062a \u0627\u0644\u0645\u0647\u0645\u0629 \u0644\u062d\u0633\u0627\u0628\u0643.</p></div>
          ${unreadCount ? `<button type="button" class="btn2" data-mark-all>\u0627\u0639\u0644\u0645 \u0643\u0644\u0647\u0627 \u0645\u0642\u0631\u0648\u0621\u0629</button>` : ""}
        </header>
        ${data.items?.length ? `<div class="notification-center__list">${data.items.map((item) => `
          <article class="notification-item ${item.readAtUtc ? "" : "is-unread"}">
            <span class="notification-item__icon" aria-hidden="true">${icon(item.kind === "Release" ? "system_update" : item.kind === "ResourceFeedback" ? "favorite" : item.kind === "ResourceQuestion" ? "help" : item.kind === "QuestionAnswer" ? "forum" : item.kind === "ResourceReport" ? "report" : "task_alt")}</span>
            <div class="notification-item__body">
              <div class="flex flex-wrap items-center gap-2"><h2 class="font-bold">${e(item.title)}</h2>${item.readAtUtc ? "" : `<span class="tag tag--blue">\u062c\u062f\u064a\u062f</span>`}</div>
              <p class="text-mu mt-1">${e(item.message)}</p>
              ${item.actorName ? `<p class="text-xs text-mu mt-2">\u0645\u0646: ${item.actorId ? `<a class="text-p underline" href="#profile/${encodeURIComponent(item.actorId)}">${e(item.actorName)}</a>` : e(item.actorName)}</p>` : ""}
              <time class="notification-item__time" datetime="${e(item.createdAtUtc)}">${e(new Date(item.createdAtUtc).toLocaleString("ar-EG"))}</time>
            </div>
            ${item.link ? `<a class="btn2 notification-item__open" href="${e(item.link)}" data-notification-open="${e(item.id)}">\u0641\u062a\u062d</a>` : ""}
          </article>`).join("")}</div>` : `<div class="notification-center__empty">${icon("notifications_none")}<p>\u0645\u0641\u064a\u0634 \u062a\u0646\u0628\u064a\u0647\u0627\u062a \u062d\u0627\u0644\u064a\u0627\u064b.</p></div>`}
        ${data.totalPages > 1 ? `<nav class="flex items-center justify-center gap-3 mt-5" aria-label="\u0635\u0641\u062d\u0627\u062a \u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a"><button class="btn2" type="button" data-page="${currentPage - 1}" ${currentPage <= 1 ? "disabled" : ""}>\u0627\u0644\u0633\u0627\u0628\u0642</button><span>${currentPage} / ${data.totalPages}</span><button class="btn2" type="button" data-page="${currentPage + 1}" ${currentPage >= data.totalPages ? "disabled" : ""}>\u0627\u0644\u062a\u0627\u0644\u064a</button></nav>` : ""}`;
      host.querySelector("[data-mark-all]")?.addEventListener("click", async (event) => {
        event.currentTarget.disabled = true;
        try { await api.markAllNotificationsRead(); await refreshSummary(); await loadPage(host, currentPage); }
        catch (error) { utils.toast(error.message || "\u0645\u0642\u062f\u0631\u0646\u0627\u0634 \u0646\u0639\u0644\u0645 \u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a", "err"); }
      });
      host.querySelectorAll("[data-notification-open]").forEach((link) => link.addEventListener("click", async (event) => {
        const id = event.currentTarget.dataset.notificationOpen;
        try { await api.markNotificationRead(id); } catch (_) {}
        await refreshSummary();
      }));
      host.querySelectorAll("[data-page]").forEach((button) => button.addEventListener("click", () => loadPage(host, Number(button.dataset.page))));
    } catch (error) {
      if (host.isConnected) host.innerHTML = `<div class="notification-center__empty">${e(error.message || "\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a.")}</div>`;
    }
  }

  function render() {
    if (!store.getCurrentUser()?.id || store.isGuest()) return `<section class="card text-center py-10"><p>\u0633\u062c\u0651\u0644 \u062f\u062e\u0648\u0644\u0643 \u0639\u0634\u0627\u0646 \u062a\u0634\u0648\u0641 \u062a\u0646\u0628\u064a\u0647\u0627\u062a\u0643.</p><a href="#auth" class="btn mt-4">\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062f\u062e\u0648\u0644</a></section>`;
    queueMicrotask(() => loadPage(document.getElementById("notification-center"), 1));
    return `<section id="notification-center" class="card notification-center" aria-live="polite"></section>`;
  }

  function start() {
    if (pollTimer) clearInterval(pollTimer);
    refreshSummary();
    pollTimer = setInterval(() => { if (document.visibilityState === "visible") refreshSummary(); }, 45000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refreshSummary(); });
    window.addEventListener("coursehub:accountchange", refreshSummary);
  }

  return { render, start, refreshSummary, getUnreadCount: () => unreadCount };
})();
