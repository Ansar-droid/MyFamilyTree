/* RootMap · "My roots" as a small film · RM_ROOTPLAY · Dec 26
 * Ansar (Dec 26, 23:44): "Show my roots clearly with name and number of profiles completed ... show my profile, let it move down out of the card and show my father and mother,
 * then next; wherever the information is missing show the pop-up to add info, auto pause, questions, response, then play."
 * The stage shows me, then my parents, grandparents and so on. Where something is missing it stops and asks; after the answer (or "Later") it goes on.
 * Below it: one line for each generation with the names, how many are found and how many profiles are complete.
 * RM_FILM (Ansar, Dec 27): a big play button in the middle of the card, so that everybody sees that it plays. After the tap the film has the whole screen (no header, no bottom bar),
 *   the control is below, and the questions are answered inside the film. ✕, the phone back key or the end bring Home back. It no longer starts by itself.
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
  var KL = 'rm_rp_later_v1', WEEK = 7 * 864e5, LEVEL = ['Parents', 'Grandparents', 'Great-grandparents', 'One step older'];
  /* i = scene, on = plays, q = the open question, wait = a form is open, noask = "just play" */
  var T = { id: '', i: 0, on: false, q: null, wait: false, noask: false, end: false, tm: 0, asked: {}, form: false };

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
    var q = T.q; if (!q) return ''; var b = function (a, t, c, v) { return '<button type="button" class="btn ' + (c || 'light') + '" data-rmf="' + a + '"' + (v ? ' data-v="' + esc(v) + '"' : '') + '>' + t + '</button>'; }, h = '', f = '', D = window.RMBday, can = X() && X().known();
    if (q.t === 'name') h = b('form', '✏️ ' + esc(tr('I know')), 'ok') + b('elder', '🎤 ' + esc(tr('Ask an elder')));
    else if (q.t === 'living') h = b('alive', esc(tr('Alive')), '', 'YES') + b('alive', esc(tr('Passed away')), '', 'NO');
    else if (!can) h = b('form', '✏️ ' + esc(tr('I know')), 'ok'); // name and number are not known yet: the usual form asks for them
    else if (q.t === 'place') { h = nearPlaces(q.p).map(function (v) { return b('place', '📍 ' + esc(v), '', v); }).join(''); f = '<input name="v" maxlength="80" list="rmfPl" autocapitalize="words" autocomplete="off" placeholder="' + esc(tr(h ? 'Another place' : 'Place')) + '" aria-label="' + esc(tr('Place')) + '">' + placeList(); }
    else if (q.t === 'photo') h = '<label class="btn ok rmf-up">📷 ' + esc(tr('Add the photo')) + '<input type="file" id="rmfPic" accept="image/*"></label>';
    else { var o = function (l) { return l.map(function (x) { return '<option value="' + x[0] + '">' + esc(x[1]) + '</option>'; }).join(''); }, d = [['', tr('Day')]], m = [['', tr('Month')]]; for (var i = 1; i < 32; i++) d.push([i, i]); if (D) D.months().forEach(function (x, k) { m.push([k + 1, x]); });
      f = '<input name="y" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="' + esc(tr('Year')) + '" aria-label="' + esc(tr('Year')) + '">' + (D ? '<select name="d" aria-label="' + esc(tr('Day')) + '">' + o(d) + '</select><select name="m" aria-label="' + esc(tr('Month')) + '">' + o(m) + '</select>' : ''); }
    return '<div class="rmf-q" role="group"><b class="rmf-qt">❓ ' + esc(q.t === 'name' ? R().askText(q.x) : tf((q.p.id === B().meId() ? MINE : ASK)[q.t], { n: q.p.name })) + '</b>' + (window.RMConnect ? window.RMConnect.html(q.t === 'name' ? q.x.of.id : q.p.id) : '') /* RM_CONNECT */ + (h ? '<div class="rmf-b">' + h + '</div>' : '') +
      (f ? '<form class="rmf-f' + (q.t === 'birth' ? ' y' : '') + '" novalidate>' + f + '<button type="submit" class="btn ok">✓ ' + esc(tr('Save')) + '</button></form>' : '') + '<div class="error small" id="rmfErr" role="alert"></div>' +
      '<div class="rmf-lk"><button type="button" class="link" data-rmf="later">' + esc(tr('Later')) + ' ›</button><button type="button" class="link" data-rmf="noask">▶ ' + esc(tr('Just play, do not ask')) + '</button></div></div>';
  }
  function placeList() { var s = {}, l = []; B().S.data.people.forEach(function (p) { var v = String(p.place || '').trim(), k = v.toLowerCase(); if (v && v.length < 41 && !s[k]) { s[k] = 1; l.push(v); } }); return '<datalist id="rmfPl">' + l.sort().map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>'; }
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
    if (!B() || !R() || !P(id)) return ''; css(); if (T.id !== id) { stop(); T.id = id; T.i = 0; T.end = false; T.q = null; if ($('#rmfOv')) shut(); } if (T.i >= list().length) T.i = list().length - 1;
    var L = R().lines(id); return '<div id="rmfBox"><p class="rmf-w">' + esc(tr('The people I come from')) + '</p>' + poster(id, L) + '<div id="rmfL">' + sumHtml(L) + rows(L) + '</div></div>';
  }
  /** The closed film on Home: grandparents above, father ▶ mother, me below. The faces come from the tree, "?" = name is missing. */
  function poster(id, L) {
    var f = function (x, side) { var p = x && x.p; return '<span class="rmf-f1' + (p ? '' : ' no') + '"><span class="rt-av">' + (p ? B().avatarInner(p) : '?') + '</span>' + (side ? '<small>' + esc(p ? first(p) : tr(side)) + '</small>' : '') + '</span>'; }, p = P(id);
    return '<button type="button" class="rmf-po" data-rmf="open" aria-label="' + esc(tr('Play my roots')) + '"><span class="rmf-r0">' + (L[1] || []).map(function (x) { return f(x); }).join('') + '</span><span class="rmf-r1">' + f(L[0][0], 'Father') + '<span class="rmf-big"><i>▶</i></span>' + f(L[0][1], 'Mother') + '</span><span class="rmf-r2">' + f({ p: p }) + '<b>' + esc(tr(T.i && !T.end ? 'Go on' : 'Play my roots')) + '</b></span></button>';
  }
  function open() {
    if ($('#rmfOv') || !P(T.id)) return; css(); if (window.RMBday) window.RMBday.css(); var o = document.createElement('div'); o.id = 'rmfOv'; o.className = 'rmf-ov no-tr'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', tr('My roots')); T.last = document.activeElement;
    o.innerHTML = '<div class="rmf-hd"><b>🌳 ' + esc(tr('My roots')) + '</b><span id="rmfN"></span><button type="button" data-rmf="close" aria-label="' + esc(tr('Close')) + '">✕</button></div><div class="rmf-cd"><div class="rmf-st" id="rmfSt" data-rmf="tap" aria-live="polite"><div class="rmf-c">' + stageHtml() + '</div></div><div id="rmfQ"></div></div><div id="rmfBar"></div>';
    o.close = shut; document.body.appendChild(o); T.noask = false; fitView(); if (window.visualViewport) { visualViewport.addEventListener('resize', fitView); visualViewport.addEventListener('scroll', fitView); } play(); var c = $('.rmf-hd button', o); if (c) c.focus({ preventScroll: true });
  }
  /** Over the keyboard: the film takes only the part of the screen that can be seen. */
  function fitView() { var o = $('#rmfOv'), v = window.visualViewport; if (o && v && v.scale < 1.05) { o.style.height = v.height + 'px'; o.style.top = v.offsetTop + 'px'; } }
  function shut() {
    var o = $('#rmfOv'); stop(); T.q = null; T.form = false; if (T.end) { T.end = false; T.i = 0; T.asked = {}; } if (window.visualViewport) { visualViewport.removeEventListener('resize', fitView); visualViewport.removeEventListener('scroll', fitView); }
    if (o) { o.remove(); B().rerenderHome(); var b = $('#rmfBox .rmf-po'); if (b) b.focus({ preventScroll: true }); }
  }
  function stageHtml() { if (!T.end) return sceneHtml(list()[T.i]); var s = sum(R().lines(T.id)); return '<div class="rmf-e"><div>' + (s[0] === 30 ? '🏆' : '🌳') + '</div><b>' + esc(tf('{n} of 30 ancestors found', { n: s[0] })) + '</b><span>✓ ' + esc(tf('{n} of {m} profiles complete', { n: s[1], m: s[2] })) + '</span><button type="button" class="btn light" data-rmf="again">↻ ' + esc(tr('Play again')) + '</button><button type="button" class="btn ok" data-rmf="roots">🌳 ' + esc(tr('See all my roots')) + '</button></div>'; }
  function barHtml() { var n = list().length; return T.end ? '' : '<div class="rmf-bar"><button type="button" data-rmf="pp" class="btn ' + (T.on ? 'light' : 'ok') + '">' + (T.on ? '❚❚ ' + esc(tr('Pause')) : '▶ ' + esc(tr(T.i || T.q ? 'Go on' : 'Play my roots'))) + '</button><span aria-hidden="true">' + list().map(function (s, i) { return '<i class="' + (i < T.i ? 'd' : i === T.i ? 'c' : '') + '"></i>'; }).join('') + '</span>' + (T.i < n - 1 || T.on ? '<button type="button" data-rmf="next" class="btn light" aria-label="' + esc(tr('Next')) + '">⏭</button>' : '') + '</div>'; }
  function calm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  /** The old picture moves down and out of the card, the new one comes from above: from the children up to the ancestors. */
  function slide() {
    var st = $('#rmfSt'); if (!st) return; var old = st.lastElementChild, n = document.createElement('div'); n.className = 'rmf-c'; n.innerHTML = stageHtml(); Array.prototype.slice.call(st.children, 0, -1).forEach(function (x) { x.remove(); });
    if (old && !calm()) { n.classList.add('in'); old.classList.add('out'); old.setAttribute('aria-hidden', 'true'); setTimeout(function () { old.remove(); }, 850); } else if (old) old.remove(); st.appendChild(n);
  }
  function bits() {
    var a = $('#rmfBar'), q = $('#rmfQ'), n = $('#rmfN'), o = $('#rmfOv'); if (!o) return; a.innerHTML = barHtml(); T.form = false; q.innerHTML = questionHtml(); var s = sum(R().lines(T.id)); n.textContent = '🌳 ' + s[0] + '/30 · ✓ ' + s[1] + '/' + s[2];
    o.classList.toggle('q', !!T.q); o.classList.remove('form'); o.classList.toggle('stop', !T.on && !T.end); mark();
  }
  function mark() { var q = T.q, st = $('#rmfSt'); if (!st) return; Array.prototype.forEach.call(st.querySelectorAll('.rmf-t'), function (e) { e.classList.toggle('ask', !!q && e.getAttribute('data-rmf-of') === (q.t === 'name' ? q.k : q.p.id)); }); }
  function same() { var c = $('#rmfSt .rmf-c:last-child'); if (c) c.innerHTML = stageHtml(); } // after an answer: the same picture with the new state

  /* ------------------------------ the film ------------------------------ */
  function stop() { clearTimeout(T.tm); T.on = false; T.wait = false; }
  function go(ms) { clearTimeout(T.tm); T.tm = setTimeout(step, ms); }
  function step() {
    if (!T.on) return; if (T.wait) { if (vis('#sheet')) return go(400); T.wait = false; if (T.q) { if (T.q.t !== 'elder') setLater(T.q.k); T.q = null; } same(); bits(); return go(700); } // the form was closed: answered or not, go on
    if (!$('#rmfOv')) return stop(); if (vis('#sheet') || document.hidden || $('.sp-ov, .crop-ov')) return go(500); // something is open over it: wait there
    if (T.q) return; // waits for the answer
    var sc = list()[T.i]; if (!sc) { T.i = 0; return go(100); } var q = questions(sc)[0];
    if (q) { T.q = q; if (q.p && sc.l) T.asked[q.p.id] = 1; bits(); return; }
    if (T.i >= list().length - 1) { T.end = true; T.on = false; T.q = null; slide(); bits(); return; }
    T.i++; slide(); bits(); go(list()[T.i].l ? 2600 : 2000);
  }
  function play() { T.on = true; if (T.end) { T.end = false; T.i = 0; T.sc = null; T.asked = {}; slide(); } bits(); go(T.i ? 900 : 1800); }
  /** easy.js or a form has the answer: thank you, and on it goes. */
  function answered(k) { setLater(k || T.q.k); T.q = null; T.on = true; same(); bits(); go(800); }
  /** roots.js asks after a name was saved: true = the film was waiting, no extra "thank you" page. */
  function back() { if (!T.wait || !T.on) return false; B().closeSheet(); B().toast('🎉 ' + tr('Thank you! One more root is found.')); return true; }

  /* ------------------------------ taps and answers ------------------------------ */
  var GAP = { photo: 1, birth: 2, place: 3 };
  function saved(q, label, v) { X().edit(q.p.id, v, label); if (GAP[q.t]) X().got(q.p.id, GAP[q.t]); if (window.RMWeek && window.RMWeek.stale && B().meId()) window.RMWeek.stale(); answered(); }
  function openForm(q) { // the name of a father or mother: the form of roots.js, here in the film
    var h = $('#rmfQ .rmf-q'), o = $('#rmfOv'); T.form = true; o.classList.add('form'); h.classList.add('bd', 'rt-page');
    R().form(q.x, '', { host: h, done: function () { B().toast('🎉 ' + tr('Thank you! One more root is found.')); answered(); } });
    h.insertAdjacentHTML('beforeend', '<div class="rmf-lk"><button type="button" class="link" data-rmf="later">' + esc(tr('Later')) + ' ›</button><button type="button" class="link" data-rmf="elder">🎤 ' + esc(tr('Ask an elder')) + '</button></div>'); $('#rmfQ').scrollTop = 0; var i = $('#rtAdd [name=nm]'); if (i) i.focus({ preventScroll: true });
  }
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-rmf]'); if (!t) return; var k = t.getAttribute('data-rmf'), q = T.q, v = t.getAttribute('data-v'), x = X(); if (k === 'tap' && (q || T.end)) return; e.preventDefault(); e.stopPropagation();
    if (k === 'open') open(); else if (k === 'close') shut(); else if (k === 'roots') { shut(); R().open(); }
    else if (k === 'pp' || k === 'tap') { if (T.on) { stop(); T.q = null; bits(); } else play(); }
    else if (k === 'again') play(); else if (k === 'noask') { T.noask = true; T.q = null; T.on = true; bits(); go(500); }
    else if (k === 'next') { T.q = null; T.on = true; if (T.i < list().length - 1) { T.i++; slide(); bits(); go(2200); } else { var was = T.noask; T.noask = true; bits(); go(50); setTimeout(function () { T.noask = was; }, 300); } }
    else if (!q) return; else if (k === 'later') answered();
    else if (k === 'alive' && x && x.known()) saved(q, 'Alive or not', { is_living: v }); else if (k === 'place') saved(q, 'Place', { place: v });
    else if (k === 'form' && q.t === 'name') openForm(q);
    else if (k === 'form' || k === 'elder' || k === 'alive') { T.on = true; T.wait = true; if (q.t === 'name') R().ask(q.x); else B().openComplete(q.p.id, q.t); go(600); }
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('#rmfOv') && !vis('#sheet') && !$('.crop-ov, .sp-ov')) shut(); });
  document.addEventListener('submit', function (e) {
    var f = e.target, q = T.q, D = window.RMBday; if (!f || !f.classList || !f.classList.contains('rmf-f')) return; e.preventDefault(); if (!q) return; var bad = function (m, i) { $('#rmfErr').textContent = m; if (i) i.focus(); };
    if (q.t === 'place') { var v = f.v.value.replace(/\s+/g, ' ').trim(); return v.length < 2 ? bad(tr('Please write the place.'), f.v) : saved(q, 'Place', { place: v }); }
    var y = f.y.value.trim(), d = f.d ? f.d.value : '', m = f.m ? f.m.value : '', r = D ? D.check(q.p, d || (m ? '' : '1'), m || (d ? '' : '1'), y) : [/^(19|20)\d\d$/.test(y) ? '' : tr('Please check the year.')]; if (r[0]) return bad(r[0], f.y);
    if (d && m) { D.store(q.p, r[1]); X().got(q.p.id, 2); answered(); } else saved(q, 'Birth year', { birth_date: y }); // the year alone is welcome too
  }, true);
  document.addEventListener('change', function (e) {
    var i = e.target, q = T.q, f = i && i.id === 'rmfPic' && i.files && i.files[0]; if (!f || !q) return; i.value = ''; var no = function () { var x = $('#rmfErr'); if (x) x.textContent = tr('This photo could not be opened.'); }; if (!/^image\//.test(f.type)) return no();
    B().shrinkImage(f, 1600, 0.9).then(B().cropPhoto).then(function (d) {
      if (!d || T.q !== q) return; var adm = !!(B().S.me && B().S.me.isAdmin); B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: q.p.id, person: {}, photo_data: d, submitter: X().sender() } }, { label: 'Photo of ' + q.p.name, opt: { t: 'edit', admin: adm, id: q.p.id, person: {}, photo: d } });
      X().got(q.p.id, 1); answered();
    }).catch(no);
  });

  function css() {
    if (B().addWords) B().addWords(WORDS); if ($('#rmfCss')) return; var s = document.createElement('style'); s.id = 'rmfCss';
    s.textContent = '.rt p.rmf-w{margin:-4px 0 6px;color:#6b5631;font-size:14.5px}.rmf-st{position:relative;overflow:hidden;border-radius:14px;background:radial-gradient(120% 90% at 50% 100%,#d9efdf,#fffaf0 75%);border:1px solid #e6d3ab;min-height:0;flex:1 1 auto;display:grid;cursor:pointer}.rmf-c{grid-area:1/1;padding:10px 8px 12px;display:flex;flex-direction:column;align-items:center;justify-content:safe center;min-width:0;min-height:0;overflow:hidden auto;text-align:center}.rmf-c.in{animation:rmfIn .8s cubic-bezier(.5,0,.3,1) both}.rmf-c.out{animation:rmfOut .8s cubic-bezier(.5,0,.3,1) both}@keyframes rmfIn{from{transform:translateY(-105%)}}@keyframes rmfOut{to{transform:translateY(105%)}}' +
      '.rmf-c h4{margin:0 0 8px;font-size:16px;color:#5b3b05}.rmf-r{display:inline-flex;padding:4px;border-radius:50%;background:conic-gradient(#1b7f4b var(--p,0%),#eadfcb 0)}.rmf-r .rt-av{border:2px solid #fff;width:52px;height:52px;font-size:20px}.rmf-me{display:flex;flex-direction:column;align-items:center;gap:4px;max-width:100%}.rmf-me .rt-av{width:112px;height:112px;font-size:40px}.rmf-me>b{font-size:18px;overflow-wrap:anywhere}.rmf-me>small{font-size:14px;color:#51606f;font-weight:600}.rmf-p{display:flex;justify-content:center;gap:6px;flex-wrap:wrap}.rmf-p span{position:relative;min-width:50px;font-size:20px;line-height:1.2;opacity:.75}.rmf-p span.ok{opacity:1}.rmf-p i{position:absolute;top:-3px;right:4px;width:17px;height:17px;border-radius:50%;background:#c2410c;color:#fff;font:700 11px/17px sans-serif}.rmf-p .ok i{background:#1b7f4b}.rmf-p small{display:block;font-size:12.5px;color:#33445a}' +
      '.rmf-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;max-width:420px}.rmf-t{display:flex;flex-direction:column;align-items:center;gap:1px;min-width:0;border-radius:12px;padding:6px 4px;border:2px solid transparent}.rmf-t b{font-size:14.5px;line-height:1.2;overflow-wrap:anywhere}.rmf-t small{font-size:13px;color:#51606f;overflow-wrap:anywhere;line-height:1.25}.rmf-t em{font-style:normal;font-size:13px;font-weight:700;color:#7a4a00;background:#f6e3bf;border-radius:10px;padding:1px 8px;margin-top:2px}.rmf-t em.ok{background:#1b7f4b;color:#fff}.rmf-t.no .rt-av{background:#fff6e0;color:#7a4a00;border:2px dashed #c58a2b}.rmf-t.no .rmf-r{background:none}.rmf-t.ask{border-color:#c58a2b;background:#fff}@media(prefers-reduced-motion:no-preference){.rmf-t.ask{animation:rmfAsk 1.4s ease-in-out infinite}}@keyframes rmfAsk{50%{transform:scale(1.04)}}' +
      '.rmf-e{display:flex;flex-direction:column;align-items:center;gap:6px}.rmf-e div{font-size:46px;line-height:1.1}.rmf-e b{font-size:18px}.rmf-e span{font-size:15px;font-weight:600;color:#1b5e33}.rmf-e .btn{min-height:46px;margin:4px 0 0}.rmf-bar{display:flex;align-items:center;gap:8px;margin:8px 0}.rmf-bar .btn{min-height:46px;margin:0;padding:0 14px}.rmf-bar>span{flex:1;display:flex;flex-wrap:wrap;gap:5px;justify-content:center}.rmf-bar i{width:8px;height:8px;border-radius:50%;background:#dccba6}.rmf-bar i.d{background:#1b7f4b}.rmf-bar i.c{background:#c58a2b;transform:scale(1.3)}' +
      '.rmf-q{background:#fff;border-top:2px solid #c58a2b;padding:12px 14px 4px;text-align:left}@media(prefers-reduced-motion:no-preference){.rmf-q{animation:rmfPop .35s cubic-bezier(.2,1.4,.4,1)}}@keyframes rmfPop{from{transform:scale(.85);opacity:0}}.rmf-qt{display:block;font-size:17px;line-height:1.3;overflow-wrap:anywhere}.rmf-b{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:8px;margin-top:10px}.rmf-b .btn{min-height:48px;margin:0;overflow-wrap:anywhere;padding:4px 8px}' +
      '.rt p.rmf-s{display:flex;flex-wrap:wrap;gap:2px 14px;font-weight:700;color:#1b5e33;margin:8px 0 6px;font-size:14.5px}.rmf-l button{display:flex;align-items:center;gap:8px;width:100%;min-height:50px;border:0;border-top:1px solid #eadfcb;background:none;font:inherit;color:inherit;text-align:left;padding:5px 4px;cursor:pointer}.rmf-l button.cur{background:#fff3d6;border-radius:8px}.rmf-l span{flex:1;min-width:0}.rmf-l span b{display:block;font-size:15px;line-height:1.25}.rmf-l small{display:block;font-size:13px;color:#51606f;overflow-wrap:anywhere;line-height:1.25}.rmf-l em{font-style:normal;text-align:center;flex:none;min-width:54px}.rmf-l em b{font-size:15.5px}.rmf-l em.ok b{color:#1b7f4b}' +
      '.rmf-po{display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;border:1px solid #e6d3ab;border-radius:16px;background:radial-gradient(120% 90% at 50% 100%,#cfeBd7,#fffaf0 78%);padding:14px 8px 12px;font:inherit;color:#5b3b05;cursor:pointer}.rmf-po:focus-visible{outline:3px solid #1b7f4b;outline-offset:2px}.rmf-r0,.rmf-r1,.rmf-r2{display:flex;justify-content:center;align-items:center;gap:14px;max-width:100%}.rmf-r1{gap:18px}.rmf-r2{flex-direction:column;gap:4px}.rmf-r2 b{font-size:18px}.rmf-f1{display:flex;flex-direction:column;align-items:center;gap:2px;width:74px;min-width:0}.rmf-r0 .rmf-f1,.rmf-r2 .rmf-f1{width:auto}.rmf-f1 .rt-av{width:60px;height:60px;font-size:22px;border:3px solid #fff;box-shadow:0 2px 8px rgba(90,60,5,.2)}.rmf-r0 .rt-av{width:42px;height:42px;font-size:16px;opacity:.85}.rmf-f1.no .rt-av{background:#fff6e0;color:#7a4a00;border:2px dashed #c58a2b;box-shadow:none}.rmf-f1 small{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13.5px;font-weight:600}' +
      '.rmf-big{flex:none;width:88px;height:88px;border-radius:50%;background:#1b7f4b;color:#fff;display:grid;place-items:center;box-shadow:0 6px 18px rgba(27,127,75,.4)}.rmf-big i{font-style:normal;font-size:38px;line-height:1;padding-left:7px}@media(prefers-reduced-motion:no-preference){.rmf-po .rmf-big{animation:rmfRing 2.2s infinite}}@keyframes rmfRing{0%{box-shadow:0 6px 18px rgba(27,127,75,.4),0 0 0 0 rgba(27,127,75,.45)}70%,100%{box-shadow:0 6px 18px rgba(27,127,75,.4),0 0 0 20px rgba(27,127,75,0)}}' +
      '.rmf-ov{position:fixed;left:0;right:0;top:0;height:100vh;height:100dvh;z-index:25;background:#f6ecd8;display:flex;flex-direction:column;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);overflow:hidden;overscroll-behavior:contain;color:#22303f}.rmf-ov>*{width:100%;max-width:640px;margin:0 auto;box-sizing:border-box}.rmf-hd{display:flex;align-items:center;gap:8px;padding:4px 6px 4px 14px;color:#5b3b05;flex:none}.rmf-hd b{flex:1;min-width:0;font-size:17px}.rmf-hd span{font-size:14px;font-weight:700;color:#1b5e33}.rmf-hd button{width:46px;height:46px;border:0;border-radius:50%;background:none;font-size:20px;color:inherit;cursor:pointer}' +
      '.rmf-cd{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;border:1px solid #e6d3ab;border-radius:16px;overflow:hidden;background:#fffaf0;width:calc(100% - 16px)}.rmf-cd .rmf-st{border:0;border-radius:0}#rmfQ{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain}.rmf-ov #rmfBar{flex:none;padding:0 8px}.rmf-ov .rmf-bar{margin:8px 0}.rmf-ov .rmf-bar .btn[data-rmf=pp]{min-width:112px}.rmf-ov .rmf-c h4{font-size:20px;margin-bottom:14px}.rmf-ov .rmf-g{gap:14px 8px}.rmf-ov .rmf-t .rt-av{width:78px;height:78px;font-size:30px}.rmf-ov .rmf-t b{font-size:16px}.rmf-ov .rmf-me .rt-av{width:132px;height:132px;font-size:48px}.rmf-ov.q .rmf-g{gap:4px 8px}.rmf-ov.q .rmf-t .rt-av{width:54px;height:54px;font-size:21px}.rmf-ov.q .rmf-c h4{font-size:16px;margin-bottom:4px}' +
      '.rmf-ov.stop .rmf-st:after{content:"▶";position:absolute;left:50%;top:50%;width:92px;height:92px;margin:-46px 0 0 -46px;border-radius:50%;background:#1b7f4b;color:#fff;font-size:40px;line-height:92px;text-align:center;text-indent:6px;box-shadow:0 6px 22px rgba(0,0,0,.3)}.rmf-ov.stop .rmf-c{opacity:.5}.rmf-ov.form .rmf-t:not(.ask),.rmf-ov.form .rmf-c h4{display:none}.rmf-ov.form .rmf-g{display:flex;justify-content:center}.rmf-ov.form .rmf-st{flex:0 0 auto}.rmf-ov.form #rmfQ{flex:1 1 auto}.rmf-ov.form .rmf-c{padding:4px}.rmf-ov.form .rmf-t .rt-av{width:44px;height:44px;font-size:18px}@media(max-height:700px){.rmf-ov.q .rmf-t:not(.ask){display:none}.rmf-ov.q .rmf-g{display:flex;justify-content:center}}@media(max-height:430px){.rmf-ov.q .rmf-st{display:none}}' +
      'body:has(>.rmf-ov) .toast{bottom:auto;top:58px}body:has(>.rmf-ov) .syncpill{display:none}.rmf-f{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}.rmf-f input,.rmf-f select{flex:1 1 84px;min-width:0;min-height:48px;font-size:17px;margin:0;padding:8px 10px}.rmf-f input[name=v]{flex:1 1 150px}.rmf-f .btn{flex:1 0 100px;min-height:48px;margin:0}.rmf-f.y .btn{flex:1 0 100%}.rmf-up{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center}.rmf-up input{position:absolute;inset:0;opacity:0;cursor:pointer}.rmf-lk{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 14px}.rmf-lk .link{min-height:46px;font-size:15.5px}.rmf-lk .link:first-child{font-weight:700}.rmf-more summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600}';
    document.head.appendChild(s);
  }
  window.RMRootPlay = { html: html, rows: function (id, L) { css(); var o = T.id; T.id = id; var h = sumHtml(L) + rows(L); T.id = o; return h; }, back: back, on: function () { return T.on; }, play: open, _: T };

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
    'Place': ['സ്ഥലം', 'जगह', 'ಸ್ಥಳ'], 'Please write the place.': ['സ്ഥലം എഴുതൂ.', 'जगह लिखें।', 'ಸ್ಥಳ ಬರೆಯಿರಿ.'], 'House name and place, if you know them': ['വീട്ടുപേരും സ്ഥലവും, അറിയാമെങ്കിൽ', 'घर का नाम और जगह, अगर पता हो', 'ಮನೆ ಹೆಸರು ಮತ್ತು ಸ್ಥಳ, ಗೊತ್ತಿದ್ದರೆ'],
    'Play again': ['വീണ്ടും കാണൂ', 'फिर से चलाएँ', 'ಮತ್ತೆ ನೋಡಿ'], 'Play my roots': ['എന്റെ വേരുകൾ കാണൂ', 'मेरी जड़ें देखें', 'ನನ್ನ ಬೇರು ನೋಡಿ'], 'Go on': ['തുടരൂ', 'आगे चलाएँ', 'ಮುಂದುವರಿಸಿ'], 'Pause': ['നിർത്തൂ', 'रोकें', 'ನಿಲ್ಲಿಸಿ'], 'Later': ['പിന്നെ', 'बाद में', 'ನಂತರ'], 'Next': ['അടുത്തത്', 'अगला', 'ಮುಂದೆ']
  };
})();
