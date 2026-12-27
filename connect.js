/* RootMap · "How am I connected to this person" typed out letter by letter (RM_CONNECT) · Dec 27
 * Ansar → Abusalih (Father) → Kunjipathu (Mother) → Kunjami (Mother), below the person's box on every card that asks something about a relative.
 * RMConnect.html(id) gives the line; it types itself once when it comes on the screen, a tap types it again. Shortest way through the tree: relTo() in index.html.
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE; }, done = {}, T = 42;
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function calm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function first(p) { return String(p.name || '').trim().split(/\s+/)[0]; }
  function html(id) {
    var b = B(), me = b && b.meId(), r = me && b.relTo ? b.relTo(id) : null, P = b && b.S.byId; if (!r || !r.path.length) return ''; css();
    var l = [{ n: first(P[me]), w: tr('You') }].concat(r.path.map(function (s) { var p = P[s.id]; return { n: b.isPh(p) ? '?' : first(p), w: tr(s.w), end: s.id === id }; }));
    return '<div class="cnp no-tr' + (done[id] ? ' ok' : '') + '" data-cnp="' + esc(id) + '" role="img" aria-label="' + esc(tr('How you are connected') + ': ' + l.map(function (x) { return x.n + ' (' + x.w + ')'; }).join(', ')) + '"><small class="cnp-h">🔗 ' + esc(tr('How you are connected')) + '</small><span class="cnp-l">' +
      l.map(function (x, i) { return '<span class="cnp-s' + (i ? '' : ' me') + (x.end ? ' end' : '') + '">' + (i ? '<i>→</i>' : '') + '<span class="cnp-c"><b>' + esc(x.n) + '</b><small>' + esc(x.w) + '</small></span></span>'; }).join('') + '</span></div>';
  }
  /** Whole letters, also in Malayalam, Hindi and Kannada. */
  function letters(t) { try { return Array.from(new Intl.Segmenter().segment(t), function (x) { return x.segment; }); } catch (e) { return Array.from(t); } }
  function type(el) {
    var id = el.getAttribute('data-cnp'); if (el._on) return; el._on = 1; if (calm()) { finish(); return; }
    var steps = []; Array.prototype.forEach.call(el.querySelectorAll('.cnp-s'), function (s) { Array.prototype.forEach.call(s.querySelectorAll('b,.cnp-c small'), function (t) { var a = letters(t.textContent); a.forEach(function (c, i) { steps.push({ s: s, t: t, a: a, i: i + 1 }); }); }); });
    el.classList.remove('ok'); el.classList.add('run'); Array.prototype.forEach.call(el.querySelectorAll('.cnp-s'), function (s) { s.classList.remove('on'); });
    steps.forEach(function (x) { if (x.i === 1) { x.t._w = x.a.join(''); put(x.t, '', x.t._w, false); } });
    var k = 0, last = null;
    (function go() {
      if (!el.isConnected) return; if (k >= steps.length) { finish(); return; }
      var x = steps[k++]; x.s.classList.add('on'); if (last && last !== x.t) put(last, last._w, '', false); last = x.t;
      put(x.t, x.a.slice(0, x.i).join(''), x.a.slice(x.i).join(''), true); setTimeout(go, x.i === 1 && x.t.tagName === 'B' && k > 1 ? T * 5 : T);
    })();
    function put(t, a, z, caret) { t.textContent = a; if (caret) t.appendChild(document.createElement('u')); if (z) { var h = document.createElement('s'); h.textContent = z; t.appendChild(h); } } // the hidden rest keeps its place: nothing jumps
    function finish() { done[id] = 1; Array.prototype.forEach.call(el.querySelectorAll('b,.cnp-c small'), function (t) { if (t._w) t.textContent = t._w; }); el.classList.remove('run'); el.classList.add('ok'); el._on = 0; }
  }
  setInterval(function () { // starts when the line can be seen
    if (document.hidden || !B()) return;
    Array.prototype.forEach.call(document.querySelectorAll('.cnp:not(.ok):not(.run)'), function (e) { var r = e.getBoundingClientRect(); if (r.height && r.top > 0 && r.bottom < innerHeight - 40) type(e); });
  }, 350);
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.cnp'); if (!t) return; e.stopPropagation(); if (t.classList.contains('ok')) type(t); }, true);
  function css() {
    if (document.getElementById('cnpCss')) return; var s = document.createElement('style'); s.id = 'cnpCss';
    s.textContent = '.cnp{margin:8px 0 10px;padding:8px 10px;border-radius:12px;background:#eef4fb;color:#1c2430;cursor:pointer;text-align:left}.cnp-h{display:block;font-size:12.5px;color:#475467;margin-bottom:5px}.cnp-l{display:flex;flex-wrap:wrap;gap:6px 4px;align-items:center}.cnp-s{display:inline-flex;align-items:center;gap:4px;opacity:0;transition:opacity .15s}.cnp.ok .cnp-s,.cnp-s.on{opacity:1}.cnp-s>i{font-style:normal;color:#2f5d8a;font-weight:700;font-size:16px}' +
      '.cnp-c{display:inline-block;background:#fff;border:1px solid #cfdceb;border-radius:10px;padding:3px 9px;text-align:center}.cnp-c b,.cnp-c small{display:block;white-space:nowrap}.cnp-c b{font-size:14.5px;line-height:19px}.cnp-c small{font-size:11.5px;line-height:15px;color:#5b6470}.cnp-s.me .cnp-c{background:#1f3a5f;border-color:#1f3a5f;color:#fff}.cnp-s.me small{color:#dbe5f1}.cnp-s.end .cnp-c{background:#fff0f6;border-color:#e64980}' +
      '.cnp s{visibility:hidden;text-decoration:none}.cnp u{display:inline-block;width:2px;height:1em;margin-right:-2px;vertical-align:-2px;background:#e64980;text-decoration:none}';
    document.head.appendChild(s);
  }
  (function boot(n) { if (!B() || !B().ready()) { if (n < 240) setTimeout(function () { boot(n + 1); }, 250); return; } B().addWords({ 'How you are connected': ['നിങ്ങൾ തമ്മിലുള്ള ബന്ധം', 'आप कैसे जुड़े हैं', 'ನಿಮ್ಮ ಸಂಬಂಧ ಹೇಗೆ'] }); })(0);
  window.RMConnect = { html: html };
})();
