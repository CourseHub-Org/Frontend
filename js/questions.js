window.CourseHub = window.CourseHub || {};
window.CourseHub.questions = (() => {
  const { api, store, utils } = window.CourseHub;
  const { escapeHtml: e } = utils;
  function form(label, attr) {
    return `<form class="grid gap-2" ${attr}>
      <label>${label}<textarea class="input" name="text" required maxlength="2000" rows="3"></textarea></label>
      <button class="btn" type="submit">إرسال</button></form>`;
  }
  function mount(host, resourceId) {
    if (host) load(host, resourceId, 1);
  }
  async function load(host, id, page) {
    try {
      const data = window.CourseHub.data?.isLocalPreview
        ? { items: [{ id: 1, authorId: 103, author: "سارة محمود", text: "هل فيه أمثلة إضافية على الجزء الأخير؟", answerCount: 0 }], totalPages: 1 }
        : await api.request(`/api/resources/${id}/questions?page=${page}`);
      if (!host.isConnected) return;
      const signedIn = Boolean(store.getCurrentUser()?.id);
      host.innerHTML = `
        <h2 class="text-xl font-bold">أسئلة وأجوبة عن الملف</h2>
        ${signedIn ? form("اسأل عن نقطة في الملف", "data-ask") : '<button type="button" class="btn2" data-guest-ask>أضف سؤالًا أو تعليقًا</button>'}
        ${data.items.length ? data.items.map(q => `
          <article class="feedback-entry grid gap-2">
            <strong class="whitespace-pre-wrap">${e(q.text)}</strong>
            <span class="text-mu"><a class="text-p underline" href="#profile/${encodeURIComponent(q.authorId)}">${e(q.author)} ${window.CourseHub.roleBadges.badge(q.authorId)}</a> · ${e(utils.formatDate(q.createdAt))}</span>
            <button class="btn2" data-answers="${q.id}">الإجابات (${utils.formatNumber(q.answerCount)})</button>
            <div data-answer-list="${q.id}" hidden></div>
          </article>`).join("") : '<p class="text-mu">لسه مفيش أسئلة.</p>'}
        ${data.totalPages > 1 ? `<div class="flex justify-center gap-2">
          <button class="btn2" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>السابق</button>
          <span>صفحة ${page} من ${data.totalPages}</span>
          <button class="btn2" data-page="${page + 1}" ${page >= data.totalPages ? "disabled" : ""}>التالي</button></div>` : ""}`;
      host.querySelector("[data-guest-ask]")?.addEventListener("click", () => window.CourseHub.dialogs.requireLogin("تضيف سؤالًا أو تعليقًا"));
      host.querySelectorAll("[data-page]").forEach(b => b.onclick = () => load(host, id, Number(b.dataset.page)));
      bindForm(host.querySelector("[data-ask]"), `/api/resources/${id}/questions`, () => load(host, id, 1));
      host.querySelectorAll("[data-answers]").forEach(b => b.onclick = () => {
        const target = host.querySelector(`[data-answer-list="${b.dataset.answers}"]`);
        target.hidden = !target.hidden;
        if (!target.hidden) loadAnswers(target, id, b.dataset.answers, 1);
      });
    } catch (error) { if (host.isConnected) host.textContent = error.message || "تعذر تحميل الأسئلة."; }
  }
  function bindForm(form, url, done) {
    if (!form) return;
    form.onsubmit = async event => {
      event.preventDefault();
      const text = form.elements.text.value.trim();
      if (!text) return;
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        await api.request(url, { method: "POST", body: { text } });
        utils.toast("اتنشر كلامك", "ok");
        await done();
      } catch (error) { utils.toast(error.message || "تعذر الإرسال", "err"); }
      finally { button.disabled = false; }
    };
  }
  async function loadAnswers(host, resourceId, questionId, page) {
    host.textContent = "جارٍ تحميل الإجابات...";
    try {
      const url = `/api/resources/${resourceId}/questions/${questionId}/answers`;
      const data = window.CourseHub.data?.isLocalPreview
        ? { items: [], totalPages: 1 }
        : await api.request(`${url}?page=${page}`);
      if (!host.isConnected) return;
      host.innerHTML = `<div class="grid gap-2 mt-2">
        ${data.items.length ? data.items.map(a => `<div class="feedback-entry">
          <p class="whitespace-pre-wrap">${e(a.text)}</p><span class="text-mu"><a class="text-p underline" href="#profile/${encodeURIComponent(a.authorId)}">${e(a.author)} ${window.CourseHub.roleBadges.badge(a.authorId)}</a> · ${e(utils.formatDate(a.createdAt))}</span></div>`).join("") : '<p class="text-mu">لسه مفيش إجابات.</p>'}
        ${data.totalPages > 1 ? `<div class="flex gap-2"><button class="btn2" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>السابق</button>
          <span>${utils.formatNumber(page)} / ${utils.formatNumber(data.totalPages)}</span><button class="btn2" data-page="${page + 1}" ${page >= data.totalPages ? "disabled" : ""}>التالي</button></div>` : ""}
        ${store.getCurrentUser()?.id ? form("اكتب إجابتك", "data-answer") : ""}</div>`;
      host.querySelectorAll("[data-page]").forEach(b => b.onclick = () => loadAnswers(host, resourceId, questionId, Number(b.dataset.page)));
      bindForm(host.querySelector("[data-answer]"), url, () => loadAnswers(host, resourceId, questionId, 1));
    } catch (error) { host.textContent = error.message || "تعذر تحميل الإجابات."; }
  }
  return { mount };
})();
