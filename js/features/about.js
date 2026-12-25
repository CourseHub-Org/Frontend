/** CourseHub team page. */
window.CourseHub = window.CourseHub || {};
window.CourseHub.features = window.CourseHub.features || {};

window.CourseHub.features.about = (() => {
  const members = [
    { name: "Eslam Seadawi", role: "Team Leader" },
    { name: "Ahmed Hazem" },
    { name: "Mohamed Hossam" },
    { name: "Rawan Gamal" },
    { name: "NourEl-Dien Nwara" },
    { name: "Sara Ahmed" },
    { name: "Basem Saeed" },
    { name: "Ahmed Essam" },
  ];

  const links = [
    { label: "Email", value: "bleeye.team@gmail.com", href: "mailto:bleeye.team@gmail.com", icon: "mail" },
    { label: "LinkedIn", value: "LinkedIn", href: "https://www.linkedin.com/company/bleeye/posts/", icon: "in" },
    { label: "Facebook", value: "Facebook", href: "https://www.facebook.com/profile.php?id=61595497857755", icon: "f" },
    { label: "Website", value: "bleeye-website.pages.dev", href: "https://bleeye-website.pages.dev/", icon: "language" },
  ];

  function render() {
    return `
      <section class="about-page" dir="ltr" aria-labelledby="about-title">
        <header class="about-heading">
          <span class="about-kicker">BleEye · CourseHub</span>
          <h1 id="about-title">Contact Us</h1>
          <p>Get in touch with BleEye and meet the team behind CourseHub.</p>
        </header>
        <div class="about-contact" aria-label="BleEye contact links">
          ${links.map(({ label, value, href, icon }) => `
            <a class="about-contact__link" href="${href}" ${href.startsWith("https:") ? 'target="_blank" rel="noopener noreferrer"' : ""} aria-label="${label}: ${value}">
              <span class="about-contact__icon ${icon === "in" || icon === "f" ? "about-contact__icon--brand" : ""}" aria-hidden="true">${icon === "mail" ? '<span class="material-symbols-rounded">mail</span>' : icon === "language" ? '<span class="material-symbols-rounded">language</span>' : icon}</span>
              <span class="about-contact__text"><small>${label}</small><strong>${value}</strong></span>
            </a>`).join("")}
        </div>
        <section class="about-cohort" aria-label="Team background">
          <span class="material-symbols-rounded" aria-hidden="true">school</span>
          <p>All team members are from the <strong>2023 cohort</strong> of the <strong>Faculty of Computers and Information, October University</strong>.</p>
        </section>
        <div class="about-team-heading"><h2>Our Team</h2><span>8 members</span></div>
        <ul class="about-team" aria-label="CourseHub team members">
          ${members.map(({ name, role }, index) => `
            <li class="about-member">
              <span class="about-member__number">${String(index + 1).padStart(2, "0")}</span>
              <span class="about-member__name">${name}${role ? `<small>${role}</small>` : ""}</span>
              <span class="about-member__icon material-symbols-rounded" aria-hidden="true">person</span>
            </li>`).join("")}
        </ul>
      </section>`;
  }

  return { render };
})();
