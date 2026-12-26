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

          <small class="ai-model-hint">الموديل بيتحدد تلقائيًا، ولو حصته خلصت المساعد بيجرّب الموديل اللي بعده.</small>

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
    html = html.replace(/`([^`]+)`/g, (_, code) => protect(`<bdi dir="ltr"><code dir="ltr">${code}</code></bdi>`));
    html = html.replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, stars, underscores) => `<strong>${stars || underscores}</strong>`);
    html = html.replace(/(^|\s)\*([^*\n]+)\*(?=\s|$)/g, "$1<em>$2</em>");
    return isolateLatinRuns(html.replace(/\u0000(\d+)\u0000/g, (_, index) => protectedParts[Number(index)]));
  }

  function isolateLatinRuns(markup) {
    const parts = markup.split(/(<[^>]*>)/g);
    let insideCode = false;
    return parts.map((part) => {
      if (part.startsWith("<")) {
        if (/^<code\b/i.test(part)) insideCode = true;
        if (/^<\/code\s*>/i.test(part)) insideCode = false;
        return part;
      }
      if (insideCode) return part;
      return part.replace(/(?<![A-Za-z0-9&])([A-Za-z][A-Za-z0-9_./:()+#-]*(?:[ \t]+[A-Za-z][A-Za-z0-9_./:()+#-]*)*)(?![A-Za-z0-9;])/g,
        '<bdi dir="ltr">$1</bdi>');
    }).join("");
  }

  function renderMarkdown(value) {
    const normalized = String(value || "").replace(/\r\n?/g, "\n")
      .split(/(```[\s\S]*?```)/g)
      .map((segment, partIndex) => partIndex % 2
        ? segment
        : segment
          .replace(/(^|\n)(---)[ \t]*(?=###\s)/g, "$1$2\n")
          .replace(/(?:\*\*)?السؤال(?:\*\*)?\s*:\s*/g, "\n\n")
          .replace(/(?:\*\*)?(الإجابة الصحيحة|الإجابة|الشرح|الحل|ملاحظة)(?:\*\*)?\s*:\s*/g, "\n\n**$1:** ")
          .replace(/\n{3,}/g, "\n\n"))
      .join("");
    const lines = normalized.split("\n");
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
        output.push(`<h${level} dir="auto">${renderInlineMarkdown(heading[2])}</h${level}>`);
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
          items.push(`<li dir="auto">${renderInlineMarkdown(item[2])}</li>`);
          index += 1;
        }
        const tag = ordered ? "ol" : "ul";
        output.push(`<${tag} class="ai-result__list">${items.join("")}</${tag}>`);
        continue;
      }

      if (/^>\s?/.test(line)) {
        const quote = [];
        while (index < lines.length && /^\s*>/.test(lines[index])) quote.push(lines[index++].replace(/^\s*>\s?/, ""));
        output.push(`<blockquote class="ai-quote" dir="auto">${renderInlineMarkdown(quote.join(" "))}</blockquote>`);
        continue;
      }

      const paragraph = [line];
      index += 1;
      while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index].trim())) paragraph.push(lines[index++].trim());
      output.push(`<p dir="auto">${renderInlineMarkdown(paragraph.join(" "))}</p>`);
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
        ? window.DOMPurify.sanitize(rendered, { ALLOWED_TAGS: ["p", "h3", "h4", "h5", "strong", "em", "code", "pre", "hr", "ul", "ol", "li", "blockquote", "bdi"], ALLOWED_ATTR: ["class", "dir"] })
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
