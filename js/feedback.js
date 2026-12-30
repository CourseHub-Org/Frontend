window.CourseHub = window.CourseHub || {};
window.CourseHub.feedback = (() => {
  const { api, store, utils } = window.CourseHub;
  const { escapeHtml: e, icon } = utils;
  const path = id => "/api/resources/" + encodeURIComponent(id) + "/feedback";
  const profileLink = entry => entry.authorId
    ? `<a class="text-p underline" href="#profile/${encodeURIComponent(entry.authorId)}">${e(entry.author)} ${window.CourseHub.roleBadges.badge(entry.authorId)}</a>`
    : e(entry.author);

  function paint(host, id, data) {
    const mine = data.mine || {};
    let stars = mine.stars || null;
    let liked = Boolean(mine.liked);
    const entries = Array.isArray(data.entries) ? data.entries : [];
    const likers = entries.filter(entry => entry.liked);
    const reviews = entries.filter(entry => entry.stars || entry.review);
    const avgText = data.average == null ? "لسه مفيش تقييمات" : `${Number(data.average).toFixed(1)} ★`;

    host.innerHTML = `
      <div class="feedback-header">
        <h2 class="text-xl font-bold">التقييمات والتفاعلات</h2>
        <div class="feedback-summary">
          <span class="feedback-stat">${e(avgText)} · ${data.ratingCount} تقييم</span>
          <span class="feedback-stat feedback-stat--like">${icon("favorite")} ${data.likeCount} إعجاب</span>
        </div>
      </div>

      <div class="feedback-likers-box">
        <div class="feedback-likers-box__title">المعجبون بالملف (${likers.length})</div>
        ${likers.length ? `
          <ul class="feedback-likers-list">
            ${likers.map(entry => `<li>${profileLink(entry)}${entry.isMine ? `<span class="tag">أنت</span>` : ""}</li>`).join("")}
          </ul>` : `<p class="text-mu text-xs">لسه مفيش إعجابات على الملف.</p>`}
      </div>

      ${store.getCurrentUser() ? `
        <form class="feedback-form grid gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="feedback-stars" role="group" aria-label="اختار عدد النجوم">
              ${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" aria-label="${n} نجوم">${icon("star")}</button>`).join("")}
            </div>
            ${data.isOwner ? "" : `<button type="button" class="btn2" data-like>${icon("favorite")} لايك</button>`}
          </div>
          <label>أضف تعليقك وتقييمك <textarea class="input" name="review" maxlength="1000" rows="3" placeholder="اكتب رأيك أو تعليقك في الملف">${e(mine.review || "")}</textarea></label>
          <div class="flex flex-wrap gap-2">
            <button class="btn" type="submit">حفظ التقييم</button>
            ${data.mine ? `<button type="button" class="btn2 btn2--danger" data-remove>مسح تقييمي</button>` : ""}
          </div>
        </form>` : `<button type="button" class="btn2" data-guest-rate>${icon("rate_review")} أضف تقييمًا أو لايك</button>`}

      <div class="feedback-entries-list">
        ${reviews.length ? reviews.map(entry => `
          <article class="feedback-entry">
            <div class="flex flex-wrap items-center justify-between gap-1">
              <strong>${profileLink(entry)}${entry.isMine ? " · أنت" : ""}</strong>
              ${entry.stars ? `<span class="text-xs text-p font-semibold">${entry.stars} / 5 ★</span>` : ""}
            </div>
            ${entry.review ? `<p class="feedback-review">${e(entry.review)}</p>` : ""}
          </article>`).join("") : `<p class="text-mu">لسه مفيش تعليقات على الملف.</p>`}
      </div>`;
    host.querySelector("[data-guest-rate]")?.addEventListener("click", () => window.CourseHub.dialogs.requireLogin("تقيّم الملف أو تعمل لايك"));
    const form = host.querySelector("form");
    if (!form) return;
    function updateChoices() {
      form.querySelectorAll("[data-star]").forEach(button => {
        const selected = Number(button.dataset.star) <= (stars || 0);
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-pressed", String(Number(button.dataset.star) === stars));
      });
      const like = form.querySelector("[data-like]");
      if (like) {
        like.classList.toggle("on", liked);
        like.setAttribute("aria-pressed", String(liked));
      }
    }
    form.querySelectorAll("[data-star]").forEach(button => {
      button.onclick = () => { stars = Number(button.dataset.star); updateChoices(); };
    });
    const like = form.querySelector("[data-like]");
    if (like) like.onclick = () => { liked = !liked; updateChoices(); };
    async function change(method, body) {
      const buttons = form.querySelectorAll("button");
      buttons.forEach(b => b.disabled = true);
      try {
        const result = await api.request(path(id), { method, body });
        if (host.isConnected) paint(host, id, result);
        document.dispatchEvent(new CustomEvent("feedback:changed", { detail: { id, data: result } }));
        utils.toast(method === "DELETE" ? "اتمسح تقييمك" : "اتحفظ تقييمك", "ok");
      } catch (error) {
        utils.toast(error?.message || "تعذر حفظ التقييم", "err");
        buttons.forEach(b => b.disabled = false);
      }
    }
    form.onsubmit = event => {
      event.preventDefault();
      const review = form.elements.review.value.trim();
      if ((!stars && !liked) || (review && !stars)) {
        utils.toast("اختار نجوم للتقييم أو اعمل لايك الأول.", "err");
        return;
      }
      change("PUT", { stars, liked, review: review || null });
    };
    const remove = form.querySelector("[data-remove]");
    if (remove) remove.onclick = async () => {
      if (await utils.confirm("تمسح تقييمك للملف؟", { title: "حذف التقييم", danger: true, confirmText: "حذف التقييم" })) change("DELETE");
    };
    updateChoices();
  }
  async function mount(host, id) {
    try {
      const data = window.CourseHub.data?.isLocalPreview
        ? { likeCount: 2, ratingCount: 2, average: 4.5, entries: [
          { authorId: 103, author: "سارة محمود", liked: true, stars: 5, review: "ملخص واضح وسهّل عليّ المراجعة." },
          { authorId: 104, author: "عمر خالد", liked: true, stars: 4, review: "الأمثلة مفيدة جدًا." },
        ] }
        : await api.request(path(id));
      if (host.isConnected) paint(host, id, data);
    } catch (_) {
      if (host.isConnected) host.textContent = "تعذر تحميل التقييمات دلوقتي.";
    }
  }

  async function mountSummary(host, id) {
    if (!host) return;
    host.innerHTML = `<div class="feedback-header"><h2 class="text-xl font-bold">التقييمات والتعليقات</h2>
      <div class="feedback-summary"><span class="feedback-stat feedback-stat--like" data-summary-likes>${icon("favorite")} جارٍ تحميل الإعجابات</span></div></div>
      <button type="button" class="btn2" data-show-feedback>${icon("rate_review")} عرض التقييمات والتعليقات</button>`;
    host.querySelector("[data-show-feedback]").onclick = () => mount(host, id);
    try {
      const data = window.CourseHub.data?.isLocalPreview
        ? { likeCount: store.getState().resources.find(item => String(item.id) === String(id))?.likeCount || 0 }
        : await api.request(path(id));
      const count = host.querySelector("[data-summary-likes]");
      if (count) count.innerHTML = `${icon("favorite")} ${utils.formatNumber(Math.max(0, Number(data.likeCount) || 0))} إعجاب`;
    } catch (_) {
      const count = host.querySelector("[data-summary-likes]");
      if (count) count.textContent = "تعذر تحميل عدد الإعجابات";
    }
  }
  function formatLikeCount(value) {
    const count = Math.max(0, Number(value) || 0);
    return count > 99 ? "99+" : String(count);
  }

  function updateCard(card, data) {
    const total = Math.max(0, Number(data.likeCount) || 0);
    const display = formatLikeCount(total);
    const label = `لايك · ${total}`;
    const button = card.querySelector("[data-card-like]");
    const count = card.querySelector("[data-like-count]");
    const wrapper = card.querySelector(".resource-like");
    if (count) {
      count.textContent = display;
      count.removeAttribute("title");
      count.setAttribute("aria-label", `عدد اللايكات: ${total}`);
    }
    if (wrapper) {
      wrapper.dataset.tooltip = label;
      wrapper.removeAttribute("title");
    }
    if (!button) return;
    const liked = Boolean(data.mine?.liked);
    button.classList.toggle("on", liked);
    button.setAttribute("aria-pressed", String(liked));
    button.removeAttribute("title");
    button.setAttribute("aria-label", label);
  }

  function initializeCard(card) {
    if (card.dataset.ready) return;
    card.dataset.ready = "true";
    api.request(path(card.dataset.feedbackCard)).then(data => {
      if (card.isConnected) updateCard(card, data);
    }).catch(() => {});
  }

  function openReview(id) {
    if (!store.getCurrentUser()?.id || store.isGuest()) {
      window.CourseHub.dialogs.requireLogin("تشوف التقييمات والتعليقات");
      return;
    }
    const dialog = document.createElement("dialog");
    dialog.className = "card report-dialog";
    dialog.dir = "rtl";
    dialog.innerHTML = '<button class="btn2" data-close>قفل</button><section class="grid gap-3" data-review-content>جارٍ تحميل التقييم...</section>';
    document.body.append(dialog);
    dialog.querySelector("[data-close]").onclick = () => dialog.close();
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.showModal();
    mount(dialog.querySelector("[data-review-content]"), id);
  }

  document.addEventListener("feedback:changed", event => {
    document.querySelectorAll("[data-feedback-card]").forEach(card => {
      if (card.dataset.feedbackCard === String(event.detail.id)) updateCard(card, event.detail.data);
    });
  });
  document.addEventListener("click", async event => {
    const like = event.target.closest("[data-card-like]");
    const review = event.target.closest("[data-card-review]");
    if (review) { openReview(review.dataset.cardReview); return; }
    if (!like) return;
    if (!store.getCurrentUser()?.id || store.isGuest()) {
      await window.CourseHub.dialogs.requireLogin("تعمل لايك للملف");
      return;
    }
    const card = like.closest("[data-feedback-card]");
    const id = card.dataset.feedbackCard;
    like.disabled = true;
    try {
      const current = await api.request(path(id));
      const mine = current.mine || {};
      const result = mine.liked && !mine.stars
        ? await api.request(path(id), { method: "DELETE" })
        : await api.request(path(id), { method: "PUT",
          body: { stars: mine.stars || null, liked: !mine.liked, review: mine.review || null } });
      document.dispatchEvent(new CustomEvent("feedback:changed", { detail: { id, data: result } }));
      utils.toast(result.mine?.liked ? "اتضاف اللايك" : "اتشال اللايك", "ok");
    } catch (error) { utils.toast(error.message || "تعذر حفظ اللايك", "err"); }
    finally { like.disabled = false; }
  });
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (!(node instanceof Element)) continue;
      if (node.matches("[data-feedback-card]")) initializeCard(node);
      node.querySelectorAll("[data-feedback-card]").forEach(initializeCard);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  return { mount, mountSummary };
})();
