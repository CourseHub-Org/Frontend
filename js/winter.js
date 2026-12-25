(() => {
  const root = document.documentElement;
  const button = document.getElementById("winter-toggle");
  try {
    root.dataset.winter = localStorage.getItem("coursehub_winter") === "off" ? "off" : "on";
  } catch (_) {
    root.dataset.winter = "on";
  }
  function updateButton() {
    if (!button) return;
    const enabled = root.dataset.winter !== "off";
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = enabled ? "❄ إيقاف أجواء الشتاء" : "❄ تشغيل أجواء الشتاء";
  }
  button?.addEventListener("click", () => {
    root.dataset.winter = root.dataset.winter === "off" ? "on" : "off";
    try { localStorage.setItem("coursehub_winter", root.dataset.winter); } catch (_) {}
    updateButton();
  });
  updateButton();
})();
