/* RootMap birthdays (26 Dec, Ansar): add a date of birth in a few taps, wish, and make a birthday card with a photo.
 * Home: who has a birthday today and in the next 7 days, and one line that asks for missing birthdays.
 * List (data-bd="list", link #bday): my own birthday first, then my close family; day, month, year, Save.
 *   My own birthday is live at once (spinBdayOwn in Rewards.gs), all others wait for the admin (Admin > Tools > Birthdays approves many with one tap).
 * Card: drawn on this phone (canvas). The photo comes through shareImage, because Google Drive does not let a page draw its photos.
 * Wishes (RM_WISH): Home shows the profile of the birthday person as a card; a wish becomes a post on that profile, up to 2 weeks after the birthday; link #wish=<id>.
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
  /** RM_NEAR (Ansar, 27 Dec: "the direct connections list first, then next connection like that"). r = order, c = circle: 0 me, 1 parents, husband or wife, children, brothers and sisters,
   *  2 grandparents, grandchildren, in-laws, 3 uncles, aunts, cousins, nieces, 4 the others, by the number of steps through the tree. w = the relation in one word. */
  var RING = ['This is you', 'Direct connections', 'Grandparents, grandchildren and in-laws', 'Uncles, aunts, cousins, nephews and nieces', 'Other relatives, the nearest first'], NR = {};
  function near() {
    var S = B().S, me = B().meId(); if (NR.d === S.data && NR.me === me && NR.r) return NR; NR = { d: S.data, me: me, r: {}, c: {}, w: {} }; if (!me || !P(me)) return NR; NR.r[me] = 0; NR.c[me] = 0;
    B().connectedOf(me).forEach(function (x, i) { NR.r[x.id] = x.tier * 1000 + i; NR.c[x.id] = x.tier; NR.w[x.id] = x.rel; });
    var d = {}, q = [me], n = 0; d[me] = 0; while (n < q.length) { var id = q[n++], p = P(id), l = [p.father_id, p.mother_id].concat(S.childrenOf && S.childrenOf[id] || [], (S.unionsOf[id] || []).map(function (u) { return u.spouseId; })); l.forEach(function (y) { y = y && y.id || y; if (P(y) && d[y] == null) { d[y] = d[id] + 1; q.push(y); } }); }
    q.forEach(function (y) { if (NR.r[y] == null) { NR.r[y] = 4000 + d[y] * 1000; NR.c[y] = 4; } }); return NR;
  }
  function ring(id) { var c = near().c[id]; return c == null ? 4 : c; }
  function missing() {
    var rank = near().r, s = sent();
    return B().S.data.people.filter(function (p) { return !B().isPh(p) && !B().isDeceased(p) && !full(p) && !s[p.id]; })
      .sort(function (a, b) { return (rank[a.id] == null ? 9e6 : rank[a.id]) - (rank[b.id] == null ? 9e6 : rank[b.id]) || (year(b) ? 1 : 0) - (year(a) ? 1 : 0) || (a.name < b.name ? -1 : 1); });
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

  /* ------------------------------ RM_WISH: wishes are posts on the profile ------------------------------
   * A wish is a normal post of the kind "tribute" (kind words) about the person, and its words start with 🎂. So it stands on the profile and in Memories,
   * the person is told about it, and likes and comments work. It can be sent on the birthday and up to LATE days after it. */
  var LATE = 14;
  function isWish(m) { return !!(m && m.kind === 'tribute' && m.about_id && /^🎂/.test(m.caption || '')); }
  /** The birthdays of the last two weeks, the newest first. A child born in these days has no birthday yet. */
  function past() {
    var now = new Date(); now.setHours(0, 0, 0, 0);
    return B().S.data.people.filter(function (p) { return full(p) && !B().isDeceased(p) && !B().isPh(p); }).map(function (p) {
      var m = p.birth_date.split('-'), d = new Date(now.getFullYear(), +m[1] - 1, +m[2]); if (d > now) d = new Date(now.getFullYear() - 1, +m[1] - 1, +m[2]);
      return { id: p.id, d: d, n: Math.round((now - d) / 864e5), y: d.getFullYear() - +m[0] };
    }).filter(function (x) { return x.n > 0 && x.n <= LATE && x.y > 0; }).sort(function (a, b) { return a.n - b.n || (P(a.id).name < P(b.id).name ? -1 : 1); });
  }
  /** { n: days ago, 0 = today }, or null when this is not the time for a wish. */
  function at(id) { return coming(0).concat(past()).filter(function (x) { return x.id === id; })[0] || null; }
  function wishes(id) { var S = B().S; return (S.memOf && S.memOf[id] || []).map(function (k) { return S.memById[k]; }).filter(function (m) { return isWish(m) && m.about_id === id; }); }
  function now2(id) { var x = at(id); return x ? wishes(id).filter(function (m) { return new Date(m.created_at) >= x.d; }) : []; }
  function wished(id) { var me = B().meId(); return !!me && now2(id).some(function (m) { return m.uploader_id === me; }); }
  function ago(x) { return x.n === 0 ? tr('Today') : x.n === 1 ? tr('Yesterday') : x.d.toLocaleDateString(loc(), { day: 'numeric', month: 'long' }); }
  function head(id) { var x = at(id); return tf(x && x.n ? 'Belated happy birthday, {n}!' : 'Happy birthday, {n}!', { n: P(id).name }); }
  function lateRows(l) { return l.map(function (x) { return '<div><button type="button" class="link" data-nav="' + esc(x.id) + '">🎂 ' + esc(P(x.id).name) + '</button><small>' + esc(ago(x)) + '</small><button type="button" class="link" data-bd-wish="' + esc(x.id) + '">🎉 ' + esc(tr('Wish')) + '</button></div>'; }).join(''); }
  function count(id) { var n = now2(id).length; return n ? '<button type="button" class="link bd-n" data-bd-see="' + esc(id) + '">💐 ' + esc(tf(n === 1 ? '1 wish. See it' : '{n} wishes. See them', { n: n })) + ' ›</button>' : ''; }
  /** The profile of the birthday person as a card on Home: photo, who it is, the newest memories, wish, chat, picture card. */
  function dayCard(id) {
    var x = at(id), p = P(id), me = B().meId(), S = B().S, r = me && me !== id && B().relTo ? B().relTo(id) : null, sub = [r && r.rel ? tr(r.rel) : '', p.place || ''].filter(String).join(' · ');
    var mem = (S.memOf && S.memOf[id] || []).map(function (k) { return S.memById[k]; }).filter(function (m) { return m && !isWish(m); }).sort(function (a, b) { return (b.thumb_url || b.photo_url ? 1 : 0) - (a.thumb_url || a.photo_url ? 1 : 0); }).slice(0, 3);
    var b = function (c, a, t) { return '<button type="button" class="btn ' + c + '" ' + a + '>' + esc(t) + '</button>'; };
    return '<section class="bd-day no-tr"><div class="bd-top"><button type="button" class="bd-pic" data-bd-see="' + esc(id) + '" aria-label="' + esc(tr('See the profile')) + '">' + av(id) + '</button><div><small>🎂 ' + esc(id === me ? tr('Happy birthday!') : x.n === 0 ? tr('Birthday today') : tf('Birthday: {d}', { d: ago(x) })) + '</small><b>' + esc(p.name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div></div>' +
      (mem.length ? '<div class="bd-mem">' + mem.map(function (m) { return '<button type="button" data-bd-mem="' + esc(m.id) + '" aria-label="' + esc(tr('Open the memory')) + '">' + B().memTileInner(m) + '</button>'; }).join('') + '</div>' : '') +
      (id === me ? '<p>' + esc(tr('The whole family is happy to have you. Have a wonderful day!')) + '</p>' : wished(id) ? '<p>✓ ' + esc(tr('You have sent your wish.')) + '</p>' : '<p>' + esc(tr(x.n ? 'It is not too late. Your wish is posted on the profile.' : 'Send a wish. It is posted on the profile.')) + '</p>') + count(id) +
      '<div class="bd-b">' + (id === me ? '' : (wished(id) ? '' : b('ok', 'data-bd-wish="' + esc(id) + '"', '🎉 ' + tr(x.n ? 'Send a belated wish' : 'Send a wish'))) + b('light', 'data-bd-chat="' + esc(id) + '"', '💬 ' + tr('Chat'))) + b('light', 'data-bd-card="' + esc(id) + '"', '🎨 ' + tr('Make a birthday card')) + b('light', 'data-bd-see="' + esc(id) + '"', '👤 ' + tr('See the profile')) + '</div>' +
      (id === me ? '' : '<button type="button" class="link" data-bd-ask="' + esc(id) + '">📣 ' + esc(tr('Ask the family to wish')) + '</button>') + '</section>';
  }
  /** On the profile (index.html, openPerson): the invitation, and all wishes. */
  function profileHtml(id) {
    if (!B() || !P(id)) return ''; css(); var x = B().isDeceased(P(id)) ? null : at(id), l = wishes(id), me = B().meId(); if (!x && !l.length) return '';
    var row = function (m) { var pic = m.thumb_url || m.photo_url, w = String(m.caption || '').replace(/\s+/g, ' '), who = P(m.uploader_id) ? P(m.uploader_id).name : m.uploader_name; return '<button type="button" class="bd-wr" data-bd-mem="' + esc(m.id) + '">' + (pic ? '<span class="bd-wp">' + B().memTileInner(m) + '</span>' : P(m.uploader_id) ? av(m.uploader_id) : '') + '<span>' + esc(w.length > 200 ? w.slice(0, 198) + '…' : w) + '<small>♥ ' + esc(who) + ' · ' + esc(new Date(m.created_at).toLocaleDateString(loc(), { day: 'numeric', month: 'short', year: 'numeric' })) + '</small></span></button>'; };
    return '<section class="bd-pro no-tr" id="bdPro"><h4>🎂 ' + esc(tr('Birthday wishes')) + (l.length ? ' (' + l.length + ')' : '') + '</h4>' +
      (x && id !== me ? (wished(id) ? '<p>✓ ' + esc(tr('You have sent your wish.')) + '</p>' : '<p>' + esc(x.n ? tf('Birthday: {d}', { d: ago(x) }) + '. ' + tr('It is not too late to wish') + '.' : tr('Birthday today')) + '</p><button type="button" class="btn ok bd-w" data-bd-wish="' + esc(id) + '">🎉 ' + esc(tr(x.n ? 'Send a belated wish' : 'Send a wish')) + '</button>') + '<button type="button" class="link" data-bd-ask="' + esc(id) + '">📣 ' + esc(tr('Ask the family to wish')) + '</button>' : '') +
      l.slice(0, 5).map(row).join('') + (l.length > 5 ? '<details><summary>' + esc(tf('{n} more wishes', { n: l.length - 5 })) + '</summary>' + l.slice(5).map(row).join('') + '</details>' : '') + '</section>';
  }
  function see(id) { B().openPerson(id); setTimeout(function () { var x = $('#bdPro'); if (x && now2(id).length) x.scrollIntoView({ block: 'center' }); }, 350); }
  function openWish(id) {
    css(); if (!P(id)) { B().toast(tr('This person was not found.'), true); return; }
    if (!at(id) || B().isDeceased(P(id)) || id === B().meId()) { see(id); return; }
    B().ensureMember(function () {
      var me = B().meId(), k = 0, x = at(id); if (id === me || wished(id)) { see(id); return; } if (B().navAs) B().navAs('bdwish' + id, function () { openWish(id); });
      B().openSheet('<div class="bd no-tr"><h2>🎉 ' + esc(tr(x.n ? 'Send a belated wish' : 'Send a wish')) + '</h2><div class="bd-top">' + av(id) + '<div><b>' + esc(P(id).name) + '</b><small>🎂 ' + esc(tf('Birthday: {d}', { d: ago(x) })) + '</small></div></div>' +
        '<form id="bdWish"><p class="bd-hd">🎂 ' + esc(head(id)) + '</p><label>' + esc(tr('Your wish')) + '<textarea name="t" rows="3" maxlength="600">' + esc(tr(WISH[0])) + '</textarea></label><button type="button" class="link" id="bdOther">🔄 ' + esc(tr('Another wish')) + '</button>' +
        '<p class="muted">' + esc(tf('It is posted on the profile of {n}. Everybody can see it.', { n: first(id) })) + '</p><button type="submit" class="btn ok bd-w">🎉 ' + esc(tr('Post my wish')) + '</button></form>' +
        '<div class="bd-b"><button type="button" class="btn light" data-bd-card="' + esc(id) + '">🎨 ' + esc(tr('Make a birthday card')) + '</button><button type="button" class="btn light" data-bd-chat="' + esc(id) + '">💬 ' + esc(tr('Chat')) + '</button></div></div>');
      $('#sheetContent').onclick = null; var f = $('#bdWish');
      $('#bdOther').onclick = function () { k = (k + 1) % WISH.length; f.t.value = tr(WISH[k]); };
      f.onsubmit = function (e) {
        e.preventDefault(); if (f.done) return; f.done = 1; var S = B().S, op = B().newId(), live = (S.me && S.me.isAdmin) || !S.data.memoriesNeedApproval, words = f.t.value.trim();
        var m = { uploader_id: me, uploader_name: P(me).name, caption: '🎂 ' + head(id) + (words ? '\n' + words : ''), tagged_ids: [id], memory_date: '', place: '', kind: 'tribute', about_id: id, link_url: '' };
        B().queueSave('submitMemory', { memory: m, photo_data: '', video_data: '' }, { op: op, label: 'Birthday wish', opt: live ? { t: 'mem', memory: Object.assign({}, m, { id: 'T~' + op, created_at: new Date().toISOString(), thumb_url: '', photo_url: '', likes: 0, comment_count: 0, _local: 1, audience: '' }) } : null });
        B().toast(live ? tf('Your wish is on the profile of {n} now! 🎉', { n: first(id) }) : tr('Thank you! The admin checks it.')); B().rerenderHome(); see(id);
      };
    }, 'Log in to send your wish.');
  }

  /* ------------------------------ Home ------------------------------ */
  function homeHtml() { return wishHtml() + askHtml(); }
  /** RM_BDNEXT (Ansar, 31 Dec: "I can't see the bday wish card"): never empty. Today and the last two weeks have the big card; the next birthday is always there. */
  function nextCard(x) {
    var p = P(x.id), me = B().meId(), r = me && me !== x.id && B().relTo ? B().relTo(x.id) : null, d = x.d.toLocaleDateString(loc(), { day: 'numeric', month: 'long' });
    return '<section class="bd-day bd-nx no-tr"><div class="bd-top"><button type="button" class="bd-pic" data-bd-see="' + esc(x.id) + '" aria-label="' + esc(tr('See the profile')) + '">' + av(x.id) + '</button><div><small>🎂 ' + esc(tr('Next birthday')) + '</small><b>' + esc(x.id === me ? tr('This is you') : p.name) + '</b><small>' + esc([r && r.rel ? tr(r.rel) : '', d].filter(String).join(' · ')) + '</small></div><span class="bd-in"><b>' + x.n + '</b>' + esc(tr(x.n === 1 ? 'day' : 'days')) + '</span></div>' +
      '<div class="bd-b">' + (x.id === me ? '' : '<button type="button" class="btn ok" data-bd-card="' + esc(x.id) + '">🎨 ' + esc(tr('Make the birthday card')) + '</button>') + '<button type="button" class="btn light" data-bd="list">📅 ' + esc(tr('All birthdays')) + '</button></div></section>';
  }
  function wishHtml() {
    if (!B() || !B().ready()) return ''; css();
    var me = B().meId(), l = coming(366), out = '';
    var td = l.filter(function (x) { return x.n === 0; }), late = past().filter(function (x) { return x.id !== me && !wished(x.id); }); // RM_WISH
    td.slice(0, 3).forEach(function (x) { out += dayCard(x.id); });
    if (!td.length && late.length) out += dayCard(late.shift().id); // nobody today: the last one gets the big card
    if (late.length) out += '<div class="bd-soon no-tr"><p>💝 <b>' + esc(tr('It is not too late to wish')) + '</b></p>' + lateRows(late.slice(0, 4)) + '</div>';
    var nx = l.filter(function (x) { return x.n > 0; }), soon = nx.slice(1, 5).filter(function (x) { return x.n <= 7; }); if (nx.length) out += nextCard(nx[0]);
    if (soon.length) out += '<div class="bd-soon no-tr">' + soon.map(function (x) { return '<div><button type="button" class="link" data-nav="' + esc(x.id) + '">🎂 ' + esc(P(x.id).name) + '</button><small>' + esc(when(x)) + '</small><button type="button" class="link" data-bd-card="' + esc(x.id) + '">🎨 ' + esc(tr('Card')) + '</button></div>'; }).join('') + '</div>';
    return out;
  }
  function askHtml() {
    if (!B() || !B().ready()) return ''; css(); var me = B().meId(), out = '', mine = me && P(me);
    var fam = window.RMTasks && window.RMTasks.kidsLine ? window.RMTasks.kidsLine() : ''; // RM_GAP: a parent fills in all children on one screen
    if (fam) out += fam; else if (mine && !full(mine) && !sent()[me]) out += ask(tr('When is your birthday?'), tr('Tell us, so that the family can wish you.'), tr('Add'));
    else { var n = missing().length; if (n && me && B().phoneOk(B().sender().phone)) out += quick(n); else if (n) out += ask(tf('{n} relatives have no birthday here yet', { n: n }), tr('Add the ones you know. It takes 10 seconds each.'), tr('Add')); }
    return out;
  }
  /** One question on Home, answered in the card: the nearest relative without a birthday. "Not sure" goes on to the next one. */
  function quick(n) {
    var l = missing().filter(function (p) { return !(W.skip || {})[p.id]; }), p = l[0]; if (!p) return ask(tf('{n} relatives have no birthday here yet', { n: n }), tr('Add the ones you know. It takes 10 seconds each.'), tr('Add')); var rel = near().w[p.id], c = l.filter(function (x) { return ring(x.id) === 1; }).length;
    return '<section class="bd-qk no-tr"><div class="bd-top">' + av(p.id) + '<div><b>🎂 ' + esc(tf('When is the birthday of {n}?', { n: p.name })) + '</b><small>' + esc([rel ? tr(rel) : '', c ? tf(c === 1 ? '1 direct connection left' : '{n} direct connections left', { n: c }) : tf('{n} left', { n: n })].filter(String).join(' · ')) + '</small></div></div>' + (window.RMConnect ? window.RMConnect.html(p.id) : '') /* RM_CONNECT */ + form(p) + '<div class="bd-lk"><button type="button" class="link" data-bd-skip="' + esc(p.id) + '">' + esc(tr('Not sure')) + ' ›</button><button type="button" class="link" data-bd="list">' + esc(tr('See all')) + '</button></div></section>';
  }
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-bd-skip]'); if (!t || !B()) return; e.preventDefault(); e.stopPropagation(); W.skip = W.skip || {}; W.skip[t.getAttribute('data-bd-skip')] = 1; W.dr = null; var s = t.closest('.bd-qk'); s.outerHTML = quick(missing().length); }, true);
  function ask(a, b, c) { return '<button type="button" class="bd-ask no-tr" data-bd="list"><span>🎂</span><span><b>' + esc(a) + '</b><small>' + esc(b) + '</small></span><i>' + esc(c) + '</i></button>'; }

  /* ------------------------------ the list ------------------------------ */
  function openList() {
    B().ensureMember(function () {
      var me = B().meId(); css(); if (B().navAs) B().navAs('bdlist', openList);
      var l0 = missing(); if (!l0.some(function (p) { return p.id === W.open; })) W.open = l0.length ? l0[0].id : ''; // the first one is open already: me, then my close family
      var up = coming(366).slice(0, 13), w = B().sender();
      B().openSheet('<div class="bd no-tr"><h2>🎂 ' + esc(tr('Birthdays')) + '</h2>' +
        (up.length ? '<details class="bd-cs" open><summary>📅 ' + esc(tr('Coming soon')) + ' · ' + esc(P(up[0].id).name) + ', ' + esc(when(up[0])) + '</summary><div class="bd-soon">' + up.map(function (x) { return '<div><b>' + esc(P(x.id).name) + '</b><small>' + esc(when(x)) + '</small><button type="button" class="link" data-bd-card="' + esc(x.id) + '">🎨 ' + esc(tr('Card')) + '</button></div>'; }).join('') + '</div></details>' : '') +
        (function (l) { return l.length ? '<h3>💝 ' + esc(tr('It is not too late to wish')) + '</h3><div class="bd-soon">' + lateRows(l) + '</div>' : ''; })(past().filter(function (x) { return x.id !== me && !wished(x.id); })) +
        (window.RMTasks && window.RMTasks.kidsLine ? window.RMTasks.kidsLine(1) : '') + '<h3>' + esc(tr('Whose birthday do you know?')) + '</h3>' +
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
    var last = -1, cnt = {}; l.forEach(function (p) { var c = ring(p.id); cnt[c] = (cnt[c] || 0) + 1; });
    return (me && !q && !cnt[1] ? '<p class="okbox">✓ ' + esc(tr('Every birthday of your direct connections is here or waits for the admin.')) + '</p>' : '') + l.slice(0, W.more).map(function (p) {
      var c = ring(p.id), hd = me && c !== last && c ? '<h4 class="bd-rg">' + esc(tr(RING[c])) + ' <i>' + cnt[c] + '</i></h4>' : '', rel = near().w[p.id]; last = c;
      var sub = p.id === me ? tr('This is you') : rel ? tr(rel) : (P(p.father_id) || P(p.mother_id)) ? tf('child of {n}', { n: (P(p.father_id) || P(p.mother_id)).name }) : p.place || '';
      return hd + '<div class="bd-p"><button type="button" data-bd-open="' + esc(p.id) + '" aria-expanded="' + (W.open === p.id) + '">' + av(p.id) + '<span><b>' + esc(p.name) + '</b><small>' + esc([sub, year(p) ? tf('born {y}', { y: year(p) }) : ''].filter(String).join(' · ')) + '</small></span><u>' + (W.open === p.id ? '▴' : '＋') + '</u></button>' + (W.open === p.id ? form(p) : '') + '</div>';
    }).join('') + (l.length > W.more ? '<button type="button" class="btn light bd-w" data-bd="more">' + esc(tr('Show more')) + '</button>' : '');
  }
  function form(p) {
    var d = '<option value="">' + esc(tr('Day')) + '</option>', m = '<option value="">' + esc(tr('Month')) + '</option>'; var D = W.dr && W.dr.id === p.id ? W.dr : {}; for (var i = 1; i < 32; i++) d += '<option' + (+D.d === i ? ' selected' : '') + '>' + i + '</option>';
    months().forEach(function (x, k) { m += '<option value="' + (k + 1) + '"' + (+D.m === k + 1 ? ' selected' : '') + '>' + esc(x) + '</option>'; });
    return '<form class="bd-f" data-id="' + esc(p.id) + '"><div><select name="d" aria-label="' + esc(tr('Day')) + '">' + d + '</select><select name="m" aria-label="' + esc(tr('Month')) + '">' + m + '</select><input name="y" type="text" inputmode="numeric" maxlength="4" placeholder="' + esc(tr('Year')) + '" aria-label="' + esc(tr('Year')) + '" value="' + esc(D.y != null ? D.y : year(p)) + '"></div><div class="error small" role="alert"></div><button type="submit" class="btn ok bd-w">✓ ' + esc(tr('Save birthday')) + '</button></form>';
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
    store(p, r[1], w); W.dr = null;
    if ($('#bdMe')) { B().closeSheet(); B().rerenderHome(); return; }
    var next = missing().filter(function (x) { return x.id !== id; })[0]; W.open = W.find ? '' : next ? next.id : ''; W.find = ''; var q = $('#bdFind'); if (q) q.value = ''; paint();
    B().rerenderHome();
  }, true);
  /** What is typed stays when the page is drawn again. */
  document.addEventListener('input', function (e) { var f = e.target && e.target.closest && e.target.closest('.bd-f'); if (f) W.dr = { id: f.getAttribute('data-id'), d: f.d.value, m: f.m.value, y: f.y.value }; }, true);
  /** Send one full birthday; also used by the film (rootplay.js). */
  function store(p, date, w) {
    var id = p.id, r = ['', date], adm = !!(B().S.me && B().S.me.isAdmin); w = w || B().sender();
    var me = B().meId(), own = id === me && !adm; if (!w.name && P(me)) w.name = P(me).name;
    var pr = B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: id, person: { birth_date: r[1] }, submitter: { name: w.name, phone: w.phone, relation: own ? 'self' : '' } } }, { label: 'Birthday of ' + p.name, opt: { t: 'edit', admin: adm, id: id, person: { birth_date: r[1] } } });
    if (!adm) noteSent(id);
    B().toast(own ? tr('Saved. The family can wish you now!') : adm ? tr('Saved ✓') : tr('Thank you! The admin checks it.'));
    if (own) pr.then(function (x) { return B().socialApiSoft('spinBdayOwn', { id: x.id }); }).then(function (x) { if (x && x.live && P(id)) { P(id).birth_date = r[1]; B().rerenderHome(); } }).catch(function () { /* stays with the admin */ });
  }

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
      '<div class="bd-b"><button type="button" class="btn ok" data-bd="send">📤 ' + esc(tr('Share the card')) + '</button><button type="button" class="btn light" data-bd="post">📸 ' + esc(tr('Post to the family')) + '</button></div>' + (window.RMInsta ? '<button type="button" class="btn light bd-w ig-btn" data-bd="insta">' + window.RMInsta.logo() + esc(tr('Post on Instagram')) + '</button>' : '') + '<button type="button" class="link" data-bd="save">⬇️ ' + esc(tr('Save the picture')) + '</button></div>');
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
    g.fillStyle = '#fff'; var z0 = at(C.id), h = tr(z0 && z0.n ? 'Belated happy birthday!' : 'Happy birthday!'); fit(g, h, 620, 92, 800); g.fillText(h, X, 180);
    var cy = 490, R = 245; g.fillStyle = T[2]; g.beginPath(); g.arc(X, cy, R + 18, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X, cy, R + 7, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(X, cy, R, 0, 7); g.clip();
    if (C.img) { var iw = C.img.width, ih = C.img.height, k = Math.max(2 * R / iw, 2 * R / ih), w = iw * k, hh = ih * k; g.drawImage(C.img, X - w / 2, cy - R - Math.max(0, hh - 2 * R) * 0.25, w, hh); }
    else { g.fillStyle = '#eef2f7'; g.fillRect(X - R, cy - R, 2 * R, 2 * R); g.fillStyle = T[0]; g.font = '800 200px system-ui,sans-serif'; g.fillText((P(C.id).name.trim()[0] || '🎂').toUpperCase(), X, cy + 70); }
    g.restore(); g.font = '110px sans-serif'; g.fillText('🎂', X, cy + R + 62);
    var n = P(C.id).name; g.fillStyle = '#fff'; fit(g, n, 940, 88, 800); g.fillText(n, X, 920);
    g.fillStyle = 'rgba(255,255,255,.96)'; var z = 50, l; do { g.font = '500 ' + z + 'px "Noto Sans Malayalam","Noto Sans Devanagari","Noto Sans Kannada",system-ui,sans-serif'; l = wrap(g, C.text.trim(), 820); z -= 3; } while (l.length > 4 && z > 30);
    l.slice(0, 5).forEach(function (q, j) { g.fillText(q, X, 1005 + j * (z + 18)); });
    if (C.from.trim()) { g.fillStyle = T[2]; var fr = '♥ ' + C.from.trim(); fit(g, fr, 820, 46, 700); g.fillText(fr, X, 1250); }
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 34px system-ui,sans-serif'; g.fillText('🌳 ' + B().brand() + (window.RMInsta ? '  ·  @rootm_ap' : ''), X, 1312);
  }
  function file(done) { $('#bdCv').toBlob(function (b) { done(new File([b], 'birthday-card.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', 0.9); }
  function save(f) { var a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 9000); B().toast(tr('Saved ✓')); }
  function caption() { return '🎂 ' + head(C.id) + (C.text.trim() ? '\n' + C.text.trim() : ''); }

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
    var t = B() && e.target.closest && e.target.closest('[data-bd],[data-bd-open],[data-bd-card],[data-bd-th],[data-bd-wish],[data-bd-see],[data-bd-mem],[data-bd-ask],[data-bd-chat]'); if (!t) return; e.preventDefault(); e.stopPropagation();
    var g = function (k) { return t.getAttribute('data-bd' + (k ? '-' + k : '')); }, k = g('');
    if (g('open')) { W.open = W.open === g('open') ? '' : g('open'); paint(); return; }
    if (g('card')) { openCard(g('card')); return; }
    if (g('wish')) { openWish(g('wish')); return; }
    if (g('chat')) { var ch = g('chat'), cx = at(ch); B().openChatWith(ch); setTimeout(function () { var i = $('#chatIn'); if (i && !i.value) { i.value = tr(cx && cx.n ? 'Belated happy birthday!' : 'Happy birthday!') + ' 🎂🎉'; i.dispatchEvent(new Event('input', { bubbles: true })); } }, 150); return; } // ready to send, the person decides
    if (g('see')) { see(g('see')); return; }
    if (g('mem')) { B().showMemory(g('mem')); return; }
    if (g('ask')) { var ai = g('ask'), ax = at(ai); B().waShare('🎂 ' + (ax && ax.n ? tf('{n} had a birthday. It is not too late to send a wish!', { n: P(ai).name }) : tf("Today is {n}'s birthday", { n: P(ai).name }) + '! ' + tr('Let us all send a wish.')) + '\n👉 ' + location.origin + location.pathname + '#wish=' + encodeURIComponent(ai)); return; }
    if (g('th')) { C.t = +g('th'); Array.prototype.forEach.call(document.querySelectorAll('[data-bd-th]'), function (x) { x.classList.toggle('on', x === t); }); draw(); return; }
    if (k === 'list') { if (B().S.tab === 'admin') { /* the admin adds them in the same list */ } W.find = ''; W.more = 25; openList(); }
    else if (k === 'more') { W.more += 50; paint(); }
    else if (k === 'invite') B().waShare('🎂 ' + tr('When is your birthday? Tell our family tree, so that nobody forgets to wish you. It takes 10 seconds:') + '\n👉 ' + location.origin + location.pathname + '#bday');
    else if (k === 'wish') { C.w = ((C.w || 0) + 1) % WISH.length; C.text = tr(WISH[C.w]); $('#bdTx').value = C.text; draw(); }
    else if (k === 'save') file(save);
    else if (k === 'insta') window.RMInsta.open({ canvas: $('#bdCv'), name: 'birthday-card.jpg', text: caption() });
    else if (k === 'send') file(function (f) { if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: caption() }).catch(function (er) { if (er && er.name !== 'AbortError') save(f); }); else save(f); });
    else if (k === 'post') { var u = $('#bdCv').toDataURL('image/jpeg', 0.88), c = caption(), id = C.id; B().openMemory(id === B().meId() ? { photo: u, caption: c, tags: [id] } : { photo: u, caption: c, about: id, kind: 'tribute' }); }
  }, true);

  /** The link #bday from WhatsApp opens the list, after the language and login screens. */
  function fromHash() {
    var wm = location.hash.match(/^#wish=(.+)$/), w = wm && decodeURIComponent(wm[1]); if (!wm && !/^#bday$/.test(location.hash)) return; history.replaceState(null, '', location.pathname + location.search);
    var go = function (n) { var sh = $('#sheet'); if (!B() || !B().ready() || (sh && !sh.classList.contains('hidden')) || $('.hm-intro')) { if (n) setTimeout(function () { go(n - 1); }, 700); return; } if (w) openWish(w === 'self' ? B().meId() : w); else openList(); }; go(80);
  }
  window.addEventListener('hashchange', fromHash); fromHash();

  /* ---- RM_WISH_ASK (Ansar, 26 Dec, 13:33): somebody who is logged in and has no full birthday is asked for it, once in 7 days, on a quiet Home screen ---- */
  var KQ = 'rm_bday_ask_v1', quietN = 0;
  function askMe() {
    var me = B().meId(), p = P(me), w = B().sender(); css(); try { localStorage.setItem(KQ, String(Date.now() + 7 * 864e5)); } catch (e) { /* private mode */ }
    B().openSheet('<div class="bd no-tr" id="bdMe"><h2>🎂 ' + esc(tr('When is your birthday?')) + '</h2><div class="bd-top">' + av(me) + '<div><b>' + esc(p.name) + '</b><small>' + esc(tr('Takes 10 seconds')) + '</small></div></div>' +
      '<ul class="bd-why"><li>🔔 ' + esc(tr('Your family members get notified on your birthday.')) + '</li><li>💐 ' + esc(tr('Their wishes come to your profile.')) + '</li><li>🎨 ' + esc(tr('They can make a birthday card with your photo.')) + '</li></ul>' +
      (B().phoneOk(w.phone) || (B().S.me && B().S.me.isAdmin) ? '' : '<label class="bd-ph">' + esc(tr('Your mobile number, once')) + '<input id="bdPhone" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(w.phone || '') + '"></label>') + form(p) +
      '<p class="muted small">' + esc(tr('Everybody on RootMap can see your birthday.')) + '</p><button type="button" class="link" data-close>' + esc(tr('Not now')) + '</button></div>');
    $('#sheetContent').onclick = null;
  }
  setInterval(function () {
    var b = B(), me, sh = $('#sheet'), wait = 0; if (!b || document.hidden || !b.ready() || !(me = b.meId()) || !P(me) || full(P(me)) || b.isDeceased(P(me)) || sent()[me]) { quietN = 0; return; }
    try { wait = +localStorage.getItem(KQ) || 0; } catch (e) { wait = Infinity; } if (wait > Date.now()) return;
    var h = $('.hm-home'); if ((sh && !sh.classList.contains('hidden')) || $('.hm-intro') || $('.sp-ov') || b.playing() || b.popBusy() || !h || !h.getClientRects().length || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) { quietN = 0; return; }
    if (window.RMCalm && !window.RMCalm.ok('bday')) return; // RM_WED
    if (++quietN >= 2) { quietN = 0; if (window.RMCalm) window.RMCalm.take('bday'); askMe(); }
  }, 1500);

  function css() {
    if ($('#bdCss')) return; if (B() && B().addWords) B().addWords(WORDS);
    var s = document.createElement('style'); s.id = 'bdCss';
    s.textContent = '.bd-nx .bd-top{align-items:center}.bd-nx .bd-top>div{flex:1;min-width:0}.bd-in{flex:none;min-width:62px;border-radius:12px;background:#b3266b;color:#fff;text-align:center;padding:6px 8px;font-size:13px}.bd-in b{display:block;font-size:24px;line-height:1.1}' + '.bd-day{background:linear-gradient(120deg,#fff0f6,#fff9db);border:1px solid #f3b8d2;border-radius:14px;padding:12px;margin:8px 0}.bd-top{display:flex;gap:12px;align-items:center}.bd-top>div{flex:1;min-width:0}.bd-top b{display:block;font-size:18px;line-height:1.25;overflow-wrap:anywhere}.bd-top small{display:block;font-size:14px;color:#51606f}.bd-pic{border:0;background:none;padding:3px;cursor:pointer}.bd-day p{margin:8px 0 0;font-size:15px}.bd-day>.link,.bd-pro .link{min-height:44px;text-align:left}.bd-mem{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px}.bd-mem button{position:relative;aspect-ratio:1;min-width:0;border:0;border-radius:10px;padding:0;overflow:hidden;background:#fff;cursor:pointer;font:inherit}.bd-mem img,.bd-wp img{width:100%;height:100%;object-fit:cover}.bd-mem .qt{font-size:12.5px}.bd-soon p{margin:8px 0 2px}.bd-why{list-style:none;margin:12px 0;padding:0;font-size:15.5px;line-height:1.4}.bd-why li{padding:4px 0}.bd-hd{font-size:18px;font-weight:700;margin:12px 0 4px}#bdWish textarea{font-size:16px;width:100%}' +
      '.bd-pro{background:linear-gradient(120deg,#fff0f6,#fff9db);border:1px solid #f3b8d2;border-radius:14px;padding:12px;margin:12px 0}.bd-pro h4{margin:0 0 4px}.bd-pro p{margin:4px 0}.bd-pro summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:600}.bd-wr{display:flex;gap:10px;align-items:flex-start;width:100%;border:0;border-top:1px solid #f3cfe0;background:none;font:inherit;color:var(--text);text-align:left;padding:10px 0;cursor:pointer}.bd-wr>span:last-child{flex:1;min-width:0;overflow-wrap:anywhere}.bd-wr small{display:block;color:#51606f;font-size:13.5px}.bd-wp{flex:none;width:64px;height:80px;border-radius:8px;overflow:hidden;position:relative}.bd-day .bd-av{width:64px;height:64px;box-shadow:0 0 0 3px #f59f00}' +
      '.bd-av{flex:none;width:44px;height:44px;border-radius:50%;background:#dbe4ee;color:var(--brand);font-weight:700;display:flex;align-items:center;justify-content:center;overflow:hidden}.bd-av img{width:100%;height:100%;object-fit:cover}.bd-b{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.bd-b .btn{flex:1 1 130px;min-height:46px;margin:0;line-height:1.25}' +
      '.bd-soon{border:1px solid var(--line);border-radius:12px;padding:2px 12px;margin:8px 0;background:#fff}.bd-soon>div{display:flex;align-items:center;gap:10px;min-height:46px}.bd-soon>div+div{border-top:1px solid var(--line)}.bd-soon>div>:first-child{flex:1;min-width:0;text-align:left;overflow-wrap:anywhere}.bd-soon small{color:#51606f;font-size:13.5px}.bd-soon .link{min-height:44px}' +
      '.bd-qk{border:1px solid #f3b8d2;background:#fff5f9;border-radius:14px;padding:12px 12px 2px;margin:8px 0}.bd-qk .bd-top{margin-bottom:10px}.bd-qk .bd-top b{font-size:16.5px}.bd-qk .bd-f{padding:0}.bd-lk{display:flex;justify-content:space-between}.bd-lk .link{min-height:46px}.bd-rg{margin:14px 0 4px;font-size:15px;color:#a61e4d}.bd-rg i{font-style:normal;background:#fde3ee;border-radius:99px;padding:2px 9px;font-size:13.5px}.bd-cs summary{min-height:46px;display:flex;align-items:center;cursor:pointer;font-weight:600}.bd-ask{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid #f3b8d2;background:#fff5f9;color:var(--text);border-radius:14px;padding:10px 12px;margin:8px 0;font:inherit;cursor:pointer;min-height:56px}.bd-ask>span:first-child{font-size:26px}.bd-ask>span:nth-child(2){flex:1;min-width:0}.bd-ask b{display:block;font-size:15.5px}.bd-ask small{display:block;color:#51606f;font-size:13.5px}.bd-ask i{font-style:normal;font-weight:700;background:#a61e4d;color:#fff;border-radius:99px;padding:8px 14px;font-size:14px}' +
      '.bd h2{margin:0 36px 8px 0}.bd h3{margin:14px 0 6px}.bd-w{width:100%;min-height:46px;margin:8px 0 0}#bdFind{width:100%;min-height:46px;margin:0}.bd-p{border-top:1px solid var(--line)}.bd-p>button{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;font:inherit;color:var(--text);text-align:left;padding:10px 2px;cursor:pointer}.bd-p>button>span:nth-child(2){flex:1;min-width:0}.bd-p b{display:block;overflow-wrap:anywhere}.bd-p small{display:block;color:#51606f;font-size:13.5px}.bd-p u{text-decoration:none;font-size:22px;color:#a61e4d}' +
      '.bd-f{padding:0 0 12px}.bd-f>div:first-child{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) minmax(0,1fr);gap:8px}.bd-f select,.bd-f input{width:100%;min-height:48px;font-size:16px;margin:0;padding:8px}.bd-ph input{min-height:46px}' +
      '#bdCv{display:block;width:100%;max-width:300px;height:auto;margin:0 auto 10px;border-radius:14px;box-shadow:0 4px 16px rgba(0,0,0,.2)}.bd-th{display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:center;margin-bottom:8px}.bd-th>button{width:44px;height:44px;border-radius:50%;border:3px solid #fff;box-shadow:0 0 0 1px #adb5bd;padding:0;cursor:pointer}.bd-th>button.on{box-shadow:0 0 0 3px #1f3a5f}.bd-up{margin:0;min-height:44px;display:inline-flex;align-items:center;position:relative;overflow:hidden}.bd-up input{position:absolute;inset:0;opacity:0;cursor:pointer}.bd .link{min-height:44px}' +
      '.bd-ar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:10px;margin:8px 0;background:#fff}.bd-ar>div{flex:1 1 150px;min-width:0}.bd-ar b{overflow-wrap:anywhere}.bd-ar small{display:block;color:#51606f;font-size:13.5px}.bd-ar .bad{color:#b42318;font-weight:600}.bd-ar .btn,.bd-ar .link{min-height:44px;margin:0}';
    document.head.appendChild(s);
  }
  window.RMBday = { store: store, near: near, wishHtml: wishHtml, askHtml: askHtml, nextOf: function () { return coming(366); }, full: full, months: months, check: check, sent: sent, noteSent: noteSent, css: css, /* RM_GAP */ isWish: isWish, profileHtml: profileHtml, wish: openWish, homeHtml: homeHtml, list: openList, card: openCard, adminTools: adminTools };

  /* Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var WORDS = {
    'Next birthday': ['അടുത്ത ജന്മദിനം', 'अगला जन्मदिन', 'ಮುಂದಿನ ಹುಟ್ಟುಹಬ್ಬ'], 'All birthdays': ['എല്ലാ ജന്മദിനങ്ങളും', 'सभी जन्मदिन', 'ಎಲ್ಲಾ ಹುಟ್ಟುಹಬ್ಬಗಳು'], 'Make the birthday card': ['ജന്മദിന കാർഡ് ഉണ്ടാക്കൂ', 'जन्मदिन कार्ड बनाएँ', 'ಹುಟ್ಟುಹಬ್ಬದ ಕಾರ್ಡ್ ಮಾಡಿ'], 'day': ['ദിവസം', 'दिन', 'ದಿನ'], 'days': ['ദിവസം', 'दिन', 'ದಿನಗಳು'],
    'Direct connections': ['അടുത്ത ബന്ധുക്കൾ', 'सबसे क़रीबी', 'ಹತ್ತಿರದ ಸಂಬಂಧಿಗಳು'], 'Grandparents, grandchildren and in-laws': ['മുത്തച്ഛൻ, മുത്തശ്ശി, പേരക്കുട്ടികൾ, വിവാഹബന്ധുക്കൾ', 'दादा-दादी, नाना-नानी, पोते-पोतियाँ, ससुराल', 'ಅಜ್ಜ-ಅಜ್ಜಿ, ಮೊಮ್ಮಕ್ಕಳು, ಮದುವೆಯ ಸಂಬಂಧಿಗಳು'],
    'Uncles, aunts, cousins, nephews and nieces': ['അമ്മാവന്മാർ, അമ്മായിമാർ, കസിൻസ്, മരുമക്കൾ', 'चाचा, मामा, बुआ, मौसी, कज़िन, भतीजे, भांजे', 'ಚಿಕ್ಕಪ್ಪ, ಮಾವ, ಅತ್ತೆ, ಕಸಿನ್ಸ್, ಸೋದರಳಿಯರು'], 'Other relatives, the nearest first': ['മറ്റു ബന്ധുക്കൾ, അടുത്തവർ ആദ്യം', 'दूसरे रिश्तेदार, क़रीबी पहले', 'ಇತರ ಸಂಬಂಧಿಗಳು, ಹತ್ತಿರದವರು ಮೊದಲು'],
    'Every birthday of your direct connections is here or waits for the admin.': ['അടുത്ത ബന്ധുക്കളുടെ ജന്മദിനങ്ങളെല്ലാം ആയി.', 'आपके सबसे क़रीबी लोगों के सब जन्मदिन हो गए।', 'ಹತ್ತಿರದ ಸಂಬಂಧಿಗಳ ಎಲ್ಲಾ ಜನ್ಮದಿನಗಳು ಆಗಿವೆ.'], 'When is the birthday of {n}?': ['{n}: ജന്മദിനം എന്നാണ്?', '{n} का जन्मदिन कब है?', '{n} ಅವರ ಜನ್ಮದಿನ ಯಾವಾಗ?'],
    '1 direct connection left': ['അടുത്ത ബന്ധു 1 ബാക്കി', '1 क़रीबी बाकी', '1 ಹತ್ತಿರದ ಸಂಬಂಧಿ ಬಾಕಿ'], '{n} direct connections left': ['അടുത്ത ബന്ധുക്കൾ {n} ബാക്കി', '{n} क़रीबी बाकी', '{n} ಹತ್ತಿರದ ಸಂಬಂಧಿಗಳು ಬಾಕಿ'], '{n} left': ['{n} ബാക്കി', '{n} बाकी', '{n} ಬಾಕಿ'], 'Not sure': ['ഉറപ്പില്ല', 'पक्का नहीं', 'ಖಚಿತವಿಲ್ಲ'],
    /* RM_WISH */
    'Takes 10 seconds': ['10 സെക്കൻഡ് മതി', 'बस 10 सेकंड', '10 ಸೆಕೆಂಡ್ ಸಾಕು'],
    'Your family members get notified on your birthday.': ['നിങ്ങളുടെ ജന്മദിനത്തിൽ കുടുംബാംഗങ്ങൾക്ക് അറിയിപ്പ് കിട്ടും.', 'आपके जन्मदिन पर परिवार के सदस्यों को सूचना मिलेगी।', 'ನಿಮ್ಮ ಹುಟ್ಟುಹಬ್ಬದಂದು ಕುಟುಂಬ ಸದಸ್ಯರಿಗೆ ಸೂಚನೆ ಸಿಗುತ್ತದೆ.'],
    'Their wishes come to your profile.': ['അവരുടെ ആശംസകൾ നിങ്ങളുടെ പ്രൊഫൈലിൽ വരും.', 'उनकी बधाइयाँ आपकी प्रोफ़ाइल पर आएँगी।', 'ಅವರ ಶುಭಾಶಯಗಳು ನಿಮ್ಮ ಪ್ರೊಫೈಲ್‌ಗೆ ಬರುತ್ತವೆ.'],
    'They can make a birthday card with your photo.': ['നിങ്ങളുടെ ഫോട്ടോ വെച്ച് ജന്മദിന കാർഡ് ഉണ്ടാക്കാം.', 'वे आपकी फ़ोटो से जन्मदिन कार्ड बना सकते हैं।', 'ಅವರು ನಿಮ್ಮ ಫೋಟೋದಿಂದ ಹುಟ್ಟುಹಬ್ಬದ ಕಾರ್ಡ್ ಮಾಡಬಹುದು.'],
    'Everybody on RootMap can see your birthday.': ['RootMap-ൽ എല്ലാവർക്കും നിങ്ങളുടെ ജന്മദിനം കാണാം.', 'RootMap पर सब आपका जन्मदिन देख सकते हैं।', 'RootMap ನಲ್ಲಿ ಎಲ್ಲರೂ ನಿಮ್ಮ ಹುಟ್ಟುಹಬ್ಬ ನೋಡಬಹುದು.'],
    'Not now': ['ഇപ്പോൾ വേണ്ട', 'अभी नहीं', 'ಈಗ ಬೇಡ'],
    'Yesterday': ['ഇന്നലെ', 'कल', 'ನಿನ್ನೆ'],
    'Belated happy birthday, {n}!': ['{n}, വൈകിയ ജന്മദിനാശംസകൾ!', '{n}, जन्मदिन की देर से ढेरों शुभकामनाएँ!', '{n}, ತಡವಾದ ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು!'],
    'Belated happy birthday!': ['വൈകിയ ജന്മദിനാശംസകൾ!', 'देर से जन्मदिन मुबारक!', 'ತಡವಾದ ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯ!'],
    'It is not too late to wish': ['ആശംസിക്കാൻ ഇനിയും വൈകിയിട്ടില്ല', 'बधाई देने में अभी देर नहीं हुई', 'ಶುಭಾಶಯ ಹೇಳಲು ಇನ್ನೂ ತಡವಾಗಿಲ್ಲ'],
    'It is not too late. Your wish is posted on the profile.': ['ഇനിയും വൈകിയിട്ടില്ല. നിങ്ങളുടെ ആശംസ പ്രൊഫൈലിൽ പോസ്റ്റ് ചെയ്യും.', 'अभी देर नहीं हुई। आपकी बधाई प्रोफ़ाइल पर पोस्ट होगी।', 'ಇನ್ನೂ ತಡವಾಗಿಲ್ಲ. ನಿಮ್ಮ ಶುಭಾಶಯ ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಪೋಸ್ಟ್ ಆಗುತ್ತದೆ.'],
    'Send a wish. It is posted on the profile.': ['ഒരു ആശംസ അയക്കൂ. അത് പ്രൊഫൈലിൽ പോസ്റ്റ് ചെയ്യും.', 'बधाई भेजें। वह प्रोफ़ाइल पर पोस्ट होगी।', 'ಶುಭಾಶಯ ಕಳುಹಿಸಿ. ಅದು ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಪೋಸ್ಟ್ ಆಗುತ್ತದೆ.'],
    'Wish': ['ആശംസിക്കൂ', 'बधाई दें', 'ಶುಭಾಶಯ'],
    '1 wish. See it': ['1 ആശംസ. കാണൂ', '1 बधाई। देखें', '1 ಶುಭಾಶಯ. ನೋಡಿ'],
    '{n} wishes. See them': ['{n} ആശംസകൾ. കാണൂ', '{n} बधाइयाँ। देखें', '{n} ಶುಭಾಶಯಗಳು. ನೋಡಿ'],
    '{n} more wishes': ['{n} ആശംസകൾ കൂടി', '{n} और बधाइयाँ', 'ಇನ್ನೂ {n} ಶುಭಾಶಯಗಳು'],
    'See the profile': ['പ്രൊഫൈൽ കാണൂ', 'प्रोफ़ाइल देखें', 'ಪ್ರೊಫೈಲ್ ನೋಡಿ'],
    'Open the memory': ['ഓർമ്മ തുറക്കൂ', 'याद खोलें', 'ನೆನಪು ತೆರೆಯಿರಿ'],
    'Birthday today': ['ഇന്ന് ജന്മദിനം', 'आज जन्मदिन है', 'ಇಂದು ಹುಟ್ಟುಹಬ್ಬ'],
    'Birthday: {d}': ['ജന്മദിനം: {d}', 'जन्मदिन: {d}', 'ಹುಟ್ಟುಹಬ್ಬ: {d}'],
    'You have sent your wish.': ['നിങ്ങളുടെ ആശംസ അയച്ചു.', 'आपने बधाई भेज दी है।', 'ನಿಮ್ಮ ಶುಭಾಶಯ ಕಳುಹಿಸಲಾಗಿದೆ.'],
    'Send a wish': ['ആശംസ അയക്കൂ', 'बधाई भेजें', 'ಶುಭಾಶಯ ಕಳುಹಿಸಿ'],
    'Send a belated wish': ['വൈകിയ ആശംസ അയക്കൂ', 'देर से बधाई भेजें', 'ತಡವಾದ ಶುಭಾಶಯ ಕಳುಹಿಸಿ'],
    'Chat': ['ചാറ്റ്', 'चैट', 'ಚಾಟ್'],
    'Ask the family to wish': ['ആശംസിക്കാൻ കുടുംബത്തോട് പറയൂ', 'परिवार से बधाई देने को कहें', 'ಶುಭಾಶಯ ಹೇಳಲು ಕುಟುಂಬಕ್ಕೆ ತಿಳಿಸಿ'],
    'Birthday wishes': ['ജന്മദിനാശംസകൾ', 'जन्मदिन की बधाइयाँ', 'ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು'],
    'Birthday wish for': ['ജന്മദിനാശംസ:', 'जन्मदिन की बधाई:', 'ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯ:'],
    'This person was not found.': ['ഈ ആളെ കണ്ടെത്തിയില്ല.', 'यह व्यक्ति नहीं मिला।', 'ಈ ವ್ಯಕ್ತಿ ಸಿಗಲಿಲ್ಲ.'],
    'It is posted on the profile of {n}. Everybody can see it.': ['ഇത് {n}-ന്റെ പ്രൊഫൈലിൽ പോസ്റ്റ് ചെയ്യും. എല്ലാവർക്കും കാണാം.', 'यह {n} की प्रोफ़ाइल पर पोस्ट होगी। सब देख सकते हैं।', 'ಇದು {n} ಅವರ ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಪೋಸ್ಟ್ ಆಗುತ್ತದೆ. ಎಲ್ಲರೂ ನೋಡಬಹುದು.'],
    'Post my wish': ['എന്റെ ആശംസ പോസ്റ്റ് ചെയ്യൂ', 'मेरी बधाई पोस्ट करें', 'ನನ್ನ ಶುಭಾಶಯ ಪೋಸ್ಟ್ ಮಾಡಿ'],
    'Your wish is on the profile of {n} now! 🎉': ['നിങ്ങളുടെ ആശംസ {n}-ന്റെ പ്രൊഫൈലിൽ എത്തി! 🎉', 'आपकी बधाई अब {n} की प्रोफ़ाइल पर है! 🎉', 'ನಿಮ್ಮ ಶುಭಾಶಯ ಈಗ {n} ಅವರ ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿದೆ! 🎉'],
    'Log in to send your wish.': ['ആശംസ അയക്കാൻ ലോഗിൻ ചെയ്യൂ.', 'बधाई भेजने के लिए लॉग इन करें।', 'ಶುಭಾಶಯ ಕಳುಹಿಸಲು ಲಾಗಿನ್ ಮಾಡಿ.'],
    '{n} had a birthday. It is not too late to send a wish!': ['{n}-ന്റെ ജന്മദിനം കഴിഞ്ഞു. ആശംസ അയക്കാൻ ഇനിയും വൈകിയിട്ടില്ല!', '{n} का जन्मदिन था। बधाई भेजने में अभी देर नहीं हुई!', '{n} ಅವರ ಹುಟ್ಟುಹಬ್ಬ ಆಗಿತ್ತು. ಶುಭಾಶಯ ಕಳುಹಿಸಲು ಇನ್ನೂ ತಡವಾಗಿಲ್ಲ!'],
    'Let us all send a wish.': ['നമുക്കെല്ലാവർക്കും ആശംസ അയക്കാം.', 'आइए, हम सब बधाई भेजें।', 'ನಾವೆಲ್ಲರೂ ಶುಭಾಶಯ ಕಳುಹಿಸೋಣ.'],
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
