/* RootMap portal performance (RM_PERF, 26 Dec, Ansar). Two parts:
 * 1. Counting on every phone: shares, opened links, opened pages, taps. Only numbers, sent in bundles (spinPerfLog, about one a minute at most, and when the page is left).
 * 2. Admin > Tools > Portal performance (spinPerf, only with the admin passcode): graphs by day, week and month, for influencers, other relatives, visitors and the admin.
 * A "share" is counted when somebody taps a share button and WhatsApp or the share menu opens. Whether the message is really sent cannot be known. */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }

  /* ------------------------------ counting ------------------------------ */
  var KEY = 'rm_usage_v1', timer = 0, sent = 0;
  function india(n) { return new Date(Date.now() + 19800000 + (n || 0) * 864e5).toISOString().slice(0, 10); }
  function keep() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } }
  function save(q) { try { if (q) localStorage.setItem(KEY, JSON.stringify(q)); else localStorage.removeItem(KEY); } catch (e) { /* private mode: not counted */ } }
  function add(k, n) {
    try { var q = keep(), d = india(); if (q.d && q.d !== d) { send(); q = keep(); } if (!q.d) q = { d: d, c: {} }; q.c[k] = (q.c[k] || 0) + (n || 1); save(q); plan(k === 'tap' ? 60000 : 20000); } catch (e) { /* counting never breaks anything */ }
  }
  function plan(ms) { var at = Math.max(Date.now() + ms, sent + 45000); if (timer && timer.at <= at) return; if (timer) clearTimeout(timer.id); timer = { at: at, id: setTimeout(function () { timer = 0; send(); }, at - Date.now()) }; }
  function send() {
    var b = B(), q = keep(); if (!q.d || !b || !b.apiUrl()) return; save(null); sent = Date.now();
    var m = b.member() || {}, body = { action: 'spinPerfLog', d: q.d, c: q.c, by: q.by || '', device: localStorage.getItem('ft_device_v1') || '', me: m.id, secret: m.secret, adminCode: (b.S && b.S.adminCode) || '' };
    try { fetch(b.apiUrl(), { method: 'POST', redirect: 'follow', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).catch(function () { back(q); }); } catch (e) { back(q); }
  }
  function back(q) { var n = keep(); if (n.d && n.d !== q.d) return; Object.keys(n.c || {}).forEach(function (k) { q.c[k] = (q.c[k] || 0) + n.c[k]; }); if (n.by) q.by = n.by; save(q); } // no internet: tried again later
  document.addEventListener('visibilitychange', function () { if (document.hidden) send(); });

  /** What kind of RootMap link stands in a text: '' = none, or a login link, which is not a share. */
  var KINDS = [[/[#&]recap=1/, 'recap'] /* RM_RECAP */, [/[#&](in|help|login|rc|admin)\b/, ''], [/[#&](fix|kids|root)\b/, 'task'] /* RM_ROOTS */, [/[#&]wish=/, 'birthday'], [/#m=/, 'memory'], [/[#&]album=/, 'album'] /* RM_WED */, [/[#&]ev=/, 'event'], [/[#&]poll=/, 'poll'], [/[#&]game=/, 'game'], [/[#&]shop=/, 'shop'], [/[#&]story\b|[?&]go=story/, 'story'], [/[#&]sponsor\b/, 'sponsor'], [/[#&](p|bot)=/, 'person'], [/[?&]by=/, 'invite']];
  function kindOf(url) { for (var i = 0; i < KINDS.length; i++) if (KINDS[i][0].test(url)) return KINDS[i][1]; return 'site'; }
  function linkIn(text) { var s = String(text || ''), i = s.indexOf(location.origin + location.pathname.replace(/[^\/]*$/, '')); return i === -1 ? '' : s.slice(i).split(/\s/)[0]; }
  function shared(text, files) { var l = linkIn(text), k = l ? kindOf(l) : files ? 'picture' : ''; if (k) add('share:' + k); }
  function waText(u) { var m = String(u || '').match(/^(?:https:\/\/(?:wa\.me|api\.whatsapp\.com)|whatsapp:)[^?]*\?(.*)$/); if (!m) return ''; try { return new URLSearchParams(m[1]).get('text') || ''; } catch (e) { return ''; } }
  var open0 = window.open; window.open = function (u) { try { var t = waText(u); if (t) shared(t); } catch (e) { /* ignore */ } return open0.apply(window, arguments); };
  if (navigator.share) { var share0 = navigator.share; try { navigator.share = function (o) { var p = share0.call(navigator, o); try { p.then(function () { shared((o && (o.text || '')) + ' ' + ((o && o.url) || ''), o && o.files && o.files.length); }, function () { /* closed */ }); } catch (e) { /* ignore */ } return p; }; } catch (e) { /* cannot be replaced: not counted */ } }
  document.addEventListener('click', function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('button,a[href],summary,[role=button]') : null; if (!t || !ev.isTrusted || t.closest('#tab-admin')) return;
    add('tap'); if (t.tagName === 'A') { var x = waText(t.href); if (x) shared(x); }
  }, true);

  /** The page was opened with a shared link: once for each link in one visit, not after a reload, not the own link. */
  function arrived() {
    var u = window.RM_URL0 || '', nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {}; if (nav.type === 'reload' || nav.type === 'back_forward') return;
    var m = u.match(/[?&#]by=([\w-]{1,40})/), k = kindOf(u); if (k === 'site' || !k) return; try { if (sessionStorage.getItem('rm_lk') === u) return; sessionStorage.setItem('rm_lk', u); } catch (e) { /* ignore */ }
    var me = B().meId(); if (m && me && m[1] === me) return; add('click:' + k); if (m) { var q = keep(); q.by = m[1]; save(q); }
  }
  function page(p) { if (p !== 'admin' && /^[a-z]{2,12}$/.test(p)) { seenPage = 1; add('page:' + p); } }
  var seenPage = 0;
  (function wait(n) { if (B() && B().ready()) { try { arrived(); if (!seenPage) page('home'); } catch (e) { console.warn('perf: ' + e); } return; } if (n < 240) setTimeout(function () { wait(n + 1); }, 500); })(0);

  /* ------------------------------ admin: the numbers ------------------------------ */
  var V = { w: 'd', g: 'all', adm: 0, k: 'open', sort: 2 }, D = null;
  var G = [['Influencers', '#257de0'], ['Other relatives with a login', '#f47230'], ['Not logged in', '#00b894'], ['You, the admin', '#f2a600']];
  /* key: icon, name, what it means, 1 = counted only since this page exists */
  var M = [
    ['open', '🚪', 'Opens', 'How often RootMap was opened. Coming back within 25 minutes is the same open.'],
    ['ppl', '🧑‍🤝‍🧑', 'People', 'Different people who came. Somebody without a login is counted by phone.'],
    ['share', '📤', 'Shares', 'Taps on a share button that opened WhatsApp or the share menu. If the message was really sent cannot be known.', 1],
    ['click', '🔗', 'Link clicks', 'RootMap was opened with a link that somebody shared.', 1],
    ['mem', '📸', 'Memories', 'Memories that were posted.'], ['com', '💭', 'Comments', 'Comments on memories.'], ['chat', '💬', 'Chat messages', 'Only how many. Nobody sees the words.'],
    ['min', '⏱️', 'Minutes', 'Minutes that logged-in relatives spent on RootMap.'], ['tap', '👆', 'Taps', 'Taps on buttons and links inside RootMap.', 1],
    ['new', '🔑', 'First logins', 'Relatives who logged in for the first time.'], ['inf', '🌟', 'New influencers', 'Relatives who joined as influencer.'],
    ['add', '🌳', 'Relatives added', 'Sent on that day. Rejected ones are left out.'], ['fix', '✏️', 'Details updated', 'Corrections and missing details, sent on that day. Rejected ones are left out.'],
    ['story', '🎙️', 'Voice stories', 'Stories that were recorded.'], ['poll', '📊', 'Poll answers', 'Family polls that were answered.'], ['game', '🎮', 'Games played', 'Family games that were finished.']];
  var PAGES = { home: 'Home', tree: 'Family tree', profile: 'A profile', memories: 'Memories', people: 'People', stats: 'Family dashboard', live: 'Active now', mine: 'My requests', recap: 'Recap 2026', recapvideo: 'Recap video made' };
  var LINKS = { memory: '📸 Memory', person: '🧑 Profile', invite: '👥 Invite link of a relative', task: '🎯 Update link for missing details', birthday: '🎂 Birthday wishes', event: '📅 Event', album: '📸 Photo album', recap: '🎬 Recap 2026', poll: '📊 Poll', game: '🎮 Family game', shop: '🛒 Family business', story: '🎙️ Story', sponsor: '🎁 Sponsor page', picture: '🖼️ Picture only, no link', site: '🌐 RootMap itself, no special link' };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function num(n) { return Math.round(n).toLocaleString('en-IN'); }
  function T(s) { return Date.parse(s + 'T00:00:00Z'); }
  function S(t) { return new Date(t).toISOString().slice(0, 10); }
  function dm(s) { return +s.slice(8) + ' ' + MON[+s.slice(5, 7) - 1]; }
  function met(k) { return M.filter(function (x) { return x[0] === k; })[0]; }
  function groups() { return V.g === 'all' ? (V.adm ? [0, 1, 2, 3] : [0, 1, 2]) : [+V.g]; }
  function sum(a, gs) { return (gs || groups()).reduce(function (t, g) { return t + (a[g] || 0); }, 0); }

  /** The columns of the chosen view: [{from, to, name (axis), long (tooltip), now}] */
  function slots(w) {
    var o = [], t = T(D.today), i, a;
    if (w === 'd') for (i = 29; i >= 0; i--) { a = S(t - i * 864e5); o.push({ from: a, to: a, name: dm(a), long: WD[new Date(T(a)).getUTCDay()] + ' ' + dm(a), key: a }); }
    else if (w === 'w') { var mon = t - ((new Date(t).getUTCDay() + 6) % 7) * 864e5; for (i = 11; i >= 0; i--) { a = S(mon - i * 7 * 864e5); var e = S(Math.min(t, T(a) + 6 * 864e5)); o.push({ from: a, to: e, name: dm(a), long: dm(a) + ' to ' + dm(e), key: a }); } }
    else { var y = +D.today.slice(0, 4), m = +D.today.slice(5, 7) - 1; for (i = 11; i >= 0; i--) { a = S(Date.UTC(y, m - i, 1)); o.push({ from: a, to: S(Math.min(t, Date.UTC(y, m - i + 1, 0))), name: MON[+a.slice(5, 7) - 1], long: MON[+a.slice(5, 7) - 1] + ' ' + a.slice(0, 4), key: a.slice(0, 7) }); } }
    o[o.length - 1].now = 1; return o;
  }
  /** [influencers, others, visitors, admin] of one measure between two days; people are counted once in the whole time of a column. */
  function val(k, s, w) {
    if (k === 'ppl') return ({ d: D.pd, w: D.pw, m: D.pm }[w])[s.key] || [0, 0, 0, 0];
    var a = Math.max(0, (T(s.from) - T(D.from)) / 864e5), b = (T(s.to) - T(D.from)) / 864e5, r = [0, 0, 0, 0]; for (var g = 0; g < 4; g++) for (var i = a; i <= b; i++) r[g] += D.m[k][g][i] || 0; return r;
  }
  function started(k) { return met(k)[4] ? D.since : D.from; } // before this day nothing was counted
  var NOW = { d: ['Today', 'Yesterday'], w: ['This week', 'Last week'], m: ['This month', 'Last month'] }, SPAN = { d: 'last 30 days', w: 'last 12 weeks', m: 'last 12 months' }, EACH = { d: 'day', w: 'week', m: 'month' };

  function adminTools() {
    css(); var b = $('#pfAdmin'); if (!b) return; b.innerHTML = '<div id="pfAd" class="muted" aria-live="polite">Counting… this can take a few seconds.</div>'; b.onclick = click; b.onchange = change; if (D) paint(); load(false);
  }
  function load(fresh) {
    return B().api('spinPerf', { fresh: fresh ? 1 : 0 }).then(function (d) { D = d; paint(); if (fresh) B().toast('Counted again ✓'); }).catch(function (e) {
      var h = $('#pfAd'), t = /Unknown action/.test(e.message) ? 'Deploy the new Rewards script first. Then this page works.' : e.message; if (h && !D) { h.className = 'error'; h.textContent = t; } else B().toast(t, true); });
  }

  /* one column graph. rows = [{long, name, v: [4 groups], now}] */
  function nice(m) { if (m <= 4) return 4; var p = Math.pow(10, Math.floor(Math.log(m) / Math.LN10)), f = m / p, s = [1, 2, 4, 5, 8, 10].filter(function (x) { return x >= f; })[0] * p; return s % 2 ? s + 1 : s; }
  function columns(id, rows, name, H, every) {
    var gs = groups(), max = nice(Math.max.apply(null, rows.map(function (r) { return sum(r.v); }).concat(0)));
    var top = 0; rows.forEach(function (r, i) { if (sum(r.v) > sum(rows[top].v)) top = i; });
    return '<div class="pf-c" id="' + id + '" tabindex="0" role="group" aria-label="' + esc(name) + ': graph. Use the left and right keys. All numbers are also in the table below.">' +
      '<div class="pf-y" style="height:' + H + 'px"><span>' + num(max) + '</span><span>' + num(max / 2) + '</span><span>0</span></div><div class="pf-p"><div class="pf-g" style="height:' + H + 'px"><i></i><i></i></div><div class="pf-b" style="height:' + H + 'px">' +
      rows.map(function (r, i) {
        var t = sum(r.v), l = gs.filter(function (g) { return r.v[g] > 0; });
        return '<div class="pf-k" data-i="' + i + '">' + (t && i === top ? '<em' + (i < 2 ? ' class="l"' : i > rows.length - 3 ? ' class="r"' : '') + '>' + num(t) + '</em>' : '') + l.slice().reverse().map(function (g) { return '<u style="height:' + Math.max(2, H * r.v[g] / max).toFixed(1) + 'px;background:' + G[g][1] + '"></u>'; }).join('') + '</div>';
      }).join('') + '</div><div class="pf-x">' + rows.map(function (r, i) { return '<span>' + ((rows.length - 1 - i) % every === 0 ? '<b>' + esc(r.now && r.nowName ? r.nowName : r.name) + '</b>' : '') + '</span>'; }).join('') + '</div></div></div>';
  }
  function legend() { var gs = groups(); return gs.length < 2 ? '' : '<div class="pf-l">' + gs.map(function (g) { return '<span><i style="background:' + G[g][1] + '"></i>' + G[g][0] + '</span>'; }).join('') + '</div>'; }
  function bar(v, max) { return '<span class="pf-h"><i style="width:' + (max ? Math.max(v ? 2 : 0, 100 * v / max) : 0).toFixed(1) + '%"></i></span>'; }

  function pct(a, b) { return b ? Math.round(100 * a / b) : 0; }
  /** What the numbers say, in sentences. Always without the admin, and only fair comparisons: the same days of last week. */
  function brief() {
    var L = [], day = (new Date(T(D.today)).getUTCDay() + 6) % 7, mon = T(D.today) - day * 864e5, r3 = [0, 1, 2], cur = { from: S(mon), to: D.today }, old = { from: S(mon - 7 * 864e5), to: S(mon + (day - 7) * 864e5) };
    var cmp = ['open', 'share', 'mem'].filter(function (k) { return started(k) && started(k) <= old.from; }).map(function (k) { var a = sum(val(k, cur), r3), b = sum(val(k, old), r3); return a || b ? '<b>' + num(a) + '</b> ' + { open: 'opens', share: 'shares', mem: 'memories' }[k] + ' (' + (a === b ? 'the same as' : num(b) + ' in') + ' the same days of last week' + (a === b ? '' : a > b ? ' ▲' : ' ▼') + ')' : ''; }).filter(String);
    if (cmp.length) L.push(['📅', 'This week until today: ' + cmp.join(', ') + '.']);
    var w = D.win.d, o = [0, 0, 0]; val('open', { from: D.start.d < D.from ? D.from : D.start.d, to: D.today }).forEach(function (n, g) { if (g < 3) o[g] = n; }); var tot = o[0] + o[1] + o[2];
    if (tot) L.push(['🌟', 'In the last 30 days ' + (D.infN === 1 ? '1 influencer' : D.infN + ' influencers') + ' made <b>' + pct(o[0], tot) + '%</b> of the opens, other relatives ' + pct(o[1], tot) + '%, people without a login ' + pct(o[2], tot) + '%.']);
    var h = w.h[0].map(function (x, i) { return x + w.h[1][i] + w.h[2][i]; }), best = 0, b2 = -1; for (var i = 0; i < 23; i++) if (h[i] + h[i + 1] > b2) { b2 = h[i] + h[i + 1]; best = i; }
    if (b2 > 4) L.push(['🕗', 'Most people open RootMap between <b>' + hr(best) + ' and ' + hr(best + 2) + '</b>. That is a good time for a broadcast or a challenge.']);
    if (D.since) { var sp = { from: D.since > D.start.d ? D.since : D.start.d, to: D.today }, sh = sum(val('share', sp), r3), cl = sum(val('click', sp), r3); if (sh) L.push(['📤', num(sh) + (sh === 1 ? ' share' : ' shares') + ' and <b>' + num(cl) + '</b> link ' + (cl === 1 ? 'click' : 'clicks') + ' since ' + dm(sp.from) + '.']); }
    L.push(['😴', '<b>' + D.quiet.length + '</b> of ' + D.mem + ' relatives with a login did not come for 14 days or longer.']);
    return '<ul class="pf-s">' + L.map(function (x) { return '<li><i aria-hidden="true">' + x[0] + '</i><span>' + x[1] + '</span></li>'; }).join('') + '</ul>';
  }
  function hr(h) { h = h % 24; return (h % 12 || 12) + (h < 12 ? ' am' : ' pm'); }

  function main() {
    var k = V.k, m = met(k), s = slots(V.w), st = started(k), rows = s.map(function (x) { return { name: x.name, long: x.long, now: x.now, nowName: V.w === 'd' ? 'Today' : 'Now', v: val(k, x, V.w), none: !st || x.to < st }; }); D.rows = rows;
    var t = rows.reduce(function (a, r) { return a + sum(r.v); }, 0), late = !st ? 'Counting starts when the new files are on the website.' : st > s[0].from ? 'Counted since ' + dm(st) + '.' : '';
    return '<h3>' + m[1] + ' ' + m[2] + ' for each ' + EACH[V.w] + '</h3><p class="muted pf-m">' + m[3] + (late ? ' <b>' + late + '</b>' : '') + '</p>' + (t ? legend() + columns('pfMain', rows, m[2], 170, V.w === 'd' ? 7 : V.w === 'w' ? 3 : 2) : '<div class="pf-0">Nothing yet in this view.</div>');
  }
  function tiles(from, to) {
    var s = slots(V.w), c = s[s.length - 1], p = s[s.length - 2];
    return '<div class="pf-t">' + M.slice(from, to).map(function (m) {
      var st = started(m[0]), a = sum(val(m[0], c, V.w)), b = sum(val(m[0], p, V.w)), old = st && st <= p.to, sp = s.slice(-12).map(function (x) { return sum(val(m[0], x, V.w)); }), mx = Math.max.apply(null, sp.concat(1));
      return '<button type="button" data-pf-k="' + m[0] + '" aria-pressed="' + (V.k === m[0]) + '"><small>' + m[1] + ' ' + m[2] + '</small><b>' + (st ? num(a) : '–') + '</b><small>' + (old ? NOW[V.w][1] + ': ' + num(b) : st ? 'Since ' + dm(st) : 'Not counted yet') + '</small><span class="pf-sp" aria-hidden="true">' + sp.map(function (v, i) { return '<i' + (i === 11 ? ' class="n"' : '') + ' style="height:' + (v ? Math.max(2, 22 * v / mx).toFixed(1) : 1) + 'px"></i>'; }).join('') + '</span></button>';
    }).join('') + '</div>';
  }
  function links() {
    var k = D.win[V.w].k, sh = k.share || {}, cl = k.click || {}, l = Object.keys(LINKS).map(function (x) { return [x, sum(sh[x] || []), sum(cl[x] || [])]; }).filter(function (x) { return x[1] || x[2]; }).sort(function (a, b) { return b[1] + b[2] - a[1] - a[2]; }), mx = Math.max.apply(null, l.map(function (x) { return Math.max(x[1], x[2]); }).concat(1));
    return '<h3>📤 What is shared, and what is opened</h3>' + (l.length ? '<p class="muted pf-m">' + num(l.reduce(function (a, x) { return a + x[1]; }, 0)) + ' shares and ' + num(l.reduce(function (a, x) { return a + x[2]; }, 0)) + ' link clicks. One share in a group can bring many clicks.</p>' + l.map(function (x) { return '<div class="pf-r"><b>' + LINKS[x[0]] + '</b><div><span>Shared</span>' + bar(x[1], mx) + '<em>' + num(x[1]) + '</em></div>' + (x[0] === 'picture' || x[0] === 'site' ? '<div class="muted">Clicks cannot be seen for this one.</div>' : '<div><span>Opened</span>' + bar(x[2], mx) + '<em>' + num(x[2]) + '</em></div>') + '</div>'; }).join('') : '<div class="pf-0">' + (D.since ? 'No shares in this view yet.' : 'Counting starts when the new files are on the website.') + '</div>');
  }
  function pages() {
    var k = D.win[V.w].k.page || {}, l = Object.keys(k).map(function (x) { return [PAGES[x] || x, sum(k[x])]; }).filter(function (x) { return x[1]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8), mx = l.length ? l[0][1] : 1;
    return '<h3>📍 Which pages are used most</h3>' + (l.length ? l.map(function (x) { return '<div class="pf-r pf-1"><div><span>' + esc(x[0]) + '</span>' + bar(x[1], mx) + '<em>' + num(x[1]) + '</em></div></div>'; }).join('') : '<div class="pf-0">Nothing counted yet.</div>');
  }
  function clock() {
    var h = D.win[V.w].h, rows = []; for (var i = 0; i < 24; i++) rows.push({ name: hr(i), long: hr(i) + ' to ' + hr(i + 1), v: [h[0][i], h[1][i], h[2][i], h[3][i]] }); D.hrs = rows;
    return '<h3>🕗 When the family opens RootMap</h3><p class="muted pf-m">Opens by the hour of the day, India time.</p>' + (rows.some(function (r) { return sum(r.v); }) ? legend() + columns('pfHour', rows, 'Opens by hour', 110, 6).replace(/<div class="pf-x">.*?<\/div>/, '<div class="pf-x">' + rows.map(function (r, i) { return '<span>' + (i % 6 === 0 ? '<b>' + r.name + '</b>' : '') + '</span>'; }).join('') + '</div>') : '<div class="pf-0">Nothing yet in this view.</div>');
  }
  var COL = [[2, 'Days here'], [3, 'Minutes'], [4, 'Shares'], [5, 'Clicks on their links'], [6, 'Relatives who joined'], [7, 'Memories'], [8, 'Comments'], [9, 'Details sent']];
  function people() {
    var by = B().S.byId || {}, gs = groups(), l = D.win[V.w].p.filter(function (x) { return gs.indexOf(x[1]) !== -1 && by[x[0]]; }).sort(function (a, b) { return b[V.sort] - a[V.sort] || b[2] - a[2]; }), n = V.more ? l.length : 10;
    return '<h3>🏅 Who is active</h3><p class="muted pf-m">Tap a heading to sort. Tap a name to open the profile.</p>' + (l.length ? '<div class="pf-w"><table><thead><tr><th>Name</th>' + COL.map(function (c) { return '<th' + (V.sort === c[0] ? ' aria-sort="descending"' : '') + '><button type="button" data-pf-s="' + c[0] + '">' + c[1] + (V.sort === c[0] ? ' ▼' : '') + '</button></th>'; }).join('') + '</tr></thead><tbody>' +
      l.slice(0, n).map(function (x) { return '<tr><th><button type="button" data-pf-p="' + esc(x[0]) + '">' + esc(by[x[0]].name) + '</button><small><i style="background:' + G[x[1]][1] + '"></i>' + ['Influencer', 'Relative', '', 'Admin'][x[1]] + '</small></th>' + COL.map(function (c) { return '<td>' + num(x[c[0]]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' + (l.length > 10 ? '<button type="button" class="btn light pf-f" data-pf="more">' + (V.more ? 'Show only 10' : 'Show all ' + l.length) + '</button>' : '') : '<div class="pf-0">' + (V.g === '2' ? 'People without a login have no name here.' : 'Nobody yet in this view.') + '</div>');
  }
  function quality() {
    var q = D.q, by = B().S.byId || {}, z = D.quiet.filter(function (x) { return by[x[0]]; });
    return '<h3>🧩 How complete the profiles are today</h3><p class="muted pf-m">' + num(q.n) + ' living relatives in the tree.</p>' + [['📷 Photo', q.photo], ['🎂 Full birthday', q.bday], ['📍 Place', q.place], ['📱 Mobile number', q.phone]].map(function (x) { return '<div class="pf-r pf-1"><div><span>' + x[0] + '</span>' + bar(x[1], q.n) + '<em>' + pct(x[1], q.n) + '%</em></div></div>'; }).join('') + '<button type="button" class="btn light pf-f" data-pf="daily">Choose a daily challenge for the biggest gap ›</button>' +
      '<details class="pf-d"><summary>😴 ' + (z.length === 1 ? '1 relative did' : z.length + ' relatives did') + ' not come for 14 days or longer</summary>' + z.map(function (x) { return '<button type="button" class="pf-q" data-pf-p="' + esc(x[0]) + '"><b>' + esc(by[x[0]].name) + '</b><small>' + (x[1] < 0 ? 'not known' : x[1] + ' days ago') + '</small></button>'; }).join('') + '</details>';
  }
  function tableRows() { return slots(V.w).slice().reverse().map(function (s) { return [s.long + (s.now ? ' (until now)' : '')].concat(M.map(function (m) { var st = started(m[0]); return !st || s.to < st ? '' : sum(val(m[0], s, V.w)); })); }); }
  function table() { return '<details class="pf-d"' + (V.tab ? ' open' : '') + '><summary>🔢 All numbers as a table</summary><div class="pf-w"><table><thead><tr><th>' + { d: 'Day', w: 'Week', m: 'Month' }[V.w] + '</th>' + M.map(function (m) { return '<th>' + m[2] + '</th>'; }).join('') + '</tr></thead><tbody>' + tableRows().map(function (r) { return '<tr>' + r.map(function (c, i) { return i ? '<td>' + (c === '' ? '–' : num(c)) + '</td>' : '<th>' + c + '</th>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div><button type="button" class="btn light pf-f" data-pf="csv">⬇️ Save for Excel</button></details>'; }

  function paint() {
    var h = $('#pfAd'); if (!h || !D) return; h.className = ''; var seg = function (k, t) { return '<button type="button" data-pf-w="' + k + '" aria-pressed="' + (V.w === k) + '">' + t + '</button>'; };
    h.innerHTML = '<div class="pf-top"><div class="pf-seg">' + seg('d', 'Daily') + seg('w', 'Weekly') + seg('m', 'Monthly') + '</div><select id="pfG" aria-label="Who">' + [['all', 'Everybody'], ['0', 'Influencers only'], ['1', 'Other relatives with a login'], ['2', 'People who are not logged in'], ['3', 'Only me, the admin']].map(function (x) { return '<option value="' + x[0] + '"' + (V.g === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
      (V.g === 'all' ? '<label class="pf-ck"><input type="checkbox" id="pfAdm"' + (V.adm ? ' checked' : '') + '><span>Count my own use too</span></label>' : '') + '</div>' +
      '<h3>💡 In short</h3>' + brief() + '<h3>' + NOW[V.w][0] + ' until now</h3><p class="muted pf-m">Tap a number to see its graph.</p>' + tiles(0, 6) + '<div id="pfG1">' + main() + '</div><h3>➕ More numbers</h3>' + tiles(6) + links() + people() + pages() + clock() + quality() + table() +
      '<p class="muted pf-m">Counted ' + new Date(D.at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ', kept for up to 10 minutes. Groups follow today: who is an influencer now is an influencer in the older numbers too.</p><button type="button" class="btn light pf-f" data-pf="fresh">🔄 Count again now</button><div id="pfTip" role="status" hidden></div>';
    hook('pfMain', D.rows); hook('pfHour', D.hrs);
  }
  /** Finger, mouse or the arrow keys: all groups of one column. */
  function hook(id, rows) {
    var c = $('#' + id), at = rows.length - 1; if (!c) return; var ks = c.querySelectorAll('.pf-k');
    var show = function (i) {
      var tip = $('#pfTip'), r = rows[i], k = ks[i]; if (!tip || !k) return; at = i; ks.forEach(function (x, j) { x.classList.toggle('on', j === i); }); tip.textContent = '';
      var line = function (a, b, col) { var p = document.createElement('p'), s = document.createElement('strong'), q = document.createElement('span'), d; s.textContent = a; q.textContent = b; if (col) { d = document.createElement('i'); d.style.background = col; p.appendChild(d); } p.appendChild(s); p.appendChild(q); tip.appendChild(p); };
      if (r.none) line('–', r.long + ', not counted yet'); else { line(num(sum(r.v)), r.long); if (groups().length > 1) groups().forEach(function (g) { line(num(r.v[g]), G[g][0], G[g][1]); }); }
      tip.hidden = false; var b = c.getBoundingClientRect(), x = k.getBoundingClientRect(), box = $('#pfAd').getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = Math.max(0, Math.min(box.width - w, x.left + x.width / 2 - box.left - w / 2)) + 'px'; tip.style.top = (b.top - box.top - tip.offsetHeight - 6) + 'px';
    };
    var hide = function () { var t = $('#pfTip'); if (t) t.hidden = true; ks.forEach(function (x) { x.classList.remove('on'); }); };
    var find = function (e) { var p = $('.pf-b', c).getBoundingClientRect(); show(Math.max(0, Math.min(rows.length - 1, Math.floor((e.clientX - p.left) / p.width * rows.length)))); };
    c.onpointermove = find; c.onpointerdown = find; c.onpointerleave = function (e) { if (e.pointerType === 'mouse') hide(); }; c.onfocus = function () { if (c.matches(':focus-visible')) show(at); }; c.onblur = hide;
    c.onkeydown = function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); show(Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowLeft' ? -1 : 1)))); } else if (e.key === 'Escape') hide(); };
  }
  /** Remembers how far the page is scrolled; the answer puts it back. */
  function place() { var l = [], e = $('#pfAd'); while ((e = e.parentElement)) if (e.scrollTop) l.push([e, e.scrollTop]); return function () { l.forEach(function (x) { x[0].scrollTop = x[1]; }); }; }
  function click(ev) {
    var t = ev.target.closest('button'); if (!t) return; var a = function (n) { return t.getAttribute(n); }, y = place();
    if (a('data-pf-w')) { V.w = a('data-pf-w'); paint(); y(); }
    else if (a('data-pf-k')) { V.k = a('data-pf-k'); paint(); y(); $('#pfG1').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
    else if (a('data-pf-s')) { V.sort = +a('data-pf-s'); var x = $('.pf-w').scrollLeft; paint(); $('.pf-w').scrollLeft = x; y(); }
    else if (a('data-pf-p')) B().openPerson(a('data-pf-p'));
    else if (a('data-pf') === 'more') { V.more = !V.more; paint(); y(); }
    else if (a('data-pf') === 'daily') B().adminPage('daily');
    else if (a('data-pf') === 'fresh') { t.disabled = true; t.textContent = 'Counting…'; load(true).then(function () { t.disabled = false; t.textContent = '🔄 Count again now'; }); }
    else if (a('data-pf') === 'csv') { var q = function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }, s = '\ufeff' + [[{ d: 'Day', w: 'Week', m: 'Month' }[V.w]].concat(M.map(function (m) { return m[2]; }))].concat(tableRows()).map(function (r) { return r.map(q).join(','); }).join('\r\n'), l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([s], { type: 'text/csv' })); l.download = 'rootmap-' + { d: 'daily', w: 'weekly', m: 'monthly' }[V.w] + '-' + D.today + '.csv'; document.body.appendChild(l); l.click(); l.remove(); }
  }
  function change(ev) { var y = place(); if (ev.target.id === 'pfG') V.g = ev.target.value; else if (ev.target.id === 'pfAdm') V.adm = ev.target.checked ? 1 : 0; else return; paint(); y(); }

  function css() {
    if ($('#pfCss')) return; var s = document.createElement('style'); s.id = 'pfCss';
    s.textContent = '#pfAd{position:relative}#pfAd h3{margin:26px 0 4px;font-size:18px;line-height:1.3}#pfAd .pf-m{margin:0 0 10px;font-size:14px;line-height:1.45}.pf-top{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.pf-seg{display:flex;flex:1 1 230px;background:#eef1f5;border-radius:12px;padding:3px}.pf-seg button{flex:1;min-height:44px;border:0;border-radius:10px;background:none;font:inherit;font-weight:600;color:#475467;cursor:pointer}.pf-seg [aria-pressed=true]{background:#fff;color:#191919;box-shadow:0 1px 3px rgba(0,0,0,.16)}#pfG{flex:1 1 200px;width:auto;min-height:48px;font-size:16px}#pfAd .pf-ck{display:flex;align-items:center;gap:10px;min-height:44px;margin:0;font-size:15px;color:var(--text);cursor:pointer}' +
      '.pf-s{list-style:none;margin:6px 0 0;padding:0}.pf-s li{display:flex;gap:10px;padding:9px 0;border-top:1px solid var(--line);font-size:15px;line-height:1.45}.pf-s li:first-child{border-top:0}.pf-s i{font-style:normal;flex:none;width:24px;text-align:center}' +
      '.pf-t{display:grid;grid-template-columns:repeat(auto-fill,minmax(142px,1fr));gap:8px}.pf-t button{display:flex;flex-direction:column;align-items:flex-start;gap:1px;min-width:0;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:#fff;font:inherit;color:#191919;text-align:left;cursor:pointer}.pf-t [aria-pressed=true]{border-color:#191919;box-shadow:inset 0 0 0 1px #191919}.pf-t b{font-size:26px;line-height:1.2;font-weight:650}.pf-t small{font-size:13px;color:#5b6675;line-height:1.35}.pf-sp{display:flex;align-items:flex-end;gap:2px;width:100%;height:24px;margin-top:6px}.pf-sp i{flex:1;background:#c2c8d0;border-radius:2px 2px 0 0}.pf-sp .n{background:#475467}' +
      '.pf-l{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0 0 26px;font-size:13.5px;color:#475467}.pf-l span{display:flex;align-items:center;gap:6px}.pf-l i{width:12px;height:12px;border-radius:3px}.pf-c{display:flex;gap:6px;outline-offset:4px;border-radius:4px;margin-top:22px;touch-action:pan-y}.pf-y{display:flex;flex-direction:column;justify-content:space-between;font-size:12.5px;color:#666;font-variant-numeric:tabular-nums;text-align:right}.pf-y span{line-height:0}.pf-p{flex:1;min-width:0;position:relative}.pf-g{position:absolute;inset:0 0 auto;border-bottom:1px solid #c2c2c2;display:flex;flex-direction:column}.pf-g i{flex:1;border-top:1px solid #e7e7e7}.pf-b{position:relative;display:flex;align-items:flex-end}.pf-k{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:2px;position:relative;padding:0 1px;cursor:default}.pf-k u{display:block;width:100%;max-width:24px;flex:none}.pf-k u:first-of-type{border-radius:4px 4px 0 0}.pf-k.on{background:rgba(11,11,11,.07)}.pf-k em{font-style:normal;font-size:12.5px;font-weight:650;color:#191919;line-height:1.3;white-space:nowrap}.pf-k em.l{align-self:flex-start}.pf-k em.r{align-self:flex-end}' +
      '.pf-x{display:flex;height:22px}.pf-x span{flex:1;min-width:0;position:relative}.pf-x b{position:absolute;left:50%;top:5px;transform:translateX(-50%);font-weight:400;font-size:12.5px;color:#666;white-space:nowrap}.pf-x span:last-child b{left:auto;right:0;transform:none}.pf-x span:first-child b{left:0;transform:none}.pf-0{padding:18px 12px;text-align:center;color:#5b6675;background:#f7f8fa;border-radius:12px;font-size:15px}' +
      '#pfTip{position:absolute;z-index:5;max-width:260px;background:#fff;border:1px solid #d0d5dd;border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,.16);padding:8px 11px;pointer-events:none}#pfTip p{display:flex;align-items:center;gap:7px;margin:2px 0;font-size:13.5px;color:#475467;line-height:1.3}#pfTip strong{color:#191919;font-size:15px}#pfTip i{width:10px;height:10px;border-radius:3px;flex:none}' +
      '.pf-r{padding:9px 0;border-top:1px solid var(--line);font-size:14.5px}.pf-r>b{display:block;margin-bottom:3px}.pf-r>div{display:flex;align-items:center;gap:8px;min-height:24px}.pf-r>div>span:first-child{flex:none;width:62px;color:#475467}.pf-1>div>span:first-child{width:128px;color:var(--text)}.pf-h{flex:1;min-width:0;height:12px;background:#eef1f5;border-radius:0 4px 4px 0;overflow:hidden}.pf-h i{display:block;height:100%;background:#475467;border-radius:0 4px 4px 0}.pf-r em{font-style:normal;font-weight:650;min-width:42px;text-align:right;font-variant-numeric:tabular-nums}' +
      '.pf-w{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:12px;margin-top:6px}.pf-w table{border-collapse:separate;border-spacing:0;font-size:14.5px;min-width:100%}.pf-w td,.pf-w th{padding:8px 10px;border-top:1px solid var(--line);text-align:right;font-variant-numeric:tabular-nums;vertical-align:middle}.pf-w thead th{border-top:0;font-size:13px;line-height:1.25;color:#475467;font-weight:600;min-width:74px;background:#f7f8fa}.pf-w th:first-child{position:sticky;left:0;background:#fff;text-align:left;font-weight:600;min-width:118px;max-width:150px;overflow-wrap:anywhere;border-right:1px solid var(--line)}.pf-w thead th:first-child{background:#f7f8fa}.pf-w button{border:0;background:none;font:inherit;color:inherit;min-height:44px;padding:0;text-align:inherit;cursor:pointer}.pf-w tbody th button{min-height:28px;color:var(--brand)}.pf-w small{display:flex;align-items:center;gap:5px;font-weight:400;font-size:12.5px;color:#5b6675}.pf-w small i{width:9px;height:9px;border-radius:3px}' +
      '.pf-f{width:100%;min-height:46px;margin:10px 0 0}.pf-d{margin-top:18px;border-top:1px solid var(--line)}.pf-d summary{min-height:50px;display:flex;align-items:center;font-weight:650;font-size:16px;cursor:pointer}.pf-q{display:flex;justify-content:space-between;gap:10px;width:100%;min-height:46px;align-items:center;border:0;border-top:1px solid var(--line);background:none;font:inherit;color:inherit;text-align:left;cursor:pointer}.pf-q small{color:#5b6675;white-space:nowrap}';
    document.head.appendChild(s);
  }
  window.RMPerf = { page: page, add: add, send: send, adminTools: adminTools, kindOf: kindOf };
})();
