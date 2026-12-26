/** CourseHub team page. */
window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.about = (() => {
  const members = [
    { name: "Eslam Seadawi", role: "Team Leader", linkedin: "https://www.linkedin.com/in/eslam-seadawi/" },
    { name: "Ahmed Hazem", linkedin: "https://www.linkedin.com/in/ahmed-hazem-695912298/" },
    { name: "Mohamed Hossam", linkedin: "https://www.linkedin.com/in/mo7amed-7ossam/" },
    { name: "Rawan Gamal", gender: "female", linkedin: "https://www.linkedin.com/in/rawan-gamal-r915/" },
    { name: "NourEl-Dien Nwara", linkedin: "https://www.linkedin.com/in/nour-el-dien-nwara/" },
    { name: "Sara Ahmed", gender: "female", linkedin: "https://www.linkedin.com/in/saravahmedd/" },
    { name: "Basem Saeed", linkedin: "https://www.linkedin.com/in/bassem-saeed-7b4a61298/" },
    { name: "Ahmed Essam", linkedin: "https://www.linkedin.com/in/ahmed-albakir" },
  ];

  const links = [
    { label: "Email", value: "bleeye.team@gmail.com", href: "mailto:bleeye.team@gmail.com", icon: "email" },
    { label: "LinkedIn", value: "Follow us on LinkedIn", href: "https://www.linkedin.com/company/bleeye/posts/", icon: "linkedin" },
    { label: "Facebook", value: "Follow us on Facebook", href: "https://www.facebook.com/profile.php?id=61595497857755", icon: "facebook" },
    { label: "Website", value: "bleeye-website.pages.dev", href: "https://bleeye-website.pages.dev/", icon: "website" },
  ];

  function linkIcon(name) {
    const paths = {
      email: '<path d="M4 6h16v12H4z"/><path d="m4 7 8 6 8-6"/>',
      linkedin: '<path d="M6.5 9v9M6.5 6.5v.1M10.5 18v-5a3 3 0 0 1 6 0v5M10.5 10v8"/><circle cx="6.5" cy="6.5" r=".5"/>',
      facebook: '<path d="M14 20v-7h2.3l.4-2.7H14V8.6c0-.8.3-1.3 1.4-1.3h1.4V4.9c-.7-.1-1.4-.2-2.1-.2-2.1 0-3.6 1.3-3.6 3.7v1.9H9V13h2.1v7z"/>',
      website: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
      member: '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/>',
      memberFemale: '<path d="M6 20a6 6 0 0 1 12 0"/><path d="M7 10a5 5 0 0 1 10 0v2c0 2.8-2.2 5-5 5s-5-2.2-5-5z"/><path d="M7.2 9c.5-3.1 2.1-4.7 4.8-4.7S16.3 5.9 16.8 9M7.1 10.5 5 13M16.9 10.5 19 13"/>',
      leader: '<path d="M5 21V4"/><path d="M5 5c5-3 8 3 14 0v10c-6 3-9-3-14 0"/>',
      school: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3.5 3 8.5 3 12 0v-5M22 9v6"/>',
    };
    const brandClass = name === "linkedin" || name === "facebook" ? ` about-icon--${name}` : "";
    return `<svg class="about-icon${brandClass}" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.member}</svg>`;
  }

  function render() {
    return `
      <section class="about-page" dir="ltr" aria-labelledby="about-title">
        <header class="about-heading">
          <div class="about-brand">
            <span class="about-brand__logo"><img src="assets/coursehub-logo.webp?v=brand-3" alt="CourseHub logo" width="58" height="58"></span>
            <span>CourseHub</span>
          </div>
          <h1 id="about-title">Meet the Team</h1>
          <p>Meet the CourseHub team behind the platform.</p>
        </header>
        <div class="about-contact" aria-label="CourseHub contact links">
          ${links.map(({ label, value, href, icon }) => `
            <a class="about-contact__link about-contact__link--${icon}" href="${href}" ${href.startsWith("https:") ? 'target="_blank" rel="noopener noreferrer"' : ""} aria-label="${label}: ${value}">
              <span class="about-contact__icon">${linkIcon(icon)}</span>
              <span class="about-contact__text"><small>${label}</small><strong>${value}</strong></span>
              <span class="about-contact__arrow" aria-hidden="true">↗</span>
            </a>`).join("")}
        </div>
        <section class="about-cohort" dir="rtl" aria-label="خلفية الفريق">
          <span class="about-cohort__icon">${linkIcon("school")}</span>
          <p>إحنا فريق CourseHub، وكلنا من <strong>دفعة 2023</strong> بكلية الحاسبات والمعلومات في <strong>جامعة 6 أكتوبر</strong>.</p>
        </section>
        <div class="about-team-heading"><h2>Our Team</h2><span>8 members</span></div>
        <ul class="about-team" aria-label="CourseHub team members">
          ${members.map(({ name, role, gender, linkedin }, index) => `
            <li class="about-member${role ? " about-member--leader" : ""}${index === members.length - 1 ? " about-member--last" : ""}">
              <span class="about-member__icon${role ? " about-member__icon--leader" : ""}">${linkIcon(role ? "leader" : gender === "female" ? "memberFemale" : "member")}</span>
              <span class="about-member__name">${name}${role ? `<small>${role}</small>` : ""}${linkedin ? `<a class="about-member__linkedin" href="${linkedin}" target="_blank" rel="noopener noreferrer" aria-label="${name} on LinkedIn">${linkIcon("linkedin")}<span>LinkedIn</span></a>` : ""}</span>
            </li>`).join("")}
        </ul>
      </section>`;
  }

  return { render };
})();
