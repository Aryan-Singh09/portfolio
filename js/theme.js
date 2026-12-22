/* Runs before the page is drawn, so a saved light/dark choice never flashes.
   It's a separate file because the security policy in _headers blocks scripts written inside the page. */
(function () {
  var d = document.documentElement;
  try {
    var t = localStorage.getItem('theme');
    if (t === 'light' || t === 'dark') d.dataset.theme = t;
  } catch (e) {}
  /* homepage only: hide what is about to animate in, and show it anyway if main.js never starts */
  if (document.currentScript.hasAttribute('data-intro') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    d.classList.add('js-anim');
    setTimeout(function () { if (!window.__mainReady) d.classList.remove('js-anim'); }, 4000);
  }
})();
