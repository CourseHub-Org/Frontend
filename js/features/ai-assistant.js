/** AI file assistant for authorized CourseHub accounts. */
window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.aiAssistant = (() => {
  const api = window.CourseHub.api;
  const store = window.CourseHub.store;
  const utils = window.CourseHub.utils;
  const { icon } = utils;
  const maxFileBytes = 10 * 1024 * 1024;
  const allowedExtensions = new Set(["pdf", "docx", "jpg", "jpeg", "png", "webp"]);

  function render() {
    if (!store.canUpload()) {
      return `
        <section class="ai-page" dir="rtl">
          <div class="ai-locked card">
            <div class="ai-locked__icon">${icon("lock")}</div>
            <h1>مساعد CourseHub الذكي</h1>
            <p>سجّل الدخول بحساب طالب أو مسؤول عشان تستخدم تحليل الملفات.</p>
            <a class="btn mt-4" href="#auth" onclick="App.setAuthTab('login')">${icon("login")} تسجيل الدخول</a>
          </div>
        </section>`;
    }

    return `
      <section class="ai-page" dir="rtl" aria-labelledby="ai-title">
        <header class="ai-heading">
          <span class="ai-heading__icon">${icon("auto_awesome")}</span>
          <h1 id="ai-title">مساعد CourseHub الذكي</h1>
          <p>ارفع ملفك واكتب المطلوب، والمساعد هيفهم المحتوى ويساعدك فيه.</p>
        </header>

        <form class="ai-card card" data-ai-form onsubmit="App.submitAiAnalysis(event)">
          <label class="ai-label" for="ai-file">الملف</label>
          <label class="ai-dropzone" for="ai-file">
            <span class="ai-dropzone__icon">${icon("upload_file")}</span>
            <strong>اختار ملف من جهازك</strong>
            <small>PDF أو صورة JPG / PNG / WEBP أو Word DOCX — لحد 10 ميجابايت</small>
            <span class="ai-file-name" data-ai-file-name>لسه مفيش ملف متحدد</span>
            <input id="ai-file" name="file" type="file" accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp" required onchange="App.updateAiFileName(this)">
          </label>

          <label class="ai-label" for="ai-prompt">عايز المساعد يعمل إيه في الملف؟</label>
          <textarea class="input ai-prompt" id="ai-prompt" name="prompt" rows="4" minlength="3" maxlength="2000" required placeholder="مثال: لخّصلي أهم الأفكار، اشرح السؤال ده خطوة بخطوة، أو اعمل أسئلة مراجعة بالإجابات."></textarea>

          <p class="ai-privacy-note">الملف هيتبعت لخدمة Gemini لتحليله. بلاش ترفع بيانات شخصية أو سرية؛ استخدام Gemini المجاني ممكن يسمح باستخدام المحتوى لتحسين خدمات Google.</p>
          <button class="btn ai-submit" type="submit">${icon("auto_awesome")} حلّل الملف</button>

          <section class="ai-result" data-ai-result hidden aria-live="polite">
            <div class="ai-result__heading"><h2>النتيجة</h2><span data-ai-model></span></div>
            <div class="ai-result__answer" data-ai-answer></div>
          </section>
        </form>
      </section>`;
  }

  function updateAiFileName(input) {
    const output = input?.closest("form")?.querySelector("[data-ai-file-name]");
    const file = input?.files?.[0];
    if (!output) return;
    if (!file) {
      output.textContent = "لسه مفيش ملف متحدد";
      return;
    }
    output.textContent = `${file.name} · ${(file.size / (1024 * 1024)).toFixed(1)} ميجابايت`;
  }

  async function submitAiAnalysis(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.file.files?.[0];
    const extension = file?.name.split(".").pop()?.toLowerCase();
    const button = form.querySelector('button[type="submit"]');
    const resultPanel = form.querySelector("[data-ai-result]");

    if (!file || !allowedExtensions.has(extension)) {
      utils.toast("ارفع PDF أو صورة JPG أو PNG أو WEBP أو ملف Word بصيغة DOCX.", "err");
      return;
    }
    if (file.size > maxFileBytes) {
      utils.toast("الحد الأقصى لحجم الملف 10 ميجابايت.", "err");
      return;
    }

    resultPanel.hidden = true;
    utils.setLoading(button, true, "المساعد بيحلل الملف...");
    try {
      const result = await api.analyzeAiFile(new FormData(form));
      form.querySelector("[data-ai-answer]").textContent = result.answer || "مفيش نتيجة متاحة.";
      form.querySelector("[data-ai-model]").textContent = result.model || "";
      resultPanel.hidden = false;
    } catch (error) {
      utils.toast(error?.message || "تعذر تحليل الملف. جرّب تاني.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return { render, actions: { submitAiAnalysis, updateAiFileName } };
})();
