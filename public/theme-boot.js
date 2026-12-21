// Paints the saved theme before first render (no flash). Kept tiny on purpose.
(function () {
  var c = null;
  try { c = localStorage.getItem('kodeboom:theme'); } catch (e) {}
  var ok = ['papel', 'noche', 'menta', 'matrix', 'uva', 'chicle', 'oceano'];
  var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = ok.indexOf(c) >= 0 ? c : dark ? 'noche' : 'papel';
})();
