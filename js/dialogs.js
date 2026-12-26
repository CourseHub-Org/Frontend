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
  } = {}) {
    return new Promise(resolve => {
      const previousFocus = document.activeElement;
      const id = ++sequence;
      const dialog = document.createElement("dialog");
      dialog.className = `app-dialog${danger ? " app-dialog--danger" : ""}${hideCancel ? " app-dialog--single" : ""}`;
      dialog.setAttribute("aria-labelledby", `app-dialog-title-${id}`);
      if (message) dialog.setAttribute("aria-describedby", `app-dialog-message-${id}`);

      const panel = document.createElement("section");
      panel.className = "app-dialog__panel";
      panel.setAttribute("role", prompt ? "dialog" : "alertdialog");
      const mark = document.createElement("span");
      mark.className = "app-dialog__mark";
      mark.setAttribute("aria-hidden", "true");
      mark.textContent = danger ? "!" : prompt ? "✎" : "?";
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
      dialog.append(panel);

      let settled = false;
      const finish = value => {
        if (settled) return;
        settled = true;
        dialog.close();
        dialog.remove();
        if (previousFocus?.isConnected && typeof previousFocus.focus === "function") previousFocus.focus({ preventScroll: true });
        resolve(value);
      };

      cancel.addEventListener("click", () => finish(prompt ? null : false));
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

  return { confirm, prompt };
})();
