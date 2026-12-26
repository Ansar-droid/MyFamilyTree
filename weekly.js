/* RootMap · Weekly rewards for full profiles · RM_WEEK · Dec 25
 * Home card (levels of the week, my count), "How it works", the list of profiles to complete, the top part of My wallet, the spin for the weekly prize,
 * and Admin > Tools > Weekly rewards (check, settle, settings). The script counts and decides everything: backend/Rewards.gs (spinWeek...).
 * RM_INF: the influencer program (Ansar, Dec 25). With d.inf only relatives who joined earn money: join screen, own link (?by=<person>), my score.
 * Loaded after rewards.js; talks to index.html through window.RM_BRIDGE. If this file is missing, everything else goes on working.
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  var KW = 'rm_week_v1', W = { d: null, me: '', at: 0, busy: false, off: false, find: '', more: 40, ad: null, open: {}, spin: null };
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function rs(n) { return '₹' + (Number(n) || 0).toLocaleString('en-IN'); }
  function P(id) { var S = B().S; return id && S.byId ? S.byId[id] : null; }
  function first(id) { return P(id) ? P(id).name.split(/\s+/)[0] : ''; }
  function av(id) { return '<span class="wk-av">' + (P(id) ? B().avatarInner(P(id)) : '?') + '</span>'; }
  function day(v, n) { var d = new Date(Date.parse(v + 'T00:00:00Z') + (n || 0) * 864e5); return d.toLocaleDateString(({ ml: 'ml-IN', hi: 'hi-IN', kn: 'kn-IN' })[B().lang()] || 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }); }
  function dayE(v, n) { return new Date(Date.parse(v + 'T00:00:00Z') + (n || 0) * 864e5).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }); }

  /* ------------------------------ data ------------------------------ */
  function data() { if (!B()) return null; if (!W.d) { var k = lsGet(KW, null); if (k) { W.d = k.d; W.me = k.me; W.t = k.t; } } return W.d && W.d.on && !W.off ? W.d : null; }
  function mine() { var d = data(), me = B().meId(); return d && me && d.me && d.me.id === me ? d.me : null; }
  /** RM_ONLY (Ansar, Dec 26): rewards, points and streaks are only for a logged-in influencer. Everybody else sees one line that invites them to join, without amounts. */
  function sees() { var d = data(), m = mine(); return !!(d && d.inf && m && m.inf && m.inf.on); }
  /** Do we know already whether the person on this phone is an influencer? */
  function known() { return !B().meId() || !!mine() || W.off || !!(W.d && !W.d.on); }
  /** Joined, left, logged in or out: the other files draw again. */
  function check() {
    var s = sees(); if (s === W.was) return; var first = W.was === undefined; W.was = s; if (first && !s) return;
    setTimeout(function () {
      Array.prototype.forEach.call(document.querySelectorAll('.rf, .rk-plus, .pf, .rk-pop:not(.rp-ask), #spBanner'), function (x) { x.remove(); });
      try { B().renderMeChip(); B().rerenderHome(); } catch (e) { /* not on Home */ }
      if (s && window.RMStreak) window.RMStreak.refresh(); if (s && window.RMSpin && window.RMSpin.refresh) window.RMSpin.refresh().catch(function () { /* next time */ });
    }, 0);
  }
  /* somebody opened an influencer's link: remember it on this phone until they are logged in */
  var KB = 'rm_inf_by_v1';
  (function () { var m = location.search.match(/[?&]by=([\w-]{1,40})/); if (!m) return; try { if (!JSON.parse(localStorage.getItem('ft_member_v1') || '{}').id) lsSet(KB, { by: m[1], at: Date.now() }); } catch (e) { /* private mode */ }
    history.replaceState(null, '', location.pathname + location.search.replace(/([?&])by=[\w-]*&?/, '$1').replace(/[?&]$/, '') + location.hash); })();
  function by() { var k = lsGet(KB, null); return k && k.by && Date.now() - k.at < 30 * 864e5 && B().meId() && k.by !== B().meId() ? k.by : ''; }
  function load(fresh) {
    if (W.busy || W.off || !B()) return Promise.resolve(); W.busy = true;
    var from = by(), o = {}; if (fresh) o.fresh = 1; if (from) o.by = from;
    return B().socialApiSoft('spinWeek', o).then(function (d) { if (from && d.me) lsSet(KB, null); var o = data(), wkOf = function (t) { var n = Math.floor(((t || 0) + 19800000) / 864e5); return n - (n + 3) % 7; }; if (o && window.RMPoints && wkOf(W.t) === wkOf(Date.now())) { var was = o.me; setTimeout(function () { window.RMPoints.score(was, d.me, d); }, 0); } /* RM_FLY */ W.d = d; W.t = Date.now(); W.at = Date.now(); lsSet(KW, { d: d, t: W.t }); paint(); })
      .catch(function (e) { if (/Unknown action/.test(e.message)) { W.off = true; paint(); } W.at = Date.now(); }).then(function () { W.busy = false; });
  }
  function stale() { clearTimeout(W.soon); W.soon = setTimeout(function () { load(true); }, 6000); }
  function left(d) { return Math.max(0, d.left - (Date.now() - (W.t || Date.now()))); }
  function leftText(d) { var h = left(d) / 36e5; return h >= 48 ? tf('{n} days left', { n: Math.floor(h / 24) }) : h >= 1 ? tf('{n} hours left', { n: Math.floor(h) }) : tr('Last hour'); }
  function level(d, n) { var r = null; d.levels.forEach(function (l) { if (n >= l[0]) r = l; }); return r; }
  function next(d, n) { return d.levels.filter(function (l) { return n < l[0]; })[0] || null; }
  function gives(l) { return (l[1] ? rs(l[1]) + ' + ' : '') + tf('{n} points', { n: l[2] }); }

  /* ------------------------------ Home card ------------------------------ */
  function homeHtml() {
    if (!B()) return ''; css();
    var me = B().meId() || ''; if (W.seen !== me) { W.seen = me; W.at = 0; }
    if (B().ready() && Date.now() - W.at > 90000) load(); check();
    return '<div id="wkHome">' + homeInner() + '</div>';
  }
  function steps(d, n) {
    return '<div class="wk-lv no-tr">' + d.levels.map(function (l, i) { var ok = n >= l[0]; return '<div class="' + (ok ? 'ok' : '') + '"><b>' + (ok ? '✓ ' : '') + l[0] + '</b><em>' + (l[1] ? rs(l[1]) : '⭐') + '</em><small>' + esc(tf('{n} points', { n: l[2] })) + '</small>' + (d.big && i === d.levels.length - 1 ? '<small class="sp">' + esc(tf('+ spin for {a}', { a: rs(d.big) })) + '</small>' : '') + '</div>'; }).join('') + '</div>';
  }
  function homeInner() {
    var d = data(); if (!d) return '';
    var m = mine(), I = d.inf, h = function (r) { return '<div class="wk-h"><b>' + (I ? '📣 ' : '📋 ') + esc(tr(title(d))) + '</b><small>' + esc(r) + '</small></div>'; }, how = '<button type="button" class="btn light" data-wk="how">' + esc(tr('How it works')) + '</button>';
    if (!sees()) return I ? guest() + joinLine(m) : '';
    var su = I ? surHtml(d) : ''; // RM_SUR
    if (!d.live) return su + '<div class="wk no-tr">' + h(tf('Starts on Monday, {d}', { d: day(d.from) })) + (I ? '<p>✓ ' + esc(tr('You are a RootMap influencer.')) + '</p>' : '') + steps(d, 0) + (I ? infBtns() : '<div class="wk-b">' + how + '</div>') + awLine(d) + waHtml(1) + '</div>';
    var won = d.won && P(d.won.id) ? '<p class="wk-won">🎉 ' + esc(tf('{n} won {a} in the weekly spin!', { n: P(d.won.id).name, a: rs(d.won.a) })) + '</p>' : '';
    if (!m) return '<div class="wk no-tr">' + h(leftText(d)) + won + steps(d, 0) + '<div class="wk-b"><button type="button" class="btn ok" data-wk="join">' + esc(tr('Log in and take part')) + '</button>' + how + '</div></div>';
    var l = next(d, m.n), top = d.top, pct = Math.min(100, Math.round(m.n * 100 / (l ? l[0] : top)));
    return su + '<div class="wk no-tr">' + h(leftText(d)) + won + (m.spin ? '<button type="button" class="btn ok wk-sp" data-wk="spin">🎡 ' + esc(tf('Your spin for {a} is ready', { a: rs(m.spin.a) })) + ' ›</button>' : '') +
      '<div class="wk-n"><b>' + m.n + '</b><span>' + esc(tr(I ? 'my score this week' : 'full profiles this week')) + (I ? '<small>' + parts(m) + '</small>' : '') + (m.w ? '<small>⏳ ' + esc(tf(I ? '{n} full profiles wait for the admin' : '{n} more wait for the admin', { n: m.w })) + '</small>' : '') + '</span></div>' +
      '<div class="wk-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + (l ? l[0] : top) + '" aria-valuenow="' + m.n + '"><i style="width:' + pct + '%"></i></div>' +
      '<p>' + esc(l ? tf('{n} more for {g}', { n: l[0] - m.n, g: gives(l) }) : tr('You reached the highest level. Wonderful!')) + (m.adm ? ' · ' + esc(tr('No payment for admin.')) : '') + '</p>' + steps(d, m.n) +
      '<p class="wk-day">☀️ ' + esc(tf('Today: {n} of {m} for {p} points', { n: Math.min(m.d, d.day[0]), m: d.day[0], p: d.day[1] })) + (m.d >= d.day[0] ? ' ✓' : '') + '</p>' + (I ? infBtns() + awLine(d) + waHtml(1) + '</div>' :
      '<div class="wk-b"><button type="button" class="btn ok" data-wk="list">📋 ' + esc(tr('Complete a profile')) + '</button><button type="button" class="btn light" data-er-mine>👛 ' + esc(tr('My wallet')) + '</button></div><button type="button" class="link" data-wk="how">' + esc(tr('How it works')) + ' ›</button>' + waHtml(1) + '</div>');
  }

  /* ------------------------------ influencers ------------------------------ */
  /* RM_CLEAR (Ansar, Dec 26): "how will the user know that he is logged in as influencer?" A line on top of Home, a badge on the own picture, and the own account page. */
  function whoInner() { return sees() ? '<button type="button" class="wk-who no-tr" data-wk="how"><i>📣</i><b>' + esc(tf('{n}, you are logged in as an influencer', { n: first(B().meId()) })) + '</b><span>' + esc(tr('My page')) + ' ›</span></button>' + waAsk() : ''; }
  function badge() { css(); return sees() ? '<span class="wk-bdg" title="' + esc(tr('Influencer')) + '">📣<em> ' + esc(tr('Influencer')) + '</em></span>' : ''; }
  function account() {
    var d = data(), m = mine(); if (!d || !d.inf || !m || (m.inf && m.inf.stop)) return ''; css();
    return sees() ? '<button type="button" class="wk-who no-tr" data-wk="how"><i>📣</i><b>' + esc(tr('You are a RootMap influencer.')) + '</b><span>' + esc(tr('My page')) + ' ›</span></button>' :
      '<button type="button" class="wk-who no no-tr" data-wk="how"><i>📣</i><b>' + esc(tr('You are not an influencer yet.')) + '</b><span>' + esc(tr('Join now')) + ' ›</span></button>';
  }
  function title(d) { return d && d.inf ? 'RootMap influencers' : 'Complete profiles, earn every week'; }
  function parts(m) { var i = m.inf; return '👥 ' + i.r.length + (i.a ? ' · 🌳 ' + i.a : '') /* RM_ROOTS */ + ' · 📋 ' + i.p + ' · ❤️ ' + i.lk; }
  function infBtns() { return linkBox(data(), mine(), true) + '<div class="wk-b"><button type="button" class="btn light" data-wk="list">📋 ' + esc(tr('Complete a profile')) + '</button></div><button type="button" class="link" data-wk="how">' + esc(tr('My influencer page')) + ' ›</button> <button type="button" class="link" data-er-mine style="float:right">👛 ' + esc(tr('My wallet')) + '</button>'; }
  /* RM_WA: the WhatsApp group for questions and feedback. The link comes only with my own login. After the first tap it becomes one small line. */
  var KG = 'rm_wa_v1';
  /* RM_WA_JOIN (Ansar, Dec 26): every influencer joins the group with one tap. Only WhatsApp can add somebody, so RootMap opens the group, and asks until the person says "I am in". */
  var KI = 'rm_wa_in_v1', KN = 'rm_wa_ask_v1', WA_PIC = '<i class="wk-wl0" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></i>';
  function waLink(m) { return m && /^https:\/\/chat\.whatsapp\.com\/[\w-]+$/.test(m.wa || '') ? m.wa : ''; }
  /** '' = not yet, TAP = opened the group, IN = is in; for an influencer only */
  function waState(m) { var l = waLink(m); return !l || m.wg === 'IN' || lsGet(KI, '') === m.id + l ? 'IN' : m.wg === 'TAP' || lsGet(KG, '') === l ? 'TAP' : ''; }
  function waSave(st) { if (sees()) B().socialApiSoft('spinInfJoin', { wa: st }).catch(function () { /* the old script: this phone remembers it */ }); }
  function waAsk(big) {
    var m = mine(), l = waLink(m), s = waState(m), go = function (c, t) { return '<a class="btn ' + c + '" href="' + esc(l) + '" target="_blank" rel="noopener" data-wa-go>' + esc(tr(t)) + '</a>'; };
    if (s === 'IN') return '';
    return '<div class="wk-wa wk-wj no-tr' + (big ? ' big' : '') + '"><div>' + WA_PIC + '<span><b>' + esc(tr(s ? 'Are you in the WhatsApp group now?' : big ? 'One last step: join our WhatsApp group' : 'Join our WhatsApp group')) + '</b><small>' + esc(tr(s ? 'In WhatsApp you must also tap Join.' : 'For all influencers: questions, news and help')) + '</small></span></div>' +
      (s ? '<div class="wk-b"><button type="button" class="btn ok" data-wk="wain">✓ ' + esc(tr('Yes, I am in')) + '</button>' + go('light', 'No, open it again') + '</div>' : go('', 'Join the group')) +
      (m.kid ? '<small>👨‍👩‍👧 ' + esc(tr('Under 18? Ask your father or mother first.')) + '</small>' : '') + (s ? '' : '<small>' + esc(tr('Everybody in the group can see your phone number.')) + '</small>') + '</div>';
  }
  function openWa() {
    css(); var k = lsGet(KN, null) || {}; lsSet(KN, { n: (k.n || 0) + 1, at: Date.now() });
    B().openSheet('<div class="wk-s no-tr"><div id="wkWaS">' + waAsk(true) + '</div><button type="button" class="link" data-wk="how">' + esc(tr('My influencer page')) + ' ›</button></div>'); $('#sheetContent').onclick = null;
  }
  /** Who joined before and is not in the group: one friendly page, three times at most, three days apart. The card on Home stays until "I am in". */
  function waPop(n) {
    clearTimeout(W.wp); var m = mine(), k = lsGet(KN, null) || {}; if (!sees() || waState(m) === 'IN' || (k.n || 0) >= 3 || Date.now() - (k.at || 0) < 3 * 864e5) return;
    var sh = $('#sheet'), a = document.activeElement, busy = document.hidden || !B().ready() || (B().popBusy && B().popBusy()) || (sh && !sh.classList.contains('hidden')) || $('.sp-ov, .crop-ov, .hm-intro, .rk-pop, .pf') || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || (window.RMStreak && window.RMStreak.dayDone && !window.RMStreak.dayDone());
    if (busy || n < 3) { if (n < 300) W.wp = setTimeout(function () { waPop(busy ? Math.max(n, 1) + 1 : n + 1); }, 1500); return; }
    openWa();
  }
  function waHtml(line) {
    var m = mine(), l = m && m.wa; if (!l || !/^https:\/\/chat\.whatsapp\.com\/[\w-]+$/.test(l)) return '';
    if (sees() && waState(m) !== 'IN') return line ? '' : waAsk(); // on Home the card stands on top
    var a = function (c, t) { return '<a class="' + c + '" href="' + esc(l) + '" target="_blank" rel="noopener" data-wa-go>💬 ' + esc(tr(t)) + '</a>'; };
    if (line && (sees() || lsGet(KG, '') === l)) return a('link wk-wl', 'Open the WhatsApp group');
    return '<div class="wk-wa"><b>' + esc(tr('Join our WhatsApp group')) + '</b><small>' + esc(tr('Ask questions, talk with us and tell us what to improve.')) + '</small>' + a('btn', sees() || lsGet(KG, '') === l ? 'Open the WhatsApp group' : 'Join the group') + '<small>' + esc(tr('Everybody in the group can see your phone number.')) + '</small></div>';
  }
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-wa-go]'); if (t) { lsSet(KG, t.getAttribute('href')); if (waState(mine()) !== 'IN') waSave('TAP'); setTimeout(paint, 800); } });
  function joinCard(d, m, h) {
    var t = d.top5 && d.top5.length ? '<p>👑 ' + esc(tf('First this week: {n}', { n: d.top5.slice(0, 1).map(function (x) { return P(x[0]) ? P(x[0]).name : ''; }).join('') })) + '</p>' : '';
    return '<div class="wk no-tr">' + h(d.live ? leftText(d) : tf('Starts on Monday, {d}', { d: day(d.from) })) + '<p>' + esc(tf('Bring the family to RootMap and earn up to {a} a week, and a spin for {b}.', { a: rs(d.levels[d.levels.length - 1][1]), b: rs(d.big) })) + '</p>' +
      (m && m.n ? '<p>📋 ' + esc(tf('You have {n} full profiles this week. They count as soon as you join.', { n: m.n })) + '</p>' : '') + t +
      '<div class="wk-b"><button type="button" class="btn ok" data-wk="how">📣 ' + esc(tr('Join as an influencer')) + '</button>' + (m ? '<button type="button" class="btn light" data-wk="list">📋 ' + esc(tr('Complete a profile')) + '</button>' : '') + '</div><p class="muted">' + esc(tr('Money is for influencers. Points are for everybody.')) + '</p>' + awLine(d) + waHtml(1) + '</div>';
  }
  /** RM_JOIN_CARD, RM_EARN_CARD: on Home of everybody who did not join: what an influencer can earn, with the real numbers of the settings. */
  function joinLine(m) {
    if ((m && m.inf && m.inf.stop) || lsGet('rm_inf_no_v3', 0) > Date.now()) return '';
    var d = data(), l = d.levels, most = Math.max.apply(null, l.map(function (x) { return x[1]; })), a = awards(d), aw = a ? Math.max.apply(null, a.l.map(function (x) { return x[1]; })) : 0;
    /* RM_CLEAR: first the whole amount one person can win, then what each part is for, then how the score grows */
    var low = l.filter(function (x) { return x[1]; })[0], k = d.lk && d.lk[1] ? d.lk : null, all = most + d.big + (k ? k[1] : 0), s = d.score;
    var row = function (e, r, t, n) { return '<li><i>' + e + '</i><span><b>' + esc(t) + '</b><small>' + esc(n) + '</small></span><strong>' + r + '</strong></li>'; }, how = function (e, n, t) { return '<li><b>+' + n + '</b><span>' + e + ' ' + esc(t) + '</span></li>'; };
    return '<section class="wk-ec no-tr"><button type="button" class="wk-jx" data-wk="nojoin" aria-label="' + esc(tr('Hide')) + '">✕</button><div class="wk-et"><div><small>' + esc(tr('RootMap influencers')) + '</small><h3>' + esc(tr('Start earning')) + '</h3>' +
      '<p class="wk-em"><strong>' + esc(tf('Up to {a}', { a: rs(all) })) + '</strong>' + esc(tr('in one week')) + '</p></div><div class="wk-ey" aria-hidden="true"><i>₹</i><i>₹</i><i>₹</i><b>👛</b></div></div>' +
      '<h4>' + esc(tr('What you can win every week')) + '</h4><ul class="wk-pr">' +
      (d.big ? row('🎡', rs(d.big), tr('Weekly spin'), tf('One winner among all who reach score {n}', { n: d.top })) : '') +
      (most ? row('⭐', rs(most), tr('Your score'), tf('Everybody with score {n}. It starts at {a} for score {m}.', { n: l[l.length - 1][0], a: rs(low[1]), m: low[0] })) : '') +
      (k ? row('🔗', rs(k[1]), tr('Most relatives joined'), tf('One winner, at least {n} relatives', { n: k[2] })) : '') + '</ul>' +
      (aw ? '<p class="wk-eb">🏅 ' + esc(tf('{n} weekly awards, up to {a}', { n: a.l.length, a: rs(aw) })) + '</p>' : '') + surLine(d) +
      '<h4>' + esc(tr('How you get a score')) + '</h4><ul class="wk-sc">' + (s[0] ? how('👥', s[0], tr('A relative joins with your link')) : '') + (d.rt ? how('🌳', d.rt, tr('You find an ancestor')) : '') + how('📋', 1, tr('You complete a profile')) + how('❤️', 1, tf('{n} relatives like your memories', { n: s[1] })) + '</ul>' +
      '<button type="button" class="btn wk-w" data-wk="how">📣 ' + esc(tr('Join now')) + '</button><small class="wk-ef">' + esc(tr('Free, for all ages. Paid every Monday.')) + '</small></section>' + waHtml(1);
  }
  /** The join page: what an influencer does, and the rules. The rewards are shown after joining. */
  function joinHow(d, m) { // surHtml: without names, the script sends them only to influencers
    var li = function (e, a, b) { return window.RMShow ? window.RMShow.li(e, tr(a), tr(b)) : '<li><i>' + e + '</i><span><b>' + esc(tr(a)) + '</b><small>' + esc(tr(b)) + '</small></span></li>'; }, h = '<p>' + esc(tr('Help us bring the whole family to RootMap. Joining is free.')) + ' <b>' + esc(tr('All ages can join.')) + '</b></p>' + waHtml(0) +
      '<h3>' + esc(tr('What you do')) + '</h3><ul class="wk-ul">' + li('👥', 'Bring relatives to RootMap', 'Send your own link. They log in on their own phone.') + li('📋', 'Complete profiles', 'Name, clear photo, birth year, place and family link') + li('📸', 'Share a memory', 'Photos that the family likes') + '</ul>' +
      '<h3>' + esc(tr('What you get in one week')) + '</h3>' + steps(d, 0) + stair() + '' + surHtml(d) +
      (d.big ? window.RMShow ? '<ul class="wk-ul">' + window.RMShow.li('🎡', tf('Score {n}: a spin for {a}', { n: d.top, a: rs(d.big) }), tf('On Monday, everybody who reached {n} spins. One of them wins {a}. If only one person reached it, that person wins.', { n: d.top, a: rs(d.big) })) + '</ul>' : /* RM_SHOW */ '<p>🎡  ' + esc(tf('On Monday, everybody who reached {n} spins. One of them wins {a}. If only one person reached it, that person wins.', { n: d.top, a: rs(d.big) })) + '</p>' : '') + '<h3>' + esc(tr('Rules')) + '</h3><ul class="wk-ul">' +
      li('🏠', 'Share only with our family', 'Send your link in family WhatsApp groups or to one relative. Do not post it on public Instagram or Facebook pages.') +
      li('🚫', 'Only real relatives and their own photos', 'Invented people, doubles and photos of somebody else do not count. Ask the parents before you send the photo of a child.') +
      li('🔎', 'The admin checks every week', 'Whoever cheats is removed.') + '</ul>';
    if (m && m.inf.stop) return h + '<div class="warnbox">' + esc(tr('Please ask the admin about joining again.')) + '</div>';
    if (!m) return h + '<button type="button" class="btn ok wk-w" data-wk="join">📣 ' + esc(tr('Log in and join')) + '</button>';
    return h + '<form id="wkJoin"><label class="wk-on"><input type="checkbox" name="ok"> <span>' + esc(tr('I follow the rules. If I am under 18, my father or mother agrees.')) + '</span></label>' + (d.wa ? '<p class="muted">💬 ' + esc(tr('Next step: the WhatsApp group of the influencers.')) + '</p>' : '') + '<div class="error small" role="alert"></div><button type="submit" class="btn ok wk-w">📣 ' + esc(tr('Join as an influencer')) + '</button></form>';
  }
  /* RM_LINK (Ansar, Dec 26): my invite link, who joined through it, what each of them gives, and the reward for the most in a week */
  function bring(d) { return d && d.aw ? d.aw.l.filter(function (x) { return x[0] === 'bring'; })[0] : null; }
  function linkBox(d, m, home) {
    var i = m && m.inf; if (!d || !i) return ''; var k = d.lk, jn = i.jn || [], in_ = jn.filter(function (x) { return x[2] >= 1 && x[2] <= 3; }).length, ok = jn.filter(function (x) { return x[2] === 2; }).length;
    return '<div class="wk-ln"><b>🔗 ' + esc(tr('My invite link')) + '</b><input readonly value="' + esc(link()) + '" aria-label="' + esc(tr('My invite link')) + '"><div class="wk-b"><button type="button" class="btn ok" data-wk="share">📤 ' + esc(tr('Share on WhatsApp')) + '</button><button type="button" class="btn light" data-wk="copy">' + esc(tr('Copy')) + '</button></div>' + (window.RMInsta ? '<button type="button" class="btn light wk-w ig-btn" data-ig-invite style="margin:8px 0 0">' + window.RMInsta.logo() + esc(tr('Post on Instagram')) + '</button>' : '') +
      (k && k[0] ? '<p>⭐ ' + esc(tf('{p} points for every relative who joins', { p: k[0] })) + '</p>' : '') + (k && k[1] ? '<p>🏆 ' + esc(tf('{a} for the most relatives in a week, at least {m}', { a: rs(k[1]), m: k[2] })) + '</p>' : '') +
      '<p><b>👥 ' + esc(in_ ? tf('{n} joined', { n: in_ }) + (ok ? ' · ' + tf('{n} counted', { n: ok }) : '') : tr('Nobody has joined yet. Send your link to a relative.')) + '</b></p>' + (home && jn.length ? '<button type="button" class="link" data-wk="how">' + esc(tr('See who joined')) + ' ›</button>' : '') + '</div>';
  }
  function linkList(d, m) {
    var i = m.inf, jn = (i.jn || []).filter(function (x) { return P(x[0]); }).slice().reverse(), b = bring(d), me = B().meId(), h = '', won = d.aw ? d.aw.won.filter(function (x) { return x[0] === 'bring' && P(x[1]); })[0] : null;
    var st = function (x) { return x[2] === 2 ? '✓ ' + tr('Counted') : x[2] === 1 ? '⏳ ' + tr('Counts when they open RootMap on one more day') : x[2] === 3 ? '📅 ' + tf('Counts from Monday, {d}', { d: day(d.from) }) : x[2] === 4 ? tr('Your own phone, does not count') : tr('Does not count. Ask the admin.'); };
    if (jn.length) h += '<h3>👥 ' + esc(tr('Joined through my link')) + '</h3>' + jn.map(function (x) { return '<div class="wk-r">' + av(x[0]) + '<div><b>' + esc(P(x[0]).name) + '</b><small>' + esc(day(x[1]) + ' · ' + st(x)) + '</small></div>' + (x[2] === 2 && d.lk && d.lk[0] ? '<strong>+' + d.lk[0] + '</strong>' : '') + '</div>'; }).join('');
    if (d.lk && b && b[3].length) h += '<h3>🏆 ' + esc(tr('Most relatives this week')) + '</h3>' + b[3].map(function (x, n) { return P(x[0]) ? '<div class="wk-r">' + av(x[0]) + '<div><b>' + ['🥇', '🥈', '🥉'][n] + ' ' + esc(x[0] === me ? tr('You') : P(x[0]).name) + '</b></div><strong>' + x[1] + '</strong></div>' : ''; }).join('');
    return h + (won ? '<p>🎉 ' + esc(tf('Last winner: {n}', { n: P(won[1]).name })) + (won[2] ? ' · ' + rs(won[2]) : '') + '</p>' : '');
  }
  /** Somebody opened an influencer's link and has not logged in yet. */
  function guest() {
    var k = lsGet(KB, null); if (B().meId() || !k || Date.now() - k.at > 30 * 864e5 || !P(k.by)) return '';
    return '<div class="wk no-tr wk-gu">' + av(k.by) + '<div><b>' + esc(tf('{n} invited you to our family tree', { n: P(k.by).name })) + '</b><small>' + esc(tr('Log in with your mobile number to join.')) + '</small></div><button type="button" class="btn ok wk-w" data-wk="login">' + esc(tr('Join the family')) + '</button></div>';
  }
  function link() { return location.origin + location.pathname + '?by=' + encodeURIComponent(B().meId()); }
  var SHARE = {
    en: '🌳 Our family tree is on RootMap! Find your name, see your family and add your photo.\n\nTap the link and log in with your mobile number:',
    ml: '🌳 നമ്മുടെ കുടുംബവൃക്ഷം RootMap-ൽ ഉണ്ട്! നിങ്ങളുടെ പേര് കണ്ടെത്തൂ, കുടുംബത്തെ കാണൂ, ഫോട്ടോ ചേർക്കൂ.\n\nലിങ്കിൽ തൊട്ട് മൊബൈൽ നമ്പർ വെച്ച് ലോഗിൻ ചെയ്യൂ:',
    hi: '🌳 हमारा परिवार वृक्ष RootMap पर है! अपना नाम ढूँढें, अपना परिवार देखें और अपनी फ़ोटो जोड़ें।\n\nलिंक छूकर अपने मोबाइल नंबर से लॉग इन करें:',
    kn: '🌳 ನಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷ RootMap ನಲ್ಲಿದೆ! ನಿಮ್ಮ ಹೆಸರು ಹುಡುಕಿ, ಕುಟುಂಬವನ್ನು ನೋಡಿ, ಫೋಟೋ ಸೇರಿಸಿ.\n\nಲಿಂಕ್ ಒತ್ತಿ ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯಿಂದ ಲಾಗಿನ್ ಆಗಿ:'
  };
  function shareLink() { B().waShare((SHARE[B().lang()] || SHARE.en) + '\n👉 ' + link()); }
  function infHow(d, m) {
    if (!sees()) return joinHow(d, m); // RM_ONLY
    var on = m && m.inf.on, s = d.score, i = on ? m.inf : null, li = window.RMShow ? window.RMShow.li : function (e, a, b, n) { return '<li><i>' + e + '</i><span><b>' + esc(a) + '</b><small>' + esc(b) + '</small></span>' + (n == null ? '' : '<strong>' + n + '</strong>') + '</li>'; }, names = function (l) { return l.map(first).filter(String).slice(0, 8).join(', '); };
    var h = d.live ? '' : '<div class="okbox">📅 ' + esc(tf('Starts on Monday, {d}', { d: day(d.from) })) + '. ' + esc(tr(on ? 'You can share your link already.' : 'You can join already.')) + '</div>';
    if (on) h += '<div class="wk-n"><b>' + m.n + '</b><span>' + esc(tr('my score this week')) + (d.live ? '<small>' + esc(leftText(d)) + '</small>' : '') + '</span></div>' + steps(d, m.n) + surHtml(d) +
      (window.RMTasks ? window.RMTasks.cardHtml() : '') /* RM_GAP */ + linkBox(d, m) + linkList(d, m);
    else h += '<p>' + esc(tr('Help us bring the whole family to RootMap, and earn every week. Joining is free.')) + ' <b>' + esc(tr('All ages can join.')) + '</b></p>';
    h += waHtml(0);
    h += '<h3>' + esc(tr('How you get a score')) + '</h3><ul class="wk-ul">' +
      li('👥', tf('New relative logs in with your link: {n}', { n: s[0] }), on && i.rw.length ? tf('{n} logged in once. It counts when they open RootMap on one more day. Remind them!', { n: names(i.rw) }) : tr('It counts when they have logged in on 2 different days, on their own phone.'), on ? i.r.length * s[0] : null) +
      (d.rt ? li('🌳', tf('New ancestor: {n}', { n: d.rt }), tr('A father or mother at the top of a line, with the name of who told you, approved by the admin.'), on ? (i.a || 0) * d.rt : null) : '') +
      li('📋', tr('Full profile: 1'), tr('Name, clear photo, birth year, place and family link, approved by the admin. A new relative or somebody already in the tree.'), on ? i.p : null) +
      li('❤️', tf('{n} different relatives like your memories: 1', { n: s[1] }), tf('Each person counts once a week. {m} at most.', { m: s[2] }) + (on ? ' ' + tf('This week: {n} people', { n: i.lk }) : ''), on ? i.l : null) + '</ul>';
    if (on) h += '<div class="wk-b"><button type="button" class="btn ok" data-wk="list">📋 ' + esc(tr('Complete a profile')) + '</button><button type="button" class="btn light" data-wk="post">📸 ' + esc(tr('Share a memory')) + '</button></div>';
    if (d.top5 && d.top5.length) h += '<h3>👑 ' + esc(tr('Influencers this week')) + '</h3>' + d.top5.map(function (x, k) { return P(x[0]) ? '<div class="wk-r">' + av(x[0]) + '<div><b>' + (k + 1) + '. ' + esc(P(x[0]).name) + '</b></div><strong>' + x[1] + '</strong></div>' : ''; }).join('');
    h += awHtml(d);
    h += '<h3>' + esc(tr('What you get in one week')) + '</h3>' + (on ? '' : steps(d, 0)) + stair() + '<ul class="wk-ul">' +
      (d.big ? li('🎡', tf('Score {n}: a spin for {a}', { n: d.top, a: rs(d.big) }), tf('On Monday, everybody who reached {n} spins. One of them wins {a}. If only one person reached it, that person wins.', { n: d.top, a: rs(d.big) })) : '') +
      li('☀️', tf('{m} full profiles in one day: {p} points', { m: d.day[0], p: d.day[1] }), tr('Points only, no money')) +
      li('👛', tr('Payments are settled every Monday'), tr('See everything in My wallet. A new count starts every Monday.')) + '</ul><h3>' + esc(tr('Rules')) + '</h3><ul class="wk-ul">' +
      li('🏠', tr('Share only with our family'), tr('Send your link in family WhatsApp groups or to one relative. Do not post it on public Instagram or Facebook pages.')) +
      li('🚫', tr('Only real relatives and their own photos'), tr('Invented people, doubles and photos of somebody else do not count. Ask the parents before you send the photo of a child.')) +
      (d.wa && !(m && m.wa) ? li('💬', tr('WhatsApp group for questions and feedback'), tr(d.wa === 2 ? 'You get the link after you log in.' : 'You get the link after you join.')) : '') +
      li('🔎', tr('The admin checks every week'), tr('Whoever cheats is removed and gets no money for that week.')) + '</ul>';
    if (on) return h + '<div class="wk-b"><button type="button" class="btn light" data-er-mine>👛 ' + esc(tr('My wallet')) + '</button></div><button type="button" class="link" data-wk="leave">' + esc(tr('Leave the influencer program')) + '</button>';
    if (m && m.inf.stop) return h + '<div class="warnbox">' + esc(tr('Please ask the admin about joining again.')) + '</div>';
    if (!m) return h + '<button type="button" class="btn ok wk-w" data-wk="join">📣 ' + esc(tr('Log in and join')) + '</button>';
    return h + '<form id="wkJoin"><label class="wk-on"><input type="checkbox" name="ok"> <span>' + esc(tr('I follow the rules. If I am under 18, my father or mother agrees.')) + '</span></label>' + (d.wa ? '<p class="muted">💬 ' + esc(tr('Next step: the WhatsApp group of the influencers.')) + '</p>' : '') + '<div class="error small" role="alert"></div><button type="submit" class="btn ok wk-w">📣 ' + esc(tr('Join as an influencer')) + '</button></form>';
  }
  /* ------------------------------ RM_AWARD: weekly awards ------------------------------ */
  var AW = { daily: ['🏁', 'Daily challenge', '', ''] /* RM_CHAL */, sur: ['🎁', 'Weekly surprise', '', ''] /* RM_SUR */, top: ['👑', 'Topper of the week, everything together', 'Most points of the week', 'points'], like: ['❤️', 'Most liked memories', 'Different relatives who liked', 'people'], add: ['🌳', 'Added the most family members', 'Approved by the admin', 'members'], full: ['📋', 'Most 100% profiles', 'Name, clear photo, birth year, place and family link', 'profiles'], bring: ['👥', 'Brought the most relatives', 'With their own link', 'relatives'], story: ['🎤', 'Most voice stories', 'Heard by the admin', 'stories'], bday: ['🎂', 'Added the most birthdays', 'Day, month and year', 'birthdays'], fix: ['✏️', 'Corrected the most profiles', 'Each person counts once', 'profiles'], time: ['⏰', 'Most time on RootMap', 'At most 60 minutes a day count', 'minutes'], days: ['📅', 'Came on the most days', 'Days of the week', 'days'], zero: ['✅', 'Zero rejections', 'Everything they sent was approved', 'approved'] };
  function awards(d) { if (!d || !d.aw) return null; var no = function (x) { return !d.lk || x[0] !== 'bring'; }, l = d.aw.l.filter(no); return l.length ? { l: l, won: d.aw.won.filter(no), week: d.aw.week } : null; } // RM_LINK: the most relatives are shown beside the link
  function awLine(d) {
    var a = awards(d); if (!a) return ''; var me = B().meId(), top = Math.max.apply(null, a.l.map(function (x) { return x[1]; })), lead = me ? a.l.filter(function (x) { return x[3][0] && x[3][0][0] === me; }) : [];
    return '<button type="button" class="wk-aw" data-wk="how"><b>🏅 ' + esc(lead.length ? tf('You are first in: {n}', { n: lead.map(function (x) { return tr(AW[x[0]][1]); }).join(', ') }) : top ? tf('{n} weekly awards, up to {a}', { n: a.l.length, a: rs(top) }) : tf('{n} weekly awards', { n: a.l.length })) + '</b> ›</button>';
  }
  function awHtml(d) {
    var a = awards(d); if (!a) return ''; var me = B().meId(), m = mine(), on = m && m.inf && m.inf.on;
    return '<h3>🏅 ' + esc(tr('Weekly awards')) + '</h3><p class="muted">' + esc(tr('One winner for each award, every week. For all ages. The admin checks and gives them on Monday.')) + '</p><ul class="wk-ul">' + a.l.map(function (x) {
      var w = AW[x[0]], t = x[3].filter(function (y) { return P(y[0]); });
      return '<li><i>' + w[0] + '</i><span><b>' + esc(tr(w[1])) + '</b><small>' + esc(tr(w[2])) + ' · ' + esc(tf('at least {n}', { n: x[2] })) + '</small>' + (t.length ? '<small class="wk-first">' + t.map(function (y, i) { return ['🥇', '🥈', '🥉'][i] + ' ' + esc(y[0] === me ? tr('You') : first(y[0])) + (y[1] ? ' ' + y[1] : ''); }).join(' · ') + '</small>' : d.live ? '<small class="wk-first">' + esc(tr('Nobody yet. You can be the first!')) + '</small>' : '') + (on && d.live && x[4] ? '<small>' + esc(tf('My number: {n}', { n: x[4] })) + '</small>' : '') + '</span>' + (x[1] ? '<strong>' + rs(x[1]) + '</strong>' : '') + '</li>';
    }).join('') + '</ul>' + (a.won.length ? '<h3>🎉 ' + esc(tr('Last winners')) + '</h3>' + a.won.map(function (x) { return P(x[1]) && AW[x[0]] ? '<div class="wk-r">' + av(x[1]) + '<div><b>' + esc(P(x[1]).name) + '</b><small>' + AW[x[0]][0] + ' ' + esc(tr(AW[x[0]][1])) + '</small></div>' + (x[2] ? '<strong>' + rs(x[2]) + '</strong>' : '') + '</div>' : ''; }).join('') : '');
  }
  function joinGo(o, done) { B().busy(true, tr('Sending…')); return B().socialApiSoft('spinInfJoin', o).then(function (d) { W.d = d; W.t = W.at = Date.now(); lsSet(KW, { d: d, t: W.t }); paint(); if (window.RMSpin.walletAgain && $('#myEarn')) window.RMSpin.walletAgain(); if (window.RMSpin.cardLoad) window.RMSpin.cardLoad(); if (done) done(); }).then(function () { B().busy(false); }, function (e) { B().busy(false); throw e; }); }
  document.addEventListener('submit', function (e) {
    if (!e.target || e.target.id !== 'wkJoin') return; e.preventDefault(); var f = e.target, E = $('.error', f);
    if (!f.ok.checked) { E.textContent = tr('Please tick the box first.'); return; }
    joinGo({ agree: 1 }, function () { if (window.RMSpin.confetti) window.RMSpin.confetti(); B().toast(tr('Welcome! You are a RootMap influencer now.')); if (waState(mine()) === 'IN') openHow(); else openWa(); }).catch(function (er) { E.textContent = tr(er.message); });
  }, true);

  function paint() {
    if (B() && B().ready()) check();
    var h = $('#wkHome'); if (h) h.innerHTML = homeInner(); else if (B() && B().ready() && data() && $('.hm-home')) B().rerenderHome();
    var wh = $('#wkWho'); if (wh) wh.innerHTML = whoInner();
    var w = $('#wkWallet'); if (w) w.innerHTML = walletInner();
    if ($('#wkHow')) $('#wkHow').innerHTML = howInner();
    var ws = $('#wkWaS'); if (ws) { var wt = waAsk(true); if (wt) ws.innerHTML = wt; else openHow(); }
    if (B() && !W.wp) waPop(0);
  }

  /* ------------------------------ how it works ------------------------------ */
  /* RM_SHOW: a picture and few words */
  function stair() { return window.RMShow ? window.RMShow.note('stairs', 'Only your highest step counts') : '<p class="muted">' + esc(tr('The highest level you reach counts. The levels are not added together.')) + '</p>'; }
  function howInner() {
    var d = data(); if (!d) return ''; if (d.inf) return infHow(d, mine()); var m = mine(), li = function (i, a, b) { return '<li><i>' + i + '</i><span><b>' + esc(a) + '</b>' + (b ? '<small>' + esc(b) + '</small>' : '') + '</span></li>'; };
    return (d.live ? '' : '<div class="okbox">📅 ' + esc(tf('Starts on Monday, {d}', { d: day(d.from) })) + '. ' + esc(tr('Until then the old rewards count.')) + '</div>') +
      '<h3>' + esc(tr('A full profile has')) + '</h3><div class="wk-need">' + ['👤 Name', '📷 Clear photo', '🎂 Birth year', '📍 Place', '👨‍👩‍👧 Family link'].map(function (x) { return '<span>' + x.split(' ')[0] + ' ' + esc(tr(x.replace(/^\S+ /, ''))) + '</span>'; }).join('') + '</div>' +
      '<p class="muted">' + esc(tr('For someone who passed away, an old photo and a year you are nearly sure of are fine.')) + '</p>' +
      '<h3>' + esc(tr('What you get in one week')) + '</h3>' + steps(d, m ? m.n : 0) + stair() + '<ul class="wk-ul">' +
      li('☀️', tf('{m} full profiles in one day: {p} points', { m: d.day[0], p: d.day[1] }), tr('Points only, no money')) +
      li('✅', tr('It counts after the admin approves it'), tr('New relatives and people already in the tree both count. Each profile counts once, for the person who completes it.')) +
      (d.big ? li('🎡', tf('{n} profiles: a spin for {a}', { n: d.top, a: rs(d.big) }), tf('On Monday, everybody who reached {n} spins. One of them wins {a}. If only one person reached it, that person wins.', { n: d.top, a: rs(d.big) })) : '') +
      li('👛', tr('Payments are settled every Monday'), tr('See everything in My wallet. A new count starts every Monday.')) +
      li('🚫', tr('Only real relatives and their own photos'), tr('Invented people, doubles and photos of somebody else do not count. Ask the parents before you send the photo of a child.')) + '</ul>' +
      '<div class="wk-b"><button type="button" class="btn ok" data-wk="' + (B().meId() ? 'list' : 'join') + '">📋 ' + esc(tr(B().meId() ? 'Complete a profile' : 'Log in and take part')) + '</button><button type="button" class="btn light" data-er-mine>👛 ' + esc(tr('My wallet')) + '</button></div>';
  }
  function openHow() { css(); if (B().navAs) B().navAs('wkhow', openHow); B().openSheet('<div class="wk-s no-tr"><h2>' + (data() && data().inf ? '📣 ' : '📋 ') + esc(tr(title(data()))) + '</h2><div id="wkHow">' + howInner() + '</div></div>'); $('#sheetContent').onclick = null; if (Date.now() - W.at > 20000) load(); }

  /* ------------------------------ which profiles are still missing something ------------------------------ */
  function linked(p) { var S = B().S; return !!(P(p.father_id) || P(p.mother_id) || (S.childrenOf[p.id] || []).length || (S.unionsOf[p.id] || []).length); }
  function need(p) { var l = []; if (!/^https:\/\//i.test(p.photo_url || '')) l.push('photo'); if (!/\d{4}/.test(p.birth_date || '')) l.push('birth'); if (!p.place) l.push('place'); if (!linked(p)) l.push('link'); return l; }
  var NEED = { photo: '📷 Photo', birth: '🎂 Birth year', place: '📍 Place', link: '👨‍👩‍👧 Family link' };
  function todo() {
    var me = B().meId(), rank = {}, sent = (mine() || {}).sent || []; if (me) { rank[me] = 0.5; B().connectedOf(me).forEach(function (x, i) { rank[x.id] = i + 1; }); }
    var q = B().norm(W.find || '').trim();
    return B().S.data.people.filter(function (p) { return !B().isPh(p) && sent.indexOf(p.id) === -1 && need(p).length && (!q || B().norm(p.name + ' ' + (p.place || '')).indexOf(q) !== -1); })
      .sort(function (a, b) { return (rank[a.id] || 9999) - (rank[b.id] || 9999) || need(a).length - need(b).length || (a.name < b.name ? -1 : 1); });
  }
  function listInner() {
    var l = todo(), g = B().S.data.people.length;
    return '<p class="muted">' + esc(l.length ? tf('{n} profiles still miss something. Your own family comes first.', { n: l.length }) : tr('Nothing is missing here. Wonderful!')) + '</p>' + l.slice(0, W.more).map(function (p) {
      var par = P(p.father_id) || P(p.mother_id), sub = par ? tf(p.gender === 'female' ? 'Daughter of {n}' : 'Son of {n}', { n: par.name }) : p.place || '';
      return '<button type="button" class="wk-p" data-wk-do="' + esc(p.id) + '">' + av(p.id) + '<span><b>' + esc(p.name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '<span class="wk-c">' + need(p).map(function (k) { return '<em>' + NEED[k].split(' ')[0] + ' ' + esc(tr(NEED[k].replace(/^\S+ /, ''))) + '</em>'; }).join('') + '</span></span><u>›</u></button>';
    }).join('') + (l.length > W.more ? '<button type="button" class="btn light wk-w" data-wk="more">' + esc(tr('Show more')) + '</button>' : '') + (g ? '' : '');
  }
  function openList() {
    css(); if (B().navAs) B().navAs('wklist', openList); if (B().addWords) B().addWords(WORDS);
    B().openSheet('<div class="wk-s no-tr"><h2>📋 ' + esc(tr('Complete a profile')) + '</h2><button type="button" class="btn light wk-w" data-sp-add>＋ ' + esc(tr('Add someone who is not in the tree yet')) + '</button><input id="wkFind" type="search" placeholder="' + esc(tr('Find a name')) + '" aria-label="' + esc(tr('Find a name')) + '" value="' + esc(W.find) + '"><div id="wkList">' + listInner() + '</div></div>');
    $('#sheetContent').onclick = null; $('#wkFind').oninput = function (e) { W.find = e.target.value; W.more = 40; $('#wkList').innerHTML = listInner(); };
  }

  /* ------------------------------ top of My wallet (rewards.js puts it there) ------------------------------ */
  function walletHtml() { css(); if (Date.now() - W.at > 20000) load(); return '<div id="wkWallet">' + walletInner() + '</div>'; }
  function walletInner() {
    var d = data(), m = mine(); if (!d || !m) return '';
    var l = d.live && level(d, m.n), out = '';
    if (m.spin) out += '<button type="button" class="btn ok wk-sp" data-wk="spin">🎡 ' + esc(tf('Your spin for {a} is ready', { a: rs(m.spin.a) })) + ' ›</button>';
    if (false) out += '<div class="wk-r"><span>📣</span><div><b>' + esc(tr('Join as an influencer to earn money')) + '</b><small>' + esc(tr('What you earned before stays yours.')) + '</small></div><button type="button" class="btn ok" data-wk="how">' + esc(tr('Join')) + '</button></div>';
    m.check.forEach(function (x) { if (d.inf && !x.a) return; out += '<div class="wk-r"><span>🔎</span><div><b>' + esc(tf(d.inf ? 'Week of {d}: score {n}' : 'Week of {d}: {n} full profiles', { d: day(x.week), n: x.n })) + '</b><small>' + esc(tr('The admin is checking last week now.')) + '</small></div><strong>' + (x.a ? rs(x.a) : '') + '</strong></div>'; });
    if (d.live && (!d.inf || m.inf.on)) out += '<div class="wk-r"><span>' + (d.inf ? '📣' : '📋') + '</span><div><b>' + esc(tf(d.inf ? 'Score this week so far: {n}' : 'This week so far: {n} full profiles', { n: m.n })) + '</b><small>' + esc(m.adm ? tr('No payment for admin.') : l && l[1] ? tr('Added to your wallet on Monday, after the admin has checked it.') : tf('{n} more for {g}', { n: (next(d, m.n) || [0])[0] - m.n, g: gives(next(d, m.n) || d.levels[0]) })) + '</small></div><strong>' + (l && l[1] && !m.adm ? rs(l[1]) : '') + '</strong></div>';
    if (!m.adm) out += m.to && !W.edit ? '<div class="wk-r"><span>💳</span><div><b>' + esc(tf('Money is sent to {t}', { t: m.to })) + '</b></div><button type="button" class="link" data-wk="edit">' + esc(tr('Change')) + '</button></div>'
      : '<form id="wkTo"><label for="wkToI"><b>💳 ' + esc(tr('Where shall we send your money?')) + '</b><small>' + esc(tr('Your Google Pay / PhonePe mobile number, or UPI ID')) + (m.kid ? ' <b>' + esc(tr('Please type the number of your father or mother.')) + '</b>' : '') + '</small></label><div><input id="wkToI" name="to" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="98xxxxxxxx"><button type="submit" class="btn ok">' + esc(tr('Save')) + '</button></div><div class="error small" role="alert"></div></form>';
    return out;
  }
  document.addEventListener('submit', function (e) {
    if (!e.target || e.target.id !== 'wkTo') return; e.preventDefault();
    var f = e.target, v = f.to.value.replace(/\s+/g, ''), E = $('.error', f), n = v.replace(/^\+?91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
    if (!/^[6-9]\d{9}$/.test(n) && !/^[a-z0-9.\-_]{2,256}@[a-z][a-z0-9.]{1,64}$/i.test(v)) { E.textContent = tr('Type a 10-digit mobile number, or a UPI ID like name@okaxis.'); return; }
    B().busy(true, tr('Sending…'));
    B().socialApiSoft('spinWalletPay', { to: v }).then(function (r) { W.edit = false; if (W.d && W.d.me) W.d.me.to = r.to; paint(); B().toast(tr('Saved ✓')); if (window.RMSpin.walletAgain) window.RMSpin.walletAgain(); if (window.RMSpin.cardLoad) window.RMSpin.cardLoad(); }).catch(function (er) { E.textContent = tr(er.message); }).then(function () { B().busy(false); });
  }, true);

  /* ------------------------------ the spin for the weekly prize: the script has drawn the winner already ------------------------------ */
  /** The slices say the real chance: one person of n wins. Alone: every slice is the prize. Up to 8 people: one slice each. */
  function slices(s) { var n = s.of < 2 ? 6 : Math.max(2, Math.min(8, s.of)), l = []; for (var i = 0; i < n; i++) l.push(s.of < 2 || i === 0); return l; }
  function wheel(l, a) {
    var n = l.length, seg = 360 / n, C = ['#1f3a5f', '#1c7ed6', '#7048e8', '#0f8b8d', '#c2255c', '#2b8a3e', '#5f3dc4'], pt = function (x, r) { x = x * Math.PI / 180; return (150 + r * Math.sin(x)).toFixed(1) + ',' + (150 - r * Math.cos(x)).toFixed(1); };
    return '<svg viewBox="0 0 300 300" class="sp-svg" aria-hidden="true"><circle cx="150" cy="150" r="149" fill="#fff"/>' + l.map(function (win, i) {
      var t = win ? rs(a) : tr('Next time'), m = (i + 0.5) * seg;
      return '<path d="M150,150 L' + pt(i * seg, 146) + ' A146,146 0 ' + (seg > 180 ? 1 : 0) + ',1 ' + pt((i + 1) * seg, 146) + ' Z" fill="' + (win ? (i % 2 ? '#e8590c' : '#f08c00') : C[i % C.length]) + '" stroke="#fff" stroke-width="2"/><text transform="rotate(' + m.toFixed(1) + ' 150 150)" x="150" y="52" text-anchor="middle" fill="#fff" font-weight="800" font-size="' + (win ? 27 : 13) + '">' + esc(t) + '</text>';
    }).join('') + '</svg>';
  }
  function openSpin() {
    var m = mine(), s = m && m.spin; if (!s) { load(true); return; } css(); if (window.RMSpin.css) window.RMSpin.css();
    if (W.el) W.el.remove(); W.spin = { s: s, on: false, l: slices(s) };
    var o = W.el = document.createElement('div'); o.className = 'sp-ov no-tr'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', tr('Weekly spin'));
    o.innerHTML = '<div class="sp sp-wheelbox"><button type="button" class="sp-x" data-wk="close" aria-label="' + esc(tr('Close')) + '">✕</button><h2>🎡 ' + esc(tf('Spin for {a}', { a: rs(s.a) })) + '</h2><div class="sp-sub">' + esc(s.of < 2 ? tr('You are the only one who reached the highest level, so this prize is yours!') : tf('{n} people reached the highest level. One of them wins.', { n: s.of })) + '</div>' +
      '<div class="sp-stage ready" id="wkStage" role="button" tabindex="0" aria-label="' + esc(tr('Tap the wheel to spin')) + '"><div class="sp-pointer"></div><div class="sp-rot" id="wkRot">' + wheel(W.spin.l, s.a) + '</div><div class="sp-hub">👆</div></div><div class="sp-hint" id="wkHint" aria-live="polite">👆 ' + esc(tr('Tap the wheel to spin')) + '</div><div id="wkOut" aria-live="polite"></div></div>';
    o.close = function () { closeSpin(); }; o.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSpin(); else if ((e.key === 'Enter' || e.key === ' ') && e.target.id === 'wkStage') { e.preventDefault(); turn(); } });
    document.body.appendChild(o); $('#wkStage').onclick = turn; try { $('#wkStage').focus({ preventScroll: true }); } catch (e) { /* old phone */ }
  }
  function closeSpin() { if (W.el) W.el.remove(); W.el = null; W.spin = null; load(true); if (window.RMSpin.walletAgain) window.RMSpin.walletAgain(); }
  function turn() {
    var x = W.spin; if (!x || x.on) return; x.on = true; var r = $('#wkRot'); $('#wkStage').classList.remove('ready'); $('#wkHint').textContent = tr('Spinning…'); $('#wkOut').innerHTML = ''; r.classList.add('sp-free');
    B().socialApiSoft('spinWeekBig', { id: x.s.id }).then(function (a) {
      if (W.spin !== x) return; var l = x.l, pool = l.map(function (w, i) { return w === a.win ? i : -1; }).filter(function (i) { return i >= 0; }), i = pool[Math.floor(Math.random() * pool.length)], seg = 360 / l.length;
      r.classList.remove('sp-free'); r.style.transform = 'rotate(0deg)'; void r.offsetWidth; r.style.transition = 'transform 3.6s cubic-bezier(.12,.75,.1,1)'; r.style.transform = 'rotate(' + (360 * 5 - (i + 0.5) * seg - (Math.random() - 0.5) * seg * 0.6) + 'deg)';
      setTimeout(function () {
        if (W.spin !== x) return; $('#wkHint').textContent = ''; $('.sp-hub', W.el).textContent = a.win ? '🎉' : '🌳'; if (a.win && window.RMSpin.confetti) window.RMSpin.confetti();
        $('#wkOut').innerHTML = (a.win ? '<div class="sp-win"><div class="sp-big">🎉 ' + esc(tf('You won {a}!', { a: rs(a.amount) })) + '</div><div>' + esc(a.to ? tf('It will be sent to {t}', { t: a.to }) : tr('Tell us in My wallet where to send it.')) + '</div></div>'
          : '<div class="sp-lose"><div class="sp-big">' + esc(tr('Not this time')) + '</div><div>' + esc(tr('You keep your weekly money and points. A new chance comes every week.')) + '</div></div>') + '<div class="sp-acts"><button type="button" class="btn ok" data-wk="wallet">👛 ' + esc(tr('My wallet')) + '</button></div>';
      }, 3700);
    }).catch(function (e) { if (W.spin !== x) return; x.on = false; r.classList.remove('sp-free'); $('#wkStage').classList.add('ready'); $('#wkHint').textContent = ''; $('#wkOut').innerHTML = '<div class="warnbox small">' + esc(tr(e.message)) + '</div>'; });
  }

  /* ------------------------------ admin: check, settle, settings ------------------------------ */
  var A = { d: null, tab: '' };
  function adminTools() { css(); var b = $('#wkAdmin'); if (!b) return; b.innerHTML = '<h3>📋 Weekly rewards</h3><div id="wkAd" class="muted">Loading…</div>'; b.onclick = adClick; b.onsubmit = adSave; b.oninput = surInput; adCall('spinWeekAdmin', { fresh: 1 }); }
  function adCall(a, o, msg) { return B().api(a, o || {}).then(function (d) { A.d = d; if (window.RMSpin.stale) window.RMSpin.stale(); adPaint(); if (msg) B().toast(msg); load(true); }).catch(function (e) { var h = $('#wkAd'); if (!A.d && h) h.innerHTML = '<div class="warnbox">' + (/Unknown action/.test(e.message) ? 'This page needs the new Apps Script: Rewards and Streaks of the weekly pack.' : esc(e.message)) + '</div>'; else B().toast(e.message, true); adPaint(); }); }
  /** What looks wrong with a profile that counted. Only hints: the admin decides. all = the profiles of this person in this week. */
  function flags(x, all) {
    var p = P(x[0]); if (!p) return ['not in the tree any more']; var out = [], n = B().norm(p.name).trim(), y = parseInt(String(p.birth_date).slice(0, 4), 10), S = B().S;
    var twin = S.data.people.filter(function (q) { return q.id !== p.id && B().norm(q.name).trim() === n && ((p.birth_date && q.birth_date && String(q.birth_date).slice(0, 4) === String(p.birth_date).slice(0, 4)) || (p.father_id && q.father_id === p.father_id) || (p.mother_id && q.mother_id === p.mother_id)); })[0];
    if (twin) out.push('Maybe a double of ' + twin.name + (twin.birth_date ? ' (' + String(twin.birth_date).slice(0, 4) + ')' : ''));
    [P(p.father_id), P(p.mother_id)].forEach(function (q) { var z = q && parseInt(String(q.birth_date).slice(0, 4), 10); if (z && y && (y - z < 14 || y - z > 75)) out.push('Age does not fit with ' + q.name.split(/\s+/)[0] + ' (' + z + ')'); });
    if (n.replace(/\s/g, '').length < 3 || /\d/.test(n)) out.push('Strange name');
    if (all.filter(function (z) { var q = P(z[0]); return q && q.birth_date === p.birth_date && q.place === p.place; }).length > 3) out.push('Same birth date and place as others from this person');
    return out;
  }
  function person(w, x) {
    var bad = 0, all = x.p, rows = all.map(function (y) { var f = y[3] ? [] : flags(y, all), p = P(y[0]); if (f.length) bad++; return { y: y, p: p, f: f }; }).sort(function (a, b) { return b.f.length - a.f.length; });
    var tm = all.map(function (z) { return Date.parse(z[1]); }).sort(function (a, b) { return a - b; }), fast = 0; tm.forEach(function (v, i) { var n = tm.filter(function (u) { return u >= v && u < v + 6e5; }).length; if (n > fast) fast = n; }); // the most within 10 minutes
    var ref = (x.x || []).filter(function (z) { return z[2] === 'r'; }), lk = (x.x || []).filter(function (z) { return z[2] === 'l'; }).length;
    var anc = (x.x || []).filter(function (z) { return z[2] === 'a'; }), k = w.week + x.id, adm = x.id === A.d.admin;
    return '<details class="wk-x" data-k="' + esc(k) + '"' + (W.open[k] ? ' open' : '') + '><summary>' + av(x.id) + '<span><b class="no-tr">' + esc(P(x.id) ? P(x.id).name : x.id) + '</b><small>' + (A.d.inf ? 'score ' : '') + x.n + (A.d.inf ? '' : ' full profile' + (x.n === 1 ? '' : 's')) + (A.d.inf && !adm ? (x.inf ? ' · 📣 influencer' : ' · not an influencer, points only') : '') + (adm ? ' · admin, not paid' : x.big ? ' · 🎡 spin for ' + rs(A.d.big) : '') + (x.a && !x.to ? ' · no UPI ID yet' : '') + '</small>' + (bad ? '<small class="bad">⚠️ look at ' + bad + '</small>' : '') + (fast > 10 ? '<small class="bad">⚠️ ' + fast + ' sent within 10 minutes, please look at the photos</small>' : '') + '</span><strong>' + rs(x.a) + '</strong></summary>' + (lk ? '<div class="wk-q"><span>❤️ ' + lk + ' from likes (' + lk * A.d.score[1] + ' or more different people)</span></div>' : '') +
      ref.map(function (z) { var p = P(z[4]), on = z[1] > 0; return '<div class="wk-q' + (on ? '' : ' off') + '"><button type="button" class="wk-ph" data-wk-open="' + esc(z[4]) + '" aria-label="Open">' + (p ? B().avatarInner(p) : '?') + '</button><span><b class="no-tr">' + esc(p ? p.name : z[4]) + '</b><small>👥 Came with the link, logged in on 2 days' + (on ? ': ' + z[1] : '') + '</small></span><button type="button" class="btn light small" data-wk-ref="' + esc(z[3]) + '" data-on="' + (on ? 0 : 1) + '">' + (on ? 'Does not count' : 'Count it') + '</button></div>'; }).join('') +
      anc.map(function (z) { var p = P(z[4]), on = z[1] > 0; return '<div class="wk-q' + (on ? '' : ' off') + '"><button type="button" class="wk-ph" data-wk-open="' + esc(z[4]) + '" aria-label="Open">' + (p ? B().avatarInner(p) : '?') + '</button><span><b class="no-tr">' + esc(p ? p.name : z[4]) + '</b><small>🌳 New ancestor' + (on ? ': ' + z[1] : '') + '</small>' + (p && p.notes ? '<small class="no-tr">' + esc(p.notes) + '</small>' : '') + '</span><button type="button" class="btn light small" data-wk-skip="' + esc(z[4]) + '" data-on="' + (on ? 1 : 0) + '">' + (on ? 'Does not count' : 'Count it') + '</button></div>'; }).join('') +
      rows.map(function (r) { var p = r.p; return '<div class="wk-q' + (r.y[3] ? ' off' : '') + '"><button type="button" class="wk-ph" data-wk-open="' + esc(r.y[0]) + '" aria-label="Open">' + (p ? B().avatarInner(p) : '?') + '</button><span><b class="no-tr">' + esc(p ? p.name : r.y[0]) + '</b><small class="no-tr">' + esc(p ? [String(p.birth_date || '').slice(0, 4), p.place, P(p.father_id) ? 'father ' + P(p.father_id).name : P(p.mother_id) ? 'mother ' + P(p.mother_id).name : ''].filter(String).join(' · ') : '') + '</small><small>' + (r.y[2] ? 'New member' : 'Completed') + '</small>' + r.f.map(function (f) { return '<small class="bad">⚠️ ' + esc(f) + '</small>'; }).join('') + '</span><button type="button" class="btn light small" data-wk-skip="' + esc(r.y[0]) + '" data-on="' + (r.y[3] ? 0 : 1) + '">' + (r.y[3] ? 'Count it' : 'Does not count') + '</button></div>'; }).join('') + '</details>';
  }
  function weekBox(w, over) {
    var sum = w.list.reduce(function (a, x) { return a + x.a; }, 0), n = w.list.filter(function (x) { return x.a; }).length, big = w.list.filter(function (x) { return x.big; }).length, d = A.d;
    return '<div class="wk-g"><b>' + (over ? '🔎 Check and settle: ' : '📅 This week: ') + dayE(w.week) + ' to ' + dayE(w.week, 6) + '</b><small>' + (over ? 'Look at the people and profiles, then settle. After that the money is in Pay rewards.' : 'You can look through the profiles already. Settle it on Monday, ' + dayE(w.week, 7) + '.') + '</small></div>' +
      (w.wait ? '<button type="button" class="warnbox wk-w" data-wk-go="changes">⏳ ' + w.wait + ' full profile' + (w.wait === 1 ? '' : 's') + ' of this week still wait' + (w.wait === 1 ? 's' : '') + ' for your approval ›</button>' : '') +
      (w.list.length ? w.list.map(function (x) { return person(w, x); }).join('') : '<p class="muted">No full profile' + (over ? ' was sent in this week.' : ' yet.') + '</p>') +
      '<div class="wk-t"><span>' + n + ' to pay' + (big ? ', ' + big + ' in the spin for ' + rs(d.big) : '') + '</span><b>' + rs(sum) + (big ? ' + ' + rs(d.big) : '') + '</b></div>' +
      (over ? '<button type="button" class="btn ok wk-w" data-wk-settle="' + esc(w.week) + '">✓ Settle this week</button>' : '');
  }
  /* RM_WA_JOIN: who is not in the WhatsApp group yet, with a ready message for that person */
  function waOn(d) { return d.wa && d.wa.link && (d.infs || []).some(function (x) { return x.wg != null; }); }
  function waSum(d) {
    if (!waOn(d)) return ''; var l = d.infs.filter(function (x) { return x.st === 'YES'; }), n = l.filter(function (x) { return x.wg === 'IN'; }).length;
    return '<div class="' + (n === l.length ? 'okbox' : 'warnbox') + '">💬 WhatsApp group: ' + n + ' of ' + l.length + ' influencers say they are in.<br><small>WhatsApp does not tell RootMap who is a member. Compare with the member list in the group.</small></div>';
  }
  function waAdm(d, x) {
    if (!waOn(d) || x.st !== 'YES') return ''; if (x.wg === 'IN') return '<small>💬 ✓ in the WhatsApp group</small>';
    var p = P(x.id) || {}, n = String(p.phone || '').replace(/\D/g, '').replace(/^0+/, ''); if (n.length === 10) n = '91' + n;
    return '<small>💬 ' + (x.wg === 'TAP' ? 'opened the group link, did not confirm' : 'not in the WhatsApp group yet') + (n.length > 10 ? '</small><a class="link wk-wl" target="_blank" rel="noopener" href="https://wa.me/' + n + '?text=' + encodeURIComponent('Hi ' + String(p.name || '').split(/\s+/)[0] + ', please join the WhatsApp group of the RootMap influencers. Tap the link, then tap Join:\n' + d.wa.link) + '">Send the group link ›</a>' : ' · no mobile number</small>');
  }
  function kid(id) { var y = P(id) && parseInt(String(P(id).birth_date).slice(0, 4), 10); return !!y && new Date().getFullYear() - y < 18; }
  /* RM_AWARD: give after the week is over; switch on, price and least number */
  function awRow(a, w, k) {
      var x = w.l[k], A1 = AW[k]; if (!x) return '';
      if (x.g) return '<div class="wk-r"><span>' + A1[0] + '</span><div><b>' + A1[1] + '</b><small>✓ given to <span class="no-tr">' + esc(P(x.g[0]) ? P(x.g[0]).name : x.g[0]) + '</span></small></div>' + (x.g[1] ? '<strong>' + rs(x.g[1]) + '</strong>' : '') + '</div>';
      return '<div class="wk-r wk-ad"><span>' + A1[0] + '</span><div><b>' + A1[1] + (a.l[k][0] ? ' · ' + rs(a.l[k][0]) : '') + '</b>' + (x.t.length ? x.t.map(function (t, i) { return '<div class="wk-ag"><span class="no-tr">' + (i + 1) + '. ' + esc(P(t[0]) ? P(t[0]).name : t[0]) + ' <small>' + t[1] + ' ' + A1[3] + '</small></span>' + (w.over ? '<button type="button" class="' + (i ? 'link' : 'btn ok small') + '" data-wk-aw="' + k + '" data-who="' + esc(t[0]) + '" data-week="' + w.week + '">Give</button>' : '') + '</div>'; }).join('') : '<small>Nobody has reached ' + a.l[k][1] + ' ' + A1[3] + (w.over ? '.' : ' yet.') + '</small>') + '</div></div>';
  }
  /** RM_LINK: who joined through whose link, the best of the week, and the settings. */
  function lnAdmin(d) {
    if (!d.link) return ''; var K = d.link, a = d.aw, by = {}, all = d.jn || [];
    all.forEach(function (x) { (by[x[0]] = by[x[0]] || []).push(x); });
    var cnt = function (l, s) { return l.filter(function (x) { return x[3] === s; }).length; }, in_ = function (l) { return l.filter(function (x) { return x[3] >= 1; }).length - cnt(l, 4); }, name = function (id) { return '<span class="no-tr">' + esc(P(id) ? P(id).name : id) + '</span>'; };
    var ST = ['does not count (your decision)', 'logged in on one day, counts after a second day', '✓ counted', 'counts from Monday, ' + dayE(d.from), "⚠️ on the influencer's own phone, not counted", 'the influencer has left, not counted'];
    var h = '<div class="wk-g" id="lnAd"><b>🔗 Invite links: who invited whom (' + in_(all) + ' joined)</b><small>Every influencer has an own link. A new relative counts after logging in on 2 different days on their own phone.</small></div>';
    if (K[0] && a) a.w.forEach(function (w) { if (w.l.bring && (!w.over || w.l.bring.g || w.l.bring.t.length)) h += '<small class="wk-wd">' + (w.over ? 'Week ' : 'This week, ') + dayE(w.week) + ' to ' + dayE(w.week, 6) + (w.over || !w.l.bring.t.length ? '' : '. You can give it on Monday.') + '</small>' + awRow(a, w, 'bring'); });
    h += Object.keys(by).sort(function (x, y) { return cnt(by[y], 2) - cnt(by[x], 2) || by[y].length - by[x].length; }).map(function (id) {
      var l = by[id].slice().reverse(), wait = cnt(l, 1) + cnt(l, 3);
      return '<details class="wk-x" data-k="ln:' + esc(id) + '"' + (W.open['ln:' + id] ? ' open' : '') + '><summary>' + av(id) + '<span><b>' + name(id) + '</b><small>invited ' + l.length + ' · ' + cnt(l, 2) + ' counted' + (wait ? ' · ' + wait + ' waiting' : '') + '</small>' + (cnt(l, 4) ? '<small class="bad">⚠️ ' + cnt(l, 4) + ' on the same phone</small>' : '') + '</span><strong>' + in_(l) + '</strong></summary>' + l.map(function (x) {
        var no = x[3] === 0 || x[3] === 4; return '<div class="wk-q' + (no || x[3] === 5 ? ' off' : '') + '">' + av(x[1]) + '<span><b>' + name(x[1]) + '</b><small>joined ' + dayE(x[2]) + '<br>' + ST[x[3]] + '</small></span>' + (x[3] === 5 ? '' : '<button type="button" class="btn light small" data-wk-ref="' + esc(x[4]) + '" data-on="' + (no ? 1 : 0) + '">' + (no ? 'Count it' : 'Take out') + '</button>') + '</div>'; }).join('') + '</details>'; }).join('') || '<p class="muted">Nobody has joined through a link yet. Influencers find their link on Home and on their influencer page.</p>';
    return h + '<details class="wk-set"' + (W.lno ? ' open' : '') + '><summary>⚙️ Points and reward for invite links</summary><form id="lnSet"><label class="wk-on"><input type="checkbox" name="on"' + (K[0] ? ' checked' : '') + '> <b>Points and weekly reward on</b></label>' +
      '<div class="wk-row"><b>Points for every relative who joined and counts</b><input name="p" type="number" inputmode="numeric" min="0" value="' + K[1] + '" aria-label="Points for every relative"><span>points</span></div><div class="wk-row"><b>For the influencer with the most in a week</b>₹ <input name="a" type="number" inputmode="numeric" min="0" value="' + K[2] + '" aria-label="Rupees for the most"><span>at least</span><input name="m" type="number" inputmode="numeric" min="1" value="' + K[3] + '" aria-label="Least number to win"><span>relatives</span></div>' +
      '<p class="muted">The score of ' + d.score[0] + ' for each new relative is set below, in Levels and amounts. New points also count for relatives who joined before.</p><div class="error small" role="alert"></div><button type="submit" class="btn ok wk-w">Save</button></form></details>';
  }
  function awAdmin(d) {
    var a = d.aw; if (!a) return ''; if (d.link) a = { on: a.on, l: a.on ? a.l : a.set, w: a.w, keys: a.keys.filter(function (k) { return k !== 'bring'; }) };
    var row = function (w, k) { return awRow(a, w, k); };
    var sum = a.keys.reduce(function (s, k) { return s + (a.l[k] ? a.l[k][0] : 0); }, 0), h = '<div class="wk-g"><b>🏅 Weekly awards</b><small>' + (a.on ? 'One winner for each, ' + rs(sum) + ' a week when all are won. Give them after Sunday.' : 'Switched off. Relatives do not see them yet.') + '</small></div>';
    if (a.on && !d.live) h += '<div class="okbox">The counting starts on Monday, ' + dayE(d.from) + '. Relatives can read about the awards already.</div>';
    if (a.on) a.w.forEach(function (w) {
      var l = a.keys.map(function (k) { return row(w, k); }).join(''), todo = w.over ? a.keys.filter(function (k) { return w.l[k] && !w.l[k].g && w.l[k].t.length; }) : [];
      if (w.over && !todo.length && !a.keys.some(function (k) { return w.l[k] && w.l[k].g; })) return;
      h += '<details class="wk-set"' + (todo.length || !w.over ? ' open' : '') + '><summary>' + (w.over ? (todo.length ? '🎁 To give: ' : '✅ Given: ') : '📅 This week: ') + dayE(w.week) + ' to ' + dayE(w.week, 6) + '</summary>' + l + (todo.length > 1 ? '<button type="button" class="btn ok wk-w" data-wk-aw="*" data-week="' + w.week + '">🏅 Give all ' + todo.length + ' to the first ones: ' + rs(todo.reduce(function (s, k) { return s + a.l[k][0]; }, 0)) + '</button>' : '') + '</details>';
    });
    return h + '<details class="wk-set"' + (a.on && !W.awo ? '' : ' open') + '><summary>⚙️ Choose the awards and amounts</summary><form id="awSet"><label class="wk-on"><input type="checkbox" name="on"' + (a.on ? ' checked' : '') + '> <b>Weekly awards on</b></label><p class="muted">₹0 = the name is shown, without money. "At least" is the smallest number that can win.</p>' + a.keys.map(function (k) {
      var v = a.l[k] || [25, k === 'time' ? 30 : k === 'zero' ? 10 : 3];
      return '<div class="wk-as"><label class="wk-on"><input type="checkbox" name="k_' + k + '"' + (a.l[k] ? ' checked' : '') + '> ' + AW[k][0] + ' ' + AW[k][1] + '</label><div>₹ <input name="a_' + k + '" type="number" inputmode="numeric" min="0" value="' + v[0] + '" aria-label="Rupees for ' + AW[k][1] + '"> at least <input name="m_' + k + '" type="number" inputmode="numeric" min="1" value="' + v[1] + '" aria-label="Least number for ' + AW[k][1] + '"> ' + AW[k][3] + '</div></div>'; }).join('') + '<div class="error small" role="alert"></div><button type="submit" class="btn ok wk-w">Save</button></form></details>';
  }
  /* ------------------------------ RM_SUR (Ansar, Dec 26): a surprise the admin can release for one week, only influencers can win it ------------------------------ */
  function surText(x) { return x.w > 1 ? tf('{n} winners get {a} each', { n: x.w, a: rs(x.a) }) : tf('One winner gets {a}', { a: rs(x.a) }); }
  function surCard(x, d) {
    var w = AW[x.k]; if (!w) return ''; var me = B().meId(), t = (x.t || []).filter(function (y) { return P(y[0]); });
    return '<section class="wk-su no-tr"><div class="wk-h"><b>🎁 ' + esc(tr('Weekly surprise')) + '</b><small>' + esc(x.st === 1 ? leftText(d) : x.st ? tr('This week is over') : tf('Starts on Monday, {d}', { d: day(x.week) })) + '</small></div><div class="wk-sa"><strong>' + rs(x.a * x.w) + '</strong><span>' + esc(surText(x)) + '</span></div>' +
      '<p><b>' + w[0] + ' ' + esc(tr(w[1])) + '</b><br>' + esc(tr(w[2])) + ' · ' + esc(tf('at least {n}', { n: x.n })) + '</p>' +
      (x.st === 2 ? '<p>🔎 ' + esc(tr('The admin is checking who won.')) + '</p>' : '') +
      (t.length ? '<p class="wk-first">' + t.map(function (y, i) { return (['🥇', '🥈', '🥉'][i] || (i + 1) + '.') + ' ' + esc(y[0] === me ? tr('You') : first(y[0])) + (y[1] ? ' ' + y[1] : ''); }).join(' · ') + '</p>' : x.st === 1 ? '<p class="wk-first">' + esc(tr('Nobody yet. You can be the first!')) + '</p>' : '') +
      (x.me ? '<p>' + esc(tf('My number: {n}', { n: x.me })) + '</p>' : '') + '<small>' + esc(tr('Only for influencers. Everything from Monday to Sunday counts. The admin checks and gives it after Sunday.')) + '</small></section>';
  }
  function surHtml(d) {
    if (!d || !d.su) return ''; var won = d.su.won.filter(function (x) { return P(x[0]); });
    return d.su.l.map(function (x) { return surCard(x, d); }).join('') + (won.length ? '<p class="wk-won no-tr">🎁 ' + esc(tf('Weekly surprise, won by {n}', { n: won.map(function (x) { return P(x[0]).name + ' (' + rs(x[1]) + ')'; }).join(', ') })) + '</p>' : '');
  }
  /** On "Start earning", for those who did not join: only a surprise that is really released. */
  function surLine(d) { var x = d.su && d.su.l[0]; return x ? '<p class="wk-eb">🎁 ' + esc(x.st ? tf('This week also a surprise of {a}', { a: rs(x.a * x.w) }) : tf('From Monday also a surprise of {a}', { a: rs(x.a * x.w) })) + '</p>' : ''; }
  /** One line in the invitation: the surprise that runs, else that there can be one. */
  function surPitch(d, l) {
    if (!d.su) return ''; var x = d.su.l.filter(function (y) { return !y.over && !y.done; }).pop(), ml = l === 'ml';
    if (x) return (ml ? '🎁 ഇൻഫ്ലുവൻസർമാർക്ക് മാത്രം: ' + pitchDay(x.week, l) + ' തുടങ്ങുന്ന ആഴ്ചയിൽ ' + rs(x.a * x.w) + '-ന്റെ സർപ്രൈസ്' : '🎁 Only for influencers: a surprise of ' + rs(x.a * x.w) + ' in the week from ' + pitchDay(x.week, l)) + '\n';
    return (ml ? '🎁 ചില ആഴ്ചകളിൽ ' + rs(d.su.max) + ' വരെയുള്ള സർപ്രൈസും ഉണ്ടാകാം, ഇൻഫ്ലുവൻസർമാർക്ക് മാത്രം' : '🎁 Some weeks can also bring a surprise of up to ' + rs(d.su.max) + ', only for influencers') + '\n';
  }
  function pitchDay(v, l) { return new Date(v + 'T12:00:00').toLocaleDateString(l === 'ml' ? 'ml-IN' : 'en-IN', { day: 'numeric', month: 'long' }); }
  var SUL = { top: 50, time: 60, days: 5, zero: 10 };
  function surForm(d) { // what is typed is kept when the page is drawn again
    var free = d.su.weeks.filter(function (w) { return !d.su.l.some(function (x) { return x.week === w; }); }), f = A.sf = A.sf || { k: 'bring', n: 3, w: 2, a: 500 }; if (free.indexOf(f.week) === -1) f.week = free[0]; return free;
  }
  /** What this week can cost at most, before the admin releases anything. */
  function surCost(d, f) {
    var K = d.link || [], n = (d.infs || []).filter(function (x) { return x.st === 'YES' && x.id !== d.admin; }).length, lv = Math.max.apply(null, d.levels.map(function (l) { return +l[1]; })), sum = f.w * f.a || 0;
    var aw = d.aw && d.aw.on ? d.aw.keys.reduce(function (s, k) { return s + (k !== 'bring' && d.aw.l[k] ? d.aw.l[k][0] : 0); }, 0) : 0;
    var l = [['This surprise', sum], ['Weekly spin', +d.big || 0], ['Most relatives', K[0] ? +K[2] || 0 : 0], ['Weekly awards', aw], ['Daily challenges', d.su.day[f.week] || 0], [n + ' influencer' + (n === 1 ? '' : 's') + ', highest level ' + rs(lv) + ' each', n * lv]].filter(function (x, i) { return !i || x[1]; });
    return l.map(function (x) { return '<div class="wk-cr"><span>' + esc(x[0]) + '</span><b>' + rs(x[1]) + '</b></div>'; }).join('') + '<div class="wk-cr wk-ct"><span>The most this week can cost</span><b>' + rs(l.reduce(function (a, x) { return a + x[1]; }, 0)) + '</b></div><small class="muted">More influencers can still join, and story rewards come on top.</small>';
  }
  function surNow(d) {
    var f = A.sf, sum = f.w * f.a, bad = !(f.n >= 1 && f.w >= 1 && f.w <= 10 && f.a >= 1) || [f.n, f.w, f.a].some(function (v) { return v % 1; }) ? 'Type whole numbers, 1 to 10 winners.' : sum > d.su.max ? rs(sum) + ' is too much. One week can have ' + rs(d.su.max) + ' at most.' : '';
    return (bad ? '<div class="warnbox">' + bad + '</div>' : '<p class="muted">Influencers will see this:</p>' + surCard({ week: f.week, k: f.k, n: f.n, a: +f.a, w: +f.w, st: d.live && f.week === d.su.weeks[0] ? 1 : 0 }, { left: Math.max(0, Date.parse(f.week + 'T00:00:00+05:30') + 7 * 864e5 - Date.now() + (Date.now() - (W.t || Date.now()))) })) + '<div class="wk-co">' + surCost(d, f) + '</div>' +
      '<button type="submit" class="btn ok wk-w"' + (bad ? ' disabled' : '') + '>🎁 Release ' + (bad ? 'the surprise' : rs(sum)) + '</button>';
  }
  function surAdmin(d) {
    if (!d.inf || !d.on) return ''; var h = '<div class="wk-g" id="suAd"><b>🎁 Weekly surprise</b><small>You decide in which week there is one. Only influencers can win it.</small></div>';
    if (!d.su) return h + '<div class="warnbox">This needs the new Rewards script. Deploy it first.</div>';
    h += d.su.l.map(function (x) {
      var w = AW[x.k], nm = function (id) { return '<span class="no-tr">' + esc(P(id) ? P(id).name : id) + '</span>'; }, head = '<div class="wk-sx"><b>' + dayE(x.week) + ' to ' + dayE(x.week, 6) + ': ' + rs(x.a * x.w) + '</b><small>' + w[0] + ' ' + esc(w[1]) + ', at least ' + x.n + ' ' + w[3] + ' · ' + x.w + ' winner' + (x.w === 1 ? '' : 's') + ', ' + rs(x.a) + ' each</small>';
      if (x.done) return head + '<small>✓ Given to ' + x.g.map(function (y) { return nm(y[0]); }).join(', ') + '</small></div>';
      if (x.over && !x.t.length) return head + '<small>Nobody reached it. Nothing to pay.</small></div>';
      if (x.over) return head + '<p>🎁 The week is over. Look at the winners, switch off whoever cheated, then give.</p><form data-su-give="' + x.week + '">' + x.t.map(function (y, i) { return '<label class="wk-on"><input type="checkbox" name="id" value="' + esc(y[0]) + '"' + (i < x.w ? ' checked' : '') + '> <span>' + (i + 1) + '. ' + nm(y[0]) + ' <small>' + y[1] + ' ' + w[3] + (kid(y[0]) ? ' · 👦 under 18, pay a parent' : '') + '</small></span></label>'; }).join('') + '<div class="error small" role="alert"></div><button type="submit" class="btn ok wk-w">🎁 Give ' + rs(x.a) + ' to each</button></form></div>';
      return head + (x.t.length ? '<small>Now first: ' + x.t.slice(0, x.w).map(function (y) { return nm(y[0]) + ' ' + y[1]; }).join(', ') + '. You can give it on Monday, ' + dayE(x.week, 7) + '.</small>' : '<small>Nobody has reached it yet.</small>') +
        '<div class="wk-b"><button type="button" class="btn ok" data-su-wa="' + x.week + '" data-l="ml">📲 WhatsApp മലയാളം</button><button type="button" class="btn light" data-su-wa="' + x.week + '" data-l="en">📲 WhatsApp English</button></div>' + (x.t.length ? '' : '<button type="button" class="link" data-su-back="' + x.week + '">Take it back</button>') + '</div>';
    }).join('');
    var free = surForm(d), f = A.sf; if (!free.length) return h;
    var num = function (n, l, hi) { return '<input name="' + n + '" type="number" inputmode="numeric" min="1" max="' + hi + '" value="' + esc(f[n]) + '" aria-label="' + l + '">'; };
    return h + '<details class="wk-set" data-su' + (A.so ? ' open' : '') + '><summary>🎁 Release a surprise, up to ' + rs(d.su.max) + ' a week</summary><form id="suSet">' + (free.length > 1 ? '' : '<p><b>Week ' + dayE(free[0]) + ' to ' + dayE(free[0], 6) + '</b></p>') +
      (free.length > 1 ? free.map(function (w, i) { return '<label class="wk-on"><input type="radio" name="week" value="' + w + '"' + (w === f.week ? ' checked' : '') + '> ' + (i ? 'Next week' : 'This week') + ', ' + dayE(w) + ' to ' + dayE(w, 6) + '</label>'; }).join('') : '') +
      '<label>What is it for?<select name="k">' + ['bring', 'add', 'full', 'bday', 'fix', 'story', 'like', 'days', 'time', 'zero', 'top'].map(function (k) { return '<option value="' + k + '"' + (k === f.k ? ' selected' : '') + '>' + AW[k][0] + ' ' + AW[k][1] + '</option>'; }).join('') + '</select></label>' +
      '<div class="wk-row"><b>To win, at least</b>' + num('n', 'Least number', 1000) + '<span id="suU">' + AW[f.k][3] + '</span></div><div class="wk-row"><b>How many winners, and how much each</b>' + num('w', 'Winners', 10) + '<span>winners ×</span><span>₹</span>' + num('a', 'Rupees for each winner', d.su.max) + '</div><div id="suNow">' + surNow(d) + '</div><div class="error small" role="alert"></div></form></details>';
  }
  function surInput(e) {
    var f = e.target.form; if (!f || f.id !== 'suSet') return; var n = e.target.name, k = A.sf.k;
    A.sf[n] = e.target.value; if (n === 'k' && k !== A.sf.k) { A.sf.n = SUL[A.sf.k] || 3; f.n.value = A.sf.n; $('#suU').textContent = AW[A.sf.k][3]; }
    $('.error', f).textContent = ''; $('#suNow').innerHTML = surNow(A.d);
  }
  function surSubmit(f) {
    var give = f.getAttribute('data-su-give'), b = $('button[type=submit]', f), E = $('.error', f), ids = give ? Array.prototype.filter.call(f.querySelectorAll('[name=id]'), function (x) { return x.checked; }).map(function (x) { return x.value; }) : null; E.textContent = '';
    if (give) { var x = A.d.su.l.filter(function (y) { return y.week === give; })[0]; if (!ids.length || ids.length > x.w) { E.textContent = ids.length ? 'Only ' + x.w + ' can win. Switch off ' + (ids.length - x.w) + '.' : 'Choose at least one winner.'; return; }
      if (b.dataset.sure !== ids.join()) { b.dataset.sure = ids.join(); b.textContent = 'Sure? ' + ids.length + ' × ' + rs(x.a) + ' = ' + rs(ids.length * x.a) + '. Tap again'; return; } }
    else if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Sure? Influencers see it at once. Tap again'; return; }
    b.disabled = true; (give ? B().api('spinSurGive', { week: give, ids: ids }) : B().api('spinSurSave', A.sf)).then(function (d) { A.d = d; if (!give) { A.sf = null; A.so = 0; } if (window.RMSpin.stale) window.RMSpin.stale(); adPaint(); B().toast(give ? 'Given. The money is in Pay rewards now.' : 'Released. Now tell them on WhatsApp.'); load(true); })
      .catch(function (er) { b.disabled = false; delete b.dataset.sure; b.textContent = 'Try again'; E.textContent = er.message; });
  }
  function surClick(e) {
    var t = e.target.closest('[data-su-wa],[data-su-back]'); if (!t) return false; var g = t.getAttribute('data-su-back');
    if (g) { if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Sure? Tap again'; return true; } t.disabled = true; adCall('spinSurBack', { week: g }, 'Taken back.'); return true; }
    var x = A.d.su.l.filter(function (y) { return y.week === t.getAttribute('data-su-wa'); })[0], ml = t.getAttribute('data-l') === 'ml', L = function (s) { return ml && WORDS[s] ? WORDS[s][0] : s; }, F = function (s, o) { return L(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k]; }); }, w = AW[x.k];
    var end = new Date(Date.parse(x.week + 'T00:00:00Z') + 6 * 864e5).toISOString().slice(0, 10);
    B().waShare('🎁 *' + L('Weekly surprise') + ': ' + rs(x.a * x.w) + '*\n' + (ml ? 'ഇൻഫ്ലുവൻസർമാർക്ക് മാത്രം' : 'Only for influencers') + '\n\n' + w[0] + ' ' + L(w[1]) + ', ' + F('at least {n}', { n: x.n }) + '\n🏆 ' + (x.w > 1 ? F('{n} winners get {a} each', { n: x.w, a: rs(x.a) }) : F('One winner gets {a}', { a: rs(x.a) })) + '\n📅 ' + pitchDay(x.week, ml ? 'ml' : 'en') + ' - ' + pitchDay(end, ml ? 'ml' : 'en') + '\n\n👉 ' + location.origin + location.pathname + '#influencer'); return true;
  }

  /* RM_PITCH (Ansar, Dec 26): invite influencers with a picture and a message. The picture carries the amounts of PIC; with other settings only the message is sent. */
  var PIC = { v: '1', levels: '20:10,50:20,75:50,100:75', big: 500, link: '1:50:3', aw: '10:100' }, PF = {};
  function pitchFits(d) {
    var a = d.aw && d.aw.on ? Object.keys(d.aw.l).filter(function (k) { return k !== 'bring' && d.aw.l[k]; }) : [], k = d.link || [];
    return d.levels.map(function (l) { return l[0] + ':' + l[1]; }).join() === PIC.levels && +d.big === PIC.big && [k[0], k[2], k[3]].join(':') === PIC.link && a.length + ':' + Math.max.apply(null, [0].concat(a.map(function (x) { return +d.aw.l[x][0]; }))) === PIC.aw;
  }
  function pitchText(d, l) {
    var k = d.link || [], max = Math.max.apply(null, d.levels.map(function (x) { return +x[1]; })) + (+d.big || 0) + (k[0] ? +k[2] || 0 : 0), g = d.wa && d.wa.link, u = location.origin + location.pathname + '#influencer';
    var dt = d.live ? '' : new Date(d.from + 'T12:00:00').toLocaleDateString(l === 'ml' ? 'ml-IN' : 'en-IN', { day: 'numeric', month: 'long' });
    if (l === 'ml') return '🌳 *RootMap ഇൻഫ്ലുവൻസർ ആകൂ!*\n\nനമ്മുടെ കുടുംബത്തെ മുഴുവൻ ഒരു കുടുംബവൃക്ഷത്തിൽ ചേർക്കാൻ നിങ്ങളുടെ സഹായം വേണം. ബന്ധുക്കളെ കൊണ്ടുവരൂ, പ്രൊഫൈൽ പൂർത്തിയാക്കൂ, ആഴ്ചയിൽ ' + rs(max) + ' വരെ നേടൂ.\n\n' + surPitch(d, l) + '✅ സൗജന്യം, എല്ലാ പ്രായക്കാർക്കും\n📅 ' + (dt ? dt + ' തിങ്കളാഴ്ച തുടങ്ങും' : 'പണം എല്ലാ തിങ്കളാഴ്ചയും') + '\n\n👉 *ചേരാൻ ഇവിടെ തൊടൂ:*\n' + u + (g ? '\n\n💬 *കൂടുതൽ അറിയാൻ ഞങ്ങളുടെ ഗ്രൂപ്പിൽ ചോദിക്കൂ:*\n' + g : '');
    return '🌳 *Become a RootMap influencer!*\n\nHelp us bring our whole family into one family tree. Invite relatives, complete profiles and earn up to ' + rs(max) + ' in a week.\n\n' + surPitch(d, l) + '✅ Free, for all ages\n📅 ' + (dt ? 'Starts on Monday, ' + dt : 'Paid every Monday') + '\n\n👉 *Tap here to join:*\n' + u + (g ? '\n\n💬 *For more information, ask your questions in our group:*\n' + g : '');
  }
  function pitchUrl(l) { return 'influencer-invite-' + l + '.jpg?v=' + PIC.v; }
  /** The picture is fetched before the tap, because a phone opens the share sheet only straight after a tap. */
  function pitchLoad(l) { if (PF[l] || !window.fetch) return; PF[l] = 1; fetch(pitchUrl(l)).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { PF[l] = new File([b], 'rootmap-influencer.jpg', { type: 'image/jpeg' }); }).catch(function () { PF[l] = 0; }); }
  function pitchHtml(d) {
    var l = A.pl || 'ml', fits = pitchFits(d), t = function (k, n) { return '<button type="button" class="btn ' + (k === l ? 'ok' : 'light') + '" data-wk-pl="' + k + '" aria-pressed="' + (k === l) + '">' + n + '</button>'; }; if (fits) pitchLoad(l);
    return '<div id="wkPitch"><div class="wk-b">' + t('ml', 'മലയാളം') + t('en', 'English') + '</div>' +
      (fits ? '<img src="' + pitchUrl(l) + '" alt="Invitation picture" width="1080" height="1350" style="display:block;width:100%;max-width:300px;height:auto;margin:10px auto;border-radius:12px">' : '<div class="warnbox">The amounts in the settings are no longer those on the picture, so only the message is sent. Ask Claude for a new picture.</div>') +
      '<label>Message<textarea id="wkPt" rows="9" style="width:100%">' + esc(pitchText(d, l)) + '</textarea></label>' +
      '<button type="button" class="btn ok wk-w" data-wk-pgo>📲 Send on WhatsApp</button><div class="wk-b" style="margin-top:8px"><button type="button" class="btn light" data-wk-pcopy>Copy the message</button>' + (fits ? '<a class="btn light" style="text-align:center" href="' + pitchUrl(l) + '" download="rootmap-influencer-' + l + '.jpg">Save the picture</a>' : '') + '</div>' +
      '<small class="muted">Choose WhatsApp, then the group. If the message is missing under the picture, paste it: it is copied already.' + (d.wa && d.wa.link ? ' Send it only to family: whoever has the message can join your WhatsApp group and see the numbers there.' : '') + '</small></div>';
  }
  function pitchCopy(say) { var i = $('#wkPt'), bad = function () { if (say) { i.focus(); i.select(); B().toast('Long-press the text and tap Copy.'); } }; if (navigator.clipboard) navigator.clipboard.writeText(i.value).then(function () { if (say) B().toast('Copied.'); }, bad); else bad(); }
  function pitchClick(e) {
    var t = e.target.closest('[data-wk-pl],[data-wk-pgo],[data-wk-pcopy]'); if (!t) return false;
    if (t.hasAttribute('data-wk-pl')) { A.pl = t.getAttribute('data-wk-pl'); $('#wkPitch').outerHTML = pitchHtml(A.d); return true; }
    if (t.hasAttribute('data-wk-pcopy')) { pitchCopy(1); return true; }
    var x = $('#wkPt').value, f = pitchFits(A.d) && PF[A.pl || 'ml'], can = false; try { can = !!(f && f.size && navigator.share && navigator.canShare && navigator.canShare({ files: [f] })); } catch (er) { /* no sharing of files here */ }
    pitchCopy(0);
    if (!can) { B().waShare(x); if (pitchFits(A.d)) B().toast('Only the message was sent. Tap "Save the picture" and add it in WhatsApp.'); return true; }
    navigator.share({ files: [f], text: x }).catch(function (er) { if (er && er.name !== 'AbortError') B().waShare(x); }); return true;
  }
  function adPaint() {
    var d = A.d, h = $('#wkAd'); if (!h || !d) return; h.className = '';
    var f = function (n, v, l) { return '<input name="' + n + '" type="number" inputmode="numeric" min="0" value="' + esc(v) + '" aria-label="' + l + '">'; };
    var body = (d.old ? '<div class="warnbox">The Streaks script is still the old one, so nothing can be counted. Upload Streaks of the weekly pack too.</div>' : '') + (!d.on ? '<div class="warnbox">The weekly rewards are switched off.</div>' : !d.live ? '<div class="okbox">📅 Starts on Monday, ' + dayE(d.from) + '. Until Sunday the old rewards count, and influencers see the new plan on Home.</div>' : '') + surAdmin(d) /* RM_SUR */ +
      d.open.map(function (w) { return weekBox(w, true); }).join('') + (d.now ? weekBox(d.now, false) : '') +
      (d.past.length ? '<div class="wk-g"><b>✅ Settled weeks</b></div>' + d.past.map(function (x) { return '<div class="wk-r"><div><b>' + dayE(x.week) + ' to ' + dayE(x.week, 6) + '</b><small>' + x.n + ' paid' + (x.of ? ' · 🎡 ' + x.of + ' in the spin, ' + (x.spun ? '<span class="no-tr">' + esc(first(x.win)) + '</span> won ' + rs(x.wa) : 'the winner has not spun yet') : '') + '</small></div><strong>' + rs(x.a + (x.spun ? x.wa : 0)) + '</strong></div>'; }).join('') : '') +
      (d.inf ? '<div class="wk-g"><b>📣 Influencers (' + (d.infs || []).filter(function (x) { return x.st === 'YES'; }).length + ')</b><small>Only they earn money. Relatives of all ages can join; remove whoever cheats. Pay a child through a parent. Only they see rewards, points and streaks.</small></div><button type="button" class="btn light wk-w" data-wk-send aria-expanded="' + !!A.po + '">📣 Invite influencers: picture and message</button>' + (A.po ? pitchHtml(d) : '') + waSum(d) + ((d.infs || []).map(function (x) { return '<div class="wk-r">' + av(x.id) + '<div><b class="no-tr">' + esc(P(x.id) ? P(x.id).name : x.id) + '</b><small>' + (kid(x.id) ? '👦 under 18, pay a parent · ' : '') + (x.st === 'LEFT' ? 'left' : x.st === 'STOP' ? 'removed by you' : 'joined ' + new Date(x.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })) + ' · brought ' + x.r + (x.w ? ', ' + x.w + ' logged in once' : '') + '</small>' + waAdm(d, x) + (x.same ? '<small class="bad">⚠️ ' + x.same + ' new login' + (x.same === 1 ? '' : 's') + ' on the influencer\'s own phone, not counted</small>' : '') + '</div>' + (x.st === 'LEFT' ? '' : '<button type="button" class="link" data-wk-inf="' + esc(x.id) + '" data-on="' + (x.st === 'YES' ? 0 : 1) + '">' + (x.st === 'YES' ? 'Remove' : 'Let back in') + '</button>') + '</div>'; }).join('') || '<p class="muted">Nobody has joined yet.</p>') : '') +
      (window.RMTasks ? window.RMTasks.adminHtml(d) : '') /* RM_GAP */ + lnAdmin(d) + awAdmin(d) +
      (d.wa ? '<div class="wk-g"><b>💬 WhatsApp group</b><small>For questions, discussion and feedback. Only relatives who are logged in see the link.</small></div>' + (d.wa.link ? '' : '<div class="warnbox">No group link yet, so nobody is asked to join.</div>') +
        '<form id="waSet"><label>Invite link<input name="link" type="url" inputmode="url" placeholder="https://chat.whatsapp.com/…" value="' + esc(d.wa.link) + '"></label><small class="muted">In WhatsApp: open the group, tap its name, Invite via link, Copy link. Leave it empty to stop asking.</small>' +
        '<label class="wk-on"><input type="radio" name="who" value="0"' + (d.wa.all ? '' : ' checked') + '> Ask only influencers</label><label class="wk-on"><input type="radio" name="who" value="1"' + (d.wa.all ? ' checked' : '') + '> Ask every relative who is logged in</label><div class="error small" role="alert"></div><button type="submit" class="btn ok wk-w">Save</button></form>' +
        (d.wa.link ? '<a class="link wk-wl" href="' + esc(d.wa.link) + '" target="_blank" rel="noopener">Test the link ›</a>' : '') : '') +
      '<button type="button" class="btn light wk-w" data-wk-go="wheel">💸 Open Pay rewards ›</button>' +
      '<details class="wk-set"' + (A.tab ? ' open' : '') + '><summary>⚙️ Levels and amounts</summary><form id="wkSet"><label class="wk-on"><input type="checkbox" name="on"' + (d.on ? ' checked' : '') + '> Weekly rewards on</label><label>First Monday <input type="date" name="from" value="' + esc(d.from) + '"></label>' +
      '<div class="wk-row"><b>In one day</b>' + f('dayN', d.day[0], 'Profiles in one day') + '<span>profiles</span>' + f('dayP', d.day[1], 'Points') + '<span>points</span></div><div class="wk-gr"><b>' + (d.inf ? 'Score' : 'Profiles') + ' a week</b><b>Rupees</b><b>Points</b>' + d.levels.map(function (l, i) { return f('n' + i, l[0], 'Profiles, level ' + (i + 1)) + f('r' + i, l[1], 'Rupees, level ' + (i + 1)) + f('p' + i, l[2], 'Points, level ' + (i + 1)); }).join('') + '</div>' +
      '<label class="wk-on"><input type="checkbox" name="inf"' + (d.inf ? ' checked' : '') + '> Only influencers earn money</label><div class="wk-row"><b>Score for a new relative who logs in with the link</b>' + f('s0', d.score[0], 'Score for a new relative') + '</div><div class="wk-row"><b>Different people who like, for a score of 1</b>' + f('s1', d.score[1], 'People who like') + '<span>at most</span>' + f('s2', d.score[2], 'Most score from likes') + '<span>a week</span></div>' +
      '<label>One winner a week among those who reach the highest level (₹) ' + f('big', d.big, 'Big prize in rupees') + '</label><p class="muted">A person gets the highest level they reached, not all levels together. A change also counts for the week that is running, so change it on a Monday.</p><div class="error small" role="alert"></div><button type="submit" class="btn ok wk-w">Save</button></form></details>';
    h.innerHTML = body;
    Array.prototype.forEach.call(h.querySelectorAll('details.wk-x'), function (e) { e.ontoggle = function () { W.open[e.getAttribute('data-k')] = e.open; }; }); var lvs = $('#wkSet', h); if (lvs) lvs.parentNode.ontoggle = function (e) { A.tab = e.target.open ? 1 : ''; }; var sud = $('[data-su]', h); if (sud) sud.ontoggle = function () { A.so = sud.open ? 1 : 0; }; // RM_SUR
  }
  function adClick(e) {
    if (pitchClick(e) || surClick(e)) return; if (e.target.closest('[data-wk-send]')) { A.po = !A.po; adPaint(); return; } // RM_PITCH
    var t = e.target.closest('[data-wk-aw],[data-wk-open],[data-wk-ref],[data-wk-inf],[data-wk-skip],[data-wk-settle],[data-wk-go]'); if (!t) return; var g = function (k) { return t.getAttribute('data-wk-' + k); };
    if (g('aw')) {
      if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Sure? Tap again'; return; } t.disabled = true;
      var wk = t.getAttribute('data-week'), W1 = A.d.aw.w.filter(function (x) { return x.week === wk; })[0], gv = g('aw') === '*' ? A.d.aw.keys.filter(function (k) { return !(A.d.link && k === 'bring') && W1.l[k] && !W1.l[k].g && W1.l[k].t.length; }).map(function (k) { return [k, W1.l[k].t[0][0]]; }) : [[g('aw'), t.getAttribute('data-who')]];
      adCall('spinAwardGive', { week: wk, give: gv }, 'Given. The money is in Pay rewards now.'); return;
    }
    if (g('open')) { B().openPerson(g('open')); return; } if (g('go')) { B().adminPage(g('go')); return; }
    if (g('settle')) { if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Sure? This cannot be undone. Tap again'; return; } t.disabled = true; adCall('spinWeekSettle', { week: g('settle') }, 'Settled. The money is in Pay rewards now.'); return; }
    if (g('inf') && !+t.getAttribute('data-on') && !t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Sure? Tap again'; return; }
    if (g('inf') || g('ref')) { t.disabled = true; adCall('spinInfSet', { id: g('inf') || '', ref: g('ref') || '', on: +t.getAttribute('data-on') }, 'Saved ✓'); return; }
    t.disabled = true; adCall('spinWeekSkip', { id: g('skip'), on: +t.getAttribute('data-on') }, 'Saved ✓');
  }
  function adSave(e) {
    e.preventDefault(); var f = e.target; if (f.id === 'suSet' || f.hasAttribute('data-su-give')) { surSubmit(f); return; } // RM_SUR
    if (f.id === 'tkSet') { var T = $('.error', f); T.textContent = ''; B().api('spinGapSave', { on: f.on.checked ? 1 : 0, p: [f.p0.value, f.p1.value, f.p2.value, f.p3.value] }).then(function (d) { A.d = d; adPaint(); B().toast('Saved ✓'); load(true); }).catch(function (er) { T.textContent = er.message; }); return; } // RM_GAP
    if (f.id === 'lnSet') { var L = $('.error', f); L.textContent = ''; W.lno = 0; B().api('spinLinkSave', { on: f.on.checked ? 1 : 0, p: f.p.value, a: f.a.value, m: f.m.value }).then(function (d) { A.d = d; adPaint(); B().toast('Saved ✓'); load(true); }).catch(function (er) { L.textContent = er.message; }); return; }
    if (f.id === 'awSet') {
      var Q = $('.error', f); Q.textContent = ''; W.awo = 0;
      B().api('spinAwardSave', { on: f.on.checked ? 1 : 0, list: A.d.aw.keys.filter(function (k) { return f['k_' + k] && f['k_' + k].checked; }).map(function (k) { return [k, f['a_' + k].value, f['m_' + k].value]; }) }).then(function (d) { A.d = d; adPaint(); B().toast('Saved ✓'); load(true); }).catch(function (er) { Q.textContent = /Unknown action/.test(er.message) ? 'Deploy the new Rewards script first.' : er.message; }); return;
    }
    if (f.id === 'waSet') { var R = $('.error', f); R.textContent = ''; B().api('spinWaSave', { link: f.link.value.trim(), all: f.who.value === '1' ? 1 : 0 }).then(function (d) { A.d = d; adPaint(); B().toast('Saved ✓'); load(true); }).catch(function (er) { R.textContent = /Unknown action/.test(er.message) ? 'Deploy the new Rewards script first.' : er.message; }); return; }
    if (f.id !== 'wkSet') return; var E = $('.error', f); E.textContent = '';
    B().api('spinWeekSave', { on: f.on.checked ? 1 : 0, from: f.from.value, dayN: f.dayN.value, dayP: f.dayP.value, big: f.big.value, inf: f.inf.checked ? 1 : 0, score: [f.s0.value, f.s1.value, f.s2.value], levels: A.d.levels.map(function (l, i) { return [f['n' + i].value, f['r' + i].value, f['p' + i].value]; }) })
      .then(function (d) { A.d = d; adPaint(); B().toast('Saved ✓'); load(true); if (window.RMSpin.refresh) window.RMSpin.refresh(); }).catch(function (er) { E.textContent = er.message; });
  }

  /* ------------------------------ taps ------------------------------ */
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-wk],[data-wk-do]'); if (!t) return; e.preventDefault(); e.stopPropagation();
    var id = t.getAttribute('data-wk-do'), k = t.getAttribute('data-wk');
    if (id) { var n = need(P(id)); if (n.length === 1 && n[0] === 'link') B().openPerson(id); else B().openComplete(id, n[0]); return; }
    if (k === 'nojoin') { lsSet('rm_inf_no_v3', Date.now() + 14 * 864e5); paint(); B().toast(tr('Hidden. You find it again in More.')); return; }
    if (k === 'wain') { var wm = mine(); if (wm) { lsSet(KI, wm.id + wm.wa); waSave('IN'); paint(); B().toast('✓ ' + tr('Thank you! See you in the group.')); } return; }
    if (k === 'login') { B().ensureMember(function () { load(true); }, 'Log in'); return; }
    if (k === 'how') openHow(); else if (k === 'list') openList(); else if (k === 'join') B().ensureMember(function () { load(true).then(function () { if (data() && data().inf) openHow(); else openList(); }); }, 'Log in to take part.');
    else if (k === 'share') shareLink(); else if (k === 'post') B().openMemory({});
    else if (k === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(link()) : Promise.reject()).then(function () { B().toast(tr('Copied.')); }, function () { var i = $('.wk-ln input'); if (i) i.select(); }); }
    else if (k === 'leave') { if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = tr('Sure? Then you earn no money this week. Tap again.'); return; } joinGo({ leave: 1 }).catch(function (er) { B().toast(tr(er.message), true); }); }
    else if (k === 'more') { W.more += 60; $('#wkList').innerHTML = listInner(); } else if (k === 'spin') openSpin(); else if (k === 'close') closeSpin(); else if (k === 'edit') { W.edit = true; paint(); }
    else if (k === 'wallet') { closeSpin(); window.RMSpin.earnings(); }
  }, true);

  function css() {
    if ($('#wkCss')) return; if (B() && B().addWords) B().addWords(WORDS);
    var s = document.createElement('style'); s.id = 'wkCss';
    s.textContent = '.wk{background:linear-gradient(180deg,#eef4ff,#fff 55%);border:1px solid #bcd0ee;border-radius:14px;padding:12px;margin:8px 0}.wk p{margin:6px 0;font-size:15px}.wk-h{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:0 10px}.wk-h b{font-size:17px}.wk-h small{color:#8a4b00;font-weight:700;font-size:13.5px}' +
      '.wk-n{display:flex;align-items:center;gap:10px;margin-top:6px}.wk-n>b{font-size:38px;line-height:1;color:#1f3a5f}.wk-n span{font-size:15px}.wk-n small{display:block;color:#5b6675;font-size:13.5px}.wk-bar{height:12px;border-radius:99px;background:#dbe4ee;overflow:hidden;margin-top:8px}.wk-bar i{display:block;height:100%;background:#2b8a3e;border-radius:99px;transition:width .5s}' +
      '.wk-lv{display:grid;grid-template-columns:repeat(auto-fit,minmax(72px,1fr));gap:6px;margin:8px 0}.wk-lv>div{border:1px solid #d5deea;border-radius:11px;background:#fff;padding:7px 3px;text-align:center;display:flex;flex-direction:column;line-height:1.25}.wk-lv b{font-size:14px;color:#51606f}.wk-lv em{font-style:normal;font-weight:800;font-size:20px;color:#1b5e33}.wk-lv small{font-size:12.5px;color:#51606f}.wk-lv .sp{color:#a84300;font-weight:700}.wk-lv .ok{background:#e3f5ea;border-color:#8fd0a3}.wk-lv .ok b{color:#1b5e33}' +
      '.wk-b{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.wk-b .btn{flex:1 1 130px;min-height:46px;margin:0}.wk>.link{min-height:44px;padding:8px 0;font-size:15px}.wk-day{color:#4d3800}.wk-won{background:#fff3bf;border-radius:10px;padding:8px 10px}.wk-sp{width:100%;min-height:50px;margin:8px 0;font-size:17px}' +
      '.wk-s h2{margin:0 36px 8px 0}.wk-s h3{margin:14px 0 6px}.wk-need{display:flex;flex-wrap:wrap;gap:6px}.wk-need span{background:#eef4ff;border-radius:99px;padding:6px 11px;font-size:15px}.wk-ul{list-style:none;margin:10px 0;padding:0}.wk-ul li{display:flex;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.wk-ul i{font-style:normal;font-size:22px;flex:none}.wk-ul small{display:block;color:#51606f;font-size:14px;line-height:1.4}' +
      '#wkFind{width:100%;margin:8px 0 4px;min-height:46px}button.warnbox.wk-w{border:1px solid #ffd8a8;border-radius:12px;padding:10px;cursor:pointer}.wk-w{width:100%;min-height:46px;text-align:center;font:inherit}.wk-p{display:flex;align-items:center;gap:10px;width:100%;border:0;border-top:1px solid var(--line);background:none;font:inherit;color:var(--text);text-align:left;padding:10px 2px;cursor:pointer}.wk-p>span:nth-child(2){flex:1;min-width:0}.wk-p b{display:block;overflow-wrap:anywhere}.wk-p small{display:block;color:#51606f;font-size:13.5px}.wk-p u{text-decoration:none;font-size:22px;color:#51606f}.wk-c{display:flex;flex-wrap:wrap;gap:4px;margin-top:3px}.wk-c em{font-style:normal;font-size:13px;background:#fff3e0;color:#7a3e00;border-radius:99px;padding:2px 8px}' +
      '.wk-av{flex:none;width:44px;height:44px;border-radius:50%;background:#dbe4ee;color:var(--brand);font-weight:700;display:flex;align-items:center;justify-content:center;overflow:hidden}.wk-av img,.wk-ph img{width:100%;height:100%;object-fit:cover}' +
      '.wk-ul strong{margin-left:auto;font-size:20px;color:#1b5e33}.wk-ln{background:#eef4ff;border:1px solid #bcd0ee;border-radius:12px;padding:10px 12px;margin:10px 0}.wk-ln input{width:100%;margin-top:6px;min-height:44px;font-size:14px;background:#fff}.wk .btn,.wk-s .btn{line-height:1.25}.wk-r .btn{margin:0;min-height:44px}#wkJoin{border-top:1px solid var(--line);margin-top:10px;padding-top:6px}#wkJoin span{font-size:16px}' +
      '.wk-ln p{margin:8px 0 0;font-size:15px}.wk-ln .link{min-height:44px;padding:6px 0;font-size:15px}.wk>.wk-ln{margin:10px 0 0;padding:10px 0 0;border:0;border-top:1px solid #bcd0ee;border-radius:0;background:none}.wk-q>.wk-av{flex:none}.wk-ln .link{display:block}.wk-gu{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center}.wk-gu b{font-size:17px;overflow-wrap:anywhere}.wk-gu small{display:block;color:#51606f;font-size:14px}.wk-gu .btn{grid-column:1/-1}.wk-wd{display:block;margin-top:10px;color:#51606f;font-size:13.5px}' +
      '.wk-ec h4{margin:14px 0 6px;font-size:16px;color:#fff}.wk-ec .wk-em strong{font-size:38px;line-height:1.15;overflow-wrap:anywhere}.wk-pr,.wk-sc{list-style:none;margin:0;padding:0}.wk-pr{display:grid;gap:6px}.wk-pr li{display:flex;align-items:center;gap:10px;min-width:0;padding:9px 12px;border-radius:12px;background:#fff;color:#17352a}.wk-pr i{flex:none;font-style:normal;font-size:26px}.wk-pr span{flex:1;min-width:0}.wk-pr b{display:block;font-size:16px}.wk-ec .wk-pr small{display:block;color:#41554c;font-size:14px;line-height:1.35}.wk-pr strong{flex:none;font-size:24px;color:#0a6b48}.wk-sc{margin-bottom:12px}.wk-sc li{display:flex;align-items:center;gap:10px;padding:4px 0;font-size:15.5px;line-height:1.35}.wk-sc b{flex:none;width:42px;padding:3px 0;border-radius:99px;background:#ffd84d;color:#3b2a00;text-align:center}@media (min-width:760px){.wk-pr{grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}}' +
      '.wk-who{display:flex;align-items:center;gap:8px;width:100%;min-height:46px;margin:8px 0;padding:7px 12px;border:1px solid #8fd0a3;border-radius:12px;background:#e3f5ea;color:#14532d;font:inherit;text-align:left;cursor:pointer}.wk-who i{flex:none;font-style:normal;font-size:20px}.wk-who b{flex:1;min-width:0;font-size:15px;line-height:1.3;overflow-wrap:anywhere}.wk-who span{flex:none;max-width:40%;font-size:14.5px;font-weight:700;text-decoration:underline}.wk-who.no{border-color:#d5deea;background:#f4f7fb;color:#33445a}.wk-bdg{flex:none;font-size:13px;font-weight:700}.wk-bdg em{font-style:normal}@media (max-width:760px){.mechip .wk-bdg{position:absolute;left:-7px;top:-6px;width:21px;height:21px;border-radius:50%;background:#ffd84d;font-size:12px;line-height:21px;text-align:center}.mechip .wk-bdg em{display:none}}' +
      '.wk-r{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:8px 0;background:#fff}.wk-r>span{font-size:20px}.wk-r>div{flex:1;min-width:0}.wk-r b{font-size:15px;overflow-wrap:anywhere}.wk-r small{display:block;color:#51606f;font-size:13.5px;line-height:1.35}.wk-r strong{font-size:19px;color:#1b5e33;white-space:nowrap}.wk-r .link{min-height:44px}#wkTo{border:1px solid #bcd0ee;background:#eef4ff;border-radius:12px;padding:10px 12px;margin:8px 0}#wkTo label{margin:0}#wkTo small{display:block;font-weight:400;color:#51606f;font-size:13.5px}#wkTo>div:not(.error){display:flex;gap:8px;margin-top:8px}#wkTo input{flex:1;min-width:0;font-size:18px}#wkTo .btn{margin:0;min-height:46px}' +
      '.wk-aw{display:block;width:100%;text-align:left;border:1px solid #f0d28a;background:#fff8e1;color:#4d3800;border-radius:12px;padding:11px 12px;margin:8px 0;font:inherit;font-size:15px;min-height:46px;cursor:pointer}.wk-first{color:#1b5e33!important;font-weight:600}.wk-ad{align-items:flex-start}.wk-ag{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:46px}.wk-ag .btn{flex:none;min-height:44px}.wk-ag small{display:inline}.wk-as{border-top:1px solid var(--line);padding:6px 0 10px}.wk-as>div{padding-left:30px}.wk-as input[type=number]{width:74px;min-height:44px}' +
      '.wk-wj>div:first-child{display:flex;align-items:center;gap:10px}.wk-wj span{min-width:0;flex:1}.wk-wl0{flex:none;display:flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:50%;background:#25d366}.wk-wl0 svg{width:26px;height:26px;fill:#fff}.wk-wj .wk-b .btn{flex:1 1 130px;margin:8px 0 6px}.wk-wj .btn.light{background:#fff;color:#0b6b3a;border:1px solid #0b6b3a}.wk-wj.big{padding:16px 14px;margin:34px 0 10px}.wk-wj.big b{font-size:19px;line-height:1.3}.wk-wj.big .wk-wl0{width:60px;height:60px}.wk-wj.big .wk-wl0 svg{width:36px;height:36px}.wk-wj.big a.btn:not(.light){min-height:54px;font-size:18px}' +
      '.wk-wa{background:#e7f8ee;border:1px solid #9bd8b3;border-radius:12px;padding:10px 12px;margin:10px 0}.wk-wa b{display:block;font-size:16px}.wk-wa small{display:block;color:#3f5247;font-size:13.5px;line-height:1.35}.wk-wa .btn{display:flex;align-items:center;justify-content:center;min-height:46px;margin:8px 0 6px;background:#0b6b3a;color:#fff;text-decoration:none;text-align:center}.wk-wl{display:flex;align-items:center;min-height:44px;font-size:15px}#waSet input[type=url]{width:100%;min-height:46px}#waSet input[type=radio]{width:22px;height:22px;margin:0}' +
      '.wk-ec{position:relative;margin:8px 0;padding:14px;border-radius:16px;background:linear-gradient(135deg,#064e3b,#0b7a55);color:#fff;overflow:hidden}.wk-ec .wk-jx{position:absolute;top:2px;right:2px;color:#d3f2e4;z-index:1}.wk-et{display:flex;align-items:center;gap:8px}.wk-et>div:first-child{flex:1;min-width:0}.wk-ec h3{margin:0;font-size:23px;line-height:1.25;color:#fff}.wk-ec small{font-size:13.5px;color:#c9efde}.wk-em{margin:6px 0 0;font-size:15px}.wk-em strong{display:block;font-size:40px;line-height:1.1;color:#ffd84d}.wk-ey{position:relative;flex:0 0 104px;height:104px;margin-top:14px}.wk-ey b{position:absolute;left:18px;bottom:0;font-size:64px;line-height:1.1}.wk-ey i{position:absolute;width:32px;height:32px;border-radius:50%;background:#ffd84d;border:3px solid #e0a800;color:#7a5200;font:800 17px/26px system-ui,sans-serif;text-align:center;box-sizing:border-box}.wk-ey i:nth-child(1){left:6px;top:12px}.wk-ey i:nth-child(2){left:38px;top:0}.wk-ey i:nth-child(3){left:70px;top:14px}@media (prefers-reduced-motion:no-preference){.wk-ey i{animation:wkCoin 2.4s ease-in-out infinite}.wk-ey i:nth-child(2){animation-delay:.4s}.wk-ey i:nth-child(3){animation-delay:.8s}}@keyframes wkCoin{0%,100%{transform:none}50%{transform:translateY(9px)}}' +
      '.wk-eb{margin:8px 0 0;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.13);font-size:15px;font-weight:600}.wk-el{display:grid;grid-template-columns:repeat(auto-fit,minmax(62px,1fr));gap:6px;margin:10px 0}.wk-el div{min-width:0;padding:8px 2px;border-radius:10px;background:#fff;text-align:center}.wk-el b{display:block;font-size:18px;color:#064e3b}.wk-el small{display:block;font-size:13px;color:#41554c}.wk-es{margin:0 0 10px;font-size:14.5px;line-height:1.4}.wk-ec .btn{display:block;background:#ffd84d;color:#3b2a00;font-weight:800;min-height:50px;margin:0;font-size:17px}.wk-ef{display:block;margin-top:8px;text-align:center}html.big-text .wk-el{grid-template-columns:1fr 1fr}' +
      '.wk-jl{padding:4px 12px 12px!important}.wk-jh{display:flex;align-items:center;gap:10px}.wk-jh>span:first-child{font-size:32px}.wk-jh>span:nth-child(2){flex:1;min-width:0;padding-top:6px}.wk-jh b{display:block;font-size:18px}.wk-jh small{display:block;color:#51606f;font-size:14px;line-height:1.35}.wk-jh .wk-jx{margin-right:-10px}.wk-js{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0 8px}.wk-js div{min-width:0;padding:8px 4px;border-radius:12px;background:rgba(255,255,255,.75);text-align:center}.wk-js i{display:block;font-style:normal;font-size:24px}.wk-js small{display:block;color:inherit;font-size:13.5px;line-height:1.3;overflow-wrap:anywhere}html.big-text .wk-js{grid-template-columns:1fr;gap:4px}html.big-text .wk-js div{display:flex;align-items:center;gap:10px;padding:4px 10px;text-align:left}@media (max-width:345px){.wk-js{grid-template-columns:1fr;gap:4px}.wk-js div{display:flex;align-items:center;gap:10px;padding:4px 10px;text-align:left}}.wk-jl p{margin:0 0 8px;font-size:14.5px}.wk-jb{flex:1;min-width:0;display:flex;align-items:center;gap:10px;border:0;background:none;font:inherit;color:inherit;text-align:left;padding:10px 0 10px 12px;min-height:56px;cursor:pointer}.wk-jb span:first-child{font-size:26px}.wk-jb span:nth-child(2){flex:1;min-width:0}.wk-jb b{display:block;font-size:16px}.wk-jb small{display:block;color:#51606f;font-size:14px}.wk-jb i{font-style:normal;font-size:24px}.wk-jx{border:0;background:none;color:#51606f;font-size:16px;min-width:44px;min-height:44px;cursor:pointer}' +
      '.wk-g{display:flex;flex-direction:column;margin:16px 0 6px}.wk-g b{font-size:16.5px}.wk-g small{color:#5b6675;font-size:13.5px}.wk-x{border:1px solid var(--line);border-radius:12px;margin:8px 0;background:#fff}.wk-x summary{display:flex;align-items:center;gap:10px;padding:9px 11px;cursor:pointer;list-style:none}.wk-x summary::-webkit-details-marker{display:none}.wk-x summary>span:nth-child(2){flex:1;min-width:0}.wk-x small{display:block;color:#51606f;font-size:13.5px}.wk-x .bad{color:#b42318;font-weight:600}.wk-x strong{font-size:20px;color:#1b5e33}' +
      '.wk-q{display:flex;gap:10px;align-items:center;border-top:1px solid var(--line);padding:9px 11px}.wk-q>span{flex:1;min-width:0}.wk-q b{overflow-wrap:anywhere}.wk-q.off{opacity:.55}.wk-q .btn{flex:none;min-height:44px;margin:0;max-width:96px;white-space:normal;line-height:1.2}.wk-ph{flex:none;width:64px;height:64px;border-radius:10px;border:0;padding:0;overflow:hidden;background:#dbe4ee;cursor:pointer;font-size:24px}.wk-t{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:8px 2px}.wk-t b{font-size:20px;color:#1b5e33}' +
      '.wk-su{background:linear-gradient(180deg,#fff4d6,#fff 70%);border:2px solid #e8b93c;border-radius:14px;padding:12px;margin:8px 0}.wk-su p{margin:8px 0;font-size:15px}.wk-su>small{color:#5b6675;font-size:13.5px}.wk-sa{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 10px}.wk-sa strong{font-size:34px;line-height:1.2;color:#8a4b00}.wk-sa span{font-size:16px;font-weight:700}.wk-sx{border:1px solid #e8b93c;border-radius:12px;background:#fffaf0;padding:11px;margin:8px 0}.wk-sx small{display:block;color:#51606f;font-size:14px;margin-top:3px}.wk-co{border:1px solid var(--line);border-radius:12px;padding:8px 11px;margin:10px 0}.wk-cr{display:flex;justify-content:space-between;gap:10px;padding:4px 0;font-size:15px}.wk-ct{border-top:1px solid var(--line);font-weight:700}' +
      '.wk-set{border-top:1px solid var(--line);margin-top:14px}.wk-set summary{min-height:44px;padding:11px 0;cursor:pointer;font-weight:700}.wk-on{display:flex;align-items:center;gap:8px;min-height:44px}.wk-on input{width:22px;height:22px}.wk-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:10px 0}.wk-row b{flex-basis:100%}.wk-row input{width:84px}.wk-gr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:10px 0;font-size:14px}.wk-gr input{width:100%}';
    document.head.appendChild(s);
  }
  /** The link #influencer (Admin > Tools > Weekly rewards and influencers sends it) opens the join page, after the language and login screens. */
  function fromHash() {
    if (!/^#influencer$/.test(location.hash)) return; history.replaceState(null, '', location.pathname + location.search);
    var go = function (n) { var sh = $('#sheet'); if (!B() || !B().ready() || (sh && !sh.classList.contains('hidden')) || $('.hm-intro') || (!W.at && !W.off)) { if (B() && B().ready() && !W.at) load(); if (n) setTimeout(function () { go(n - 1); }, 700); return; } if (data() && data().inf) openHow(); }; go(80);
  }
  window.addEventListener('hashchange', fromHash); fromHash();
  /** For every "share" button beside points and rewards: an invitation with my own link, nothing about points or money. */
  function inviteText() { return (SHARE[B().lang()] || SHARE.en) + '\n👉 ' + (B().meId() ? link() : location.origin + location.pathname); }
  window.RMWeek = { whoHtml: function () { if (!B()) return ''; css(); return '<div id="wkWho">' + whoInner() + '</div>'; }, badge: badge, account: account, sees: sees, known: known, inviteText: inviteText, awardName: function (k, en) { return AW[k] ? AW[k][0] + ' ' + (en ? AW[k][1] : tr(AW[k][1])) : ''; }, inviteWa: function () { return waHtml(1); }, homeHtml: homeHtml, walletHtml: walletHtml, how: openHow, list: openList, spin: openSpin, adminTools: adminTools, stale: stale, load: load, live: function () { var d = data(); return !!(d && d.live); }, inf: function () { var d = data(), m = mine(); return d && d.inf ? (m && m.inf.on ? 2 : 1) : 0; }, plan: data };

  /* Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var WORDS = {
    /* RM_SUR */
    'Weekly surprise': ['ആഴ്ചയിലെ സർപ്രൈസ്', 'हफ़्ते का सरप्राइज़', 'ವಾರದ ಸರ್ಪ್ರೈಸ್'],
    '{n} winners get {a} each': ['{n} വിജയികൾക്ക് {a} വീതം', '{n} विजेता, हर एक को {a}', '{n} ವಿಜೇತರಿಗೆ ತಲಾ {a}'],
    'One winner gets {a}': ['ഒരു വിജയിക്ക് {a}', 'एक विजेता को {a}', 'ಒಬ್ಬ ವಿಜೇತರಿಗೆ {a}'],
    'This week is over': ['ഈ ആഴ്ച കഴിഞ്ഞു', 'यह हफ़्ता ख़त्म हुआ', 'ಈ ವಾರ ಮುಗಿದಿದೆ'],
    'The admin is checking who won.': ['ആരാണ് ജയിച്ചത് എന്ന് അഡ്മിൻ പരിശോധിക്കുന്നു.', 'एडमिन देख रहे हैं कि कौन जीता।', 'ಯಾರು ಗೆದ್ದರು ಎಂದು ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸುತ್ತಿದ್ದಾರೆ.'],
    'Only for influencers. Everything from Monday to Sunday counts. The admin checks and gives it after Sunday.': ['ഇൻഫ്ലുവൻസർമാർക്ക് മാത്രം. തിങ്കൾ മുതൽ ഞായർ വരെ ചെയ്തതെല്ലാം കണക്കാക്കും. ഞായറാഴ്ചയ്ക്ക് ശേഷം അഡ്മിൻ പരിശോധിച്ച് നൽകും.', 'सिर्फ़ इन्फ्लुएंसर के लिए। सोमवार से रविवार तक का सब कुछ गिना जाता है। रविवार के बाद एडमिन जाँचकर देते हैं।', 'ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್‌ಗಳಿಗೆ ಮಾತ್ರ. ಸೋಮವಾರದಿಂದ ಭಾನುವಾರದವರೆಗೆ ಮಾಡಿದ್ದೆಲ್ಲ ಲೆಕ್ಕಕ್ಕೆ. ಭಾನುವಾರದ ನಂತರ ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸಿ ಕೊಡುತ್ತಾರೆ.'],
    'Weekly surprise, won by {n}': ['ആഴ്ചയിലെ സർപ്രൈസ് നേടിയത്: {n}', 'हफ़्ते का सरप्राइज़ जीता: {n}', 'ವಾರದ ಸರ್ಪ್ರೈಸ್ ಗೆದ್ದವರು: {n}'],
    'This week also a surprise of {a}': ['ഈ ആഴ്ച {a}-ന്റെ സർപ്രൈസും', 'इस हफ़्ते {a} का सरप्राइज़ भी', 'ಈ ವಾರ {a} ಸರ್ಪ್ರೈಸ್ ಕೂಡ'],
    'From Monday also a surprise of {a}': ['തിങ്കളാഴ്ച മുതൽ {a}-ന്റെ സർപ്രൈസും', 'सोमवार से {a} का सरप्राइज़ भी', 'ಸೋಮವಾರದಿಂದ {a} ಸರ್ಪ್ರೈಸ್ ಕೂಡ'],
    /* RM_CLEAR */
    'Up to {a}': ['{a} വരെ', '{a} तक', '{a} ವರೆಗೆ'],
    'in one week': ['ഒരാഴ്ചയിൽ', 'एक हफ़्ते में', 'ಒಂದು ವಾರದಲ್ಲಿ'],
    'What you can win every week': ['ഓരോ ആഴ്ചയും നേടാവുന്നത്', 'हर हफ़्ते क्या जीत सकते हैं', 'ಪ್ರತಿ ವಾರ ಏನು ಗೆಲ್ಲಬಹುದು'],
    'Weekly spin': ['ആഴ്ചയിലെ സ്പിൻ', 'हफ़्ते का स्पिन', 'ವಾರದ ಸ್ಪಿನ್'],
    'One winner among all who reach score {n}': ['സ്കോർ {n} എത്തുന്നവരിൽ ഒരാൾക്ക്', 'स्कोर {n} तक पहुँचने वालों में से एक विजेता', 'ಸ್ಕೋರ್ {n} ತಲುಪಿದವರಲ್ಲಿ ಒಬ್ಬ ವಿಜೇತರು'],
    'Your score': ['നിങ്ങളുടെ സ്കോർ', 'आपका स्कोर', 'ನಿಮ್ಮ ಸ್ಕೋರ್'],
    'Everybody with score {n}. It starts at {a} for score {m}.': ['സ്കോർ {n} നേടുന്ന എല്ലാവർക്കും. സ്കോർ {m}-ന് {a} മുതൽ.', 'स्कोर {n} वाले सभी को। स्कोर {m} पर {a} से शुरू।', 'ಸ್ಕೋರ್ {n} ಪಡೆದ ಎಲ್ಲರಿಗೂ. ಸ್ಕೋರ್ {m} ಕ್ಕೆ {a} ಇಂದ ಆರಂಭ.'],
    'Most relatives joined': ['ഏറ്റവും കൂടുതൽ ബന്ധുക്കളെ ചേർത്തയാൾ', 'सबसे ज़्यादा रिश्तेदार जोड़े', 'ಅತಿ ಹೆಚ್ಚು ಸಂಬಂಧಿಕರನ್ನು ಸೇರಿಸಿದವರು'],
    'One winner, at least {n} relatives': ['ഒരു വിജയി, കുറഞ്ഞത് {n} ബന്ധുക്കൾ', 'एक विजेता, कम से कम {n} रिश्तेदार', 'ಒಬ್ಬ ವಿಜೇತರು, ಕನಿಷ್ಠ {n} ಸಂಬಂಧಿಕರು'],
    'A relative joins with your link': ['നിങ്ങളുടെ ലിങ്ക് വഴി ഒരു ബന്ധു ചേരുമ്പോൾ', 'आपके लिंक से एक रिश्तेदार जुड़े', 'ನಿಮ್ಮ ಲಿಂಕ್ ಮೂಲಕ ಒಬ್ಬ ಸಂಬಂಧಿಕರು ಸೇರಿದಾಗ'],
    'You find an ancestor': ['നിങ്ങൾ ഒരു പൂർവ്വികനെ കണ്ടെത്തുമ്പോൾ', 'आप एक पूर्वज खोजें', 'ನೀವು ಒಬ್ಬ ಪೂರ್ವಜರನ್ನು ಕಂಡುಹಿಡಿದಾಗ'],
    'New ancestor: {n}': ['പുതിയ പൂർവ്വികൻ: {n}', 'नया पूर्वज: {n}', 'ಹೊಸ ಪೂರ್ವಜರು: {n}'],
    'A father or mother at the top of a line, with the name of who told you, approved by the admin.': ['കുടുംബനിരയുടെ മുകളിൽ ചേർക്കുന്ന പിതാവോ മാതാവോ. ആരാണ് പറഞ്ഞതെന്ന് എഴുതണം, അഡ്മിൻ അംഗീകരിക്കണം.', 'वंश में सबसे ऊपर जुड़ने वाले पिता या माता। किसने बताया, यह लिखें और एडमिन की मंज़ूरी ज़रूरी है।', 'ವಂಶದ ಮೇಲ್ಭಾಗದಲ್ಲಿ ಸೇರುವ ತಂದೆ ಅಥವಾ ತಾಯಿ. ಯಾರು ಹೇಳಿದರು ಎಂದು ಬರೆಯಿರಿ, ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಬೇಕು.'], // RM_ROOTS
    'You complete a profile': ['ഒരു പ്രൊഫൈൽ പൂർത്തിയാക്കുമ്പോൾ', 'आप एक प्रोफ़ाइल पूरा करें', 'ನೀವು ಒಂದು ಪ್ರೊಫೈಲ್ ಪೂರ್ಣಗೊಳಿಸಿದಾಗ'],
    '{n} relatives like your memories': ['{n} ബന്ധുക്കൾ നിങ്ങളുടെ ഓർമ്മകൾ ലൈക്ക് ചെയ്യുമ്പോൾ', '{n} रिश्तेदार आपकी यादें पसंद करें', '{n} ಸಂಬಂಧಿಕರು ನಿಮ್ಮ ನೆನಪುಗಳನ್ನು ಲೈಕ್ ಮಾಡಿದಾಗ'],
    '{n}, you are logged in as an influencer': ['{n}, നിങ്ങൾ ഇൻഫ്ലുവൻസറായി ലോഗിൻ ചെയ്തിരിക്കുന്നു', '{n}, आप इन्फ़्लुएंसर के रूप में लॉग इन हैं', '{n}, ನೀವು ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಆಗಿ ಲಾಗಿನ್ ಆಗಿದ್ದೀರಿ'],
    'My page': ['എന്റെ പേജ്', 'मेरा पेज', 'ನನ್ನ ಪುಟ'],
    'Influencer': ['ഇൻഫ്ലുവൻസർ', 'इन्फ़्लुएंसर', 'ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್'],
    'You are not an influencer yet.': ['നിങ്ങൾ ഇതുവരെ ഇൻഫ്ലുവൻസർ അല്ല.', 'आप अभी इन्फ़्लुएंसर नहीं हैं।', 'ನೀವು ಇನ್ನೂ ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಅಲ್ಲ.'],
    /* RM_LINK */
    'My invite link': ['എന്റെ ക്ഷണ ലിങ്ക്', 'मेरा निमंत्रण लिंक', 'ನನ್ನ ಆಹ್ವಾನ ಲಿಂಕ್'],
    '{n} joined': ['{n} പേർ ചേർന്നു', '{n} जुड़े', '{n} ಮಂದಿ ಸೇರಿದ್ದಾರೆ'],
    '{n} counted': ['{n} എണ്ണി', '{n} गिने गए', '{n} ಎಣಿಕೆಯಾಗಿದೆ'],
    'Nobody has joined yet. Send your link to a relative.': ['ഇതുവരെ ആരും ചേർന്നിട്ടില്ല. ഒരു ബന്ധുവിന് ലിങ്ക് അയയ്ക്കൂ.', 'अभी कोई नहीं जुड़ा। किसी रिश्तेदार को अपना लिंक भेजें।', 'ಇನ್ನೂ ಯಾರೂ ಸೇರಿಲ್ಲ. ಒಬ್ಬ ಸಂಬಂಧಿಕರಿಗೆ ನಿಮ್ಮ ಲಿಂಕ್ ಕಳುಹಿಸಿ.'],
    '{p} points for every relative who joins': ['ചേരുന്ന ഓരോ ബന്ധുവിനും {p} പോയിന്റ്', 'जुड़ने वाले हर रिश्तेदार पर {p} पॉइंट', 'ಸೇರುವ ಪ್ರತಿ ಸಂಬಂಧಿಕರಿಗೆ {p} ಅಂಕಗಳು'],
    '{a} for the most relatives in a week, at least {m}': ['ആഴ്ചയിൽ ഏറ്റവും കൂടുതൽ ബന്ധുക്കളെ ചേർത്താൽ {a}, കുറഞ്ഞത് {m}', 'हफ़्ते में सबसे ज़्यादा रिश्तेदार जोड़ने पर {a}, कम से कम {m}', 'ವಾರದಲ್ಲಿ ಅತಿ ಹೆಚ್ಚು ಸಂಬಂಧಿಕರನ್ನು ಸೇರಿಸಿದರೆ {a}, ಕನಿಷ್ಠ {m}'],
    '{a} every week for the most relatives who join': ['ഏറ്റവും കൂടുതൽ ബന്ധുക്കളെ ചേർക്കുന്നയാൾക്ക് ആഴ്ചതോറും {a}', 'सबसे ज़्यादा रिश्तेदार जोड़ने वाले को हर हफ़्ते {a}', 'ಅತಿ ಹೆಚ್ಚು ಸಂಬಂಧಿಕರನ್ನು ಸೇರಿಸುವವರಿಗೆ ಪ್ರತಿ ವಾರ {a}'],
    'See who joined': ['ആരൊക്കെ ചേർന്നു എന്ന് കാണാം', 'देखें कौन जुड़ा', 'ಯಾರು ಸೇರಿದ್ದಾರೆ ನೋಡಿ'],
    'Joined through my link': ['എന്റെ ലിങ്ക് വഴി ചേർന്നവർ', 'मेरे लिंक से जुड़े', 'ನನ್ನ ಲಿಂಕ್ ಮೂಲಕ ಸೇರಿದವರು'],
    'Counted': ['എണ്ണി', 'गिना गया', 'ಎಣಿಕೆಯಾಗಿದೆ'],
    'Counts when they open RootMap on one more day': ['മറ്റൊരു ദിവസം കൂടി RootMap തുറക്കുമ്പോൾ എണ്ണും', 'एक और दिन RootMap खोलने पर गिना जाएगा', 'ಇನ್ನೊಂದು ದಿನ RootMap ತೆರೆದಾಗ ಎಣಿಕೆಯಾಗುತ್ತದೆ'],
    'Counts from Monday, {d}': ['തിങ്കൾ, {d} മുതൽ എണ്ണും', 'सोमवार, {d} से गिना जाएगा', 'ಸೋಮವಾರ, {d} ರಿಂದ ಎಣಿಕೆ'],
    'Your own phone, does not count': ['നിങ്ങളുടെ സ്വന്തം ഫോൺ, എണ്ണില്ല', 'आपका ही फ़ोन, नहीं गिना जाता', 'ನಿಮ್ಮದೇ ಫೋನ್, ಎಣಿಕೆಯಿಲ್ಲ'],
    'Does not count. Ask the admin.': ['എണ്ണില്ല. അഡ്മിനോട് ചോദിക്കൂ.', 'नहीं गिना जाता। एडमिन से पूछें।', 'ಎಣಿಕೆಯಿಲ್ಲ. ಅಡ್ಮಿನ್ ಅವರನ್ನು ಕೇಳಿ.'],
    'Most relatives this week': ['ഈ ആഴ്ച ഏറ്റവും കൂടുതൽ ബന്ധുക്കൾ', 'इस हफ़्ते सबसे ज़्यादा रिश्तेदार', 'ಈ ವಾರ ಅತಿ ಹೆಚ್ಚು ಸಂಬಂಧಿಕರು'],
    'Last winner: {n}': ['കഴിഞ്ഞ വിജയി: {n}', 'पिछले विजेता: {n}', 'ಕಳೆದ ವಿಜೇತರು: {n}'],
    '{n} invited you to our family tree': ['{n} നിങ്ങളെ നമ്മുടെ കുടുംബവൃക്ഷത്തിലേക്ക് ക്ഷണിച്ചു', '{n} ने आपको हमारे परिवार वृक्ष में बुलाया है', '{n} ನಿಮ್ಮನ್ನು ನಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷಕ್ಕೆ ಆಹ್ವಾನಿಸಿದ್ದಾರೆ'],
    'Log in with your mobile number to join.': ['ചേരാൻ മൊബൈൽ നമ്പർ വെച്ച് ലോഗിൻ ചെയ്യൂ.', 'जुड़ने के लिए अपने मोबाइल नंबर से लॉग इन करें।', 'ಸೇರಲು ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯಿಂದ ಲಾಗಿನ್ ಆಗಿ.'],
    'Join the family': ['കുടുംബത്തിൽ ചേരൂ', 'परिवार से जुड़ें', 'ಕುಟುಂಬಕ್ಕೆ ಸೇರಿ'],
    /* RM_AWARD */
    'Weekly awards': ['ആഴ്ചയിലെ അവാർഡുകൾ', 'हफ़्ते के अवॉर्ड', 'ವಾರದ ಪ್ರಶಸ್ತಿಗಳು'],
    'Weekly award': ['ആഴ്ചയിലെ അവാർഡ്', 'हफ़्ते का अवॉर्ड', 'ವಾರದ ಪ್ರಶಸ್ತಿ'],
    'One winner for each award, every week. For all ages. The admin checks and gives them on Monday.': ['ഓരോ അവാർഡിനും ആഴ്ചതോറും ഒരു വിജയി. എല്ലാ പ്രായക്കാർക്കും. അഡ്മിൻ പരിശോധിച്ച് തിങ്കളാഴ്ച നൽകും.', 'हर अवॉर्ड का हर हफ़्ते एक विजेता। हर उम्र के लिए। एडमिन जाँचकर सोमवार को देते हैं।', 'ಪ್ರತಿ ಪ್ರಶಸ್ತಿಗೆ ವಾರಕ್ಕೆ ಒಬ್ಬ ವಿಜೇತರು. ಎಲ್ಲ ವಯಸ್ಸಿನವರಿಗೂ. ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸಿ ಸೋಮವಾರ ನೀಡುತ್ತಾರೆ.'],
    'You are first in: {n}': ['നിങ്ങൾ ഒന്നാമതാണ്: {n}', 'आप पहले नंबर पर हैं: {n}', 'ನೀವು ಮೊದಲ ಸ್ಥಾನದಲ್ಲಿದ್ದೀರಿ: {n}'],
    '{n} weekly awards, up to {a}': ['ആഴ്ചയിൽ {n} അവാർഡുകൾ, {a} വരെ', 'हर हफ़्ते {n} अवॉर्ड, {a} तक', 'ವಾರಕ್ಕೆ {n} ಪ್ರಶಸ್ತಿಗಳು, {a} ವರೆಗೆ'],
    '{n} weekly awards': ['ആഴ്ചയിൽ {n} അവാർഡുകൾ', 'हर हफ़्ते {n} अवॉर्ड', 'ವಾರಕ್ಕೆ {n} ಪ್ರಶಸ್ತಿಗಳು'],
    'at least {n}': ['കുറഞ്ഞത് {n}', 'कम से कम {n}', 'ಕನಿಷ್ಠ {n}'],
    'You': ['നിങ്ങൾ', 'आप', 'ನೀವು'],
    'Nobody yet. You can be the first!': ['ഇതുവരെ ആരുമില്ല. ഒന്നാമതാകാം!', 'अभी कोई नहीं। आप पहले हो सकते हैं!', 'ಇನ್ನೂ ಯಾರೂ ಇಲ್ಲ. ನೀವೇ ಮೊದಲಿಗರಾಗಬಹುದು!'],
    'My number: {n}': ['എന്റെ എണ്ണം: {n}', 'मेरी गिनती: {n}', 'ನನ್ನ ಸಂಖ್ಯೆ: {n}'],
    'Last winners': ['കഴിഞ്ഞ വിജയികൾ', 'पिछले विजेता', 'ಕಳೆದ ವಿಜೇತರು'],
    'Topper of the week, everything together': ['ആഴ്ചയിലെ ടോപ്പർ, എല്ലാം ചേർത്ത്', 'हफ़्ते का टॉपर, सब मिलाकर', 'ವಾರದ ಟಾಪರ್, ಎಲ್ಲವೂ ಸೇರಿ'],
    'Most points of the week': ['ആഴ്ചയിലെ ഏറ്റവും കൂടുതൽ പോയിന്റ്', 'हफ़्ते के सबसे ज़्यादा पॉइंट', 'ವಾರದ ಅತಿ ಹೆಚ್ಚು ಅಂಕಗಳು'],
    'Most liked memories': ['ഏറ്റവും കൂടുതൽ ലൈക്ക് കിട്ടിയ ഓർമ്മകൾ', 'सबसे ज़्यादा पसंद की गई यादें', 'ಅತಿ ಹೆಚ್ಚು ಲೈಕ್ ಪಡೆದ ನೆನಪುಗಳು'],
    'Different relatives who liked': ['ലൈക്ക് ചെയ്ത വ്യത്യസ്ത ബന്ധുക്കൾ', 'पसंद करने वाले अलग-अलग रिश्तेदार', 'ಲೈಕ್ ಮಾಡಿದ ಬೇರೆ ಬೇರೆ ಸಂಬಂಧಿಕರು'],
    'Added the most family members': ['ഏറ്റവും കൂടുതൽ അംഗങ്ങളെ ചേർത്തത്', 'सबसे ज़्यादा सदस्य जोड़े', 'ಅತಿ ಹೆಚ್ಚು ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿದವರು'],
    'Approved by the admin': ['അഡ്മിൻ അംഗീകരിച്ചത്', 'एडमिन ने मंज़ूर किए', 'ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಿದವು'],
    'Most 100% profiles': ['ഏറ്റവും കൂടുതൽ 100% പ്രൊഫൈലുകൾ', 'सबसे ज़्यादा 100% प्रोफ़ाइल', 'ಅತಿ ಹೆಚ್ಚು 100% ಪ್ರೊಫೈಲ್‌ಗಳು'],
    'Name, clear photo, birth year, place and family link': ['പേര്, വ്യക്തമായ ഫോട്ടോ, ജനിച്ച വർഷം, സ്ഥലം, കുടുംബ ബന്ധം', 'नाम, साफ़ फ़ोटो, जन्म का साल, जगह और पारिवारिक रिश्ता', 'ಹೆಸರು, ಸ್ಪಷ್ಟ ಫೋಟೋ, ಹುಟ್ಟಿದ ವರ್ಷ, ಸ್ಥಳ ಮತ್ತು ಕುಟುಂಬ ಸಂಬಂಧ'],
    'Brought the most relatives': ['ഏറ്റവും കൂടുതൽ ബന്ധുക്കളെ കൊണ്ടുവന്നത്', 'सबसे ज़्यादा रिश्तेदार लाए', 'ಅತಿ ಹೆಚ್ಚು ಸಂಬಂಧಿಕರನ್ನು ಕರೆತಂದವರು'],
    'With their own link': ['സ്വന്തം ലിങ്ക് വഴി', 'अपने लिंक से', 'ತಮ್ಮ ಸ್ವಂತ ಲಿಂಕ್ ಮೂಲಕ'],
    'Most voice stories': ['ഏറ്റവും കൂടുതൽ ശബ്ദ കഥകൾ', 'सबसे ज़्यादा आवाज़ में कहानियाँ', 'ಅತಿ ಹೆಚ್ಚು ಧ್ವನಿ ಕಥೆಗಳು'],
    'Heard by the admin': ['അഡ്മിൻ കേട്ടത്', 'एडमिन ने सुनी हुई', 'ಅಡ್ಮಿನ್ ಕೇಳಿದವು'],
    'Added the most birthdays': ['ഏറ്റവും കൂടുതൽ ജന്മദിനങ്ങൾ ചേർത്തത്', 'सबसे ज़्यादा जन्मदिन जोड़े', 'ಅತಿ ಹೆಚ್ಚು ಹುಟ್ಟುಹಬ್ಬ ಸೇರಿಸಿದವರು'],
    'Day, month and year': ['ദിവസം, മാസം, വർഷം', 'दिन, महीना और साल', 'ದಿನ, ತಿಂಗಳು ಮತ್ತು ವರ್ಷ'],
    'Corrected the most profiles': ['ഏറ്റവും കൂടുതൽ പ്രൊഫൈലുകൾ തിരുത്തിയത്', 'सबसे ज़्यादा प्रोफ़ाइल सुधारे', 'ಅತಿ ಹೆಚ್ಚು ಪ್ರೊಫೈಲ್ ತಿದ್ದಿದವರು'],
    'Each person counts once': ['ഓരോ ആളും ഒരിക്കൽ മാത്രം', 'हर व्यक्ति एक बार गिना जाता है', 'ಪ್ರತಿ ವ್ಯಕ್ತಿ ಒಮ್ಮೆ ಮಾತ್ರ'],
    'Most time on RootMap': ['RootMap-ൽ ഏറ്റവും കൂടുതൽ സമയം', 'RootMap पर सबसे ज़्यादा समय', 'RootMap ನಲ್ಲಿ ಅತಿ ಹೆಚ್ಚು ಸಮಯ'],
    'At most 60 minutes a day count': ['ദിവസം 60 മിനിറ്റ് വരെ മാത്രം', 'एक दिन में ज़्यादा से ज़्यादा 60 मिनट', 'ದಿನಕ್ಕೆ ಗರಿಷ್ಠ 60 ನಿಮಿಷ'],
    'Came on the most days': ['ഏറ്റവും കൂടുതൽ ദിവസം വന്നത്', 'सबसे ज़्यादा दिन आए', 'ಅತಿ ಹೆಚ್ಚು ದಿನ ಬಂದವರು'],
    'Days of the week': ['ആഴ്ചയിലെ ദിവസങ്ങൾ', 'हफ़्ते के दिन', 'ವಾರದ ದಿನಗಳು'],
    'Zero rejections': ['ഒന്നും നിരസിക്കപ്പെട്ടില്ല', 'एक भी नामंज़ूर नहीं', 'ಒಂದೂ ತಿರಸ್ಕಾರವಿಲ್ಲ'],
    'Everything they sent was approved': ['അയച്ചതെല്ലാം അംഗീകരിച്ചു', 'भेजा हुआ सब मंज़ूर हुआ', 'ಕಳುಹಿಸಿದ್ದೆಲ್ಲ ಅನುಮೋದನೆಯಾಯಿತು'],
    'I follow the rules. If I am under 18, my father or mother agrees.': ['ഞാൻ നിയമങ്ങൾ പാലിക്കും. 18 വയസ്സിൽ താഴെയാണെങ്കിൽ എന്റെ മാതാപിതാക്കൾക്ക് സമ്മതമാണ്.', 'मैं नियम मानूँगा/मानूँगी। अगर मैं 18 से छोटा/छोटी हूँ, तो मेरे माता या पिता सहमत हैं।', 'ನಾನು ನಿಯಮ ಪಾಲಿಸುತ್ತೇನೆ. ನನಗೆ 18 ವರ್ಷ ಆಗಿಲ್ಲದಿದ್ದರೆ, ನನ್ನ ತಂದೆ ಅಥವಾ ತಾಯಿ ಒಪ್ಪಿದ್ದಾರೆ.'],
    'All ages can join.': ['എല്ലാ പ്രായക്കാർക്കും ചേരാം.', 'हर उम्र के लोग जुड़ सकते हैं।', 'ಎಲ್ಲ ವಯಸ್ಸಿನವರೂ ಸೇರಬಹುದು.'],
    'Please type the number of your father or mother.': ['അച്ഛന്റെയോ അമ്മയുടെയോ നമ്പർ എഴുതൂ.', 'कृपया अपने पिता या माता का नंबर लिखें।', 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ತಂದೆ ಅಥವಾ ತಾಯಿಯ ಸಂಖ್ಯೆ ಬರೆಯಿರಿ.'],
    /* RM_WA */
    'One last step: join our WhatsApp group': ['അവസാന പടി: ഞങ്ങളുടെ WhatsApp ഗ്രൂപ്പിൽ ചേരൂ', 'आख़िरी कदम: हमारे WhatsApp ग्रुप से जुड़ें', 'ಕೊನೆಯ ಹಂತ: ನಮ್ಮ WhatsApp ಗುಂಪಿಗೆ ಸೇರಿ'],
    'For all influencers: questions, news and help': ['എല്ലാ ഇൻഫ്ലുവൻസർമാർക്കും: ചോദ്യങ്ങൾ, വാർത്തകൾ, സഹായം', 'सभी इन्फ्लुएंसरों के लिए: सवाल, खबरें और मदद', 'ಎಲ್ಲಾ ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್‌ಗಳಿಗೆ: ಪ್ರಶ್ನೆ, ಸುದ್ದಿ, ಸಹಾಯ'],
    'Are you in the WhatsApp group now?': ['നിങ്ങൾ ഇപ്പോൾ WhatsApp ഗ്രൂപ്പിൽ ഉണ്ടോ?', 'क्या आप अब WhatsApp ग्रुप में हैं?', 'ನೀವು ಈಗ WhatsApp ಗುಂಪಿನಲ್ಲಿದ್ದೀರಾ?'],
    'In WhatsApp you must also tap Join.': ['WhatsApp-ലും Join എന്നതിൽ തൊടണം.', 'WhatsApp में भी Join दबाना है।', 'WhatsApp ನಲ್ಲಿಯೂ Join ಒತ್ತಬೇಕು.'],
    'Yes, I am in': ['അതെ, ഞാനുണ്ട്', 'हाँ, मैं हूँ', 'ಹೌದು, ಇದ್ದೇನೆ'],
    'No, open it again': ['ഇല്ല, വീണ്ടും തുറക്കൂ', 'नहीं, फिर से खोलें', 'ಇಲ್ಲ, ಮತ್ತೆ ತೆರೆಯಿರಿ'],
    'Under 18? Ask your father or mother first.': ['18 വയസ്സിൽ താഴെയാണോ? ആദ്യം അച്ഛനോടോ അമ്മയോടോ ചോദിക്കൂ.', '18 से कम उम्र? पहले अपने पिता या माँ से पूछें।', '18 ಕ್ಕಿಂತ ಕಡಿಮೆ ವಯಸ್ಸೇ? ಮೊದಲು ತಂದೆ ಅಥವಾ ತಾಯಿಯನ್ನು ಕೇಳಿ.'],
    'Thank you! See you in the group.': ['നന്ദി! ഗ്രൂപ്പിൽ കാണാം.', 'धन्यवाद! ग्रुप में मिलते हैं।', 'ಧನ್ಯವಾದ! ಗುಂಪಿನಲ್ಲಿ ಸಿಗೋಣ.'],
    'Next step: the WhatsApp group of the influencers.': ['അടുത്ത പടി: ഇൻഫ്ലുവൻസർമാരുടെ WhatsApp ഗ്രൂപ്പ്.', 'अगला कदम: इन्फ्लुएंसरों का WhatsApp ग्रुप।', 'ಮುಂದಿನ ಹಂತ: ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್‌ಗಳ WhatsApp ಗುಂಪು.'],
    'Join our WhatsApp group': ['ഞങ്ങളുടെ WhatsApp ഗ്രൂപ്പിൽ ചേരൂ', 'हमारे WhatsApp ग्रुप से जुड़ें', 'ನಮ್ಮ WhatsApp ಗುಂಪಿಗೆ ಸೇರಿ'],
    'Ask questions, talk with us and tell us what to improve.': ['സംശയങ്ങൾ ചോദിക്കൂ, സംസാരിക്കൂ, എന്ത് മെച്ചപ്പെടുത്തണമെന്ന് പറയൂ.', 'सवाल पूछें, बात करें और बताएँ कि क्या बेहतर हो सकता है।', 'ಪ್ರಶ್ನೆ ಕೇಳಿ, ಮಾತನಾಡಿ, ಏನು ಉತ್ತಮಪಡಿಸಬೇಕೆಂದು ತಿಳಿಸಿ.'],
    'Join the group': ['ഗ്രൂപ്പിൽ ചേരൂ', 'ग्रुप से जुड़ें', 'ಗುಂಪಿಗೆ ಸೇರಿ'],
    'Open the WhatsApp group': ['WhatsApp ഗ്രൂപ്പ് തുറക്കൂ', 'WhatsApp ग्रुप खोलें', 'WhatsApp ಗುಂಪು ತೆರೆಯಿರಿ'],
    'Everybody in the group can see your phone number.': ['ഗ്രൂപ്പിലുള്ള എല്ലാവർക്കും നിങ്ങളുടെ ഫോൺ നമ്പർ കാണാം.', 'ग्रुप में सभी आपका फ़ोन नंबर देख सकते हैं।', 'ಗುಂಪಿನಲ್ಲಿರುವ ಎಲ್ಲರಿಗೂ ನಿಮ್ಮ ಫೋನ್ ಸಂಖ್ಯೆ ಕಾಣಿಸುತ್ತದೆ.'],
    'WhatsApp group for questions and feedback': ['സംശയങ്ങൾക്കും അഭിപ്രായങ്ങൾക്കും WhatsApp ഗ്രൂപ്പ്', 'सवालों और सुझावों के लिए WhatsApp ग्रुप', 'ಪ್ರಶ್ನೆ ಮತ್ತು ಅಭಿಪ್ರಾಯಗಳಿಗೆ WhatsApp ಗುಂಪು'],
    'You get the link after you log in.': ['ലോഗിൻ ചെയ്താൽ ലിങ്ക് കിട്ടും.', 'लॉग इन करने पर लिंक मिलेगा।', 'ಲಾಗಿನ್ ಆದ ನಂತರ ಲಿಂಕ್ ಸಿಗುತ್ತದೆ.'],
    'You get the link after you join.': ['ചേർന്നാൽ ലിങ്ക് കിട്ടും.', 'जुड़ने पर लिंक मिलेगा।', 'ಸೇರಿದ ನಂತರ ಲಿಂಕ್ ಸಿಗುತ್ತದೆ.'],
    /* RM_INF */
    'Influencers': ['ഇൻഫ്ലുവൻസർമാർ', 'इन्फ्लुएंसर', 'ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್‌ಗಳು'],
    "RootMap influencers": ["RootMap ഇൻഫ്ലുവൻസർമാർ", "RootMap इन्फ्लुएंसर", "RootMap ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್‌ಗಳು"],
    "You are a RootMap influencer.": ["നിങ്ങൾ ഒരു RootMap ഇൻഫ്ലുവൻസർ ആണ്.", "आप RootMap इन्फ्लुएंसर हैं।", "ನೀವು RootMap ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್."],
    "my score this week": ["ഈ ആഴ്ചത്തെ എന്റെ സ്കോർ", "इस हफ़्ते मेरा स्कोर", "ಈ ವಾರದ ನನ್ನ ಸ್ಕೋರ್"],
    "{n} full profiles wait for the admin": ["{n} പൂർണ്ണ പ്രൊഫൈൽ അഡ്മിന്റെ അംഗീകാരം കാത്തിരിക്കുന്നു", "{n} पूरी प्रोफ़ाइल एडमिन की मंज़ूरी के इंतज़ार में", "{n} ಪೂರ್ಣ ಪ್ರೊಫೈಲ್ ಅಡ್ಮಿನ್ ಒಪ್ಪಿಗೆಗೆ ಕಾಯುತ್ತಿವೆ"],
    "Share my link": ["എന്റെ ലിങ്ക് അയയ്ക്കൂ", "मेरा लिंक भेजें", "ನನ್ನ ಲಿಂಕ್ ಕಳುಹಿಸಿ"],
    "My influencer page": ["എന്റെ ഇൻഫ്ലുവൻസർ പേജ്", "मेरा इन्फ्लुएंसर पेज", "ನನ್ನ ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಪುಟ"],
    "First this week: {n}": ["ഈ ആഴ്ച ഒന്നാമത്: {n}", "इस हफ़्ते सबसे आगे: {n}", "ಈ ವಾರ ಮೊದಲು: {n}"],
    "Bring the family to RootMap and earn up to {a} a week, and a spin for {b}.": ["കുടുംബത്തെ RootMap-ലേക്ക് കൊണ്ടുവരൂ. ആഴ്ചയിൽ {a} വരെ നേടാം, കൂടെ {b} നേടാൻ ഒരു കറക്കവും.", "परिवार को RootMap पर लाएँ और हफ़्ते में {a} तक कमाएँ, साथ में {b} के लिए एक स्पिन।", "ಕುಟುಂಬವನ್ನು RootMap ಗೆ ಕರೆತನ್ನಿ. ವಾರಕ್ಕೆ {a} ವರೆಗೆ ಗಳಿಸಿ, ಜೊತೆಗೆ {b} ಗಾಗಿ ಒಂದು ಸುತ್ತು."],
    "You have {n} full profiles this week. They count as soon as you join.": ["ഈ ആഴ്ച നിങ്ങൾക്ക് {n} പൂർണ്ണ പ്രൊഫൈൽ ഉണ്ട്. ചേർന്നാൽ ഉടൻ അവ കണക്കാക്കും.", "इस हफ़्ते आपकी {n} पूरी प्रोफ़ाइल हैं। जुड़ते ही ये गिनी जाएँगी।", "ಈ ವಾರ ನಿಮ್ಮ {n} ಪೂರ್ಣ ಪ್ರೊಫೈಲ್ ಇವೆ. ಸೇರಿದ ಕೂಡಲೇ ಅವು ಲೆಕ್ಕವಾಗುತ್ತವೆ."],
    "Join as an influencer": ["ഇൻഫ്ലുവൻസർ ആയി ചേരൂ", "इन्फ्लुएंसर बनें", "ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಆಗಿ ಸೇರಿ"],
    "Money is for influencers. Points are for everybody.": ["പണം ഇൻഫ്ലുവൻസർമാർക്ക്. പോയിന്റ് എല്ലാവർക്കും.", "पैसे इन्फ्लुएंसर के लिए हैं। अंक सबके लिए हैं।", "ಹಣ ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್‌ಗಳಿಗೆ. ಅಂಕಗಳು ಎಲ್ಲರಿಗೂ."],
    "You can share your link already.": ["ലിങ്ക് ഇപ്പോൾത്തന്നെ അയയ്ക്കാം.", "लिंक अभी से भेज सकते हैं।", "ಲಿಂಕ್ ಈಗಲೇ ಕಳುಹಿಸಬಹುದು."],
    "You can join already.": ["ഇപ്പോൾത്തന്നെ ചേരാം.", "अभी से जुड़ सकते हैं।", "ಈಗಲೇ ಸೇರಬಹುದು."],
    "My link": ["എന്റെ ലിങ്ക്", "मेरा लिंक", "ನನ್ನ ಲಿಂಕ್"],
    "Share on WhatsApp": ["WhatsApp-ൽ അയയ്ക്കൂ", "WhatsApp पर भेजें", "WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ"],
    "Copy": ["കോപ്പി", "कॉपी", "ಕಾಪಿ"],
    "Copied.": ["കോപ്പി ചെയ്തു.", "कॉपी हो गया।", "ಕಾಪಿ ಆಗಿದೆ."],
    "Help us bring the whole family to RootMap, and earn every week. Joining is free.": ["കുടുംബത്തെ മുഴുവൻ RootMap-ൽ എത്തിക്കാൻ സഹായിക്കൂ, ആഴ്ചതോറും നേടൂ. ചേരാൻ പണം വേണ്ട.", "पूरे परिवार को RootMap पर लाने में मदद करें और हर हफ़्ते कमाएँ। जुड़ना मुफ़्त है।", "ಇಡೀ ಕುಟುಂಬವನ್ನು RootMap ಗೆ ತರಲು ಸಹಾಯ ಮಾಡಿ, ಪ್ರತಿ ವಾರ ಗಳಿಸಿ. ಸೇರುವುದು ಉಚಿತ."],
    "How you get a score": ["സ്കോർ കിട്ടുന്നത് എങ്ങനെ", "स्कोर कैसे मिलता है", "ಸ್ಕೋರ್ ಹೇಗೆ ಸಿಗುತ್ತದೆ"],
    "New relative logs in with your link: {n}": ["നിങ്ങളുടെ ലിങ്കിലൂടെ പുതിയ ബന്ധു ലോഗിൻ ചെയ്താൽ: {n}", "आपके लिंक से नया रिश्तेदार लॉग इन करे: {n}", "ನಿಮ್ಮ ಲಿಂಕ್‌ನಿಂದ ಹೊಸ ಸಂಬಂಧಿ ಲಾಗಿನ್ ಆದರೆ: {n}"],
    "{n} logged in once. It counts when they open RootMap on one more day. Remind them!": ["{n} ഒരു തവണ ലോഗിൻ ചെയ്തു. മറ്റൊരു ദിവസം കൂടി RootMap തുറന്നാൽ കണക്കാക്കും. ഓർമ്മിപ്പിക്കൂ!", "{n} ने एक बार लॉग इन किया। किसी और दिन RootMap खोलने पर गिना जाएगा। उन्हें याद दिलाएँ!", "{n} ಒಮ್ಮೆ ಲಾಗಿನ್ ಆಗಿದ್ದಾರೆ. ಇನ್ನೊಂದು ದಿನ RootMap ತೆರೆದರೆ ಲೆಕ್ಕವಾಗುತ್ತದೆ. ನೆನಪಿಸಿ!"],
    "It counts when they have logged in on 2 different days, on their own phone.": ["സ്വന്തം ഫോണിൽ 2 വ്യത്യസ്ത ദിവസം ലോഗിൻ ചെയ്താൽ കണക്കാക്കും.", "अपने फ़ोन से 2 अलग दिन लॉग इन करने पर गिना जाता है।", "ತಮ್ಮದೇ ಫೋನ್‌ನಲ್ಲಿ 2 ಬೇರೆ ದಿನ ಲಾಗಿನ್ ಆದರೆ ಲೆಕ್ಕವಾಗುತ್ತದೆ."],
    "Full profile: 1": ["പൂർണ്ണ പ്രൊഫൈൽ: 1", "पूरी प्रोफ़ाइल: 1", "ಪೂರ್ಣ ಪ್ರೊಫೈಲ್: 1"],
    "Name, clear photo, birth year, place and family link, approved by the admin. A new relative or somebody already in the tree.": ["പേര്, വ്യക്തമായ ഫോട്ടോ, ജനിച്ച വർഷം, സ്ഥലം, കുടുംബ ബന്ധം. അഡ്മിൻ അംഗീകരിക്കണം. പുതിയ ബന്ധുവോ വൃക്ഷത്തിൽ ഉള്ളയാളോ ആകാം.", "नाम, साफ़ फ़ोटो, जन्म का साल, जगह और पारिवारिक रिश्ता, एडमिन की मंज़ूरी के साथ। नया रिश्तेदार या पहले से मौजूद।", "ಹೆಸರು, ಸ್ಪಷ್ಟ ಫೋಟೋ, ಹುಟ್ಟಿದ ವರ್ಷ, ಸ್ಥಳ, ಕುಟುಂಬ ಸಂಬಂಧ, ಅಡ್ಮಿನ್ ಒಪ್ಪಿಗೆಯೊಂದಿಗೆ. ಹೊಸ ಸಂಬಂಧಿ ಅಥವಾ ಈಗಾಗಲೇ ಇರುವವರು."],
    "{n} different relatives like your memories: 1": ["{n} വ്യത്യസ്ത ബന്ധുക്കൾ നിങ്ങളുടെ ഓർമ്മകൾ ലൈക്ക് ചെയ്താൽ: 1", "{n} अलग रिश्तेदार आपकी यादें लाइक करें: 1", "{n} ಬೇರೆ ಸಂಬಂಧಿಕರು ನಿಮ್ಮ ನೆನಪುಗಳನ್ನು ಲೈಕ್ ಮಾಡಿದರೆ: 1"],
    "Each person counts once a week. {m} at most.": ["ഒരാളെ ആഴ്ചയിൽ ഒരിക്കൽ മാത്രം. പരമാവധി {m}.", "हर व्यक्ति हफ़्ते में एक बार गिना जाता है। ज़्यादा से ज़्यादा {m}।", "ಒಬ್ಬರನ್ನು ವಾರಕ್ಕೆ ಒಮ್ಮೆ ಮಾತ್ರ. ಗರಿಷ್ಠ {m}."],
    "This week: {n} people": ["ഈ ആഴ്ച: {n} പേർ", "इस हफ़्ते: {n} लोग", "ಈ ವಾರ: {n} ಜನ"],
    "Share a memory": ["ഒരു ഓർമ്മ പങ്കിടൂ", "एक याद साझा करें", "ಒಂದು ನೆನಪು ಹಂಚಿಕೊಳ್ಳಿ"],
    "Influencers this week": ["ഈ ആഴ്ചയിലെ ഇൻഫ്ലുവൻസർമാർ", "इस हफ़्ते के इन्फ्लुएंसर", "ಈ ವಾರದ ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್‌ಗಳು"],
    "Score {n}: a spin for {a}": ["സ്കോർ {n}: {a} നേടാൻ ഒരു കറക്കം", "स्कोर {n}: {a} के लिए एक स्पिन", "ಸ್ಕೋರ್ {n}: {a} ಗಾಗಿ ಒಂದು ಸುತ್ತು"],
    "Rules": ["നിയമങ്ങൾ", "नियम", "ನಿಯಮಗಳು"],
    "Share only with our family": ["നമ്മുടെ കുടുംബത്തിൽ മാത്രം പങ്കിടൂ", "सिर्फ़ अपने परिवार में साझा करें", "ನಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಮಾತ್ರ ಹಂಚಿಕೊಳ್ಳಿ"],
    "Send your link in family WhatsApp groups or to one relative. Do not post it on public Instagram or Facebook pages.": ["കുടുംബ WhatsApp ഗ്രൂപ്പിലോ ഒരു ബന്ധുവിനോ ലിങ്ക് അയയ്ക്കൂ. എല്ലാവരും കാണുന്ന Instagram, Facebook പേജുകളിൽ ഇടരുത്.", "लिंक परिवार के WhatsApp ग्रुप में या किसी रिश्तेदार को भेजें। सार्वजनिक Instagram या Facebook पेज पर न डालें।", "ಲಿಂಕ್ ಅನ್ನು ಕುಟುಂಬದ WhatsApp ಗುಂಪಿಗೆ ಅಥವಾ ಒಬ್ಬ ಸಂಬಂಧಿಗೆ ಕಳುಹಿಸಿ. ಸಾರ್ವಜನಿಕ Instagram, Facebook ಪುಟಗಳಲ್ಲಿ ಹಾಕಬೇಡಿ."],
    "The admin checks every week": ["അഡ്മിൻ എല്ലാ ആഴ്ചയും പരിശോധിക്കും", "एडमिन हर हफ़्ते जाँचते हैं", "ಅಡ್ಮಿನ್ ಪ್ರತಿ ವಾರ ಪರಿಶೀಲಿಸುತ್ತಾರೆ"],
    "Whoever cheats is removed and gets no money for that week.": ["കള്ളത്തരം കാണിക്കുന്നവരെ ഒഴിവാക്കും, ആ ആഴ്ച പണം കിട്ടില്ല.", "धोखा करने वाले को हटा दिया जाता है और उस हफ़्ते के पैसे नहीं मिलते।", "ಮೋಸ ಮಾಡಿದವರನ್ನು ತೆಗೆಯಲಾಗುತ್ತದೆ, ಆ ವಾರದ ಹಣ ಸಿಗುವುದಿಲ್ಲ."],
    "Leave the influencer program": ["ഇൻഫ്ലുവൻസർ പ്രോഗ്രാം വിടുക", "इन्फ्लुएंसर प्रोग्राम छोड़ें", "ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಕಾರ್ಯಕ್ರಮ ಬಿಡಿ"],
    "Sure? Then you earn no money this week. Tap again.": ["ഉറപ്പാണോ? ഈ ആഴ്ച പണം കിട്ടില്ല. വീണ്ടും തൊടൂ.", "पक्का? फिर इस हफ़्ते पैसे नहीं मिलेंगे। दोबारा छुएँ।", "ಖಚಿತವೇ? ಈ ವಾರ ಹಣ ಸಿಗುವುದಿಲ್ಲ. ಮತ್ತೆ ಒತ್ತಿ."],
    "Please ask the admin about joining again.": ["വീണ്ടും ചേരാൻ അഡ്മിനോട് ചോദിക്കൂ.", "दोबारा जुड़ने के लिए एडमिन से पूछें।", "ಮತ್ತೆ ಸೇರಲು ಅಡ್ಮಿನ್ ಅವರನ್ನು ಕೇಳಿ."],
    "Log in and join": ["ലോഗിൻ ചെയ്ത് ചേരൂ", "लॉग इन करके जुड़ें", "ಲಾಗಿನ್ ಮಾಡಿ ಸೇರಿ"],
    "Log in to take part.": ["പങ്കെടുക്കാൻ ലോഗിൻ ചെയ്യൂ.", "भाग लेने के लिए लॉग इन करें।", "ಭಾಗವಹಿಸಲು ಲಾಗಿನ್ ಮಾಡಿ."],
    "I am 18 or older and I follow the rules.": ["എനിക്ക് 18 വയസ്സ് തികഞ്ഞു, നിയമങ്ങൾ പാലിക്കും.", "मेरी उम्र 18 या उससे ज़्यादा है और मैं नियम मानूँगा/मानूँगी।", "ನನಗೆ 18 ವರ್ಷ ತುಂಬಿದೆ, ನಿಯಮಗಳನ್ನು ಪಾಲಿಸುತ್ತೇನೆ."],
    "Please tick the box first.": ["ആദ്യം ബോക്സിൽ ടിക്ക് ചെയ്യൂ.", "पहले बॉक्स पर टिक करें।", "ಮೊದಲು ಬಾಕ್ಸ್‌ಗೆ ಟಿಕ್ ಮಾಡಿ."],
    "You can join when you are 18.": ["18 വയസ്സ് ആകുമ്പോൾ ചേരാം.", "18 साल के होने पर जुड़ सकते हैं।", "18 ವರ್ಷ ಆದಾಗ ಸೇರಬಹುದು."],
    "Welcome! You are a RootMap influencer now.": ["സ്വാഗതം! ഇനി നിങ്ങൾ ഒരു RootMap ഇൻഫ്ലുവൻസർ ആണ്.", "स्वागत है! अब आप RootMap इन्फ्लुएंसर हैं।", "ಸ್ವಾಗತ! ಈಗ ನೀವು RootMap ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್."],
    "Join as an influencer to earn money": ["പണം നേടാൻ ഇൻഫ്ലുവൻസർ ആയി ചേരൂ", "पैसे कमाने के लिए इन्फ्लुएंसर बनें", "ಹಣ ಗಳಿಸಲು ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಆಗಿ ಸೇರಿ"],
    "What you earned before stays yours.": ["മുമ്പ് നേടിയത് നിങ്ങളുടേതു തന്നെ.", "पहले जो कमाया वह आपका ही है।", "ಮೊದಲು ಗಳಿಸಿದ್ದು ನಿಮ್ಮದೇ."],
    "Join": ["ചേരൂ", "जुड़ें", "ಸೇರಿ"],
    "Week of {d}: score {n}": ["{d}-ന് തുടങ്ങിയ ആഴ്ച: സ്കോർ {n}", "{d} वाला हफ़्ता: स्कोर {n}", "{d} ರ ವಾರ: ಸ್ಕೋರ್ {n}"],
    "Score this week so far: {n}": ["ഈ ആഴ്ച ഇതുവരെ സ്കോർ: {n}", "इस हफ़्ते अब तक स्कोर: {n}", "ಈ ವಾರ ಇಲ್ಲಿಯವರೆಗೆ ಸ್ಕೋರ್: {n}"],
    'Every week up to': ['ആഴ്ചതോറും പരമാവധി', 'हर हफ़्ते अधिकतम', 'ಪ್ರತಿ ವಾರ ಗರಿಷ್ಠ'],
    'Plus a weekly spin for {a}': ['കൂടാതെ ആഴ്ചയിൽ {a}-നുള്ള ഒരു സ്പിൻ', 'साथ में हर हफ़्ते {a} के लिए एक स्पिन', 'ಜೊತೆಗೆ ವಾರಕ್ಕೊಮ್ಮೆ {a} ಗೆಲ್ಲುವ ಸ್ಪಿನ್'],
    'Score {n}': ['സ്കോർ {n}', 'स्कोर {n}', 'ಸ್ಕೋರ್ {n}'],
    'You get a score when you bring relatives, complete profiles and share memories.': ['ബന്ധുക്കളെ കൊണ്ടുവരുമ്പോഴും പ്രൊഫൈൽ പൂർത്തിയാക്കുമ്പോഴും ഓർമ്മകൾ പങ്കിടുമ്പോഴും സ്കോർ കിട്ടും.', 'रिश्तेदारों को लाने, प्रोफ़ाइल पूरी करने और यादें बाँटने पर स्कोर मिलता है।', 'ಸಂಬಂಧಿಕರನ್ನು ಕರೆತಂದಾಗ, ಪ್ರೊಫೈಲ್ ಪೂರ್ಣಗೊಳಿಸಿದಾಗ, ನೆನಪು ಹಂಚಿದಾಗ ಸ್ಕೋರ್ ಸಿಗುತ್ತದೆ.'],
    'Free, for all ages. Paid every Monday.': ['സൗജന്യം, എല്ലാ പ്രായക്കാർക്കും. പണം തിങ്കളാഴ്ചകളിൽ.', 'मुफ़्त, हर उम्र के लिए। पैसे हर सोमवार।', 'ಉಚಿತ, ಎಲ್ಲಾ ವಯಸ್ಸಿನವರಿಗೂ. ಹಣ ಪ್ರತಿ ಸೋಮವಾರ.'],
    'Start earning': ['സമ്പാദിച്ചു തുടങ്ങൂ', 'कमाना शुरू करें', 'ಗಳಿಸಲು ಪ್ರಾರಂಭಿಸಿ'],
    'Join our influencer program. It is free and for all ages.': ['ഞങ്ങളുടെ ഇൻഫ്ലുവൻസർ പരിപാടിയിൽ ചേരൂ. സൗജന്യമാണ്, എല്ലാ പ്രായക്കാർക്കും ചേരാം.', 'हमारे इन्फ्लुएंसर प्रोग्राम से जुड़ें। यह मुफ़्त है और हर उम्र के लिए है।', 'ನಮ್ಮ ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಕಾರ್ಯಕ್ರಮಕ್ಕೆ ಸೇರಿ. ಇದು ಉಚಿತ, ಎಲ್ಲಾ ವಯಸ್ಸಿನವರಿಗೂ.'],
    'Reach the weekly goal and get paid every Monday.': ['ആഴ്ചയിലെ ലക്ഷ്യം എത്തിയാൽ തിങ്കളാഴ്ച പണം കിട്ടും.', 'हफ़्ते का लक्ष्य पूरा करें और सोमवार को पैसे पाएँ।', 'ವಾರದ ಗುರಿ ತಲುಪಿ, ಸೋಮವಾರ ಹಣ ಪಡೆಯಿರಿ.'],
    'Join now': ['ഇപ്പോൾ ചേരൂ', 'अभी जुड़ें', 'ಈಗ ಸೇರಿ'],
    'Influencers who reach the weekly goal earn money. You see the amounts after you join.': ['ആഴ്ചയിലെ ലക്ഷ്യം എത്തുന്ന ഇൻഫ്ലുവൻസർമാർക്ക് പണം കിട്ടും. ചേർന്ന ശേഷം തുക കാണാം.', 'हफ़्ते का लक्ष्य पूरा करने वाले इन्फ्लुएंसर पैसे कमाते हैं। रकम जुड़ने के बाद दिखेगी।', 'ವಾರದ ಗುರಿ ತಲುಪುವ ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್‌ಗಳು ಹಣ ಗಳಿಸುತ್ತಾರೆ. ಸೇರಿದ ನಂತರ ಮೊತ್ತ ಕಾಣುತ್ತದೆ.'],
    'Help the family grow': ['കുടുംബം വളരാൻ സഹായിക്കൂ', 'परिवार को बढ़ाने में मदद करें', 'ಕುಟುಂಬ ಬೆಳೆಯಲು ಸಹಾಯ ಮಾಡಿ'],
    'Become a RootMap influencer': ['ഒരു RootMap ഇൻഫ്ലുവൻസർ ആകൂ', 'RootMap इन्फ्लुएंसर बनें', 'RootMap ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಆಗಿ'],
    'Help us bring the whole family to RootMap. Joining is free.': ['കുടുംബത്തെ മുഴുവൻ RootMap-ൽ എത്തിക്കാൻ സഹായിക്കൂ. ചേരാൻ പണം വേണ്ട.', 'पूरे परिवार को RootMap पर लाने में मदद करें। जुड़ना मुफ़्त है।', 'ಇಡೀ ಕುಟುಂಬವನ್ನು RootMap ಗೆ ತರಲು ಸಹಾಯ ಮಾಡಿ. ಸೇರುವುದು ಉಚಿತ.'],
    'What you do': ['നിങ്ങൾ ചെയ്യേണ്ടത്', 'आपको क्या करना है', 'ನೀವು ಮಾಡಬೇಕಾದದ್ದು'],
    'Bring relatives to RootMap': ['ബന്ധുക്കളെ RootMap-ൽ കൊണ്ടുവരൂ', 'रिश्तेदारों को RootMap पर लाएँ', 'ಸಂಬಂಧಿಕರನ್ನು RootMap ಗೆ ಕರೆತನ್ನಿ'],
    'Send your own link. They log in on their own phone.': ['നിങ്ങളുടെ സ്വന്തം ലിങ്ക് അയയ്ക്കൂ. അവർ സ്വന്തം ഫോണിൽ ലോഗിൻ ചെയ്യും.', 'अपना लिंक भेजें। वे अपने फ़ोन से लॉग इन करते हैं।', 'ನಿಮ್ಮ ಸ್ವಂತ ಲಿಂಕ್ ಕಳುಹಿಸಿ. ಅವರು ತಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ ಲಾಗಿನ್ ಆಗುತ್ತಾರೆ.'],
    'Complete profiles': ['പ്രൊഫൈലുകൾ പൂർത്തിയാക്കൂ', 'प्रोफ़ाइल पूरी करें', 'ಪ್ರೊಫೈಲ್‌ಗಳನ್ನು ಪೂರ್ಣಗೊಳಿಸಿ'],
    'Photos that the family likes': ['കുടുംബത്തിന് ഇഷ്ടപ്പെടുന്ന ഫോട്ടോകൾ', 'ऐसी फ़ोटो जो परिवार को पसंद आएँ', 'ಕುಟುಂಬಕ್ಕೆ ಇಷ್ಟವಾಗುವ ಫೋಟೋಗಳು'],
    'You see all details after you join.': ['ചേർന്ന ശേഷം എല്ലാ വിവരങ്ങളും കാണാം.', 'जुड़ने के बाद आपको पूरी जानकारी दिखेगी।', 'ಸೇರಿದ ನಂತರ ಎಲ್ಲಾ ವಿವರಗಳು ಕಾಣುತ್ತವೆ.'],
    'Whoever cheats is removed.': ['കള്ളത്തരം കാണിക്കുന്നവരെ ഒഴിവാക്കും.', 'धोखा करने वाले को हटा दिया जाता है।', 'ಮೋಸ ಮಾಡಿದವರನ್ನು ತೆಗೆಯಲಾಗುತ್ತದೆ.'],
    'Hide': ['മറയ്ക്കുക', 'छिपाएँ', 'ಮರೆಮಾಡಿ'],
    'Hidden. You find it again in More.': ['മറച്ചു. "കൂടുതൽ" എന്നതിൽ വീണ്ടും കാണാം.', 'छिपा दिया। "और" में फिर मिलेगा।', 'ಮರೆಮಾಡಲಾಗಿದೆ. "ಇನ್ನಷ್ಟು" ನಲ್ಲಿ ಮತ್ತೆ ಸಿಗುತ್ತದೆ.'],
    'Complete profiles, earn every week': ['പ്രൊഫൈലുകൾ പൂർത്തിയാക്കൂ, ആഴ്ചതോറും നേടൂ', 'प्रोफ़ाइल पूरी करें, हर हफ़्ते कमाएँ', 'ಪ್ರೊಫೈಲ್ ಪೂರ್ಣಗೊಳಿಸಿ, ಪ್ರತಿ ವಾರ ಗಳಿಸಿ'],
    'Starts on Monday, {d}': ['{d} തിങ്കളാഴ്ച തുടങ്ങും', 'सोमवार, {d} से शुरू', '{d} ಸೋಮವಾರದಿಂದ ಆರಂಭ'], 'How it works': ['എങ്ങനെ?', 'यह कैसे काम करता है', 'ಇದು ಹೇಗೆ?'],
    '{n} days left': ['{n} ദിവസം ബാക്കി', '{n} दिन बाकी', '{n} ದಿನ ಬಾಕಿ'], '{n} hours left': ['{n} മണിക്കൂർ ബാക്കി', '{n} घंटे बाकी', '{n} ಗಂಟೆ ಬಾಕಿ'], 'Last hour': ['അവസാന മണിക്കൂർ', 'आख़िरी घंटा', 'ಕೊನೆಯ ಗಂಟೆ'],
    '{n} points': ['{n} പോയിന്റ്', '{n} अंक', '{n} ಅಂಕ'], '+ spin for {a}': ['+ {a} നേടാൻ കറക്കം', '+ {a} के लिए स्पिन', '+ {a} ಗೆ ಒಂದು ಸುತ್ತು'],
    '{n} won {a} in the weekly spin!': ['ആഴ്ചയിലെ കറക്കത്തിൽ {n} {a} നേടി!', '{n} ने हफ़्ते के स्पिन में {a} जीते!', 'ವಾರದ ಸುತ್ತಿನಲ್ಲಿ {n} {a} ಗೆದ್ದರು!'],
    'Log in and take part': ['ലോഗിൻ ചെയ്ത് പങ്കെടുക്കൂ', 'लॉग इन करके भाग लें', 'ಲಾಗಿನ್ ಮಾಡಿ ಭಾಗವಹಿಸಿ'], 'Your spin for {a} is ready': ['{a} നേടാനുള്ള നിങ്ങളുടെ കറക്കം റെഡി', '{a} के लिए आपका स्पिन तैयार है', '{a} ಗಾಗಿ ನಿಮ್ಮ ಸುತ್ತು ಸಿದ್ಧ'],
    'full profiles this week': ['ഈ ആഴ്ചത്തെ പൂർണ്ണ പ്രൊഫൈലുകൾ', 'इस हफ़्ते की पूरी प्रोफ़ाइल', 'ಈ ವಾರದ ಪೂರ್ಣ ಪ್ರೊಫೈಲ್‌ಗಳು'], '{n} more wait for the admin': ['{n} എണ്ണം അഡ്മിന്റെ അംഗീകാരം കാത്തിരിക്കുന്നു', '{n} और एडमिन की मंज़ूरी के इंतज़ार में', 'ಇನ್ನೂ {n} ಅಡ್ಮಿನ್ ಒಪ್ಪಿಗೆಗೆ ಕಾಯುತ್ತಿವೆ'],
    '{n} more for {g}': ['{n} എണ്ണം കൂടി ആയാൽ {g}', '{n} और, तो {g}', 'ಇನ್ನೂ {n} ಆದರೆ {g}'], 'You reached the highest level. Wonderful!': ['നിങ്ങൾ ഏറ്റവും ഉയർന്ന നിലയിലെത്തി. ഗംഭീരം!', 'आप सबसे ऊँचे स्तर पर पहुँच गए। शानदार!', 'ನೀವು ಅತ್ಯುನ್ನತ ಹಂತ ತಲುಪಿದ್ದೀರಿ. ಅದ್ಭುತ!'],
    'Today: {n} of {m} for {p} points': ['ഇന്ന്: {m}-ൽ {n}, തികഞ്ഞാൽ {p} പോയിന്റ്', 'आज: {m} में से {n}, पूरे होने पर {p} अंक', 'ಇಂದು: {m} ರಲ್ಲಿ {n}, ಪೂರ್ಣವಾದರೆ {p} ಅಂಕ'], 'Complete a profile': ['ഒരു പ്രൊഫൈൽ പൂർത്തിയാക്കൂ', 'एक प्रोफ़ाइल पूरी करें', 'ಒಂದು ಪ್ರೊಫೈಲ್ ಪೂರ್ಣಗೊಳಿಸಿ'],
    'My wallet': ['എന്റെ വാലറ്റ്', 'मेरा वॉलेट', 'ನನ್ನ ವಾಲೆಟ್'], 'Until then the old rewards count.': ['അതുവരെ പഴയ സമ്മാനങ്ങൾ തുടരും.', 'तब तक पुराने इनाम चलते रहेंगे।', 'ಅಲ್ಲಿಯವರೆಗೆ ಹಳೆಯ ಬಹುಮಾನಗಳು ಮುಂದುವರಿಯುತ್ತವೆ.'],
    'A full profile has': ['പൂർണ്ണ പ്രൊഫൈലിൽ വേണ്ടത്', 'पूरी प्रोफ़ाइल में होता है', 'ಪೂರ್ಣ ಪ್ರೊಫೈಲ್‌ನಲ್ಲಿ ಇರಬೇಕಾದದ್ದು'], 'Name': ['പേര്', 'नाम', 'ಹೆಸರು'], 'Clear photo': ['വ്യക്തമായ ഫോട്ടോ', 'साफ़ फ़ोटो', 'ಸ್ಪಷ್ಟ ಫೋಟೋ'], 'Photo': ['ഫോട്ടോ', 'फ़ोटो', 'ಫೋಟೋ'], 'Birth year': ['ജനിച്ച വർഷം', 'जन्म का साल', 'ಹುಟ್ಟಿದ ವರ್ಷ'], 'Place': ['സ്ഥലം', 'जगह', 'ಸ್ಥಳ'], 'Family link': ['കുടുംബ ബന്ധം', 'पारिवारिक रिश्ता', 'ಕುಟುಂಬ ಸಂಬಂಧ'],
    'For someone who passed away, an old photo and a year you are nearly sure of are fine.': ['മരിച്ചുപോയവർക്ക് പഴയ ഫോട്ടോയും ഏകദേശ വർഷവും മതി.', 'जो गुज़र गए हैं, उनके लिए पुरानी फ़ोटो और लगभग सही साल काफ़ी है।', 'ತೀರಿಕೊಂಡವರಿಗೆ ಹಳೆಯ ಫೋಟೋ ಮತ್ತು ಅಂದಾಜು ವರ್ಷ ಸಾಕು.'],
    'What you get in one week': ['ഒരാഴ്ചയിൽ കിട്ടുന്നത്', 'एक हफ़्ते में क्या मिलता है', 'ಒಂದು ವಾರದಲ್ಲಿ ಸಿಗುವುದು'], 'The highest level you reach counts. The levels are not added together.': ['നിങ്ങൾ എത്തുന്ന ഏറ്റവും ഉയർന്ന നിലയ്ക്കാണ് സമ്മാനം. നിലകൾ തമ്മിൽ കൂട്ടില്ല.', 'जिस सबसे ऊँचे स्तर तक पहुँचें, वही गिना जाता है। स्तर आपस में जोड़े नहीं जाते।', 'ನೀವು ತಲುಪುವ ಅತ್ಯುನ್ನತ ಹಂತ ಮಾತ್ರ ಲೆಕ್ಕ. ಹಂತಗಳನ್ನು ಒಟ್ಟಿಗೆ ಕೂಡಿಸುವುದಿಲ್ಲ.'],
    '{m} full profiles in one day: {p} points': ['ഒരു ദിവസം {m} പൂർണ്ണ പ്രൊഫൈൽ: {p} പോയിന്റ്', 'एक दिन में {m} पूरी प्रोफ़ाइल: {p} अंक', 'ಒಂದು ದಿನದಲ್ಲಿ {m} ಪೂರ್ಣ ಪ್ರೊಫೈಲ್: {p} ಅಂಕ'], 'Points only, no money': ['പോയിന്റ് മാത്രം, പണമില്ല', 'सिर्फ़ अंक, पैसे नहीं', 'ಅಂಕ ಮಾತ್ರ, ಹಣ ಇಲ್ಲ'],
    'It counts after the admin approves it': ['അഡ്മിൻ അംഗീകരിച്ച ശേഷം കണക്കാക്കും', 'एडमिन की मंज़ूरी के बाद गिना जाता है', 'ಅಡ್ಮಿನ್ ಒಪ್ಪಿದ ನಂತರ ಲೆಕ್ಕಕ್ಕೆ ಬರುತ್ತದೆ'], 'New relatives and people already in the tree both count. Each profile counts once, for the person who completes it.': ['പുതിയ ബന്ധുക്കളും ഇതിനകം ഉള്ളവരും കണക്കിൽ വരും. ഓരോ പ്രൊഫൈലും ഒരിക്കൽ മാത്രം, അത് പൂർത്തിയാക്കുന്ന ആൾക്ക്.', 'नए रिश्तेदार और पहले से मौजूद लोग, दोनों गिने जाते हैं। हर प्रोफ़ाइल एक बार, उसे पूरा करने वाले के नाम।', 'ಹೊಸ ಸಂಬಂಧಿಕರು ಮತ್ತು ಈಗಾಗಲೇ ಇರುವವರು ಇಬ್ಬರೂ ಲೆಕ್ಕ. ಪ್ರತಿ ಪ್ರೊಫೈಲ್ ಒಮ್ಮೆ ಮಾತ್ರ, ಅದನ್ನು ಪೂರ್ಣಗೊಳಿಸಿದವರಿಗೆ.'],
    '{n} profiles: a spin for {a}': ['{n} പ്രൊഫൈൽ: {a} നേടാൻ ഒരു കറക്കം', '{n} प्रोफ़ाइल: {a} के लिए एक स्पिन', '{n} ಪ್ರೊಫೈಲ್: {a} ಗಾಗಿ ಒಂದು ಸುತ್ತು'],
    'On Monday, everybody who reached {n} spins. One of them wins {a}. If only one person reached it, that person wins.': ['{n} തികച്ച എല്ലാവരും തിങ്കളാഴ്ച കറക്കും. അവരിൽ ഒരാൾക്ക് {a} കിട്ടും. ഒരാൾ മാത്രമേ ഉള്ളൂ എങ്കിൽ ആ ആൾക്ക് കിട്ടും.', 'सोमवार को {n} तक पहुँचने वाले सब घुमाते हैं। उनमें से एक {a} जीतता है। अगर एक ही व्यक्ति पहुँचा, तो वही जीतता है।', 'ಸೋಮವಾರ {n} ತಲುಪಿದ ಎಲ್ಲರೂ ತಿರುಗಿಸುತ್ತಾರೆ. ಅವರಲ್ಲಿ ಒಬ್ಬರು {a} ಗೆಲ್ಲುತ್ತಾರೆ. ಒಬ್ಬರೇ ಇದ್ದರೆ ಅವರೇ ಗೆಲ್ಲುತ್ತಾರೆ.'],
    'Payments are settled every Monday': ['എല്ലാ തിങ്കളാഴ്ചയും പണം നൽകും', 'भुगतान हर सोमवार को होता है', 'ಪ್ರತಿ ಸೋಮವಾರ ಪಾವತಿ ಆಗುತ್ತದೆ'], 'See everything in My wallet. A new count starts every Monday.': ['എല്ലാം എന്റെ വാലറ്റിൽ കാണാം. ഓരോ തിങ്കളാഴ്ചയും പുതിയ എണ്ണം തുടങ്ങും.', 'सब कुछ मेरा वॉलेट में देखें। हर सोमवार नई गिनती शुरू होती है।', 'ಎಲ್ಲವನ್ನೂ ನನ್ನ ವಾಲೆಟ್‌ನಲ್ಲಿ ನೋಡಿ. ಪ್ರತಿ ಸೋಮವಾರ ಹೊಸ ಎಣಿಕೆ ಆರಂಭ.'],
    'Only real relatives and their own photos': ['യഥാർത്ഥ ബന്ധുക്കളും അവരുടെ സ്വന്തം ഫോട്ടോയും മാത്രം', 'सिर्फ़ असली रिश्तेदार और उनकी अपनी फ़ोटो', 'ನಿಜವಾದ ಸಂಬಂಧಿಕರು ಮತ್ತು ಅವರ ಸ್ವಂತ ಫೋಟೋ ಮಾತ್ರ'], 'Invented people, doubles and photos of somebody else do not count. Ask the parents before you send the photo of a child.': ['ഇല്ലാത്ത ആളുകൾ, ഇരട്ട പേരുകൾ, മറ്റൊരാളുടെ ഫോട്ടോ എന്നിവ കണക്കാക്കില്ല. കുട്ടിയുടെ ഫോട്ടോ അയക്കും മുമ്പ് മാതാപിതാക്കളോട് ചോദിക്കൂ.', 'मनगढ़ंत लोग, दोहरे नाम और किसी और की फ़ोटो नहीं गिने जाते। बच्चे की फ़ोटो भेजने से पहले माता-पिता से पूछें।', 'ಕಲ್ಪಿತ ವ್ಯಕ್ತಿಗಳು, ಎರಡು ಬಾರಿ ಸೇರಿಸಿದವರು, ಬೇರೆಯವರ ಫೋಟೋ ಲೆಕ್ಕವಿಲ್ಲ. ಮಗುವಿನ ಫೋಟೋ ಕಳುಹಿಸುವ ಮೊದಲು ಪೋಷಕರನ್ನು ಕೇಳಿ.'],
    '{n} profiles still miss something. Your own family comes first.': ['{n} പ്രൊഫൈലുകളിൽ ഇനിയും വിവരം ചേർക്കാനുണ്ട്. നിങ്ങളുടെ കുടുംബം ആദ്യം.', '{n} प्रोफ़ाइल में अभी कुछ बाकी है। आपका अपना परिवार पहले।', '{n} ಪ್ರೊಫೈಲ್‌ಗಳಲ್ಲಿ ಇನ್ನೂ ಮಾಹಿತಿ ಬೇಕು. ನಿಮ್ಮ ಕುಟುಂಬ ಮೊದಲು.'], 'Nothing is missing here. Wonderful!': ['ഇവിടെ ഒന്നും ബാക്കിയില്ല. ഗംഭീരം!', 'यहाँ कुछ बाकी नहीं। शानदार!', 'ಇಲ್ಲಿ ಏನೂ ಬಾಕಿ ಇಲ್ಲ. ಅದ್ಭುತ!'],
    'Daughter of {n}': ['{n}-ന്റെ മകൾ', '{n} की बेटी', '{n} ಅವರ ಮಗಳು'], 'Son of {n}': ['{n}-ന്റെ മകൻ', '{n} के बेटे', '{n} ಅವರ ಮಗ'], 'Show more': ['കൂടുതൽ കാണിക്കൂ', 'और दिखाएँ', 'ಇನ್ನಷ್ಟು ತೋರಿಸಿ'], 'Add someone who is not in the tree yet': ['മരത്തിൽ ഇല്ലാത്ത ഒരാളെ ചേർക്കൂ', 'जो अभी वृक्ष में नहीं हैं, उन्हें जोड़ें', 'ಇನ್ನೂ ವೃಕ್ಷದಲ್ಲಿ ಇಲ್ಲದವರನ್ನು ಸೇರಿಸಿ'], 'Find a name': ['പേര് തിരയൂ', 'नाम खोजें', 'ಹೆಸರು ಹುಡುಕಿ'],
    'Week of {d}: {n} full profiles': ['{d}-ന് തുടങ്ങിയ ആഴ്ച: {n} പൂർണ്ണ പ്രൊഫൈൽ', '{d} वाला हफ़्ता: {n} पूरी प्रोफ़ाइल', '{d} ರ ವಾರ: {n} ಪೂರ್ಣ ಪ್ರೊಫೈಲ್'], 'The admin is checking last week now.': ['അഡ്മിൻ കഴിഞ്ഞ ആഴ്ച പരിശോധിക്കുന്നു.', 'एडमिन पिछले हफ़्ते की जाँच कर रहे हैं।', 'ಅಡ್ಮಿನ್ ಕಳೆದ ವಾರವನ್ನು ಪರಿಶೀಲಿಸುತ್ತಿದ್ದಾರೆ.'],
    'This week so far: {n} full profiles': ['ഈ ആഴ്ച ഇതുവരെ: {n} പൂർണ്ണ പ്രൊഫൈൽ', 'इस हफ़्ते अब तक: {n} पूरी प्रोफ़ाइल', 'ಈ ವಾರ ಇದುವರೆಗೆ: {n} ಪೂರ್ಣ ಪ್ರೊಫೈಲ್'], 'Added to your wallet on Monday, after the admin has checked it.': ['അഡ്മിൻ പരിശോധിച്ച ശേഷം തിങ്കളാഴ്ച വാലറ്റിൽ ചേർക്കും.', 'एडमिन की जाँच के बाद सोमवार को वॉलेट में जुड़ेगा।', 'ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸಿದ ನಂತರ ಸೋಮವಾರ ವಾಲೆಟ್‌ಗೆ ಸೇರುತ್ತದೆ.'],
    'Money is sent to {t}': ['പണം അയക്കുന്നത് {t}-ലേക്ക്', 'पैसे {t} पर भेजे जाते हैं', 'ಹಣ {t} ಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ'], 'Change': ['മാറ്റൂ', 'बदलें', 'ಬದಲಿಸಿ'], 'Where shall we send your money?': ['നിങ്ങളുടെ പണം എവിടേക്ക് അയക്കണം?', 'आपके पैसे कहाँ भेजें?', 'ನಿಮ್ಮ ಹಣವನ್ನು ಎಲ್ಲಿಗೆ ಕಳುಹಿಸಬೇಕು?'], 'Save': ['സേവ് ചെയ്യൂ', 'सेव करें', 'ಉಳಿಸಿ'],
    'Next time': ['അടുത്ത തവണ', 'अगली बार', 'ಮುಂದಿನ ಬಾರಿ'], 'Weekly spin': ['ആഴ്ചയിലെ കറക്കം', 'हफ़्ते का स्पिन', 'ವಾರದ ಸುತ್ತು'], 'Spin for {a}': ['{a} നേടാൻ കറക്കൂ', '{a} के लिए घुमाएँ', '{a} ಗಾಗಿ ತಿರುಗಿಸಿ'],
    'You are the only one who reached the highest level, so this prize is yours!': ['ഏറ്റവും ഉയർന്ന നിലയിൽ എത്തിയത് നിങ്ങൾ മാത്രം, അതിനാൽ ഈ സമ്മാനം നിങ്ങളുടേതാണ്!', 'सबसे ऊँचे स्तर तक सिर्फ़ आप पहुँचे, इसलिए यह इनाम आपका है!', 'ಅತ್ಯುನ್ನತ ಹಂತ ತಲುಪಿದವರು ನೀವೊಬ್ಬರೇ, ಆದ್ದರಿಂದ ಈ ಬಹುಮಾನ ನಿಮ್ಮದು!'], '{n} people reached the highest level. One of them wins.': ['{n} പേർ ഏറ്റവും ഉയർന്ന നിലയിലെത്തി. അവരിൽ ഒരാൾ നേടും.', '{n} लोग सबसे ऊँचे स्तर तक पहुँचे। उनमें से एक जीतेगा।', '{n} ಜನರು ಅತ್ಯುನ್ನತ ಹಂತ ತಲುಪಿದ್ದಾರೆ. ಅವರಲ್ಲಿ ಒಬ್ಬರು ಗೆಲ್ಲುತ್ತಾರೆ.'],
    'You won {a}!': ['നിങ്ങൾ {a} നേടി!', 'आपने {a} जीते!', 'ನೀವು {a} ಗೆದ್ದಿದ್ದೀರಿ!'], 'Tell us in My wallet where to send it.': ['എവിടേക്ക് അയക്കണം എന്ന് എന്റെ വാലറ്റിൽ പറയൂ.', 'कहाँ भेजना है, यह मेरा वॉलेट में बताएँ।', 'ಎಲ್ಲಿಗೆ ಕಳುಹಿಸಬೇಕು ಎಂದು ನನ್ನ ವಾಲೆಟ್‌ನಲ್ಲಿ ತಿಳಿಸಿ.'], 'Not this time': ['ഇത്തവണ ഇല്ല', 'इस बार नहीं', 'ಈ ಬಾರಿ ಇಲ್ಲ'],
    'You keep your weekly money and points. A new chance comes every week.': ['ആഴ്ചയിലെ പണവും പോയിന്റും നിങ്ങൾക്ക് തന്നെ. ഓരോ ആഴ്ചയും പുതിയ അവസരം.', 'आपके हफ़्ते के पैसे और अंक आपके ही हैं। हर हफ़्ते नया मौका मिलता है।', 'ನಿಮ್ಮ ವಾರದ ಹಣ ಮತ್ತು ಅಂಕಗಳು ನಿಮ್ಮವೇ. ಪ್ರತಿ ವಾರ ಹೊಸ ಅವಕಾಶ.']
  };
})();
