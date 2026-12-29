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
    const role = String(person.role || "").toLowerCase();
    const scope = String(person.adminScope || "").toLowerCase();
    if (role && role !== "admin") return "";
    if (scope === "cohort") return "batch";
    if (scope === "system" && (!role || role === "admin")) return "super";
    return null;
  }

  function image(type) {
    if (!files[type]) return "";
    return `<img class="role-badge role-badge--${type}" src="${files[type]}" alt="${labels[type]}" title="${labels[type]}" width="20" height="20">`;
  }

  function knownPerson(id) {
    const store = window.CourseHub.store;
    const current = store?.getCurrentUser();
    if (current && String(current.id) === String(id)) return current;
    return store?.getState().resources.find(item =>
      String(item.uploader?.id) === String(id) && kind(item.uploader) !== null
    )?.uploader;
  }

  function badge(person) {
    const id = typeof person === "object" ? person?.id : person;
    const type = kind(typeof person === "object" ? person : null) ??
      (id != null ? kind(knownPerson(id)) : null) ??
      (id != null ? cache.get(String(id)) : null);
    if (type != null) return image(type);
    if (id == null || !window.CourseHub.store?.getCurrentUser()) return "";
    return `<span class="role-badge-pending" data-role-badge-id="${escape(id)}" aria-hidden="true"></span>`;
  }

  function pump() {
    while (active < 3 && queue.length) {
      const id = queue.shift();
      active++;
      window.CourseHub.api.getPublicProfile(id).then(person => {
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
