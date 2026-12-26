/* RootMap tasks (RM_GAP, 26 Dec, Ansar): fill what is missing in the tree.
 * Influencers: a card on Home and a list of relatives, the most points first; mobile number, photo, birthday, place each have their points (Rewards.gs, INF_GAP).
 *   "Fill it in" opens one screen with everything that is missing. "Ask on WhatsApp" sends the update link ?by=<me>#fix=<relative>&by=<me>:
 *   the relative fills it in without a login, and the influencer gets the points when the admin has approved it.
 * Everybody: #fix=<id> (update link), #kids (birthdays of myself, husband / wife, children and grandchildren, line by line), "Update my details" in More.
 * Points are shown only when RMWeek.sees() (RM_ONLY). Mobile numbers are never shown here: the script says only who has none. */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; }, D = function () { return window.RMBday; };
  function $(s, el) { return (el || document).querySelector(s); }
  function all(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function P(id) { var S = B().S; return id && S.byId ? S.byId[id] : null; }
  function first(id) { return P(id) ? P(id).name.trim().split(/\s+/)[0] : ''; }
  function av(id) { return '<span class="bd-av">' + B().avatarInner(P(id)) + '</span>'; }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  var T = { np: null, at: 0, busy: false, f: '', near: false, more: 15, key: '' }, KS = 'rm_gap_sent_v1', KA = 'rm_gap_ask_v1';
  var F = [['📱', 'Mobile number'], ['📷', 'Photo'], ['🎂', 'Birthday'], ['📍', 'Place']];

  /* ------------------------------ what is missing ------------------------------ */
  function plan() { var d = window.RMWeek && window.RMWeek.plan(); return d && d.gp ? d : null; }
  /** Tasks and points: only for a logged-in influencer. */
  function on() { return !!(B() && B().ready() && D() && window.RMWeek && window.RMWeek.sees() && plan()); }
  function pts() { return on() ? plan().gp : null; }
  function mine() { var d = plan(); return d && d.me && d.me.gp || { n: 0, p: 0, via: 0, w: 0, wp: 0 }; }
  function admin() { return !!(B().S.me && B().S.me.isAdmin); }
  function year(p) { var m = String(p && p.birth_date || '').match(/\d{4}/); return m ? +m[0] : 0; }
  function minor(p) { var y = year(p); return !!y && new Date().getFullYear() - y < 18; }
  /** Sent from this phone in the last 14 days: waits for the admin, not a task any more. */
  function sent(id, f) { var t = (T.s || (T.s = get(KS)))[id + ':' + f]; return !!t && Date.now() - t < 14 * 864e5; }
  function note(id, f) { var o = get(KS); Object.keys(o).forEach(function (k) { if (Date.now() - o[k] > 14 * 864e5) delete o[k]; }); o[id + ':' + f] = Date.now(); T.s = o; put(KS, o); if (f === 2) D().noteSent(id); }
  function gaps(p) {
    if (!p || B().isPh(p)) return []; var dead = B().isDeceased(p), l = [];
    if (!dead && T.np && T.np[p.id] && !minor(p)) l.push(0); if (!/^https:\/\//i.test(p.photo_url || '')) l.push(1); if (!dead && !D().full(p)) l.push(2); if (!p.place) l.push(3);
    return l.filter(function (f) { return !sent(p.id, f) && !(f === 2 && D().sent()[p.id]); });
  }
  function kidsOf(id) { return B().S.data.people.filter(function (p) { return (p.father_id === id || p.mother_id === id) && !B().isPh(p); }).sort(function (a, b) { return (year(a) || 9999) - (year(b) || 9999); }); }
  function noBday(p) { return gaps(p).indexOf(2) !== -1; }
  function load() {
    if (T.busy || Date.now() - T.at < 6e5 || !on()) return; T.busy = true; var me = B().meId();
    B().socialApiSoft('spinGap', {}).then(function (r) { T.np = {}; (r.np || []).forEach(function (id) { T.np[id] = 1; }); }).catch(function () { /* the other tasks still work */ }).then(function () { T.busy = false; T.at = Date.now(); if (me === B().meId()) { paintHome(); if ($('#tkList')) paint(); } });
  }
  /** All tasks: own gaps, and for one living parent of each family also the birthdays of the children (one link brings them all). The most points first. */
  function tasks() {
    var G = pts() || [30, 25, 20, 5], kids = {}, rank = {}, me = B().meId(), out = []; if (me) { rank[me] = 0; B().connectedOf(me).forEach(function (x, i) { rank[x.id] = i + 1; }); }
    B().S.data.people.forEach(function (p) {
      if (!noBday(p)) return; var q = [P(p.father_id), P(p.mother_id)].filter(function (x) { return x && !B().isDeceased(x) && !B().isPh(x); })[0]; if (q) (kids[q.id] = kids[q.id] || []).push(p.id);
    });
    B().S.data.people.forEach(function (p) {
      var g = gaps(p), k = B().isDeceased(p) ? [] : kids[p.id] || []; if (!g.length && !k.length) return;
      out.push({ id: p.id, g: g, k: k, s: g.reduce(function (a, f) { return a + G[f]; }, 0) + k.length * G[2], r: rank[p.id] == null ? 9999 : rank[p.id] });
    });
    return out;
  }
  function order(l) { return l.sort(function (a, b) { return T.near ? a.r - b.r || b.s - a.s : b.s - a.s || a.r - b.r; }); }
  function count(f) { return B().S.data.people.filter(function (p) { return gaps(p).indexOf(f) !== -1; }).length; }

  /* ------------------------------ Home and the influencer page ------------------------------ */
  function homeHtml() { if (!on()) return ''; load(); return '<div id="tkHome">' + cardHtml() + '</div>'; }
  function paintHome() { var h = $('#tkHome'); if (h && on()) h.innerHTML = cardHtml(); }
  function state() {
    var m = mine(), d = plan(); return (m.n || m.w ? '<p class="tk-st">' + (m.n ? '✓ ' + esc(m.n === 1 ? tr('1 detail approved') : tf('{n} details approved', { n: m.n })) + ': <b>+' + m.p + '</b>' + (d.live ? '' : ' (' + esc(tr('on Monday')) + ')') : '') + (m.n && m.w ? ' · ' : '') + (m.w ? '⏳ ' + esc(m.w === 1 ? tr('1 waits for the admin') : tf('{n} wait for the admin', { n: m.w })) + ': +' + m.wp : '') + (m.via ? '<br>🔗 ' + esc(tf('{n} came through your update links', { n: m.via })) : '') + '</p>' : '') +
      (d.live ? '' : '<p class="tk-st">📅 ' + esc(tf('You can start now. The points are added on Monday, {d}.', { d: day(d.from) })) + '</p>');
  }
  function day(v) { return new Date(v + 'T00:00:00Z').toLocaleDateString(({ ml: 'ml-IN', hi: 'hi-IN', kn: 'kn-IN' })[B().lang()] || 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }); }
  function tiles(btn) {
    var G = pts(); return '<div class="tk-ti">' + F.map(function (x, f) { return [f, G ? G[f] : 0]; }).filter(function (x) { return G || x[0]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) {
      var f = x[0], n = f === 0 && !T.np ? '…' : count(f); return '<button type="button" data-tk="' + btn + '" data-f="' + f + '"' + (btn === 'flt' ? ' aria-pressed="' + (T.f === String(f)) + '"' : '') + '><i>' + F[f][0] + '</i>' + (G ? '<b>+' + x[1] + '</b>' : '') + '<span>' + esc(tr(F[f][1])) + '</span><small>' + esc(tf('{n} missing', { n: n })) + '</small></button>'; }).join('') + '</div>';
  }
  function cardHtml() {
    if (!on()) return ''; css(); var top = order(tasks())[0]; load();
    return '<section class="tk no-tr"><h3>🎯 ' + esc(tr('Your tasks: fill what is missing')) + '</h3>' + (window.RMShow ? window.RMShow.steps([['write', 'You fill it in'], ['admin', 'The admin checks'], ['coin', 'You get points']]) + '<p>📤 ' + esc(tr('You do not know it? Ask on WhatsApp.')) + '</p>' : /* RM_SHOW */ '<p>' + esc(tr('Every detail you add gives you points after the admin has approved it. You do not know it? Send the link, the relative fills it in, and you get the points.')) + '</p>') + tiles('list') +
      (top ? '<div class="tk-top"><small>⭐ ' + esc(tr('Most points right now')) + '</small>' + row(top) + '</div>' : '<p>🎉 ' + esc(tr('Nothing is missing. Wonderful!')) + '</p>') + state() + '<button type="button" class="btn ok bd-w" data-tk="list">🎯 ' + esc(tr('See all tasks')) + '</button></section>';
  }
  function row(x) {
    var p = P(x.id), G = pts(), me = B().meId(), par = P(p.father_id) || P(p.mother_id), a = get(KA)[x.id];
    return '<div class="tk-r"><div class="tk-h"><button type="button" data-nav="' + esc(x.id) + '" aria-label="' + esc(p.name) + '">' + av(x.id) + '</button><div><b>' + esc(p.name) + '</b><small>' + esc(x.id === me ? tr('This is you') : par ? tf('child of {n}', { n: par.name }) : p.place || '') + '</small></div>' + (G ? '<strong>+' + x.s + '</strong>' : '') + '</div>' +
      '<div class="tk-c">' + x.g.map(function (f) { return '<em>' + F[f][0] + ' ' + esc(tr(F[f][1])) + (G ? ' <b>+' + G[f] + '</b>' : '') + '</em>'; }).join('') + (x.k.length ? '<em>👨‍👩‍👧 ' + esc(x.k.length === 1 ? tr('Birthday of 1 child') : tf('Birthdays of {n} children', { n: x.k.length })) + (G ? ' <b>+' + x.k.length * G[2] + '</b>' : '') + '</em>' : '') + '</div>' +
      (a ? '<small class="tk-a">📤 ' + esc(tf('You asked on {d}', { d: new Date(a).toLocaleDateString(({ ml: 'ml-IN', hi: 'hi-IN', kn: 'kn-IN' })[B().lang()] || 'en-IN', { day: 'numeric', month: 'short' }) })) + '</small>' : '') +
      '<div class="bd-b"><button type="button" class="btn ok" data-tk-fix="' + esc(x.id) + '">✏️ ' + esc(tr('Fill it in')) + '</button>' + (x.id === me ? '' : '<button type="button" class="btn light" data-tk-ask="' + esc(x.id) + '">📤 ' + esc(tr(a ? 'Ask again' : 'Ask on WhatsApp')) + '</button>') + '</div></div>';
  }
  /** free = opened from the daily challenge: everybody who is logged in may help, without points on the screen (RM_ONLY). */
  function openList(f, free) {
    if (!on() && !(free && B().meId() && D())) { if (window.RMWeek) window.RMWeek.how(); return; } T.free = !!free; css(); T.f = f == null ? '' : String(f); T.more = 15; load();
    if (B().navAs) B().navAs('tklist', function () { openList(T.f === '' ? null : T.f, T.free); });
    B().openSheet('<div class="bd no-tr"><h2>🎯 ' + esc(tr('My tasks')) + '</h2><div id="tkList"></div></div>'); $('#sheetContent').onclick = null; paint();
  }
  function paint() {
    var h = $('#tkList'); if (!h || !(on() || T.free)) return; var f = T.f === '' ? null : +T.f, l = order(tasks().filter(function (x) { return f == null || x.g.indexOf(f) !== -1 || (f === 2 && x.k.length); }));
    if (f != null) l.sort(function (a, b) { var n = function (x) { return (x.g.indexOf(f) !== -1 ? 1 : 0) + (f === 2 ? x.k.length : 0); }; return T.near ? 0 : n(b) - n(a); });
    h.innerHTML = (on() ? state() : '') + '<p class="muted">' + esc(tr('Tap one to see only these.')) + '</p>' + tiles('flt') + (window.RMEasy ? window.RMEasy.bulkHtml(f) : '') /* RM_LESS, RM_LESS2 */ + '<label class="tk-n"><input type="checkbox" id="tkNear"' + (T.near ? ' checked' : '') + '> ' + esc(tr('My close family first')) + '</label>' +
      (l.length ? l.slice(0, T.more).map(row).join('') : '<div class="okbox">🎉 ' + esc(tr('Nothing is missing. Wonderful!')) + '</div>') + (l.length > T.more ? '<button type="button" class="btn light bd-w" data-tk="more">' + esc(tr('Show more')) + ' (' + (l.length - T.more) + ')</button>' : '') +
      '<p class="muted">' + (on() ? esc(tr('A complete profile also gives you 1 more in your weekly score.')) + ' ' + esc(tr('Send only what is true. Wrong details are rejected and give no points.')) : '') + '</p>';
    $('#tkNear').onchange = function (e) { T.near = e.target.checked; paint(); };
  }

  /* ------------------------------ the update link ------------------------------ */
  function link(id, by) { var me = by || B().meId(), e = encodeURIComponent; return location.origin + location.pathname + (me ? '?by=' + e(me) : '') + '#fix=' + e(id) + (me ? '&by=' + e(me) : '') + (B().lang() ? '&l=' + B().lang() : ''); }
  function ask(id, by) {
    var p = P(id), g = gaps(p), k = kidsOf(id).filter(noBday), l = g.map(function (f) { return tr(F[f][1]); }); if (k.length) l.push(k.length === 1 ? tr('Birthday of 1 child') : tf('Birthdays of {n} children', { n: k.length }));
    var a = get(KA); a[id] = Date.now(); put(KA, a);
    B().waShare('🌳 ' + B().brand() + ': ' + tf('please help our family tree. Details of {n}', { n: p.name }) + '.\n' + (l.length ? tr('Missing') + ': ' + l.join(', ') + '.\n' : '') + '\n' + tr('Open the link and fill it in. No login is needed, it takes 1 minute. If something is wrong, you can correct it there too.') + '\n👉 ' + link(id, by));
    setTimeout(function () { paintHome(); paint(); }, 300);
  }

  /* ------------------------------ birthdays, line by line ------------------------------ */
  function line(p, open) {
    var f = D().full(p), d = '<option value="">' + esc(tr('Day')) + '</option>', m = '<option value="">' + esc(tr('Month')) + '</option>', v = f ? p.birth_date.split('-') : [year(p) || '', '', ''], show = !f || open; for (var i = 1; i < 32; i++) d += '<option' + (+v[2] === i ? ' selected' : '') + '>' + i + '</option>';
    D().months().forEach(function (x, k) { m += '<option value="' + (k + 1) + '"' + (+v[1] === k + 1 ? ' selected' : '') + '>' + esc(x) + '</option>'; });
    var w = !f && !noBday(p); // sent already
    return '<div class="tk-l" data-l="' + esc(p.id) + '"><div class="tk-h">' + av(p.id) + '<div><b>' + esc(p.name) + '</b><small>' + (f ? '✓ ' + esc(new Date(+v[0], +v[1] - 1, +v[2]).toLocaleDateString(({ ml: 'ml-IN', hi: 'hi-IN', kn: 'kn-IN' })[B().lang()] || 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' })) : w ? '⏳ ' + esc(tr('Sent. It waits for the admin.')) : esc(tr('No birthday yet'))) + '</small></div>' + (f || w ? '<button type="button" class="link" data-tk="chg">' + esc(tr('Change')) + '</button>' : '') + '</div>' +
      '<div class="tk-d"' + (show && !w ? '' : ' hidden') + '><select data-x="d" aria-label="' + esc(tr('Day') + ', ' + p.name) + '">' + d + '</select><select data-x="m" aria-label="' + esc(tr('Month') + ', ' + p.name) + '">' + m + '</select><input data-x="y" type="text" inputmode="numeric" maxlength="4" placeholder="' + esc(tr('Year')) + '" aria-label="' + esc(tr('Year') + ', ' + p.name) + '" value="' + esc(v[0]) + '"></div><div class="error small" role="alert"></div></div>';
  }
  /** Reads the lines. Untouched lines are skipped; a half filled line stops the saving. null = something is wrong. */
  function read(box) {
    var out = [], bad = null; all('.tk-l', box).forEach(function (l) {
      var p = P(l.getAttribute('data-l')), g = function (k) { return $('[data-x=' + k + ']', l).value.trim(); }, E = $('.error', l), d = g('d'), m = g('m'), y = g('y'); E.textContent = '';
      if ($('.tk-d', l).hidden || (!d && !m && (!y || y === String(year(p) || '')))) return;
      var r = D().check(p, d, m, y); if (r[0]) { E.textContent = r[0]; bad = bad || l; return; } if (r[1] !== p.birth_date) out.push({ id: p.id, d: r[1] });
    });
    if (bad) { bad.scrollIntoView({ block: 'center' }); return null; } return out;
  }
  /** One request for each birthday: the admin can approve them all with one tap. Those of my own and my children are live at once (spinBdayOwn). */
  function sendDays(l, who) {
    var me = B().meId(), adm = admin(), own = l.filter(function (x) { return me && !adm && (x.id === me || P(x.id).father_id === me || P(x.id).mother_id === me); }).map(function (x) { return x.id; });
    var prs = l.map(function (x) {
      var pr = B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: x.id, person: { birth_date: x.d }, submitter: who } }, { label: 'Birthday of ' + P(x.id).name, opt: { t: 'edit', admin: adm, id: x.id, person: { birth_date: x.d } } });
      if (!adm) note(x.id, 2); return pr.then(function (r) { return own.indexOf(x.id) !== -1 ? r.id : ''; }, function () { return ''; });
    });
    if (own.length) Promise.all(prs).then(function (ids) { ids = ids.filter(String); return ids.length ? B().socialApiSoft('spinBdayOwn', { ids: ids, id: ids[0] }) : null; }).then(function (r) {
      if (!r) return; l.forEach(function (x) { if ((r.ids || (r.live ? [own[0]] : [])).indexOf(x.id) !== -1 && P(x.id)) P(x.id).birth_date = x.d; }); B().rerenderHome(); stale(); }).catch(function () { /* they wait for the admin */ });
    return own.length;
  }
  function stale() { if (window.RMWeek && window.RMWeek.stale && B().meId()) window.RMWeek.stale(); }
  /** Myself, husband / wife, children, grandchildren. */
  function family(id) {
    var S = B().S, seen = {}, ok = function (p) { return p && !seen[p.id] && !B().isPh(p) && !B().isDeceased(p) && (seen[p.id] = 1); }, one = [P(id)].concat((S.unionsOf[id] || []).map(function (u) { return P(u.spouseId); })).filter(ok), k = kidsOf(id).filter(ok), g = [];
    kidsOf(id).forEach(function (x) { g = g.concat(kidsOf(x.id).filter(ok)); });
    return [['', one], ['Children', k], ['Grandchildren', g]].filter(function (x) { return x[1].length; });
  }
  /** One line on Home and on top of the birthday list, for a logged-in parent whose children have no birthday yet. */
  function kidsLine(always) {
    var me = B() && B().ready() && B().meId(); if (!me || !P(me) || !D()) return ''; css(); var l = kidsOf(me), n = l.filter(noBday).length; if (!l.length || (!n && !always)) return '';
    return '<button type="button" class="bd-ask no-tr" data-tk="kids"><span>👨‍👩‍👧</span><span><b>' + esc(!n ? tr('Birthdays of my family') : n === 1 ? tr('1 of your children has no birthday here') : tf('{n} of your children have no birthday here', { n: n })) + '</b><small>' + esc(tr('All children on one screen, line by line.')) + '</small></span><i>' + esc(tr(n ? 'Add' : 'See')) + '</i></button>';
  }
  function phoneBox() { var w = B().sender(); return B().phoneOk(w.phone) || admin() ? '' : '<label class="bd-ph">' + esc(tr('Your mobile number, once')) + '<input name="ph" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(w.phone || '') + '"></label>'; }
  function openKids() {
    B().ensureMember(function () {
      css(); var me = B().meId(), l = family(me); if (B().navAs) B().navAs('tkkids', openKids);
      B().openSheet('<div class="bd no-tr"><h2>👨‍👩‍👧 ' + esc(tr('Birthdays of my family')) + '</h2><p>' + esc(tr('Fill in the ones you know, then save them all together. Your children are saved at once.')) + '</p><form id="tkKids" novalidate>' + phoneBox() +
        l.map(function (g) { return (g[0] ? '<h3>' + esc(tr(g[0])) + '</h3>' : '') + g[1].map(function (p) { return line(p); }).join(''); }).join('') +
        '<div class="error small" id="tkErr" role="alert"></div><button type="submit" class="btn ok bd-w tk-sv">✓ ' + esc(tr('Save all')) + '</button><p class="muted">' + esc(tr('Is a child missing here? Add the child first, then come back.')) + '</p><button type="button" class="btn light bd-w" data-nav="' + esc(me) + '">＋ ' + esc(tr('Add a child on my page')) + '</button></form></div>');
      $('#sheetContent').onclick = null;
      $('#tkKids').onsubmit = function (e) {
        e.preventDefault(); var f = e.target, w = B().sender(), E = $('#tkErr'), l = read(f); E.textContent = ''; if (!l) return; if (!l.length) { E.textContent = tr('Fill in at least one birthday.'); return; }
        if (f.ph) { w.phone = f.ph.value.trim(); if (!B().phoneOk(w.phone)) { E.textContent = tr('Please type your mobile number above.'); f.ph.focus(); return; } }
        if (!w.name) w.name = P(me).name; B().saveWho && B().saveWho(w); var n = sendDays(l, { name: w.name, phone: w.phone, relation: '' });
        B().toast(n === l.length ? tr('Saved. The family can wish them now!') : tr('Thank you! The admin checks it.')); B().closeSheet(); B().rerenderHome();
      };
    }, 'Log in to add birthdays.');
  }

  /* ------------------------------ one screen for one person ------------------------------ */
  function openFix(id, by) {
    css(); var p = P(id); if (!p || B().isPh(p)) { B().toast(tr('This person was not found.'), true); return; } by = by && P(by) && by !== B().meId() ? by : '';
    if (B().navAs) B().navAs('tkfix' + id, function () { openFix(id, by); });
    var go = function (ph) { if (T.on === id) draw(p, by, ph); }, me = B().meId(); T.on = id;
    if (T.np && me) { go(T.np[id] ? 1 : 0); return; }
    B().openSheet('<div class="bd no-tr"><h2>✏️ ' + esc(tf('Details of {n}', { n: p.name })) + '</h2><p class="muted">' + esc(tr('One moment…')) + '</p></div>');
    var t = setTimeout(function () { t = 0; go(0); }, 6000); B().socialApiSoft('spinGap', { p: id }).then(function (r) { return r && r.ph ? 1 : 0; }, function () { return 0; }).then(function (x) { if (t) { clearTimeout(t); go(x); } });
  }
  function draw(p, by, ph) {
    var id = p.id, me = B().meId(), dead = B().isDeceased(p), w = B().sender(), G = pts(), known = admin() || (!!me && B().phoneOk(w.phone)), can = !dead && !minor(p) && !me, pic = /^https:\/\//i.test(p.photo_url || ''), kids = dead ? [] : kidsOf(id).filter(function (k) { return !B().isDeceased(k); }), any = kids.some(noBday), photo = '';
    var plus = function (f, miss) { return G && miss && !sent(id, f) ? ' <i class="tk-p">+' + G[f] + '</i>' : ''; };
    B().openSheet('<div class="bd no-tr"><h2>✏️ ' + esc(id === me ? tr('Update my details') : tf('Details of {n}', { n: p.name })) + '</h2>' + (by ? '<p class="okbox">' + esc(tf('{n} asks for your help. Fill in what you know and leave the rest empty. No login is needed.', { n: P(by).name })) + '</p>' : '') +
      '<form id="tkFix" novalidate><div class="tk-h tk-ph"><span id="tkPic">' + av(id) + '</span><div><b>' + esc(tr('Photo')) + plus(1, !pic) + '</b><small>' + esc(tr(pic ? 'You can choose a better one.' : 'A clear photo of the face. For a child, ask the parents first.')) + '</small><label class="btn light bd-up">📷 ' + esc(tr('Choose a photo')) + '<input type="file" id="tkFile" accept="image/*"></label></div></div>' +
      (dead ? '' : '<h3>🎂 ' + esc(tr('Birthday')) + plus(2, !D().full(p)) + '</h3>' + line(p)) +
      (ph ? '<label id="tkPh">📱 ' + esc(tr('Mobile number')) + plus(0, 1) + '<input name="phone" type="tel" inputmode="tel" autocomplete="off"><small>' + esc(tr('Only the admin sees the number. For grown-ups only.')) + '</small></label>' : '') +
      '<label>📍 ' + esc(tr('Place')) + plus(3, !p.place) + '<input name="place" data-ez-place="' + esc(id) + '" maxlength="80" value="' + esc(p.place || '') + '" placeholder="' + esc(tr('Town or village')) + '"></label>' +
      '<label>👤 ' + esc(tr('Name, if it is written wrong')) + '<input name="name" maxlength="80" value="' + esc(p.name) + '"></label>' +
      (kids.length ? '<h3>👨‍👩‍👧 ' + esc(tr('Birthdays of the children')) + (G && any ? ' <i class="tk-p">+' + G[2] + ' ' + esc(tr('each')) + '</i>' : '') + '</h3>' + kids.map(function (k) { return line(k); }).join('') : '') +
      (known ? '' : '<fieldset class="tk-w"><legend>' + esc(tr('Who are you?')) + '</legend>' + (can ? '<label class="tk-n"><input type="radio" name="w" value="me"> ' + esc(tf('I am {n}', { n: p.name })) + '</label><label class="tk-n"><input type="radio" name="w" value="rel" checked> ' + esc(tr('I am a relative')) + '</label>' : '') +
        '<label id="tkWn">' + esc(tr('Your name')) + '<input name="wn" autocomplete="name" maxlength="80" value="' + esc(w.name && w.name !== 'Admin' ? w.name : me && P(me) ? P(me).name : '') + '"></label><label>' + esc(tr('Your mobile number')) + '<input name="wp" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(w.phone || '') + '"><small>' + esc(tr('Only the admin sees it, to ask you if something is not clear.')) + '</small></label></fieldset>') +
      '<div class="error small" id="tkErr" role="alert"></div><button type="submit" class="btn ok bd-w tk-sv">✓ ' + esc(tr('Send')) + '</button></form>' +
      (id === me || by ? '' : '<button type="button" class="btn light bd-w" data-tk-ask="' + esc(id) + '">📤 ' + esc(tr('I do not know it. Ask on WhatsApp')) + '</button>') + '<button type="button" class="link" data-tk-edit="' + esc(id) + '">' + esc(tr('Correct something else')) + ' ›</button></div>');
    $('#sheetContent').onclick = null; var f = $('#tkFix'), sb = $('.sheet-body'); if (sb) sb.scrollTop = 0;
    all('[name=w]', f).forEach(function (r) { r.onchange = function () { var y = f.w.value === 'me'; $('#tkWn').hidden = y; if ($('#tkPh')) $('#tkPh').hidden = y; }; });
    $('#tkFile').onchange = function (e) {
      var x = e.target.files[0]; e.target.value = ''; if (!x) return;
      B().shrinkImage(x, 1600, 0.9).then(function (d) { return B().cropPhoto ? B().cropPhoto(d) : d; }).then(function (d) { if (d && $('#tkPic')) { photo = d; $('#tkPic').innerHTML = '<span class="bd-av"><img alt="" src="' + d + '"></span>'; } }).catch(function () { B().toast(tr('This photo could not be opened.'), true); });
    };
    f.onsubmit = function (e) {
      e.preventDefault(); if (f.done) return; var E = $('#tkErr'), val = function (k) { return f[k] ? f[k].value.replace(/\s+/g, ' ').trim() : ''; }, days = read(f), person = {}, self = !known && can && f.w.value === 'me', who; E.textContent = ''; if (!days) return;
      var stop = function (t, i) { E.textContent = tr(t); if (i) i.focus(); };
      if (val('place') && val('place') !== p.place) person.place = val('place');
      if (val('name') && val('name') !== p.name) { if (val('name').length < 2) return stop('Please check the name.', f.name); person.name = val('name'); }
      if (!self && val('phone')) { if (!B().phoneOk(val('phone'))) return stop('Please check the mobile number.', f.phone); person.phone = val('phone'); }
      if (self && ph && val('wp')) person.phone = val('wp');
      var other = Object.keys(person).length || photo; if (!days.length && !other) return stop('Fill in at least one detail.');
      if (known) who = { name: w.name || (P(me) || {}).name || 'Admin', phone: w.phone }; else {
        who = { name: self ? p.name : val('wn'), phone: val('wp') }; if (!who.name) return stop('Please type your name.', f.wn); if (!B().phoneOk(who.phone)) return stop('Please type your mobile number.', f.wp); if (B().saveWho) B().saveWho(who);
      }
      f.done = 1; who = { name: who.name, phone: who.phone, relation: by ? 'via:' + by : '' }; var adm = admin(), g = gaps(p), got = 0;
      if (G) days.forEach(function (x) { if (noBday(P(x.id))) got += G[2]; }); if (G) { if (person.phone) got += G[0]; if (photo && g.indexOf(1) !== -1) got += G[1]; if (person.place && g.indexOf(3) !== -1) got += G[3]; }
      if (other) {
        B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: id, person: person, photo_data: photo, submitter: who } }, { label: 'Details of ' + p.name, opt: { t: 'edit', admin: adm, id: id, person: person, photo: photo } });
        if (!adm) { if (person.phone) note(id, 0); if (photo) note(id, 1); if (person.place) note(id, 3); } if (person.phone && T.np) delete T.np[id];
      }
      if (days.length) sendDays(days, who); stale(); T.on = ''; thanks(p, by, got); B().rerenderHome();
    };
  }
  function thanks(p, by, got) {
    B().openSheet('<div class="bd no-tr tk-ok"><div>🎉</div><h2>' + esc(tr('Thank you!')) + '</h2><p>' + esc(admin() ? tr('Saved ✓') : tr('The admin checks it, then everybody can see it.')) + '</p>' + (got ? '<p><b>+' + got + '</b> ' + esc(tr('points after the admin has approved it')) + '</p>' : '') +
      (on() || T.free ? '<button type="button" class="btn ok bd-w" data-tk="list">🎯 ' + esc(tr('Next task')) + '</button>' : '<button type="button" class="btn ok bd-w" data-nav="' + esc(p.id) + '">🌳 ' + esc(tr('See the family')) + '</button>') +
      (by ? '<button type="button" class="btn light bd-w" data-tk-ask="' + esc(p.id) + '" data-by="' + esc(by) + '">📤 ' + esc(tr('Somebody else knows more? Send them the link')) + '</button>' : '') + '</div>');
    $('#sheetContent').onclick = null;
  }

  /* ------------------------------ admin (English), inside Weekly rewards and influencers ------------------------------ */
  function adminHtml(d) {
    if (!d.gap || !D()) return ''; css(); var G = d.gap, L = d.gl || [], liv = B().S.data.people.filter(function (p) { return !B().isPh(p); }), al = liv.filter(function (p) { return !B().isDeceased(p); }), n = function (l, f) { return l.filter(f).length; };
    var h = '<div class="wk-g" id="tkAd"><b>🎯 Tasks: what is missing in the tree</b><small>📷 ' + n(liv, function (p) { return !/^https:\/\//i.test(p.photo_url || ''); }) + ' of ' + liv.length + ' have no photo · 🎂 ' + n(al, function (p) { return !D().full(p); }) + ' of ' + al.length + ' living relatives have no full birthday · 📱 ' + n(al, function (p) { return !String(p.phone || '').trim(); }) + ' have no mobile number on the profile · 📍 ' + n(liv, function (p) { return !p.place; }) + ' have no place</small></div>';
    h += L.map(function (x) { var p = P(x[0]); return '<div class="wk-r">' + (p ? av(x[0]) : '') + '<div><b class="no-tr">' + esc(p ? p.name : x[0]) + '</b><small>' + (d.now ? 'this week ' : 'counts on Monday: ') + x[1] + (x[1] === 1 ? ' detail' : ' details') + (x[3] ? ', ' + x[3] + ' through the update link' : '') + (x[4] ? ' · ⏳ ' + x[4] + ' wait for you' : '') + (x[5] > x[1] ? ' · ' + x[5] + ' in all' : '') + '</small></div><strong>+' + x[2] + '</strong></div>'; }).join('') || '<p class="muted">Nobody has filled in a missing detail yet.</p>';
    return h + '<button type="button" class="btn light bd-w" data-wk-go="bdays">🎂 Approve birthdays together ›</button><details class="wk-set"><summary>⚙️ Points for tasks</summary><form id="tkSet"><label class="wk-on"><input type="checkbox" name="on"' + (G[0] ? ' checked' : '') + '> <b>Tasks on</b></label>' +
      F.map(function (x, f) { return '<div class="wk-row"><b>' + x[0] + ' ' + (f === 2 ? 'Full birthday' : x[1]) + '</b><input name="p' + f + '" type="number" inputmode="numeric" min="0" value="' + G[f + 1] + '" aria-label="Points for ' + x[1] + '"><span>points</span></div>'; }).join('') +
      '<p class="muted">Only details that were empty before, once for each person, after your approval. If a relative fills it in through an update link, the influencer who sent the link gets the points. Points are not money.</p><div class="error small" role="alert"></div><button type="submit" class="btn ok wk-w">Save</button></form></details>';
  }

  /* ------------------------------ taps and links ------------------------------ */
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-tk],[data-tk-fix],[data-tk-ask],[data-tk-edit]'); if (!t) return; e.preventDefault(); e.stopPropagation();
    var g = function (k) { return t.getAttribute('data-tk' + (k ? '-' + k : '')); }, k = g('');
    if (g('fix')) { openFix(g('fix')); return; } if (g('ask')) { ask(g('ask'), t.getAttribute('data-by')); return; } if (g('edit')) { T.on = ''; B().openEdit(g('edit')); return; }
    if (k === 'list') openList(t.getAttribute('data-f'), T.free); else if (k === 'flt') { var f = t.getAttribute('data-f'); T.f = T.f === f ? '' : f; T.more = 15; paint(); } else if (k === 'more') { T.more += 25; paint(); }
    else if (k === 'kids') openKids(); else if (k === 'me') B().ensureMember(function () { openFix(B().meId()); }, 'Log in');
    else if (k === 'chg') { var d = $('.tk-d', t.closest('.tk-l')); d.hidden = !d.hidden; }
  }, true);
  /** #fix=<id>&by=<influencer> and #kids, after the language screen. */
  function fromHash() {
    var m = location.hash.match(/^#fix=([^&]+)/), by = (location.hash.match(/[&]by=([\w-]{1,40})/) || [])[1], id = m && decodeURIComponent(m[1]); if (!m && !/^#kids\b/.test(location.hash)) return;
    window.RM_TASK_LINK = 1; history.replaceState(null, '', location.pathname + location.search);
    var go = function (n) { var sh = $('#sheet'); if (!B() || !B().ready() || !D() || (sh && !sh.classList.contains('hidden')) || $('.hm-intro')) { if (n) setTimeout(function () { go(n - 1); }, 500); return; } if (id) openFix(id === 'self' ? B().meId() : id, by); else openKids(); }; go(120);
  }
  window.addEventListener('hashchange', fromHash); fromHash();
  setInterval(function () { var h = $('#tkHome'); if (!h || document.hidden || !on()) return; var k = JSON.stringify([plan().gp, mine(), plan().live]); if (k !== T.key) { T.key = k; paintHome(); } }, 2500);

  function css() {
    if (D()) D().css(); if ($('#tkCss')) return; if (B() && B().addWords) B().addWords(WORDS);
    var s = document.createElement('style'); s.id = 'tkCss';
    s.textContent = '.tk{background:linear-gradient(180deg,#e9f8ef,#fff 60%);border:1px solid #a9d9bd;border-radius:14px;padding:12px;margin:8px 0}.tk h3{margin:0 0 4px;font-size:18px}.tk p{margin:4px 0 8px;font-size:15px;line-height:1.4}.tk-ti{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:8px 0}.tk-ti button{display:flex;flex-direction:column;align-items:center;min-width:0;border:1px solid #c5d6cc;border-radius:12px;background:#fff;color:var(--text);font:inherit;padding:8px 2px;cursor:pointer;line-height:1.25;text-align:center}.tk-ti button[aria-pressed=true]{background:#d9f2e3;border:2px solid #1b5e33;padding:7px 1px}.tk-ti i{font-style:normal;font-size:22px}.tk-ti b{font-size:20px;color:#1b5e33}.tk-ti span{font-size:13px;overflow-wrap:anywhere;max-width:100%}.tk-ti small{font-size:12.5px;color:#51606f}@media(max-width:340px){.tk-ti{grid-template-columns:repeat(2,minmax(0,1fr))}}html.big-text .tk-ti{grid-template-columns:repeat(2,minmax(0,1fr))}' +
      '.tk-r{border:1px solid var(--line);border-radius:14px;background:#fff;padding:10px 12px;margin:8px 0}.tk-top>small{font-weight:700;color:#8a4b00;font-size:14px}.tk-h{display:flex;align-items:center;gap:10px}.tk-h>button:first-child{border:0;background:none;padding:0;cursor:pointer}.tk-h>div{flex:1;min-width:0}.tk-h b{overflow-wrap:anywhere}.tk-h small{display:block;color:#51606f;font-size:13.5px}.tk-h strong{font-size:22px;color:#1b5e33}.tk-c{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}.tk-c em{font-style:normal;font-size:13.5px;background:#fff3e0;color:#6b3600;border-radius:99px;padding:4px 10px}.tk-a{display:block;margin-top:6px;color:#51606f;font-size:13.5px}.tk-st{font-size:14.5px;line-height:1.45}' +
      '.tk-n{display:flex;align-items:center;gap:10px;min-height:44px;font-weight:600;margin:0}.tk-n input{width:22px;height:22px;margin:0;flex:none}.tk-l{border-top:1px solid var(--line);padding:10px 0}.tk-l .link{min-height:44px}.tk-d{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) minmax(0,1fr);gap:8px;margin-top:8px}.tk-d[hidden]{display:none}.tk-d select,.tk-d input{width:100%;min-height:48px;font-size:16px;margin:0;padding:8px}#tkFix input:not([type=radio]):not([type=file]),#tkKids .bd-ph input{min-height:48px;font-size:16px;width:100%}#tkFix>label,#tkFix fieldset>label{margin-top:12px}#tkFix label[hidden]{display:none}#tkFix label small{display:block;color:#51606f;font-size:13.5px;font-weight:400}.tk-ph{align-items:flex-start}.tk-ph .bd-av{width:84px;height:84px;font-size:30px}.tk-ph .bd-up{margin-top:8px}.tk-p{font-style:normal;background:#d9f2e3;color:#1b5e33;border-radius:99px;padding:2px 9px;font-size:14px;font-weight:700;display:inline-block;margin-bottom:4px}.tk-w{border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin:14px 0 0;min-width:0}.tk-w legend{font-weight:700;padding:0 6px}.tk-sv{position:sticky;bottom:0;min-height:52px;font-size:17px}.tk-ok{text-align:center}.tk-ok>div{font-size:52px}.tk-ok h2{margin:0}';
    document.head.appendChild(s);
  }
  window.RMTasks = { on: on, homeHtml: homeHtml, cardHtml: cardHtml, adminHtml: adminHtml, kidsLine: kidsLine, kids: openKids, fix: openFix, list: openList, link: link, got: function (id, f) { if (!admin()) note(id, f); if (f === 0 && T.np) delete T.np[id]; } /* RM_LESS */ };

  /* Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var WORDS = {
    'Mobile number': ['മൊബൈൽ നമ്പർ', 'मोबाइल नंबर', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ'],
    'Photo': ['ഫോട്ടോ', 'फ़ोटो', 'ಫೋಟೋ'],
    'Birthday': ['ജന്മദിനം', 'जन्मदिन', 'ಹುಟ್ಟುಹಬ್ಬ'],
    'Place': ['സ്ഥലം', 'जगह', 'ಸ್ಥಳ'],
    'My tasks': ['എന്റെ ജോലികൾ', 'मेरे काम', 'ನನ್ನ ಕೆಲಸಗಳು'],
    'Update my details': ['എന്റെ വിവരങ്ങൾ പുതുക്കുക', 'मेरी जानकारी अपडेट करें', 'ನನ್ನ ವಿವರ ನವೀಕರಿಸಿ'],
    'Birthdays of my family': ['എന്റെ കുടുംബത്തിന്റെ ജന്മദിനങ്ങൾ', 'मेरे परिवार के जन्मदिन', 'ನನ್ನ ಕುಟುಂಬದ ಹುಟ್ಟುಹಬ್ಬಗಳು'],
    '1 detail approved': ['1 വിവരം അംഗീകരിച്ചു', '1 जानकारी मंज़ूर', '1 ವಿವರ ಅನುಮೋದನೆಯಾಗಿದೆ'],
    '{n} details approved': ['{n} വിവരങ്ങൾ അംഗീകരിച്ചു', '{n} जानकारियाँ मंज़ूर', '{n} ವಿವರಗಳು ಅನುಮೋದನೆಯಾಗಿವೆ'],
    'on Monday': ['തിങ്കളാഴ്ച', 'सोमवार को', 'ಸೋಮವಾರ'],
    '1 waits for the admin': ['1 എണ്ണം അഡ്മിനെ കാത്തിരിക്കുന്നു', '1 एडमिन के इंतज़ार में', '1 ಅಡ್ಮಿನ್‌ಗಾಗಿ ಕಾಯುತ್ತಿದೆ'],
    '{n} wait for the admin': ['{n} എണ്ണം അഡ്മിനെ കാത്തിരിക്കുന്നു', '{n} एडमिन के इंतज़ार में', '{n} ಅಡ್ಮಿನ್‌ಗಾಗಿ ಕಾಯುತ್ತಿವೆ'],
    '{n} came through your update links': ['{n} എണ്ണം നിങ്ങളുടെ ലിങ്ക് വഴി വന്നു', '{n} आपके लिंक से आईं', '{n} ನಿಮ್ಮ ಲಿಂಕ್ ಮೂಲಕ ಬಂದಿವೆ'],
    'You can start now. The points are added on Monday, {d}.': ['ഇപ്പോൾ തന്നെ തുടങ്ങാം. പോയിന്റുകൾ {d}, തിങ്കളാഴ്ച ചേർക്കും.', 'अभी शुरू कर सकते हैं। अंक सोमवार, {d} को जुड़ेंगे।', 'ಈಗಲೇ ಶುರು ಮಾಡಬಹುದು. ಅಂಕಗಳು ಸೋಮವಾರ, {d} ಸೇರುತ್ತವೆ.'],
    '{n} missing': ['{n} ഇല്ല', '{n} बाकी', '{n} ಇಲ್ಲ'],
    'Your tasks: fill what is missing': ['നിങ്ങളുടെ ജോലി: ഇല്ലാത്തത് ചേർക്കുക', 'आपके काम: जो कमी है उसे भरें', 'ನಿಮ್ಮ ಕೆಲಸ: ಇಲ್ಲದ್ದನ್ನು ತುಂಬಿ'],
    'Every detail you add gives you points after the admin has approved it. You do not know it? Send the link, the relative fills it in, and you get the points.': ['നിങ്ങൾ ചേർക്കുന്ന ഓരോ വിവരത്തിനും അഡ്മിൻ അംഗീകരിച്ചാൽ പോയിന്റ് കിട്ടും. അറിയില്ലേ? ലിങ്ക് അയക്കൂ, ബന്ധു പൂരിപ്പിക്കും, പോയിന്റ് നിങ്ങൾക്ക് കിട്ടും.', 'आप जो भी जानकारी जोड़ते हैं, एडमिन की मंज़ूरी के बाद उसके अंक मिलते हैं। पता नहीं? लिंक भेजें, रिश्तेदार भरेंगे और अंक आपको मिलेंगे।', 'ನೀವು ಸೇರಿಸುವ ಪ್ರತಿ ವಿವರಕ್ಕೂ ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಿದ ನಂತರ ಅಂಕ ಸಿಗುತ್ತದೆ. ಗೊತ್ತಿಲ್ಲವೇ? ಲಿಂಕ್ ಕಳುಹಿಸಿ, ಸಂಬಂಧಿಕರು ತುಂಬುತ್ತಾರೆ, ಅಂಕ ನಿಮಗೆ.'],
    'Most points right now': ['ഇപ്പോൾ ഏറ്റവും കൂടുതൽ പോയിന്റ്', 'अभी सबसे ज़्यादा अंक', 'ಈಗ ಅತಿ ಹೆಚ್ಚು ಅಂಕ'],
    'Nothing is missing. Wonderful!': ['ഒന്നും ബാക്കിയില്ല. ഗംഭീരം!', 'कुछ भी बाकी नहीं। बहुत बढ़िया!', 'ಏನೂ ಬಾಕಿ ಇಲ್ಲ. ಅದ್ಭುತ!'],
    'See all tasks': ['എല്ലാ ജോലികളും കാണൂ', 'सभी काम देखें', 'ಎಲ್ಲ ಕೆಲಸ ನೋಡಿ'],
    'This is you': ['ഇത് നിങ്ങളാണ്', 'यह आप हैं', 'ಇದು ನೀವು'],
    'child of {n}': ['{n}-ന്റെ മകൻ / മകൾ', '{n} की संतान', '{n} ಅವರ ಮಗು'],
    'Birthday of 1 child': ['1 കുട്ടിയുടെ ജന്മദിനം', '1 बच्चे का जन्मदिन', '1 ಮಗುವಿನ ಹುಟ್ಟುಹಬ್ಬ'],
    'Birthdays of {n} children': ['{n} മക്കളുടെ ജന്മദിനം', '{n} बच्चों के जन्मदिन', '{n} ಮಕ್ಕಳ ಹುಟ್ಟುಹಬ್ಬ'],
    'You asked on {d}': ['{d}-ന് നിങ്ങൾ ചോദിച്ചു', 'आपने {d} को पूछा', 'ನೀವು {d} ರಂದು ಕೇಳಿದ್ದೀರಿ'],
    'Fill it in': ['പൂരിപ്പിക്കുക', 'भरें', 'ತುಂಬಿ'],
    'Ask on WhatsApp': ['WhatsApp-ൽ ചോദിക്കൂ', 'WhatsApp पर पूछें', 'WhatsApp ನಲ್ಲಿ ಕೇಳಿ'],
    'Ask again': ['വീണ്ടും ചോദിക്കൂ', 'फिर पूछें', 'ಮತ್ತೆ ಕೇಳಿ'],
    'Tap one to see only these.': ['ഒന്നിൽ തൊട്ടാൽ അത് മാത്രം കാണാം.', 'सिर्फ़ वही देखने के लिए एक पर टैप करें।', 'ಅದನ್ನು ಮಾತ್ರ ನೋಡಲು ಒಂದನ್ನು ಒತ್ತಿ.'],
    'My close family first': ['എന്റെ അടുത്ത കുടുംബം ആദ്യം', 'पहले मेरा नज़दीकी परिवार', 'ಮೊದಲು ನನ್ನ ಹತ್ತಿರದ ಕುಟುಂಬ'],
    'Show more': ['കൂടുതൽ കാണിക്കൂ', 'और दिखाएँ', 'ಇನ್ನಷ್ಟು ತೋರಿಸಿ'],
    'A complete profile also gives you 1 more in your weekly score.': ['ഒരു പ്രൊഫൈൽ പൂർത്തിയായാൽ ആഴ്ചയിലെ സ്കോറിൽ 1 കൂടി കിട്ടും.', 'पूरी प्रोफ़ाइल से आपके हफ़्ते के स्कोर में 1 और जुड़ता है।', 'ಪೂರ್ಣ ಪ್ರೊಫೈಲ್‌ಗೆ ನಿಮ್ಮ ವಾರದ ಸ್ಕೋರ್‌ನಲ್ಲಿ 1 ಹೆಚ್ಚು ಸಿಗುತ್ತದೆ.'],
    'Send only what is true. Wrong details are rejected and give no points.': ['ശരിയായത് മാത്രം അയക്കൂ. തെറ്റായ വിവരങ്ങൾ നിരസിക്കും, പോയിന്റ് കിട്ടില്ല.', 'सिर्फ़ सही जानकारी भेजें। ग़लत जानकारी ख़ारिज होगी और अंक नहीं मिलेंगे।', 'ಸರಿಯಾದದ್ದನ್ನು ಮಾತ್ರ ಕಳುಹಿಸಿ. ತಪ್ಪು ವಿವರ ತಿರಸ್ಕಾರವಾಗುತ್ತದೆ, ಅಂಕ ಸಿಗದು.'],
    'please help our family tree. Details of {n}': ['നമ്മുടെ കുടുംബവൃക്ഷത്തെ സഹായിക്കൂ. {n}-ന്റെ വിവരങ്ങൾ', 'हमारे परिवार वृक्ष की मदद करें। {n} की जानकारी', 'ನಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷಕ್ಕೆ ಸಹಾಯ ಮಾಡಿ. {n} ಅವರ ವಿವರ'],
    'Missing': ['ഇല്ലാത്തത്', 'बाकी', 'ಇಲ್ಲದ್ದು'],
    'Open the link and fill it in. No login is needed, it takes 1 minute. If something is wrong, you can correct it there too.': ['ലിങ്ക് തുറന്ന് പൂരിപ്പിക്കൂ. ലോഗിൻ വേണ്ട, 1 മിനിറ്റ് മതി. എന്തെങ്കിലും തെറ്റാണെങ്കിൽ അവിടെത്തന്നെ തിരുത്താം.', 'लिंक खोलकर भरें। लॉग इन की ज़रूरत नहीं, 1 मिनट लगता है। कुछ ग़लत हो तो वहीं ठीक भी कर सकते हैं।', 'ಲಿಂಕ್ ತೆರೆದು ತುಂಬಿ. ಲಾಗಿನ್ ಬೇಡ, 1 ನಿಮಿಷ ಸಾಕು. ತಪ್ಪಿದ್ದರೆ ಅಲ್ಲೇ ಸರಿಪಡಿಸಬಹುದು.'],
    'Sent. It waits for the admin.': ['അയച്ചു. അഡ്മിൻ നോക്കും.', 'भेज दिया। एडमिन जाँचेंगे।', 'ಕಳುಹಿಸಲಾಗಿದೆ. ಅಡ್ಮಿನ್ ನೋಡುತ್ತಾರೆ.'],
    'No birthday yet': ['ജന്മദിനം ഇല്ല', 'जन्मदिन नहीं है', 'ಹುಟ್ಟುಹಬ್ಬ ಇಲ್ಲ'],
    'Change': ['മാറ്റുക', 'बदलें', 'ಬದಲಿಸಿ'],
    'Children': ['മക്കൾ', 'बच्चे', 'ಮಕ್ಕಳು'],
    'Grandchildren': ['പേരക്കുട്ടികൾ', 'पोते-पोतियाँ, नाती-नातिनें', 'ಮೊಮ್ಮಕ್ಕಳು'],
    '1 of your children has no birthday here': ['നിങ്ങളുടെ 1 കുട്ടിയുടെ ജന്മദിനം ഇവിടെയില്ല', 'आपके 1 बच्चे का जन्मदिन यहाँ नहीं है', 'ನಿಮ್ಮ 1 ಮಗುವಿನ ಹುಟ್ಟುಹಬ್ಬ ಇಲ್ಲಿಲ್ಲ'],
    '{n} of your children have no birthday here': ['നിങ്ങളുടെ {n} മക്കളുടെ ജന്മദിനം ഇവിടെയില്ല', 'आपके {n} बच्चों के जन्मदिन यहाँ नहीं हैं', 'ನಿಮ್ಮ {n} ಮಕ್ಕಳ ಹುಟ್ಟುಹಬ್ಬ ಇಲ್ಲಿಲ್ಲ'],
    'All children on one screen, line by line.': ['എല്ലാ മക്കളും ഒരു സ്ക്രീനിൽ, ഓരോ വരിയായി.', 'सभी बच्चे एक स्क्रीन पर, एक-एक लाइन में।', 'ಎಲ್ಲ ಮಕ್ಕಳು ಒಂದೇ ಪರದೆಯಲ್ಲಿ, ಸಾಲು ಸಾಲಾಗಿ.'],
    'See': ['കാണൂ', 'देखें', 'ನೋಡಿ'],
    'Fill in the ones you know, then save them all together. Your children are saved at once.': ['അറിയാവുന്നത് പൂരിപ്പിച്ച് എല്ലാം ഒരുമിച്ച് സേവ് ചെയ്യൂ. നിങ്ങളുടെ മക്കളുടേത് ഉടൻ സേവ് ആകും.', 'जो पता हो भरें, फिर सब एक साथ सेव करें। आपके बच्चों के जन्मदिन तुरंत सेव होते हैं।', 'ಗೊತ್ತಿರುವುದನ್ನು ತುಂಬಿ, ಎಲ್ಲವನ್ನೂ ಒಟ್ಟಿಗೆ ಸೇವ್ ಮಾಡಿ. ನಿಮ್ಮ ಮಕ್ಕಳದ್ದು ತಕ್ಷಣ ಸೇವ್ ಆಗುತ್ತದೆ.'],
    'Save all': ['എല്ലാം സേവ് ചെയ്യുക', 'सब सेव करें', 'ಎಲ್ಲ ಸೇವ್ ಮಾಡಿ'],
    'Is a child missing here? Add the child first, then come back.': ['ഏതെങ്കിലും കുട്ടി ഇവിടെയില്ലേ? ആദ്യം കുട്ടിയെ ചേർത്തിട്ട് തിരികെ വരൂ.', 'कोई बच्चा यहाँ नहीं है? पहले बच्चे को जोड़ें, फिर वापस आएँ।', 'ಯಾವುದಾದರೂ ಮಗು ಇಲ್ಲಿಲ್ಲವೇ? ಮೊದಲು ಮಗುವನ್ನು ಸೇರಿಸಿ, ನಂತರ ಬನ್ನಿ.'],
    'Add a child on my page': ['എന്റെ പേജിൽ കുട്ടിയെ ചേർക്കുക', 'मेरे पेज पर बच्चा जोड़ें', 'ನನ್ನ ಪುಟದಲ್ಲಿ ಮಗುವನ್ನು ಸೇರಿಸಿ'],
    'Fill in at least one birthday.': ['ഒരു ജന്മദിനമെങ്കിലും പൂരിപ്പിക്കുക.', 'कम से कम एक जन्मदिन भरें।', 'ಕನಿಷ್ಠ ಒಂದು ಹುಟ್ಟುಹಬ್ಬ ತುಂಬಿ.'],
    'Saved. The family can wish them now!': ['സേവ് ചെയ്തു. ഇനി കുടുംബത്തിന് ആശംസിക്കാം!', 'सेव हो गया। अब परिवार उन्हें बधाई दे सकता है!', 'ಸೇವ್ ಆಗಿದೆ. ಈಗ ಕುಟುಂಬ ಶುಭಾಶಯ ಹೇಳಬಹುದು!'],
    'Log in to add birthdays.': ['ജന്മദിനം ചേർക്കാൻ ലോഗിൻ ചെയ്യൂ.', 'जन्मदिन जोड़ने के लिए लॉग इन करें।', 'ಹುಟ್ಟುಹಬ್ಬ ಸೇರಿಸಲು ಲಾಗಿನ್ ಆಗಿ.'],
    'Details of {n}': ['{n}: വിവരങ്ങൾ', '{n} की जानकारी', '{n} ಅವರ ವಿವರ'],
    'One moment…': ['ഒരു നിമിഷം…', 'एक पल…', 'ಒಂದು ಕ್ಷಣ…'],
    '{n} asks for your help. Fill in what you know and leave the rest empty. No login is needed.': ['{n} നിങ്ങളുടെ സഹായം ചോദിക്കുന്നു. അറിയാവുന്നത് പൂരിപ്പിക്കൂ, ബാക്കി വിട്ടേക്കൂ. ലോഗിൻ വേണ്ട.', '{n} आपकी मदद चाहते हैं। जो पता हो भरें, बाकी ख़ाली छोड़ दें। लॉग इन की ज़रूरत नहीं।', '{n} ನಿಮ್ಮ ಸಹಾಯ ಕೇಳುತ್ತಿದ್ದಾರೆ. ಗೊತ್ತಿರುವುದನ್ನು ತುಂಬಿ, ಉಳಿದದ್ದು ಖಾಲಿ ಬಿಡಿ. ಲಾಗಿನ್ ಬೇಡ.'],
    'You can choose a better one.': ['ഇതിലും നല്ലത് തിരഞ്ഞെടുക്കാം.', 'आप इससे अच्छी फ़ोटो चुन सकते हैं।', 'ಇನ್ನೂ ಒಳ್ಳೆಯದನ್ನು ಆರಿಸಬಹುದು.'],
    'A clear photo of the face. For a child, ask the parents first.': ['മുഖം വ്യക്തമായ ഫോട്ടോ. കുട്ടിയുടേതാണെങ്കിൽ ആദ്യം മാതാപിതാക്കളോട് ചോദിക്കുക.', 'चेहरे की साफ़ फ़ोटो। बच्चे की हो तो पहले माता-पिता से पूछें।', 'ಮುಖ ಸ್ಪಷ್ಟವಾಗಿರುವ ಫೋಟೋ. ಮಗುವಿನದಾದರೆ ಮೊದಲು ತಂದೆ-ತಾಯಿಯನ್ನು ಕೇಳಿ.'],
    'Choose a photo': ['ഫോട്ടോ തിരഞ്ഞെടുക്കൂ', 'फ़ोटो चुनें', 'ಫೋಟೋ ಆರಿಸಿ'],
    'Only the admin sees the number. For grown-ups only.': ['നമ്പർ അഡ്മിൻ മാത്രമേ കാണൂ. മുതിർന്നവരുടേത് മാത്രം.', 'नंबर सिर्फ़ एडमिन देखते हैं। केवल बड़ों का।', 'ಸಂಖ್ಯೆಯನ್ನು ಅಡ್ಮಿನ್ ಮಾತ್ರ ನೋಡುತ್ತಾರೆ. ದೊಡ್ಡವರದ್ದು ಮಾತ್ರ.'],
    'Town or village': ['പട്ടണം അല്ലെങ്കിൽ ഗ്രാമം', 'शहर या गाँव', 'ಊರು ಅಥವಾ ಹಳ್ಳಿ'],
    'Name, if it is written wrong': ['പേര് തെറ്റാണെങ്കിൽ തിരുത്തുക', 'नाम, अगर ग़लत लिखा हो', 'ಹೆಸರು, ತಪ್ಪಾಗಿದ್ದರೆ'],
    'Birthdays of the children': ['മക്കളുടെ ജന്മദിനങ്ങൾ', 'बच्चों के जन्मदिन', 'ಮಕ್ಕಳ ಹುಟ್ಟುಹಬ್ಬಗಳು'],
    'each': ['വീതം', 'हर एक', 'ತಲಾ'],
    'Who are you?': ['നിങ്ങൾ ആരാണ്?', 'आप कौन हैं?', 'ನೀವು ಯಾರು?'],
    'I am {n}': ['ഞാൻ {n} ആണ്', 'मैं {n} हूँ', 'ನಾನು {n}'],
    'I am a relative': ['ഞാൻ ഒരു ബന്ധുവാണ്', 'मैं रिश्तेदार हूँ', 'ನಾನು ಸಂಬಂಧಿಕ'],
    'Your name': ['നിങ്ങളുടെ പേര്', 'आपका नाम', 'ನಿಮ್ಮ ಹೆಸರು'],
    'Your mobile number': ['നിങ്ങളുടെ മൊബൈൽ നമ്പർ', 'आपका मोबाइल नंबर', 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ'],
    'Your mobile number, once': ['നിങ്ങളുടെ മൊബൈൽ നമ്പർ, ഒരു തവണ മാത്രം', 'आपका मोबाइल नंबर, सिर्फ़ एक बार', 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ, ಒಮ್ಮೆ ಮಾತ್ರ'],
    'Only the admin sees it, to ask you if something is not clear.': ['അഡ്മിൻ മാത്രമേ ഇത് കാണൂ, സംശയമുണ്ടെങ്കിൽ ചോദിക്കാൻ.', 'सिर्फ़ एडमिन देखते हैं, कुछ साफ़ न हो तो पूछने के लिए।', 'ಅಡ್ಮಿನ್ ಮಾತ್ರ ನೋಡುತ್ತಾರೆ, ಸಂದೇಹವಿದ್ದರೆ ಕೇಳಲು.'],
    'Send': ['അയക്കുക', 'भेजें', 'ಕಳುಹಿಸಿ'],
    'I do not know it. Ask on WhatsApp': ['എനിക്കറിയില്ല. WhatsApp-ൽ ചോദിക്കൂ', 'मुझे पता नहीं। WhatsApp पर पूछें', 'ನನಗೆ ಗೊತ್ತಿಲ್ಲ. WhatsApp ನಲ್ಲಿ ಕೇಳಿ'],
    'Correct something else': ['മറ്റെന്തെങ്കിലും തിരുത്തുക', 'कुछ और ठीक करें', 'ಬೇರೆ ಏನಾದರೂ ಸರಿಪಡಿಸಿ'],
    'Please check the name.': ['പേര് ഒന്ന് നോക്കൂ.', 'कृपया नाम जाँचें।', 'ದಯವಿಟ್ಟು ಹೆಸರನ್ನು ಪರಿಶೀಲಿಸಿ.'],
    'Please check the mobile number.': ['മൊബൈൽ നമ്പർ ഒന്ന് നോക്കൂ.', 'कृपया मोबाइल नंबर जाँचें।', 'ದಯವಿಟ್ಟು ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಪರಿಶೀಲಿಸಿ.'],
    'Fill in at least one detail.': ['ഒരു വിവരമെങ്കിലും പൂരിപ്പിക്കുക.', 'कम से कम एक जानकारी भरें।', 'ಕನಿಷ್ಠ ಒಂದು ವಿವರ ತುಂಬಿ.'],
    'Please type your name.': ['നിങ്ങളുടെ പേര് എഴുതുക.', 'कृपया अपना नाम लिखें।', 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರು ಬರೆಯಿರಿ.'],
    'Please type your mobile number.': ['നിങ്ങളുടെ മൊബൈൽ നമ്പർ എഴുതുക.', 'कृपया अपना मोबाइल नंबर लिखें।', 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಬರೆಯಿರಿ.'],
    'Thank you!': ['നന്ദി!', 'धन्यवाद!', 'ಧನ್ಯವಾದಗಳು!'],
    'The admin checks it, then everybody can see it.': ['അഡ്മിൻ നോക്കിയ ശേഷം എല്ലാവർക്കും കാണാം.', 'एडमिन जाँचेंगे, फिर सब देख सकेंगे।', 'ಅಡ್ಮಿನ್ ನೋಡಿದ ನಂತರ ಎಲ್ಲರೂ ನೋಡಬಹುದು.'],
    'points after the admin has approved it': ['പോയിന്റ്, അഡ്മിൻ അംഗീകരിച്ച ശേഷം', 'अंक, एडमिन की मंज़ूरी के बाद', 'ಅಂಕ, ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಿದ ನಂತರ'],
    'Next task': ['അടുത്ത ജോലി', 'अगला काम', 'ಮುಂದಿನ ಕೆಲಸ'],
    'See the family': ['കുടുംബത്തെ കാണൂ', 'परिवार देखें', 'ಕುಟುಂಬ ನೋಡಿ'],
    'Somebody else knows more? Send them the link': ['മറ്റാർക്കെങ്കിലും കൂടുതൽ അറിയാമോ? ലിങ്ക് അയക്കൂ', 'किसी और को ज़्यादा पता है? उन्हें लिंक भेजें', 'ಬೇರೆಯವರಿಗೆ ಹೆಚ್ಚು ಗೊತ್ತೇ? ಲಿಂಕ್ ಕಳುಹಿಸಿ'],
    'Missing details filled': ['ഇല്ലാത്ത വിവരങ്ങൾ ചേർത്തത്', 'भरी गई बाकी जानकारी', 'ತುಂಬಿದ ವಿವರಗಳು']
  };
  (function reg(n) { if (B() && B().addWords) B().addWords(WORDS); else if (n) setTimeout(function () { reg(n - 1); }, 100); })(100);
})();
