/** Public contact form for CourseHub questions and complaints. */
window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.contact = (() => {
  const api = window.CourseHub.api;
  const utils = window.CourseHub.utils;
  const { escapeHtml: e, icon } = utils;

  function render() {
    return `
      <section class="contact-page" dir="rtl">
        <header class="mb-5">
          <h1 class="text-2xl font-extrabold text-p">تواصل معنا</h1>
          <p class="text-sm text-mu mt-1">اكتب شكواك أو استفسارك، وفريق CourseHub هيرد عليك على بريدك الإلكتروني.</p>
        </header>
        <div class="contact-card card">
          <a class="contact-email" href="mailto:coursehub.platform.official@gmail.com">
            ${icon("mail")}<span dir="ltr">coursehub.platform.official@gmail.com</span>
          </a>
          <form class="contact-form" onsubmit="App.submitContactMessage(event)">
            <label>الاسم
              <input class="input" name="name" maxlength="120" autocomplete="name" required>
            </label>
            <label>بريدك الإلكتروني
              <input class="input" name="email" type="email" maxlength="254" autocomplete="email" required dir="ltr">
            </label>
            <label>عنوان الرسالة
              <input class="input" name="subject" maxlength="120" required>
            </label>
            <label>الشكوى أو الاستفسار
              <textarea class="input" name="message" rows="6" maxlength="3000" required></textarea>
            </label>
            <button class="btn justify-center" type="submit">${icon("send")} إرسال الرسالة</button>
          </form>
        </div>
      </section>`;
  }

  async function submitContactMessage(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form));
    utils.setLoading(button, true, "جارٍ إرسال الرسالة...");
    try {
      await api.sendContactMessage({
        name: String(data.name || "").trim(),
        email: String(data.email || "").trim(),
        subject: String(data.subject || "").trim(),
        message: String(data.message || "").trim(),
      });
      form.reset();
      utils.toast("تم إرسال رسالتك بنجاح. شكرًا لتواصلك معنا.", "ok");
    } catch (error) {
      utils.toast(error?.message || "تعذر إرسال الرسالة. حاول مرة أخرى أو راسلنا مباشرة.", "err");
    } finally {
      utils.setLoading(button, false);
    }
  }

  return { render, actions: { submitContactMessage } };
})();
