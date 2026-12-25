window.CourseHub = window.CourseHub || {};
window.CourseHub.feedback = (() => {
  const { api, store, utils } = window.CourseHub;
  const { escapeHtml: e, icon } = utils;
  const path = id => "/api/resources/" + encodeURIComponent(id) + "/feedback";

  function paint(host, id, data) {
    const mine = data.mine || {};
    let stars = mine.stars || null;
    let liked = Boolean(mine.liked);
    host.innerHTML = `
      <h2 class="text-xl font-bold">اللايكات والتقييمات</h2>
      <p class="text-mu">${data.average == null ? "لسه مفيش تقييمات" : Number(data.average).toFixed(1) + " من 5"} · ${data.ratingCount} تقييم · ${data.likeCount} لايك</p>
      ${store.getCurrentUser() ? `
        <form class="feedback-form grid gap-3">
          <div class="feedback-stars" role="group" aria-label="اختار عدد النجوم">
            ${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" aria-label="${n} نجوم">${icon("star")}</button>`).join("")}
          </div>
          ${data.isOwner ? "" : `<button type="button" class="btn2" data-like>${icon("favorite")} لايك</button>`}
          <label>تعليق اختياري <textarea class="input" name="review" maxlength="1000" rows="3" placeholder="قول رأيك في الملف">${e(mine.review || "")}</textarea></label>
          <div class="flex flex-wrap gap-2">
            <button class="btn" type="submit">حفظ التقييم</button>
            ${data.mine ? `<button type="button" class="btn2" data-remove>مسح تقييمي</button>` : ""}
          </div>
        </form>` : `<p><a class="btn2" href="#auth">سجّل الدخول عشان تقيّم أو تعمل لايك</a></p>`}
      <div class="grid gap-2">
        ${data.entries.length ? data.entries.map(entry => `
          <article class="feedback-entry">
            <strong>${e(entry.author)}${entry.isMine ? " · أنت" : ""}</strong>
            <div class="text-mu">${entry.stars ? entry.stars + " / 5 نجوم" : ""} ${entry.liked ? " · لايك" : ""}</div>
            ${entry.review ? `<p class="feedback-review">${e(entry.review)}</p>` : ""}
          </article>`).join("") : `<p class="text-mu">لسه مفيش آراء على الملف.</p>`}
      </div>`;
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
    if (remove) remove.onclick = () => { if (confirm("تمسح تقييمك للملف؟")) change("DELETE"); };
    updateChoices();
  }
  async function mount(host, id) {
    try {
      const data = await api.request(path(id));
      if (host.isConnected) paint(host, id, data);
    } catch (_) {
      if (host.isConnected) host.textContent = "تعذر تحميل التقييمات دلوقتي.";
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
    if (!store.getCurrentUser()?.id) {
      if (confirm("سجّل الدخول الأول عشان تعمل لايك. تسجّل دلوقتي؟")) location.hash = "auth";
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
  return { mount };
})();
