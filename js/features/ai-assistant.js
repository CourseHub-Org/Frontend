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
  const promptPresets = [
    { label: "📚 لخّص الملف", actionType: "Summarize", prompt: "لخّص أهم الأفكار والنقاط الموجودة في الملف." },
    { label: "🧹 نظّم ونظّف المحتوى", actionType: "Organize", prompt: "استخرج محتوى الملف ونظّمه بعناوين ونقاط واضحة، وصحّح أخطاء التنسيق أو الكتابة الواضحة من غير ما تغيّر المعنى. اعرض النسخة المنظّمة هنا." },
    { label: "📘 اشرحلي المحتوى", actionType: "Explain", prompt: "اشرح محتوى الملف بالعربي المصري بطريقة بسيطة، ووضّح أهم الأفكار والمصطلحات بمثال لو ينفع." },
    { label: "📝 حلّ أسئلة الملف", actionType: "SolveQuestions", prompt: "حلّ الأسئلة الموجودة في الملف بالترتيب، واشرح خطوات الحل بوضوح. لو في سؤال أو جزء مش مقروء، وضّح ده وما تفترضش محتوى ناقص." },
    { label: "❓ اعمل أسئلة مراجعة", actionType: "ReviewQuestions", prompt: "اعمل أسئلة مراجعة متنوعة من محتوى الملف، تشمل اختيار من متعدد وصح وغلط وأسئلة قصيرة، وحط الإجابات النموذجية في الآخر." },
  ];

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
            <span class="ai-file-type" data-ai-file-type>نوع الملف هيتحدد بعد ما تختاره</span>
            <input id="ai-file" name="file" type="file" accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp" required onchange="App.updateAiFileName(this)">
          </label>

          <label class="ai-label" for="ai-model">موديل Gemini</label>
          <select class="input ai-model-select" id="ai-model" name="model">
            <optgroup label="سريع واقتصادي">
              <option value="gemini-3.5-flash-lite" selected>Gemini 3.5 Flash-Lite</option>
              <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite</option>
            </optgroup>
            <optgroup label="متوازن">
              <option value="gemini-3.6-flash">Gemini 3.6 Flash</option>
              <option value="gemini-3.8-flash">Gemini 3.8 Flash</option>
              <option value="gemini-helium">Gemini Helium</option>
            </optgroup>
            <optgroup label="قدرات متقدمة">
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen</option>
              <option value="gemini-4-neon">Gemini 4 Neon</option>
              <option value="gemini-4-carbon">Gemini 4 Carbon</option>
              <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro (Preview)</option>
              <option value="gemini-3-flash-preview">Gemini 3 Flash (Preview)</option>
            </optgroup>
          </select>
          <small class="ai-model-hint">اختار الموديل المناسب؛ الإتاحة وحدود الاستخدام بتختلف حسب مشروع Gemini المرتبط بالسيرفر.</small>

          <label class="ai-label" for="ai-prompt">عايز المساعد يعمل إيه في الملف؟</label>
          <input type="hidden" name="actionType" value="Custom">
          <div class="ai-presets" role="group" aria-label="اختار طلب جاهز">
            ${promptPresets.map(({ label }, index) => `<button class="ai-preset" type="button" onclick="App.useAiPrompt(${index})">${label}</button>`).join("")}
          </div>
          <textarea class="input ai-prompt" id="ai-prompt" name="prompt" rows="4" maxlength="500" placeholder="اختياري: وضّح طلبك في حدود الملف، أو اختار طلب جاهز فوق."></textarea>

          <button class="btn ai-submit" type="submit">${icon("auto_awesome")} حلّل الملف</button>

          <section class="ai-result" data-ai-result hidden aria-live="polite">
            <header class="ai-result__heading">
              <div class="ai-result__title">
                <span class="ai-result__sparkle">${icon("auto_awesome")}</span>
                <div><h2>رد المساعد</h2><p>النتيجة جاهزة للمراجعة</p></div>
              </div>
              <div class="ai-result__tools">
                <span class="ai-result__model">${icon("psychology")} <span data-ai-model></span></span>
                <button class="ai-copy" type="button" onclick="App.copyAiAnswer()">${icon("content_copy")} نسخ النتيجة</button>
              </div>
            </header>
            <article class="ai-result__answer" data-ai-answer dir="auto"></article>
          </section>
        </form>
      </section>`;
  }

  function updateAiFileName(input) {
    const output = input?.closest("form")?.querySelector("[data-ai-file-name]");
    const typeOutput = input?.closest("form")?.querySelector("[data-ai-file-type]");
    const file = input?.files?.[0];
    if (!output) return;
    if (!file) {
      output.textContent = "لسه مفيش ملف متحدد";
      if (typeOutput) typeOutput.textContent = "نوع الملف هيتحدد بعد ما تختاره";
      return;
    }
    output.textContent = `${file.name} · ${(file.size / (1024 * 1024)).toFixed(1)} ميجابايت`;
    const extension = file.name.split(".").pop()?.toLowerCase();
    const typeName = extension === "pdf" ? "مستند PDF" : extension === "docx" ? "مستند Word (DOCX)" : "صورة";
    if (typeOutput) typeOutput.textContent = `نوع الملف: ${typeName}`;
  }

  function useAiPrompt(index) {
    const preset = promptPresets[index];
    const prompt = preset?.prompt;
    const field = document.querySelector("[data-ai-form] [name='prompt']");
    if (!prompt || !field) return;
    field.value = prompt;
    field.form.elements.actionType.value = preset.actionType;
    field.focus();
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
    })[character]);
  }

  function renderInlineMarkdown(value) {
    let html = escapeHtml(value);
    const protectedParts = [];
    const protect = (markup) => {
      const token = `\u0000${protectedParts.length}\u0000`;
      protectedParts.push(markup);
      return token;
    };

    html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label) => protect(label));
    html = html.replace(/`([^`]+)`/g, (_, code) => protect(`<code dir="ltr">${code}</code>`));
    html = html.replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, stars, underscores) => `<strong>${stars || underscores}</strong>`);
    html = html.replace(/(^|\s)\*([^*\n]+)\*(?=\s|$)/g, "$1<em>$2</em>");
    return html.replace(/\u0000(\d+)\u0000/g, (_, index) => protectedParts[Number(index)]);
  }

  function renderMarkdown(value) {
    const lines = String(value || "").replace(/\r\n?/g, "\n").split("\n");
    const output = [];
    let index = 0;
    const isBlockStart = (line) => /^(#{1,3}\s|```|>\s?|[-*_]{3,}\s*$|\s*([-*+]\s+|\d+[.)]\s+))/.test(line);

    while (index < lines.length) {
      const line = lines[index].trim();
      if (!line) { index += 1; continue; }

      if (line.startsWith("```")) {
        const codeLines = [];
        index += 1;
        while (index < lines.length && !lines[index].trim().startsWith("```")) codeLines.push(lines[index++]);
        if (index < lines.length) index += 1;
        output.push(`<pre class="ai-code"><code dir="ltr">${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        continue;
      }

      const heading = line.match(/^(#{1,3})\s+(.+)$/);
      if (heading) {
        const level = Math.min(heading[1].length + 2, 5);
        output.push(`<h${level}>${renderInlineMarkdown(heading[2])}</h${level}>`);
        index += 1;
        continue;
      }

      if (/^[-*_]{3,}\s*$/.test(line)) {
        output.push('<hr class="ai-result__divider">');
        index += 1;
        continue;
      }

      const listMatch = line.match(/^(\s*)([-*+]\s+|\d+[.)]\s+)(.+)$/);
      if (listMatch) {
        const ordered = /^\d/.test(listMatch[2]);
        const items = [];
        while (index < lines.length) {
          const item = lines[index].trim().match(/^([-*+]\s+|\d+[.)]\s+)(.+)$/);
          if (!item || /^\d/.test(item[1]) !== ordered) break;
          items.push(`<li>${renderInlineMarkdown(item[2])}</li>`);
          index += 1;
        }
        const tag = ordered ? "ol" : "ul";
        output.push(`<${tag} class="ai-result__list">${items.join("")}</${tag}>`);
        continue;
      }

      if (/^>\s?/.test(line)) {
        const quote = [];
        while (index < lines.length && /^\s*>/.test(lines[index])) quote.push(lines[index++].replace(/^\s*>\s?/, ""));
        output.push(`<blockquote class="ai-quote">${renderInlineMarkdown(quote.join(" "))}</blockquote>`);
        continue;
      }

      const paragraph = [line];
      index += 1;
      while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index].trim())) paragraph.push(lines[index++].trim());
      output.push(`<p>${renderInlineMarkdown(paragraph.join(" "))}</p>`);
    }
    return output.join("");
  }

  async function copyAiAnswer() {
    const answer = document.querySelector("[data-ai-answer]");
    if (!answer?.textContent) return;
    try {
      await navigator.clipboard.writeText(answer.dataset.raw || answer.textContent);
      utils.toast("اتنسخت النتيجة", "ok");
    } catch (_) {
      utils.toast("المتصفح مقدرش ينسخ النتيجة", "err");
    }
  }

  async function submitAiAnalysis(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.file.files?.[0];
    const prompt = form.elements.prompt.value.trim();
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
    if (prompt.length > 500) {
      utils.toast("الطلب طويل؛ خليه 500 حرف أو أقل.", "err");
      return;
    }
    if (form.elements.actionType.value === "Custom" && !prompt) {
      utils.toast("اختار طلب جاهز أو اكتب طلبك عن الملف.", "err");
      return;
    }

    resultPanel.hidden = true;
    utils.setLoading(button, true, "المساعد بيحلل الملف...");
    try {
      const result = await api.analyzeAiFile(new FormData(form));
      const answer = form.querySelector("[data-ai-answer]");
      answer.dataset.raw = result.answer || "مفيش نتيجة متاحة.";
      const rendered = renderMarkdown(answer.dataset.raw);
      answer.innerHTML = window.DOMPurify
        ? window.DOMPurify.sanitize(rendered, { ALLOWED_TAGS: ["p", "h3", "h4", "h5", "strong", "em", "code", "pre", "hr", "ul", "ol", "li", "blockquote"], ALLOWED_ATTR: ["class", "dir"] })
        : rendered;
      form.querySelector("[data-ai-model]").textContent = result.model || "";
      resultPanel.hidden = false;
    } catch (error) {
      utils.toast(error?.message || "تعذر تحليل الملف. جرّب تاني.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return { render, actions: { submitAiAnalysis, updateAiFileName, useAiPrompt, copyAiAnswer } };
})();
