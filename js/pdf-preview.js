/* Responsive PDF page rendering for the resource detail view. */
window.CourseHub = window.CourseHub || {};

window.CourseHub.pdfPreview = (() => {
  let active = null;
  let libraryPromise = null;
  const asset = (path) => new URL(`vendor/pdfjs/${path}`, document.baseURI).href;

  function library() {
    if (!libraryPromise) {
      libraryPromise = import(asset("legacy/build/pdf.mjs")).then((pdfjs) => {
        pdfjs.GlobalWorkerOptions.workerSrc = asset("legacy/build/pdf.worker.mjs");
        return pdfjs;
      }).catch((error) => { libraryPromise = null; throw error; });
    }
    return libraryPromise;
  }

  function dispose() {
    if (!active) return;
    const viewer = active;
    active = null;
    viewer.closed = true;
    if (viewer.selectPageText) document.removeEventListener("keydown", viewer.selectPageText);
    if (viewer.copyPdfText) document.removeEventListener("copy", viewer.copyPdfText);
    viewer.observer?.disconnect();
    clearTimeout(viewer.resizeTimer);
    clearTimeout(viewer.resumeTimer);
    document.removeEventListener("visibilitychange", viewer.onVisible);
    window.removeEventListener("pageshow", viewer.onPageShow);
    window.removeEventListener("focus", viewer.onFocus);
    viewer.renderTask?.cancel();
    if (viewer.loadingTask) viewer.loadingTask.destroy().catch(() => {});
  }

  function selectedPdfText(viewer, selectionRange) {
    const entries = [];
    for (const span of viewer.textLayerDiv.querySelectorAll("span")) {
      if (span.firstChild?.nodeType !== Node.TEXT_NODE || !selectionRange.intersectsNode(span)) continue;
      const spanRange = document.createRange();
      spanRange.selectNodeContents(span);
      const selectedRange = selectionRange.cloneRange();
      if (selectionRange.compareBoundaryPoints(Range.START_TO_START, spanRange) < 0) {
        selectedRange.setStart(spanRange.startContainer, spanRange.startOffset);
      }
      if (selectionRange.compareBoundaryPoints(Range.END_TO_END, spanRange) > 0) {
        selectedRange.setEnd(spanRange.endContainer, spanRange.endOffset);
      }
      const text = selectedRange.toString();
      if (!text) continue;
      const rect = span.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      entries.push({ text, dir: span.dir || "ltr", left: rect.left, top: rect.top, height: rect.height });
    }

    entries.sort((a, b) => a.top - b.top || a.left - b.left);
    const lines = [];
    for (const entry of entries) {
      const line = lines.at(-1);
      const tolerance = line ? Math.max(3, Math.min(8, Math.min(entry.height, line.height) * 0.22)) : 0;
      if (!line || Math.abs(entry.top - line.top) > tolerance) {
        lines.push({ top: entry.top, height: entry.height, items: [entry] });
      } else {
        line.items.push(entry);
        line.top = (line.top * (line.items.length - 1) + entry.top) / line.items.length;
      }
    }

    return lines.map((line) => {
      const physical = line.items.sort((a, b) => a.left - b.left);
      if (!physical.some((item) => item.dir === "rtl")) return physical.map((item) => item.text.normalize("NFKC")).join("");
      return [...physical].reverse().map((item) => {
        let text = item.text.normalize("NFKC");
        // Some PDF generators split Arabic glyphs into tiny, visually ordered
        // runs. Restore those pairs while keeping complete RTL words intact.
        if (item.dir === "rtl" && Array.from(text).length === 2) text = Array.from(text).reverse().join("");
        return text;
      }).join("");
    }).join("\n");
  }

  async function mount(host, blob) {
    dispose();
    const viewer = {
      closed: false,
      page: 1,
      revision: 0,
      zoom: typeof window.matchMedia === "function" && window.matchMedia("(max-width: 640px)").matches ? 0.94 : 0.82,
    };
    active = viewer;
    host.className = "pdf-preview";
    host.innerHTML = `
      <div class="pdf-preview__toolbar" dir="rtl">
        <div class="pdf-preview__arrows" aria-label="التنقل بين الصفحات أعلى المعاينة">
          <button type="button" class="btn2 pdf-preview__arrow" data-prev aria-label="الصفحة السابقة" title="الصفحة السابقة" disabled>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
          </button>
          <button type="button" class="btn2 pdf-preview__arrow" data-next aria-label="الصفحة التالية" title="الصفحة التالية" disabled>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
          </button>
        </div>
        <form class="pdf-preview__jump" data-jump>
          <label for="pdf-page-number">صفحة</label>
          <input id="pdf-page-number" class="input pdf-preview__number" type="text" inputmode="numeric" autocomplete="off" value="1" aria-label="رقم صفحة PDF" disabled>
          <span data-page aria-live="polite">جارٍ تحميل PDF...</span>
          <button type="submit" class="btn2" data-go disabled>اذهب</button>
        </form>
        <div class="pdf-preview__zoom" role="group" aria-label="حجم معاينة الملف">
          <button type="button" class="btn2 pdf-preview__zoom-button" data-zoom-out aria-label="تصغير المعاينة" title="تصغير المعاينة">−</button>
          <output class="pdf-preview__zoom-level" data-zoom-level aria-live="polite">82٪</output>
          <button type="button" class="btn2 pdf-preview__zoom-button" data-zoom-in aria-label="تكبير المعاينة" title="تكبير المعاينة">+</button>
          <button type="button" class="btn2 pdf-preview__fit" data-fit-width>ملء العرض</button>
          <button type="button" class="btn2 pdf-preview__refresh" data-refresh aria-label="تحديث معاينة PDF" title="إعادة تحميل صفحة PDF">تحديث</button>
        </div>
      </div>
      <div class="pdf-preview__viewport" dir="ltr"></div>
      <div class="pdf-preview__toolbar" dir="rtl" data-bottom-nav aria-label="التنقل بين الصفحات">
        <button type="button" class="btn2 pdf-preview__arrow" data-prev aria-label="الصفحة السابقة" title="الصفحة السابقة" disabled>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
        </button>
        <button type="button" class="btn2 pdf-preview__arrow" data-next aria-label="الصفحة التالية" title="الصفحة التالية" disabled>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
        </button>
      </div>`;
    const previousButtons = [...host.querySelectorAll("[data-prev]")];
    const nextButtons = [...host.querySelectorAll("[data-next]")];
    const indicator = host.querySelector("[data-page]");
    const jump = host.querySelector("[data-jump]");
    const pageNumber = host.querySelector("#pdf-page-number");
    const go = host.querySelector("[data-go]");
    const zoomOut = host.querySelector("[data-zoom-out]");
    const zoomIn = host.querySelector("[data-zoom-in]");
    const zoomLevel = host.querySelector("[data-zoom-level]");
    const fitWidth = host.querySelector("[data-fit-width]");
    const refresh = host.querySelector("[data-refresh]");
    const viewport = host.querySelector(".pdf-preview__viewport");
    viewport.classList.add("is-loading");
    viewport.setAttribute("role", "status");
    let lastWidth = 0;
    const availablePageWidth = () => {
      const style = window.getComputedStyle(viewport);
      const horizontalPadding = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0);
      return Math.max(1, viewport.clientWidth - horizontalPadding);
    };

    try {
      const [pdfjs, bytes] = await Promise.all([library(), blob.arrayBuffer()]);
      if (viewer.closed || !host.isConnected) return;
      viewer.loadingTask = pdfjs.getDocument({ data: new Uint8Array(bytes),
        cMapUrl: asset("cmaps/"), cMapPacked: true, standardFontDataUrl: asset("standard_fonts/") });
      viewer.pdf = await viewer.loadingTask.promise;
      if (viewer.closed || !host.isConnected) return;

      async function renderPage({ reveal = false } = {}) {
        if (viewer.closed || !host.isConnected) return;
        const revision = ++viewer.revision;
        viewer.renderTask?.cancel();
        if (!viewport.firstElementChild) viewport.classList.add("is-loading");
        viewport.classList.toggle("is-zoomed", viewer.zoom > 1);
        previousButtons.forEach((button) => { button.disabled = viewer.page <= 1; });
        nextButtons.forEach((button) => { button.disabled = viewer.page >= viewer.pdf.numPages; });
        pageNumber.value = String(viewer.page);
        indicator.textContent = `من ${viewer.pdf.numPages}`;
        zoomLevel.textContent = `${Math.round(viewer.zoom * 100)}٪`;
        try {
          const page = await viewer.pdf.getPage(viewer.page);
          if (viewer.closed || revision !== viewer.revision) return;
          const base = page.getViewport({ scale: 1 });
          const width = availablePageWidth();
          lastWidth = width;
          const view = page.getViewport({ scale: (width / base.width) * viewer.zoom });
          const ratio = Math.min(window.devicePixelRatio || 1, 2, 4096 / Math.max(view.width, view.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.floor(view.width * ratio));
          canvas.height = Math.max(1, Math.floor(view.height * ratio));
          canvas.style.width = `${Math.round(view.width)}px`;
          canvas.style.height = `${Math.round(view.height)}px`;
          canvas.setAttribute("aria-label", `صفحة ${viewer.page}`);
          const renderTask = page.render({ canvasContext: canvas.getContext("2d"), viewport: view,
            transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0] });
          viewer.renderTask = renderTask;
          const pageContainer = document.createElement("div");
          pageContainer.className = "pdf-preview__page";
          pageContainer.style.width = `${Math.round(view.width)}px`;
          pageContainer.style.height = `${Math.round(view.height)}px`;
          // PDF.js TextLayer and AnnotationLayer size/position their elements
          // through this variable; without it their text hitboxes drift away.
          pageContainer.style.setProperty("--scale-factor", String(view.scale));
          const textLayerDiv = document.createElement("div");
          textLayerDiv.className = "textLayer pdf-preview__text-layer";
          viewer.textLayerDiv = textLayerDiv;
          const annotationLayerDiv = document.createElement("div");
          annotationLayerDiv.className = "annotationLayer pdf-preview__annotation-layer";
          pageContainer.append(canvas, textLayerDiv, annotationLayerDiv);
          const textLayer = new pdfjs.TextLayer({
            textContentSource: page.streamTextContent({ includeMarkedContent: true }),
            container: textLayerDiv,
            viewport: view,
          });
          const annotationLayer = new pdfjs.AnnotationLayer({ div: annotationLayerDiv, page, viewport: view });
          const linkService = {
            addLinkAttributes(link, rawUrl, newWindow) {
              try {
                const url = new URL(rawUrl, window.location.href);
                if (!["http:", "https:", "mailto:"].includes(url.protocol)) return;
                link.href = url.href;
                if (newWindow || url.protocol !== "mailto:") link.target = "_blank";
                link.rel = "noopener noreferrer nofollow";
              } catch (_) { /* Ignore malformed or unsafe links embedded in a PDF. */ }
            },
            getDestinationHash: () => "#",
            getAnchorUrl: () => "#",
            navigateTo: () => {},
            isInPresentationMode: false,
            externalLinkEnabled: true,
            externalLinkTarget: 2,
            externalLinkRel: "noopener noreferrer nofollow",
          };
          await Promise.all([
            renderTask.promise,
            textLayer.render(),
            page.getAnnotations({ intent: "display" }).then(annotations => {
              if (viewer.closed || revision !== viewer.revision) return;
              return annotationLayer.render({ annotations, linkService, renderForms: false });
            }),
          ]);
          if (!viewer.closed && revision === viewer.revision && host.isConnected) {
            viewport.classList.remove("is-loading");
            viewport.replaceChildren(pageContainer);
            viewport.scrollLeft = viewer.zoom > 1
              ? Math.max(0, (viewport.scrollWidth - viewport.clientWidth) / 2)
              : 0;
            if (reveal) {
              const top = viewport.getBoundingClientRect().top;
              if (top < 0) window.scrollBy({ top: top - 12, behavior: "instant" });
            }
          }
        } catch (error) {
          if (error?.name !== "RenderingCancelledException" && !viewer.closed && revision === viewer.revision) {
            viewport.classList.remove("is-loading");
            viewport.textContent = "تعذر عرض الصفحة. تقدر تحمّل الملف من الزر الموجود تحت.";
          }
        }
      }

      previousButtons.forEach((button) => {
        button.onclick = () => {
          if (viewer.page > 1) { viewer.page--; renderPage({ reveal: Boolean(button.closest("[data-bottom-nav]")) }); }
        };
      });
      nextButtons.forEach((button) => {
        button.onclick = () => {
          if (viewer.page < viewer.pdf.numPages) { viewer.page++; renderPage({ reveal: Boolean(button.closest("[data-bottom-nav]")) }); }
        };
      });
      zoomOut.onclick = () => {
        viewer.zoom = Math.max(0.55, Math.round((viewer.zoom - 0.1) * 100) / 100);
        renderPage();
      };
      zoomIn.onclick = () => {
        viewer.zoom = Math.min(1.35, Math.round((viewer.zoom + 0.1) * 100) / 100);
        renderPage();
      };
      fitWidth.onclick = () => {
        viewer.zoom = 1;
        renderPage();
      };
      refresh.onclick = () => renderPage();
      viewer.renderPage = renderPage;
      pageNumber.disabled = false;
      go.disabled = false;
      jump.onsubmit = (event) => {
        event.preventDefault();
        const value = pageNumber.value.trim().replace(/[٠-٩۰-۹]/g, (digit) =>
          String(digit.charCodeAt(0) - (digit <= "٩" && digit >= "٠" ? 0x660 : 0x6f0)));
        const page = Number(value);
        if (!/^\d+$/.test(value) || !Number.isSafeInteger(page) || page < 1 || page > viewer.pdf.numPages) {
          pageNumber.setCustomValidity(`اكتب رقم من 1 لـ ${viewer.pdf.numPages}.`);
          pageNumber.reportValidity();
          return;
        }
        pageNumber.setCustomValidity("");
        viewer.page = page;
        renderPage();
        pageNumber.blur();
      };
      pageNumber.oninput = () => pageNumber.setCustomValidity("");
      await renderPage();
      if (viewer.closed) return;
      const scheduleResumeRender = () => {
        if (viewer.closed || document.visibilityState === "hidden") return;
        clearTimeout(viewer.resumeTimer);
        viewer.resumeTimer = setTimeout(() => {
          if (!viewer.closed && host.isConnected && viewer.pdf) renderPage();
        }, 180);
      };
      viewer.onVisible = () => { if (document.visibilityState === "visible") scheduleResumeRender(); };
      viewer.onPageShow = scheduleResumeRender;
      viewer.onFocus = scheduleResumeRender;
      document.addEventListener("visibilitychange", viewer.onVisible);
      window.addEventListener("pageshow", viewer.onPageShow);
      window.addEventListener("focus", viewer.onFocus);
      viewer.selectPageText = (event) => {
        if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "a") return;
        const selection = window.getSelection();
        if (!selection?.anchorNode || !host.contains(selection.anchorNode)) return;
        event.preventDefault();
        const range = document.createRange();
        range.selectNodeContents(viewer.textLayerDiv);
        selection.removeAllRanges();
        selection.addRange(range);
      };
      viewer.copyPdfText = (event) => {
        const selection = window.getSelection();
        if (!selection?.rangeCount || !selection.anchorNode || !host.contains(selection.anchorNode)) return;
        const text = selectedPdfText(viewer, selection.getRangeAt(0));
        if (!text || !event.clipboardData) return;
        event.clipboardData.setData("text/plain", text);
        const escapeHtml = (value) => value.replace(/[&<>\"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[char]);
        const html = text.split("\n").map((line) => `<div dir="auto">${escapeHtml(line) || "<br>"}</div>`).join("");
        event.clipboardData.setData("text/html", `<meta charset="utf-8"><div>${html}</div>`);
        event.preventDefault();
      };
      document.addEventListener("keydown", viewer.selectPageText);
      document.addEventListener("copy", viewer.copyPdfText);
      if (typeof ResizeObserver !== "undefined") {
        viewer.observer = new ResizeObserver(() => {
          if (Math.abs(availablePageWidth() - lastWidth) < 2) return;
          clearTimeout(viewer.resizeTimer);
          viewer.resizeTimer = setTimeout(renderPage, 150);
        });
        viewer.observer.observe(viewport);
      }
    } catch (_) {
      if (!viewer.closed && host.isConnected) {
        viewport.classList.remove("is-loading");
        host.className = "text-mu";
        host.textContent = "تعذر عرض ملف PDF داخل الموقع.";
      }
    }
  }

  window.addEventListener("hashchange", dispose);
  function refresh() { return active?.renderPage?.(); }
  return { mount, dispose, refresh };
})();
