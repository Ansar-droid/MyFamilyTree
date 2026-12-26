/* RootMap · "My roots" as a small film · RM_ROOTPLAY · Dec 26
 * Ansar (Dec 26, 23:44): "Show my roots clearly with name and number of profiles completed ... show my profile, let it move down out of the card and show my father and mother,
 * then next; wherever the information is missing show the pop-up to add info, auto pause, questions, response, then play."
 * The stage shows me, then my parents, grandparents and so on. Where something is missing it stops and asks; after the answer (or "Later") it goes on.
 * Below it: one line for each generation with the names, how many are found and how many profiles are complete.
 * roots.js puts it into its card and knows who is missing (RMRoots.lines); easy.js saves places and "alive?"; the other answers use the forms that exist already.
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; }, R = function () { return window.RMRoots; };
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function P(id) { var S = B().S; return id && S.byId ? S.byId[id] || null : null; }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function first(p) { return String(p.name || '?').trim().split(/\s+/)[0]; }
  function vis(s) { var e = $(s); return !!(e && !e.classList.contains('hidden') && e.getClientRects().length); }
  var KL = 'rm_rp_later_v1', KD = 'rm_rp_day_v1', WEEK = 7 * 864e5, LEVEL = ['Parents', 'Grandparents', 'Great-grandparents', 'One step older'];
  /* i = scene, on = plays, q = the open question, wait = a form is open, noask = "just play" */
  var T = { id: '', i: 0, on: false, q: null, wait: false, noask: false, end: false, tm: 0, touched: false, asked: {} };

  /* ------------------------------ how complete is a profile ------------------------------ */
  var PART = [['name', '👤', 'Name'], ['photo', '📷', 'Photo'], ['birth', '🎂', 'Birth year'], ['place', '📍', 'Place'], ['link', '👪', 'Family']];
  function linked(p) { var S = B().S; return !!(P(p.father_id) || P(p.mother_id) || (S.childrenOf[p.id] || []).length || (S.unionsOf[p.id] || []).length); }
  function has(p, k) { return k === 'photo' ? /^https:\/\//i.test(p.photo_url || '') : k === 'birth' ? /\d{4}/.test(p.birth_date || '') : k === 'place' ? !!p.place : k === 'link' ? linked(p) : !!p.name; }
  function points(p) { return PART.filter(function (x) { return has(p, x[0]); }).length; }
  function ring(p, n) { return '<span class="rmf-r" style="--p:' + (n * 20) + '%"><span class="rt-av">' + B().avatarInner(p) + '</span></span>'; }

  /* ------------------------------ the scenes ------------------------------ */
  /** me; then pictures of up to four people of one generation, father's side before mother's side. A place whose child is not known yet is left out. */
  function scenes(id) {
    var out = [{ l: 0 }], row = [P(id)]; R().lines(id).forEach(function (r, n) {
      for (var a = 0; a < r.length; a += 4) {
        var c = r.slice(a, a + 4).map(function (x, k) { return x ? { x: x, kid: row[(a + k) >> 1], side: (a + k) % 2 ? 'm' : 'f' } : null; }).filter(Boolean);
        if (c.length && (n < 3 || c.some(function (y) { return y.x.p; }))) out.push({ l: n + 1, c: c, s: n < 1 ? '' : r.length === 4 ? '' : a < r.length / 2 ? 'f' : 'm' });
      }
      row = r.map(function (x) { return x && x.p || null; });
    });
    return out;
  }
  function role(y, n) { return n === 1 ? tr(y.side === 'f' ? 'Father' : 'Mother') : tf(y.side === 'f' ? 'Father of {n}' : 'Mother of {n}', { n: first(y.kid) }); }
  function title(sc) { return !sc.l ? tr(T.id === B().meId() ? 'This is me' : 'This is the start') : tr(LEVEL[sc.l - 1]) + (sc.s ? ' · ' + tr(sc.s === 'f' ? 'Father\'s side' : 'Mother\'s side') : ''); }
  function sceneHtml(sc) {
    var h;
    if (!sc.l) { var p = P(T.id), n = points(p); h = '<div class="rmf-me">' + ring(p, n) + '<b>' + esc(p.name) + '</b><div class="rmf-p">' + PART.map(function (x) { return '<span class="' + (has(p, x[0]) ? 'ok' : '') + '">' + x[1] + '<i>' + (has(p, x[0]) ? '✓' : '?') + '</i><small>' + esc(tr(x[2])) + '</small></span>'; }).join('') + '</div><small>' + esc(tf('{n} of 5 filled in', { n: n })) + '</small></div>'; }
    else h = '<div class="rmf-g">' + sc.c.map(function (y) {
      var k = y.x.p; if (k) return '<div class="rmf-t" data-rmf-of="' + esc(k.id) + '">' + ring(k, points(k)) + '<b>' + esc(k.name) + '</b><small>' + esc(role(y, sc.l)) + '</small><em class="' + (points(k) === 5 ? 'ok' : '') + '">' + (points(k) === 5 ? '✓ ' : '') + points(k) + '/5</em></div>';
      var s = R().sent(y.x.of.id, y.x.side); return '<div class="rmf-t no" data-rmf-of="' + esc(y.x.of.id + ':' + y.x.side) + '"><span class="rmf-r"><span class="rt-av">' + (s ? '⏳' : '?') + '</span></span><b>' + esc(role(y, sc.l)) + '</b><small>' + esc(tr(s ? 'Waits for the admin' : 'Name is missing')) + '</small></div>';
    }).join('') + '</div>';
    return '<h4>' + esc(title(sc)) + '</h4>' + h;
  }

  /* ------------------------------ the questions ------------------------------ */
  function later(k) { var t = get(KL)[k]; return !!t && Date.now() - t < WEEK; }
  function setLater(k) { var l = get(KL); Object.keys(l).forEach(function (x) { if (Date.now() - l[x] > WEEK) delete l[x]; }); l[k] = Date.now(); put(KL, l); }
  function sentGap(id, f) { var t = get('rm_gap_sent_v1')[id + ':' + f]; return !!t && Date.now() - t < 14 * 864e5; }
  function details(p) { // what is still unknown about somebody whose name is known
    var l = []; if (p.is_living !== 'YES' && p.is_living !== 'NO' && !p.death_date) l.push('living'); if (!p.place && !sentGap(p.id, 3)) l.push('place'); if (!has(p, 'birth') && !sentGap(p.id, 2)) l.push('birth'); if (!has(p, 'photo') && !sentGap(p.id, 1)) l.push('photo');
    return l.map(function (k) { return { t: k, p: p, k: p.id + ':' + k }; }).filter(function (q) { return !later(q.k); });
  }
  /** Of me: everything. Of the others: first the missing names, then one detail of each person. */
  function questions(sc) {
    if (T.noask) return []; if (!sc.l) return details(P(T.id)); var l = [];
    sc.c.forEach(function (y) { if (!y.x.p && !R().sent(y.x.of.id, y.x.side) && !later(y.x.of.id + ':' + y.x.side)) l.push({ t: 'name', x: y.x, k: y.x.of.id + ':' + y.x.side }); });
    sc.c.forEach(function (y) { if (y.x.p && !T.asked[y.x.p.id]) { var d = details(y.x.p)[0]; if (d) l.push(d); } }); return l;
  }
  var ASK = { living: '{n}: alive or passed away?', place: 'Which place is {n} from?', birth: 'When was {n} born? About is fine.', photo: 'Do you have a photo of {n}?' };
  var MINE = { living: ASK.living, place: 'Where do you live?', birth: 'When were you born?', photo: 'Your photo is missing. Add it?' };
  function questionHtml() {
    var q = T.q; if (!q) return ''; var b = function (a, t, c, v) { return '<button type="button" class="btn ' + (c || 'light') + '" data-rmf="' + a + '"' + (v ? ' data-v="' + esc(v) + '"' : '') + '>' + t + '</button>'; }, h;
    if (q.t === 'name') h = b('form', '✏️ ' + esc(tr('I know')), 'ok') + b('elder', '🎤 ' + esc(tr('Ask an elder')));
    else if (q.t === 'living') h = b('alive', esc(tr('Alive')), '', 'YES') + b('alive', esc(tr('Passed away')), '', 'NO');
    else if (q.t === 'place') h = nearPlaces(q.p).map(function (v) { return b('place', '📍 ' + esc(v), '', v); }).join('') + b('form', '✏️ ' + esc(tr('Another place')));
    else h = b('form', (q.t === 'photo' ? '📷 ' : '🎂 ') + esc(tr(q.t === 'photo' ? 'Add the photo' : 'I know')), 'ok');
    return '<div class="rmf-q" role="group"><b>❓ ' + esc(q.t === 'name' ? R().askText(q.x) : tf((q.p.id === B().meId() ? MINE : ASK)[q.t], { n: q.p.name })) + '</b><div class="rmf-b">' + h + b('later', esc(tr('Later')) + ' ›') + '</div><button type="button" class="link" data-rmf="noask">▶ ' + esc(tr('Just play, do not ask')) + '</button></div>';
  }
  function X() { return window.RMEasy && window.RMEasy.x; }
  function nearPlaces(p) { var s = {}, l = []; if (X()) X().near(p.id).slice(1).forEach(function (q) { var k = X().key(q.place); if (k && !s[k]) { s[k] = 1; l.push(q.place.trim()); } }); return l.slice(0, 3); }

  /* ------------------------------ the lines below ------------------------------ */
  function known(L) { var s = {}, l = []; L.forEach(function (r) { r.forEach(function (x) { if (x && x.p && !s[x.p.id]) { s[x.p.id] = 1; l.push(x.p); } }); }); return l; }
  function rows(L) {
    return '<div class="rmf-l">' + L.map(function (r, i) {
      var k = known([r]), f = r.filter(function (x) { return x && x.p; }).length, d = k.filter(function (p) { return points(p) === 5; }).length, cur = T.on && list()[T.i] && list()[T.i].l === i + 1;
      return '<button type="button" data-rt="open" class="' + (cur ? 'cur' : '') + '" data-rmf-l="' + (i + 1) + '"><span><b>' + esc(tr(LEVEL[i])) + '</b><small>' + (k.length ? esc(k.slice(0, 4).map(first).join(', ')) + (k.length > 4 ? ' +' + (k.length - 4) : '') : esc(tr('No name yet'))) + '</small></span><em><b>' + f + '/' + r.length + '</b><small>' + esc(tr('names')) + '</small></em><em class="' + (f && d === k.length ? 'ok' : '') + '"><b>' + (k.length ? d + '/' + k.length : '–') + '</b><small>' + esc(tr('complete')) + '</small></em></button>';
    }).join('') + '</div>';
  }
  function sum(L) { var n = 0; L.forEach(function (r) { r.forEach(function (x) { if (x && x.p) n++; }); }); var k = known(L).concat(P(T.id) || []), d = k.filter(function (p) { return points(p) === 5; }).length; return [n, d, k.length]; }
  function sumHtml(L) { var s = sum(L); return '<p class="rmf-s"><span>🌳 ' + esc(tf('{n} of 30 ancestors found', { n: s[0] })) + '</span><span>✓ ' + esc(tf('{n} of {m} profiles complete', { n: s[1], m: s[2] })) + '</span></p>'; }

  /* ------------------------------ on the screen ------------------------------ */
  function list() { return T.sc = T.sc && T.src === B().S.data && T.sid === T.id ? T.sc : (T.src = B().S.data, T.sid = T.id, scenes(T.id)); }
  function html(id) {
    if (!B() || !R() || !P(id)) return ''; css(); if (T.id !== id) { stop(); T.id = id; T.i = 0; T.end = false; T.q = null; } if (T.i >= list().length) T.i = list().length - 1;
    setTimeout(watch, 0); var L = R().lines(id);
    return '<div id="rmfBox"><p class="rmf-w">' + esc(tr('The people I come from')) + '</p><div class="rmf-st" id="rmfSt" aria-live="polite"><div class="rmf-c">' + stageHtml() + '</div></div><div id="rmfBar">' + barHtml() + '</div><div id="rmfQ">' + questionHtml() + '</div><div id="rmfL">' + sumHtml(L) + rows(L) + '</div></div>';
  }
  function stageHtml() { if (!T.end) return sceneHtml(list()[T.i]); var s = sum(R().lines(T.id)); return '<div class="rmf-e"><div>' + (s[0] === 30 ? '🏆' : '🌳') + '</div><b>' + esc(tf('{n} of 30 ancestors found', { n: s[0] })) + '</b><span>✓ ' + esc(tf('{n} of {m} profiles complete', { n: s[1], m: s[2] })) + '</span><button type="button" class="btn light" data-rmf="again">↻ ' + esc(tr('Play again')) + '</button></div>'; }
  function barHtml() { var n = list().length; return T.end ? '' : '<div class="rmf-bar"><button type="button" data-rmf="pp" class="btn ' + (T.on ? 'light' : 'ok') + '">' + (T.on ? '⏸ ' + esc(tr('Pause')) : '▶ ' + esc(tr(T.i || T.q ? 'Go on' : 'Play my roots'))) + '</button><span aria-hidden="true">' + list().map(function (s, i) { return '<i class="' + (i < T.i ? 'd' : i === T.i ? 'c' : '') + '"></i>'; }).join('') + '</span>' + (T.i < n - 1 || T.on ? '<button type="button" data-rmf="next" class="btn light" aria-label="' + esc(tr('Next')) + '">⏭</button>' : '') + '</div>'; }
  function calm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  /** The old picture moves down and out of the card, the new one comes from above: from the children up to the ancestors. */
  function slide() {
    var st = $('#rmfSt'); if (!st) return; var old = st.lastElementChild, n = document.createElement('div'); n.className = 'rmf-c'; n.innerHTML = stageHtml(); Array.prototype.slice.call(st.children, 0, -1).forEach(function (x) { x.remove(); });
    if (old && !calm()) { n.classList.add('in'); old.classList.add('out'); old.setAttribute('aria-hidden', 'true'); setTimeout(function () { old.remove(); }, 850); } else if (old) old.remove(); st.appendChild(n);
  }
  function bits() { var a = $('#rmfBar'), q = $('#rmfQ'), l = $('#rmfL'), box = $('#rmfBox'); if (a) a.innerHTML = barHtml(); if (q) q.innerHTML = questionHtml(); if (l) { var L = R().lines(T.id); l.innerHTML = sumHtml(L) + rows(L); } if (box && box.parentNode) box.parentNode.classList.toggle('rmf-on', T.on); mark(); }
  function mark() { var q = T.q, st = $('#rmfSt'); if (!st) return; Array.prototype.forEach.call(st.querySelectorAll('.rmf-t'), function (e) { e.classList.toggle('ask', !!q && e.getAttribute('data-rmf-of') === (q.t === 'name' ? q.k : q.p.id)); }); }
  function same() { var c = $('#rmfSt .rmf-c:last-child'); if (c) c.innerHTML = stageHtml(); } // after an answer: the same picture with the new state

  /* ------------------------------ the film ------------------------------ */
  function stop() { clearTimeout(T.tm); T.on = false; T.wait = false; }
  function go(ms) { clearTimeout(T.tm); T.tm = setTimeout(step, ms); }
  function step() {
    if (!T.on) return; if (T.wait) { if (vis('#sheet')) return go(400); T.wait = false; if (T.q) { if (T.q.t !== 'elder') setLater(T.q.k); T.q = null; } same(); bits(); return go(700); } // the form was closed: answered or not, go on
    if (!$('#rmfBox') || !seen(0.3) || vis('#sheet') || document.hidden) return go(500); // out of sight: wait there
    if (T.q) return; // waits for the answer
    var sc = list()[T.i]; if (!sc) { T.i = 0; return go(100); } var q = questions(sc)[0];
    if (q) { T.q = q; if (q.p && sc.l) T.asked[q.p.id] = 1; bits(); var e = $('#rmfQ .rmf-q'); if (e && e.scrollIntoView) e.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); return; } // on a small phone the question may be below the edge
    if (T.i >= list().length - 1) { T.end = true; T.on = false; T.q = null; slide(); bits(); setTimeout(function () { if ($('#rmfBox') && !vis('#sheet')) B().rerenderHome(); }, 900); return; }
    T.i++; slide(); bits(); go(list()[T.i].l ? 2600 : 2000);
  }
  function play() { T.on = true; if (T.end) { T.end = false; T.i = 0; T.sc = null; T.asked = {}; slide(); } bits(); go(T.i ? 900 : 1800); }
  function seen(part) { var e = $('#rmfSt'); if (!e) return false; var r = e.getBoundingClientRect(), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); return r.height > 0 && h > r.height * part; }
  /** Once a day it starts by itself when the card is on the screen and nothing else is open. */
  function watch() {
    clearTimeout(T.w); if (!$('#rmfBox')) return; var d = new Date().toDateString(); if (T.on && !T.tm) go(500); if (T.touched || T.on || T.end || calm() || get(KD).d === d) return;
    var a = document.activeElement; if (B().ready() && !document.hidden && seen(0.8) && !vis('#sheet') && !(B().popBusy && B().popBusy()) && !$('.sp-ov, .crop-ov, .hm-intro, .rk-pop') && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) { put(KD, { d: d }); play(); return; }
    T.w = setTimeout(watch, 900);
  }
  /** easy.js or a form has the answer: thank you, and on it goes. */
  function answered(k) { setLater(k || T.q.k); T.q = null; T.on = true; same(); bits(); go(800); }
  /** roots.js asks after a name was saved: true = the film was waiting, no extra "thank you" page. */
  function back() { if (!T.wait || !T.on) return false; B().closeSheet(); B().toast('🎉 ' + tr('Thank you! One more root is found.')); return true; }

  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-rmf]'); if (!t) return; e.preventDefault(); e.stopPropagation(); var k = t.getAttribute('data-rmf'), q = T.q, v = t.getAttribute('data-v'), x = X(); T.touched = true;
    if (k === 'pp') { if (T.on) { stop(); T.q = null; bits(); } else play(); }
    else if (k === 'again') play(); else if (k === 'noask') { T.noask = true; T.q = null; T.on = true; bits(); go(500); }
    else if (k === 'next') { T.q = null; T.on = true; if (T.i < list().length - 1) { T.i++; slide(); bits(); go(2200); } else { T.noask = true; go(50); setTimeout(function () { T.noask = false; }, 300); } }
    else if (!q) return; else if (k === 'later') answered();
    else if (k === 'alive' || k === 'place') { if (!x || !x.known()) { T.on = true; T.wait = true; B().openComplete(q.p.id, k === 'alive' ? 'living' : 'place'); go(600); return; } x.edit(q.p.id, k === 'alive' ? { is_living: v } : { place: v }, k === 'alive' ? 'Alive or not' : 'Place'); if (k === 'place') x.got(q.p.id, 3); if (window.RMWeek && window.RMWeek.stale && B().meId()) window.RMWeek.stale(); answered(); }
    else if (k === 'form' || k === 'elder') { T.on = true; T.wait = true; if (q.t === 'name') (k === 'form' ? R().add : R().ask)(q.x); else B().openComplete(q.p.id, q.t); go(600); }
  }, true);

  function css() {
    if (B().addWords) B().addWords(WORDS); if ($('#rmfCss')) return; var s = document.createElement('style'); s.id = 'rmfCss';
    s.textContent = '.rt p.rmf-w{margin:-4px 0 6px;color:#6b5631;font-size:14.5px}.rmf-st{position:relative;overflow:hidden;border-radius:14px;background:radial-gradient(120% 90% at 50% 100%,#d9efdf,#fffaf0 75%);border:1px solid #e6d3ab;min-height:326px;display:grid}.rmf-c{grid-area:1/1;padding:10px 8px 12px;display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;text-align:center}.rmf-c.in{animation:rmfIn .8s cubic-bezier(.5,0,.3,1) both}.rmf-c.out{animation:rmfOut .8s cubic-bezier(.5,0,.3,1) both}@keyframes rmfIn{from{transform:translateY(-105%)}}@keyframes rmfOut{to{transform:translateY(105%)}}' +
      '.rmf-c h4{margin:0 0 8px;font-size:16px;color:#5b3b05}.rmf-r{display:inline-flex;padding:4px;border-radius:50%;background:conic-gradient(#1b7f4b var(--p,0%),#eadfcb 0)}.rmf-r .rt-av{border:2px solid #fff;width:52px;height:52px;font-size:20px}.rmf-me{display:flex;flex-direction:column;align-items:center;gap:4px;max-width:100%}.rmf-me .rt-av{width:112px;height:112px;font-size:40px}.rmf-me>b{font-size:18px;overflow-wrap:anywhere}.rmf-me>small{font-size:14px;color:#51606f;font-weight:600}.rmf-p{display:flex;justify-content:center;gap:6px;flex-wrap:wrap}.rmf-p span{position:relative;min-width:50px;font-size:20px;line-height:1.2;opacity:.75}.rmf-p span.ok{opacity:1}.rmf-p i{position:absolute;top:-3px;right:4px;width:17px;height:17px;border-radius:50%;background:#c2410c;color:#fff;font:700 11px/17px sans-serif}.rmf-p .ok i{background:#1b7f4b}.rmf-p small{display:block;font-size:12.5px;color:#33445a}' +
      '.rmf-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;max-width:420px}.rmf-t{display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0;border-radius:12px;padding:6px 4px;border:2px solid transparent}.rmf-t b{font-size:14.5px;line-height:1.2;overflow-wrap:anywhere}.rmf-t small{font-size:13px;color:#51606f;overflow-wrap:anywhere;line-height:1.25}.rmf-t em{font-style:normal;font-size:13px;font-weight:700;color:#7a4a00;background:#f6e3bf;border-radius:10px;padding:1px 8px;margin-top:2px}.rmf-t em.ok{background:#1b7f4b;color:#fff}.rmf-t.no .rt-av{background:#fff6e0;color:#7a4a00;border:2px dashed #c58a2b}.rmf-t.no .rmf-r{background:none}.rmf-t.ask{border-color:#c58a2b;background:#fff}@media(prefers-reduced-motion:no-preference){.rmf-t.ask{animation:rmfAsk 1.4s ease-in-out infinite}}@keyframes rmfAsk{50%{transform:scale(1.04)}}' +
      '.rmf-e{display:flex;flex-direction:column;align-items:center;gap:6px}.rmf-e div{font-size:46px;line-height:1.1}.rmf-e b{font-size:18px}.rmf-e span{font-size:15px;font-weight:600;color:#1b5e33}.rmf-e .btn{min-height:46px;margin:4px 0 0}.rmf-bar{display:flex;align-items:center;gap:8px;margin:8px 0}.rmf-bar .btn{min-height:46px;margin:0;padding:0 14px}.rmf-bar>span{flex:1;display:flex;flex-wrap:wrap;gap:5px;justify-content:center}.rmf-bar i{width:8px;height:8px;border-radius:50%;background:#dccba6}.rmf-bar i.d{background:#1b7f4b}.rmf-bar i.c{background:#c58a2b;transform:scale(1.3)}' +
      '.rmf-q{scroll-margin:70px 0 150px;border:2px solid #c58a2b;border-radius:14px;background:#fff;padding:12px;margin:8px 0;text-align:left;box-shadow:0 6px 18px rgba(90,60,5,.18)}@media(prefers-reduced-motion:no-preference){.rmf-q{animation:rmfPop .35s cubic-bezier(.2,1.4,.4,1)}}@keyframes rmfPop{from{transform:scale(.85);opacity:0}}.rmf-q>b{display:block;font-size:17px;line-height:1.3;overflow-wrap:anywhere}.rmf-b{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin-top:10px}.rmf-b .btn{min-height:48px;margin:0;overflow-wrap:anywhere;padding:4px 8px}.rmf-q .link{min-height:44px;margin-top:4px}' +
      '.rt p.rmf-s{display:flex;flex-wrap:wrap;gap:2px 14px;font-weight:700;color:#1b5e33;margin:8px 0 6px;font-size:14.5px}.rmf-l button{display:flex;align-items:center;gap:8px;width:100%;min-height:50px;border:0;border-top:1px solid #eadfcb;background:none;font:inherit;color:inherit;text-align:left;padding:5px 4px;cursor:pointer}.rmf-l button.cur{background:#fff3d6;border-radius:8px}.rmf-l span{flex:1;min-width:0}.rmf-l span b{display:block;font-size:15px;line-height:1.25}.rmf-l small{display:block;font-size:13px;color:#51606f;overflow-wrap:anywhere;line-height:1.25}.rmf-l em{font-style:normal;text-align:center;flex:none;min-width:54px}.rmf-l em b{font-size:15.5px}.rmf-l em.ok b{color:#1b7f4b}.rmf-on #rtNext{display:none}';
    document.head.appendChild(s);
  }
  window.RMRootPlay = { html: html, rows: function (id, L) { css(); var o = T.id; T.id = id; var h = sumHtml(L) + rows(L); T.id = o; return h; }, back: back, on: function () { return T.on; }, _: T };

  /* Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var WORDS = {
    'The people I come from': ['ഞാൻ വന്ന വഴി: എന്റെ പൂർവ്വികർ', 'मेरे पूर्वज, जिनसे मैं आया', 'ನಾನು ಬಂದ ಹಿರಿಯರು'],
    'This is me': ['ഇത് ഞാൻ', 'यह मैं हूँ', 'ಇದು ನಾನು'], 'This is the start': ['ഇവിടെ തുടങ്ങുന്നു', 'यहाँ से शुरू', 'ಇಲ್ಲಿಂದ ಆರಂಭ'],
    'Father\'s side': ['അച്ഛന്റെ വഴി', 'पिता की ओर', 'ತಂದೆಯ ಕಡೆ'], 'Mother\'s side': ['അമ്മയുടെ വഴി', 'माता की ओर', 'ತಾಯಿಯ ಕಡೆ'],
    '{n} of 5 filled in': ['5-ൽ {n} പൂരിപ്പിച്ചു', '5 में से {n} भरे', '5 ರಲ್ಲಿ {n} ತುಂಬಿದೆ'], 'Waits for the admin': ['അഡ്മിൻ നോക്കണം', 'एडमिन की जाँच बाकी', 'ಅಡ್ಮಿನ್ ನೋಡಬೇಕು'], 'Name is missing': ['പേര് ഇല്ല', 'नाम नहीं है', 'ಹೆಸರು ಇಲ್ಲ'],
    'Family': ['കുടുംബം', 'परिवार', 'ಕುಟುಂಬ'], 'names': ['പേരുകൾ', 'नाम', 'ಹೆಸರು'], 'complete': ['പൂർണ്ണം', 'पूरे', 'ಪೂರ್ಣ'], 'No name yet': ['ഇതുവരെ പേരില്ല', 'अभी कोई नाम नहीं', 'ಇನ್ನೂ ಹೆಸರಿಲ್ಲ'],
    '{n} of 30 ancestors found': ['30 പൂർവ്വികരിൽ {n} പേരെ കണ്ടെത്തി', '30 में से {n} पूर्वज मिले', '30 ರಲ್ಲಿ {n} ಹಿರಿಯರು ಸಿಕ್ಕಿದ್ದಾರೆ'], '{n} of {m} profiles complete': ['{m}-ൽ {n} പ്രൊഫൈൽ പൂർണ്ണം', '{m} में से {n} प्रोफ़ाइल पूरे', '{m} ರಲ್ಲಿ {n} ಪ್ರೊಫೈಲ್ ಪೂರ್ಣ'],
    '{n}: alive or passed away?': ['{n}: ജീവിച്ചിരിപ്പുണ്ടോ, മരിച്ചോ?', '{n}: जीवित हैं या गुज़र गए?', '{n}: ಇದ್ದಾರೆಯೇ, ತೀರಿಕೊಂಡರೇ?'], 'Which place is {n} from?': ['{n}: സ്ഥലം ഏതാണ്?', '{n} किस जगह के हैं?', '{n} ಯಾವ ಊರಿನವರು?'],
    'When was {n} born? About is fine.': ['{n} ജനിച്ചത് എപ്പോൾ? ഏകദേശം മതി.', '{n} का जन्म कब हुआ? अंदाज़ा भी ठीक है।', '{n} ಹುಟ್ಟಿದ್ದು ಯಾವಾಗ? ಅಂದಾಜು ಸಾಕು.'], 'Do you have a photo of {n}?': ['{n}: ഫോട്ടോ ഉണ്ടോ?', 'क्या {n} की फ़ोटो है?', '{n} ಅವರ ಫೋಟೋ ಇದೆಯೇ?'],
    'Where do you live?': ['നിങ്ങൾ എവിടെ താമസിക്കുന്നു?', 'आप कहाँ रहते हैं?', 'ನೀವು ಎಲ್ಲಿ ವಾಸಿಸುತ್ತೀರಿ?'], 'When were you born?': ['നിങ്ങൾ ജനിച്ചത് എപ്പോൾ?', 'आपका जन्म कब हुआ?', 'ನೀವು ಹುಟ್ಟಿದ್ದು ಯಾವಾಗ?'], 'Your photo is missing. Add it?': ['നിങ്ങളുടെ ഫോട്ടോ ഇല്ല. ചേർക്കട്ടെ?', 'आपकी फ़ोटो नहीं है। जोड़ें?', 'ನಿಮ್ಮ ಫೋಟೋ ಇಲ್ಲ. ಸೇರಿಸೋಣವೇ?'],
    'Another place': ['മറ്റൊരു സ്ഥലം', 'दूसरी जगह', 'ಬೇರೆ ಸ್ಥಳ'], 'Add the photo': ['ഫോട്ടോ ചേർക്കൂ', 'फ़ोटो जोड़ें', 'ಫೋಟೋ ಸೇರಿಸಿ'], 'Just play, do not ask': ['ചോദിക്കാതെ കാണിക്കൂ', 'बिना पूछे चलाएँ', 'ಕೇಳದೆ ತೋರಿಸಿ'],
    'Play again': ['വീണ്ടും കാണൂ', 'फिर से चलाएँ', 'ಮತ್ತೆ ನೋಡಿ'], 'Play my roots': ['എന്റെ വേരുകൾ കാണൂ', 'मेरी जड़ें देखें', 'ನನ್ನ ಬೇರು ನೋಡಿ'], 'Go on': ['തുടരൂ', 'आगे चलाएँ', 'ಮುಂದುವರಿಸಿ'], 'Pause': ['നിർത്തൂ', 'रोकें', 'ನಿಲ್ಲಿಸಿ'], 'Later': ['പിന്നെ', 'बाद में', 'ನಂತರ'], 'Next': ['അടുത്തത്', 'अगला', 'ಮುಂದೆ']
  };
})();
