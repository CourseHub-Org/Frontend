/** Short terms page for CourseHub. */
window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.terms = (() => {
  function render() {
    return `
      <section class="terms-page" dir="ltr" aria-labelledby="terms-title">
        <header class="terms-heading">
          <span class="material-symbols-rounded" aria-hidden="true">gavel</span>
          <h1 id="terms-title">Terms of Use</h1>
          <p>By using CourseHub, you agree to use the platform responsibly and for educational purposes.</p>
        </header>
        <div class="terms-card card">
          <h2>Using CourseHub</h2>
          <p>Keep your account information secure. Do not upload, share, or use materials in a way that violates the rights of others or applicable university rules.</p>
          <h2>Shared materials</h2>
          <p>Shared files and study resources are provided by their contributors. Review materials before relying on them, and respect the original authors and any usage restrictions.</p>
          <h2>External links</h2>
          <p>CourseHub may link to third-party websites, including BleEye. Those websites have their own content and terms.</p>
          <h2>Questions</h2>
          <p>For questions about these terms, <a href="#about">contact the BleEye team</a>.</p>
        </div>
      </section>`;
  }

  return { render };
})();
