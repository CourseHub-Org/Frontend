window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.notifications = (() => {
  const { api, store, utils } = window.CourseHub;
  const { escapeHtml: e, icon } = utils;
  let unreadCount = 0;
  let pollTimer = null;
  let currentPage = 1;
  let popover = null;
  let trigger = null;
  let popupRequest = 0;
  let centerObserver = null;
  const expandedPopupItems = new Set();

  let previewReadAll = false;
  const previewRead = new Set();
  const previewItems = () => [
    { id: "preview-1", kind: "ResourceQuestion", title: "سؤال جديد على ملفك", message: "فيه سؤال جديد على ملخص قواعد البيانات.", createdAtUtc: new Date(Date.now() - 8 * 60000).toISOString() },
    { id: "preview-2", kind: "ResourceFeedback", title: "تفاعل جديد", message: "أحد زملائك تفاعل مع الملف اللي رفعته.", createdAtUtc: new Date(Date.now() - 60 * 60000).toISOString() },
    { id: "preview-3", kind: "Release", title: "تحديث CourseHub", message: "اتضافت تحسينات جديدة لمكتبة الملفات.", createdAtUtc: new Date(Date.now() - 86400000).toISOString(), readAtUtc: "preview" },
    ...Array.from({ length: 8 }, (_, index) => ({
      id: `preview-${index + 4}`,
      kind: ["QuestionAnswer", "ResourceFeedback", "ResourceReport", "Release"][index % 4],
      title: ["إجابة جديدة على سؤالك", "إعجاب بملفك", "تحديث حالة البلاغ", "تحديث المكتبة"][index % 4],
      message: "فيه تحديث جديد يخص نشاطك على CourseHub.",
      createdAtUtc: new Date(Date.now() - (index + 2) * 86400000).toISOString(), readAtUtc: "preview",
    })),
  ].map(item => previewReadAll || previewRead.has(item.id) ? { ...item, readAtUtc: "preview" } : item);
  const isPreview = () => Boolean(window.CourseHub.data?.isLocalPreview);
  const notificationIcon = kind => ({ Release: "system_update", ResourceFeedback: "favorite", ResourceQuestion: "help", QuestionAnswer: "forum", ResourceReport: "report", ProfileChange: "manage_accounts" })[kind] || "task_alt";
  const notificationKind = kind => ["Release", "ResourceFeedback", "ResourceQuestion", "QuestionAnswer", "ResourceReport", "ProfileChange"].includes(kind) ? kind : "Other";

  function closePopover(restoreFocus = false) {
    if (!popover) return;
    popupRequest++;
    popover.remove();
    popover = null;
    expandedPopupItems.clear();
    trigger?.setAttribute("aria-expanded", "false");
    if (restoreFocus && trigger?.isConnected) trigger.focus();
    trigger = null;
  }

  function positionPopover() {
    if (!popover || !trigger?.isConnected) return closePopover();
    const rect = trigger.getBoundingClientRect();
    const width = popover.getBoundingClientRect().width;
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12));
    const top = Math.max(8, Math.min(rect.bottom - 3, Math.max(8, window.innerHeight - 170)));
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
    popover.style.maxHeight = `min(var(--notification-max-height), ${Math.max(100, window.innerHeight - top - 12)}px)`;
  }

  function renderPopoverItems(items, afterRender) {
    const list = popover?.querySelector("[data-popup-list]");
    if (!list) return;
    const scrollTop = list.scrollTop;
    list.innerHTML = items.length ? items.map(item => {
      const message = String(item.message || "");
      const long = message.length > 140 || /\n/.test(message);
      const expanded = long && expandedPopupItems.has(String(item.id));
      return `<div class="notification-popover__entry">
      <button type="button" class="notification-popover__item notification-kind--${notificationKind(item.kind)} ${item.readAtUtc ? "" : "is-unread"}" data-popup-item="${e(item.id)}">
        <span class="notification-popover__icon" aria-hidden="true">${icon(notificationIcon(item.kind))}</span>
        <span class="notification-popover__copy"><strong>${e(item.title)}</strong><span data-popup-preview ${expanded ? "hidden" : ""}>${e(long ? message.slice(0, 140) + "…" : message)}</span><time>${e(formatUtcDate(item.createdAtUtc))}</time></span>
        ${item.readAtUtc ? "" : '<span class="notification-popover__dot" aria-label="غير مقروء"></span>'}
      </button>
      ${long ? `<div class="notification-popover__detail" data-popup-detail ${expanded ? "" : "hidden"}>${formatMessage(message).html}</div>
      <button type="button" class="notification-popover__read-more" data-popup-expand="${e(item.id)}" aria-expanded="${expanded}">${expanded ? "عرض أقل" : "قراءة المزيد"}</button>` : ""}</div>`;
    }).join("") : `<div class="notification-popover__empty">${icon("notifications_none")}<span>مفيش إشعارات حاليًا</span></div>`;
    list.querySelectorAll("[data-popup-expand]").forEach(button => button.addEventListener("click", () => {
      const entry = button.closest(".notification-popover__entry");
      const detail = entry.querySelector("[data-popup-detail]");
      const preview = entry.querySelector("[data-popup-preview]");
      const expanded = button.getAttribute("aria-expanded") !== "true";
      if (expanded) expandedPopupItems.add(button.dataset.popupExpand);
      else expandedPopupItems.delete(button.dataset.popupExpand);
      detail.hidden = !expanded;
      preview.hidden = expanded;
      button.setAttribute("aria-expanded", String(expanded));
      button.textContent = expanded ? "عرض أقل" : "قراءة المزيد";
      if (expanded) {
        const bounds = list.getBoundingClientRect();
        const detailBounds = detail.getBoundingClientRect();
        if (detailBounds.bottom > bounds.bottom) list.scrollTop += detailBounds.top - bounds.top - 8;
      }
    }));
    list.querySelectorAll("[data-popup-item]").forEach((button, index) => button.addEventListener("click", async () => {
      const item = items[index];
      if (!item.readAtUtc && !isPreview()) {
        try { await api.markNotificationRead(item.id); } catch (error) { utils.toast(error.message || "تعذر تحديث الإشعار", "err"); return; }
        await refreshSummary();
      }
      if (item.link && /^(#|\/(?!\/))/.test(item.link)) {
        closePopover();
        location.href = item.link;
      } else {
        item.readAtUtc = item.readAtUtc || "read";
        if (isPreview()) {
          previewRead.add(item.id);
          unreadCount = previewItems().filter(entry => !entry.readAtUtc).length;
        }
        paintBadge();
        renderPopoverItems(items, afterRender);
      }
    }));
    afterRender?.();
    list.scrollTop = scrollTop;
  }

  async function openPopover(button) {
    if (trigger === button) return closePopover(true);
    closePopover();
    trigger = button;
    trigger.setAttribute("aria-expanded", "true");
    popover = document.createElement("section");
    popover.className = "notification-popover";
    popover.dir = "rtl";
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", "الإشعارات");
    popover.innerHTML = `<header class="notification-popover__header"><div><strong>الإشعارات</strong><small>آخر التحديثات عندك</small></div><button type="button" class="notification-popover__close" aria-label="إغلاق">${icon("close")}</button></header>
      <div class="notification-popover__list" data-popup-list><div class="notification-popover__empty">جارٍ تحميل الإشعارات…</div></div>
      <footer class="notification-popover__footer"><button type="button" data-popup-read-all>تحديد الكل كمقروء</button><a href="#notifications">كل الإشعارات ${icon("chevron_left")}</a></footer>`;
    document.body.append(popover);
    positionPopover();
    popover.querySelector(".notification-popover__close").addEventListener("click", () => closePopover(true));
    popover.querySelector('a[href="#notifications"]').addEventListener("click", () => closePopover());
    popover.querySelector(".notification-popover__close").focus();
    const request = ++popupRequest;
    const readAll = popover.querySelector("[data-popup-read-all]");
    readAll.disabled = true;
    readAll.addEventListener("click", async () => {
      readAll.disabled = true;
      try {
        if (!isPreview()) { await api.markAllNotificationsRead(); await refreshSummary(); }
        else previewReadAll = true;
        if (request !== popupRequest) return;
        if (isPreview()) { unreadCount = 0; paintBadge(); }
        items = items.map(item => ({ ...item, readAtUtc: item.readAtUtc || "read" }));
        renderList();
      } catch (error) { utils.toast(error.message || "تعذر تحديث الإشعارات", "err"); }
      finally { readAll.disabled = false; }
    });
    let items = [];
    let page = 1;
    let totalPages = 1;
    let loadingMore = false;
    const pageSize = 8;
    const list = popover.querySelector("[data-popup-list]");
    function renderList() {
      if (request !== popupRequest) return;
      renderPopoverItems(items, () => {
        if (page >= totalPages) return;
        const more = document.createElement("button");
        more.type = "button";
        more.className = "notification-popover__more";
        more.textContent = "تحميل المزيد";
        more.addEventListener("click", loadMore);
        list.append(more);
      });
    }
    async function loadMore() {
      if (loadingMore || page >= totalPages || request !== popupRequest) return;
      loadingMore = true;
      const more = list.querySelector(".notification-popover__more");
      if (more) { more.disabled = true; more.textContent = "جارٍ التحميل…"; }
      try {
        const result = isPreview()
          ? { items: previewItems().slice(page * pageSize, (page + 1) * pageSize), totalPages }
          : await api.listNotifications(page + 1, pageSize);
        if (request !== popupRequest) return;
        items.push(...(result.items || []));
        page++;
        if (Number.isFinite(Number(result.totalPages))) totalPages = Number(result.totalPages);
        else totalPages = (result.items || []).length < pageSize ? page : page + 1;
        renderList();
      } catch (_) {
        if (more) { more.disabled = false; more.textContent = "تعذر التحميل، حاول تاني"; }
      } finally { loadingMore = false; }
    }
    list.addEventListener("scroll", () => {
      if (list.scrollHeight - list.scrollTop - list.clientHeight < 70) loadMore();
    }, { passive: true });
    try {
      if (isPreview()) {
        const all = previewItems();
        totalPages = Math.ceil(all.length / pageSize);
        items = all.slice(0, pageSize);
      }
      else if (!store.getCurrentUser()?.id || store.isGuest()) {
        popover.querySelector("[data-popup-list]").innerHTML = `<div class="notification-popover__empty"><span>سجّل الدخول لعرض إشعاراتك</span><a href="#auth">تسجيل الدخول</a></div>`;
        return;
      } else {
        const result = await api.listNotifications(1, pageSize);
        items = result.items || [];
        totalPages = Number(result.totalPages) || (items.length === pageSize ? 2 : 1);
      }
      if (request !== popupRequest) return;
      renderList();
      readAll.disabled = !items.some(item => !item.readAtUtc);
    } catch (_) {
      if (request === popupRequest) popover.querySelector("[data-popup-list]").innerHTML = `<div class="notification-popover__empty">تعذر تحميل الإشعارات. اقفل النافذة وافتحها للمحاولة.</div>`;
    }
  }

  document.addEventListener("click", event => {
    const bell = event.target.closest?.(".notification-bell");
    if (bell) { event.preventDefault(); openPopover(bell); return; }
    if (popover && !popover.contains(event.target)) closePopover();
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && popover) closePopover(true); });
  window.addEventListener("resize", positionPopover);
  window.addEventListener("hashchange", () => {
    closePopover();
    centerObserver?.disconnect();
    centerObserver = null;
  });
  document.addEventListener("DOMContentLoaded", () => {
    if (isPreview()) { unreadCount = previewItems().filter(item => !item.readAtUtc).length; paintBadge(); }
  });

  function paintBadge() {
    document.querySelectorAll("[data-notification-badge]").forEach((badge) => {
      badge.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
      badge.hidden = unreadCount <= 0;
      badge.setAttribute("aria-label", `${unreadCount} \u0646\u0648\u062a\u064a\u0641\u064a\u0643\u064a\u0634\u0646 \u063a\u064a\u0631 \u0645\u0642\u0631\u0648\u0621`);
    });
  }

  function formatMessage(message) {
    const text = String(message || "").replace(/\r\n?/g, "\n").trim();
    if (!text) return { html: "", expandable: false };
    let lines = text.split("\n");
    if (lines.length === 1 && (text.match(/(?:^|\s)-\s+/g) || []).length > 1) {
      lines = text.replace(/^\s*-\s*/, "").split(/\s+-\s+/).map((line) => `- ${line}`);
    }

    const blocks = [];
    let listType = "";
    let listItems = [];
    let listStart = 1;
    const flushList = () => {
      if (!listItems.length) return;
      const tag = listType === "ordered" ? "ol" : "ul";
      const start = listType === "ordered" && listStart !== 1 ? ` start="${listStart}"` : "";
      blocks.push(`<${tag}${start}>${listItems.map((item) => `<li dir="auto">${e(item)}</li>`).join("")}</${tag}>`);
      listType = "";
      listItems = [];
      listStart = 1;
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        flushList();
        blocks.push('<p class="notification-item__spacer" aria-hidden="true"></p>');
        continue;
      }
      const bullet = line.match(/^(?:[-*•●◦▪])\s+(.+)$/);
      const ordered = line.match(/^(\d+)[.)]\s+(.+)$/);
      if (bullet || ordered) {
        const nextType = bullet ? "unordered" : "ordered";
        if (listType !== nextType) flushList();
        if (!listType) {
          listType = nextType;
          listStart = ordered ? Number(ordered[1]) : 1;
        }
        listItems.push(bullet ? bullet[1] : ordered[2]);
        continue;
      }
      flushList();
      blocks.push(`<p dir="auto">${e(line)}</p>`);
    }
    flushList();
    return { html: blocks.join(""), expandable: text.length > 220 || lines.length > 4 };
  }

  function formatUtcDate(value) {
    const raw = String(value || "");
    if (!raw) return "";
    const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
    const iso = hasTimezone ? raw : `${raw.replace(" ", "T")}Z`;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? utils.englishDigits(raw) : utils.formatDateTime(date);
  }

  function notificationDay(value, now = new Date()) {
    const raw = String(value || "");
    const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : raw ? raw.replace(" ", "T") + "Z" : NaN);
    if (Number.isNaN(date.getTime())) return "older";
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(start);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date >= start) return "today";
    if (date >= yesterday) return "yesterday";
    return "older";
  }

  function notificationCard(item) {
    const message = formatMessage(item.message);
    const kind = notificationKind(item.kind);
    return `<article class="notification-item notification-item--${kind} notification-kind--${kind} ${item.readAtUtc ? "" : "is-unread"}">
      <span class="notification-item__icon" aria-hidden="true">${icon(notificationIcon(kind))}</span>
      <div class="notification-item__body">
        <div class="notification-item__heading"><h3>${e(item.title)}</h3>${item.readAtUtc ? "" : '<span class="notification-item__new">جديد</span>'}</div>
        <div class="notification-item__message-wrap"><div class="notification-item__message ${message.expandable ? "is-collapsed" : ""}">${message.html}</div>
          ${message.expandable ? '<button type="button" class="notification-item__read-more" aria-expanded="false">قراءة المزيد</button>' : ""}</div>
        ${item.actorName ? `<p class="notification-item__actor"><span>من</span> ${item.actorId ? `<a href="#profile/${encodeURIComponent(item.actorId)}">${e(item.actorName)}</a>` : `<strong>${e(item.actorName)}</strong>`}</p>` : ""}
        <time class="notification-item__time" datetime="${e(item.createdAtUtc)}">${icon("schedule")} ${e(formatUtcDate(item.createdAtUtc))}</time>
      </div>
      ${item.link ? `<a class="btn2 notification-item__open" href="${e(item.link)}" data-notification-open="${e(item.id)}">فتح ${icon("chevron_left")}</a>` : ""}
    </article>`;
  }

  function centerGroups(items) {
    const groups = { today: [], yesterday: [], older: [] };
    for (const item of items) groups[notificationDay(item.createdAtUtc)].push(item);
    const names = { today: "اليوم", yesterday: "أمس", older: "الأقدم" };
    return Object.entries(groups).filter(([, entries]) => entries.length).map(([key, entries]) =>
      `<section class="notification-group" aria-label="${names[key]}">
        <div class="notification-group__heading"><h2>${names[key]}</h2><span>${entries.length}</span></div>
        <div class="notification-center__list">${entries.map(notificationCard).join("")}</div>
      </section>`
    ).join("");
  }

  function animateCenter(host) {
    centerObserver?.disconnect();
    centerObserver = null;
    if (typeof IntersectionObserver !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const cards = [...host.querySelectorAll(".notification-item")];
    centerObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("will-reveal");
        entry.target.classList.add("is-revealed");
        centerObserver?.unobserve(entry.target);
      }
    }, { threshold: .08 });
    cards.forEach((card, index) => {
      card.style.setProperty("--notification-delay", `${Math.min(index % 6, 5) * 65}ms`);
      card.classList.add("will-reveal");
      centerObserver.observe(card);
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
      const data = isPreview()
        ? { items: previewItems(), unreadCount, totalPages: 1 }
        : await api.listNotifications(currentPage, 30);
      unreadCount = Number(data.unreadCount || 0);
      paintBadge();
      if (!host.isConnected) return;
      host.innerHTML = `
        <header class="notification-center__header">
          <div class="notification-center__intro">
            <div><div class="notification-center__eyebrow"><span></span> صندوق المتابعة</div>
            <div class="notification-center__title"><h1>مركز الإشعارات</h1></div>
            <p>تابع تحديثات حسابك وآخر التفاعلات في مكان واحد.</p></div>
          </div>
          <div class="notification-center__actions">${unreadCount ? `<span class="notification-center__count"><span></span>${e(unreadCount)} غير مقروء</span><button type="button" class="btn2 notification-center__mark-all" data-mark-all>${icon("done_all")} تحديد الكل كمقروء</button>` : ""}</div>
        </header>
        <div class="notification-center__layout">
        <div class="notification-center__feed">
        ${data.items?.length ? centerGroups(data.items) : `<div class="notification-center__empty">${icon("notifications_none")}<p>مفيش إشعارات حاليًا.</p></div>`}
        ${data.totalPages > 1 ? `<nav class="flex items-center justify-center gap-3 mt-5" aria-label="\u0635\u0641\u062d\u0627\u062a \u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a"><button class="btn2" type="button" data-page="${currentPage - 1}" ${currentPage <= 1 ? "disabled" : ""}>\u0627\u0644\u0633\u0627\u0628\u0642</button><span>${currentPage} / ${data.totalPages}</span><button class="btn2" type="button" data-page="${currentPage + 1}" ${currentPage >= data.totalPages ? "disabled" : ""}>\u0627\u0644\u062a\u0627\u0644\u064a</button></nav>` : ""}
        </div>
        </div>`;
      animateCenter(host);
      host.querySelector("[data-mark-all]")?.addEventListener("click", async (event) => {
        event.currentTarget.disabled = true;
        try {
          if (isPreview()) { previewReadAll = true; unreadCount = 0; paintBadge(); }
          else { await api.markAllNotificationsRead(); await refreshSummary(); }
          await loadPage(host, currentPage);
        }
        catch (error) { utils.toast(error.message || "\u0645\u0642\u062f\u0631\u0646\u0627\u0634 \u0646\u0639\u0644\u0645 \u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a", "err"); }
      });
      host.querySelectorAll("[data-notification-open]").forEach((link) => link.addEventListener("click", async (event) => {
        const id = event.currentTarget.dataset.notificationOpen;
        try { await api.markNotificationRead(id); } catch (_) {}
        await refreshSummary();
      }));
      host.querySelectorAll(".notification-item__read-more").forEach((button) => button.addEventListener("click", (event) => {
        const control = event.currentTarget;
        const message = control.closest(".notification-item__message-wrap")?.querySelector(".notification-item__message");
        const expanded = control.getAttribute("aria-expanded") !== "true";
        message?.classList.toggle("is-collapsed", !expanded);
        control.setAttribute("aria-expanded", String(expanded));
        control.textContent = expanded ? "\u0639\u0631\u0636 \u0623\u0642\u0644" : "\u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0645\u0632\u064a\u062f";
      }));
      host.querySelectorAll("[data-page]").forEach((button) => button.addEventListener("click", () => loadPage(host, Number(button.dataset.page))));
    } catch (error) {
      if (host.isConnected) host.innerHTML = `<div class="notification-center__empty">${e(error.message || "\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u062a\u0646\u0628\u064a\u0647\u0627\u062a.")}</div>`;
    }
  }

  function render() {
    if (!isPreview() && (!store.getCurrentUser()?.id || store.isGuest())) return `<section class="card text-center py-10"><p>\u0633\u062c\u0651\u0644 \u062f\u062e\u0648\u0644\u0643 \u0639\u0634\u0627\u0646 \u062a\u0634\u0648\u0641 \u062a\u0646\u0628\u064a\u0647\u0627\u062a\u0643.</p><a href="#auth" class="btn mt-4">\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062f\u062e\u0648\u0644</a></section>`;
    queueMicrotask(() => loadPage(document.getElementById("notification-center"), 1));
    return `<section id="notification-center" class="notification-center" aria-live="polite"></section>`;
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
