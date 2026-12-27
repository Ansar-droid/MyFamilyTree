/* RM_WED (27 Dec, Ansar: "Wedding release before 1 January"): the first page of a personal link, the welcome card for visitors, and the photo album of an event. */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE; }, S = function () { return B().S; }, $ = function (q, r) { return (r || document).querySelector(q); };
  var esc = function (s) { return B().esc(s); }, tr = function (s) { return B().trText(s); }, P = function (id) { return S().byId && S().byId[id]; };
  var tf = function (s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); };
  var lsGet = function (k, d) { try { return JSON.parse(localStorage.getItem(k) || '') || d; } catch (e) { return d; } }, lsSet = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } };
  var hasPic = function (p) { return !!p && /^https:\/\//i.test(p.photo_url || ''); }, first = function (n) { return String(n || '').trim().split(/\s+/)[0]; };
  var LANGS = [['en', 'English'], ['ml', 'മലയാളം'], ['hi', 'हिन्दी'], ['kn', 'ಕನ್ನಡ']];

  /* ------------------------------ language: a small row to change it, never a question ------------------------------ */
  function langRow() {
    var now = B().lang() || 'en';
    return '<div class="wd-lang no-tr" role="group" aria-label="Language">' + LANGS.map(function (l) { return '<button type="button" data-wd-lang="' + l[0] + '" aria-pressed="' + (l[0] === now) + '">' + l[1] + '</button>'; }).join('') + '</div>';
  }
  function face(id, rel) {
    var p = P(id);
    return '<span class="wd-f"><span class="wd-av' + (p.gender === 'female' ? ' f' : '') + '">' + (hasPic(p) ? '<img src="' + esc(p.photo_url) + '" alt="" referrerpolicy="no-referrer">' : esc((p.name || '?').trim().charAt(0).toUpperCase())) + '</span><b>' + esc(first(p.name)) + '</b>' + (rel ? '<small>' + esc(tr(rel)) + '</small>' : '') + '</span>';
  }

  /* ------------------------------ a personal link: "Welcome. This is your family." ------------------------------ */
  /** o = { yes, no, warn }. The family first, the question after it. Nothing to type. */
  function hello(id, o) {
    css(); var p = P(id), all = S().data.people.filter(function (x) { return !B().isPh(x); });
    var near = B().connectedOf(id).filter(function (x) { return P(x.id) && !B().isPh(P(x.id)); });
    var show = near.slice().sort(function (a, b) { return (a.tier - b.tier) || (hasPic(P(b.id)) - hasPic(P(a.id))); }).slice(0, 8);
    B().openSheet('<div class="wd-h no-tr">' + langRow() + '<div class="wd-me">' + face(id) + '</div><h2>' + esc(tf('Welcome, {n}!', { n: first(p.name) })) + '</h2>' +
      (show.length ? '<p>' + esc(tr('This is your family')) + '</p><div class="wd-fs">' + show.map(function (x) { return face(x.id, x.rel); }).join('') + '</div>' : '') +
      '<p class="wd-n">🌳 ' + esc(tf('{n} relatives are here', { n: all.length })) + (S().data.memories && S().data.memories.length ? ' · 📸 ' + esc(tf('{n} memories', { n: S().data.memories.length })) : '') + '</p>' +
      (o.warn ? '<div class="warnbox">' + esc(o.warn) + '</div>' : '') +
      '<div class="wd-foot"><button type="button" class="btn ok" data-wd="yes">✓ ' + esc(tf('Yes, I am {n}', { n: first(p.name) })) + '</button><button type="button" class="link" data-wd="no">' + esc(tr('This is not me')) + '</button></div></div>');
    $('#sheetContent').onclick = function (e) {
      var t = e.target.closest('[data-wd]'); if (!t) return;
      if (t.getAttribute('data-wd') === 'yes') o.yes(); else o.no();
    };
  }
  /** #p=ID&me=1 with the family key: one tap joins. */
  function invite(id) {
    hello(id, {
      yes: function () {
        B().claimAs(id, function () { B().noPwAsk(id); B().showMyFamily(id); photoAsk(id); }, '', '', null);
      },
      no: function () { history.replaceState(null, '', location.pathname + location.search); B().openWelcome(); }
    });
  }
  /** One easy question after joining, about a photo. Once on this phone, and "Not now" is always there. */
  function photoAsk(id) {
    if (lsGet('ft_wd_photo_v1', 0)) return; var me = P(id); if (!me) return;
    var t = !hasPic(me) ? { id: id } : B().connectedOf(id).filter(function (x) { return x.tier <= 1 && P(x.id) && !B().isPh(P(x.id)) && !hasPic(P(x.id)); })[0]; if (!t) return;
    lsSet('ft_wd_photo_v1', 1); css(); var own = t.id === id, q = P(t.id);
    B().openSheet('<div class="wd-h no-tr"><div class="wd-me">' + face(t.id, own ? '' : t.rel) + '</div><h2>' + esc(own ? tr('Add your photo?') : tf('Do you have a photo of {n}?', { n: q.name })) + '</h2><p>' + esc(tr(own ? 'So the family knows it is you.' : 'The family will be happy to see it.')) + '</p>' +
      '<div class="wd-foot"><label class="btn ok">📷 ' + esc(tr('Choose a photo')) + '<input type="file" accept="image/*" id="wdPh" hidden></label><button type="button" class="link" data-close>' + esc(tr('Not now')) + '</button></div></div>');
    $('#sheetContent').onclick = null;
    $('#wdPh').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return; B().busy(true, 'Opening…');
      B().shrinkImage(f, 1600, 0.9).then(function (u) { B().busy(false); return B().cropPhoto(u); }).then(function (d) {
        if (!d) return; var w = B().sender();
        B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: t.id, person: {}, photo_data: d, submitter: { name: w.name || P(id).name, phone: w.phone || '-', relation: own ? 'self' : '' } } }, { label: 'Photo of ' + q.name, opt: { t: 'edit', admin: !!(S().me && S().me.isAdmin), id: t.id, person: {}, photo: d } });
        B().closeSheet(); B().toast(tr('Thank you! The photo is on its way.'));
      }).catch(function () { B().busy(false); B().toast(tr('This photo could not be read. Please try another one.'), true); });
    };
  }

  /* ------------------------------ Home ------------------------------ */
  function guestHtml() {
    if (B().member() || (S().me && S().me.isAdmin)) return ''; css();
    var all = S().data.people.filter(function (x) { return !B().isPh(x); }), pics = all.filter(hasPic);
    return '<section class="wd-g no-tr">' + langRow() + '<h2>' + esc(tr('Welcome to our family tree')) + '</h2><div class="wd-row">' + pics.slice(0, 7).map(function (p) { return '<span class="wd-av"><img src="' + esc(p.photo_url) + '" alt="" loading="lazy" referrerpolicy="no-referrer"></span>'; }).join('') + '</div><p>🌳 ' + esc(tf('{n} relatives are here', { n: all.length })) + '</p>' +
      '<div class="wd-two"><button type="button" class="btn ok" data-wd-go="find">🙋 ' + esc(tr('Find my name')) + '</button><button type="button" class="btn light" data-wd-go="login">🔓 ' + esc(tr('Log in')) + '</button></div></section>';
  }
  function albumsHtml() {
    var l = (S().data && S().data.albums) || []; if (!l.length) return ''; css();
    return l.filter(function (a) { return a.n || Date.now() - Date.parse(a.date) < 3 * 864e5; }).map(function (a) {
      return '<section class="wd-a no-tr"><button type="button" class="wd-ah" data-wd-alb="' + esc(a.id) + '" data-k="' + esc(a.k) + '"><b>📸 ' + esc(a.title) + '</b><small>' + esc(a.n ? tf('{n} photos', { n: a.n }) : tr('Add the first photo')) + ' ›</small></button>' +
        (a.f.length ? '<div class="wd-t" data-wd-alb="' + esc(a.id) + '" data-k="' + esc(a.k) + '">' + a.f.map(function (f) { return '<img src="' + pic(f, 320) + '" alt="" loading="lazy" referrerpolicy="no-referrer">'; }).join('') + '</div>' : '') +
        '<button type="button" class="btn ok" data-wd-alb="' + esc(a.id) + '" data-k="' + esc(a.k) + '">📷 ' + esc(tr('See and add photos')) + '</button></section>';
    }).join('');
  }
  function eventBtn(e) { return e.audience === 'all' && e.status !== 'cancelled' && S().data && S().data.fk ? '<button type="button" class="btn ok wd-eb no-tr" data-wd-alb="' + esc(e.id) + '">📸 ' + esc(tr('Photo album')) + '</button>' : ''; }

  /* ------------------------------ the album ------------------------------ */
  var A = null, NAME = 'ft_alb_name_v1', MINE = 'ft_alb_mine_v1', HEART = 'ft_alb_heart_v1';
  function pic(id, w) { return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + w; }
  function link() { var L = B().lang(); return location.origin + location.pathname + '#album=' + A.ev + '.' + A.k + (L && L !== 'en' ? '&l=' + L : ''); }
  function call(a, o) { return B().socialApiSoft(a, Object.assign({ ev: A.ev, k: A.k }, o || {})); }
  function openAlbum(ev, k) {
    if (!k) { B().busy(true, 'Opening…'); B().socialApiSoft('albumLink', { ev: ev }).then(function (r) { B().busy(false); B().closeSheet(); openAlbum(ev, r.k); }).catch(function (e) { B().busy(false); B().toast(e.message, true); }); return; }
    if (A) shut(); css();
    var o = document.createElement('div'); o.className = 'wd-ov no-tr'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.tabIndex = -1;
    A = { ev: ev, k: k, el: o, l: [], up: [], view: -1, prev: {} }; o.close = back; o.addEventListener('click', tap); o.addEventListener('change', files);
    document.body.appendChild(o); o.focus(); paint(); fetchAlbum(); A.t = setInterval(function () { if (A && !document.hidden) fetchAlbum(); }, 45000);
    if (B().navSync) B().navSync();
  }
  function shut() { if (!A) return; clearInterval(A.t); A.el.remove(); A = null; history.replaceState(null, '', location.pathname + location.search); if (B().navSync) B().navSync(); }
  /** Back: the open photo first, then the small pages, then the album. */
  function back() {
    if (!A) return; if (A.view >= 0) { A.view = -1; viewer(); if (B().navSync) B().navSync(); return; } var x = $('.wd-pop', A.el); if (x) { x.remove(); return; }
    if (busyUp() && !A.sure) { A.sure = 1; B().toast(tr('Photos are still being sent. Tap again to close.'), true); if (B().navSync) B().navSync(); return; }
    shut();
  }
  function busyUp() { return A && A.up.some(function (u) { return u.st === 'go' || u.st === 'wait'; }); }
  window.addEventListener('beforeunload', function (e) { if (busyUp()) { e.preventDefault(); e.returnValue = ''; } });
  function fetchAlbum() {
    var a = A; return call('albumGet').then(function (r) {
      if (A !== a) return; var s = JSON.stringify(r); if (s === A.s && !A.err) return; A.s = s; A.err = '';
      var cur = A.view >= 0 && A.l[A.view] && A.l[A.view].id; A.d = r; A.l = r.photos; if (cur) { A.l.forEach(function (x, i) { if (x.id === cur) A.view = i; }); }
      paint();
    }).catch(function (e) { if (A !== a || A.d) return; A.err = /^ALBUM_NO|Unknown action/.test(e.message) ? 'no' : 'net'; paint(); });
  }
  function day(d) { try { return new Date(d + 'T00:00:00').toLocaleDateString((B().lang() || 'en') + '-IN', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d; } }
  function paint() {
    if (!A) return; var d = A.d, sent = {}; A.l.forEach(function (x) { sent[x.id] = 1; }); A.up = A.up.filter(function (u) { return !(u.id && sent[u.id]); });
    var y = $('.wd-b', A.el), top = y ? y.scrollTop : 0;
    var main = A.err ? '<div class="wd-e"><b>' + esc(tr(A.err === 'no' ? 'This album is not available' : 'No internet connection')) + '</b><button type="button" class="btn ok" data-wa="' + (A.err === 'no' ? 'x' : 'again') + '">' + esc(tr(A.err === 'no' ? 'Open the family tree' : 'Try again')) + '</button></div>'
      : !d ? '<div class="spin"></div>'
      : (A.up.length || A.l.length ? '<div class="wd-gr">' + A.up.map(function (u, i) { return '<button type="button" class="wd-p up ' + u.st + '" data-wa="' + (u.st === 'bad' ? 'retry' : '') + '" data-i="' + i + '"><img src="' + u.u + '" alt=""><i>' + (u.st === 'bad' ? '↻ ' + esc(tr('Try again')) : u.st === 'ok' ? '✓' : u.st === 'pend' ? '⏳ ' + esc(tr('Waits for the admin')) : esc(tr('Sending…'))) + '</i></button>'; }).join('') +
        A.l.map(function (x, i) { return '<button type="button" class="wd-p" data-wa="view" data-i="' + i + '" aria-label="' + esc(tf('Photo from {n}', { n: x.by })) + '"><img src="' + (A.prev[x.id] || pic(x.f, 320)) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' + (x.l ? '<i>❤ ' + x.l + '</i>' : '') + '</button>'; }).join('') + '</div>'
        : '<div class="wd-e"><span>📸</span><b>' + esc(tr('No photos yet. Be the first!')) + '</b></div>') +
        (!B().member() ? '<button type="button" class="wd-join" data-wa="tree">🌳 <span><b>' + esc(tr('Are you from the family?')) + '</b><small>' + esc(tr('Find your name in our family tree')) + '</small></span> ›</button>' : '');
    A.el.innerHTML = '<header><button type="button" data-wa="back" aria-label="' + esc(tr('Back')) + '">‹</button><div><b>' + esc(d ? d.title : '📸') + '</b><small>' + (d ? esc(day(d.date)) + ' · ' + esc(tf('{n} photos', { n: d.n })) : '&nbsp;') + '</small></div><button type="button" data-wa="qr" aria-label="' + esc(tr('QR code to print')) + '">▦</button></header>' +
      '<div class="wd-b">' + langRow() + main + '</div>' + (d ? '<footer><label class="btn ok">📷 ' + esc(tr('Add photos')) + '<input type="file" accept="image/*" multiple hidden></label><button type="button" class="btn light" data-wa="share">📤 ' + esc(tr('Share')) + '</button></footer>' : '') + '<div class="wd-v" hidden></div>';
    y = $('.wd-b', A.el); if (y) y.scrollTop = top; if (A.view >= 0) viewer();
  }
  function viewer() {
    var v = $('.wd-v', A.el), x = A.l[A.view]; if (!x) { A.view = -1; v.hidden = true; v.innerHTML = ''; return; }
    var on = lsGet(HEART, {})[x.id], mine = lsGet(MINE, {})[x.id], adm = S().me && S().me.isAdmin; v.hidden = false;
    v.innerHTML = '<button type="button" class="wd-x" data-wa="back" aria-label="' + esc(tr('Close')) + '">✕</button><img src="' + pic(x.f, 1600) + '" style="background-image:url(\'' + (A.prev[x.id] || pic(x.f, 320)) + '\')" alt="" referrerpolicy="no-referrer">' +
      (A.view ? '<button type="button" class="wd-l" data-wa="prev" aria-label="' + esc(tr('Previous')) + '">‹</button>' : '') + (A.view < A.l.length - 1 ? '<button type="button" class="wd-r" data-wa="next" aria-label="' + esc(tr('Next')) + '">›</button>' : '') +
      '<div class="wd-c"><span><b>' + esc(x.by) + '</b>' + (x.c ? '<small>' + esc(x.c) + '</small>' : '') + '</span><button type="button" data-wa="heart" aria-pressed="' + !!on + '" aria-label="' + esc(tr('Like')) + '">' + (on ? '❤️' : '🤍') + ' ' + (x.l || '') + '</button><a href="https://drive.google.com/uc?export=download&id=' + encodeURIComponent(x.f) + '" target="_blank" rel="noopener" aria-label="' + esc(tr('Save photo')) + '">⬇</a>' +
      (mine || adm ? '<button type="button" data-wa="del" aria-label="' + esc(tr('Remove photo')) + '">🗑</button>' : '') + '</div>';
    if (!v._sw) { v._sw = 1; v.addEventListener('touchstart', function (e) { v._x = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true }); v.addEventListener('touchend', function (e) { if (v._x == null || !A) return; var dx = e.changedTouches[0].clientX - v._x; if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1); }, { passive: true }); }
  }
  function step(n) { var i = A.view + n; if (i >= 0 && i < A.l.length) { A.view = i; viewer(); } }
  function pop(h) { var o = document.createElement('div'); o.className = 'wd-pop'; o.innerHTML = '<div>' + h + '</div>'; A.el.appendChild(o); return o; }
  /** A logged-in relative is never asked. Everybody else types a name once. */
  function who(then) {
    var m = B().member(), p = m && P(m.id); if (p) { then(p.name); return; } var n = lsGet(NAME, ''); if (n) { then(n); return; }
    var o = pop('<h2>' + esc(tr('What is your name?')) + '</h2><p>' + esc(tr('So the family knows who sent the photo.')) + '</p><input maxlength="60" autocomplete="name" placeholder="' + esc(tr('Your name')) + '" aria-label="' + esc(tr('Your name')) + '"><button type="button" class="btn ok">' + esc(tr('Send the photos')) + '</button>'), i = $('input', o);
    i.focus(); var go = function () { var v = i.value.replace(/\s+/g, ' ').trim(); if (v.length < 2) { i.focus(); return; } lsSet(NAME, v); o.remove(); then(v); };
    $('.btn', o).onclick = go; i.onkeydown = function (e) { if (e.key === 'Enter') go(); };
  }
  function files(e) {
    var i = e.target; if (!i.files || !i.files.length) return; var l = Array.prototype.slice.call(i.files, 0, 20), more = i.files.length > 20; i.value = ''; if (more) B().toast(tr('20 photos at a time. Please add the others after these.'));
    who(function (name) {
      A.sure = 0; var a = A;
      l.reduce(function (p, f) { return p.then(function () { return B().shrinkImage(f, 1600, 0.82).then(function (u) { if (A !== a) return; A.up.unshift({ u: u, st: 'wait', op: 'alb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), by: name, n: 0 }); paint(); pump(); }, function () { B().toast(tr('This photo could not be read. Please try another one.'), true); }); }); }, Promise.resolve());
    });
  }
  /** Two at a time; a weak signal is tried again by itself, then the photo keeps a "Try again". */
  function pump() {
    if (!A) return; var a = A, go = A.up.filter(function (u) { return u.st === 'go'; }).length, u = A.up.filter(function (x) { return x.st === 'wait'; }).pop(); if (!u || go >= 2) return;
    u.st = 'go'; paint();
    call('albumAdd', { photo_data: u.u, name: u.by, opId: u.op, k: a.k, ev: a.ev }).then(function (r) {
      u.st = r.status === 'pending' ? 'pend' : 'ok'; u.id = r.id; a.prev[r.id] = u.u; var m = lsGet(MINE, {}); m[r.id] = r.rm; lsSet(MINE, m); if (A === a) { paint(); if (!busyUp()) { B().toast(tr('Thank you! Your photos are in the album.')); fetchAlbum(); } }
    }).catch(function () { u.n++; if (u.n < 4) { u.st = 'go'; setTimeout(function () { u.st = 'wait'; pump(); }, 2500 * u.n); } else { u.st = 'bad'; if (A === a) paint(); } }).then(function () { if (A === a) pump(); });
    pump();
  }
  function tap(e) {
    var t = e.target.closest('[data-wa]'), k = t && t.getAttribute('data-wa'), x = A && A.l[A.view]; if (e.target.classList.contains('wd-pop')) { e.target.remove(); return; } if (!k || !A) return; e.stopPropagation();
    if (k === 'back') back(); else if (k === 'x') shut(); else if (k === 'again') { A.err = ''; paint(); fetchAlbum(); }
    else if (k === 'view') { A.view = +t.getAttribute('data-i'); viewer(); if (B().navSync) B().navSync(); }
    else if (k === 'prev') step(-1); else if (k === 'next') step(1);
    else if (k === 'retry') { var u = A.up[+t.getAttribute('data-i')]; if (u) { u.st = 'wait'; u.n = 0; pump(); } }
    else if (k === 'heart' && x) { var h = lsGet(HEART, {}), on = !h[x.id]; if (on) h[x.id] = 1; else delete h[x.id]; lsSet(HEART, h); x.l = Math.max(0, x.l + (on ? 1 : -1)); viewer(); call('albumLike', { id: x.id, delta: on ? 1 : -1 }).catch(function () { /* counted next time */ }); }
    else if (k === 'del' && x) { if (!B().confirmInline(t, tr('Tap again to remove'))) return; call('albumRemove', { id: x.id, rm: lsGet(MINE, {})[x.id] || '' }).then(function () { if (!A) return; A.l = A.l.filter(function (y) { return y.id !== x.id; }); A.d.n--; A.view = -1; paint(); }).catch(function (er) { B().toast(er.message, true); }); }
    else if (k === 'tree') { shut(); if (S().data) B().openWelcome(); }
    else if (k === 'share') B().waShare('📸 ' + A.d.title + '\n' + tr('See the photos and add yours. No login needed.') + '\n👉 ' + link());
    else if (k === 'qr') poster();
  }
  function lib() { return window.qrcode ? Promise.resolve() : new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'qr.js?v=1'; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  /** An A4 page with the QR code: print it and put it on the tables. */
  function poster() {
    var a = A; lib().then(function () {
      if (A !== a || !A.d) return; var q = window.qrcode(0, 'M'); q.addData(link().replace(/&l=.*/, '')); q.make();
      var W = 1240, H = 1754, c = document.createElement('canvas'), g = c.getContext('2d'), n = q.getModuleCount(), s = Math.floor(760 / (n + 8)), w = s * n, x0 = (W - w) / 2, y0 = 640; c.width = W; c.height = H;
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#1f3a5f'; g.lineWidth = 10; g.strokeRect(45, 45, W - 90, H - 90); g.textAlign = 'center'; g.fillStyle = '#1f3a5f';
      var put = function (t, y, size, bold) { do { g.font = (bold ? '700 ' : '') + size + 'px "Noto Sans Malayalam",system-ui,sans-serif'; size -= 2; } while (g.measureText(t).width > W - 170 && size > 20); g.fillText(t, W / 2, y); };
      put(A.d.title, 220, 92, 1); g.fillStyle = '#555'; put(day(A.d.date) + (A.d.place ? ' · ' + A.d.place : ''), 300, 40);
      g.fillStyle = '#111'; put('📸 Share your photos of today', 430, 62, 1); put('ഇന്നത്തെ ഫോട്ടോകൾ ഇവിടെ ചേർക്കൂ', 530, 56, 1);
      g.fillStyle = '#000'; for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(x0 + k * s, y0 + r * s, s, s);
      g.fillStyle = '#111'; put('Open the camera and point it at the code', 1500, 44); put('ക്യാമറ തുറന്ന് ഈ കോഡിനു നേരെ പിടിക്കുക', 1570, 42); g.fillStyle = '#555'; put('No app, no login · RootMap', 1650, 34);
      var o = pop('<h2>' + esc(tr('QR code to print')) + '</h2><img class="wd-q" alt="QR"><p>' + esc(tr('Print it and put it on the tables. Guests see and add photos without a login.')) + '</p><a class="btn ok" download="wedding-album-qr.png">⬇ ' + esc(tr('Save the picture')) + '</a><button type="button" class="link">' + esc(tr('Close')) + '</button>');
      var u = c.toDataURL('image/png'); $('img', o).src = u; $('a', o).href = u; $('.link', o).onclick = function () { o.remove(); }; A.poster = u;
    }).catch(function () { B().toast(tr('No internet connection'), true); });
  }

  /* ------------------------------ Admin > Tools > Family link ------------------------------ */
  function adminTools() {
    var h = $('#wdAdmin'), d = S().data; if (!h || !d) return; css();
    if (!d.fk) { h.innerHTML = '<div class="warnbox">This needs the new Apps Script (Code.gs).</div>'; return; }
    h.innerHTML = '<h3>🔗 Family link</h3><p>People who open a link that you or a relative sent on WhatsApp from RootMap see everything and can join with one tap. People who only find the web address see names and photos, no birthdays, places or phone numbers of living relatives, and must ask you to join.</p>' +
      '<div class="actions"><button type="button" class="btn ok" data-wd-adm="send">💬 Send the link to the family group</button><button type="button" class="btn light" data-wd-adm="new">🔄 Make a new link</button></div>' +
      '<p class="muted small">Make a new link only if the old one reached strangers. Links sent before then open like for a stranger. Relatives who joined stay logged in, and the album link does not change.</p>';
  }

  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-wd-lang],[data-wd-go],[data-wd-alb],[data-wd-adm]'); if (!t) return; e.preventDefault(); e.stopPropagation(); var k;
    if ((k = t.getAttribute('data-wd-lang'))) { if (k === (B().lang() || 'en')) return; localStorage.setItem('ft_lang_v1', k); if (A) location.hash = 'album=' + A.ev + '.' + A.k; location.reload(); }
    else if ((k = t.getAttribute('data-wd-go'))) { if (k === 'find') B().openWelcome(); else B().openLogin({}); }
    else if ((k = t.getAttribute('data-wd-alb'))) openAlbum(k, t.getAttribute('data-k') || '');
    else if ((k = t.getAttribute('data-wd-adm')) === 'send') B().waShare('🌳 ' + tr('Our family tree. Tap the link and find your name:') + '\n' + B().siteUrl(''));
    else if (k === 'new') { if (!B().confirmInline(t, 'Tap again to make a new link')) return; B().busy(true, 'Saving…'); B().api('adminNewFamilyKey', {}).then(function (r) { S().data.fk = r.fk; B().toast('New link made. Send it to the family group.'); adminTools(); }).catch(function (er) { B().toast(er.message, true); }).then(function () { B().busy(false); }); }
  }, true);

  /** The album link opens at once, before the whole family tree is loaded. */
  function fromHash() { var m = location.hash.match(/[#&]album=(E[0-9a-f]{8})\.([A-Za-z0-9]{6,12})/); if (m && !(A && A.ev === m[1])) { window.RM_ALBUM_LINK = true; openAlbum(m[1], m[2]); } return !!m; }

  var WORDS = {
    'Welcome, {n}!': ['സ്വാഗതം, {n}!', 'स्वागत है, {n}!', 'ಸ್ವಾಗತ, {n}!'],
    'This is your family': ['ഇതാണ് നിങ്ങളുടെ കുടുംബം', 'यह आपका परिवार है', 'ಇದು ನಿಮ್ಮ ಕುಟುಂಬ'],
    '{n} relatives are here': ['{n} ബന്ധുക്കൾ ഇവിടെയുണ്ട്', 'यहाँ {n} रिश्तेदार हैं', 'ಇಲ್ಲಿ {n} ಸಂಬಂಧಿಕರಿದ್ದಾರೆ'],
    '{n} memories': ['{n} ഓർമ്മകൾ', '{n} यादें', '{n} ನೆನಪುಗಳು'],
    'Yes, I am {n}': ['അതെ, ഞാൻ {n} ആണ്', 'हाँ, मैं {n} हूँ', 'ಹೌದು, ನಾನು {n}'],
    'This is not me': ['ഇത് ഞാനല്ല', 'यह मैं नहीं हूँ', 'ಇದು ನಾನಲ್ಲ'],
    'Add your photo?': ['നിങ്ങളുടെ ഫോട്ടോ ചേർക്കട്ടെ?', 'अपनी फ़ोटो जोड़ें?', 'ನಿಮ್ಮ ಫೋಟೋ ಸೇರಿಸುವಿರಾ?'],
    'So the family knows it is you.': ['ഇത് നിങ്ങളാണെന്ന് കുടുംബത്തിന് മനസ്സിലാകാൻ.', 'ताकि परिवार आपको पहचान सके।', 'ಇದು ನೀವೇ ಎಂದು ಕುಟುಂಬಕ್ಕೆ ತಿಳಿಯಲು.'],
    'Do you have a photo of {n}?': ['{n} ന്റെ ഫോട്ടോ കൈയിലുണ്ടോ?', 'क्या आपके पास {n} की फ़ोटो है?', '{n} ಅವರ ಫೋಟೋ ನಿಮ್ಮ ಬಳಿ ಇದೆಯೇ?'],
    'The family will be happy to see it.': ['കുടുംബത്തിന് അത് കാണാൻ സന്തോഷമാകും.', 'परिवार को इसे देखकर ख़ुशी होगी।', 'ಅದನ್ನು ನೋಡಿ ಕುಟುಂಬಕ್ಕೆ ಸಂತೋಷವಾಗುತ್ತದೆ.'],
    'Choose a photo': ['ഒരു ഫോട്ടോ തിരഞ്ഞെടുക്കൂ', 'एक फ़ोटो चुनें', 'ಒಂದು ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ'],
    'Thank you! The photo is on its way.': ['നന്ദി! ഫോട്ടോ അയക്കുന്നു.', 'धन्यवाद! फ़ोटो भेजी जा रही है।', 'ಧನ್ಯವಾದ! ಫೋಟೋ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ.'],
    'This photo could not be read. Please try another one.': ['ഈ ഫോട്ടോ തുറക്കാൻ പറ്റിയില്ല. മറ്റൊന്ന് നോക്കൂ.', 'यह फ़ोटो नहीं खुली। कोई दूसरी चुनें।', 'ಈ ಫೋಟೋ ತೆರೆಯಲಿಲ್ಲ. ಬೇರೊಂದು ಪ್ರಯತ್ನಿಸಿ.'],
    'Welcome to our family tree': ['നമ്മുടെ കുടുംബ വൃക്ഷത്തിലേക്ക് സ്വാഗതം', 'हमारे परिवार वृक्ष में स्वागत है', 'ನಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷಕ್ಕೆ ಸ್ವಾಗತ'],
    'Photo album': ['ഫോട്ടോ ആൽബം', 'फ़ोटो एल्बम', 'ಫೋಟೋ ಆಲ್ಬಂ'], '{n} photos': ['{n} ഫോട്ടോകൾ', '{n} फ़ोटो', '{n} ಫೋಟೋಗಳು'],
    'Add the first photo': ['ആദ്യത്തെ ഫോട്ടോ ചേർക്കൂ', 'पहली फ़ोटो जोड़ें', 'ಮೊದಲ ಫೋಟೋ ಸೇರಿಸಿ'], 'See and add photos': ['ഫോട്ടോകൾ കാണൂ, ചേർക്കൂ', 'फ़ोटो देखें और जोड़ें', 'ಫೋಟೋ ನೋಡಿ ಮತ್ತು ಸೇರಿಸಿ'],
    'Add photos': ['ഫോട്ടോ ചേർക്കൂ', 'फ़ोटो जोड़ें', 'ಫೋಟೋ ಸೇರಿಸಿ'], 'No photos yet. Be the first!': ['ഇതുവരെ ഫോട്ടോ ഇല്ല. ആദ്യത്തേത് നിങ്ങളുടേതാകട്ടെ!', 'अभी कोई फ़ोटो नहीं। पहली आप जोड़ें!', 'ಇನ್ನೂ ಫೋಟೋ ಇಲ್ಲ. ಮೊದಲನೆಯದು ನಿಮ್ಮದಾಗಲಿ!'],
    'This album is not available': ['ഈ ആൽബം ലഭ്യമല്ല', 'यह एल्बम उपलब्ध नहीं है', 'ಈ ಆಲ್ಬಂ ಲಭ್ಯವಿಲ್ಲ'], 'Open the family tree': ['കുടുംബ വൃക്ഷം തുറക്കൂ', 'परिवार वृक्ष खोलें', 'ಕುಟುಂಬ ವೃಕ್ಷ ತೆರೆಯಿರಿ'],
    'Waits for the admin': ['അഡ്മിൻ നോക്കണം', 'एडमिन देखेंगे', 'ಅಡ್ಮಿನ್ ನೋಡಬೇಕು'], 'Sending…': ['അയക്കുന്നു…', 'भेज रहे हैं…', 'ಕಳುಹಿಸುತ್ತಿದೆ…'], 'Photo from {n}': ['{n} അയച്ച ഫോട്ടോ', '{n} की भेजी फ़ोटो', '{n} ಕಳುಹಿಸಿದ ಫೋಟೋ'],
    'Are you from the family?': ['നിങ്ങൾ കുടുംബാംഗമാണോ?', 'क्या आप परिवार से हैं?', 'ನೀವು ಕುಟುಂಬದವರೇ?'], 'Find your name in our family tree': ['കുടുംബ വൃക്ഷത്തിൽ നിങ്ങളുടെ പേര് കണ്ടെത്തൂ', 'परिवार वृक्ष में अपना नाम खोजें', 'ಕುಟುಂಬ ವೃಕ್ಷದಲ್ಲಿ ನಿಮ್ಮ ಹೆಸರು ಹುಡುಕಿ'],
    'What is your name?': ['നിങ്ങളുടെ പേരെന്താണ്?', 'आपका नाम क्या है?', 'ನಿಮ್ಮ ಹೆಸರೇನು?'], 'So the family knows who sent the photo.': ['ഫോട്ടോ അയച്ചത് ആരാണെന്ന് അറിയാൻ.', 'ताकि पता चले फ़ोटो किसने भेजी।', 'ಫೋಟೋ ಕಳುಹಿಸಿದ್ದು ಯಾರೆಂದು ತಿಳಿಯಲು.'],
    'Send the photos': ['ഫോട്ടോകൾ അയക്കൂ', 'फ़ोटो भेजें', 'ಫೋಟೋ ಕಳುಹಿಸಿ'], '20 photos at a time. Please add the others after these.': ['ഒരു തവണ 20 ഫോട്ടോ. ബാക്കി ഇതിനു ശേഷം ചേർക്കൂ.', 'एक बार में 20 फ़ोटो। बाकी इसके बाद जोड़ें।', 'ಒಮ್ಮೆಗೆ 20 ಫೋಟೋ. ಉಳಿದವನ್ನು ನಂತರ ಸೇರಿಸಿ.'],
    'Thank you! Your photos are in the album.': ['നന്ദി! നിങ്ങളുടെ ഫോട്ടോകൾ ആൽബത്തിലുണ്ട്.', 'धन्यवाद! आपकी फ़ोटो एल्बम में हैं।', 'ಧನ್ಯವಾದ! ನಿಮ್ಮ ಫೋಟೋಗಳು ಆಲ್ಬಂನಲ್ಲಿವೆ.'],
    'Photos are still being sent. Tap again to close.': ['ഫോട്ടോ അയച്ചു കഴിഞ്ഞിട്ടില്ല. അടയ്ക്കാൻ വീണ്ടും അമർത്തൂ.', 'फ़ोटो अभी जा रही हैं। बंद करने के लिए फिर दबाएँ।', 'ಫೋಟೋ ಇನ್ನೂ ಹೋಗುತ್ತಿದೆ. ಮುಚ್ಚಲು ಮತ್ತೆ ಒತ್ತಿ.'],
    'Tap again to remove': ['നീക്കാൻ വീണ്ടും അമർത്തൂ', 'हटाने के लिए फिर दबाएँ', 'ತೆಗೆಯಲು ಮತ್ತೆ ಒತ್ತಿ'], 'Remove photo': ['ഫോട്ടോ നീക്കുക', 'फ़ोटो हटाएँ', 'ಫೋಟೋ ತೆಗೆಯಿರಿ'], 'Save photo': ['ഫോട്ടോ സേവ് ചെയ്യുക', 'फ़ोटो सेव करें', 'ಫೋಟೋ ಉಳಿಸಿ'],
    'See the photos and add yours. No login needed.': ['ഫോട്ടോകൾ കാണൂ, നിങ്ങളുടേതും ചേർക്കൂ. ലോഗിൻ വേണ്ട.', 'फ़ोटो देखें और अपनी भी जोड़ें। लॉगिन की ज़रूरत नहीं।', 'ಫೋಟೋ ನೋಡಿ, ನಿಮ್ಮದನ್ನೂ ಸೇರಿಸಿ. ಲಾಗಿನ್ ಬೇಡ.'],
    'QR code to print': ['പ്രിന്റ് ചെയ്യാനുള്ള QR കോഡ്', 'प्रिंट के लिए QR कोड', 'ಮುದ್ರಿಸಲು QR ಕೋಡ್'], 'Save the picture': ['ചിത്രം സേവ് ചെയ്യുക', 'तस्वीर सेव करें', 'ಚಿತ್ರ ಉಳಿಸಿ'],
    'Print it and put it on the tables. Guests see and add photos without a login.': ['പ്രിന്റ് ചെയ്ത് മേശകളിൽ വെക്കൂ. അതിഥികൾക്ക് ലോഗിൻ ഇല്ലാതെ ഫോട്ടോ കാണാം, ചേർക്കാം.', 'प्रिंट करके मेज़ों पर रखें। मेहमान बिना लॉगिन फ़ोटो देख और जोड़ सकते हैं।', 'ಮುದ್ರಿಸಿ ಮೇಜುಗಳ ಮೇಲೆ ಇಡಿ. ಅತಿಥಿಗಳು ಲಾಗಿನ್ ಇಲ್ಲದೆ ಫೋಟೋ ನೋಡಬಹುದು, ಸೇರಿಸಬಹುದು.'],
    'Our family tree. Tap the link and find your name:': ['നമ്മുടെ കുടുംബ വൃക്ഷം. ലിങ്കിൽ അമർത്തി നിങ്ങളുടെ പേര് കണ്ടെത്തൂ:', 'हमारा परिवार वृक्ष। लिंक दबाएँ और अपना नाम खोजें:', 'ನಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷ. ಲಿಂಕ್ ಒತ್ತಿ ನಿಮ್ಮ ಹೆಸರು ಹುಡುಕಿ:'],
    'Only relatives can join. {a} can let you in, just ask on WhatsApp.': ['ബന്ധുക്കൾക്ക് മാത്രമേ ചേരാൻ കഴിയൂ. {a} നിങ്ങളെ ചേർക്കും, WhatsApp-ൽ ചോദിക്കൂ.', 'सिर्फ़ रिश्तेदार जुड़ सकते हैं। {a} आपको जोड़ देंगे, WhatsApp पर पूछें।', 'ಸಂಬಂಧಿಕರು ಮಾತ್ರ ಸೇರಬಹುದು. {a} ನಿಮ್ಮನ್ನು ಸೇರಿಸುತ್ತಾರೆ, WhatsApp ನಲ್ಲಿ ಕೇಳಿ.']
  };
  function css() {
    if ($('#wdCss')) return; if (B().addWords) B().addWords(WORDS); var s = document.createElement('style'); s.id = 'wdCss';
    s.textContent = '.wd-lang{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin:0 0 10px}.wd-lang button{min-height:44px;padding:0 12px;border-radius:22px;border:1px solid #cfd8e3;background:#fff;color:#1f3a5f;font-size:14px}.wd-lang button[aria-pressed=true]{background:#1f3a5f;color:#fff}' +
      '.wd-h{text-align:center;padding-top:34px}.wd-h h2{margin:8px 0 4px;font-size:24px}.wd-h p{margin:4px 0 10px;font-size:16px}.wd-n{color:#4a5a6c}.wd-me .wd-av{width:104px;height:104px;font-size:42px}.wd-me .wd-f>b{display:none}.wd-fs{display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px;margin:8px 0}' +
      '.wd-f{display:flex;flex-direction:column;align-items:center;min-width:0}.wd-f b{font-size:14px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wd-f small{font-size:12.5px;color:#5b6b7d}.wd-av{width:62px;height:62px;border-radius:50%;overflow:hidden;background:#dbe5f1;color:#1f3a5f;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;flex:none}.wd-av.f{background:#f6dfe6}.wd-av img{width:100%;height:100%;object-fit:cover}' +
      '.wd-foot{position:sticky;bottom:0;background:var(--card,#fff);padding:10px 0 4px;display:flex;flex-direction:column;gap:4px}.wd-foot .btn,.wd-a .btn{min-height:54px;font-size:18px;width:100%;display:flex;align-items:center;justify-content:center}.wd-foot .link{min-height:44px}' +
      '.wd-g,.wd-a{background:#fff;border-radius:16px;padding:14px;margin:0 0 12px;box-shadow:0 1px 4px rgba(0,0,0,.08);text-align:center}.wd-g h2{margin:0 0 8px;font-size:20px}.wd-g p{margin:8px 0}.wd-row{display:flex;justify-content:center}.wd-row .wd-av{width:48px;height:48px;border:2px solid #fff;margin-left:-8px}.wd-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.wd-two .btn{min-height:50px;font-size:16px;padding:6px}' +
      '.wd-ah{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;min-height:44px;background:none;border:0;padding:0;color:inherit;text-align:left}.wd-ah b{font-size:17px}.wd-ah small{font-size:13px;white-space:nowrap}.wd-t{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:6px 0 10px;cursor:pointer}.wd-t img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;background:#e8edf3}.wd-eb{width:100%;min-height:50px;margin:8px 0}' +
      '.wd-ov{position:fixed;inset:0;z-index:45;background:#f4f6f9;color:#1c2733;display:flex;flex-direction:column;outline:0}.wd-ov header{display:flex;align-items:center;gap:6px;padding:6px 8px;padding-top:max(6px,env(safe-area-inset-top));background:#1f3a5f;color:#fff}.wd-ov header>div{flex:1;min-width:0}.wd-ov header b{display:block;font-size:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wd-ov header small{font-size:13px}.wd-ov header button{width:46px;height:46px;background:none;border:0;color:#fff;font-size:28px;flex:none}' +
      '.wd-b{flex:1;overflow:auto;padding:10px;overscroll-behavior:contain}.wd-gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:4px;max-width:1000px;margin:0 auto}.wd-p{position:relative;padding:0;border:0;background:#dfe6ee;aspect-ratio:1;border-radius:6px;overflow:hidden}.wd-p img{width:100%;height:100%;object-fit:cover;display:block}.wd-p i{position:absolute;right:4px;bottom:4px;background:rgba(0,0,0,.62);color:#fff;font-style:normal;font-size:12.5px;border-radius:10px;padding:2px 7px}.wd-p.go img,.wd-p.wait img,.wd-p.bad img{opacity:.55}.wd-p.bad i{background:#b3261e}' +
      '.wd-ov footer{display:flex;gap:8px;padding:8px 10px;padding-bottom:max(8px,env(safe-area-inset-bottom));background:#fff;box-shadow:0 -1px 5px rgba(0,0,0,.1)}.wd-ov footer .btn{min-height:52px;font-size:17px;display:flex;align-items:center;justify-content:center}.wd-ov footer .ok{flex:2}.wd-ov footer .light{flex:1}' +
      '.wd-e{text-align:center;padding:50px 16px;display:flex;flex-direction:column;gap:14px;align-items:center;font-size:18px}.wd-e>span{font-size:54px}.wd-e .btn{min-height:50px}.wd-join{display:flex;align-items:center;gap:10px;width:100%;max-width:520px;margin:16px auto 4px;padding:10px 14px;min-height:56px;background:#fff;border:1px solid #cfd8e3;border-radius:14px;text-align:left;color:inherit;font-size:20px}.wd-join span{flex:1}.wd-join b{display:block;font-size:16px}.wd-join small{font-size:13.5px}' +
      '.wd-v{position:absolute;inset:0;background:#000;color:#fff;display:flex;flex-direction:column;z-index:2}.wd-v[hidden]{display:none}.wd-v>img{flex:1;min-height:0;width:100%;object-fit:contain;background-size:contain;background-position:center;background-repeat:no-repeat}.wd-v button,.wd-v a{color:#fff;background:rgba(0,0,0,.45);border:0;min-width:46px;min-height:46px;border-radius:23px;font-size:20px;display:flex;align-items:center;justify-content:center;text-decoration:none;padding:0 10px}.wd-x{position:absolute;right:10px;top:max(10px,env(safe-area-inset-top))}.wd-l,.wd-r{position:absolute;top:45%}.wd-l{left:6px}.wd-r{right:6px}.wd-c{display:flex;align-items:center;gap:6px;padding:8px 12px;padding-bottom:max(10px,env(safe-area-inset-bottom))}.wd-c>span{flex:1;min-width:0}.wd-c small{display:block;font-size:14px;max-height:60px;overflow:auto}' +
      '.wd-pop{position:absolute;inset:0;background:rgba(0,0,0,.5);z-index:3;display:flex;align-items:center;justify-content:center;padding:14px}.wd-pop>div{background:#fff;color:#1c2733;border-radius:16px;padding:18px;max-width:420px;width:100%;max-height:100%;overflow:auto;text-align:center}.wd-pop h2{margin:0 0 6px;font-size:21px}.wd-pop input{width:100%;min-height:52px;font-size:18px;margin:6px 0 10px}.wd-pop .btn{min-height:52px;width:100%;font-size:17px;display:flex;align-items:center;justify-content:center}.wd-pop .link{min-height:44px}.wd-q{width:62%;border:1px solid #ccc}body.big-text .wd-h p,body.big-text .wd-f b{font-size:18px}';
    document.head.appendChild(s);
  }
  window.RMWed = { hello: hello, invite: invite, photoAsk: photoAsk, guestHtml: guestHtml, albumsHtml: albumsHtml, eventBtn: eventBtn, adminTools: adminTools, album: openAlbum, fromHash: fromHash, isOpen: function () { return !!A; }, deep: function () { return A ? 1 + (A.view >= 0 ? 1 : 0) : 0; }, _a: function () { return A; }, words: css };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { css(); fromHash(); }); else { css(); fromHash(); }
})();
