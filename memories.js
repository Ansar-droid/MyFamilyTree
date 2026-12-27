/* RootMap · Memories in Instagram style (RM_STORIES) · Dec 27
 * Top of the Memories page, frozen while scrolling: "Your story" and circles of relatives. The row changes by itself: direct family, then cousins, uncles
 * and aunts, then grandparents and in-laws, then everybody else who posted. A coloured ring = photos this phone has not opened yet.
 * A tap opens the photos full screen (tap right / left = next / back, hold = stop, swipe down or the back key = close).
 * Below: "Suggested for you" (relatives to follow) with "See all", then the posts, then "Suggested for you" again between them.
 * Shows only what index.html already gave this person (private memories stay private). Works through window.RM_BRIDGE.
 */
(function () {
  'use strict';
  var KS = 'rm_ms_seen_v1', CAP = 12, TURN = 7000, SEC = 6;
  var R = { g: 0, hold: 0, at: 0, t: 0 }, V = null, SUG = { ids: [], at: 0, me: '' };
  var B = function () { return window.RM_BRIDGE; };
  function K() { return B().memKit; }
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function S() { return B().S; }
  function P(id) { return S().byId && S().byId[id]; }
  function first(p) { return String(p.name || '').trim().split(/\s+/)[0]; }
  function calm() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function seen() { try { return JSON.parse(localStorage.getItem(KS) || '{}') || {}; } catch (e) { return {}; } }
  function markSeen(id) {
    var s = seen(); if (s[id]) return; s[id] = Date.now();
    var k = Object.keys(s); if (k.length > 600) k.sort(function (a, b) { return s[a] - s[b]; }).slice(0, k.length - 600).forEach(function (x) { delete s[x]; });
    try { localStorage.setItem(KS, JSON.stringify(s)); } catch (e) { /* storage full */ }
  }
  function myId() { var id = K().meId(); return id && P(id) ? id : ''; }
  /** The newest posts by or with this person. */
  function posts(id) { return ((S().memOf || {})[id] || []).slice(0, CAP).map(function (x) { return S().memById[x]; }).filter(Boolean); }
  function fresh(id, s) { return posts(id).some(function (m) { return !s[m.id]; }); }

  /* ------------------------------ the circles ------------------------------ */
  var NAMES = { dir: ['👨‍👩‍👧', 'Direct family'], cou: ['🧑‍🤝‍🧑', 'Cousins, uncles, aunts'], gra: ['👵', 'Grandparents, in-laws'], all: ['🌳', 'More family'] };
  function groups() {
    var me = myId(), used = {}, g = { dir: [], cou: [], gra: [], all: [] }, s = seen(), n = 0; used[me] = 1;
    var put = function (k, id, rel) { var p = P(id); if (!p || used[id] || B().isPh(p)) return; used[id] = 1; g[k].push({ id: id, rel: rel || '', i: n++, w: posts(id).length ? (fresh(id, s) ? 0 : 1) : 2 }); };
    if (me) B().connectedOf(me).forEach(function (x) { put(x.tier === 1 ? 'dir' : x.tier === 2 ? 'gra' : 'cou', x.id, x.rel); });
    (S().memories || []).forEach(function (m) { put('all', m.uploader_id); });
    (S().memories || []).forEach(function (m) { (m.tagged_ids || []).forEach(function (t) { put('all', t); }); });
    return Object.keys(g).filter(function (k) { return g[k].length; }).map(function (k) { return { k: k, l: g[k].sort(function (a, b) { return a.w - b.w || a.i - b.i; }).slice(0, 24) }; });
  }
  function face(p) { return B().avatarInner(p).replace('<img ', '<img loading="lazy" '); }
  function circle(x) {
    var p = P(x.id);
    return '<button type="button" class="ms-p w' + x.w + '" data-ms-p="' + esc(x.id) + '" aria-label="' + esc(p.name + (x.rel ? ', ' + tr(x.rel) : '')) + '"><span class="ms-r"><span class="ms-a">' + face(p) + '</span></span><b>' + esc(first(p)) + '</b><small>' + esc(x.rel ? tr(x.rel) : '') + '</small></button>';
  }
  function meHtml() {
    var me = myId(), p = me && P(me), w = me && posts(me).length ? (fresh(me, seen()) ? 0 : 1) : 2;
    return '<div class="ms-me"><button type="button" class="ms-p w' + w + '" data-ms-me aria-label="' + esc(tr('Your story')) + '"><span class="ms-r"><span class="ms-a">' + (p ? face(p) : '📷') + '</span></span><b>' + esc(tr('Your story')) + '</b><small></small></button><button type="button" class="ms-add" data-ms-add aria-label="' + esc(tr('Post to the family')) + '">＋</button></div>';
  }
  function draw(auto) {
    var host = $('#memStories'); if (!host || !B() || !S().data || !K()) return; css(); if (Date.now() - (R.see || 0) > 3000) R.at = Date.now(); R.see = Date.now();
    var gs = groups(); if (R.g >= gs.length) R.g = 0; var g = gs[R.g];
    var chips = gs.length > 1 ? '<div class="ms-ch" role="tablist">' + gs.map(function (x, i) { return '<button type="button" role="tab" aria-selected="' + (i === R.g) + '" data-ms-g="' + i + '">' + NAMES[x.k][0] + ' ' + esc(tr(NAMES[x.k][1])) + '</button>'; }).join('') + '</div>' : '';
    var h = '<div class="ms-in"><div class="ms-row">' + meHtml() + (g ? g.l.map(circle).join('') : '') + '</div>' + chips + '</div>';
    if (host._h === h) return;
    var row = $('.ms-row', host), x = row && !auto && host._g === R.g ? row.scrollLeft : 0, ch = $('.ms-ch', host), cx = ch ? ch.scrollLeft : 0;
    host._h = h; host._g = R.g; host.innerHTML = h; host.classList.toggle('one', !chips); compact();
    row = $('.ms-row', host); row.scrollLeft = x; if (auto && !calm()) row.classList.add('go');
    ch = $('.ms-ch', host); if (ch) { ch.scrollLeft = cx; var on = $('[aria-selected=true]', ch); if (on) ch.scrollTo({ left: on.offsetLeft - 60, behavior: auto && !calm() ? 'smooth' : 'auto' }); }
  }
  /** Smaller while scrolling, so the photos keep the screen. */
  function compact() { var m = $('main'), h = $('#memStories'); if (m && h) h.classList.toggle('sm', m.scrollTop > (h.classList.contains('sm') ? 60 : 130)); }
  function touch(ms) { R.hold = Date.now() + ms; }
  setInterval(function () { // direct family -> cousins -> ...; rests while somebody uses the row, looks at a story or reads another window
    if (S && B() && B().S.tab === 'memories') R.see = Date.now();
    if (document.hidden || V || !B() || !K() || S().tab !== 'memories' || calm() || Date.now() < R.hold || Date.now() - R.at < TURN || !$('#sheet').classList.contains('hidden')) return;
    var h = $('#memStories'); if (!h || (h.matches(':hover') && matchMedia('(hover:hover)').matches) || h.contains(document.activeElement)) return;
    var n = groups().length; if (n < 2) return; R.at = R.t = Date.now(); R.g = (R.g + 1) % n; draw(true);
  }, 500);

  /* ------------------------------ full screen ------------------------------ */
  /** ids = the people in the row, i = who was tapped */
  function open(ids, i) {
    if (V) shut(); css(); var o = document.createElement('div'); o.className = 'ms-ov no-tr'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', tr('Stories')); o.tabIndex = -1;
    V = { ids: ids, i: i, n: 0, el: o, p: 0, last: 0, stop: false, hold: false, ready: false, back: document.activeElement }; o.close = shut; document.body.appendChild(o); person(0); o.focus({ preventScroll: true });
    o.addEventListener('pointerdown', down); o.addEventListener('pointerup', up); o.addEventListener('pointercancel', function () { if (V) { V.hold = false; V.d = null; } }); V.raf = requestAnimationFrame(tick);
  }
  function shut() {
    if (!V) return; var v = V; V = null; cancelAnimationFrame(v.raf); v.el.remove(); R.at = Date.now(); draw();
    var id = v.ids[v.i], b = $('#memStories [data-ms-' + (id === myId() ? 'me]' : 'p="' + id + '"]')); if (b) { b.focus({ preventScroll: true }); touch(4000); }
  }
  function person(from) { // from: 0 = first photo not seen yet, -1 = the last one (going back)
    var l = posts(V.ids[V.i]), s = seen(), u = 0; if (from === 0) l.some(function (m, k) { if (s[m.id]) return false; u = k; return true; });
    V.l = l; V.n = from === -1 ? Math.max(0, l.length - 1) : u; slide();
  }
  function step(d) {
    if (!V) return; var n = V.n + d;
    if (n >= 0 && n < V.l.length) { V.n = n; slide(); return; }
    var i = V.i + d; while (d > 0 && V.ids[i] && !posts(V.ids[i]).length) i++; while (d < 0 && V.ids[i] && !posts(V.ids[i]).length) i--;
    if (!V.ids[i]) { if (d > 0) shut(); else { V.n = 0; slide(); } return; } V.i = i; person(d < 0 ? -1 : 0);
  }
  function slide() {
    var id = V.ids[V.i], p = P(id), m = V.l[V.n], me = myId(), rel = id === me ? tr('You') : B().relTo ? relOf(id) : '', chat = p && id !== me && !B().isDeceased(p) && B().hasJoined(id), h;
    V.p = 0; V.stop = false; V.ready = false; V.el.classList.remove('stop');
    var head = '<div class="ms-hd"><button type="button" class="ms-w" data-ms-v="who"><span class="ms-a">' + face(p) + '</span><span><b>' + esc(p.name) + '</b><small>';
    if (!m) {
      h = '<div class="ms-bars"></div>' + head + esc(rel) + '</small></span></button><button type="button" class="ms-x" data-ms-v="x" aria-label="' + esc(tr('Close')) + '">✕</button></div>' +
        '<div class="ms-st ms-no"><span class="ms-big">' + face(p) + '</span><b>' + esc(tf('No photos of {n} yet', { n: first(p) })) + '</b><button type="button" class="btn ok" data-ms-v="add">📷 ' + esc(tf('Add a photo of {n}', { n: first(p) })) + '</button>' + (chat ? '<button type="button" class="btn light" data-ms-v="chat">💬 ' + esc(tr('Message')) + '</button>' : '') + '<button type="button" class="btn light" data-ms-v="who">👤 ' + esc(tr('See profile')) + '</button></div>';
      V.stop = true; V.el.innerHTML = '<div class="ms-box">' + h + '</div>'; return;
    }
    var up = K().personName(m.uploader_id, m.uploader_name), film = m.video_id || m._video_src || K().igPost(m.link_url), pic = m.photo_url || m.thumb_url, cap = String(m.caption || ''), aud = K().audienceTag(m);
    var sub = [rel, m.uploader_id === id ? '' : tf('Posted by {n}', { n: up }), K().shortAgo(m.created_at)].filter(Boolean).map(esc).concat(aud ? ['🔒'] : []).join(' · ');
    h = '<div class="ms-bars" aria-hidden="true">' + V.l.map(function (x, i) { return '<i><u style="width:' + (i < V.n ? 100 : 0) + '%"></u></i>'; }).join('') + '</div>' + head + sub + '</small></span></button>' +
      '<button type="button" class="ms-x" data-ms-v="pause" aria-label="' + esc(tr('Pause')) + '">❚❚</button><button type="button" class="ms-x" data-ms-v="x" aria-label="' + esc(tr('Close')) + '">✕</button></div>' +
      '<div class="ms-st">' + (pic ? '<img class="ms-bg" src="' + esc(m.thumb_url || pic) + '" alt="" referrerpolicy="no-referrer"><img class="ms-im" src="' + esc(pic) + '" alt="' + esc(cap) + '" draggable="false" referrerpolicy="no-referrer">' : film ? '<span class="ms-film">🎬</span>' : '<div class="ms-tx' + (cap.length > 220 ? ' s' : '') + '">' + (m.kind === 'tribute' ? '💐<br>' : '') + esc(cap) + '</div>') +
        (film ? '<button type="button" class="ms-play" data-ms-v="play" aria-label="' + esc(tr('Play')) + '">▶</button>' : '') + '<button type="button" class="ms-ar l" data-ms-v="prev" aria-label="' + esc(tr('Back')) + '">‹</button><button type="button" class="ms-ar r" data-ms-v="next" aria-label="' + esc(tr('Next')) + '">›</button></div>' +
      '<div class="ms-ft">' + (cap && (pic || film) ? '<p>' + esc(cap.length > 180 ? cap.slice(0, 178) + '…' : cap) + '</p>' : '') + (m.memory_date || m.place ? '<p class="s">' + esc([m.memory_date ? '🗓 ' + m.memory_date : '', m.place ? '📍 ' + m.place : ''].filter(Boolean).join(' · ')) + '</p>' : '') +
        '<div class="ms-ac"><button type="button" data-ms-v="like" data-like="' + esc(m.id) + '" class="' + (K().liked(m.id) ? 'liked' : '') + '" aria-label="' + esc(tr('Like')) + '">' + K().likeInner(m) + '</button><button type="button" data-ms-v="post" aria-label="' + esc(tr('Comments')) + '">' + K().icon('com') + ' ' + (m.comment_count || 0) + '</button>' + (aud ? '' : '<button type="button" data-ms-v="share" aria-label="' + esc(tr('Share')) + '">' + K().icon('send') + '</button>') + (chat ? '<button type="button" class="ms-msg" data-ms-v="chat">💬 ' + esc(tr('Message')) + '</button>' : '') + '</div></div>';
    V.el.innerHTML = '<div class="ms-box">' + h + '</div>'; markSeen(m.id);
    V.sec = pic ? SEC : Math.min(14, Math.max(SEC, cap.length / 14));
    var im = $('.ms-im', V.el), at = V.l[V.n], ok = function () { if (V && V.l[V.n] === at) V.ready = true; };
    if (!im) V.ready = true; else { im.onload = ok; im.onerror = function () { if (m.thumb_url && im.src !== m.thumb_url && !im._2) { im._2 = 1; im.src = m.thumb_url; } else ok(); }; setTimeout(ok, 5000); }
    var nx = V.l[V.n + 1]; if (nx && nx.photo_url) { var q = new Image(); q.referrerPolicy = 'no-referrer'; q.src = nx.photo_url; }
  }
  function relOf(id) { var me = myId(), r = ''; if (me) B().connectedOf(me).some(function (x) { if (x.id !== id) return false; r = tr(x.rel || ''); return true; }); return r; }
  function tick(t) {
    if (!V) return; V.raf = requestAnimationFrame(tick); var dt = Math.min(0.1, (t - (V.last || t)) / 1000); V.last = t;
    if (!V.ready || V.stop || V.hold || document.hidden || calm() || !V.l.length) return;
    V.p += dt / V.sec; var u = $$('.ms-bars u', V.el)[V.n]; if (u) u.style.width = Math.min(100, V.p * 100) + '%'; if (V.p >= 1) step(1);
  }
  function stopIt(on) { V.stop = on; V.el.classList.toggle('stop', on); var b = $('[data-ms-v=pause]', V.el); if (b) { b.textContent = on ? '▶' : '❚❚'; b.setAttribute('aria-label', tr(on ? 'Go on' : 'Pause')); } }
  function down(e) { if (!V || !e.target.closest('.ms-st') || e.target.closest('button,iframe,video')) return; V.d = { x: e.clientX, y: e.clientY, t: Date.now() }; V.hold = true; }
  function up(e) {
    if (!V || !V.d) return; var d = V.d, x = e.clientX - d.x, y = e.clientY - d.y; V.d = null; V.hold = false;
    if (y > 90 && y > Math.abs(x)) { shut(); return; } if (Math.abs(x) > 60) { var i = V.i, s = x < 0 ? 1 : -1; V.n = s > 0 ? V.l.length : 0; if (s < 0 && !i) { V.n = 0; slide(); } else step(s); return; }
    if (Date.now() - d.t > 280) return; if (!V.l.length) return;
    var r = $('.ms-box', V.el).getBoundingClientRect(); step(e.clientX - r.left < r.width * 0.33 ? -1 : 1);
  }
  function act(k) {
    var id = V.ids[V.i], m = V.l[V.n];
    if (k === 'x') shut(); else if (k === 'pause') stopIt(!V.stop); else if (k === 'next') step(1); else if (k === 'prev') step(-1);
    else if (k === 'like') K().like(m.id);
    else if (k === 'play') { stopIt(true); var st = $('.ms-st', V.el); st.innerHTML = m.video_id || m._video_src ? K().vidFrame(m) : K().igFrame(K().igPost(m.link_url)); st.classList.add('film'); }
    else { shut(); if (k === 'who') B().openPerson(id); else if (k === 'chat') B().openChatWith(id); else if (k === 'post') K().open(m.id); else if (k === 'share') K().share(m.id); else if (k === 'add') B().openMemoryForm({ about: id, kind: 'memory', pick: 'photo' }); }
  }
  document.addEventListener('keydown', function (e) {
    if (!V) return; var k = { Escape: 'x', ArrowRight: 'next', ArrowLeft: 'prev' }[e.key]; if (k) { e.preventDefault(); e.stopImmediatePropagation(); act(k); return; }
    if (e.key === ' ' && e.target === V.el) { e.preventDefault(); stopIt(!V.stop); }
    if (e.key === 'Tab') { var f = $$('button', V.el).filter(function (x) { return x.offsetHeight; }), i = f.indexOf(document.activeElement); e.preventDefault(); (f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length] || V.el).focus(); }
  }, true);

  /* ------------------------------ suggested for you ------------------------------ */
  function sugIds() {
    var me = myId(); if (Date.now() - SUG.at < 6e5 && SUG.me === me && SUG.ids.length) return SUG.ids;
    var l = K().suggest(40); // logged in: the closest relatives not followed yet
    if (!l.length && !B().member()) { var n = {}; (S().data.follows || []).forEach(function (f) { n[f[1]] = (n[f[1]] || 0) + 1; }); l = S().data.people.filter(function (p) { return p.id !== me && !B().isPh(p) && !B().isDeceased(p) && (n[p.id] || B().hasJoined(p.id)); }).sort(function (a, b) { return (n[b.id] || 0) - (n[a.id] || 0); }).slice(0, 40).map(function (p) { return p.id; }); }
    SUG = { ids: l, at: Date.now(), me: me }; return l;
  }
  function card(id) {
    var p = P(id); if (!p) return ''; var on = K().following(id), rel = relOf(id) || K().desc(p);
    return '<div class="ms-c no-tr" data-socrow="' + esc(id) + '" data-open="' + esc(id) + '" role="button" tabindex="0"><button type="button" class="ms-cx" data-ms-cx="' + esc(id) + '" aria-label="' + esc(tr('Hide')) + '">✕</button><span class="ms-a">' + face(p) + '</span><b>' + esc(p.name) + '</b><small>' + esc(rel) + '</small><button type="button" class="ms-f' + (on ? ' on' : '') + '" data-soc="follow" data-id="' + esc(id) + '">' + esc(on ? '✓ ' + tr('Following') : tr('Follow')) + '</button></div>';
  }
  function row(from) {
    var l = sugIds(), n = 8, a = l.slice(from * n, from * n + n); if (a.length < 3) a = from ? l.slice(0, n) : a; if (!a.length) return '';
    return '<section class="ms-sug"><div class="ms-sh"><b>' + esc(tr('Suggested for you')) + '</b><button type="button" data-ms-all>' + esc(tr('See all')) + '</button></div><div class="ms-sr">' + a.map(card).join('') + '</div></section>';
  }
  function all() {
    var l = K().suggest(400), me = myId(), con = {}, g = { dir: [], cou: [], gra: [], all: [] }; if (!l.length) l = sugIds();
    if (me) B().connectedOf(me).forEach(function (x) { con[x.id] = x.tier === 1 ? 'dir' : x.tier === 2 ? 'gra' : 'cou'; }); l.forEach(function (id) { g[con[id] || 'all'].push(id); }); g.all = g.all.slice(0, 40);
    B().navAs('msall', all);
    B().openSheet('<h2 style="margin:0 36px 8px 0">' + esc(tr('Suggested for you')) + '</h2>' + Object.keys(g).filter(function (k) { return g[k].length; }).map(function (k) { return '<h3 class="ms-gh">' + NAMES[k][0] + ' ' + esc(tr(NAMES[k][1])) + '</h3><div class="pgrid">' + g[k].map(function (id) { return K().netCard(id, { open: true, dismiss: true }); }).join('') + '</div>'; }).join(''));
    $('#sheetContent').onclick = function (e) { if (K().pcardClick(e) || K().socialClick(e)) return; var o = e.target.closest('[data-open]'); if (o) B().openPerson(o.getAttribute('data-open')); };
  }
  /** Called by index.html after the posts are drawn: circles, suggestions on top, and again after the 4th post and then every 8th. */
  function paint() {
    if (!B() || !S().data || !K()) return; css(); draw();
    var h = $('#memSug'), x = row(0); if (h && h._h !== x) { h._h = x; h.innerHTML = x; }
    var f = $$('#memFeed > .mem'), n = 1; for (var i = 3; i < f.length && n < 5; i += 8) { if (f.length - i < 2) break; x = row(n++); if (x) f[i].insertAdjacentHTML('afterend', x); }
  }

  /* ------------------------------ taps ------------------------------ */
  var tap = null;
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest || !B() || !K()) return; var b;
    if (V && (b = t.closest('.ms-ov'))) { b = t.closest('[data-ms-v]'); if (b) { e.preventDefault(); e.stopPropagation(); act(b.getAttribute('data-ms-v')); } return; }
    var done = function () { e.preventDefault(); e.stopPropagation(); };
    if (t.closest('#memStories')) touch(60000);
    if ((b = t.closest('[data-ms-g]'))) { done(); touch(120000); R.g = +b.getAttribute('data-ms-g'); draw(true); return; }
    if (t.closest('[data-ms-add]')) { done(); K().post(); return; }
    if (t.closest('[data-ms-me]')) { done(); var me = myId(); if (me && posts(me).length) open([me], 0); else K().post(); return; }
    if ((b = t.closest('[data-ms-p]'))) { done(); if (Date.now() - R.t < 350) return; var g = groups()[R.g], ids = g.l.map(function (x) { return x.id; }); open(ids, Math.max(0, ids.indexOf(b.getAttribute('data-ms-p')))); return; }
    if (t.closest('[data-ms-open]')) { done(); if (B().closeSheet) B().closeSheet(); K().tab('memories'); $('main').scrollTop = 0; var gs = groups(); if (gs[0]) { R.g = 0; draw(); open(gs[0].l.map(function (x) { return x.id; }), 0); } return; }
    if (t.closest('[data-ms-all]')) { done(); all(); return; }
    if ((b = t.closest('[data-ms-cx]'))) { done(); var id = b.getAttribute('data-ms-cx'); K().dismiss(id); SUG.ids = SUG.ids.filter(function (x) { return x !== id; }); $$('.ms-c[data-socrow="' + id + '"]').forEach(function (c) { c.remove(); }); return; }
    if (t.closest('.ms-c') && K().socialClick(e)) return;
    b = t.closest('#memFeed .mem-photo'); // one tap opens the post, two quick taps like it
    if (b && e.detail) {
      done(); var m = b.getAttribute('data-mem-open');
      if (tap && tap.m === m) { clearTimeout(tap.t); tap = null; if (!K().liked(m)) K().like(m); var hh = document.createElement('span'); hh.className = 'ms-ht'; hh.textContent = '❤'; b.appendChild(hh); setTimeout(function () { hh.remove(); }, 900); return; }
      if (tap) { clearTimeout(tap.t); } tap = { m: m, t: setTimeout(function () { tap = null; if (S().tab === 'memories' && $('#sheet').classList.contains('hidden')) K().open(m); }, 270) };
    }
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches && e.target.matches('.ms-c')) e.target.click(); });
  document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('#memStories')) touch(15000); }, true);
  document.addEventListener('scroll', function (e) { if (e.target === $('main') && S() && S().tab === 'memories') compact(); }, true);

  function css() {
    if ($('#msCss')) return; var s = document.createElement('style'); s.id = 'msCss'; var IG = 'conic-gradient(from 200deg,#fdc468,#fa7e1e,#d62976,#962fbf,#d62976,#fdc468)';
    s.textContent = '#memStories{position:sticky;top:0;z-index:4;height:138px;margin:-12px -12px 8px;pointer-events:none}#memStories.one{height:110px}.ms-in{pointer-events:auto;background:#fff;border-bottom:1px solid var(--line);padding:8px 0 6px;overflow:hidden}' +
      '.ms-row{display:flex;gap:10px;overflow-x:auto;padding:0 10px;scrollbar-width:none;overscroll-behavior-x:contain}.ms-row::-webkit-scrollbar,.ms-ch::-webkit-scrollbar,.ms-sr::-webkit-scrollbar{display:none}.ms-row.go .ms-row>.ms-p,.ms-row.go>.ms-p{animation:msGo .45s ease-out both}@keyframes msGo{from{opacity:0;transform:translateX(26px)}}' +
      '.ms-p{flex:0 0 68px;width:68px;border:0;background:none;padding:0;font:inherit;color:var(--text);cursor:pointer;display:flex;flex-direction:column;align-items:center;text-align:center}.ms-r{width:62px;height:62px;border-radius:50%;padding:3px;box-sizing:border-box;background:#d5dae1;transition:width .15s,height .15s}.ms-p.w0 .ms-r{background:' + IG + '}.ms-p.w2 .ms-r{background:none;padding:4px;border:1.5px dashed #c3cad4}.ms-a{display:flex;align-items:center;justify-content:center;width:100%;height:100%;border-radius:50%;overflow:hidden;background:#dbe5f1;color:var(--brand);font-weight:700;font-size:22px;border:2px solid #fff;box-sizing:border-box}.ms-p.w2 .ms-a{border:0}.ms-a img,.ms-big img{width:100%;height:100%;object-fit:cover}' +
      '.ms-p b{font-size:12px;font-weight:600;line-height:16px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:2px}.ms-p small{font-size:11px;line-height:14px;height:14px;color:#5b6470;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ms-me{position:relative;flex:0 0 auto}.ms-add{position:absolute;right:0;top:36px;width:26px;height:26px;border-radius:50%;border:2px solid #fff;background:#0b76d1;color:#fff;font-size:15px;line-height:20px;padding:0;cursor:pointer}.ms-add:after{content:"";position:absolute;inset:-8px}' +
      '.ms-ch{display:flex;gap:6px;overflow-x:auto;padding:4px 10px 0;scrollbar-width:none;position:relative}.ms-ch button{flex:0 0 auto;border:0;border-radius:999px;background:#eef1f5;color:#3f4856;font:inherit;font-size:12.5px;font-weight:600;padding:0 10px;min-height:28px;cursor:pointer;white-space:nowrap}.ms-ch button[aria-selected=true]{background:#1c2430;color:#fff}' +
      '#memStories.sm .ms-in{padding:6px 0 4px;box-shadow:0 2px 8px rgba(0,0,0,.08)}#memStories.sm .ms-r{width:46px;height:46px}#memStories.sm .ms-p{flex-basis:56px;width:56px}#memStories.sm small,#memStories.sm .ms-ch{display:none}#memStories.sm .ms-add{top:24px;width:22px;height:22px;line-height:16px}#memStories.sm .ms-p b{font-size:11px}' +
      '#tab-memories .composer.big{border:0;background:none;padding:0;margin:0 0 10px}#tab-memories .composer.big>.av,#tab-memories .composer-btn,#tab-memories .post-nudge{display:none}#tab-memories .post-acts{margin:0}#tab-memories .post-acts button{flex-direction:row;justify-content:center;gap:5px;padding:4px;min-height:44px;flex-wrap:wrap}#memFeed .mem{scroll-margin-top:84px}' +
      '.ms-sug{margin:0 -12px 10px;padding:10px 0 12px;background:#fff;border:1px solid var(--line);border-width:1px 0}.ms-sh{display:flex;justify-content:space-between;align-items:center;padding:0 12px 4px}.ms-sh b{font-size:15px}.ms-sh button{border:0;background:none;color:#0b66b5;font:inherit;font-weight:700;font-size:14px;min-height:40px;padding:0 4px;cursor:pointer;white-space:nowrap}.ms-sr{display:flex;gap:8px;overflow-x:auto;padding:0 12px;scrollbar-width:none;overscroll-behavior-x:contain}' +
      '.ms-c{position:relative;flex:0 0 142px;width:142px;box-sizing:border-box;border:1px solid var(--line);border-radius:12px;padding:12px 8px 8px;display:flex;flex-direction:column;align-items:center;text-align:center;cursor:pointer;background:#fff}.ms-c .ms-a{width:68px;height:68px;flex:0 0 auto;font-size:26px}.ms-c b{font-size:14px;line-height:18px;margin-top:4px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ms-c small{font-size:12px;line-height:16px;height:16px;color:#5b6470;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ms-cx{position:absolute;right:0;top:0;width:36px;height:36px;border:0;background:none;color:#6b7480;font-size:14px;cursor:pointer}' +
      '.ms-f{width:100%;min-height:38px;margin-top:6px;border:0;border-radius:8px;background:#0b66b5;color:#fff;font:inherit;font-weight:700;font-size:14px;cursor:pointer;padding:4px}.ms-f.on{background:#e8ecf1;color:#1c2430}.ms-gh{margin:14px 0 6px;font-size:15px}' +
      '.ms-ht{position:absolute;left:50%;top:50%;font-size:96px;color:#fff;text-shadow:0 4px 18px rgba(0,0,0,.4);pointer-events:none;animation:msHt .85s ease-out both}@keyframes msHt{0%{transform:translate(-50%,-50%) scale(.2);opacity:0}30%{transform:translate(-50%,-50%) scale(1.15);opacity:1}70%{transform:translate(-50%,-50%) scale(1);opacity:1}100%{transform:translate(-50%,-50%) scale(1.1);opacity:0}}#memFeed .mem-photo{position:relative;touch-action:manipulation}' +
      '.ms-ov{position:fixed;left:0;right:0;top:0;height:100vh;height:100dvh;z-index:25;background:#0c0d10;color:#fff;outline:0;overscroll-behavior:contain;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}.ms-box{position:relative;height:100%;max-width:460px;margin:0 auto;display:flex;flex-direction:column;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);box-sizing:border-box}.ms-bars{display:flex;gap:3px;padding:8px 8px 0;min-height:3px}.ms-bars i{flex:1;height:3px;border-radius:2px;background:rgba(255,255,255,.35);overflow:hidden}.ms-bars u{display:block;height:100%;background:#fff}' +
      '.ms-hd{display:flex;align-items:center;gap:2px;padding:6px 4px 6px 10px}.ms-w{flex:1;min-width:0;display:flex;align-items:center;gap:10px;border:0;background:none;color:#fff;font:inherit;text-align:left;padding:0;cursor:pointer}.ms-w .ms-a{width:40px;height:40px;flex:0 0 auto;font-size:16px}.ms-w>span:last-child{min-width:0}.ms-w b,.ms-w small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ms-w b{font-size:15px}.ms-w small{font-size:12.5px;color:#d3d7de}.ms-x{width:44px;height:44px;border:0;background:none;color:#fff;font-size:18px;cursor:pointer;flex:0 0 auto}' +
      '.ms-st{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;border-radius:10px;background:#1b1e24;touch-action:none;display:flex;align-items:center;justify-content:center;cursor:pointer}.ms-bg{position:absolute;inset:-30px;width:calc(100% + 60px);height:calc(100% + 60px);object-fit:cover;filter:blur(22px) brightness(.5)}.ms-im{position:relative;max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain;animation:msIn .25s ease-out}@keyframes msIn{from{opacity:.3}}.ms-tx{padding:26px;width:100%;box-sizing:border-box;max-height:100%;overflow:hidden;font-size:24px;line-height:1.45;font-weight:600;text-align:center;white-space:pre-wrap;overflow-wrap:anywhere}.ms-tx.s{font-size:17px}.ms-st:has(.ms-tx){background:linear-gradient(150deg,#5b2a86,#c13584 60%,#f0803c)}.ms-film{font-size:70px}' +
      '.ms-play{position:absolute;left:50%;top:50%;margin:-39px 0 0 -39px;width:78px;height:78px;border-radius:50%;border:0;background:rgba(0,0,0,.6);color:#fff;font-size:32px;cursor:pointer}.ms-st.film{cursor:default;touch-action:auto;overflow:auto;background:#000}.ms-st.film>*{width:100%}.ms-ar{position:absolute;top:50%;margin-top:-24px;width:48px;height:48px;border:0;border-radius:50%;background:rgba(0,0,0,.45);color:#fff;font-size:28px;line-height:1;cursor:pointer;display:none}.ms-ar.l{left:8px}.ms-ar.r{right:8px}@media(hover:hover) and (pointer:fine){.ms-ar{display:block}}' +
      '.ms-ft{padding:8px 12px 10px}.ms-ft p{margin:0 0 4px;font-size:15px;line-height:1.4;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.ms-ft p.s{font-size:13px;color:#d3d7de}.ms-ac{display:flex;align-items:center;gap:4px}.ms-ac button{min-width:48px;min-height:46px;border:0;background:none;color:#fff;font:inherit;font-size:15px;display:inline-flex;align-items:center;justify-content:center;gap:6px;cursor:pointer}.ms-ac svg{width:26px;height:26px}.ms-ac .ms-msg{margin-left:auto;border:1px solid rgba(255,255,255,.5);border-radius:999px;padding:0 16px;white-space:nowrap}' +
      '.ms-no{flex-direction:column;gap:12px;padding:20px;text-align:center;cursor:default}.ms-no>b{font-size:19px}.ms-no .btn{min-width:220px;min-height:48px}.ms-big{width:130px;height:130px;border-radius:50%;overflow:hidden;background:#dbe5f1;color:var(--brand);display:flex;align-items:center;justify-content:center;font-size:50px;font-weight:700}body:has(>.ms-ov) .toast{bottom:auto;top:64px}' +
      '@media(prefers-reduced-motion:reduce){.ms-row.go>.ms-p,.ms-im,.ms-ht{animation:none}}';
    document.head.appendChild(s);
  }
  var WORDS = {
    'Your story': ['നിങ്ങളുടെ സ്റ്റോറി', 'आपकी स्टोरी', 'ನಿಮ್ಮ ಸ್ಟೋರಿ'],
    'Stories': ['സ്റ്റോറികൾ', 'स्टोरी', 'ಸ್ಟೋರಿಗಳು'],
    'Direct family': ['അടുത്ത കുടുംബം', 'सीधा परिवार', 'ಹತ್ತಿರದ ಕುಟುಂಬ'],
    'Cousins, uncles, aunts': ['കസിൻസ്, അമ്മാവൻ, അമ്മായി', 'चचेरे भाई-बहन, चाचा, बुआ', 'ಕಸಿನ್ಸ್, ಮಾವ, ಅತ್ತೆ'],
    'Grandparents, in-laws': ['മുത്തശ്ശീമുത്തശ്ശന്മാർ, ബന്ധുവീട്', 'दादा-दादी, ससुराल', 'ಅಜ್ಜ-ಅಜ್ಜಿ, ಬೀಗರು'],
    'More family': ['കൂടുതൽ കുടുംബം', 'और परिवार', 'ಇನ್ನಷ್ಟು ಕುಟುಂಬ'],
    'Suggested for you': ['നിങ്ങൾക്കായി', 'आपके लिए सुझाव', 'ನಿಮಗಾಗಿ ಸಲಹೆ'],
    'See all': ['എല്ലാം കാണൂ', 'सभी देखें', 'ಎಲ್ಲಾ ನೋಡಿ'],
    'No photos of {n} yet': ['{n} ഉള്ള ഫോട്ടോ ഇതുവരെ ഇല്ല', '{n} की अभी कोई फ़ोटो नहीं', '{n} ಅವರ ಫೋಟೋ ಇನ್ನೂ ಇಲ್ಲ'],
    'Add a photo of {n}': ['{n} ഉള്ള ഫോട്ടോ ചേർക്കൂ', '{n} की फ़ोटो जोड़ें', '{n} ಅವರ ಫೋಟೋ ಸೇರಿಸಿ'],
    'Posted by {n}': ['പങ്കിട്ടത്: {n}', '{n} ने साझा किया', 'ಹಂಚಿದವರು: {n}'],
    'See profile': ['പ്രൊഫൈൽ കാണൂ', 'प्रोफ़ाइल देखें', 'ಪ್ರೊಫೈಲ್ ನೋಡಿ'],
    'Message': ['സന്ദേശം', 'संदेश', 'ಸಂದೇಶ'], 'Follow': ['ഫോളോ', 'फ़ॉलो करें', 'ಫಾಲೋ'], 'Following': ['ഫോളോ ചെയ്യുന്നു', 'फ़ॉलो कर रहे हैं', 'ಫಾಲೋ ಮಾಡುತ್ತಿದ್ದೀರಿ'],
    'See your family in stories': ['കുടുംബത്തെ സ്റ്റോറികളായി കാണൂ', 'परिवार को स्टोरी में देखें', 'ಕುಟುಂಬವನ್ನು ಸ್ಟೋರಿಗಳಲ್ಲಿ ನೋಡಿ'],
    'Tap a circle to see the photos of a relative': ['ബന്ധുവിന്റെ ഫോട്ടോകൾ കാണാൻ വട്ടത്തിൽ തൊടൂ', 'रिश्तेदार की फ़ोटो देखने के लिए गोले पर टैप करें', 'ಸಂಬಂಧಿಕರ ಫೋಟೋ ನೋಡಲು ವೃತ್ತವನ್ನು ಒತ್ತಿ'],
    'See the stories': ['സ്റ്റോറികൾ കാണൂ', 'स्टोरी देखें', 'ಸ್ಟೋರಿ ನೋಡಿ']
  };
  window.RMStories = { paint: paint, card: card, open: open, ready: function () { return !!(S() && (S().memories || []).length); }, group: function () { return (groups()[R.g] || {}).k; }, on: function () { return !!V; } };
  (function boot(n) { if (!B() || !B().ready() || !K()) { if (n < 240) setTimeout(function () { boot(n + 1); }, 250); return; } B().addWords(WORDS); if (!$('#memStories .ms-in') && S().tab === 'memories') K().tab('memories'); })(0);
})();
