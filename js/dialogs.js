window.CourseHub = window.CourseHub || {};

window.CourseHub.dialogs = (() => {
  let sequence = 0;

  function ask({
    title = "تأكيد الإجراء",
    message = "",
    confirmText = "تأكيد",
    cancelText = "إلغاء",
    danger = false,
    prompt = false,
    defaultValue = "",
    placeholder = "",
    multiline = false,
    maxLength = 1000,
    required = false,
    readOnly = false,
    hideCancel = false,
    login = false,
  } = {}) {
    return new Promise(resolve => {
      const previousFocus = document.activeElement;
      const id = ++sequence;
      const dialog = document.createElement("dialog");
      dialog.className = `app-dialog${danger ? " app-dialog--danger" : ""}${hideCancel ? " app-dialog--single" : ""}${login ? " app-dialog--login" : ""}`;
      dialog.dir = "rtl";
      dialog.setAttribute("aria-labelledby", `app-dialog-title-${id}`);
      if (message) dialog.setAttribute("aria-describedby", `app-dialog-message-${id}`);

      const panel = document.createElement("section");
      panel.className = "app-dialog__panel";
      panel.setAttribute("role", prompt ? "dialog" : "alertdialog");
      const mark = document.createElement("span");
      mark.className = "app-dialog__mark";
      mark.setAttribute("aria-hidden", "true");
      if (login) mark.innerHTML = window.CourseHub.utils.icon("person");
      else mark.textContent = danger ? "!" : prompt ? "✎" : "?";
      const heading = document.createElement("h2");
      heading.className = "app-dialog__title";
      heading.id = `app-dialog-title-${id}`;
      heading.textContent = title;
      panel.append(mark, heading);

      if (message) {
        const copy = document.createElement("p");
        copy.className = "app-dialog__message";
        copy.id = `app-dialog-message-${id}`;
        copy.textContent = message;
        panel.append(copy);
      }

      let field = null;
      let fieldError = null;
      if (prompt) {
        field = document.createElement(multiline ? "textarea" : "input");
        field.className = "app-dialog__input";
        field.value = defaultValue;
        field.placeholder = placeholder;
        field.maxLength = maxLength;
        field.readOnly = readOnly;
        if (multiline) {
          field.rows = 4;
          field.style.resize = "vertical";
        }
        fieldError = document.createElement("p");
        fieldError.className = "app-dialog__error";
        fieldError.setAttribute("role", "alert");
        fieldError.hidden = true;
        panel.append(field, fieldError);
      }

      const actions = document.createElement("div");
      actions.className = "app-dialog__actions";
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "app-dialog__button app-dialog__button--secondary";
      cancel.textContent = cancelText;
      cancel.hidden = hideCancel;
      const submit = document.createElement("button");
      submit.type = "button";
      submit.className = `app-dialog__button ${danger ? "app-dialog__button--danger" : "app-dialog__button--primary"}`;
      submit.textContent = confirmText;
      if (!hideCancel) actions.append(cancel);
      actions.append(submit);
      panel.append(actions);

      let googleHost = null;
      if (login && String(window.CH_GOOGLE_CLIENT_ID || "").trim()) {
        const googleWrap = document.createElement("div");
        googleWrap.className = "app-dialog__google";
        const divider = document.createElement("div");
        divider.className = "auth-social-divider";
        divider.innerHTML = "<span>أو</span>";
        const shell = document.createElement("div");
        shell.className = "google-signin-shell";
        googleHost = document.createElement("div");
        googleHost.className = "google-signin-button";
        googleHost.dir = "ltr";
        shell.append(googleHost);
        googleWrap.append(divider, shell);
        panel.append(googleWrap);
      }

      dialog.append(panel);

      let settled = false;
      const finish = value => {
        if (settled) return;
        settled = true;
        if (googleHost) window.CourseHub.features?.googleAuth?.setDialogContext?.(null, null);
        dialog.close();
        dialog.remove();
        if (previousFocus?.isConnected && typeof previousFocus.focus === "function") previousFocus.focus({ preventScroll: true });
        resolve(value);
      };

      cancel.addEventListener("click", () => finish(prompt ? null : false));
      if (login) {
        const close = document.createElement("button");
        close.type = "button";
        close.className = "app-dialog__close";
        close.setAttribute("aria-label", "إغلاق");
        close.textContent = "×";
        close.addEventListener("click", () => finish(false));
        panel.prepend(close);
      }
      submit.addEventListener("click", () => {
        if (!prompt) return finish(true);
        const value = field.value;
        if (required && !value.trim()) {
          fieldError.textContent = "اكتب سببًا قبل ما تكمل.";
          fieldError.hidden = false;
          field.setAttribute("aria-invalid", "true");
          field.focus();
          return;
        }
        finish(value);
      });
      field?.addEventListener("input", () => {
        fieldError.hidden = true;
        field.removeAttribute("aria-invalid");
      });
      dialog.addEventListener("cancel", event => {
        event.preventDefault();
        finish(prompt ? null : false);
      });
      dialog.addEventListener("click", event => {
        if (event.target === dialog) finish(prompt ? null : false);
      });
      dialog.addEventListener("close", () => {
        if (!settled) {
          settled = true;
          dialog.remove();
          resolve(prompt ? null : false);
        }
      });

      document.body.append(dialog);
      dialog.showModal();
      requestAnimationFrame(() => {
        if (googleHost) {
          const googleAuth = window.CourseHub.features?.googleAuth;
          googleAuth?.setDialogContext?.(() => finish(false), googleHost);
          googleAuth?.renderInto?.(googleHost, { isRegister: false, isDialog: true });
        }
        if (field) {
          field.focus();
          if (readOnly) field.select();
        } else submit.focus();
      });
    });
  }

  function confirm(message, options = {}) {
    return ask({ ...options, message, prompt: false });
  }

  function prompt(message, options = {}) {
    return ask({ ...options, message, prompt: true });
  }

  async function requireLogin(action) {
    const store = window.CourseHub.store;
    if (store.getCurrentUser()?.id && !store.isGuest()) return true;
    const proceed = await ask({
      title: "سجّل الدخول للمتابعة",
      message: `تحتاج تسجّل الدخول عشان ${action}.`,
      confirmText: "تسجيل الدخول", hideCancel: true, login: true,
    });
    if (proceed) {
      window.CourseHub.features?.auth?.rememberReturnHash?.(location.hash);
      location.hash = "auth";
    }
    return false;
  }

  return { confirm, prompt, requireLogin };
})();
