/* RootMap birthdays (26 Dec, Ansar): add a date of birth in a few taps, wish, and make a birthday card with a photo.
 * Home: who has a birthday today and in the next 7 days, and one line that asks for missing birthdays.
 * List (data-bd="list", link #bday): my own birthday first, then my close family; day, month, year, Save.
 *   My own birthday is live at once (spinBdayOwn in Rewards.gs), all others wait for the admin (Admin > Tools > Birthdays approves many with one tap).
 * Card: drawn on this phone (canvas). The photo comes through shareImage, because Google Drive does not let a page draw its photos.
 * A year is always needed: "1975" alone stays a birth year, a birthday needs the day and month too. */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function P(id) { var S = B().S; return id && S.byId ? S.byId[id] : null; }
  function first(id) { return P(id) ? P(id).name.trim().split(/\s+/)[0] : ''; }
  function av(id) { return '<span class="bd-av">' + B().avatarInner(P(id)) + '</span>'; }
  function loc() { return ({ ml: 'ml-IN', hi: 'hi-IN', kn: 'kn-IN' })[B().lang()] || 'en-IN'; }
  function months() { var l = []; for (var i = 0; i < 12; i++) l.push(new Date(2024, i, 15).toLocaleDateString(loc(), { month: 'long' })); return l; }
  function full(p) { return /^\d{4}-\d{2}-\d{2}$/.test(p && p.birth_date || ''); }
  function year(p) { var m = String(p && p.birth_date || '').match(/\d{4}/); return m ? m[0] : ''; }
  var W = { find: '', open: '', more: 25, sent: {}, busy: false };
  /** Sent from this phone and still waiting for the admin: not asked again for 14 days. */
  var KS = 'rm_bday_sent_v1';
  function sent() { try { var o = JSON.parse(localStorage.getItem(KS) || '{}'); Object.keys(o).forEach(function (k) { if (Date.now() - o[k] > 14 * 864e5) delete o[k]; }); return o; } catch (e) { return W.sent; } }
  function noteSent(id) { var o = sent(); o[id] = Date.now(); W.sent = o; try { localStorage.setItem(KS, JSON.stringify(o)); } catch (e) { /* private mode */ } }
  function missing() {
    var me = B().meId(), rank = {}, s = sent(); if (me) { rank[me] = 0.5; B().connectedOf(me).forEach(function (x, i) { rank[x.id] = i + 1; }); }
    return B().S.data.people.filter(function (p) { return !B().isPh(p) && !B().isDeceased(p) && !full(p) && !s[p.id]; })
      .sort(function (a, b) { return (rank[a.id] || 9999) - (rank[b.id] || 9999) || (year(b) ? 1 : 0) - (year(a) ? 1 : 0) || (a.name < b.name ? -1 : 1); });
  }
  /** Birthdays of living relatives in the next n days, the nearest first. Somebody born on 29 February is wished on 1 March in other years. */
  function coming(n) {
    var now = new Date(); now.setHours(0, 0, 0, 0);
    return B().S.data.people.filter(function (p) { return full(p) && !B().isDeceased(p) && !B().isPh(p); }).map(function (p) {
      var m = p.birth_date.split('-'), d = new Date(now.getFullYear(), +m[1] - 1, +m[2]); if (d < now) d = new Date(now.getFullYear() + 1, +m[1] - 1, +m[2]);
      return { id: p.id, d: d, n: Math.round((d - now) / 864e5) };
    }).filter(function (x) { return x.n <= n; }).sort(function (a, b) { return a.n - b.n || (P(a.id).name < P(b.id).name ? -1 : 1); });
  }
  function when(x) { return x.n === 0 ? tr('Today') : x.n === 1 ? tr('Tomorrow') : x.d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' }); }

  /* ------------------------------ Home ------------------------------ */
  function homeHtml() {
    if (!B() || !B().ready()) return ''; css();
    var me = B().meId(), l = coming(7), out = '', mine = me && P(me);
    l.filter(function (x) { return x.n === 0; }).slice(0, 3).forEach(function (x) {
      out += '<div class="bd-day no-tr">' + av(x.id) + '<div><b>🎂 ' + esc(x.id === me ? tf('Happy birthday, {n}!', { n: first(x.id) }) : tf("Today is {n}'s birthday", { n: P(x.id).name })) + '</b><div class="bd-b"><button type="button" class="btn ok" data-bd-card="' + esc(x.id) + '">🎨 ' + esc(tr('Make a birthday card')) + '</button>' + (x.id === me ? '' : '<button type="button" class="btn light" data-rk-chat="' + esc(x.id) + '" data-rk-say="bday">💬 ' + esc(tr('Send wishes')) + '</button>') + '</div></div></div>';
    });
    var soon = l.filter(function (x) { return x.n > 0; }).slice(0, 4);
    if (soon.length) out += '<div class="bd-soon no-tr">' + soon.map(function (x) { return '<div><button type="button" class="link" data-nav="' + esc(x.id) + '">🎂 ' + esc(P(x.id).name) + '</button><small>' + esc(when(x)) + '</small><button type="button" class="link" data-bd-card="' + esc(x.id) + '">🎨 ' + esc(tr('Card')) + '</button></div>'; }).join('') + '</div>';
    if (mine && !full(mine) && !sent()[me]) out += ask(tr('When is your birthday?'), tr('Tell us, so that the family can wish you.'), tr('Add'));
    else { var n = missing().length; if (n) out += ask(tf('{n} relatives have no birthday here yet', { n: n }), tr('Add the ones you know. It takes 10 seconds each.'), tr('Add')); }
    return out;
  }
  function ask(a, b, c) { return '<button type="button" class="bd-ask no-tr" data-bd="list"><span>🎂</span><span><b>' + esc(a) + '</b><small>' + esc(b) + '</small></span><i>' + esc(c) + '</i></button>'; }

  /* ------------------------------ the list ------------------------------ */
  function openList() {
    B().ensureMember(function () {
      var me = B().meId(); css(); if (B().navAs) B().navAs('bdlist', openList);
      var l0 = missing(); if (!l0.some(function (p) { return p.id === W.open; })) W.open = l0.length ? l0[0].id : ''; // the first one is open already: me, then my close family
      var up = coming(60).slice(0, 5), w = B().sender();
      B().openSheet('<div class="bd no-tr"><h2>🎂 ' + esc(tr('Birthdays')) + '</h2>' +
        (up.length ? '<h3>' + esc(tr('Coming soon')) + '</h3><div class="bd-soon">' + up.map(function (x) { return '<div><b>' + esc(P(x.id).name) + '</b><small>' + esc(when(x)) + '</small><button type="button" class="link" data-bd-card="' + esc(x.id) + '">🎨 ' + esc(tr('Card')) + '</button></div>'; }).join('') + '</div>' : '') +
        '<h3>' + esc(tr('Whose birthday do you know?')) + '</h3>' +
        (B().phoneOk(w.phone) || (B().S.me && B().S.me.isAdmin) ? '' : '<label class="bd-ph">' + esc(tr('Your mobile number, once')) + '<input id="bdPhone" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(w.phone || '') + '"></label>') +
        '<input id="bdFind" type="search" placeholder="' + esc(tr('Find a name')) + '" aria-label="' + esc(tr('Find a name')) + '" value="' + esc(W.find) + '"><div id="bdList">' + listInner() + '</div>' +
        '<button type="button" class="btn light bd-w" data-bd="invite">💬 ' + esc(tr('Ask the family on WhatsApp')) + '</button></div>');
      $('#sheetContent').onclick = null; $('#bdFind').oninput = function (e) { W.find = e.target.value; W.more = 25; paint(); };
    }, 'Log in to add birthdays.');
  }
  function paint() { var h = $('#bdList'); if (h) h.innerHTML = listInner(); }
  function listInner() {
    var q = B().norm(W.find).trim(), l = missing().filter(function (p) { return !q || B().norm(p.name + ' ' + (p.alt_name || '')).indexOf(q) !== -1; }), me = B().meId();
    if (!l.length) return '<div class="okbox">' + esc(tr(q ? 'Nobody without a birthday has this name.' : 'Every birthday is here. Wonderful!')) + '</div>';
    return '<p class="muted">' + esc(tf('{n} left. Your own family comes first.', { n: l.length })) + '</p>' + l.slice(0, W.more).map(function (p) {
      var sub = p.id === me ? tr('This is you') : (P(p.father_id) || P(p.mother_id)) ? tf('child of {n}', { n: (P(p.father_id) || P(p.mother_id)).name }) : p.place || '';
      return '<div class="bd-p"><button type="button" data-bd-open="' + esc(p.id) + '" aria-expanded="' + (W.open === p.id) + '">' + av(p.id) + '<span><b>' + esc(p.name) + '</b><small>' + esc([sub, year(p) ? tf('born {y}', { y: year(p) }) : ''].filter(String).join(' · ')) + '</small></span><u>' + (W.open === p.id ? '▴' : '＋') + '</u></button>' + (W.open === p.id ? form(p) : '') + '</div>';
    }).join('') + (l.length > W.more ? '<button type="button" class="btn light bd-w" data-bd="more">' + esc(tr('Show more')) + '</button>' : '');
  }
  function form(p) {
    var d = '<option value="">' + esc(tr('Day')) + '</option>', m = '<option value="">' + esc(tr('Month')) + '</option>'; for (var i = 1; i < 32; i++) d += '<option>' + i + '</option>';
    months().forEach(function (x, k) { m += '<option value="' + (k + 1) + '">' + esc(x) + '</option>'; });
    return '<form class="bd-f" data-id="' + esc(p.id) + '"><div><select name="d" aria-label="' + esc(tr('Day')) + '">' + d + '</select><select name="m" aria-label="' + esc(tr('Month')) + '">' + m + '</select><input name="y" type="text" inputmode="numeric" maxlength="4" placeholder="' + esc(tr('Year')) + '" aria-label="' + esc(tr('Year')) + '" value="' + esc(year(p)) + '"></div><div class="error small" role="alert"></div><button type="submit" class="btn ok bd-w">✓ ' + esc(tr('Save birthday')) + '</button></form>';
  }
  function check(p, d, m, y) {
    if (!d || !m) return [tr('Choose the day and the month.')];
    if (!/^\d{4}$/.test(y)) return [tr('Type the year too, with 4 numbers, like 1975.')];
    var t = new Date(+y, +m - 1, +d); if (t.getMonth() !== +m - 1 || t.getDate() !== +d) return [tr('This date does not exist.')];
    if (t > new Date() || +y < 1900) return [tr('Please check the year.')];
    var bad = [p.father_id, p.mother_id].map(P).filter(function (q) { return q && year(q) && +y - +year(q) < 12; })[0]; if (bad) return [tf('Please check the year. {n} was born in {y}.', { n: bad.name, y: year(bad) })];
    var kid = B().S.data.people.filter(function (q) { return (q.father_id === p.id || q.mother_id === p.id) && year(q) && +year(q) - +y < 12; })[0]; if (kid) return [tf('Please check the year. {n} was born in {y}.', { n: kid.name, y: year(kid) })];
    return ['', y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2)];
  }
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || !f.classList || !f.classList.contains('bd-f') || !B()) return; e.preventDefault();
    var id = f.getAttribute('data-id'), p = P(id), E = $('.error', f), r = check(p, f.d.value, f.m.value, f.y.value.trim()), w = B().sender(), adm = !!(B().S.me && B().S.me.isAdmin), ph = $('#bdPhone');
    if (r[0]) { E.textContent = r[0]; return; }
    if (!adm && ph) { w.phone = ph.value.trim(); if (!B().phoneOk(w.phone)) { E.textContent = tr('Please type your mobile number above.'); ph.focus(); return; } }
    var me = B().meId(), own = id === me && !adm; if (!w.name && P(me)) w.name = P(me).name;
    var pr = B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: id, person: { birth_date: r[1] }, submitter: { name: w.name, phone: w.phone, relation: own ? 'self' : '' } } }, { label: 'Birthday of ' + p.name, opt: { t: 'edit', admin: adm, id: id, person: { birth_date: r[1] } } });
    if (!adm) noteSent(id);
    B().toast(own ? tr('Saved. The family can wish you now!') : adm ? tr('Saved ✓') : tr('Thank you! The admin checks it.'));
    if (own) pr.then(function (x) { return B().socialApiSoft('spinBdayOwn', { id: x.id }); }).then(function (x) { if (x && x.live && P(id)) { P(id).birth_date = r[1]; B().rerenderHome(); } }).catch(function () { /* stays with the admin */ });
    var next = missing().filter(function (x) { return x.id !== id; })[0]; W.open = W.find ? '' : next ? next.id : ''; W.find = ''; var q = $('#bdFind'); if (q) q.value = ''; paint();
    B().rerenderHome();
  }, true);

  /* ------------------------------ the birthday card ------------------------------ */
  var TH = [['#7b2cbf', '#e0479e', '#ffd166'], ['#0b5d3b', '#1fa67a', '#ffe08a'], ['#12305c', '#2f7fd1', '#ffc857'], ['#a63a00', '#f59f00', '#fff3bf']], C = null;
  var WISH = ['May this year bring you health, joy and peace.', 'The whole family is happy to have you. Have a wonderful day!', 'Thank you for all your love. Many happy returns of the day!', 'Grow, laugh and shine. We love you!'];
  function openCard(id) {
    var p = P(id); if (!p) return; css(); if (B().navAs) B().navAs('bdcard', function () { openCard(id); });
    var me = B().meId(); C = { id: id, t: 0, text: tr(WISH[0]), from: P(me) && me !== id ? P(me).name : tf('Your family on {b}', { b: B().brand() }), img: null };
    B().openSheet('<div class="bd no-tr"><h2>🎨 ' + esc(tr('Birthday card')) + '</h2><canvas id="bdCv" width="1080" height="1350" role="img" aria-label="' + esc(tf('Birthday card for {n}', { n: p.name })) + '"></canvas>' +
      '<div class="bd-th" role="group" aria-label="' + esc(tr('Colour')) + '">' + TH.map(function (x, i) { return '<button type="button" data-bd-th="' + i + '" class="' + (i ? '' : 'on') + '" aria-label="' + esc(tr('Colour')) + ' ' + (i + 1) + '" style="background:linear-gradient(135deg,' + x[0] + ',' + x[1] + ')"></button>'; }).join('') +
      '<label class="btn light bd-up">📷 ' + esc(tr('Choose a photo')) + '<input type="file" id="bdPic" accept="image/*"></label></div>' +
      '<label>' + esc(tr('Your wish')) + '<textarea id="bdTx" rows="2" maxlength="140">' + esc(C.text) + '</textarea></label><button type="button" class="link" data-bd="wish">🔄 ' + esc(tr('Another wish')) + '</button>' +
      '<label>' + esc(tr('From')) + '<input id="bdFr" maxlength="40" value="' + esc(C.from) + '"></label>' +
      '<div class="bd-b"><button type="button" class="btn ok" data-bd="send">📤 ' + esc(tr('Share the card')) + '</button><button type="button" class="btn light" data-bd="post">📸 ' + esc(tr('Post to the family')) + '</button></div><button type="button" class="link" data-bd="save">⬇️ ' + esc(tr('Save the picture')) + '</button></div>');
    $('#sheetContent').onclick = null;
    $('#bdTx').oninput = function (e) { C.text = e.target.value; draw(); }; $('#bdFr').oninput = function (e) { C.from = e.target.value; draw(); };
    $('#bdPic').onchange = function (e) { var f = e.target.files[0], c = C; if (f) B().shrinkImage(f, 1000, 0.9).then(function (u) { c.own = 1; load(c, u); }).catch(function () { B().toast(tr('This photo could not be opened.'), true); }); };
    draw(); var c = C;
    if (/^https:\/\//i.test(p.photo_url || '')) B().api('shareImage', { kind: 'p', id: id }).then(function (r) { if (r && r.b64 && !c.own) load(c, 'data:' + (r.mime || 'image/jpeg') + ';base64,' + r.b64); }).catch(function () { /* the letters stay */ });
  }
  function load(c, u) { var i = new Image(); i.onload = function () { if (C === c) { c.img = i; draw(); } }; i.src = u; }
  function fit(g, t, max, size, w) { do { g.font = (w || 700) + ' ' + size + 'px "Noto Sans Malayalam","Noto Sans Devanagari","Noto Sans Kannada",system-ui,sans-serif'; size -= 3; } while (g.measureText(t).width > max && size > 24); }
  function wrap(g, t, max) { var l = [], cur = ''; t.split(/\s+/).forEach(function (w) { var n = cur ? cur + ' ' + w : w; if (cur && g.measureText(n).width > max) { l.push(cur); cur = w; } else cur = n; }); if (cur) l.push(cur); return l; }
  function draw() {
    var cv = $('#bdCv'); if (!cv || !C) return; var g = cv.getContext('2d'), T = TH[C.t], X = 540, i, gr = g.createLinearGradient(0, 0, 1080, 1350); gr.addColorStop(0, T[0]); gr.addColorStop(1, T[1]);
    g.fillStyle = gr; g.fillRect(0, 0, 1080, 1350); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    var s = 7, rnd = function () { s = (s * 16807) % 2147483647; return s / 2147483647; }, COL = [T[2], '#ffffff', '#ff8fab', '#8be9fd'];
    for (i = 0; i < 70; i++) { var y = rnd() * 1350, x = rnd() < 0.5 ? rnd() * 230 : 850 + rnd() * 230; if (y < 160) x = rnd() * 1080; g.save(); g.translate(x, y); g.rotate(rnd() * 6); g.globalAlpha = 0.75; g.fillStyle = COL[i % 4]; if (i % 3) g.fillRect(-9, -5, 18, 10); else { g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); } g.restore(); }
    [[92, 440, '#ff8fab'], [178, 310, T[2]], [988, 440, '#8be9fd'], [902, 310, T[2]]].forEach(function (b) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(b[0], b[1] + 78); g.quadraticCurveTo(b[0] + 26, b[1] + 190, b[0], b[1] + 300); g.stroke(); g.fillStyle = b[2]; g.beginPath(); g.ellipse(b[0], b[1], 60, 76, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(b[0] - 20, b[1] - 28, 12, 20, 0.5, 0, 7); g.fill(); });
    g.fillStyle = '#fff'; var h = tr('Happy birthday!'); fit(g, h, 620, 92, 800); g.fillText(h, X, 180);
    var cy = 490, R = 245; g.fillStyle = T[2]; g.beginPath(); g.arc(X, cy, R + 18, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X, cy, R + 7, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(X, cy, R, 0, 7); g.clip();
    if (C.img) { var iw = C.img.width, ih = C.img.height, k = Math.max(2 * R / iw, 2 * R / ih), w = iw * k, hh = ih * k; g.drawImage(C.img, X - w / 2, cy - R - Math.max(0, hh - 2 * R) * 0.25, w, hh); }
    else { g.fillStyle = '#eef2f7'; g.fillRect(X - R, cy - R, 2 * R, 2 * R); g.fillStyle = T[0]; g.font = '800 200px system-ui,sans-serif'; g.fillText((P(C.id).name.trim()[0] || '🎂').toUpperCase(), X, cy + 70); }
    g.restore(); g.font = '110px sans-serif'; g.fillText('🎂', X, cy + R + 62);
    var n = P(C.id).name; g.fillStyle = '#fff'; fit(g, n, 940, 88, 800); g.fillText(n, X, 920);
    g.fillStyle = 'rgba(255,255,255,.96)'; var z = 50, l; do { g.font = '500 ' + z + 'px "Noto Sans Malayalam","Noto Sans Devanagari","Noto Sans Kannada",system-ui,sans-serif'; l = wrap(g, C.text.trim(), 820); z -= 3; } while (l.length > 4 && z > 30);
    l.slice(0, 5).forEach(function (q, j) { g.fillText(q, X, 1005 + j * (z + 18)); });
    if (C.from.trim()) { g.fillStyle = T[2]; var fr = '♥ ' + C.from.trim(); fit(g, fr, 820, 46, 700); g.fillText(fr, X, 1250); }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '500 28px system-ui,sans-serif'; g.fillText('🌳 ' + B().brand(), X, 1312);
  }
  function file(done) { $('#bdCv').toBlob(function (b) { done(new File([b], 'birthday-card.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', 0.9); }
  function save(f) { var a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 9000); B().toast(tr('Saved ✓')); }
  function caption() { return '🎂 ' + tf('Happy birthday, {n}!', { n: P(C.id).name }) + (C.text.trim() ? '\n' + C.text.trim() : ''); }

  /* ------------------------------ admin: approve many at once ------------------------------ */
  var A = { d: null };
  function adminTools() { css(); var b = $('#bdAdmin'); if (!b) return; b.innerHTML = '<h3>🎂 Birthdays</h3><div id="bdAd" class="muted">Loading…</div>'; b.onclick = adClick; adCall('spinBdayWait'); }
  function adCall(a, o, msg) { return B().api(a, o || {}).then(function (d) { A.d = d; adPaint(); if (msg) B().toast(msg + (d.bad ? '. ' + d.bad + ' could not be saved, look in To do.' : ''), !!d.bad); }).catch(function (e) { var h = $('#bdAd'); if (h) h.innerHTML = '<div class="warnbox">' + esc(/Unknown action/.test(e.message) ? 'Deploy the new Rewards script first.' : e.message) + '</div>'; }); }
  function nice(v) { var m = String(v).split('-'); return m.length === 3 ? new Date(+m[0], +m[1] - 1, +m[2]).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : v; }
  function odd(x) { var p = P(x.p), y = +x.d.slice(0, 4), r = []; if (x.old && String(x.old).indexOf(String(y)) === -1) r.push('the tree says ' + x.old); [p.father_id, p.mother_id].map(P).forEach(function (q) { if (q && year(q) && y - +year(q) < 14) r.push(first(q.id) + ' was born in ' + year(q)); }); if (A.d.l.filter(function (z) { return z.p === x.p; }).length > 1) r.push('sent more than once'); return r; }
  function adPaint() {
    var h = $('#bdAd'), l = A.d.l.filter(function (x) { return P(x.p); }), all = B().S.data.people.filter(function (p) { return !B().isPh(p) && !B().isDeceased(p); }), n = all.filter(full).length; if (!h) return; h.className = '';
    var ok = l.filter(function (x) { return !odd(x).length; });
    h.innerHTML = '<div class="okbox">🎂 ' + n + ' of ' + all.length + ' living relatives have a full birthday.</div>' + (l.length ? (ok.length > 1 ? '<button type="button" class="btn ok bd-w" data-bd-all>✓ Approve ' + Math.min(25, ok.length) + (ok.length < l.length || ok.length > 25 ? ' without a warning' : '') + '</button>' : '') + l.map(function (x) {
      var o = odd(x); return '<div class="bd-ar">' + av(x.p) + '<div><b class="no-tr">' + esc(P(x.p).name) + '</b><small>' + nice(x.d) + ' · from <span class="no-tr">' + esc(x.by) + '</span></small>' + (o.length ? '<small class="bad">⚠️ ' + esc(o.join(', ')) + '</small>' : '') + '</div><button type="button" class="btn ok small" data-bd-ok="' + esc(x.id) + '">✓ Approve</button><button type="button" class="link" data-bd-no="' + esc(x.id) + '">Reject</button></div>'; }).join('') : '<p class="muted">No birthday is waiting.</p>') +
      '<button type="button" class="btn light bd-w" data-bd="list">＋ Add birthdays</button><button type="button" class="btn light bd-w" data-bd="invite">💬 Ask the family on WhatsApp</button>';
  }
  function adClick(e) {
    var t = e.target.closest('[data-bd-all],[data-bd-ok],[data-bd-no]'); if (!t) return; var id = t.getAttribute('data-bd-ok'), no = t.getAttribute('data-bd-no');
    if (no && !t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Sure?'; return; }
    var ids = id ? [id] : no ? [no] : A.d.l.filter(function (x) { return P(x.p) && !odd(x).length; }).slice(0, 25).map(function (x) { return x.id; });
    var was = A.d.l; t.disabled = true; t.textContent = 'Saving…';
    adCall('spinBdayOk', { ids: ids, no: no ? 1 : 0 }, no ? 'Rejected' : 'Approved ✓').then(function () { if (!no) was.forEach(function (x) { if (ids.indexOf(x.id) !== -1 && !A.d.l.some(function (y) { return y.id === x.id; }) && P(x.p)) P(x.p).birth_date = x.d; }); if ($('#bdAd')) adPaint(); });
  }

  /* ------------------------------ taps ------------------------------ */
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-bd],[data-bd-open],[data-bd-card],[data-bd-th]'); if (!t) return; e.preventDefault(); e.stopPropagation();
    var g = function (k) { return t.getAttribute('data-bd' + (k ? '-' + k : '')); }, k = g('');
    if (g('open')) { W.open = W.open === g('open') ? '' : g('open'); paint(); return; }
    if (g('card')) { openCard(g('card')); return; }
    if (g('th')) { C.t = +g('th'); Array.prototype.forEach.call(document.querySelectorAll('[data-bd-th]'), function (x) { x.classList.toggle('on', x === t); }); draw(); return; }
    if (k === 'list') { if (B().S.tab === 'admin') { /* the admin adds them in the same list */ } W.find = ''; W.more = 25; openList(); }
    else if (k === 'more') { W.more += 50; paint(); }
    else if (k === 'invite') B().waShare('🎂 ' + tr('When is your birthday? Tell our family tree, so that nobody forgets to wish you. It takes 10 seconds:') + '\n👉 ' + location.origin + location.pathname + '#bday');
    else if (k === 'wish') { C.w = ((C.w || 0) + 1) % WISH.length; C.text = tr(WISH[C.w]); $('#bdTx').value = C.text; draw(); }
    else if (k === 'save') file(save);
    else if (k === 'send') file(function (f) { if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: caption() }).catch(function (er) { if (er && er.name !== 'AbortError') save(f); }); else save(f); });
    else if (k === 'post') { var u = $('#bdCv').toDataURL('image/jpeg', 0.88), c = caption(), id = C.id; B().openMemory({ photo: u, caption: c, tags: [id] }); }
  }, true);

  /** The link #bday from WhatsApp opens the list, after the language and login screens. */
  function fromHash() {
    if (!/^#bday$/.test(location.hash)) return; history.replaceState(null, '', location.pathname + location.search);
    var go = function (n) { var sh = $('#sheet'); if (!B() || !B().ready() || (sh && !sh.classList.contains('hidden')) || $('.hm-intro')) { if (n) setTimeout(function () { go(n - 1); }, 700); return; } openList(); }; go(80);
  }
  window.addEventListener('hashchange', fromHash); fromHash();

  function css() {
    if ($('#bdCss')) return; if (B() && B().addWords) B().addWords(WORDS);
    var s = document.createElement('style'); s.id = 'bdCss';
    s.textContent = '.bd-day{display:flex;gap:12px;align-items:center;background:linear-gradient(120deg,#fff0f6,#fff9db);border:1px solid #f3b8d2;border-radius:14px;padding:12px;margin:8px 0}.bd-day>div{flex:1;min-width:0}.bd-day b{font-size:16.5px;overflow-wrap:anywhere}.bd-day .bd-av{width:64px;height:64px;box-shadow:0 0 0 3px #f59f00}' +
      '.bd-av{flex:none;width:44px;height:44px;border-radius:50%;background:#dbe4ee;color:var(--brand);font-weight:700;display:flex;align-items:center;justify-content:center;overflow:hidden}.bd-av img{width:100%;height:100%;object-fit:cover}.bd-b{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.bd-b .btn{flex:1 1 130px;min-height:46px;margin:0;line-height:1.25}' +
      '.bd-soon{border:1px solid var(--line);border-radius:12px;padding:2px 12px;margin:8px 0;background:#fff}.bd-soon>div{display:flex;align-items:center;gap:10px;min-height:46px}.bd-soon>div+div{border-top:1px solid var(--line)}.bd-soon>div>:first-child{flex:1;min-width:0;text-align:left;overflow-wrap:anywhere}.bd-soon small{color:#51606f;font-size:13.5px}.bd-soon .link{min-height:44px}' +
      '.bd-ask{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid #f3b8d2;background:#fff5f9;color:var(--text);border-radius:14px;padding:10px 12px;margin:8px 0;font:inherit;cursor:pointer;min-height:56px}.bd-ask>span:first-child{font-size:26px}.bd-ask>span:nth-child(2){flex:1;min-width:0}.bd-ask b{display:block;font-size:15.5px}.bd-ask small{display:block;color:#51606f;font-size:13.5px}.bd-ask i{font-style:normal;font-weight:700;background:#a61e4d;color:#fff;border-radius:99px;padding:8px 14px;font-size:14px}' +
      '.bd h2{margin:0 36px 8px 0}.bd h3{margin:14px 0 6px}.bd-w{width:100%;min-height:46px;margin:8px 0 0}#bdFind{width:100%;min-height:46px;margin:0}.bd-p{border-top:1px solid var(--line)}.bd-p>button{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;font:inherit;color:var(--text);text-align:left;padding:10px 2px;cursor:pointer}.bd-p>button>span:nth-child(2){flex:1;min-width:0}.bd-p b{display:block;overflow-wrap:anywhere}.bd-p small{display:block;color:#51606f;font-size:13.5px}.bd-p u{text-decoration:none;font-size:22px;color:#a61e4d}' +
      '.bd-f{padding:0 0 12px}.bd-f>div:first-child{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) minmax(0,1fr);gap:8px}.bd-f select,.bd-f input{width:100%;min-height:48px;font-size:16px;margin:0;padding:8px}.bd-ph input{min-height:46px}' +
      '#bdCv{display:block;width:100%;max-width:300px;height:auto;margin:0 auto 10px;border-radius:14px;box-shadow:0 4px 16px rgba(0,0,0,.2)}.bd-th{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:center;margin-bottom:8px}.bd-th>button{width:44px;height:44px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px #adb5bd;padding:0;cursor:pointer}.bd-th>button.on{box-shadow:0 0 0 3px #1f3a5f}.bd-up{margin:0;min-height:44px;display:inline-flex;align-items:center;position:relative;overflow:hidden}.bd-up input{position:absolute;inset:0;opacity:0;cursor:pointer}.bd .link{min-height:44px}' +
      '.bd-ar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:10px;margin:8px 0;background:#fff}.bd-ar>div{flex:1 1 150px;min-width:0}.bd-ar b{overflow-wrap:anywhere}.bd-ar small{display:block;color:#51606f;font-size:13.5px}.bd-ar .bad{color:#b42318;font-weight:600}.bd-ar .btn,.bd-ar .link{min-height:44px;margin:0}';
    document.head.appendChild(s);
  }
  window.RMBday = { homeHtml: homeHtml, list: openList, card: openCard, adminTools: adminTools };

  /* Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var WORDS = {
    'Birthdays': ['ജന്മദിനങ്ങൾ', 'जन्मदिन', 'ಹುಟ್ಟುಹಬ್ಬಗಳು'],
    'Happy birthday, {n}!': ['{n}, ജന്മദിനാശംസകൾ!', '{n}, जन्मदिन मुबारक हो!', '{n}, ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು!'],
    'Happy birthday!': ['ജന്മദിനാശംസകൾ!', 'जन्मदिन मुबारक!', 'ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು!'],
    "Today is {n}'s birthday": ['ഇന്ന് {n}-ന്റെ ജന്മദിനം', 'आज {n} का जन्मदिन है', 'ಇಂದು {n} ಅವರ ಹುಟ್ಟುಹಬ್ಬ'],
    'Make a birthday card': ['ജന്മദിന കാർഡ് ഉണ്ടാക്കൂ', 'जन्मदिन कार्ड बनाएँ', 'ಹುಟ್ಟುಹಬ್ಬದ ಕಾರ್ಡ್ ಮಾಡಿ'],
    'Send wishes': ['ആശംസ അയക്കൂ', 'बधाई भेजें', 'ಶುಭಾಶಯ ಕಳುಹಿಸಿ'],
    'Card': ['കാർഡ്', 'कार्ड', 'ಕಾರ್ಡ್'],
    'When is your birthday?': ['നിങ്ങളുടെ ജന്മദിനം എന്നാണ്?', 'आपका जन्मदिन कब है?', 'ನಿಮ್ಮ ಹುಟ್ಟುಹಬ್ಬ ಯಾವಾಗ?'],
    'Tell us, so that the family can wish you.': ['പറയൂ, കുടുംബത്തിന് ആശംസിക്കാം.', 'बताएँ, ताकि परिवार आपको बधाई दे सके।', 'ತಿಳಿಸಿ, ಕುಟುಂಬ ನಿಮಗೆ ಶುಭ ಹಾರೈಸಲಿ.'],
    'Add': ['ചേർക്കൂ', 'जोड़ें', 'ಸೇರಿಸಿ'],
    '{n} relatives have no birthday here yet': ['{n} ബന്ധുക്കളുടെ ജന്മദിനം ഇവിടെ ഇല്ല', '{n} रिश्तेदारों का जन्मदिन यहाँ नहीं है', '{n} ಸಂಬಂಧಿಕರ ಹುಟ್ಟುಹಬ್ಬ ಇಲ್ಲಿಲ್ಲ'],
    'Add the ones you know. It takes 10 seconds each.': ['അറിയാവുന്നവ ചേർക്കൂ. ഒന്നിന് 10 സെക്കൻഡ് മതി.', 'जो पता हों, जोड़ें। हर एक में 10 सेकंड लगते हैं।', 'ಗೊತ್ತಿರುವುದನ್ನು ಸೇರಿಸಿ. ಒಂದಕ್ಕೆ 10 ಸೆಕೆಂಡ್ ಸಾಕು.'],
    'Log in to add birthdays.': ['ജന്മദിനം ചേർക്കാൻ ലോഗിൻ ചെയ്യൂ.', 'जन्मदिन जोड़ने के लिए लॉग इन करें।', 'ಹುಟ್ಟುಹಬ್ಬ ಸೇರಿಸಲು ಲಾಗಿನ್ ಆಗಿ.'],
    'Coming soon': ['ഉടൻ വരുന്നവ', 'जल्द आने वाले', 'ಶೀಘ್ರದಲ್ಲೇ'],
    'Whose birthday do you know?': ['ആരുടെ ജന്മദിനം അറിയാം?', 'आपको किसका जन्मदिन पता है?', 'ಯಾರ ಹುಟ್ಟುಹಬ್ಬ ನಿಮಗೆ ಗೊತ್ತು?'],
    'Your mobile number, once': ['നിങ്ങളുടെ മൊബൈൽ നമ്പർ, ഒരിക്കൽ മാത്രം', 'आपका मोबाइल नंबर, बस एक बार', 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ, ಒಮ್ಮೆ ಮಾತ್ರ'],
    'Find a name': ['പേര് തിരയൂ', 'नाम ढूँढें', 'ಹೆಸರು ಹುಡುಕಿ'],
    'Ask the family on WhatsApp': ['WhatsApp-ൽ കുടുംബത്തോട് ചോദിക്കൂ', 'WhatsApp पर परिवार से पूछें', 'WhatsApp ನಲ್ಲಿ ಕುಟುಂಬವನ್ನು ಕೇಳಿ'],
    'Nobody without a birthday has this name.': ['ഈ പേരിൽ ജന്മദിനം ഇല്ലാത്ത ആരുമില്ല.', 'इस नाम का कोई नहीं जिसका जन्मदिन बाकी हो।', 'ಈ ಹೆಸರಿನಲ್ಲಿ ಹುಟ್ಟುಹಬ್ಬ ಇಲ್ಲದವರು ಯಾರೂ ಇಲ್ಲ.'],
    'Every birthday is here. Wonderful!': ['എല്ലാ ജന്മദിനങ്ങളും ഇവിടെയുണ്ട്. അതിഗംഭീരം!', 'सभी जन्मदिन यहाँ हैं। बहुत बढ़िया!', 'ಎಲ್ಲ ಹುಟ್ಟುಹಬ್ಬಗಳೂ ಇಲ್ಲಿವೆ. ಅದ್ಭುತ!'],
    '{n} left. Your own family comes first.': ['ഇനി {n} പേർ. നിങ്ങളുടെ കുടുംബം ആദ്യം.', '{n} बाकी हैं। आपका परिवार सबसे पहले।', 'ಇನ್ನೂ {n} ಬಾಕಿ. ನಿಮ್ಮ ಕುಟುಂಬ ಮೊದಲು.'],
    'This is you': ['ഇത് നിങ്ങളാണ്', 'यह आप हैं', 'ಇದು ನೀವೇ'],
    'child of {n}': ['{n}-ന്റെ മകൻ / മകൾ', '{n} की संतान', '{n} ಅವರ ಮಗ / ಮಗಳು'],
    'born {y}': ['ജനനം {y}', 'जन्म {y}', 'ಜನನ {y}'],
    'Show more': ['കൂടുതൽ കാണിക്കൂ', 'और दिखाएँ', 'ಇನ್ನಷ್ಟು ತೋರಿಸಿ'],
    'Day': ['ദിവസം', 'दिन', 'ದಿನ'], 'Month': ['മാസം', 'महीना', 'ತಿಂಗಳು'], 'Year': ['വർഷം', 'साल', 'ವರ್ಷ'],
    'Save birthday': ['ജന്മദിനം സേവ് ചെയ്യൂ', 'जन्मदिन सेव करें', 'ಹುಟ್ಟುಹಬ್ಬ ಉಳಿಸಿ'],
    'Choose the day and the month.': ['ദിവസവും മാസവും തിരഞ്ഞെടുക്കൂ.', 'दिन और महीना चुनें।', 'ದಿನ ಮತ್ತು ತಿಂಗಳು ಆರಿಸಿ.'],
    'Type the year too, with 4 numbers, like 1975.': ['വർഷവും എഴുതൂ, 4 അക്കത്തിൽ, ഉദാ. 1975.', 'साल भी लिखें, 4 अंकों में, जैसे 1975।', 'ವರ್ಷವನ್ನೂ ಬರೆಯಿರಿ, 4 ಅಂಕೆಗಳಲ್ಲಿ, ಉದಾ. 1975.'],
    'This date does not exist.': ['ഇങ്ങനെ ഒരു തീയതി ഇല്ല.', 'यह तारीख़ होती ही नहीं।', 'ಈ ದಿನಾಂಕ ಇಲ್ಲ.'],
    'Please check the year.': ['വർഷം ഒന്ന് നോക്കൂ.', 'कृपया साल जाँचें।', 'ದಯವಿಟ್ಟು ವರ್ಷ ಪರಿಶೀಲಿಸಿ.'],
    'Please check the year. {n} was born in {y}.': ['വർഷം ഒന്ന് നോക്കൂ. {n} ജനിച്ചത് {y}-ൽ ആണ്.', 'कृपया साल जाँचें। {n} का जन्म {y} में हुआ था।', 'ದಯವಿಟ್ಟು ವರ್ಷ ಪರಿಶೀಲಿಸಿ. {n} ಹುಟ್ಟಿದ್ದು {y} ರಲ್ಲಿ.'],
    'Please type your mobile number above.': ['മുകളിൽ നിങ്ങളുടെ മൊബൈൽ നമ്പർ എഴുതൂ.', 'कृपया ऊपर अपना मोबाइल नंबर लिखें।', 'ದಯವಿಟ್ಟು ಮೇಲೆ ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಬರೆಯಿರಿ.'],
    'Saved. The family can wish you now!': ['സേവ് ചെയ്തു. ഇനി കുടുംബത്തിന് ആശംസിക്കാം!', 'सेव हो गया। अब परिवार आपको बधाई दे सकता है!', 'ಉಳಿಸಲಾಗಿದೆ. ಈಗ ಕುಟುಂಬ ನಿಮಗೆ ಶುಭ ಹಾರೈಸಬಹುದು!'],
    'Saved ✓': ['സേവ് ചെയ്തു ✓', 'सेव हो गया ✓', 'ಉಳಿಸಲಾಗಿದೆ ✓'],
    'Thank you! The admin checks it.': ['നന്ദി! അഡ്മിൻ പരിശോധിക്കും.', 'धन्यवाद! एडमिन इसे जाँचेंगे।', 'ಧನ್ಯವಾದ! ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸುತ್ತಾರೆ.'],
    'Birthday card': ['ജന്മദിന കാർഡ്', 'जन्मदिन कार्ड', 'ಹುಟ್ಟುಹಬ್ಬದ ಕಾರ್ಡ್'],
    'Birthday card for {n}': ['{n}-നുള്ള ജന്മദിന കാർഡ്', '{n} के लिए जन्मदिन कार्ड', '{n} ಅವರಿಗೆ ಹುಟ್ಟುಹಬ್ಬದ ಕಾರ್ಡ್'],
    'Colour': ['നിറം', 'रंग', 'ಬಣ್ಣ'],
    'Choose a photo': ['ഫോട്ടോ തിരഞ്ഞെടുക്കൂ', 'फ़ोटो चुनें', 'ಫೋಟೋ ಆರಿಸಿ'],
    'Your wish': ['നിങ്ങളുടെ ആശംസ', 'आपकी शुभकामना', 'ನಿಮ್ಮ ಶುಭಾಶಯ'],
    'Another wish': ['മറ്റൊരു ആശംസ', 'दूसरी शुभकामना', 'ಬೇರೆ ಶುಭಾಶಯ'],
    'From': ['അയക്കുന്നത്', 'भेजने वाले', 'ಇಂದ'],
    'Your family on {b}': ['{b}-ലെ നിങ്ങളുടെ കുടുംബം', '{b} पर आपका परिवार', '{b} ನಲ್ಲಿರುವ ನಿಮ್ಮ ಕುಟುಂಬ'],
    'Share the card': ['കാർഡ് പങ്കിടൂ', 'कार्ड शेयर करें', 'ಕಾರ್ಡ್ ಹಂಚಿಕೊಳ್ಳಿ'],
    'Post to the family': ['കുടുംബത്തിന് പോസ്റ്റ് ചെയ്യൂ', 'परिवार में पोस्ट करें', 'ಕುಟುಂಬಕ್ಕೆ ಪೋಸ್ಟ್ ಮಾಡಿ'],
    'Save the picture': ['ചിത്രം സേവ് ചെയ്യൂ', 'तस्वीर सेव करें', 'ಚಿತ್ರ ಉಳಿಸಿ'],
    'This photo could not be opened.': ['ഈ ഫോട്ടോ തുറക്കാനായില്ല.', 'यह फ़ोटो नहीं खुली।', 'ಈ ಫೋಟೋ ತೆರೆಯಲಾಗಲಿಲ್ಲ.'],
    'May this year bring you health, joy and peace.': ['ഈ വർഷം ആരോഗ്യവും സന്തോഷവും സമാധാനവും നൽകട്ടെ.', 'यह साल आपको सेहत, ख़ुशी और सुकून दे।', 'ಈ ವರ್ಷ ನಿಮಗೆ ಆರೋಗ್ಯ, ಸಂತೋಷ ಮತ್ತು ಶಾಂತಿ ತರಲಿ.'],
    'The whole family is happy to have you. Have a wonderful day!': ['നിങ്ങൾ ഞങ്ങളുടെ സന്തോഷമാണ്. മനോഹരമായ ഒരു ദിവസം ആശംസിക്കുന്നു!', 'पूरा परिवार आपको पाकर ख़ुश है। आपका दिन शानदार रहे!', 'ನೀವು ನಮ್ಮ ಕುಟುಂಬದ ಸಂತೋಷ. ಈ ದಿನ ಸುಂದರವಾಗಿರಲಿ!'],
    'Thank you for all your love. Many happy returns of the day!': ['നിങ്ങളുടെ സ്നേഹത്തിന് നന്ദി. ഒരുപാട് ജന്മദിനങ്ങൾ ആഘോഷിക്കാൻ കഴിയട്ടെ!', 'आपके प्यार के लिए धन्यवाद। यह दिन बार-बार आए!', 'ನಿಮ್ಮ ಪ್ರೀತಿಗೆ ಧನ್ಯವಾದ. ಈ ದಿನ ಮತ್ತೆ ಮತ್ತೆ ಬರಲಿ!'],
    'Grow, laugh and shine. We love you!': ['വളരൂ, ചിരിക്കൂ, തിളങ്ങൂ. ഞങ്ങൾ നിന്നെ സ്നേഹിക്കുന്നു!', 'बढ़ो, हँसो और चमको। हम तुमसे प्यार करते हैं!', 'ಬೆಳೆಯಿರಿ, ನಗಿರಿ, ಮಿನುಗಿರಿ. ನಾವು ನಿಮ್ಮನ್ನು ಪ್ರೀತಿಸುತ್ತೇವೆ!'],
    'When is your birthday? Tell our family tree, so that nobody forgets to wish you. It takes 10 seconds:': ['നിങ്ങളുടെ ജന്മദിനം എന്നാണ്? നമ്മുടെ കുടുംബവൃക്ഷത്തിൽ ചേർക്കൂ, ആരും ആശംസിക്കാൻ മറക്കില്ല. 10 സെക്കൻഡ് മതി:', 'आपका जन्मदिन कब है? हमारे परिवार वृक्ष में जोड़ें, ताकि कोई बधाई देना न भूले। बस 10 सेकंड:', 'ನಿಮ್ಮ ಹುಟ್ಟುಹಬ್ಬ ಯಾವಾಗ? ನಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷದಲ್ಲಿ ಸೇರಿಸಿ, ಯಾರೂ ಶುಭ ಹಾರೈಸಲು ಮರೆಯುವುದಿಲ್ಲ. 10 ಸೆಕೆಂಡ್ ಸಾಕು:']
  };
})();
