/** Google Identity Services login and student registration handoff. */
window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.googleAuth = (() => {
  const api = window.CourseHub.api;
  const utils = window.CourseHub.utils;
  let initializedClientId = "";
  let submitting = false;
  let resizeTimer = 0;
  let observedButtonShell = null;
  let buttonSizeObserver = null;

  function renderButton() {
    const host = document.getElementById("google-signin-button");
    const setupNote = document.getElementById("google-signin-config-note");
    if (!host) return;

    const shell = host.closest(".google-signin-shell");
    const clientId = String(window.CH_GOOGLE_CLIENT_ID || "").trim();
    if (!clientId) {
      host.hidden = true;
      if (shell) shell.hidden = true;
      if (setupNote) setupNote.hidden = false;
      return;
    }
    if (!window.google?.accounts?.id) return;

    if (initializedClientId !== clientId) {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleCredential,
        auto_select: false,
      });
      initializedClientId = clientId;
    }

    host.hidden = false;
    if (shell) shell.hidden = false;
    if (setupNote) setupNote.hidden = true;
    const isRegister = window.CourseHub.store.authTab.get() === "register";
    if (shell && shell !== observedButtonShell && typeof ResizeObserver !== "undefined") {
      buttonSizeObserver?.disconnect();
      observedButtonShell = shell;
      buttonSizeObserver = new ResizeObserver(scheduleButtonResize);
      buttonSizeObserver.observe(shell);
    }
    const availableWidth = Math.floor(shell?.getBoundingClientRect().width || host.clientWidth);
    if (availableWidth < 1) return;
    const width = Math.min(400, Math.max(200, availableWidth));
    const useFullLabel = width >= 280;
    const buttonText = isRegister
      ? (useFullLabel ? "signup_with" : "signup")
      : (useFullLabel ? "signin_with" : "signin");
    const buttonConfig = `${clientId}|${isRegister ? "register" : "login"}|${width}|${buttonText}`;
    if (host.dataset.googleButtonConfig === buttonConfig && host.childElementCount) {
      fitClickLayer(host);
      return;
    }

    host.innerHTML = "";
    window.google.accounts.id.renderButton(host, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: buttonText,
      shape: "rectangular",
      logo_alignment: "left",
      locale: "ar",
      width,
    });
    host.dataset.googleButtonConfig = buttonConfig;
    requestAnimationFrame(() => fitClickLayer(host));
  }

  function fitClickLayer(host) {
    const iframe = host.querySelector("iframe");
    if (!iframe || !host.isConnected) return;
    const shell = host.closest(".google-signin-shell");
    const shellWidth = shell?.clientWidth || host.clientWidth;
    const shellHeight = shell?.clientHeight || host.clientHeight;
    const frameWidth = iframe.offsetWidth;
    const frameHeight = iframe.offsetHeight;
    if (!shellWidth || !shellHeight || !frameWidth || !frameHeight) return;
    iframe.style.transformOrigin = "center center";
    iframe.style.transform = `scale(${shellWidth / frameWidth}, ${shellHeight / frameHeight})`;
  }

  function scheduleButtonResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(renderButton, 120);
  }

  window.addEventListener("resize", scheduleButtonResize, { passive: true });
  window.visualViewport?.addEventListener("resize", scheduleButtonResize, { passive: true });

  async function handleCredential(response) {
    if (submitting) return;
    const idToken = String(response?.credential || "");
    if (!idToken) return utils.toast("لم نستلم بيانات تسجيل الدخول من Google.", "err");

    submitting = true;
    try {
      const result = await api.googleSignIn(idToken);
      if (result?.registrationRequired) {
        window.CourseHub.features.register.actions.beginGoogleRegistration(idToken, result);
        return;
      }
      await window.CourseHub.features.auth.completeGoogleLogin(result);
    } catch (error) {
      utils.toast(error?.message || "تعذر تسجيل الدخول باستخدام Google.", "err");
    } finally {
      submitting = false;
    }
  }

  return { renderButton };
})();
