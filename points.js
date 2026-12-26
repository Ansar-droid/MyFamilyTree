/* RootMap · points fly into the wallet (Ansar, Dec 26) · tag RM_FLY · window.RMPoints
 * "Users are confused on how points and rewards are added": as soon as something is saved, a coin flies from the finger into the wallet, with the picture of what was done.
 * Three things that must never look the same:  ⭐ points = place in the family list · 📣 weekly score = decides the money · ₹ money = comes on Monday.
 * Immediate and true: the amounts come from the settings (RMStreak.data().pts, .cap) and a number is shown at once only when today's limits are known (streakMe gives td.to, td.edit ...).
 * It is kept in F.l until the script has counted it; then only the rest is shown, never the same points twice. What is not certain waits for the script.
 * What needs the admin goes to the ⏳ and moves into the wallet after the yes, also when that happened while the person was away.
 * Only for influencers (RMWeek.sees()), not with "Hide points", never over the wheel, the family film or a field that is being typed in; under another pop-up; while a screen is open only one thin line above it that lets taps through.
 * Hooks in streaks.js, weekly.js, rewards.js: tools/apply-points-fly.py. */
(function () {
  'use strict';
  var KL = 'rm_points_v1', KC = 'rm_points_cap_v1', NEW = 6, F = { l: null, q: null, el: null, t: 0, iv: 0, time: 0, tap: null, n: 0 };
  var B = function () { return window.RM_BRIDGE; }, R = function () { return window.RMStreak; }, W = function () { return window.RMWeek; };
  function $(s, e) { return (e || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function nf(n) { return (Number(n) || 0).toLocaleString('en-IN'); }
  function rs(n) { return '₹' + nf(n); }
  function today() { return new Date(Date.now() + 19800000).toISOString().slice(0, 10); } // India
  function still() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function vis(s) { var e = $(s); return !!(e && !e.classList.contains('hidden') && e.getClientRects().length); }
  function on() { return !!(B() && B().ready() && R() && R().data && W() && W().sees() && !R().quiet()); }
  function D() { return R().data(); }
  function me() { var d = D(), id = B().meId(); return d && d.on && d.me && d.me.id === id ? d.me : null; }
  function P(id) { return (B().S.byId || {})[id]; }
  function cat(k) { var c = R().cat.filter(function (x) { return x[0] === k; })[0] || [k, '⭐', 'Points']; return k === 'edit' ? [k, '✏️', c[2]] : c; }
  function sum(l) { return l.reduce(function (a, x) { return a + x.n; }, 0); }

  /* ------------------------------ pictures ------------------------------ */
  var ART = {
    coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#e0a100"/><circle cx="12" cy="12" r="9" fill="#ffd43b"/><path d="M12 5.8l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill="#b36b00"/></svg>',
    rupee: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#1b6e33"/><circle cx="12" cy="12" r="9" fill="#2f9e4f"/><path d="M8 7h8M8 10.2h8M8 7h2.6c4.3 0 4.3 6.4 0 6.4H8l5.6 5" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    wallet: '<svg viewBox="0 0 56 48" aria-hidden="true"><path d="M8 12L38 3q4-1 5 3l2 8z" fill="#9775fa"/><rect x="3" y="11" width="50" height="34" rx="7" fill="#5f3dc4"/><path d="M3 18a7 7 0 0 1 7-7h36a7 7 0 0 1 7 7z" fill="#7048e8"/><rect x="35" y="22" width="21" height="13" rx="6" fill="#ffd43b"/><circle cx="42" cy="28.5" r="2.6" fill="#5f3dc4"/></svg>'
  };
  function art(k) { return '<span class="pf-a pf-a-' + k + '">' + (ART[k] || '') + '</span>'; }

  /* ------------------------------ what was animated already but is not in the numbers of the script yet ------------------------------ */
  function led() { if (!F.l) F.l = lsGet(KL, []); var id = B().meId(), t = Date.now() - 864e5; F.l = F.l.filter(function (x) { return x.me === id && x.at > t; }); return F.l; }
  function keep() { lsSet(KL, F.l || []); }
  function week() { var m = me(); return m ? m.w + sum(led().filter(function (x) { return !x.w; })) : 0; }
  function waits() { var m = me(); return m ? (m.wait || 0) + sum(led().filter(function (x) { return x.w; })) : 0; }

  /* ------------------------------ something was saved: what does it give? ------------------------------ */
  /** index.html calls this through RMStreak.onApi after each saved request. Returns true when the script should be asked quickly. */
  function act(b, r) {
    var m = on() && me(); if (!m) return false;
    var d = D(), p = d.pts || {}, C = d.cap, td = m.td || {}, a = b.action, out = [], L = led(), id = m.id;
    if (!C || d.today !== today() || !td.to) return true; // an old script, or the numbers of yesterday: no guessing
    var cnt = function (c) { return L.filter(function (x) { return x.k === c; }).length; }, say = function (c, n, o) { if (n > 0) out.push(Object.assign({ c: c, n: n, k: c }, o)); }, full = function (c) { out.push({ c: c, n: 0, x: 'cap', m: C[c] }); };
    var bonus = function (c, h) { var c0 = td.to.length || cnt('chat'), h0 = td.help || L.some(function (x) { return x.h; }); if (!(c0 && h0) && (c0 || c) && (h0 || h)) say('all3', p.all3); };
    if (a === 'sendMessage') {
      var to = String(b.to || ''); if (!to || td.to.indexOf(to) !== -1 || L.some(function (x) { return x.to === to; })) return false;
      if (td.to.length + cnt('chat') >= C.chat) full('chat'); else { bonus(1, 0); say('chat', p.chat, { to: to }); }
    } else if (a === 'submitMemory') {
      if (!r || r.status !== 'approved' || !b.memory || b.memory.uploader_id !== id) return true;
      if ((td.mem || 0) + cnt('memory') >= C.memory) full('memory'); else { bonus(0, 1); say('memory', p.memory, { h: 1 }); }
    } else if (a === 'addComment') {
      if (!b.comment || b.comment.author_id !== id) return true;
      if ((td.com || 0) + cnt('comment') >= C.comment) full('comment'); else say('comment', p.comment);
    } else if (a === 'pollVote') {
      if (!m.pv || !(b.answers || []).length) return true;
      if (m.pv.indexOf(b.id) !== -1 || L.some(function (x) { return x.to === b.id; })) return false;
      if ((td.poll || 0) + cnt('poll') >= C.poll) full('poll'); else say('poll', p.poll, { to: b.id });
    } else if (a === 'streakTry') {
      if (!r || !r.saved) return false; say('try', p['try'] + (m.tried.length && m.tried.length % 5 === 0 ? p.try5 : 0));
    } else if (a === 'submitStory') say('story', p.story, { w: 1 });
    else if (a === 'submitRequest') {
      var q = b.request || {}, x = q.person || {}, t = P(q.target_id); if (!r || (r.autoApproved && q.type !== 'edit_person') || /^via:/.test((q.submitter || {}).relation || '')) return true;
      if (q.type === 'add_person') { if (x.placeholder === 'YES') return false; bonus(0, 1); say('add', p.add, { w: 1, h: 1 }); }
      else if (q.type === 'edit_person') {
        if (!t) return true;
        var link = /^(father_|mother_|spouses_done|kids_done|siblings_done|phone_public)/, all = Object.keys(x), own = all.filter(function (k) { return !link.test(k); }), w = r.autoApproved ? 0 : 1; // the admin's own change counts at once
        var ch = own.filter(function (k) { return String(x[k] || '') !== String(t[k] || ''); }), more = q.photo_data || (q.spouse && q.spouse.id);
        if (!ch.length && !more && (!own.length || own.length < all.length)) return true; // the page shows the change already: only the script knows what was new
        bonus(0, 1);
        if ((td.edit || 0) + cnt('edit') >= C.edit) full('edit'); else say('edit', p.edit, { w: w, h: 1 });
        var g = W().live() && W().plan().gp, gn = 0; // RM_GAP: extra points for a detail that was empty. The website does not know who has a number, and for the admin the page is changed already: those come from the script
        if (g && w && !B().isPh(t)) { if (q.photo_data && !/^https:/i.test(t.photo_url || '')) gn += g[1]; if (/^\d{4}-\d{2}-\d{2}$/.test(x.birth_date || '') && !/^\d{4}-\d{2}-\d{2}$/.test(t.birth_date || '') && !B().isDeceased(t)) gn += g[2]; if (String(x.place || '').trim() && !t.place) gn += g[3]; }
        say('gap', gn, { w: 1 });
        if (g && (x.phone || !w)) { put(out, id); return true; }
      } else return false;
    } else return true;
    put(out, id); return false;
  }
  function put(out, id) {
    var c = lsGet(KC, {}); if (c.d !== today()) c = { d: today(), s: {} };
    out = out.filter(function (x) { if (x.x !== 'cap') return true; if (c.s[x.c] && /^(chat|comment)$/.test(x.c)) return false; c.s[x.c] = 1; lsSet(KC, c); return true; }); // "5 of 5 for today": for chats and comments once a day, else each time, so that nobody wonders
    if (!out.length) return; out.forEach(function (x) { if (!x.x) { x.at = Date.now(); x.me = id; led().push(x); } }); keep(); show(out);
  }

  /* ------------------------------ the script has counted ------------------------------ */
  /** a = the numbers before, d = the new answer. Returns false when the old card of streaks.js should do it (old script). */
  function got(a, d, away) {
    if (!d.cap || !d.me || !d.me.wl || !B() || !W()) return false;
    if (!on()) { F.l = []; keep(); return true; }
    var m = d.me, L = led(), from = Date.now() - ((d.now || 0) - (d.t0 || 0)) - 2500, out = [], again = false; // what was saved before "from" is surely in this count
    var o = a && a.me || null, keys = {}, ow = (o && o.wl) || {}, oc = (o && o.c) || {}, yes = {};
    if (!o) { F.l = L.filter(function (x) { return x.at > from; }); keep(); return true; }
    [oc, m.c, ow, m.wl].forEach(function (z) { Object.keys(z || {}).forEach(function (k) { keys[k] = 1; }); }); L.forEach(function (x) { keys[x.c] = 1; }); delete keys.visit; delete keys.streak;
    var use = function (k, w, n) { // n of the new points were shown already
      var mine = L.filter(function (x) { return x.c === k && !!x.w === w; }), rest = n; mine.forEach(function (x) { var y = Math.min(rest, x.n); if (rest > 0) { x.n -= y; rest -= y; } });
      var open = mine.filter(function (x) { return x.n > 0; }), old = open.filter(function (x) { return x.at <= from; }); if (open.length > old.length) again = true;
      old.forEach(function (x) { x.n = 0; }); return { more: Math.max(0, rest), less: old.length };
    };
    Object.keys(keys).forEach(function (k) {
      var up = Math.max(0, (m.c[k] || 0) - (oc[k] || 0)); if (k === 'time') { F.time += up; return; }
      var wk = k === 'inlaw' ? 'add' : k, u = use(k, false, up); // approved = fewer wait now, and the points are there
      if (u.more) { var ok = /^(add|inlaw|edit|gap|story|order)$/.test(k) && (ow[wk] || 0) > 0 && (m.wl[wk] || 0) < (ow[wk] || 0) + sum(L.filter(function (x) { return x.c === wk && x.w; })); out.push({ c: k, n: u.more, ok: ok }); if (ok) yes[wk] = (yes[wk] || 0) + (k === 'inlaw' && d.pts.inlaw ? u.more / d.pts.inlaw * d.pts.add : u.more); }
      else if (u.less) out.push({ c: k, n: 0, x: 'was' });
    });
    Object.keys(keys).forEach(function (k) { if (k === 'inlaw') return; var u = use(k, true, Math.max(0, (m.wl[k] || 0) - (ow[k] || 0) + (yes[k] || 0))); if (u.more >= 1) out.push({ c: k, n: Math.round(u.more), w: 1 }); });
    F.l = L.filter(function (x) { return x.n > 0; }); keep();
    if (out.length && F.time) { out.push({ c: 'time', n: F.time }); F.time = 0; }
    if (out.length) show(out, away); if (again) R().soon(6000);
    paint(); return true;
  }
  /** weekly.js: the weekly score went up. */
  function score(a, b, d) {
    if (!on() || !d.live || !a || !b || a.id !== b.id || !(b.n > a.n)) return;
    var q = F.q = F.q || { l: [] }; q.s = { a: q.s ? q.s.a : a.n, b: b.n, adm: b.adm }; F.q.at = Date.now(); run();
  }

  /* ------------------------------ on the screen ------------------------------ */
  function join(l, add) { add.forEach(function (x) { var y = l.filter(function (z) { return z.c === x.c && !!z.w === !!x.w && !!z.ok === !!x.ok && z.x === x.x; })[0]; if (y) y.n += x.n; else l.push({ c: x.c, n: x.n, w: x.w, ok: x.ok, x: x.x, m: x.m }); }); return l; }
  function show(l, away) { var q = F.q = F.q || { l: [] }; join(q.l, l); if (away) q.away = 1; q.at = Date.now(); run(); }
  function run() { clearInterval(F.iv); if (!go()) F.iv = setInterval(function () { if (go()) clearInterval(F.iv); }, 400); }
  function free() {
    if (document.hidden || vis('#loading') || $('.sp-ov, .crop-ov, .hm-intro') || B().playing() || (window.RMSpin && window.RMSpin.isOpen && window.RMSpin.isOpen()) || !R().dayDone()) return false;
    var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.getBoundingClientRect().top < 90) return false; // the field being typed in is right there
    return true;
  }
  function go() {
    if (!F.q) return true; if (!on() || !me()) { F.q = null; return true; }
    if (Date.now() - F.q.at < 120 || !free()) return false; // several saves in a row: one animation
    var q = F.q; F.q = null; if ($('#pfWal')) { paint(); }
    draw(q); return true;
  }
  /** Several lines joined, so that many saves do not fill the phone. */
  function capText(x) { return x.m ? tf('{n} of {n} for today. More tomorrow', { n: x.m }) : tr('All points for today collected'); }
  function line(x) {
    var c = cat(x.c), t = tr(x.c === 'try' ? 'You opened something new' : c[2]), s = x.x === 'cap' ? capText(x) : x.x === 'was' ? tr('Counted already') + ' ✓' : x.w ? tr('When the admin says yes') : x.ok ? tr('The admin said yes') : '';
    return '<div class="pf-l' + (x.w ? ' w' : x.ok ? ' ok' : '') + '"><i>' + c[1] + '</i><span>' + esc(t) + (s ? '<small>' + (x.w ? '⏳ ' : x.ok ? '✅ ' : '') + esc(s) + '</small>' : '') + '</span>' + (x.n ? '<b>+' + nf(x.n) + art('coin') + '</b>' : '') + '</div>';
  }
  function scoreHtml(s) {
    var d = W().plan(), v = d.levels, nx = v.filter(function (l) { return s.b < l[0]; })[0], hit = v.filter(function (l) { return s.a < l[0] && s.b >= l[0]; }).pop(), top = nx ? nx[0] : d.top;
    return '<div class="pf-s"><i>📣</i><span><b>' + esc(tr('Weekly score')) + ' ' + nf(s.b) + '</b><em class="pf-bar"><i style="width:' + Math.min(100, Math.round(s.a * 100 / top)) + '%" data-to="' + Math.min(100, Math.round(s.b * 100 / top)) + '"></i></em>' +
      (s.adm ? '<small>' + esc(tr('No payment for admin.')) + '</small>' : hit && hit[1] ? '<small class="g">🎉 ' + esc(tf('{a} reached! It comes on Monday, after the check.', { a: rs(hit[1]) })) + '</small>' : '') + '</span><strong>' + (nx ? nf(nx[0]) + ' = ' + (nx[1] && !s.adm ? art('rupee') + rs(nx[1]) : art('coin') + nf(nx[2])) : '🏆') + '</strong></div>';
  }
  function draw(q) {
    css(); var small = vis('#sheet') || (document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)), old = F.el, was = old && old._q, to = week(), wt = waits();
    var fresh = q.l.slice(), add = sum(fresh.filter(function (x) { return !x.w; })), wadd = sum(fresh.filter(function (x) { return x.w; })), yes = fresh.some(function (x) { return x.ok; });
    if (was) { q.l = join(was.l, q.l); q.s = q.s ? { a: was.s ? was.s.a : q.s.a, b: q.s.b, adm: q.s.adm } : was.s; q.away = q.away || was.away; }
    var from = old && F.n <= to ? F.n : Math.max(0, to - add), all = q.l, more = all.length - NEW, x = document.createElement('div'), sum1 = sum(all.filter(function (y) { return !y.w; })), sum2 = sum(all.filter(function (y) { return y.w; }));
    x.className = 'pf no-tr' + (small ? ' mini' : '') + (old ? ' in' : ''); x.setAttribute('role', 'status'); x._q = q;
    if (small) x.innerHTML = '<span class="pf-w">' + ART.wallet + '</span><span class="pf-mi">' + all.slice(0, 3).map(function (y) { return cat(y.c)[1]; }).join('') + (q.s && !all.length ? '📣' : '') + '</span><span class="pf-mt">' +
      (sum1 ? '<b>+' + nf(sum1) + '</b>' + art('coin') : '') + (sum2 ? '<em class="pf-wt">⏳ +' + nf(sum2) + '</em>' : '') + (!sum1 && !sum2 ? (q.s ? '<b class="pf-up">↑ ' + nf(q.s.b) + '</b>' : esc(all[0] ? capText(all[0]) : '')) : '') + '</span>' + (sum1 ? '<b class="pf-n">' + nf(from) + '</b>' : '');
    else x.innerHTML = '<button type="button" class="pf-x" aria-label="' + esc(tr('Close')) + '">✕</button><div class="pf-h"><span class="pf-w">' + ART.wallet + '</span><span class="pf-t"><b class="pf-n">' + nf(from) + '</b>' + art('coin') + '<small>' + esc(tr('points this week')) + '</small></span>' + (wt || sum2 ? '<span class="pf-wt" title="' + esc(tr('When the admin says yes')) + '">⏳ <b>' + nf(wt) + '</b></span>' : '') + '</div>' +
      (q.away ? '<p class="pf-aw">👋 ' + esc(tr('Since your last visit')) + '</p>' : '') + all.slice(0, more > 0 ? NEW - 1 : NEW).map(line).join('') + (more > 0 ? '<div class="pf-l"><i>➕</i><span>' + esc(tf('{n} more', { n: more + 1 })) + '</span></div>' : '') + (q.s ? scoreHtml(q.s) : '');
    if (old) old.remove(); var bar = vis('#chatPop') ? $('#chatPop') : $('#upBar'); if (bar) x.style.top = Math.round(bar.getBoundingClientRect().bottom + 6) + 'px';
    document.body.appendChild(x); F.el = x; F.n = to;
    x.onclick = function (e) { if (small) return; var shut = e.target.closest('.pf-x'); off(); if (!shut) { var b = document.createElement('button'); b.setAttribute('data-er-mine', ''); b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); } };
    clearTimeout(F.t); F.t = setTimeout(off, (small ? 4500 : 5200) + (q.away || q.s ? 2500 : 0) + Math.min(3, all.length) * 400);
    var calmly = still() || !x.animate, n = $('.pf-n', x), wal = $('.pf-w', x), hold = $('.pf-wt', x);
    if (add && n) setTimeout(function () { count(n, from, to); if (!calmly) wal.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22) rotate(-6deg)' }, { transform: 'scale(1)' }], { duration: 380, iterations: 2 }); }, calmly ? 0 : 950);
    var br = $('.pf-bar i', x); if (br) setTimeout(function () { br.style.width = br.getAttribute('data-to') + '%'; }, calmly ? 0 : 900);
    if (!calmly) setTimeout(function () { if (!x.isConnected) return; if (add) coins(yes && hold ? hold : null, wal, Math.min(6, Math.max(2, Math.ceil(add / 4))), 0); if (wadd && hold) coins(null, hold, Math.min(4, Math.max(2, Math.ceil(wadd / 10))), 1); }, 260);
  }
  function off() { clearTimeout(F.t); var x = F.el; F.el = null; if (x) { x.classList.add('out'); setTimeout(function () { x.remove(); }, 260); } }
  function count(el, a, b) { if (still() || a >= b) { el.textContent = nf(b); return; } var t0 = Date.now(), iv = setInterval(function () { var k = Math.min(1, (Date.now() - t0) / 700); el.textContent = nf(Math.round(a + (b - a) * k)); if (k >= 1 || !el.isConnected) clearInterval(iv); }, 40); }
  /** Coins from the finger (or from the ⏳) into the wallet. Only transform and opacity move: light on a cheap phone. */
  function coins(src, dst, n, gray) {
    var t = dst.getBoundingClientRect(), s = src && src.getBoundingClientRect(), p = s ? { x: s.left + s.width / 2, y: s.top + s.height / 2 } : F.tap && Date.now() - F.tap.at < 12000 ? F.tap : { x: innerWidth / 2, y: innerHeight * 0.72 }, tx = t.left + t.width / 2, ty = t.top + t.height / 2;
    for (var i = 0; i < n; i++) (function (i) {
      var c = document.createElement('span'); c.className = 'pf-c' + (gray ? ' g' : ''); c.innerHTML = ART.coin; document.body.appendChild(c);
      var sx = p.x + (i % 2 ? 1 : -1) * i * 7, mx = (sx + tx) / 2 + (i % 2 ? 40 : -40), my = Math.min(p.y, ty) + Math.abs(p.y - ty) * 0.45, m = function (x, y, z) { return 'translate(' + Math.round(x - 14) + 'px,' + Math.round(y - 14) + 'px) scale(' + z + ')'; };
      var a = c.animate([{ transform: m(sx, p.y, 0.4), opacity: 0 }, { transform: m(sx, p.y - 26, 1.15), opacity: 1, offset: 0.2 }, { transform: m(mx, my, 1), opacity: 1, offset: 0.6 }, { transform: m(tx, ty, 0.55), opacity: 1, offset: 0.97 }, { transform: m(tx, ty, 0.4), opacity: 0 }], { duration: 760, delay: i * 80, easing: 'ease-in-out', fill: 'both' });
      a.onfinish = a.oncancel = function () { c.remove(); }; setTimeout(function () { c.remove(); }, 2500);
    })(i);
  }
  document.addEventListener('pointerdown', function (e) { F.tap = { x: e.clientX, y: e.clientY, at: Date.now() }; }, { capture: true, passive: true });

  /* ------------------------------ top of My wallet: three pictures, then what came in ------------------------------ */
  function wallet() { return on() && me() ? (css(), '<div id="pfWal" class="no-tr">' + inner() + '</div>') : ''; }
  function paint() { var h = $('#pfWal'); if (h && on() && me()) { var o = $('details', h); o = o && o.open; h.innerHTML = inner(); if (o && $('details', h)) $('details', h).open = true; } }
  function inner() {
    var m = me(), d = W().plan(), s = d.me && d.me.id === m.id ? d.me : null, nx = s && d.levels.filter(function (l) { return s.n < l[0]; })[0], L = led(), wl = Object.assign({}, m.wl || {});
    L.forEach(function (x) { if (x.w) wl[x.c] = (wl[x.c] || 0) + x.n; });
    var row = function (k, n, w) { var c = cat(k); return '<div class="pf-l' + (w ? ' w' : '') + '"><i>' + c[1] + '</i><span>' + esc(tr(k === 'try' ? 'You opened something new' : c[2])) + '</span><b>+' + nf(n) + art('coin') + '</b></div>'; };
    var dayN = function (v) { var n = Math.round((Date.parse(today()) - Date.parse(v)) / 864e5); return n === 0 ? tr('Today') : n === 1 ? tr('Yesterday') : new Date(v + 'T12:00:00Z').toLocaleDateString(({ ml: 'ml-IN', hi: 'hi-IN', kn: 'kn-IN' })[B().lang()] || 'en-IN', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }); };
    var days = (m.lg || []).map(function (x) { return [x[0], Object.assign({}, x[1])]; }); L.forEach(function (x) { if (x.w) return; if (!days[0] || days[0][0] !== today()) days.unshift([today(), {}]); days[0][1][x.c] = (days[0][1][x.c] || 0) + x.n; });
    var block = function (x) { var k = Object.keys(x[1]).filter(function (c) { return x[1][c] > 0; }).sort(function (a, b) { return x[1][b] - x[1][a]; }); return k.length ? '<h4>' + esc(dayN(x[0])) + '<b>+' + nf(k.reduce(function (a, c) { return a + x[1][c]; }, 0)) + '</b></h4>' + k.map(function (c) { return row(c, x[1][c]); }).join('') : ''; };
    var wk = Object.keys(wl).filter(function (k) { return wl[k] > 0; }), pct = s ? Math.min(100, Math.round(s.n * 100 / (nx ? nx[0] : d.top))) : 0, old = days.slice(1).map(block).join('');
    return '<div class="pf-map"><button type="button" class="pf-bx" data-streak-open="week">' + art('coin') + '<b>' + nf(week()) + '</b><small>' + esc(tr('points this week')) + '</small><u>➜</u><i>🏆</i><b>' + (m.rw ? '#' + m.rw : '') + '</b><small>' + esc(tr('my place in the family')) + '</small></button>' +
      (d.inf ? '<button type="button" class="pf-bx m" data-wk="how"><i>📣</i><b>' + nf(s ? s.n : 0) + '</b><small>' + esc(tr('Weekly score')) + '</small><u>➜</u>' + art('rupee') + '<b>' + (s && s.adm ? '–' : nx ? (nx[1] ? rs(nx[1]) : '+' + nx[2]) : rs(d.levels[d.levels.length - 1][1])) + '</b><small>' + esc(!d.live ? tr('Starts on Monday') : s && s.adm ? tr('No payment for admin.') : nx ? tf('at score {n}, paid on Monday', { n: nx[0] }) : tr('paid on Monday')) + '</small><em class="pf-bar"><i style="width:' + pct + '%"></i></em></button>' : '') + '</div>' +
      (wk.length ? '<div class="pf-wk"><h4>⏳ ' + esc(tr('When the admin says yes')) + '</h4>' + wk.map(function (k) { return row(k, wl[k], 1); }).join('') + '</div>' : '') +
      (days[0] ? block(days[0]) : '') + (old ? '<details><summary>' + esc(tr('Days before')) + '</summary>' + old + '</details>' : '') +
      '<button type="button" class="btn ok pf-go" data-streak-open="how">⭐ ' + esc(tr('Get more points')) + '</button><h3 class="pf-mh">' + art('rupee') + esc(tr('My money')) + '</h3>';
  }

  function css() {
    if ($('#pfCss')) return; var s = document.createElement('style'); s.id = 'pfCss'; B().addWords(WORDS);
    s.textContent = [
      '.pf-a{display:inline-block;width:1.15em;height:1.15em;vertical-align:-.2em;flex:none}.pf-a svg,.pf-c svg,.pf-w svg{width:100%;height:100%;display:block}',
      '.pf{position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top));transform:translateX(-50%);z-index:66;box-sizing:border-box;width:min(400px,calc(100vw - 16px));background:#fff;color:#1f2937;border:2px solid #7048e8;border-radius:18px;box-shadow:0 10px 30px rgba(0,0,0,.3);padding:10px 12px;cursor:pointer;animation:pfIn .25s ease-out}.pf.in{animation:none}.pf.out{opacity:0;transition:opacity .25s}@keyframes pfIn{from{transform:translate(-50%,-30px);opacity:0}to{transform:translate(-50%,0);opacity:1}}',
      '.pf-h{display:flex;align-items:center;gap:10px;padding-right:38px;min-height:44px}.pf-w{flex:none;width:50px;height:43px}.pf-t{flex:1;min-width:0;font-size:22px;line-height:1.1}.pf-t .pf-n{font-size:27px;margin-right:5px}.pf-t small{display:block;font-size:13px;color:#4b5563;margin-top:2px}.pf-wt{flex:none;font-style:normal;background:#eef0f4;color:#4b5563;border:1.5px dashed #8b95a5;border-radius:999px;padding:4px 10px;font-size:15px;white-space:nowrap}',
      '.pf-x{position:absolute;right:2px;top:2px;width:44px;height:44px;border:0;background:none;font-size:16px;color:#4b5563;cursor:pointer}.pf-aw{margin:6px 0 0;font-size:14px;color:#4b5563}',
      '.pf-l{display:flex;align-items:center;gap:10px;margin-top:7px;padding:6px 10px;border-radius:12px;background:#fff7dc;font-size:15.5px;line-height:1.25}.pf-l>i{font-style:normal;font-size:23px;width:30px;text-align:center;flex:none}.pf-l>span:not(.pf-a){flex:1;min-width:0;overflow-wrap:anywhere}.pf-l small{display:block;font-size:13px;color:#4b5563}.pf-l>b{flex:none;font-size:19px;color:#8a4a00;white-space:nowrap}.pf-l>b .pf-a{margin-left:3px}.pf-l.w{background:#f3f4f7;outline:1.5px dashed #aab2bf;outline-offset:-1.5px}.pf-l.w>b{color:#5b6472}.pf-l.w>b .pf-a{filter:grayscale(1);opacity:.75}.pf-l.ok{background:#e6f7ea}.pf-l.ok>b{color:#1b6e33}',
      '.pf-s{display:flex;align-items:center;gap:10px;margin-top:7px;padding:8px 10px;border-radius:12px;background:#e8f3ff;font-size:15px}.pf-s>i{font-style:normal;font-size:23px;width:30px;text-align:center}.pf-s>span:not(.pf-a){flex:1;min-width:0}.pf-s small{display:block;font-size:13px;color:#374151;margin-top:3px}.pf-s small.g{color:#1b6e33;font-weight:700}.pf-s strong{flex:none;font-size:14.5px;white-space:nowrap}.pf-s strong .pf-a{margin-right:3px}.pf-bar{display:block;height:8px;border-radius:5px;background:#cfd8e3;overflow:hidden;margin-top:4px}.pf-bar i{display:block;height:100%;border-radius:5px;background:#2f9e4f;transition:width .8s ease-out}',
      '.pf.mini{display:flex;align-items:center;gap:8px;width:auto;max-width:calc(100vw - 110px);padding:4px 12px 4px 8px;border-radius:999px;pointer-events:none;white-space:nowrap}.pf.mini .pf-w{width:30px;height:26px}.pf-mi{font-size:19px}.pf-mt{font-size:16px;overflow:hidden;text-overflow:ellipsis}.pf.mini .pf-mt>b{color:#8a4a00;font-size:18px;margin-right:3px}.pf.mini .pf-wt{padding:1px 8px;margin-left:5px}.pf.mini>.pf-n{border-left:1px solid #d1d5db;padding-left:8px;font-size:16px}',
      '@media(min-width:760px){.pf.mini{padding:8px 20px 8px 14px}.pf.mini .pf-w{width:42px;height:36px}.pf-mi{font-size:25px}.pf-mt,.pf.mini>.pf-n{font-size:20px}.pf.mini .pf-mt>b{font-size:23px}}',
      '.pf-c{position:fixed;left:0;top:0;width:28px;height:28px;z-index:67;pointer-events:none;will-change:transform}.pf-c.g{filter:grayscale(1)}',
      '.pf-map{display:grid;gap:8px;margin-bottom:10px}.pf-bx{display:grid;grid-template-columns:34px minmax(0,1fr) 22px 34px minmax(0,1fr);align-items:center;column-gap:8px;width:100%;box-sizing:border-box;border:2px solid #f2c94c;background:#fffaf0;border-radius:16px;padding:11px 12px;font:inherit;color:#1f2937;text-align:left;cursor:pointer}.pf-bx>i{font-style:normal;font-size:27px;line-height:1;text-align:center}.pf-bx>.pf-a{width:32px;height:32px}.pf-bx>b{font-size:23px;line-height:1.1}.pf-bx>u{text-decoration:none;font-size:20px;color:#5b6472;grid-row:1/3}.pf-bx>small{font-size:13px;color:#4b5563;line-height:1.25}',
      '.pf-bx>:nth-child(1){grid-area:1/1/3/2}.pf-bx>:nth-child(2){grid-area:1/2}.pf-bx>:nth-child(3){grid-area:2/2}.pf-bx>:nth-child(4){grid-area:1/3/3/4}.pf-bx>:nth-child(5){grid-area:1/4/3/5}.pf-bx>:nth-child(6){grid-area:1/5}.pf-bx>:nth-child(7){grid-area:2/5}.pf-bx>.pf-bar{grid-area:3/1/4/6;margin-top:8px}.pf-bx.m{border-color:#2f9e4f;background:#f1fbf3}',
      '#pfWal h4{display:flex;justify-content:space-between;margin:14px 0 0;font-size:15.5px}#pfWal details{margin-top:10px}#pfWal summary{min-height:44px;display:flex;align-items:center;color:var(--brand);font-weight:600;cursor:pointer}.pf-go{width:100%;margin-top:12px;min-height:48px}.pf-mh{display:flex;align-items:center;gap:8px;margin:20px 0 10px;padding-top:16px;border-top:1px solid var(--line);font-size:19px}',
      '.sheet:not(.hidden)~.pf:not(.mini){display:none}.pf-ttl .pf-a{width:1.5em;height:1.3em;vertical-align:-.3em;margin-right:4px}',
      '@media (prefers-reduced-motion:reduce){.pf{animation:none}.pf-bar i{transition:none}}'
    ].join('\n'); document.head.appendChild(s);
  }
  var WORDS = {
    'points this week': ['ഈ ആഴ്ചയിലെ പോയിന്റ്', 'इस हफ़्ते के अंक', 'ಈ ವಾರದ ಅಂಕಗಳು'],
    'When the admin says yes': ['അഡ്മിൻ സമ്മതിക്കുമ്പോൾ', 'एडमिन के हाँ कहने पर', 'ಅಡ್ಮಿನ್ ಒಪ್ಪಿದಾಗ'],
    'The admin said yes': ['അഡ്മിൻ സമ്മതിച്ചു', 'एडमिन ने हाँ कहा', 'ಅಡ್ಮಿನ್ ಒಪ್ಪಿದ್ದಾರೆ'],
    'All points for today collected': ['ഇന്നത്തെ പോയിന്റ് മുഴുവൻ കിട്ടി', 'आज के सारे अंक मिल गए', 'ಇಂದಿನ ಎಲ್ಲಾ ಅಂಕಗಳು ಸಿಕ್ಕಿವೆ'],
    '{n} of {n} for today. More tomorrow': ['ഇന്ന് {n}-ൽ {n} ആയി. ഇനി നാളെ', 'आज {n} में से {n} पूरे। अब कल', 'ಇಂದು {n} ರಲ್ಲಿ {n} ಆಯಿತು. ಇನ್ನು ನಾಳೆ'],
    'Counted already': ['നേരത്തെ കൂട്ടിയതാണ്', 'पहले ही गिना जा चुका है', 'ಈಗಾಗಲೇ ಎಣಿಸಲಾಗಿದೆ'],
    'Since your last visit': ['നിങ്ങൾ കഴിഞ്ഞ തവണ വന്നതിനു ശേഷം', 'आपके पिछली बार आने के बाद', 'ನೀವು ಕಳೆದ ಬಾರಿ ಬಂದ ನಂತರ'],
    '{n} more': ['{n} എണ്ണം കൂടി', '{n} और', 'ಇನ್ನೂ {n}'],
    'Weekly score': ['ആഴ്ചയിലെ സ്കോർ', 'हफ़्ते का स्कोर', 'ವಾರದ ಸ್ಕೋರ್'],
    '{a} reached! It comes on Monday, after the check.': ['{a} നേടി! പരിശോധന കഴിഞ്ഞ് തിങ്കളാഴ്ച വരും.', '{a} मिल गए! जाँच के बाद सोमवार को आएँगे।', '{a} ಗಳಿಸಿದ್ದೀರಿ! ಪರಿಶೀಲನೆಯ ನಂತರ ಸೋಮವಾರ ಬರುತ್ತದೆ.'],
    'my place in the family': ['കുടുംബത്തിൽ എന്റെ സ്ഥാനം', 'परिवार में मेरा स्थान', 'ಕುಟುಂಬದಲ್ಲಿ ನನ್ನ ಸ್ಥಾನ'],
    'at score {n}, paid on Monday': ['സ്കോർ {n} ആയാൽ, തിങ്കളാഴ്ച കിട്ടും', 'स्कोर {n} होने पर, सोमवार को मिलेंगे', 'ಸ್ಕೋರ್ {n} ಆದಾಗ, ಸೋಮವಾರ ಸಿಗುತ್ತದೆ'],
    'paid on Monday': ['തിങ്കളാഴ്ച കിട്ടും', 'सोमवार को मिलेंगे', 'ಸೋಮವಾರ ಸಿಗುತ್ತದೆ'],
    'Starts on Monday': ['തിങ്കളാഴ്ച തുടങ്ങും', 'सोमवार से शुरू', 'ಸೋಮವಾರ ಶುರು'],
    'Days before': ['മുൻ ദിവസങ്ങൾ', 'पिछले दिन', 'ಹಿಂದಿನ ದಿನಗಳು'],
    'My money': ['എന്റെ പണം', 'मेरे पैसे', 'ನನ್ನ ಹಣ'],
    'Get more points': ['കൂടുതൽ പോയിന്റ് നേടൂ', 'और अंक पाएँ', 'ಇನ್ನಷ್ಟು ಅಂಕ ಗಳಿಸಿ'],
    'No payment for admin.': ['അഡ്മിന് പണമില്ല.', 'एडमिन को भुगतान नहीं।', 'ಅಡ್ಮಿನ್‌ಗೆ ಪಾವತಿ ಇಲ್ಲ.'],
    'You opened something new': ['പുതിയ ഒന്ന് തുറന്നു', 'आपने कुछ नया खोला', 'ನೀವು ಹೊಸದನ್ನು ತೆರೆದಿರಿ'],
    'Today': ['ഇന്ന്', 'आज', 'ಇಂದು'], 'Yesterday': ['ഇന്നലെ', 'कल', 'ನಿನ್ನೆ'], 'Points': ['പോയിന്റ്', 'अंक', 'ಅಂಕಗಳು']
  };
  window.RMPoints = { act: act, got: got, score: score, wallet: wallet, art: function (k) { return ART[k] || ''; }, pic: function (k) { css(); return art(k); }, on: function () { return !!F.el; }, _f: F, _off: off, _words: WORDS };
})();
