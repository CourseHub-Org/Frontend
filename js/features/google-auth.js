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

  let activeDialogClose = null;
  let activeDialogHost = null;

  function setDialogContext(closeFn, hostEl) {
    activeDialogClose = typeof closeFn === "function" ? closeFn : null;
    activeDialogHost = hostEl || null;
  }

  function renderInto(host, { isRegister = false, isDialog = false } = {}) {
    if (!host) return;
    const clientId = String(window.CH_GOOGLE_CLIENT_ID || "").trim();
    if (!clientId) {
      host.hidden = true;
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
    const isDark = document.documentElement.dataset.theme === "dark";
    const shell = host.parentElement;
    if (!isDialog && shell && shell !== observedButtonShell && typeof ResizeObserver !== "undefined") {
      buttonSizeObserver?.disconnect();
      observedButtonShell = shell;
      buttonSizeObserver = new ResizeObserver(scheduleButtonResize);
      buttonSizeObserver.observe(shell);
    }
    const availableWidth = Math.floor(shell?.getBoundingClientRect().width || host.clientWidth);
    if (availableWidth < 1) return;
    const width = Math.min(400, Math.max(1, availableWidth - 2));
    const useFullLabel = width >= 300;
    const buttonText = isRegister
      ? (useFullLabel ? "signup_with" : "signup")
      : (useFullLabel ? "signin_with" : "signin");
    const buttonConfig = `${clientId}|${isRegister ? "register" : "login"}|${isDark ? "dark" : "light"}|${width}|${buttonText}|${isDialog ? "dialog" : "page"}`;
    if (host.dataset.googleButtonConfig === buttonConfig && host.childElementCount) return;

    host.innerHTML = "";
    window.google.accounts.id.renderButton(host, {
      type: "standard",
      theme: "filled_blue",
      size: isDialog ? "large" : "medium",
      text: buttonText,
      shape: "pill",
      logo_alignment: "left",
      locale: "ar",
      width,
    });
    host.dataset.googleButtonConfig = buttonConfig;
  }

  function renderButton() {
    const host = document.getElementById("google-signin-button");
    const setupNote = document.getElementById("google-signin-config-note");
    const clientId = String(window.CH_GOOGLE_CLIENT_ID || "").trim();

    if (host) {
      if (!clientId) {
        host.hidden = true;
        if (setupNote) setupNote.hidden = false;
      } else {
        if (setupNote) setupNote.hidden = true;
        const isRegister = window.CourseHub.store.authTab.get() === "register";
        renderInto(host, { isRegister, isDialog: false });
      }
    }

    if (activeDialogHost?.isConnected) {
      renderInto(activeDialogHost, { isRegister: false, isDialog: true });
    }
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
    const closeDialog = activeDialogClose;
    const openedFromDialog = Boolean(closeDialog);
    try {
      const rememberMe = await utils.confirm(
        "هل تريد البقاء مسجل الدخول لمدة 30 يومًا على هذا الجهاز؟",
        {
          title: "تذكرني (Remember Me)",
          confirmText: "نعم، تذكرني 30 يومًا",
          cancelText: "لا، الجلسة العادية",
        }
      );
      const result = await api.googleSignIn(idToken, rememberMe);
      if (result?.registrationRequired) {
        if (openedFromDialog) {
          window.CourseHub.features?.auth?.rememberReturnHash?.(location.hash);
          closeDialog?.();
        }
        window.CourseHub.features.register.actions.beginGoogleRegistration(idToken, result, rememberMe);
        if (location.hash !== "#auth") location.hash = "auth";
        return;
      }
      if (openedFromDialog) {
        window.CourseHub.features?.auth?.rememberReturnHash?.(location.hash);
        closeDialog?.();
      }
      await window.CourseHub.features.auth.completeGoogleLogin(result);
    } catch (error) {
      utils.toast(error?.message || "تعذر تسجيل الدخول باستخدام Google.", "err");
    } finally {
      submitting = false;
    }
  }

  return { renderButton, renderInto, setDialogContext };
})();
