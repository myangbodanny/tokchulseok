/* 톡출석 안내 페이지 — 테마 전환 + 구매 링크만 */
(function () {
  var root = document.documentElement;
  var saved = null; try { saved = localStorage.getItem('tc.theme'); } catch (e) { /* */ }
  if (saved) root.setAttribute('data-theme', saved);
  var q = location.search.match(/[?&]theme=(light|dark)/); if (q) root.setAttribute('data-theme', q[1]);
  var btn = document.getElementById('themeBtn');
  if (btn) btn.addEventListener('click', function () {
    var cur = root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    var next = cur === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('tc.theme', next); } catch (e) { /* */ }
  });
  var cfg = window.TC_CONFIG || {};
  document.querySelectorAll('[data-buy]').forEach(function (a) { if (cfg.gumroadUrl) a.href = cfg.gumroadUrl; });
  document.querySelectorAll('[data-price]').forEach(function (el) { if (cfg.priceLabel) el.textContent = cfg.priceLabel; });
})();
