/* Fills the tables on pricing.html from the prices in content.js. */
(function () {
  var P = (window.SITE && window.SITE.pricing) || {};
  var inr = function (n) { return '₹' + Number(n).toLocaleString('en-IN'); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  document.querySelector('#svcTable tbody').innerHTML = (P.services || []).map(function (s) {
    return '<tr><td>' + esc(s.name) + '</td><td>' + inr(s.base) + '</td><td>' + ((s.maxPages || 1) > 1 && s.perPage ? '+' + inr(s.perPage) + ' (up to ' + s.maxPages + ')' : 'Single page') + '</td></tr>';
  }).join('');
  document.querySelector('#addonTable tbody').innerHTML = (P.addons || []).map(function (a) {
    return '<tr><td>' + esc(a.name) + '</td><td>+' + inr(a.price) + '</td></tr>';
  }).join('');
  if (P.rush) document.getElementById('rushNote').textContent = 'Deadlines under two weeks add ' + Math.round(P.rush * 100) + '% to the price.';
})();
