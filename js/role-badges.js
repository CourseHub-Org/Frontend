window.CourseHub = window.CourseHub || {};
window.CourseHub.roleBadges = (() => {
  const cache = new Map();
  const queued = new Set();
  const queue = [];
  let active = 0;
  const labels = { super: "السوبر أدمن", batch: "أدمن الدفعة" };
  const files = { super: "assets/super-admin-badge.svg", batch: "assets/batch-admin-badge.svg" };
  const escape = value => window.CourseHub.utils.escapeHtml(value);

  function kind(person) {
    if (!person) return null;
    const normalize = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const roleName = value => normalize(typeof value === "object" ? value?.name : value);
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

  function image(type) {
    if (!files[type]) return "";
    return `<img class="role-badge role-badge--${type}" src="${files[type]}" alt="${labels[type]}" title="${labels[type]}" width="20" height="20">`;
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
    return store?.getState().resources.find(item =>
      String(item.uploader?.id) === String(id) && kind(item.uploader) !== null
    )?.uploader;
  }

  function badge(person) {
    const id = typeof person === "object" ? person?.id : person;
    const supplied = kind(typeof person === "object" ? person : null);
    if (id != null && supplied != null) cache.set(String(id), supplied);
    const type = supplied ??
      (id != null ? kind(knownPerson(id)) : null) ??
      (id != null ? cache.get(String(id)) : null);
    if (type != null) return image(type);
    if (id == null || window.CourseHub.data?.isLocalPreview) return "";
    return `<span class="role-badge-pending" data-role-badge-id="${escape(id)}" aria-hidden="true"></span>`;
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
        const type = kind(person) || "";
        cache.set(id, type);
        document.querySelectorAll("[data-role-badge-id]").forEach(node => {
          if (node.dataset.roleBadgeId !== id) return;
          node.outerHTML = image(type);
        });
      }).catch(() => {}).finally(() => {
        queued.delete(id);
        active--;
        pump();
      });
    }
  }

  function requestBadge(node) {
    const id = node.dataset.roleBadgeId;
    if (!id || queued.has(id)) return;
    if (cache.has(id)) {
      node.outerHTML = image(cache.get(id));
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
  return { badge, image };
})();
