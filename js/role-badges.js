window.CourseHub = window.CourseHub || {};
window.CourseHub.roleBadges = (() => {
  const cache = new Map();
  const attempted = new Set();
  const queued = new Set();
  const queue = [];
  let active = 0;
  const labels = { super: "السوبر أدمن", batch: "أدمن الدفعة", student: "طالب" };
  let badgeSequence = 0;
  const escape = value => window.CourseHub.utils.escapeHtml(value);
  const personId = person => typeof person === "object" && person !== null
    ? (person.userId ?? person.id ?? person.studentId) : person;

  function kind(person) {
    if (!person) return null;
    const normalize = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const roleName = value => normalize(typeof value === "object" ? value?.name : value);
    const publicBadge = normalize(person.adminBadge);
    if (publicBadge === "superadmin") return "super";
    if (publicBadge === "cohortadmin" || publicBadge === "batchadmin") return "batch";
    const roles = [person.role, person.roleName, ...(Array.isArray(person.roles) ? person.roles : [])]
      .map(roleName).filter(Boolean);
    const scope = normalize(person.adminScope);
    if (roles.some(role => ["superadmin", "systemadmin", "superadministrator", "systemadministrator"].includes(role))) return "super";
    if (roles.some(role => ["cohortadmin", "batchadmin", "cohortadministrator", "batchadministrator"].includes(role))) return "batch";
    if (roles.includes("admin") || roles.includes("administrator") || !roles.length) {
      if (["cohort", "batch"].includes(scope)) return "batch";
      if (["system", "global"].includes(scope)) return "super";
    }
    if (roles.length && !roles.some(role => ["admin", "administrator"].includes(role))) return "";
    return null;
  }

  function drawBadge(type) {
    if (!labels[type]) return "";
    const superAdmin = type === "super";
    const student = type === "student";
    const metal = superAdmin ? "#e8bd65" : student ? "#54cbb2" : "#c5d7ed";
    const light = superAdmin ? "#fff0af" : student ? "#c1fff0" : "#f0f7ff";
    const dark = superAdmin ? "#17191e" : student ? "#103b39" : "#142740";
    const gradient = `role-badge-metal-${++badgeSequence}`;
    const leaves = Array.from({ length: 9 }, (_, index) => {
      const t = index / 8;
      const x = 32 - 11 * Math.sin(t * Math.PI * .78);
      const y = 65 - 39 * t;
      const angle = -10 - 35 * t;
      return `<path d="M0 0 Q2 -3.8 6.5 -3.8 Q4.5 -.8 0 0Z" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)})"/>`;
    }).join("");
    const emblem = superAdmin
      ? `<path d="M30 39 40 47 50 32 60 47 70 39 65 59H35Z M35 62H65V66H35Z"/>
         <circle cx="30" cy="37" r="2.4"/><circle cx="50" cy="30" r="2.7"/><circle cx="70" cy="37" r="2.4"/>`
      : student
        ? `<path d="M28 39Q39 36 49 44V61Q39 54 28 57Z M51 44Q61 36 72 39V57Q61 54 51 61Z"/>
           <path d="M50 29 52 34 57 36 52 38 50 43 48 38 43 36 48 34Z"/>`
        : `<path d="M25 41 50 30 75 41 50 52Z M35 49 50 55 65 49V57Q50 65 35 57Z M72 43H74V58H72Z M71 57H75L76 63H70Z"/>`;
    const star = (x, y, size) => `<path d="M0 -1 .24 -.3 1 -.3 .4 .15 .65 .9 0 .45 -.65 .9 -.4 .15 -1 -.3 -.24 -.3Z" transform="translate(${x} ${y}) scale(${size})"/>`;
    const caption = superAdmin ? "SUPER ADMIN" : student ? "STUDENT" : "BATCH ADMIN";
    const curvedCaption = [...caption].map((letter, index) => {
      const angle = Math.PI / 2 + ((caption.length - 1) / 2 - index) * 4.7 / 34;
      const x = 50 + 34 * Math.cos(angle);
      const y = 50 + 34 * Math.sin(angle);
      const rotation = angle * 180 / Math.PI - 90;
      return `<text x="0" y="0" transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rotation.toFixed(2)})" text-anchor="middle" font-family="Arial,sans-serif" font-size="7.2" font-weight="700">${letter}</text>`;
    }).join("");
    return `<svg class="role-badge role-badge--${type}" viewBox="0 0 100 100" width="20" height="20" role="img" aria-label="${labels[type]}" xmlns="http://www.w3.org/2000/svg">
      <title>${labels[type]}</title>
      <defs><linearGradient id="${gradient}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${light}"/><stop offset=".5" stop-color="${metal}"/><stop offset="1" stop-color="${light}"/></linearGradient></defs>
      <circle cx="50" cy="50" r="49" fill="${dark}"/>
      <circle cx="50" cy="50" r="46" fill="none" stroke="url(#${gradient})" stroke-width="1.8"/>
      <circle cx="50" cy="50" r="43.5" fill="none" stroke="${metal}" stroke-width=".6" opacity=".8"/>
      <g fill="url(#${gradient})">${leaves}<g transform="translate(100 0) scale(-1 1)">${leaves}</g>
        ${star(50, 17, 2.7)}${superAdmin ? star(43, 19, 2.1) + star(57, 19, 2.1) : ""}
        <g transform="translate(50 48) scale(.85) translate(-50 -48)">${emblem}</g>
        ${curvedCaption}
      </g></svg>`;
  }

  function knownPerson(id) {
    const data = window.CourseHub.data;
    if (data?.isLocalPreview) {
      const previewPerson = data.previewLeaderboard().items.find(person => String(person.id) === String(id));
      if (previewPerson) return previewPerson;
    }
    const store = window.CourseHub.store;
    const current = store?.getCurrentUser();
    if (current && String(current.id) === String(id)) return current;
    for (const item of store?.getState().resources || []) {
      for (const person of [item.uploader, item.approvedBy]) {
        if (person && String(personId(person)) === String(id) && kind(person)) return person;
      }
    }
    return null;
  }

  function remember(person, notify = false) {
    const id = personId(person);
    const type = typeof person === "object" ? kind(person) : null;
    if (id == null || !type) return;
    const key = String(id);
    cache.set(key, type);
    if (notify) refreshPending();
  }

  function refreshPending() {
    document.querySelectorAll("[data-role-badge-id]").forEach(node => {
      const type = cache.get(node.dataset.roleBadgeId);
      if (type) node.outerHTML = drawBadge(type);
    });
  }

  function rememberResources(resources) {
    for (const resource of resources || []) {
      remember(resource.uploader);
      remember(resource.approvedBy);
    }
    refreshPending();
  }

  function badge(person) {
    const id = personId(person);
    const supplied = kind(typeof person === "object" ? person : null);
    if (supplied) remember(person);
    const type = (id != null ? cache.get(String(id)) : null) ||
      (supplied !== null ? supplied : (id != null ? kind(knownPerson(id)) : null));
    if (type != null) return drawBadge(type);
    if (id == null || window.CourseHub.data?.isLocalPreview) return "";
    return `<span class="role-badge-pending" data-role-badge-id="${escape(id)}" aria-hidden="true"></span>`;
  }

  function profileBadge(person) {
    const id = personId(person);
    const supplied = kind(person);
    const type = (id != null ? cache.get(String(id)) : null) || supplied || (id != null ? kind(knownPerson(id)) : null);
    if (type) { remember(person); return drawBadge(type); }
    if (supplied === "" || id == null || window.CourseHub.data?.isLocalPreview) return drawBadge("student");
    return `<span class="profile-role-pending" data-role-badge-id="${escape(id)}">${drawBadge("student")}</span>`;
  }

  async function loadBadgePerson(id) {
    const api = window.CourseHub.api;
    const signedIn = Boolean(window.CourseHub.store?.getCurrentUser());
    let person;
    try {
      person = await api.getPublicProfile(id, { publicOnly: true });
    } catch (error) {
      if (!signedIn) throw error;
      return api.getPublicProfile(id);
    }
    if (kind(person) === null && signedIn) return api.getPublicProfile(id);
    return person;
  }

  function pump() {
    while (active < 3 && queue.length) {
      const id = queue.shift();
      active++;
      loadBadgePerson(id).then(person => {
        if (kind(person)) remember({ ...person, userId: id }, true);
      }).catch(() => {}).finally(() => {
        attempted.add(id);
        queued.delete(id);
        active--;
        pump();
      });
    }
  }

  function requestBadge(node) {
    const id = node.dataset.roleBadgeId;
    if (!id || queued.has(id) || attempted.has(id)) return;
    if (cache.has(id)) {
      node.outerHTML = drawBadge(cache.get(id));
      return;
    }
    queued.add(id);
    queue.push(id);
    pump();
  }

  const visibility = typeof IntersectionObserver === "function"
    ? new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      visibility.unobserve(entry.target);
      requestBadge(entry.target);
    }), { rootMargin: "100px" }) : null;
  function observe(root) {
    if (root.nodeType !== 1) return;
    const nodes = [...root.querySelectorAll("[data-role-badge-id]")];
    if (root.matches("[data-role-badge-id]")) nodes.push(root);
    nodes.forEach(node => visibility ? visibility.observe(node) : requestBadge(node));
  }
  new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(observe)))
    .observe(document.documentElement, { childList: true, subtree: true });
  observe(document.documentElement);
  return { badge, profileBadge, rememberResources, personId };
})();
