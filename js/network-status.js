(() => {
  const banner = document.getElementById("network-status");
  if (!banner) return;
  let hideTimer = 0;

  function showOffline() {
    clearTimeout(hideTimer);
    banner.classList.remove("network-status--online");
    banner.innerHTML = '<span class="network-status__dot" aria-hidden="true"></span><span>أنت غير متصل بالإنترنت. الملفات المحفوظة تفضل متاحة.</span><a href="offline.html">فتح ملفاتي أوفلاين</a>';
    banner.hidden = false;
    banner.dataset.wasOffline = "true";
  }

  function showOnline() {
    if (banner.dataset.wasOffline !== "true") return;
    banner.classList.add("network-status--online");
    banner.textContent = "رجع الاتصال بالإنترنت.";
    banner.hidden = false;
    delete banner.dataset.wasOffline;
    hideTimer = window.setTimeout(() => { banner.hidden = true; }, 2600);
  }

  window.addEventListener("offline", showOffline);
  window.addEventListener("online", showOnline);
  if (navigator.onLine === false) showOffline();
})();
