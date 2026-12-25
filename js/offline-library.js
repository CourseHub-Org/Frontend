(() => {
  const store = window.CourseHubOfflineStore;
  const list = document.getElementById("offline-list");
  const view = document.getElementById("offline-view");
  const status = document.getElementById("offline-status");
  let objectUrl = null;
  window.addEventListener("storage", event => {
    if (event.key === "coursehub_offline_owner" || event.key === null) location.reload();
  });
  if (!store.hasOwner()) {
    status.textContent = "لسه مفيش حساب اتسجل على الجهاز ده. سجّل الدخول بالنت أول مرة، وبعدها احفظ ملفاتك أوفلاين.";
    const login = document.createElement("a");
    login.href = "index.html#auth";
    login.textContent = "تسجيل الدخول";
    status.after(login);
    return;
  }
  function closeView() {
    window.CourseHub.pdfPreview.dispose();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    view.replaceChildren();
    view.hidden = true;
  }
  function button(label, handler) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.onclick = handler;
    return el;
  }
  async function open(id) {
    const file = await store.get(id);
    if (!file) return;
    closeView();
    view.hidden = false;
    const title = document.createElement("h2");
    title.textContent = file.title;
    const actions = document.createElement("div");
    actions.className = "offline-actions";
    const download = document.createElement("a");
    objectUrl = URL.createObjectURL(file.blob);
    download.href = objectUrl;
    download.download = file.fileName;
    download.textContent = "تحميل نسخة";
    actions.append(button("إغلاق المعاينة", closeView), download);
    const preview = document.createElement("div");
    view.append(title, actions, preview);
    if (/\.pdf$/i.test(file.fileName)) {
      await window.CourseHub.pdfPreview.mount(preview, file.blob);
    } else if (/\.(jpg|jpeg|png|webp)$/i.test(file.fileName)) {
      const image = document.createElement("img");
      image.src = objectUrl;
      image.alt = file.title;
      preview.append(image);
    } else {
      preview.textContent = "الملف متاح للتحميل من النسخة المحفوظة.";
    }
    view.scrollIntoView({ block: "start" });
  }
  async function render() {
    const files = await store.list();
    list.replaceChildren();
    status.textContent = files.length ? `${files.length} ملف محفوظ لآخر حساب استخدم الجهاز` : "آخر حساب استخدم الجهاز لسه مفيش له ملفات محفوظة أوفلاين. افتح مكتبة الملفات واحفظ ملف لما النت يكون شغال.";
    files.sort((a, b) => b.savedAt.localeCompare(a.savedAt)).forEach(file => {
      const card = document.createElement("article");
      card.className = "offline-card";
      const title = document.createElement("h2");
      title.textContent = file.title;
      const subject = document.createElement("p");
      subject.textContent = file.subject;
      const actions = document.createElement("div");
      actions.className = "offline-actions";
      actions.append(button("فتح", () => open(file.id).catch(showError)), button("حذف من الجهاز", async () => {
        if (!confirm("تمسح النسخة المحفوظة على الجهاز؟")) return;
        try { closeView(); await store.remove(file.id); await render(); } catch (error) { showError(error); }
      }));
      card.append(title, subject, actions);
      list.append(card);
    });
  }
  function showError() { status.textContent = "تعذر الوصول للملفات المحفوظة في المتصفح."; }
  render().then(() => {
    if (location.hash.length > 1) return open(decodeURIComponent(location.hash.slice(1)));
  }).catch(showError);
})();
