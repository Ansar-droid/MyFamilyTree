/* RootMap · Daily streak, points and leaderboard · Dec 23
 * First visit of the day: "You got X points for logging in today", coins drop into the person's kitty, the relative just above to beat, and the list of tasks.
 * Home: today's 3 steps + leaderboard. Everywhere: a topper card slides in now and then. Profiles: streak and points.
 * The SERVER counts every point from the family's own records (backend/Streaks.gs); this file only shows them.
 * Loaded after index.html's main script; talks to it through window.RM_BRIDGE.
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  var K = { data: 'rm_streak_v1', time: 'rm_streak_time_v1', cards: 'rm_streak_cards_v1', said: 'rm_streak_said_v1', got: 'rm_streak_got_v1', guide: 'rm_streak_guide_v1' };
  var ST = { d: null, old: false, booted: false, tab: 'week', homeTab: 'week', lastCard: 0, lastWho: '', lastTouch: Date.now(), timer: null, quiet: 0, pop: null, due: null, extra: 0, fix: 0 };
  var T0 = Date.now();

  /* ------------------------------ small helpers ------------------------------ */
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  /** Sentence with a name or number inside: tf('Say hello to {n}', { n: 'Sara' }) in the visitor's language. */
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function S() { return B().S; }
  function P(id) { return S().byId && S().byId[id]; }
  function first(id) { var p = P(id); return p ? p.name.split(/\s+/)[0] : ''; }
  function today() { return new Date(Date.now() + 19800000).toISOString().slice(0, 10); } // India
  function dayNo() { return Math.floor((Date.now() + 19800000) / 864e5); }
  /** RM_ONLY: only a logged-in influencer sees rewards, points and streaks (weekly.js decides). */
  function sees() { return !!(window.RMWeek && window.RMWeek.sees && window.RMWeek.sees()); }
  function up() { return !!(ST.d && ST.d.on && !ST.old); }
  function live() { return up() && sees(); }
  function myId() { var m = B().member && B().member(); return m && P(m.id) ? m.id : ''; }
  /** My numbers, only when they belong to the person logged in on this phone now. */
  function mine() { var m = live() && ST.d.me; return m && m.id === myId() ? m : null; }
  function nf(n) { return (Number(n) || 0).toLocaleString('en-IN'); }
  function pts(n) { return nf(n) + ' ' + tr('points'); }
  function av(id) { var p = P(id); return '<span class="rk-av">' + (p ? B().avatarInner(p) : '?') + '</span>'; }
  function shown(l) { return (l || []).filter(function (x) { var p = P(x[0]); return p && !B().isDeceased(p); }); }
  function who(id) { return (live() && ST.d.who && ST.d.who[id]) || null; } // [streak, all points, week points, best streak, members added]
  function medal(i) { return ['🥇', '🥈', '🥉'][i] || String(i + 1); }
  function badges(w) {
    var out = '', b = w[3], a = w[4];
    var sb = [[365, '🏆'], [200, '🚀'], [100, '🌟'], [60, '👑'], [30, '💎'], [14, '🥇'], [7, '🥈'], [3, '🥉']].filter(function (x) { return b >= x[0]; })[0];
    var ab = [[25, '🌲'], [10, '🌳'], [5, '🌿'], [1, '🌱']].filter(function (x) { return a >= x[0]; })[0];
    if (sb) out += '<span class="rk-tag">' + sb[1] + ' ' + esc(tf('{n}-day badge', { n: sb[0] })) + '</span>';
    if (ab) out += '<span class="rk-tag">' + ab[1] + ' ' + esc(tf('{n} members added', { n: a })) + '</span>';
    return out;
  }

  /* ------------------------------ data ------------------------------ */
  function load(fresh) {
    var asked = myId();
    return B().socialApiSoft('streakMe', fresh ? { fresh: fresh === true ? 1 : fresh } : {}).then(function (d) {
      if (asked !== myId()) return load(true); // someone else logged in meanwhile
      ST.old = false;
      var before = ST.d && ST.d.me && d.me && ST.d.me.id === d.me.id ? ST.d : null;
      if (d.prize) d.prize.at = Date.now(); // RM_PRIZE
      ST.d = d; ST.day = today(); lsSet(K.data, d);
      paint();
      if (d.first && d.me) lsSet('rm_streak_first_v1', { day: today(), me: d.me.id }); // RM_DAY: kept, in case the page closes before the card is shown
      if (d.on && d.me) gained(before, d);
      return d;
    }).catch(function (e) { if (/Unknown action/.test(e.message)) { ST.old = true; paint(); } });
  }
  function soon(ms) { clearTimeout(ST.timer); ST.timer = setTimeout(function () { load(2); }, ms || 4000); }
  /** Points went up: the coins go into the kitty. Today's points for logging in get their own screen first. */
  function gained(before, d) {
    var up = before ? d.me.t - before.me.t - (ST.pred || 0) : 0; // points that the first card already showed are not shown twice
    ST.pred = 0; race(before, d); freshCard();
    var fly = window.RMPoints && window.RMPoints.got(before, d, !gotToday()); // RM_FLY: coins into the wallet (points.js)
    if (d.first) ST.extra = Math.max(0, before ? up - d.me.d : 0);
    if (!gotToday()) { rewardSoon(); return; }
    if (before && !fly) earned(before.me, d.me);
  }
  /** Has this person already seen today's points on this phone? Kept on the phone, so closing the page too early never loses the screen. */
  function gotToday() { var g = lsGet(K.got, {}); return g.day === today() && g.me === myId(); }
  /** Waits for a free moment (after the opening animation, a form, a message...), then shows today's points. */
  function rewardSoon() {
    if (ST.due) return;
    var n = 0;
    ST.due = setInterval(function () {
      if (up() && myId() && !sees()) { // RM_ONLY: no points card; the feature cards may start
        if (window.RMWeek && !window.RMWeek.known()) { if (++n % 25 === 1) window.RMWeek.load(); if (n < 900) return; }
        clearInterval(ST.due); ST.due = null; if (!gotToday()) { lsSet(K.got, { day: today(), me: myId() }); G.due = Date.now() + 8000; } return;
      }
      var m = mine();
      if (quiet() && m) lsSet(K.got, { day: today(), me: m.id }); // RM_HOME3: no points card for them
      if (gotToday() || (up() && !myId()) || ++n > 3000) { clearInterval(ST.due); ST.due = null; return; }
      if (!m || !calm(true) || vis('#sheet') || (B().popBusy && B().popBusy()) || Date.now() - T0 < 1200) return;
      if (ST.day !== today()) return; // RM_DAY: wait for the script, no guessing
      if (!(m.td.v && ST.d.today === today())) { if (n % 24 === 1) load(2); return; } // the count does not have today yet
      clearInterval(ST.due); ST.due = null;
      lsSet(K.got, { day: today(), me: m.id });
      showDay(m);
    }, 200);
  }
  /** RM_DAY: did the script count today's visit just now, on this phone? On a second phone or browser the points are in the total already. */
  function firstNow(m) { var f = lsGet('rm_streak_first_v1', {}); return f.day === today() && f.me === m.id; }
  function totals(m) { return tf('This week: {w} · In all: {t}', { w: nf(m.w), t: nf(m.t) }); }
  /** index.html calls this before each request: a new member is signed with this phone's login, so the points reach the right person. */
  function sign(body) {
    if (body.action !== 'submitRequest' || body.me) return;
    var m = B() && B().member(); if (m) { body.me = m.id; body.secret = m.secret; }
  }
  /** ...and after each saved request. */
  function onApi(body, data) {
    var a = body.action;
    if (/^(claimMe|pwLogin|pwReset|easyLogin)$/.test(a)) { soon(300); return; } // just logged in: my own numbers
    if (!live() || !myId()) return;
    var ask = false; try { ask = window.RMPoints && window.RMPoints.act(body, data); } catch (e) { /* only the animation */ } // RM_FLY: true = only the script knows, so ask it soon
    if (a === 'sendMessage') { // only the first message to each relative earns, so no extra call for the rest
      var s = lsGet(K.said, {}); if (s.day !== today() || s.me !== myId()) s = { day: today(), me: myId(), to: {} };
      if (s.to[body.to]) return;
      s.to[body.to] = 1; lsSet(K.said, s); soon(3000);
    } else if (/^(submitRequest|amendRequest|submitMemory|addComment|adminDecide|adminMerge|shopOrderStatus|shopOrder|spinBdayOwn|gameDone|submitStory|pollVote)$/.test(a)) soon(ask ? 800 : 3500);
  }

  /* ------------------------------ time spent (only while the page is open and used) ------------------------------ */
  function touch() { ST.lastTouch = Date.now(); }
  ['pointerdown', 'keydown', 'scroll', 'touchmove'].forEach(function (n) { document.addEventListener(n, touch, { capture: true, passive: true }); });
  setInterval(function () {
    if (document.hidden || !up() || !myId() || Date.now() - ST.lastTouch > 90000) return;
    var t = lsGet(K.time, {}), me = myId();
    if (t.day !== today() || t.me !== me) t = { day: today(), me: me, s: 0, sent: 0 };
    t.s += 15; lsSet(K.time, t);
    if (t.sent >= 5 || ST.ticking || t.s < (t.sent + 1) * 300) return;
    ST.ticking = true;
    B().socialApiSoft('streakTick', { minutes: 5 }).then(function () {
      var n = lsGet(K.time, {}); if (n.day === t.day && n.me === me) { n.sent = t.sent + 1; lsSet(K.time, n); }
      soon(1500);
    }).catch(function () { /* weak signal: the next round tries again */ }).then(function () { ST.ticking = false; });
  }, 15000);

  /* ------------------------------ today's 3 steps ------------------------------ */
  /** A relative to say hello to: a birthday today first, then close family who joined, a different one each day. */
  function helloTo(me) {
    var bd = B().upcomingEvents().filter(function (x) { return x.kind === 'birthday' && x.e.n === 0 && x.ids[0] !== me; })[0];
    if (bd) return { id: bd.ids[0], bday: true };
    var l = B().connectedOf(me).filter(function (x) { var p = P(x.id); return !B().isDeceased(p) && !B().isPh(p); });
    var j = l.filter(function (x) { return B().hasJoined(x.id); }); if (j.length) l = j; else l = l.slice(0, 8);
    return l.length ? { id: l[dayNo() % l.length].id } : null;
  }
  /** What is missing near me: my parents, then the husband's / wife's family, then grandparents, then details. */
  function missingNear(me) {
    var out = [], pt = ST.d.pts, no = function (id) { return !P(id) || B().isPh(P(id)); };
    var add = function (id, t, n) { if (P(id) && !B().isPh(P(id))) out.push({ id: id, t: t, p: n }); };
    var mates = (S().unionsOf[me] || []).map(function (x) { return x.spouseId; }).filter(P), my = P(me);
    var par = function (id, n) { var p = P(id); if (!p) return; if (no(p.father_id)) add(id, id === me ? 'Add your father' : 'Add the father of {n}', n); if (no(p.mother_id)) add(id, id === me ? 'Add your mother' : 'Add the mother of {n}', n); };
    par(me, pt.add);
    mates.forEach(function (s) {
      par(s, pt.inlaw);
      var sb = B().siblingsOf(s); if (!sb.full.length && !sb.half.length && P(s).siblings_done !== 'YES') add(s, 'Add brothers / sisters of {n}', pt.inlaw);
    });
    [my.father_id, my.mother_id].forEach(function (x) { par(x, pt.add); });
    mates.forEach(function (s) { [P(s).father_id, P(s).mother_id].forEach(function (x) { par(x, pt.inlaw); }); });
    if (out.length < 3) B().connectedOf(me).forEach(function (x) { var p = P(x.id); if (out.length < 8 && !B().isPh(p) && B().completeness(p).miss.length) add(x.id, 'Fill the details of {n}', pt.edit); });
    return out;
  }
  function steps(m) {
    var h = helloTo(m.id), g = missingNear(m.id), x = g.length ? g[dayNo() % Math.min(g.length, 6)] : null, pt = ST.d.pts;
    return [
      { ok: true, i: '🔥', t: tr('Open RootMap'), p: pt.visit + pt.day * Math.min(Math.max(m.s - 1, 0), 10) },
      { ok: m.td.chat > 0, i: h && h.bday ? '🎂' : '👋', t: m.td.chat > 0 ? tr('Said hello') : h ? tf(h.bday ? 'Wish {n} a happy birthday' : 'Say hello to {n}', { n: first(h.id) }) : tr('Say hello to a relative'), p: pt.chat, a: h ? 'data-rk-chat="' + esc(h.id) + '"' + (h.bday ? ' data-rk-say="bday"' : '') : 'data-rk-tab="how"' },
      { ok: !!m.td.help, i: '🌳', t: m.td.help ? tr('Helped the family') : x ? tf(x.t, { n: first(x.id) }) : tr('Share a memory'), p: x ? x.p : pt.memory, a: x ? 'data-rk-help="' + esc(x.id) + '"' : 'data-rk-mem' }
    ];
  }

  /* ------------------------------ Home ------------------------------ */
  function homeTop() { return ''; } // RM_HOME3: my streak is in the same card as the leaderboard
  function quiet() { return !!lsGet('rm_quiet_v1', 0); } // RM_HOME3: "Hide points" on Home (home.js): no cards about points either
  function homeBoard() { if (B()) css(); return B() ? '<div id="rkBoard">' + boardInner() + '</div>' : ''; }
  /** RM_HOME3, first line of the card: my streak, my place and points, and who is next to beat. */
  function meRow(tab, m) {
    if (!m) return myId() ? '' : '<div class="rk-row"><span class="rk-fire">🔥</span><div class="rk-g"><b>' + esc(tr('Start your daily streak')) + '</b><small>' + esc(tr('Come every day, chat and add family to earn points.')) + '</small></div><button type="button" class="btn ok small" data-rk-join>' + esc(tr('Log in')) + '</button></div>';
    var r = race3(tab, m);
    return '<button type="button" class="rk-row rk-tap no-tr" data-streak-open="me"><span class="rk-fire' + (m.s ? '' : ' off') + '">🔥<b>' + m.s + '</b></span><span class="rk-g"><span class="rk-l1"><b>' + (r.p ? '#' + r.r + ' · ' : '') + esc(pts(r.p)) + '</b><small class="rk-sd">' + esc(tf('{n}-day streak', { n: m.s })) + '</small></span><small>' + esc(r.t) + '</small>' + (r.up ? '<span class="rk-lb" aria-hidden="true"><i style="width:' + r.pct + '%"></i></span>' : '') + '</span></button>';
  }
  /** One thing to do next, from today's 3 steps. */
  function nextStep(m) {
    var st = steps(m), done = st.filter(function (x) { return x.ok; }).length, x = st.filter(function (y) { return !y.ok && y.a; })[0], dots = '<span class="rk-3" aria-hidden="true">' + st.map(function (y) { return '<i class="' + (y.ok ? 'on' : '') + '"></i>'; }).join('') + '</span>';
    if (!x) return '<div class="rk-nx done no-tr"><span class="rk-ni">✅</span><span class="rk-g"><b>' + esc(tr('All 3 done today. See you tomorrow! 🎉')) + '</b></span></div>';
    return '<button type="button" class="rk-nx no-tr" ' + x.a + '><span class="rk-ni">' + x.i + '</span><span class="rk-g"><b>' + esc(x.t) + '</b><small>' + dots + esc(tf('{n} of 3 done today', { n: done })) + '</small></span><em>+' + x.p + '</em></button>';
  }
  /** "12 more points to pass Shabana", or that nobody is above. */
  function above(m) {
    if (m.ahead && P(m.ahead[0])) return tf('{p} more points to pass {n}', { p: nf(m.ahead[1] - m.w + 1), n: first(m.ahead[0]) });
    return m.rw === 1 ? tr('You are on top this week! 👑') : '';
  }
  function week(m) {
    var idx = (dayNo() + 3) % 7, d = { ml: ['തി', 'ചൊ', 'ബു', 'വ്യാ', 'വെ', 'ശ', 'ഞാ'], hi: ['सो', 'मं', 'बु', 'गु', 'शु', 'श', 'र'], kn: ['ಸೋ', 'ಮಂ', 'ಬು', 'ಗು', 'ಶು', 'ಶ', 'ಭಾ'] }[B().lang()] || ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    return '<span class="rk-week no-tr">' + d.map(function (x, i) { return '<i class="' + (m.wd[i] ? 'on' : i === idx ? 'now' : '') + '">' + x + '</i>'; }).join('') + '</span>';
  }
  /** "The topper on Sunday night gets ₹50" (Rewards.gs, TOP_AMOUNT). */
  function topPrize() { var lk = window.RMSpin && window.RMSpin.luck && window.RMSpin.luck(); return lk && lk.top ? '<div class="rk-line no-tr">👑 <b>' + esc(tf('The topper on Sunday night gets {a}', { a: '₹' + nf(lk.top) })) + '</b></div>' : ''; }
  /** RM_HOME3: my streak and the leaderboard in one card. The top 10 stand in two rows of five small faces. */
  function boardInner() {
    if (!live()) return '';
    var wk = shown(ST.d.week), tab = ST.homeTab === 'all' || !wk.length ? 'all' : 'week', l = shown(ST.d[tab]).slice(0, 10), m = mine();
    if (!m && myId() && Date.now() - ST.fix > 15000) { ST.fix = Date.now(); soon(1200); } // logged in, my numbers are on their way
    var row = meRow(tab, m); if (!l.length && !row) return '';
    return '<div class="rk-card rk-one">' + row +
      (l.length ? '<div class="rk-h"><b>🏆 <span>' + esc(tr(l.length > 9 ? 'Top 10' : 'Leaderboard')) + '</span></b><span class="rk-seg">' +
        ['week', 'all'].map(function (k) { return k === 'week' && !wk.length ? '' : '<button type="button" class="' + (k === tab ? 'on' : '') + '" data-rk-home="' + k + '">' + esc(tr(k === 'week' ? 'This week' : 'All time')) + '</button>'; }).join('') + '</span></div>' +
        '<div class="rk-ten no-tr">' + l.map(function (x, i) {
          var self = m && x[0] === m.id;
          return '<button type="button" class="rk-c' + (i < 3 ? ' p' + (i + 1) : '') + (self ? ' self' : '') + '" ' + (self ? 'data-streak-open="me"' : 'data-rk-open="' + esc(x[0]) + '"') + ' aria-label="' + esc('#' + (i + 1) + ' ' + P(x[0]).name + ', ' + pts(x[1])) + '"><span class="rk-cv">' + av(x[0]) + '<i>' + (i + 1) + '</i></span><b>' + esc(self ? tr('You') : first(x[0])) + '</b><small>' + nf(x[1]) + '</small></button>';
        }).join('') + '</div>' : '') + (m ? nextStep(m) : '') + (l.length ? topPrize() : '') +
      '<div class="rk-ft">' + (l.length ? '<button type="button" data-streak-open="week">' + esc(tr('See all')) + '</button>' : '') + '<button type="button" data-streak-open="how">' + esc(tr('Earn more points')) + '</button><button type="button" class="q" data-hm="quiet">' + esc(tr('Hide points')) + '</button></div></div>';
  }
  /** RM_LADDER in one line: my place and who is next to beat, from the real points of everybody on the board. */
  function race3(tab, m) {
    var k = tab === 'all' ? 1 : 2, p = tab === 'all' ? m.t : m.w, d = ST.d.who || {}, l = Object.keys(d).filter(function (id) { return id !== m.id && P(id) && !B().isDeceased(P(id)); }).map(function (id) { return [id, d[id][k]]; });
    var above = l.filter(function (x) { return x[1] > p; }).sort(function (a, b) { return a[1] - b[1]; }), up = p ? above[0] : null;
    return { p: p, r: above.length + 1, up: up, pct: up ? Math.max(6, Math.min(96, Math.round(p * 100 / up[1]))) : 0,
      t: !p ? tr('Open, chat or add a relative to get on the board.') : up ? tf('{p} more points to beat {n}', { p: nf(up[1] - p + 1), n: first(up[0]) }) : tr('Nobody is ahead of you 👑') };
  }

  /* ------------------------------ RM_PRIZE: the admin's cash prize with a countdown ------------------------------ */
  var PZ = { d: null, at: 0 };
  var GOAL = { points: ['Collect the most points', 'data-streak-open="how"', 'Get points now'], add: ['Add the most missing family members', 'data-sp-add', 'Add a member'], story: ['Record the best family story', 'data-sc-rec', 'Record a story'] };
  function prize() { var z = live() && ST.d.prize; return z && GOAL[z.g] && z.a > 0 ? z : null; }
  function homePrize() { return B() ? '<div id="rkPrize">' + prizeInner() + '</div>' : ''; }
  function prizeLeft(z) { if (PZ.d !== z) { PZ.d = z; PZ.at = z.at || Date.now(); } return z.left - (Date.now() - PZ.at); }
  function prizeInner() {
    var z = prize(); if (!z) return '';
    var left = prizeLeft(z), G2 = GOAL[z.g], a = '₹' + nf(z.a), me = myId(), unit = function (n) { return z.g === 'add' ? (n === 1 ? tr('1 member') : tf('{n} members', { n: nf(n) })) : pts(n); };
    if (z.win && P(z.win)) return '<div class="rk-card rk-prize done"><div class="rk-row">' + av(z.win) + '<div class="rk-g no-tr"><b>🎉 ' + esc(z.win === me ? tf('You won {a}!', { a: a }) : tf('{n} won {a}!', { n: P(z.win).name, a: a })) + '</b><small>' + esc(tr(G2[0])) + '</small></div>' +
      (z.win !== me && me ? '<button type="button" class="btn small" data-rk-chat="' + esc(z.win) + '" data-rk-say="cheer">👏 ' + esc(tr('Cheer')) + '</button>' : '') + '</div>' + (z.win === me ? '<div class="sn-give no-tr" data-give="prize" data-ids="' + esc(z.from) + '" data-a="' + z.a + '"></div>' : '') /* RM_GIFT */ + '</div>';
    if (left <= 0) return '<div class="rk-card rk-prize done"><div class="rk-row"><span class="rk-ic">⏰</span><div class="rk-g no-tr"><b>' + esc(tf('The time for the {a} prize is over', { a: a })) + '</b><small>' + esc(tr('The admin is checking. The winner is shown here soon.')) + '</small></div></div></div>';
    var top = (z.top || []).filter(function (x) { return P(x[0]) && !B().isDeceased(P(x[0])); })[0];
    var st = z.g === 'story' ? tr('The admin listens to every story and chooses the best one.') : !top ? tr('Nobody has started yet. Be the first!') : top[0] === me ? tf('You are leading with {p}. Stay ahead!', { p: unit(top[1]) }) : tf('{n} is leading with {p}.', { n: first(top[0]), p: unit(top[1]) }) + (me ? ' ' + tf('You have {p}.', { p: unit(z.me || 0) }) : '');
    return '<div class="rk-card rk-prize"><div class="rk-pz"><span class="rk-pa no-tr">' + a + '</span><div class="rk-g"><b class="no-tr">' + esc(tr(G2[0])) + '</b><small class="no-tr">' + esc(tf('Until {d}, midnight', { d: B().fmtDate ? B().fmtDate(z.end + 'T12:00:00') : z.end })) + '</small></div></div>' +
      '<p class="no-tr">' + esc(st) + '</p><div class="rk-pzb"><div class="rk-cd no-tr" role="timer" aria-live="off">' + clock(left) + '</div>' +
      '<button type="button" class="btn rk-pb no-tr" ' + (me || z.g === 'add' ? G2[1] : 'data-rk-join') + '>' + esc(tr(me || z.g === 'add' ? G2[2] : 'Log in and take part')) + '</button></div></div>';
  }
  function clock(ms) {
    var s = Math.max(0, Math.floor(ms / 1000)), p = [[Math.floor(s / 86400), 'days'], [Math.floor(s / 3600) % 24, 'hours'], [Math.floor(s / 60) % 60, 'min']]; if (!still()) p.push([s % 60, 'sec']);
    return p.map(function (x) { return '<span><b>' + ('0' + x[0]).slice(-2) + '</b><small>' + esc(tr(x[1])) + '</small></span>'; }).join('');
  }
  setInterval(function () { // moves only while the card can be seen
    var c = !document.hidden && $('#rkPrize .rk-cd'), z = c && prize(); if (!z || !c.getClientRects().length) return;
    var l = prizeLeft(z); if (l <= 0) { $('#rkPrize').innerHTML = prizeInner(); return; }
    var h = clock(l); if (c._h !== h) { c._h = h; c.innerHTML = h; }
  }, 1000);
  function prizeAdmin(d) {
    var a = document.getElementById('rkAdmin'), box = document.getElementById('rkPrizeAd'); if (!a) return;
    if (!box) { box = document.createElement('div'); box.id = 'rkPrizeAd'; box.className = 'panel'; a.parentNode.insertBefore(box, a); }
    var z = d.prize, h = '<h3>🎁 <span>Prize with a countdown</span></h3>';
    if (!z) { box.innerHTML = h + '<p class="muted small">This needs the new Apps Script (Streaks.gs).</p>'; return; }
    var iso = function (t) { return new Date(Date.now() + 19800000 + t * 864e5).toISOString().slice(0, 10); };
    var unit = function (n) { return z.goal === 'add' ? n + ' added' : z.goal === 'points' ? n + ' points' : 'recorded a story'; };
    box.innerHTML = h + '<p class="muted small">' + (z.on ? z.win ? 'The winner is shown on Home for two weeks after the last day.' : z.over ? '<b>The last day is over. Choose the winner below.</b>' : '<b>It is on Home now.</b> Counting since ' + esc(z.from) + '.' : 'Relatives see nothing until you save this. You pay the winner yourself.') + '</p>' +
      (z.on && z.over ? '<ul class="plist">' + (z.list.map(function (x) { return '<li><b class="no-tr">' + esc(P(x[0]) ? P(x[0]).name : x[0]) + '</b> <span class="muted small">' + esc(unit(x[1])) + '</span> ' + (z.win === x[0] ? '<b>🎉 winner</b> ' + (!('paid' in z) ? '' : z.paid ? '<b>✅ paid</b> <button type="button" class="link small" data-pzp="0">Not paid</button>' : '<button type="button" class="btn small ok" data-pzp="1">✓ Mark as paid</button>') /* RM_PAY */ + ' <button type="button" class="link small" data-pzw="">Undo</button>' : z.win ? '' : '<button type="button" class="btn small ok" data-pzw="' + esc(x[0]) + '">Make winner</button>') + '</li>'; }).join('') || '<li class="muted">Nobody took part.</li>') + '</ul>' : '') +
      '<form id="rkPzF"><label class="rk-ad"><span>Prize (₹)</span><input type="number" inputmode="numeric" name="amount" min="1" max="100000" step="1" value="' + esc(z.amount || 500) + '"></label>' +
      '<label class="rk-ad"><span>Who wins it</span><select name="goal" style="width:190px"><option value="points">Most points</option><option value="add"' + (z.goal === 'add' ? ' selected' : '') + '>Most members added</option><option value="story"' + (z.goal === 'story' ? ' selected' : '') + '>Best story (you choose)</option></select></label>' +
      '<label class="rk-ad"><span>Last day (ends at midnight)</span><input type="date" name="end" style="width:160px" min="' + iso(0) + '" max="' + iso(92) + '" value="' + esc(z.on && !z.over ? z.end : iso(7)) + '"></label>' +
      '<p class="muted small">Approve waiting members before the last day ends, so that their points count. Your own account is on the board too, unless you hide it (your Google Sheet: Settings tab, row STREAK_HIDE).</p>' +
      '<div class="error small" id="rkPzE"></div><div class="actions"><button class="btn small ok" type="submit">' + (z.on && !z.over ? 'Save' : 'Start and show on Home') + '</button>' + (z.on ? '<button type="button" class="btn small light" data-pz-off>Hide it</button>' : '') + '</div></form>';
    var send = function (act, o) { $('#rkPzE').textContent = ''; B().busy(true, tr('Saving…')); B().api(act, o).then(function (n) { prizeAdmin(n); B().toast(tr('Saved ✓')); load(true); }).catch(function (er) { $('#rkPzE').textContent = er.message; }).then(function () { B().busy(false); }); };
    $('#rkPzF').onsubmit = function (e) { e.preventDefault(); var f = e.target; send('streakPrizeSave', { on: 1, amount: f.amount.value, goal: f.goal.value, end: f.end.value }); };
    box.onclick = function (e) { var w = e.target.closest('[data-pzw]'), q = e.target.closest('[data-pzp]'); if (q) { if (window.RMSpin && window.RMSpin.stale) window.RMSpin.stale(); send('streakPrizeWin', { id: z.win, paid: q.getAttribute('data-pzp') }); return; } if (w) send('streakPrizeWin', { id: w.getAttribute('data-pzw') }); else if (e.target.closest('[data-pz-off]')) send('streakPrizeSave', { on: 0 }); };
  }
  function paint() {
    if (!B()) return;
    css(); var pz = $('#rkPrize'); if (pz) pz.innerHTML = prizeInner();
    var b = $('#rkBoard');
    if (b) b.innerHTML = boardInner();
    if (!b && live() && !quiet()) { try { B().rerenderHome(); } catch (e) { /* not on Home */ } }
    try { B().renderMeChip(); } catch (e2) { /* ignore */ }
    if ($('#rkSheet')) sheetBody();
    var pr = $('#rkProf'); if (pr) pr.outerHTML = profile(pr.getAttribute('data-id')) || '';
  }
  function chip(id) { var m = !quiet() && mine(); return m && m.id === id && m.s > 0 ? '<span class="rk-chip">🔥' + m.s + '</span>' : ''; }

  /* ------------------------------ on every profile ------------------------------ */
  function profile(id) {
    if (!live() || !P(id) || B().isDeceased(P(id))) return '';
    css();
    var w = who(id), m = mine(), self = m && m.id === id;
    if (self) w = [m.s, m.t, m.w, m.b, m.add + m.inlaw];
    if (!w) return '';
    var r = shown(ST.d.week).map(function (x) { return x[0]; }).indexOf(id) + 1;
    return '<button type="button" class="rk-prof" id="rkProf" data-id="' + esc(id) + '" data-streak-open="' + (self ? 'me' : 'week') + '"><span class="rk-nums no-tr"><span><b>🔥 ' + w[0] + '</b><small>' + esc(tr('day streak')) + '</small></span><span><b>⭐ ' + nf(w[1]) + '</b><small>' + esc(tr('points')) + '</small></span>' +
      '<span><b>🏅 ' + (r ? '#' + r : '–') + '</b><small>' + esc(tr('this week')) + '</small></span></span>' + (badges(w) ? '<span class="rk-tags no-tr">' + badges(w) + '</span>' : '') + '</button>';
  }

  /* ------------------------------ the full sheet ------------------------------ */
  function open(tab) {
    if (up() && !sees()) { if (window.RMWeek && window.RMWeek.inf()) window.RMWeek.how(); return; } // RM_ONLY
    if (!live()) { B().toast(ST.old ? tr('Streaks need the new Apps Script (Streaks.gs). Ask the admin to update it.') : tr('Please wait a moment and try again.')); return; }
    css();
    ST.tab = tab === 'me' && !mine() ? 'week' : tab || 'week';
    if (B().navAs) B().navAs('rk', function () { open(ST.tab); }); B().openSheet('<div id="rkSheet"><h2 style="margin:0 36px 8px 0" id="rkHead"></h2><div class="rk-seg big" id="rkTabs"></div><div id="rkBody"></div></div>');
    $('#sheetContent').onclick = null; // an earlier screen's taps must not answer here
    sheetBody();
    load(true);
  }
  function sheetBody() {
    var t = ST.tab, tabs = [['week', 'This week'], ['all', 'All time']].concat(mine() ? [['me', 'My points']] : []).concat([['how', 'How to earn']]);
    $('#rkTabs').innerHTML = tabs.map(function (x) { return '<button type="button" class="' + (x[0] === t ? 'on' : '') + '" data-rk-tab="' + x[0] + '">' + esc(tr(x[1])) + '</button>'; }).join('');
    $('#rkHead').innerHTML = t === 'how' ? '👛 <span>' + esc(tr('Earn more points')) + '</span>' : '🔥 <span>' + esc(tr('Streak & leaderboard')) + '</span>';
    $('#rkBody').innerHTML = t === 'me' ? meHtml() : t === 'how' ? howHtml() : listHtml(t);
  }
  function listHtml(k) {
    var l = shown(ST.d[k]), m = mine(), inList = false, last = shown(ST.d.last)[0], out = '';
    if (k === 'week' && last) out += '<div class="rk-line no-tr">👑 ' + esc(tr("Last week's winner")) + ': <b>' + esc(P(last[0]).name) + '</b> · ' + esc(pts(last[1])) + '</div>';
    if (k === 'week') out += topPrize();
    if (!l.length) out += '<p class="muted center">' + esc(tr('No points yet this week. Be the first!')) + '</p>';
    out += '<ol class="rk-list">' + l.map(function (x, i) {
      var self = m && x[0] === m.id; if (self) inList = true;
      return '<li><button type="button" class="' + (self ? 'self' : '') + '" data-rk-open="' + esc(x[0]) + '"><span class="rk-no no-tr">' + medal(i) + '</span>' + av(x[0]) + '<span class="rk-g no-tr"><b>' + esc(P(x[0]).name) + '</b>' + (x[2] ? '<small>🔥 ' + esc(tf('{n}-day streak', { n: x[2] })) + '</small>' : '') + '</span><b class="no-tr">' + nf(x[1]) + '</b></button></li>';
    }).join('') + '</ol>';
    if (m && !inList) out += '<div class="rk-line no-tr">' + esc(tr('You')) + ': <b>' + ((k === 'week' ? m.rw : m.rt) ? '#' + (k === 'week' ? m.rw : m.rt) : '–') + '</b> · ' + esc(pts(k === 'week' ? m.w : m.t)) + '</div>';
    if (k === 'week') out += '<p class="small muted center">' + esc(tr('A new race starts every Monday, so everyone has a chance.')) + '</p>';
    return out + '<button type="button" class="btn ok rk-wide" data-rk-share="board">📤 <span>' + esc(tr('Share on WhatsApp')) + '</span></button>';
  }
  var CAT = [['visit', '📅', 'Opening every day'], ['streak', '🔥', 'Days in a row'], ['time', '⏱️', 'Time spent'], ['chat', '💬', 'Chatting'], ['order', '🛍️', 'Family Business orders'], ['add', '👨‍👩‍👧', 'Missing members added'],
    ['daily', '🏁', 'Daily challenge'], /* RM_CHAL */ ['gap', '🎯', 'Missing details filled'], /* RM_GAP */ ['bring', '🔗', 'Joined through my link'], /* RM_LINK */ ['full', '📋', 'Full profiles'], ['luck', '🍀', 'Lucky wheel points'], /* RM_WEEK */ ['inlaw', '💍', "Husband's / wife's family added"], ['edit', '✎', 'Details filled'], ['memory', '📸', 'Memories shared'], ['comment', '💭', 'Comments'], ['game', '🎮', 'Family games'], /* RM_GAME_POINTS */ ['poll', '📊', 'Family polls'], ['story', '🎙️', 'Stories recorded'], ['try', '🧭', 'Exploring RootMap'], ['all3', '✅', "Today's 3 steps"]];
  function meHtml() {
    var m = mine(); if (!m) return '';
    var nx = ST.d.miles.filter(function (z) { return z[0] > m.s; })[0], b = badges([m.s, m.t, m.w, m.b, m.add + m.inlaw]);
    return '<div class="rk-me"><span class="rk-fire big' + (m.s ? '' : ' off') + '">🔥<b class="no-tr">' + m.s + '</b></span><div class="rk-g"><b class="no-tr">' + esc(tf('{n}-day streak', { n: m.s })) + '</b>' + week(m) + '<div class="small muted no-tr">' + esc(tr('Best')) + ': ' + m.b + '</div></div></div>' +
      (nx ? '<div class="rk-line no-tr">🎁 ' + esc(tf('{d} more days to the {n}-day bonus: +{p}', { d: nx[0] - m.s, n: nx[0], p: nx[1] })) + '</div>' : '') +
      '<div class="rk-nums no-tr"><span><b>' + nf(m.d) + '</b><small>' + esc(tr('today')) + '</small></span><span><b>' + nf(m.w) + '</b><small>' + esc(tr('this week')) + '</small></span><span><b>' + nf(m.t) + '</b><small>' + esc(tr('All time')) + '</small></span></div>' +
      (m.wait ? '<div class="rk-line no-tr">⏳ ' + esc(tf('{n} points on the way, after approval', { n: m.wait })) + '</div>' : '') + (b ? '<div class="rk-tags no-tr">' + b + '</div>' : '') +
      '<ul class="rk-cat">' + CAT.filter(function (c) { return m.c[c[0]]; }).map(function (c) { return '<li><i>' + c[1] + '</i><span>' + esc(tr(c[2])) + '</span><b class="no-tr">' + nf(m.c[c[0]]) + '</b></li>'; }).join('') + '</ul>' +
      '<button type="button" class="btn ok rk-wide" data-rk-share="me">📤 <span>' + esc(tr('Share my streak')) + '</span></button>';
  }
  /** Every part of RootMap: id (the same as in Streaks.gs), icon, name, how it opens, can it be used here. */
  var PARTS = [
    ['play', '▶️', 'Play family tree', go('play')], ['people', '🔍', 'Find a relative', go('people')], ['memories', '📸', 'Memories', go('memories')], ['chats', '💬', 'Chats', go('chats')],
    ['polls', '📊', 'Family polls', 'data-poll="all"', function () { return !!window.RMPoll; }], ['events', '📅', 'Events', 'data-ev-all'], ['game', '🎮', 'Know Your Family', 'data-game-open', function () { return !!window.RMGame || !!$('script[src^="game.js"]'); }],
    ['shops', '🛍️', 'Family Business', 'data-shop-open', function () { return !!window.RMShop; }], ['luck', '🍀', 'Try your luck', 'data-spin-open', function () { return !!window.RMSpin; }],
    ['story', '🎙️', 'Tell a story', go('story'), function () { return S().data.voiceStories !== false; }], ['ask', '🤖', 'Ask about the family', go('ask')], ['stats', '📈', 'Dashboard', go('stats')], ['live', '🟢', 'Active now', go('live')],
    ['board', '🏆', 'Leaderboard', 'data-rk-tab="week"'], ['remind', '⏰', 'Phone reminders', 'data-push-open', function () { return !!window.RMPush; }], ['invite', '📲', 'Invite', go('invite')],
    ['fill', '👋', 'Help me fill my details', go('bot'), function () { return S().data.helperBot !== false; }], ['lang', '🌐', 'Language', go('lang')]
  ];
  function go(k) { return 'data-rk-go="' + k + '"'; }
  /** Opens a part that has no button of its own here: presses the page's own button for it. */
  function goTo(k) {
    var press = function (s) { var e = $(s); if (e) e.click(); return !!e; };
    B().closeSheet();
    if (/^(people|memories|stats|live)$/.test(k)) press('.bottomnav [data-tab="' + k + '"]');
    else if (k === 'chats') press('#navChat');
    else if (k === 'lang') press('#langBtn');
    else if (k === 'play') B().openFamilyPlayer(myId() || '');
    else if (k === 'invite') { if (!press('#FamilyNav [data-nav-act="invite"]')) B().waShare(shareText('board')); }
    else if (k === 'sell') window.RMShop.list();
    else if (k === 'listen') window.RMStory.openList('');
    else { press('#navMore'); press('#sheetContent [data-mo="' + k + '"]'); if (k === 'big') B().closeSheet(); } // story, ask, bot, big
  }
  /** Which part does this tap open? Counts from anywhere in the portal, not only from the task list. */
  var OPENS = [['play', '[data-nav-act="play"],[data-mo="play"],[data-rk-go="play"]'], ['people', '[data-tab="people"]'], ['memories', '[data-tab="memories"],[data-nav-act="memories"]'], ['chats', '#navChat,[data-nav-act="chats"]'], ['polls', '[data-poll="all"]'],
    ['events', '[data-ev-all],[data-mo="events"]'], ['game', '[data-game-open]'], ['shops', '[data-shop-open]'], ['luck', '[data-spin-open]'], ['story', '[data-mo="story"]'], ['ask', '[data-mo="ask"],[data-nav-act="chat"]'], ['stats', '[data-tab="stats"],[data-mt="stats"]'],
    ['live', '[data-tab="live"],[data-mt="live"]'], ['board', '[data-streak-open="week"],[data-rk-tab="week"],[data-rk-tab="all"]'], ['remind', '[data-push-open]'], ['invite', '[data-nav-act="invite"],[data-rk-go="invite"]'], ['fill', '[data-mo="bot"]'], ['lang', '#langBtn,[data-mo="lang"]']];
  function tried(t) {
    var m = mine(); if (!m || !m.tried) return; // an older Apps Script does not know this yet
    var o = OPENS.filter(function (x) { return t.closest(x[1]); })[0]; if (!o || m.tried.indexOf(o[0]) !== -1) return;
    m.tried.push(o[0]);
    B().socialApiSoft('streakTry', { part: o[0] }).then(function (r) { if (r && r.saved) soon(1500); }).catch(function () { var i = m.tried.indexOf(o[0]); if (i !== -1) m.tried.splice(i, 1); }); // weak signal: the next tap tries again
  }

  /** The task list: everything that gives points, what is done today, and every part of RootMap to explore. */
  /** The surprise scratch card for a father's or mother's story (rewards.js). */
  function storyCard() {
    var c = window.RMSpin && window.RMSpin.cardTask && myId() ? window.RMSpin.cardTask() : null; if (!c || c.s === 'paid') return '';
    var in_ = '<i>' + c.i + '</i><span class="rk-g no-tr"><b>' + esc(c.t) + '</b><small>' + esc(c.x) + '</small></span>';
    return '<li class="rk-gift">' + (c.a ? '<button type="button" ' + c.a + '>' + in_ + '</button>' : '<div>' + in_ + '</div>') + '</li>';
  }
  function howHtml() {
    var p = ST.d.pts, m = mine(), me = myId(), sp = me ? (S().unionsOf[me] || []).map(function (x) { return x.spouseId; }).filter(P)[0] : '', td = m ? m.td : {}, h = m && helloTo(m.id);
    var need = function (a) { return me ? a : 'data-rk-join'; };
    /** icon, title, small line, points, tap, done today, out of */
    var row = function (i, t, s, n, a, k, cap) {
      if (!n) return '';
      var ok = m && cap && k > 0, full = ok && k >= cap;
      return '<li class="' + (ok ? 'ok' : '') + '">' + (a && !full ? '<button type="button" ' + a + '>' : '<div>') + '<i>' + (ok ? '✓' : i) + '</i><span class="rk-g"><b class="no-tr">' + esc(t) + '</b><small>' + esc(tr(s)) + '</small></span>' +
        '<em class="no-tr">' + (full ? '✓' : '+' + n) + (m && cap > 1 ? '<small>' + Math.min(k || 0, cap) + '/' + cap + '</small>' : '') + '</em>' + (a && !full ? '</button>' : '</div>') + '</li>';
    };
    var st = m ? steps(m) : [], left = st.filter(function (x) { return !x.ok; }).length, out = '';
    if (m) out += '<div class="rk-kitline no-tr"><span class="rk-kit">👛 <b>' + nf(m.t) + '</b></span><span class="rk-g"><b>' + esc(tf('+{n} points today', { n: nf(m.d) })) + '</b>' + (above(m) ? '<small>' + esc(above(m)) + '</small>' : '') + '</span></div>';
    out += '<p class="rk-line rk-two">🔥 <b>' + esc(tr('Streak')) + '</b> = ' + esc(tr('days in a row you open RootMap')) + '<br>👛 <b>' + esc(tr('Points')) + '</b> = ' + esc(tr('everything you do here')) + '</p>'; // RM_GAIN
    out += '<h3 class="rk-hd">☀️ <span>' + esc(tr('Do these today')) + '</span></h3><ul class="rk-how">' + storyCard() +
      row('📅', tr('Open RootMap every day'), 'More for each day in a row', m ? loginPts(m) : p.visit, '', td.v, 1) +
      row(h && h.bday ? '🎂' : '👋', h ? tf(h.bday ? 'Wish {n} a happy birthday' : 'Say hello to {n}', { n: first(h.id) }) : tr('Chat with a relative'), 'For each relative, up to 5 a day', p.chat, need('data-rk-hello'), td.chat, 5) +
      (window.RMPoll ? row('📊', tr('Answer a family poll'), 'Up to 5 a day', p.poll, 'data-poll="all"', td.poll, 5) : '') +
      row('🎮', tr('Play a family game together'), 'When a relative finishes it too, up to 2 a day', p.game, 'data-game-open', td.game, 2) +
      row('📸', tr('Share a memory'), 'Up to 2 a day', p.memory, 'data-rk-mem', td.mem, 2) +
      row('💭', tr('Write a comment'), 'Up to 5 a day', p.comment, go('memories'), td.com, 5) +
      (S().data.voiceStories !== false ? row('🎙️', tr('Record a story'), 'After the admin has listened', p.story, go('story')) : '') +
      row('⏱️', tr('Spend time here'), 'For every 5 minutes, up to 25 minutes a day', p.time, '', Math.floor((td.min || 0) / 5), 5) +
      row('✅', tr("Finish today's 3 steps"), 'Shown on Home every day', p.all3, '', m && !left ? 1 : 0, 1) + '</ul>' +
      '<h3 class="rk-hd">🌳 <span>' + esc(tr('Grow the family tree')) + '</span></h3><ul class="rk-how">' +
      row('💍', sp ? tf('Add the family of {n}', { n: first(sp) }) : tr("Add your husband's / wife's family"), 'After the admin approves', p.inlaw, sp ? 'data-rk-help="' + esc(sp) + '"' : '') +
      row('👨‍👩‍👧', tr('Add a missing family member'), 'After the admin approves', p.add, me ? 'data-rk-help="' + esc(me) + '"' : 'data-rk-join') +
      (window.RMWeek && window.RMWeek.live() ? row('📋', tr('Full profiles'), 'Complete 10 in a day, or reach the weekly levels', window.RMWeek.plan().day[1], 'data-wk="list"') : '') + // RM_WEEK
      row('✎', tr('Fill a missing detail'), 'After the admin approves', p.edit, me && S().data.helperBot !== false ? go('bot') : '') +
      row('🛍️', tr('Order from a family business'), 'After the shop confirms the order', p.order, 'data-shop-open') + '</ul>';
    var l = PARTS.filter(function (x) { return !x[4] || x[4](); }), got = (m && m.tried) || [], n = l.filter(function (x) { return got.indexOf(x[0]) !== -1; }).length, on = !!p['try'];
    out += '<h3 class="rk-hd">🧭 <span>' + esc(tr('Explore everything')) + '</span>' + (m && on ? '<b class="no-tr">' + n + '/' + l.length + '</b>' : '') + '</h3>' +
      (on ? '<p class="small muted no-tr" style="margin:0 0 6px">' + esc(tf('+{n} the first time you open each one. Every 5: +{p} bonus.', { n: p['try'], p: p.try5 })) + '</p>' : '') +
      '<div class="rk-steps rk-parts">' + l.slice().sort(function (a, b) { return (got.indexOf(a[0]) !== -1) - (got.indexOf(b[0]) !== -1); }).map(function (x) {
        var ok = got.indexOf(x[0]) !== -1;
        return '<button type="button" class="rk-step' + (ok ? ' ok' : '') + '" ' + x[3] + '><i>' + x[1] + '</i><span>' + esc(tr(x[2])) + '</span>' + (ok ? '<em>✓</em>' : on ? '<em class="no-tr">+' + p['try'] + '</em>' : '') + '</button>';
      }).join('') + '</div>';
    return out + '<div class="rk-line">🛟 ' + esc(tr('Missed one day? Your streak is safe once a week.')) + '</div>' +
      '<p class="small muted center">' + esc(tr('Points are for fun and family pride. They are not money.')) + '</p>';
  }

  /* ------------------------------ today's points: coins drop into the kitty ------------------------------ */
  function still() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function mile(m) { return ST.d.miles.filter(function (z) { return z[0] === m.s; })[0]; }
  /** Points for coming today: the visit, the days in a row, and a bonus on day 3, 7, 14... */
  function loginPts(m) { var p = ST.d.pts, z = mile(m); return p.visit + p.day * Math.min(Math.max(m.s - 1, 0), 10) + (z ? z[1] : 0); }
  /** Counts a number up on the screen. */
  function countUp(el, a, b, ms) {
    if (!el) return;
    if (still() || a >= b) { el.textContent = nf(b); return; }
    var t0 = Date.now(), iv = setInterval(function () { var k = Math.min(1, (Date.now() - t0) / ms); el.textContent = nf(Math.round(a + (b - a) * k)); if (k >= 1 || !el.isConnected) clearInterval(iv); }, 40);
  }
  var POT = window.RMPoints ? window.RMPoints.art('wallet') /* RM_FLY: the same wallet everywhere */ : '<svg viewBox="0 0 120 100" aria-hidden="true"><ellipse cx="60" cy="94" rx="36" ry="5" fill="#000" opacity=".12"/><path d="M34 26C8 44 10 92 44 94h32c34-2 36-50 10-68z" fill="#c8693a"/><path d="M34 26C8 44 10 92 44 94h8C24 88 22 46 44 26z" fill="#a85028"/>' +
    '<path d="M19 58q41 14 82 0" fill="none" stroke="#ffd43b" stroke-width="4" stroke-dasharray="7 6"/><g fill="#ffd43b" stroke="#e0a100" stroke-width="1.5"><ellipse cx="46" cy="20" rx="10" ry="6"/><ellipse cx="72" cy="20" rx="10" ry="6"/><ellipse cx="59" cy="15" rx="10" ry="6"/></g><rect x="29" y="20" width="62" height="10" rx="5" fill="#e08a55"/></svg>';
  function showReward(m) {
    css();
    var n = loginPts(m), z = mile(m), now = firstNow(m), from = now ? Math.max(0, m.t - n) : m.t, up = m.ahead && P(m.ahead[0]) ? m.ahead : null, next = shown(ST.d.week).filter(function (x) { return x[0] !== m.id; })[0];
    var race = up ? '<div class="rk-race"><button type="button" class="rk-who" data-rk-open="' + esc(up[0]) + '">' + av(up[0]) + '<span class="rk-g no-tr"><small>' + esc(tr('Just above you this week')) + '</small><b>' + esc(P(up[0]).name) + '</b><small>' + esc(pts(up[1])) + '</small></span></button>' +
        '<div class="rk-who self">' + av(m.id) + '<span class="rk-g no-tr"><b>' + esc(tr('You')) + (m.rw ? ' · #' + m.rw : '') + '</b><small>' + esc(pts(m.w)) + '</small></span></div>' +
        '<p class="no-tr">🎯 ' + esc(tf('Only {p} more points to beat {n}. You can do it!', { p: nf(up[1] - m.w + 1), n: first(up[0]) })) + '</p></div>'
      : m.rw === 1 ? '<div class="rk-race"><p class="no-tr">👑 <b>' + esc(tr('You are on top this week! 👑').replace(/\s*👑/, '')) + '</b>' + (next ? '<br>' + esc(tf('{n} is just behind you. Stay ahead!', { n: first(next[0]) })) : '') + '</p></div>' : '';
    B().openSheet('<div id="rkGot" class="no-tr"><div class="rk-gday">🔥 ' + esc(z ? tf('{n} days in a row! +{p} bonus 🎉', { n: z[0], p: z[1] }) : m.s > 1 ? tf('Day {n}! Welcome back', { n: m.s }) : tr('Welcome! Your streak starts today')) + '</div>' + week(m) +
      '<h2>' + (now ? esc(tf('You got {n} points for logging in today!', { n: '\u0001' })).replace('\u0001', '<span class="rk-gn">+' + n + '</span>') : esc(tf("Today's {n} points for logging in are already counted ✓", { n: n }))) + '</h2>' +
      '<div class="rk-pot' + (still() ? '' : ' go') + '">' + (still() ? '' : [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return '<i style="--i:' + i + ';--x:' + [-58, 44, -26, 62, -44, 20, -8, 52][i] + 'px"></i>'; }).join('')) + POT + '</div>' +
      '<div class="rk-gtot"><b id="rkGt">' + nf(from) + '</b><small>' + esc(tr('points in your wallet')) + '</small></div><div class="small muted">' + esc(totals(m)) + '</div>' +
      (ST.extra ? '<div class="small muted">' + esc(tf('+{n} since your last visit', { n: nf(ST.extra) })) + '</div>' : '') + race +
      '<button type="button" class="btn ok rk-wide rk-start" data-streak-open="how">⭐ ' + esc(tr('Start earning more points')) + '</button>' +
      '<div class="small muted rk-tom">' + esc(m.s > 1 ? tr('Come back tomorrow to keep it going') : tr('Come back tomorrow for day 2')) + '</div></div>');
    $('#sheetContent').onclick = null;
    ST.extra = 0; ST.lastCard = Date.now();
    setTimeout(function () { countUp($('#rkGt'), from, m.t, 1300); }, still() ? 0 : 900);
  }
  /** RM_GAIN: later points. One card says what gave them ("Family polls +3"), what still waits for the admin, and the total. Never two cards at once. */
  function earned(a, m) {
    if (quiet()) return;
    var w = ST.won && ST.won.id === m.id ? ST.won : { id: m.id, by: {}, wait: 0 }, more = Math.max(0, (m.wait || 0) - (a.wait || 0));
    CAT.forEach(function (c) { var k = c[0], n = (m.c[k] || 0) - ((a.c || {})[k] || 0); if (n > 0 && k !== 'visit' && k !== 'streak') w.by[k] = (w.by[k] || 0) + n; }); // the visit has its own card
    w.wait += more; ST.won = w; clearInterval(ST.wonT);
    if (!w.wait && !Object.keys(w.by).some(function (k) { return k !== 'time'; })) return; // only time spent: it joins the next card instead of popping up by itself
    var tries = 0, go = function () { if (vis('#sheet')) return false; /* RM_UX10: never over a form or a menu, it comes right after */ if ((document.hidden || vis('.sp-ov') || B().playing()) && ++tries < 600) return false; clearInterval(ST.wonT); showEarned(); return true; }; // not over the lucky wheel or the family film
    if (!go()) ST.wonT = setInterval(go, 500);
  }
  function showEarned() {
    var w = ST.won, m = mine(); ST.won = null; if (!w || !m || w.id !== m.id) return;
    if (G.on) { var g = gGet(); delete g.seen[G.k]; lsSet(K.guide, g); if (G.k !== 'day') G.run = Math.max(0, G.run - 1); unslide(); G.due = Date.now() + 9000; } // the guide card makes room and comes back later
    else if (ST.pop) unslide();
    var o = $('.rk-plus'); if (o) { if (o._w && o._w.id === w.id) { Object.keys(o._w.by).forEach(function (k) { w.by[k] = (w.by[k] || 0) + o._w.by[k]; }); w.wait += o._w.wait; } o.remove(); } // still on the screen: both in one card
    var l = CAT.filter(function (c) { return w.by[c[0]]; }), n = l.reduce(function (z, c) { return z + w.by[c[0]]; }, 0), x = document.createElement('div');
    css(); x.className = 'rk-plus no-tr'; x.setAttribute('role', 'status');
    x.innerHTML = '<button type="button" class="rk-px" aria-label="' + esc(tr('Close')) + '">✕</button><b class="rk-ph">' + esc(n ? '✅ ' + tf('You earned {n} points', { n: nf(n) }) : '✅ ' + tr('Sent to the admin')) + '</b>' +
      l.map(function (c) { return '<span class="rk-pl"><i>' + c[1] + '</i><span>' + esc(tr(c[0] === 'try' ? 'You opened something new' : c[2])) + '</span><b>+' + nf(w.by[c[0]]) + '</b></span>'; }).join('') +
      (w.wait ? '<span class="rk-pl"><i>⏳</i><span>' + esc(tr('After the admin approves')) + '</span><b>+' + nf(w.wait) + '</b></span>' : '') +
      '<span class="rk-pt">👛 ' + esc(totals(m)) + (m.s ? ' &nbsp;·&nbsp; 🔥 ' + esc(tf('{n}-day streak', { n: m.s })) : '') + '</span>';
    x._w = w; x.onclick = function () { x.remove(); };
    var off = function () { if (vis('#sheet')) setTimeout(off, 3000); else x.remove(); };
    document.body.appendChild(x); setTimeout(off, 7000);
  }

  function shareText(kind) {
    if (window.RMWeek && window.RMWeek.inviteText) return window.RMWeek.inviteText(); // RM_ONLY
    var b = B().brand(), link = location.origin + location.pathname + '#streak', m = mine();
    if (kind === 'me' && m) return '🔥 I am on a ' + m.s + '-day streak on ' + b + ' with ' + nf(m.t) + ' points! Can you beat me?\n\n👉 ' + link;
    var wk = shown(ST.d.week), l = wk.length ? wk : shown(ST.d.all);
    return '🏆 ' + b + ' family leaderboard' + (wk.length ? ' this week' : '') + '\n\n' + l.slice(0, 5).map(function (x, i) { return medal(i) + (i > 2 ? '.' : '') + ' ' + P(x[0]).name + ': ' + nf(x[1]) + ' points' + (x[2] > 1 ? ' 🔥' + x[2] : ''); }).join('\n') + '\n\nCome and join us 👉 ' + link;
  }

  /* ------------------------------ slide-in cards: topper, a small push, first visit of the day ------------------------------ */
  function vis(s) { var e = $(s); return !!(e && !e.classList.contains('hidden') && e.getClientRects().length); }
  /** Never over typing, forms, checkout, chats, remembrance pages, or another pop-up. */
  function calm(sheet) { // sheet: a full screen may open over the "tell us about..." bubble, which can stay for a long time
    if (document.hidden || !B() || !B().ready() || !up() || ST.pop || $('.rk-plus, .pf') || B().playing()) return false;
    var a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
    if (vis('#loading') || vis('#chatPop') || (!sheet && $('.jn-nudge.in')) || $('#spBanner') || $('#rpAsk') /* RM_PUSH_CALM */ || $('.crop-ov') || S().tab === 'admin') return false;
    if (vis('#sheet') && !sheet) return false; // RM_UX10: never over a screen
    if (vis('#sheet')) { // a sheet is open: only on the profile of someone living, with nothing to fill in
      var m = location.hash.match(/^#p=(.+)$/), p = m && P(decodeURIComponent(m[1]));
      if (!p || !$('#sheetContent .person-head') || B().isDeceased(p) || $('#sheetContent input, #sheetContent textarea, #sheetContent form')) return false;
    }
    return true;
  }
  function slide(html, ms, cls) {
    css();
    var d = document.createElement('div'); d.className = 'rk-pop ' + (cls || ''); d.setAttribute('role', 'status');
    d.innerHTML = html + '<button type="button" class="rk-x" data-rk-x aria-label="' + esc(tr('Close')) + '">✕</button>';
    document.body.appendChild(d); ST.pop = d; ST.lastCard = Date.now();
    clearTimeout(ST.popT); ST.popT = setTimeout(unslideWhenSeen, ms || 9000);
  }
  function unslideWhenSeen() { if (ST.pop && vis('#sheet')) { ST.popT = setTimeout(unslideWhenSeen, 4000); return; } unslide(); } // RM_UX10: hidden behind a screen, so its time starts again
  function unslide() { var d = ST.pop; ST.pop = null; G.on = false; clearTimeout(ST.popT); if (d) { d.classList.add('out'); setTimeout(function () { d.remove(); }, 260); } }
  /* ------------------------------ the guide: one small card at a time, each with one thing to do ------------------------------ */
  /** Ansar, Dec 23: the cards keep coming. After a round (6 cards, or nothing new left) they rest a little and start again; ✕ = quiet for 10 minutes. */
  var GUIDE_REST = 5 * 60000;
  var G = { again: 0, due: 0, on: false, act: 0, seenSheet: false, t0: 0, run: 0, ev: null };
  function gGet() { var g = lsGet(K.guide, {}); return g.day === today() && g.me === myId() ? g : { day: today(), me: myId(), seen: {}, n: 0, at: 0 }; }
  /** head line, picture, title, small line, button; other = the quiet second button. */
  function guideCard(o) {
    var m = mine();
    slide('<div class="rk-gh no-tr"><span>' + esc(o.h) + '</span>' + (o.t != null || m ? '<b class="rk-kit" id="rkGk">👛 ' + nf(o.t != null ? o.t : m.t) + '</b>' : '') + '</div>' +
      '<' + (o.body ? 'button type="button" ' + o.body : 'div') + ' class="rk-gb no-tr">' + o.pic + '<span class="rk-g"><b>' + o.title + '</b><small id="rkGl">' + esc(o.line || '') + '</small></span></' + (o.body ? 'button' : 'div') + '>' +
      '<div class="rk-gf no-tr">' + (o.other || '<button type="button" class="btn light" data-rk-next>' + esc(tr('Next')) + ' ›</button>') + '<button type="button" class="btn ok" ' + o.a + '>' + esc(o.btn) + '</button></div>', 40000, 'rk-guide');
    G.on = true; G.k = o.k; clearTimeout(ST.popT);
    ST.popT = setTimeout(function () { unslide(); G.on = false; if (o.k !== 'bye') G.due = Date.now() + 60000; }, 40000); // nobody touched it: come back a little later
  }
  /** Card 1: today's points drop into the kitty, or (second phone or browser today) a quiet "already counted". RM_DAY */
  function showDay(m) {
    var s = m.s, n = loginPts(m), t = m.t, now = firstNow(m), z = now && ST.d.miles.filter(function (y) { return y[0] === s; })[0];
    guideCard({ k: 'day', h: z ? tf('{n} days in a row! +{p} bonus 🎉', { n: z[0], p: z[1] }) : s > 1 ? '🔥 ' + tf('{n} days in a row', { n: s }) : tr('Welcome! Your streak starts today'), t: now ? Math.max(0, t - n) : t, body: 'data-rk-full',
      pic: '<span class="rk-pot' + (still() || !now ? '' : ' go') + '">' + (still() || !now ? '' : [0, 1, 2, 3, 4].map(function (i) { return '<i style="--i:' + i + ';--x:' + [-26, 18, -12, 24, 4][i] + 'px"></i>'; }).join('')) + POT + '</span>',
      title: now ? esc(tf('You got {n} points for logging in today!', { n: '\u0001' })).replace('\u0001', '<span class="rk-gn">+' + n + '</span>') : esc(tf("Today's {n} points for logging in are already counted ✓", { n: n })), line: totals(m) + '. ' + dayLine(m),
      a: 'data-rk-next', btn: tr('Get more points'), other: '<button type="button" class="btn light" data-streak-open="how">' + esc(tr('All tasks')) + '</button>' });
    var k = now && $('#rkGk'); if (k) { k.innerHTML = '👛 <span>' + nf(Math.max(0, t - n)) + '</span>'; setTimeout(function () { countUp(k.querySelector('span'), t - n, t, 1000); }, 600); }
  }
  function dayLine(m) { return m.ahead && P(m.ahead[0]) ? '🎯 ' + tf('Only {p} more points to beat {n}. You can do it!', { p: nf(m.ahead[1] - m.w + 1), n: first(m.ahead[0]) }) : m.rw === 1 ? tr('You are on top this week! 👑') : tr('Come back tomorrow to keep it going'); }
  /** The server answered while card 1 is open: now the person just above is known too. */
  function freshCard() { var m = mine(), l = $('.rk-guide #rkGl'); if (G.day && l && m) { G.day = false; l.textContent = dayLine(m); var k = $('#rkGk span'); if (k) setTimeout(function () { k.textContent = nf(m.t); }, 1700); } }
  /** Did I pass someone, or did someone pass me, since the last count of this week? */
  function race(a, d) {
    var monday = function (x) { var t = Date.parse(x + 'T00:00:00Z') / 864e5; return t - (t + 3) % 7; };
    if (!a || !a.who || !d.who || monday(a.today) !== monday(d.today)) return;
    var up = '', down = '', me = d.me.id, was = a.me.w, now = d.me.w;
    Object.keys(d.who).forEach(function (id) {
      if (id === me || !P(id) || B().isDeceased(P(id))) return;
      var x = (a.who[id] || [0, 0, 0])[2], y = d.who[id][2];
      if (x > was && y < now && (!up || y > d.who[up][2])) up = id;
      if (was > 0 && x <= was && y > now && (!down || y < d.who[down][2])) down = id;
    });
    if (up) { G.ev = { up: 1, id: up }; if (gotToday() && !G.on) G.due = Date.now() + 4000; } else if (down) G.ev = { up: 0, id: down };
  }
  /** "Do you know?": one card for every feature, so that people find out what RootMap can do (Ansar, Dec 23). Used by the small cards and by the
   *  cards between the posts. [part, picture, question or promise, small line, button, what it opens, shown when]. What this person never opened comes first. */
  function tips() {
    var m = mine(), me = myId(), p = me && P(me), lk = window.RMSpin && window.RMSpin.luck ? window.RMSpin.luck() : null, gift = window.RMSpin && window.RMSpin.cardTask && window.RMSpin.cardTask();
    var lives = function (id) { var x = P(id), R = window.RMStory; return x && !B().isPh(x) && !B().isDeceased(x) && (!R || !R.sure || R.sure(id)); }, dad = p && lives(p.father_id), mum = p && !dad && lives(p.mother_id);
    var money = gift ? gift.s === 'start' && lk && lk.card : !me && lk && lk.card, voice = S().data.voiceStories !== false && !!window.RMStory; // ₹ only for someone who can still get it
    var sh = window.RMShop && window.RMShop.homeHtml ? window.RMShop.homeHtml() : '', shops = !!sh && sh.indexOf('data-shop-new') === -1 && sh.length > 60, heard = S().data.famStories;
    var z = prize(), zl = z && !z.win && prizeLeft(z) > 0;
    var l = [
      ['prize', '🎁', zl ? tf('You can win {a}', { a: '₹' + nf(z.a) }) : '', zl ? tr(GOAL[z.g][0]) + ' · ' + tf('{n} days left', { n: Math.max(1, Math.ceil(prizeLeft(z) / 864e5)) }) : '', zl ? GOAL[z.g][2] : '', zl ? (me || z.g === 'add' ? GOAL[z.g][1] : 'data-rk-join') : '', zl],
      ['shops', '🛍️', 'You can order through RootMap', 'Buy from your own relatives. The order goes to them on WhatsApp', 'Order now', 'data-shop-open', shops],
      ['story', '🎙️', dad ? 'What does your father want to tell about his family?' : mum ? 'What does your mother want to tell about her family?' : 'What do your elders want to tell about the family?',
        money ? tf('Let them speak. Get {a} for a genuine story', { a: '₹' + nf(lk.card) }) : 'Let them speak and keep their voice for the family', 'Let them speak', me ? 'data-sc-rec' : go('story'), voice],
      ['play', '▶️', 'You can watch your family tree play', 'See how everyone is connected, one by one', 'Play', go('play'), 1],
      ['chats', '💬', 'You can chat with your whole family here', 'Make a family group and talk together', 'Open chats', go('chats'), 1],
      ['luck', '🍀', 'Every missing member you add gives you a spin', lk && lk.pts ? 'The wheel gives you extra points' : 'Some spins win a surprise cash prize', 'Try your luck', 'data-sp-add', lk && lk.left > 0],
      ['week', '📣', lk && lk.week && lk.week.inf ? 'Join as an influencer' : 'Complete profiles, earn every week', lk && lk.week && lk.week.inf ? 'Bring relatives to RootMap. Payments every Monday' : 'A photo, birth year and place are enough. Payments every Monday', 'How it works', 'data-wk="how"', window.RMWeek && lk && lk.week && window.RMWeek.inf() !== 2], // RM_WEEK
      ['polls', '📊', 'You can ask the whole family a question', 'Make a poll: where to meet, what to cook, which date', 'Family polls', 'data-poll="all"', window.RMPoll],
      ['memories', '📸', 'You can share old family photos', 'Relatives can like them and write what they remember', 'Share a photo', 'data-rk-mem', 1],
      ['recap', '🎬', 'Your 2026 with your family, in a video', 'Made from your family photos, with music', 'Play', 'data-recap-open', window.RMRecap && window.RMRecap.on()], // RM_RECAP
      ['circles', '⭕', 'See your family in stories', 'Tap a circle to see the photos of a relative', 'See the stories', 'data-ms-open', window.RMStories && window.RMStories.ready()], // RM_STORIES
      ['ask', '🤖', 'You can ask anything about the family', 'For example: who is the brother of my grandfather?', 'Ask now', go('ask'), 1],
      ['game', '🎮', 'You can play a quiz about your own family', '7 picture questions. Invite someone to play with you', 'Play', 'data-game-open', window.RMGame],
      ['insta', '📷', 'RootMap is on Instagram', 'See the newest pictures and follow us', 'See the posts', 'data-ig-feed', window.RMInsta && window.RMInsta.feed && !window.RMInsta.followed()], // RM_IGFEED
      ['roots', '🌳', 'You can play your roots', 'You, your parents, grandparents and so on', 'Play my roots', 'data-ig-roots', me && window.RMRootPlay], // RM_FILM
      ['events', '📅', 'You can invite the family to a wedding or a gathering', 'Tell everyone the date and see who is coming', 'Events', 'data-ev-all', 1],
      ['board', '🏆', 'The topper of the week is celebrated here', lk && lk.top ? tf('The topper on Sunday night gets {a}', { a: '₹' + nf(lk.top) }) : 'You get points for visiting, chatting and adding people', 'See the leaderboard', 'data-rk-tab="week"', live()],
      ['sell', '🏪', 'You can show your own business here, free', 'Relatives order from you on WhatsApp', 'Show my business', go('sell'), window.RMShop],
      ['remind', '⏰', 'You can get family news on this phone', 'Birthdays, messages and news, also when RootMap is closed', 'Turn on', 'data-push-open', window.RMPush],
      ['listen', '🎧', 'You can hear the stories of your elders', 'In their own voice', 'Listen', go('listen'), voice && heard && heard.n],
      ['people', '🔍', 'You can find any relative by name', 'See their parents, children and how to reach them', 'Find a relative', go('people'), 1],
      ['live', '🟢', 'You can see who is online now', 'Say hello while they are here', 'See who is here', go('live'), 1],
      ['fill', '👋', 'You can add your details just by chatting', 'Answer one question at a time. You can also speak', 'Start', go('bot'), S().data.helperBot !== false],
      ['stats', '📈', 'How many people are in our family?', 'See the numbers, places and names', 'Show me', go('stats'), 1],
      ['sponsor', '🎁', 'You can sponsor a family activity', 'Your gift helps, entertains and grows the family. Only if you wish.', 'See the activities', 'data-sponsor="open"', window.RMSponsor && window.RMSponsor.tipOk()], // RM_SPONSOR_TIP: once in 14 days at most
      ['invite', '📲', 'More relatives, more stories', 'Send RootMap to a relative on WhatsApp', 'Invite', go('invite'), 1],
      ['big', '🔎', 'You can make the letters bigger', 'Easier to read for everyone', 'Bigger text', go('big'), !document.documentElement.classList.contains('big-text')],
      ['lang', '🌐', 'You can read RootMap in your own language', 'English · മലയാളം · हिन्दी · ಕನ್ನಡ', 'Choose', go('lang'), 1]
    ].filter(function (x) { return x[6]; });
    var got = m && m.tried || [], open = function (x) { return got.indexOf(x[0]) !== -1; };
    return l.filter(function (x) { return !open(x); }).concat(l.filter(open)).map(function (x) {
      return { k: 'tip-' + x[0], part: x[0], ic: x[1], q: tr(x[2]), s: tr(x[3]), btn: tr(x[4]), a: x[5], pts: m && !open(x) && !/^(luck|memories|story)$/.test(x[0]) /* these buttons go further than the part itself */ && PARTS.some(function (y) { return y[0] === x[0]; }) && ST.d.pts['try'] || 0 };
    });
  }
  /** Everything worth doing now, best first. What was not offered yet today comes first; what is done is not offered. */
  function guideList(m) {
    if (!m) return visitorList();
    var out = [], pt = ST.d.pts, day = dayNo(), ic = function (x) { return '<span class="rk-ic">' + x + '</span>'; };
    var add = function (k, pic, title, line, btn, a) { out.push({ k: k, pic: pic, title: esc(title), line: line, btn: btn, a: a }); };
    var plusPts = function (n) { return !n ? '' : tf('Earn {n} points', { n: n }); };
    if (G.ev && P(G.ev.id)) {
      var en = first(G.ev.id);
      if (G.ev.up) add('up' + G.ev.id + m.w, av(G.ev.id), '🎉 ' + tf('You passed {n}!', { n: en }), m.rw ? tf('You are number {r} this week', { r: m.rw }) : '', tf('Tell {n}', { n: en }), 'data-rk-chat="' + esc(G.ev.id) + '" data-rk-say="passed"');
      else add('dn' + G.ev.id, av(G.ev.id), tf('{n} passed you!', { n: en }), above(m), tf('Tell {n}', { n: en }), 'data-rk-chat="' + esc(G.ev.id) + '" data-rk-say="back"');
    }
    var lk = window.RMSpin && window.RMSpin.luck ? window.RMSpin.luck() : null, gift = window.RMSpin && window.RMSpin.cardTask && window.RMSpin.cardTask();
    if (gift && /^(ready|scratched)$/.test(gift.s)) add('card', ic('🎁'), gift.t, gift.x, tr('Open'), gift.a);
    if (lk && lk.spins && lk.left > 0) add('spin', ic('🍀'), tr('You unlocked a spin!'), tr('Try your luck'), tr('Spin now'), 'data-spin-open');
    if ($('#plTop') && $('#plTop').children.length) add('poll', ic('📊'), tr('Your family is asking a question'), plusPts(pt.poll || 0), tr('Answer'), 'data-poll="all"');
    var h = helloTo(m.id);
    if (h && !m.td.chat) add('hello', av(h.id), tf(h.bday ? 'Wish {n} a happy birthday' : 'Say hello to {n}', { n: first(h.id) }), plusPts(pt.chat), tr(h.bday ? 'Send wishes' : 'Say hello'), 'data-rk-chat="' + esc(h.id) + '"' + (h.bday ? ' data-rk-say="bday"' : ''));
    var fixed = out.length, w = lk && lk.left > 0 ? lk.recent.filter(function (x) { return x.id !== m.id; }) : [];
    if (w.length) { w = w[day % w.length]; add('won', P(w.id) ? av(w.id) : ic('🍀'), tf('{n} won {a} for adding family members!', { n: w.n, a: '₹' + nf(w.a) }), tr('Want to try your luck?'), tr('Try my luck'), 'data-sp-add'); }
    var g = missingNear(m.id), x = g.length ? g[day % Math.min(g.length, 6)] : null;
    if (x && !m.td.help) add('help', av(x.id), tf(x.t, { n: first(x.id) }), plusPts(x.p), tr('Add now'), 'data-rk-help="' + esc(x.id) + '"');
    var nw = window.RMHome && window.RMHome.fresh ? window.RMHome.fresh() : null;
    if (nw && nw.ppl + nw.mem) add('news', ic('✨'), nw.ppl ? tf('{n} new people in the family', { n: nw.ppl }) : tf('{n} new memories', { n: nw.mem }), tr('Since your last visit'), tr('Show me'), 'data-rk-film');
    var young = new Date().getFullYear() - 13; // children are not invited
    var away = B().connectedOf(m.id).filter(function (y) { var p = P(y.id); return !(parseInt(p.birth_date, 10) > young) && !B().isDeceased(p) && !B().isPh(p) && !B().hasJoined(y.id); });
    if (away.length) { var v = away[day % Math.min(away.length, 8)].id; add('invite', av(v), tf('{n} is not here yet', { n: first(v) }), tr('Invite them. It is more fun together.'), tr('Invite'), go('invite')); }
    var rest = out.splice(fixed), r = rest.length ? day % Math.min(rest.length, 4) : 0; // another order every day, but the winner always comes early
    rest = rest.slice(r).concat(rest.slice(0, r));
    var wi = rest.filter(function (y) { return y.k === 'won'; }); rest = rest.filter(function (y) { return y.k !== 'won'; });
    return weave(out.concat(wi, rest));
  }
  /** One thing to do, one "Do you know?", and so on. */
  function weave(l) {
    var t = tips().map(tipCard), out = [];
    while (l.length || t.length) { if (l.length) out.push(l.shift()); if (t.length) out.push(t.shift()); }
    return out;
  }
  function tipCard(x) { return { k: x.k, h: '💡 ' + tr('Do you know?'), pic: '<span class="rk-ic">' + x.ic + '</span>', title: esc(x.q), line: x.s + (x.pts ? ' · ' + tf('Earn {n} points', { n: x.pts }) : ''), btn: x.btn, a: x.a }; }
  /** Not logged in: real winners and what RootMap can do. */
  function visitorList() {
    var lk = window.RMSpin && window.RMSpin.luck ? window.RMSpin.luck() : null;
    return weave((lk && lk.left > 0 ? lk.recent : []).slice(0, 3).map(function (w, i) {
      return { k: 'won' + i, h: '🍀 ' + tr('Try your luck'), pic: P(w.id) ? av(w.id) : '<span class="rk-ic">🍀</span>', title: esc(tf('{n} won {a} for adding family members!', { n: w.n, a: '₹' + nf(w.a) })), line: tr('Want to try your luck?'), btn: tr('Try my luck'), a: 'data-sp-add' };
    }));
  }
  function guideNext() {
    var cm = window.RMCalm; if (cm && !cm.ok('guide')) { G.due = cm.early() ? Date.now() + 13000 : 0; G.on = false; G.run = 0; G.again = Date.now() + GUIDE_REST; return; } // RM_WED
    var m = mine(); G.due = 0; G.on = false; if ((quiet() && sees()) || (!m && myId() && (sees() || (window.RMWeek && !window.RMWeek.known()))) || !ST.d || !ST.d.max) return; // "most cards a day" = 0 switches the guide off
    var g = gGet(), all = guideList(m), l = all.filter(function (x) { return !g.seen[x.k]; }), c = l[0], up = m && G.t0 ? m.t - G.t0 : 0; G.t0 = 0;
    if (!c && !G.run && all.length) { g.seen = {}; c = all[0]; } // everything was offered already: start again from the best one
    if (G.run >= 6 || !c) {
      if (!c) g.seen = {};
      var some = G.run || up; G.run = 0; G.again = Date.now() + GUIDE_REST; lsSet(K.guide, g);
      if (g.bye || !some || !m) return;
      g.bye = 1; g.at = Date.now(); lsSet(K.guide, g); G.run = 0;
      guideCard({ k: 'bye', h: tr('Well done today!'), pic: '<span class="rk-ic">🏆</span>', title: esc(tf('Come back tomorrow for +{n} points', { n: loginPts({ s: m.s + 1 }) })), line: above(m), btn: '📤 ' + tr('Tell the family'), a: 'data-rk-share="board"', other: '<button type="button" class="btn light" data-streak-open="how">' + esc(tr('All tasks')) + '</button>' });
      return;
    }
    if (cm) cm.take('guide'); g.seen[c.k] = 1; g.n++; g.at = Date.now(); lsSet(K.guide, g); G.run++;
    if (G.ev && /^(up|dn)/.test(c.k)) G.ev = null;
    if (c.k === 'tip-sponsor') window.RMSponsor.asked(); // RM_SPONSOR_ASKED
    c.a += ' data-act'; c.h = c.h || tr('Earn more points'); // RM_GAIN: points earned have their own card, never the head line of another task
    guideCard(c);
  }
  /** They went to do it: the next card comes when that screen is closed again. */
  function guideActed() { var m = mine(); G.act = Date.now(); G.t0 = m ? m.t : 0; G.seenSheet = false; G.on = false; G.due = Date.now() + 1800; }
  function guideBoot() {
    setInterval(function () {
      if (!G.due && !G.on && (myId() ? gotToday() : G.guest)) { // resting
        if (!G.again) G.again = Date.now() + GUIDE_REST; else if (Date.now() > G.again) { G.again = 0; G.due = Date.now(); }
      } else if (G.due) G.again = 0;
      if (!G.due || document.hidden || !B() || !B().ready()) return;
      if (vis('#sheet') || B().playing()) { G.seenSheet = true; G.due = Math.max(G.due, Date.now() + 1500); return; } // still busy with it
      if (Date.now() < G.due || Date.now() < ST.quiet || !calm(true) || (B().popBusy && B().popBusy())) return;
      if (G.act && !G.seenSheet && Date.now() - G.act < 20000) return; // a page without a window (People, Dashboard...): time to look around
      G.act = 0; guideNext();
    }, 500);
    var g = gGet(); if (gotToday() && myId()) G.due = Math.max(Date.now() + 5000, g.at + 60000); // opened again today: go on where they stopped
    if (!myId()) setTimeout(function () { if (!myId() && !G.on) { G.guest = true; G.due = Date.now(); } }, 6000); // visitors: winners and what RootMap can do
  }
  /** Someone to celebrate, picked at random: this week's top 3, last week's winner, longest streak, most members added. */
  function toppers() {
    if (!live()) return [];
    var out = [], d = ST.d, me = myId();
    shown(d.week).slice(0, 3).forEach(function (x, i) { out.push({ id: x[0], h: i ? tf('{m} Number {n} this week', { m: medal(i), n: i + 1 }) : '🏆 ' + tr("This week's topper"), s: pts(x[1]) + (x[2] > 1 ? ' · 🔥 ' + x[2] : '') }); });
    shown(d.last).slice(0, 1).forEach(function (x) { out.push({ id: x[0], h: '👑 ' + tr("Last week's winner"), s: pts(x[1]) }); });
    shown(d.streaks).slice(0, 1).forEach(function (x) { if (x[1] > 2) out.push({ id: x[0], h: '🔥 ' + tr('Longest streak'), s: tf('{n} days in a row', { n: x[1] }) }); });
    shown(d.adders).slice(0, 1).forEach(function (x) { out.push({ id: x[0], h: '🌳 ' + tr('Added the most family'), s: tf('{n} members added', { n: x[1] }) }); });
    var lk = window.RMSpin && window.RMSpin.luck && window.RMSpin.luck();
    ((lk && lk.recent) || []).slice(0, 1).forEach(function (x) { if (P(x.id)) out.push({ id: x.id, h: '🍀 ' + tr('Added family members'), s: tf('Won {a}', { a: '₹' + nf(x.a) }) }); });
    if (!out.length) shown(d.all).slice(0, 3).forEach(function (x) { out.push({ id: x[0], h: '🏆 ' + tr('Family topper'), s: pts(x[1]) }); });
    out.forEach(function (x) { x.me = x.id === me; x.k = x.id + x.h; });
    return out;
  }
  function showTopper() {
    var l = toppers(), r = l.filter(function (x) { return x.k !== ST.lastWho; }); if (r.length) l = r;
    if (!l.length) return false;
    var x = l[Math.floor(Math.random() * l.length)]; ST.lastWho = x.k;
    slide('<button type="button" class="rk-who" data-rk-open="' + esc(x.id) + '">' + av(x.id) + '<span class="rk-g no-tr"><small>' + esc(x.h) + '</small><b>' + esc(x.me ? tr('It is you!') : P(x.id).name) + '</b><small>' + esc(x.s) + '</small></span></button>' +
      (x.me ? '<button type="button" class="btn ok small" data-rk-share="me">📤 <span>' + esc(tr('Share')) + '</span></button>' : myId() ? '<button type="button" class="btn ok small" data-rk-chat="' + esc(x.id) + '" data-rk-say="cheer">👏 <span>' + esc(tr('Cheer')) + '</span></button>'
        : '<button type="button" class="btn ok small" data-streak-open="week">🏆</button>'));
    return true;
  }
  /** A small push that says exactly what to do next. */
  function showNudge() {
    var m = mine(); if (!m) return false;
    var st = steps(m), l = [], nx = ST.d.miles.filter(function (z) { return z[0] > m.s; })[0];
    st.forEach(function (x) { if (!x.ok && x.a) l.push(['<span class="rk-ic">' + x.i + '</span>', x.t, tf('Earn {n} points', { n: x.p }), x.a, tr('Do it')]); });
    if (m.ahead && P(m.ahead[0])) l.push([av(m.ahead[0]), tf('{p} more points to pass {n}', { p: m.ahead[1] - m.w + 1, n: first(m.ahead[0]) }), tr('This week'), 'data-rk-tab="how"', tr('How?')]);
    if (nx && nx[0] - m.s <= 3) l.push(['<span class="rk-ic">🎁</span>', tf('{d} more days to the {n}-day bonus: +{p}', { d: nx[0] - m.s, n: nx[0], p: nx[1] }), tr('Come back tomorrow to keep it going'), 'data-streak-open="me"', tr('See')]);
    var gift = window.RMSpin && window.RMSpin.cardTask && window.RMSpin.cardTask();
    if (gift && gift.s === 'start') l = l.concat([1, 2].map(function () { return ['<span class="rk-ic">🎁</span>', gift.t, gift.x, gift.a, tr('Do it')]; }));
    if (!l.length) return false;
    var x = l[Math.floor(Math.random() * l.length)];
    slide(x[0] + '<div class="rk-g no-tr"><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></div><button type="button" class="btn ok small" ' + x[3] + '>' + esc(x[4]) + '</button>');
    return true;
  }
  /** Called after someone moves around: sometimes shows a card. force = tests. */
  function maybe(force) {
    if (!force && (quiet() || G.due || G.on)) return false; // the guide goes first
    if (!calm()) return false;
    var c = lsGet(K.cards, {}), now = Date.now(); if (c.day !== today()) c = { day: today(), n: 0 };
    if (!force) {
      if (now - T0 < 25000 || c.n >= ST.d.max || now - ST.lastCard < ST.d.gap * 60000 || now < ST.quiet || Math.random() > 0.6) return false;
    }
    var ok = force === 'nudge' || (!force && c.n % 3 === 2) ? showNudge() || showTopper() : showTopper();
    if (ok) { c.n++; lsSet(K.cards, c); }
    return ok;
  }

  /* ------------------------------ admin: Admin › Tools › Streaks and points ------------------------------ */
  function adminTools() {
    css();
    var a = document.getElementById('pwPanel'); if (!a) return;
    var box = document.getElementById('rkAdmin');
    if (!box) { box = document.createElement('div'); box.id = 'rkAdmin'; box.className = 'panel'; a.parentNode.insertBefore(box, a); }
    box.innerHTML = '<h3>🔥 <span>Streaks and points</span></h3><div class="small muted">' + esc(tr('Loading…')) + '</div>';
    B().api('streakAdminGet', {}).then(function (d) { adminPaint(box, d); }).catch(function (e) {
      box.lastChild.textContent = /Unknown action/.test(e.message) ? tr('Streaks need the new Apps Script (Streaks.gs). Ask the admin to update it.') : e.message;
    });
  }
  function adminPaint(box, d) {
    prizeAdmin(d);
    box.innerHTML = '<h3>🔥 <span>Streaks and points</span></h3><p class="muted small">Points are counted again with the new values, also for past days. What you add yourself as admin counts too.</p>' +
      '<form id="rkAdF"><label class="rk-ad"><span>Show streaks and the leaderboard</span><select name="STREAK"><option value="YES">YES</option><option value="NO"' + (d.on ? '' : ' selected') + '>NO</option></select></label>' +
      d.rows.map(function (r) { return '<label class="rk-ad"><span>' + esc(r.label) + '</span><input type="number" inputmode="numeric" name="' + esc(r.key) + '" min="' + r.min + '" max="' + r.max + '" step="1" value="' + r.value + '"></label>'; }).join('') +
      '<div class="error small" id="rkAdE"></div><div class="actions"><button class="btn small ok" type="submit">Save</button></div></form>';
    $('#rkAdF').onsubmit = function (e) {
      e.preventDefault();
      var v = {}; Array.prototype.forEach.call(e.target.elements, function (i) { if (i.name) v[i.name] = i.value.trim() === '' ? 'empty' : i.value; });
      $('#rkAdE').textContent = ''; B().busy(true, tr('Saving…'));
      B().api('streakAdminSave', { values: v }).then(function (n) { adminPaint(box, n); B().toast(tr('Saved ✓')); load(true); }).catch(function (er) { $('#rkAdE').textContent = er.message; }).then(function () { B().busy(false); });
    };
  }

  /* ------------------------------ taps ------------------------------ */
  var SAY = { cheer: 'Congratulations! You are a family topper! 👏🏆', bday: 'Happy birthday! 🎂🎉', passed: 'I just passed you on the RootMap leaderboard! 😄 Can you catch me?', back: 'You passed me on the RootMap leaderboard! 😄 I am coming back!' };
  function chat(id, say) {
    B().openChatWith(id);
    if (say && SAY[say]) setTimeout(function () { var i = $('#chatIn'); if (i && !i.value) { i.value = tr(SAY[say]); i.dispatchEvent(new Event('input', { bubbles: true })); } }, 150); // ready to send, the person decides
  }
  document.addEventListener('click', function (e) {
    if (!B() || !e.target || !e.target.closest) return;
    tried(e.target); if (e.target.closest('.rk-guide [data-act]')) guideActed();
    var t = e.target.closest('[data-streak-open],[data-rk-tab],[data-rk-home],[data-rk-open],[data-rk-chat],[data-rk-hello],[data-rk-help],[data-rk-mem],[data-rk-share],[data-rk-join],[data-rk-go],[data-rk-next],[data-rk-full],[data-rk-film],[data-rk-x]');
    if (!t) { // moving around: maybe a topper card, once the new screen is there
      if (e.target.closest('.rk-guide [data-act]')) { unslide(); return; }
      if (e.target.closest('.rk-pop')) return;
      if (e.target.closest('[data-tab],[data-nav],[data-nav-act],[data-open],[data-close],[data-mt],[data-mem-open]')) setTimeout(maybe, 1200);
      return;
    }
    e.preventDefault(); e.stopPropagation();
    var g = function (k) { return t.getAttribute(k); }, has = function (k) { return t.hasAttribute(k); };
    if (has('data-rk-x') && !e.isTrusted) { // a chat message needs the place (index.html popMark): the card comes back after it
      var wasDay = G.on && G.k === 'day', wasOn = G.on; unslide();
      if (wasDay) { lsSet(K.got, {}); rewardSoon(); } else if (wasOn) G.due = Date.now() + 3000;
      return;
    }
    if (has('data-rk-x')) { ST.quiet = Date.now() + 10 * 60000; G.due = 0; G.again = ST.quiet; unslide(); return; } // closed by hand: leave them alone for 10 minutes
    if (t.closest('.rk-pop')) unslide();
    if (has('data-rk-next')) { guideNext(); return; }
    if (has('data-rk-full')) { var fm = mine(); if (fm) showReward(fm); return; }
    if (has('data-rk-film')) { if (window.RMHome) window.RMHome.play(); return; }
    if (has('data-rk-go')) { goTo(g('data-rk-go')); return; }
    if (has('data-rk-home')) { ST.homeTab = g('data-rk-home'); $('#rkBoard').innerHTML = boardInner(); return; }
    if (has('data-rk-tab')) { ST.tab = g('data-rk-tab'); if ($('#rkSheet')) sheetBody(); else open(ST.tab); return; }
    if (has('data-rk-join')) { if (vis('#rkSheet')) B().closeSheet(); B().ensureMember(function () { load(true); }, 'streak'); return; }
    if (has('data-rk-share')) { B().waShare(shareText(g('data-rk-share'))); return; }
    if (has('data-rk-chat')) { chat(g('data-rk-chat'), g('data-rk-say')); return; }
    if (has('data-rk-hello')) { var h = helloTo(myId()); if (h) chat(h.id, h.bday && 'bday'); return; }
    if (has('data-rk-help')) { B().openMfSheet(g('data-rk-help')); return; }
    if (has('data-rk-mem')) { B().openMemoryForm(); return; }
    if (has('data-rk-open')) { B().openPerson(g('data-rk-open')); return; }
    open(g('data-streak-open') || (mine() ? 'me' : 'week'));
  }, true);
  var scrolled = 0, lastTop = 0; // long scrolling (memories, people) counts as moving around too
  document.addEventListener('scroll', function (e) {
    var el = e.target; if (!el || el.tagName !== 'MAIN') return;
    scrolled += Math.abs(el.scrollTop - lastTop); lastTop = el.scrollTop;
    if (scrolled > 2500) { scrolled = 0; setTimeout(maybe, 700); }
  }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && ST.booted && ST.day && ST.day !== today()) load(); }); // left open overnight: a new day starts

  function fromHash() {
    if (!/^#streak\b/.test(location.hash)) return;
    history.replaceState(null, '', location.pathname + location.search);
    var go = function (n) { if (vis('#sheet') || vis('#loading')) { if (n > 0) setTimeout(function () { go(n - 1); }, 700); return; } if (live()) open('week'); };
    go(60);
  }
  window.addEventListener('hashchange', function () { if (B() && B().ready()) fromHash(); });
  function boot(n) {
    if (!B() || !B().ready()) { if (n < 240) setTimeout(function () { boot(n + 1); }, 250); return; }
    if (ST.booted) return; ST.booted = true;
    B().addWords(WORDS);
    ST.d = lsGet(K.data, null);
    if (ST.d && ST.d.me && ST.d.me.td) ST.prev = { id: ST.d.me.id, day: ST.d.today, v: ST.d.me.td.v };
    if (ST.d) { if (ST.d.today !== today() && ST.d.me) ST.d.me.td = { v: 0, chat: 0, help: 0, min: 0 }; paint(); }
    if (ST.d && ST.d.me && !gotToday()) rewardSoon();
    guideBoot();
    load().then(fromHash);
  }

  /* ------------------------------ styles ------------------------------ */
  function css() {
    if (document.getElementById('rkCss')) return;
    var st = document.createElement('style'); st.id = 'rkCss';
    st.textContent = [
      '.rk-card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:8px 0}.rk-top{background:linear-gradient(135deg,#fff4e6,#fff 65%);border-color:#ffd8a8}',
      '.rk-row{display:flex;align-items:center;gap:10px;width:100%}.rk-tap{border:0;background:none;font:inherit;color:inherit;text-align:left;padding:0;cursor:pointer}',
      '.rk-g{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rk-g>b{overflow-wrap:anywhere}.rk-g small{color:var(--muted);font-size:12.5px}',
      '.rk-fire{position:relative;flex:none;font-size:38px;line-height:1;width:44px;text-align:center}.rk-fire b{position:absolute;left:50%;top:58%;transform:translate(-50%,-50%);font-size:15px;color:#fff;text-shadow:0 0 3px #a33,0 1px 3px #a33,0 0 5px #a33}.rk-fire.off{filter:grayscale(1);opacity:.6}.rk-fire.big{font-size:52px;width:60px}.rk-fire.big b{font-size:19px}',
      '.rk-r{flex:none;text-align:right;display:flex;flex-direction:column}.rk-r b{font-size:20px;line-height:1.1}.rk-r small{color:var(--muted);font-size:12px}',
      '.rk-week{display:flex;gap:3px}.rk-week i{font-style:normal;font-size:12.5px;min-width:19px;height:19px;padding:0 2px;border-radius:10px;background:#eceff3;color:#5b6472;display:flex;align-items:center;justify-content:center}.rk-week i.on{background:#e8590c;color:#fff;font-weight:700}.rk-week i.now{box-shadow:0 0 0 1.5px #e8590c inset}',
      '.rk-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}.rk-step{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;border:1px solid #ffc078;background:#fff;border-radius:10px;padding:7px 4px;font:inherit;font-size:12.5px;line-height:1.2;color:var(--text);text-align:center;min-height:64px;cursor:pointer}',
      '.rk-step i{font-style:normal;font-size:19px}.rk-step span{overflow-wrap:anywhere}.rk-step em{position:absolute;top:4px;right:5px;font-style:normal;font-weight:700;font-size:12.5px;color:#b84300}.rk-step.ok{background:#ebfbee;border-color:#b2f2bb;color:#2b6a3a;cursor:default}.rk-step.ok i{color:#2b8a3e;font-weight:800}',
      '.rk-go{display:flex;align-items:center;gap:10px;width:100%;margin-top:8px;border:0;border-radius:12px;background:#d9480f;color:#fff;font:inherit;text-align:left;padding:9px 12px;min-height:50px;cursor:pointer}.rk-go small{color:#fff}.rk-go i{font-style:normal;font-size:24px;line-height:1}.rk-kit{flex:none;font-size:19px;font-weight:800;white-space:nowrap}',
      '.rk-kitline{display:flex;align-items:center;gap:12px;background:#fff4e6;border-radius:12px;padding:10px 12px}.rk-hd{display:flex;align-items:center;gap:6px;margin:16px 0 4px;font-size:16.5px}.rk-hd span{flex:1}.rk-hd b{color:#b84300}.rk-how .ok i{color:#2b8a3e;font-weight:800}.rk-how .ok .rk-g b{color:#2b6a3a}.rk-how em small{display:block;font-weight:400;font-size:12px;color:var(--muted);text-align:right}',
      '.rk-parts .rk-step{min-height:74px;font-size:13px;padding:10px 4px 7px}.rk-parts .rk-step.ok{cursor:pointer}.rk-parts .rk-step.ok i{color:inherit}',
      '#rkGot{text-align:center}#rkGot h2{margin:12px 6px 0;font-size:21px;line-height:1.35}.rk-gday{font-weight:700;color:#b84300;margin:4px 40px 8px;overflow-wrap:anywhere}#rkGot .rk-week{justify-content:center}.rk-gn{display:inline-block;font-size:34px;font-weight:800;color:#d9480f;line-height:1.1;margin:0 3px}',
      '.rk-pot{position:relative;display:inline-block;width:120px;height:100px;margin-top:26px}.rk-pot svg{width:100%;height:100%;display:block}.rk-pot.go svg{animation:rkWob .5s 1.1s 3}.rk-pot i{position:absolute;left:50%;top:14px;width:20px;height:20px;margin-left:-10px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3bf,#ffd43b 45%,#e0a100);box-shadow:0 0 0 1.5px #c98a00 inset;opacity:0;animation:rkCoin .75s ease-in calc(.35s + var(--i)*.17s) both}',
      '@keyframes rkCoin{0%{transform:translate(var(--x),-96px) scale(.6);opacity:0}25%{opacity:1}88%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(0,14px) scale(.7);opacity:0}}@keyframes rkWob{0%,100%{transform:rotate(0)}30%{transform:rotate(-4deg)}70%{transform:rotate(4deg)}}',
      '.rk-gtot b{font-size:30px;line-height:1.1;margin-right:6px}.rk-gtot small{font-size:15px;color:var(--muted)}.rk-race{background:#fff9db;border-radius:14px;padding:10px 12px;margin:12px 0 0}.rk-race .rk-who{width:100%;background:#fff;border-radius:12px;padding:7px 10px;margin-bottom:6px}.rk-race .rk-who.self{background:#fff4e6;cursor:default}.rk-race p{margin:6px 0 2px;font-weight:700;font-size:16px}.rk-start{min-height:54px;font-size:18px}.rk-tom{margin-top:8px}',
      '.rk-foot{text-align:center;color:#8a4b12;margin-top:6px}',
      '.rk-h{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.rk-seg{display:flex;background:#eef2f7;border-radius:999px;padding:2px}.rk-seg button{border:0;background:none;font:inherit;font-size:13px;color:var(--muted);border-radius:999px;padding:6px 11px;min-height:34px;cursor:pointer}.rk-seg button.on{background:#fff;color:var(--brand);font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.15)}.rk-seg.big{margin-bottom:10px}.rk-seg.big button{flex:1;padding:8px 4px;min-height:40px}',
      '.rk-av{flex:none;width:44px;height:44px;border-radius:50%;background:#dbe4ee;color:var(--brand);font-weight:700;font-size:18px;display:flex;align-items:center;justify-content:center;overflow:hidden}.rk-av img{width:100%;height:100%;object-fit:cover}',
      '.rk-pod{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}.rk-p{position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;border:0;border-radius:12px;background:#f6f8fa;padding:10px 4px 8px;font:inherit;color:var(--text);cursor:pointer;min-width:0}.rk-p.p1{background:#fff3bf}.rk-p b{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}.rk-p small{font-size:12px;color:#555;text-align:center}.rk-p .rk-av{width:54px;height:54px}.rk-m{position:absolute;top:4px;left:6px;font-size:20px;z-index:1}',
      '.rk-line{background:#fff9db;border-radius:10px;padding:8px 10px;margin:8px 0;font-size:14px;text-align:center}.rk-acts{display:flex;gap:8px;margin-top:8px}.rk-acts .btn{flex:1}.rk-wide{width:100%;margin-top:10px}',
      '.rk-list,.rk-cat,.rk-how{list-style:none;margin:0;padding:0}.rk-list button,.rk-how button,.rk-how div,.rk-cat li{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;font:inherit;color:var(--text);text-align:left;padding:7px 6px;border-bottom:1px solid var(--line)}.rk-list button,.rk-how button{cursor:pointer}.rk-list .self{background:#fff4e6;border-radius:10px}.rk-no{flex:none;width:28px;text-align:center;font-weight:700}',
      '.rk-how i,.rk-cat i{font-style:normal;font-size:20px;width:28px;text-align:center;flex:none}.rk-how em{font-style:normal;font-weight:800;color:#b84300;flex:none}.rk-how button:after{content:"›";color:#b84300;font-weight:800;margin-left:-4px}.rk-gift{background:#fff9db;border-radius:12px}.rk-gift button,.rk-gift div{border-bottom:0}.rk-cat span{flex:1}',
      '.rk-me{display:flex;align-items:center;gap:12px}.rk-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:6px 0;width:100%}.rk-nums>span{background:#f6f8fa;border-radius:10px;padding:7px 4px;text-align:center;display:flex;flex-direction:column}.rk-nums b{font-size:17px}.rk-nums small{color:var(--muted);font-size:12px}',
      '.rk-prof{display:block;width:100%;border:1px solid #ffd8a8;background:#fffaf3;border-radius:12px;padding:4px 8px;margin:8px 0;font:inherit;color:var(--text);cursor:pointer}.rk-prof .rk-nums>span{background:none}.rk-tags{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin:4px 0}.rk-tag{background:#fff3bf;color:#6b4e00;border-radius:999px;padding:3px 9px;font-size:12.5px}',
      '.rk-chip{flex:none;font-size:12.5px;font-weight:700;margin-left:3px}',
      '@media (max-width:760px){.mechip:not(.anon){position:relative;overflow:visible}.rk-chip{position:absolute;right:-3px;bottom:-5px;margin:0;background:#e8590c;color:#fff;border-radius:999px;padding:0 4px;font-size:12.5px;line-height:15px;white-space:nowrap}}',
      '.rk-pop{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--nav-h) + env(safe-area-inset-bottom) + 10px);z-index:44;width:min(440px,calc(100vw - 16px));display:flex;align-items:center;gap:10px;background:#fff;border:2px solid #ffc078;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:10px 38px 10px 10px;animation:rkUp .35s ease-out}.rk-pop.out{opacity:0;transition:opacity .25s}.rk-pop.day{border-color:#e8590c}',
      '.rk-who{flex:1;min-width:0;display:flex;align-items:center;gap:10px;border:0;background:none;font:inherit;color:inherit;text-align:left;padding:0;cursor:pointer}.rk-pop .rk-av{width:50px;height:50px;box-shadow:0 0 0 3px #ffd43b}.rk-pop .btn{flex:none}.rk-ic{font-size:32px;flex:none}.rk-x{position:absolute;top:0;right:0;width:36px;height:36px;border:0;background:none;color:var(--muted);font-size:16px;cursor:pointer}',
      '.rk-pop.rk-guide{flex-direction:column;align-items:stretch;gap:8px;padding:10px 12px 12px;border-color:#e8590c}.rk-gh{display:flex;align-items:center;gap:8px;padding-right:32px;font-weight:700;font-size:14px;color:#b84300}.rk-gh>span{flex:1;min-width:0}.rk-gh .rk-kit{font-size:16px}.rk-gb{display:flex;align-items:center;gap:12px;border:0;background:none;font:inherit;color:inherit;text-align:left;padding:0;width:100%}button.rk-gb{cursor:pointer}.rk-gb b{font-size:17px;line-height:1.3}.rk-gb small{font-size:14px;color:#4b5563}.rk-gb .rk-ic{font-size:40px;min-width:50px;text-align:center}.rk-gb .rk-gn{font-size:24px;margin:0 2px}.rk-gb .rk-pot{flex:none;width:62px;height:52px;margin:0}.rk-gb .rk-pot i{width:13px;height:13px;margin-left:-6px;top:5px}.rk-gf{display:flex;gap:8px}.rk-gf .btn{min-height:46px;font-size:16px;flex:1 1 0}.rk-gf .btn.ok{flex:1.7 1 0}',
      '@keyframes rkUp{from{transform:translate(-50%,40px);opacity:0}to{transform:translate(-50%,0);opacity:1}}',
      '.rk-plus{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--nav-h) + 96px);z-index:60;box-sizing:border-box;width:min(340px,calc(100vw - 24px));display:flex;flex-direction:column;gap:6px;background:#fff;color:#1f2937;border:2px solid #2b8a3e;box-shadow:0 8px 24px rgba(0,0,0,.3);font-size:15.5px;border-radius:16px;padding:11px 14px;cursor:pointer;animation:rkPlus 7s ease-out forwards}.rk-ph{font-size:18px;color:#1b6e33;padding-right:34px;line-height:1.25}.rk-pl{display:flex;align-items:center;gap:9px;line-height:1.3}.rk-pl i{font-style:normal;width:22px;text-align:center}.rk-pl span{flex:1;min-width:0}.rk-pl b{color:#b84300}.rk-pt{border-top:1px solid #e5e7eb;padding-top:7px;font-size:14px;color:#4b5563}.rk-px{position:absolute;right:2px;top:2px;width:44px;height:44px;border:0;background:none;font-size:16px;color:#4b5563;cursor:pointer}.sheet:not(.hidden)~.rk-guide{display:none}.rk-go .rk-g small{display:block;font-size:13px;opacity:.95}.rk-two{line-height:1.6}.rk-top .rk-r small{display:block;white-space:normal;max-width:84px;margin-left:auto}@keyframes rkPlus{0%{transform:translate(-50%,20px);opacity:0}4%{transform:translate(-50%,0);opacity:1}95%{transform:translate(-50%,0);opacity:1}100%{transform:translate(-50%,-14px);opacity:0}}',
      '.rk-ad{display:flex;align-items:center;gap:10px;margin:6px 0;color:var(--text)}.rk-ad span{flex:1}.rk-ad input,.rk-ad select{width:84px;flex:none}',
      '@media (max-width:340px){.rk-week i{min-width:16px;height:17px;font-size:12.5px}.rk-r b{font-size:17px}}@media (max-width:320px){.rk-week{gap:1px}.rk-week i{min-width:15px;height:18px;font-size:12.5px;padding:0}.rk-r small{font-size:12.5px}}',
      '.rk-one{border-color:#ffd8a8;background:linear-gradient(180deg,#fff7ec,#fff 40%)}.rk-one .rk-h{margin-top:6px;padding-top:5px;border-top:1px solid #f3e3cf;flex-wrap:nowrap}',
      '.rk-ten{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px 2px;margin-top:6px}.rk-c{display:flex;flex-direction:column;align-items:center;min-width:0;border:0;border-radius:12px;background:none;padding:4px 1px 3px;font:inherit;line-height:1.2;color:var(--text);cursor:pointer}.rk-c b{max-width:100%;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rk-c small{font-size:12.5px;color:#555}.rk-cv{position:relative;display:block;margin-bottom:4px}.rk-cv .rk-av{width:40px;height:40px;font-size:16px}.rk-cv i{position:absolute;left:-7px;top:-3px;min-width:18px;height:18px;padding:0 3px;box-sizing:border-box;border-radius:9px;background:#5b6472;color:#fff;font:700 12px/18px inherit;font-style:normal;font-size:12px;line-height:18px;text-align:center}',
      '.rk-c.p1 .rk-av{box-shadow:0 0 0 3px #f2b705}.rk-c.p2 .rk-av{box-shadow:0 0 0 3px #a9b4c0}.rk-c.p3 .rk-av{box-shadow:0 0 0 3px #cd8a52}.rk-c.p1 .rk-cv i{background:#f2b705;color:#3b2a00}.rk-c.p2 .rk-cv i{background:#a9b4c0;color:#1f2937}.rk-c.p3 .rk-cv i{background:#a8622a}.rk-c.self{background:#c2410c;color:#fff}.rk-c.self small{color:#fff}',
      '.rk-l1{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:0 8px}.rk-one .rk-l1 b{font-size:17px}.rk-one .rk-l1 .rk-sd{color:#8a4b12;font-weight:600}.rk-one .rk-row .rk-g small{font-size:13.5px}.rk-one .rk-lb{display:block;margin:3px 0 0;height:5px}',
      '.rk-nx{display:flex;align-items:center;gap:10px;box-sizing:border-box;width:100%;min-height:50px;margin-top:8px;padding:6px 12px;border:0;border-radius:12px;background:#c2410c;color:#fff;font:inherit;text-align:left;cursor:pointer}.rk-nx b{font-size:15.5px;line-height:1.25}.rk-nx small{color:#fff;font-size:13px}.rk-nx em{font-style:normal;font-weight:800;font-size:18px}.rk-ni{flex:none;font-size:22px}.rk-nx.done{background:#ebfbee;color:#2b6a3a;cursor:default}.rk-3{display:inline-flex;gap:3px;margin-right:6px}.rk-3 i{width:8px;height:8px;border-radius:50%;border:1.5px solid #fff;box-sizing:border-box}.rk-3 i.on{background:#fff}',
      '.rk-one .rk-line{margin:6px 0 0;padding:4px 8px;font-size:13.5px}.rk-ft{display:flex;flex-wrap:wrap;justify-content:space-between;margin:2px -6px -8px}.rk-ft button{border:0;background:none;color:var(--brand);font:inherit;font-size:14.5px;font-weight:600;min-height:44px;padding:0 8px;cursor:pointer}.rk-ft .q{color:#5b6472;font-weight:500}',
      '.rk-pzb{display:flex;flex-wrap:wrap;align-items:stretch;gap:8px}.rk-pzb .rk-cd{flex:1 1 170px;margin:0;gap:4px}.rk-pzb .rk-pb{flex:1 1 120px;width:auto;min-height:46px;font-size:15.5px;padding:4px 10px}.rk-pzb .rk-cd b{font-size:18px}.rk-pzb .rk-cd span{padding:4px 1px}.rk-prize:not(.done) .rk-pa{font-size:24px;padding:9px 10px}.rk-prize p{margin:6px 0 8px}',
      '.rk-lb{height:7px;border-radius:4px;background:#fbe3d6;margin:6px 4px 0;overflow:hidden}.rk-lb i{display:block;height:100%;border-radius:4px;background:#d9480f}.rk-board .rk-acts .btn{margin:0;min-height:44px;flex:0 1 auto}.rk-board .rk-acts .rk-beat,.rk-board .rk-acts .btn:first-child{flex:1 1 auto;font-size:15.5px}',
      '.rk-prize{position:relative;overflow:hidden;border:0;color:#fff;background:linear-gradient(135deg,#0f4c3a,#137a56)}.rk-prize:before{content:"";position:absolute;right:-40px;top:-50px;width:150px;height:150px;border-radius:50%;background:rgba(255,212,59,.18)}.rk-prize small{color:#e6f5ee;font-size:14px}.rk-pz{position:relative;display:flex;align-items:center;gap:12px}.rk-pa{flex:none;font-size:32px;font-weight:800;line-height:1;color:#3b2a00;background:#ffd43b;border-radius:14px;padding:12px 12px}.rk-pz b{font-size:18px;line-height:1.25}.rk-prize p{margin:8px 0;font-size:15px;line-height:1.4}.rk-pb{width:100%;min-height:48px;background:#ffd43b;color:#3b2a00;font-size:17px;font-weight:700;border:0;margin:0}.rk-prize.done .rk-g b{font-size:17px}',
      '.rk-cd{position:relative;display:flex;gap:6px;margin-top:10px}.rk-cd span{flex:1;background:rgba(0,0,0,.25);border-radius:10px;padding:6px 2px;text-align:center}.rk-cd b{display:block;font-size:23px;line-height:1.1;font-variant-numeric:tabular-nums}.rk-cd small{font-size:12.5px}',
      '@media (prefers-reduced-motion:reduce){.rk-pop,.rk-plus{animation:none}.rk-pot svg{animation:none!important}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  window.RMStreak = { data: function () { return ST.d; }, cat: CAT, soon: soon, dayDone: function () { return gotToday() && !(G.on && G.k === 'day'); } /* RM_FLY */, quiet: quiet, sign: sign, onApi: onApi, homeTop: homeTop, homeBoard: homeBoard, homePrize: homePrize, profile: profile, chip: chip, live: live, guides: function () { return !ST.old && !(ST.d && !ST.d.on); }, adminTools: adminTools, open: open, refresh: function () { return load(true); }, _card: maybe, _guide: guideNext, _reward: function () { var m = mine(); if (m) showReward(m); }, _calm: calm, _hide: unslide, tips: tips, _words: function () { return WORDS; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(0); }); else setTimeout(function () { boot(0); }, 0);

  /* ------------------------------ words in Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) ------------------------------ */
  var WORDS = {
    'Top 10': ['ആദ്യ 10 പേർ', 'टॉप 10', 'ಟಾಪ್ 10'],
    'Hide points': ['പോയിന്റ് മറയ്ക്കൂ', 'अंक छिपाएँ', 'ಅಂಕ ಮರೆಮಾಡಿ'],
    '{n} of 3 done today': ['ഇന്ന് 3-ൽ {n} കഴിഞ്ഞു', 'आज 3 में से {n} पूरे', 'ಇಂದು 3ರಲ್ಲಿ {n} ಮುಗಿದಿದೆ'],
    'Next to beat': ['അടുത്തതായി മറികടക്കേണ്ടത്', 'अब इन्हें पीछे छोड़ें', 'ಮುಂದೆ ಇವರನ್ನು ಹಿಂದಿಕ್ಕಿ'],
    'You': ['നിങ്ങൾ', 'आप', 'ನೀವು'],
    'Just behind you': ['തൊട്ടു പിന്നിൽ', 'ठीक आपके पीछे', 'ನಿಮ್ಮ ಹಿಂದೆಯೇ'],
    '{p} more points to beat {n}': ['{n}-നെ മറികടക്കാൻ {p} പോയിന്റ് കൂടി', '{n} से आगे निकलने के लिए {p} अंक और', '{n} ಅವರನ್ನು ಹಿಂದಿಕ್ಕಲು ಇನ್ನೂ {p} ಅಂಕ'],
    'Nobody is ahead of you 👑': ['നിങ്ങൾക്ക് മുന്നിൽ ആരുമില്ല 👑', 'आपसे आगे कोई नहीं 👑', 'ನಿಮಗಿಂತ ಮುಂದೆ ಯಾರೂ ಇಲ್ಲ 👑'],
    'Beat {n}': ['{n}-നെ മറികടക്കൂ', '{n} से आगे निकलें', '{n} ಅವರನ್ನು ಹಿಂದಿಕ್ಕಿ'],
    'You have passed 1 relative so far 👏': ['ഇതുവരെ 1 ബന്ധുവിനെ നിങ്ങൾ മറികടന്നു 👏', 'अब तक आप 1 रिश्तेदार से आगे निकले 👏', 'ಇದುವರೆಗೆ 1 ಸಂಬಂಧಿಯನ್ನು ಹಿಂದಿಕ್ಕಿದ್ದೀರಿ 👏'],
    'You have passed {n} relatives so far 👏': ['ഇതുവരെ {n} ബന്ധുക്കളെ നിങ്ങൾ മറികടന്നു 👏', 'अब तक आप {n} रिश्तेदारों से आगे निकले 👏', 'ಇದುವರೆಗೆ {n} ಸಂಬಂಧಿಕರನ್ನು ಹಿಂದಿಕ್ಕಿದ್ದೀರಿ 👏'],
    'Open, chat or add a relative to get on the board.': ['പട്ടികയിൽ വരാൻ ചാറ്റ് ചെയ്യൂ, അല്ലെങ്കിൽ ഒരു ബന്ധുവിനെ ചേർക്കൂ.', 'सूची में आने के लिए चैट करें या किसी रिश्तेदार को जोड़ें।', 'ಪಟ್ಟಿಗೆ ಬರಲು ಚಾಟ್ ಮಾಡಿ ಅಥವಾ ಸಂಬಂಧಿಯನ್ನು ಸೇರಿಸಿ.'],
    'Collect the most points': ['ഏറ്റവും കൂടുതൽ പോയിന്റ് നേടൂ', 'सबसे ज़्यादा अंक जुटाएँ', 'ಅತಿ ಹೆಚ್ಚು ಅಂಕ ಗಳಿಸಿ'],
    'Add the most missing family members': ['വിട്ടുപോയ ബന്ധുക്കളെ ഏറ്റവും കൂടുതൽ ചേർക്കൂ', 'सबसे ज़्यादा छूटे हुए रिश्तेदार जोड़ें', 'ಬಿಟ್ಟುಹೋದ ಸಂಬಂಧಿಕರನ್ನು ಅತಿ ಹೆಚ್ಚು ಸೇರಿಸಿ'],
    'Record the best family story': ['ഏറ്റവും നല്ല കുടുംബ കഥ റെക്കോർഡ് ചെയ്യൂ', 'सबसे अच्छी पारिवारिक कहानी रिकॉर्ड करें', 'ಅತ್ಯುತ್ತಮ ಕುಟುಂಬದ ಕಥೆ ರೆಕಾರ್ಡ್ ಮಾಡಿ'],
    'Get points now': ['ഇപ്പോൾ പോയിന്റ് നേടൂ', 'अभी अंक पाएँ', 'ಈಗ ಅಂಕ ಗಳಿಸಿ'],
    'Add a member': ['ഒരാളെ ചേർക്കൂ', 'सदस्य जोड़ें', 'ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ'],
    'Log in and take part': ['ലോഗിൻ ചെയ്ത് പങ്കെടുക്കൂ', 'लॉग इन करके हिस्सा लें', 'ಲಾಗಿನ್ ಮಾಡಿ ಭಾಗವಹಿಸಿ'],
    'Until {d}, midnight': ['{d} അർദ്ധരാത്രി വരെ', '{d} की आधी रात तक', '{d} ಮಧ್ಯರಾತ್ರಿವರೆಗೆ'],
    'days': ['ദിവസം', 'दिन', 'ದಿನ'], 'hours': ['മണിക്കൂർ', 'घंटे', 'ಗಂಟೆ'], 'min': ['മിനിറ്റ്', 'मिनट', 'ನಿಮಿಷ'], 'sec': ['സെക്കൻഡ്', 'सेकंड', 'ಸೆಕೆಂಡ್'],
    '1 member': ['1 അംഗം', '1 सदस्य', '1 ಸದಸ್ಯ'], '{n} members': ['{n} അംഗങ്ങൾ', '{n} सदस्य', '{n} ಸದಸ್ಯರು'],
    'Nobody has started yet. Be the first!': ['ആരും തുടങ്ങിയിട്ടില്ല. ആദ്യത്തെ ആളാകൂ!', 'अभी किसी ने शुरू नहीं किया। पहले आप बनें!', 'ಇನ್ನೂ ಯಾರೂ ಆರಂಭಿಸಿಲ್ಲ. ಮೊದಲಿಗರಾಗಿ!'],
    'You are leading with {p}. Stay ahead!': ['{p} നേടി നിങ്ങളാണ് മുന്നിൽ. മുന്നിൽ തന്നെ തുടരൂ!', 'आप {p} के साथ सबसे आगे हैं। आगे बने रहें!', '{p} ಗಳಿಸಿ ನೀವು ಮುಂದಿದ್ದೀರಿ. ಮುಂದೆಯೇ ಇರಿ!'],
    '{n} is leading with {p}.': ['{p} നേടി {n} മുന്നിലാണ്.', '{n} {p} के साथ सबसे आगे हैं।', '{p} ಗಳಿಸಿ {n} ಮುಂದಿದ್ದಾರೆ.'],
    'You have {p}.': ['നിങ്ങൾക്ക് {p} ഉണ്ട്.', 'आपके पास {p} हैं।', 'ನಿಮ್ಮ ಬಳಿ {p} ಇದೆ.'],
    'The admin listens to every story and chooses the best one.': ['അഡ്മിൻ എല്ലാ കഥകളും കേട്ട് ഏറ്റവും നല്ലത് തിരഞ്ഞെടുക്കും.', 'एडमिन हर कहानी सुनकर सबसे अच्छी चुनेंगे।', 'ಅಡ್ಮಿನ್ ಎಲ್ಲಾ ಕಥೆಗಳನ್ನು ಕೇಳಿ ಅತ್ಯುತ್ತಮವಾದುದನ್ನು ಆರಿಸುತ್ತಾರೆ.'],
    'The time for the {a} prize is over': ['{a} സമ്മാനത്തിന്റെ സമയം കഴിഞ്ഞു', '{a} के इनाम का समय पूरा हुआ', '{a} ಬಹುಮಾನದ ಸಮಯ ಮುಗಿದಿದೆ'],
    'The admin is checking. The winner is shown here soon.': ['അഡ്മിൻ പരിശോധിക്കുന്നു. വിജയിയെ ഉടൻ ഇവിടെ കാണാം.', 'एडमिन जाँच रहे हैं। विजेता जल्द यहाँ दिखेगा।', 'ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸುತ್ತಿದ್ದಾರೆ. ವಿಜೇತರು ಶೀಘ್ರದಲ್ಲೇ ಇಲ್ಲಿ ಕಾಣುತ್ತಾರೆ.'],
    'You won {a}!': ['നിങ്ങൾക്ക് {a} കിട്ടി!', 'आपने {a} जीते!', 'ನೀವು {a} ಗೆದ್ದಿದ್ದೀರಿ!'],
    '{n} won {a}!': ['{n}-ന് {a} കിട്ടി!', '{n} ने {a} जीते!', '{n} {a} ಗೆದ್ದರು!'],
    'You can win {a}': ['നിങ്ങൾക്ക് {a} നേടാം', 'आप {a} जीत सकते हैं', 'ನೀವು {a} ಗೆಲ್ಲಬಹುದು'],
    '{n} days left': ['{n} ദിവസം ബാക്കി', '{n} दिन बाकी', '{n} ದಿನ ಉಳಿದಿದೆ'],
    "Earn more points": ["കൂടുതൽ പോയിന്റ് നേടൂ", "और अंक कमाएँ", "ಇನ್ನಷ್ಟು ಅಂಕ ಗಳಿಸಿ"],
    "Start earning more points": ["കൂടുതൽ പോയിന്റ് നേടാൻ തുടങ്ങൂ", "और अंक कमाना शुरू करें", "ಇನ್ನಷ್ಟು ಅಂಕ ಗಳಿಸಲು ಆರಂಭಿಸಿ"],
    "You got {n} points for logging in today!": ["ഇന്ന് ലോഗിൻ ചെയ്തതിന് നിങ്ങൾക്ക് {n} പോയിന്റ് കിട്ടി!", "आज लॉग इन करने पर आपको {n} अंक मिले!", "ಇಂದು ಲಾಗಿನ್ ಮಾಡಿದ್ದಕ್ಕೆ ನಿಮಗೆ {n} ಅಂಕ ಸಿಕ್ಕಿದೆ!"],
    "This week: {w} · In all: {t}": ["ഈ ആഴ്ച: {w} · ആകെ: {t}", "इस हफ़्ते: {w} · कुल: {t}", "ಈ ವಾರ: {w} · ಒಟ್ಟು: {t}"],
    "Today's {n} points for logging in are already counted ✓": ["ഇന്ന് ലോഗിൻ ചെയ്തതിന്റെ {n} പോയിന്റ് നേരത്തേ ചേർത്തിട്ടുണ്ട് ✓", "आज लॉग इन करने के {n} अंक पहले ही जुड़ चुके हैं ✓", "ಇಂದು ಲಾಗಿನ್ ಆಗಿದ್ದಕ್ಕೆ {n} ಅಂಕಗಳು ಈಗಾಗಲೇ ಸೇರಿವೆ ✓"],
    "You earned {n} points": ["നിങ്ങൾക്ക് {n} പോയിന്റ് കിട്ടി", "आपको {n} अंक मिले", "ನಿಮಗೆ {n} ಅಂಕಗಳು ಸಿಕ್ಕವು"],
    "Sent to the admin": ["അഡ്മിന് അയച്ചു", "एडमिन को भेजा गया", "ಅಡ್ಮಿನ್‌ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ"],
    "You opened something new": ["നിങ്ങൾ പുതിയ ഒന്ന് തുറന്നു", "आपने कुछ नया खोला", "ನೀವು ಹೊಸದೊಂದನ್ನು ತೆರೆದಿರಿ"],
    "{n} points in all": ["ആകെ {n} പോയിന്റ്", "कुल {n} अंक", "ಒಟ್ಟು {n} ಅಂಕಗಳು"],
    "You have {n} points in all": ["നിങ്ങൾക്ക് ആകെ {n} പോയിന്റ് ഉണ്ട്", "आपके कुल {n} अंक हैं", "ನಿಮ್ಮ ಬಳಿ ಒಟ್ಟು {n} ಅಂಕಗಳಿವೆ"],
    "points this week": ["പോയിന്റ് ഈ ആഴ്ച", "अंक इस हफ़्ते", "ಅಂಕಗಳು ಈ ವಾರ"],
    "Streak": ["സ്ട്രീക്ക്", "स्ट्रीक", "ಸ್ಟ್ರೀಕ್"],
    "Points": ["പോയിന്റ്", "अंक", "ಅಂಕಗಳು"],
    "days in a row you open RootMap": ["തുടർച്ചയായി RootMap തുറക്കുന്ന ദിവസങ്ങൾ", "लगातार कितने दिन आप RootMap खोलते हैं", "ಸತತವಾಗಿ ನೀವು RootMap ತೆರೆಯುವ ದಿನಗಳು"],
    "everything you do here": ["ഇവിടെ നിങ്ങൾ ചെയ്യുന്നതെല്ലാം", "यहाँ आप जो कुछ भी करते हैं", "ಇಲ್ಲಿ ನೀವು ಮಾಡುವ ಎಲ್ಲವೂ"],
    "points in your wallet": ["പോയിന്റ് നിങ്ങളുടെ വാലറ്റിൽ", "अंक आपके वॉलेट में", "ಅಂಕಗಳು ನಿಮ್ಮ ವಾಲೆಟ್‌ನಲ್ಲಿ"],
    "Just above you this week": ["ഈ ആഴ്ച നിങ്ങളുടെ തൊട്ടു മുന്നിൽ", "इस हफ़्ते आपसे ठीक आगे", "ಈ ವಾರ ನಿಮಗಿಂತ ಸ್ವಲ್ಪ ಮುಂದೆ"],
    "Only {p} more points to beat {n}. You can do it!": ["{n}-നെ തോൽപ്പിക്കാൻ {p} പോയിന്റ് കൂടി മതി. നിങ്ങൾക്ക് കഴിയും!", "{n} को हराने के लिए बस {p} अंक और। आप कर सकते हैं!", "{n} ಅವರನ್ನು ಸೋಲಿಸಲು ಇನ್ನು {p} ಅಂಕ ಸಾಕು. ನಿಮ್ಮಿಂದ ಸಾಧ್ಯ!"],
    "{n} is just behind you. Stay ahead!": ["{n} തൊട്ടു പിന്നിലുണ്ട്. മുന്നിൽ തന്നെ തുടരൂ!", "{n} ठीक आपके पीछे हैं। आगे बने रहें!", "{n} ನಿಮ್ಮ ಹಿಂದೆಯೇ ಇದ್ದಾರೆ. ಮುಂದೆಯೇ ಇರಿ!"],
    "Do these today": ["ഇന്ന് ഇവ ചെയ്യൂ", "आज ये करें", "ಇಂದು ಇವನ್ನು ಮಾಡಿ"],
    "Grow the family tree": ["കുടുംബവൃക്ഷം വളർത്തൂ", "वंशवृक्ष बढ़ाएँ", "ವಂಶವೃಕ್ಷವನ್ನು ಬೆಳೆಸಿ"],
    "Lucky wheel points": ["ഭാഗ്യചക്രത്തിലെ പോയിന്റ്", "लकी व्हील के अंक", "ಅದೃಷ್ಟ ಚಕ್ರದ ಅಂಕಗಳು"],
    "The wheel gives you extra points": ["ചക്രം നിങ്ങൾക്ക് കൂടുതൽ പോയിന്റ് തരും", "पहिया आपको अतिरिक्त अंक देता है", "ಚಕ್ರ ನಿಮಗೆ ಹೆಚ್ಚುವರಿ ಅಂಕ ನೀಡುತ್ತದೆ"],
    "A photo, birth year and place are enough. Payments every Monday": ["ഒരു ഫോട്ടോ, ജനിച്ച വർഷം, സ്ഥലം മതി. എല്ലാ തിങ്കളാഴ്ചയും പണം", "एक फ़ोटो, जन्म का साल और जगह काफ़ी है। भुगतान हर सोमवार", "ಒಂದು ಫೋಟೋ, ಹುಟ್ಟಿದ ವರ್ಷ, ಸ್ಥಳ ಸಾಕು. ಪ್ರತಿ ಸೋಮವಾರ ಪಾವತಿ"],
    "Bring relatives to RootMap. Payments every Monday": ["ബന്ധുക്കളെ RootMap-ൽ എത്തിക്കൂ. എല്ലാ തിങ്കളാഴ്ചയും പണം", "रिश्तेदारों को RootMap पर लाएँ। भुगतान हर सोमवार", "ಸಂಬಂಧಿಕರನ್ನು RootMap ಗೆ ಕರೆತನ್ನಿ. ಪ್ರತಿ ಸೋಮವಾರ ಪಾವತಿ"],
    "Complete 10 in a day, or reach the weekly levels": ["ഒരു ദിവസം 10 എണ്ണം, അല്ലെങ്കിൽ ആഴ്ചയിലെ നിലകൾ", "एक दिन में 10 पूरी करें, या हफ़्ते के स्तर तक पहुँचें", "ದಿನಕ್ಕೆ 10 ಪೂರ್ಣಗೊಳಿಸಿ, ಅಥವಾ ವಾರದ ಹಂತ ತಲುಪಿ"],
    "Explore everything": ["എല്ലാം പരീക്ഷിച്ചു നോക്കൂ", "सब कुछ आज़माएँ", "ಎಲ್ಲವನ್ನೂ ನೋಡಿ"],
    "+{n} the first time you open each one. Every 5: +{p} bonus.": ["ഓരോന്നും ആദ്യമായി തുറക്കുമ്പോൾ +{n}. ഓരോ 5 എണ്ണത്തിനും +{p} ബോണസ്.", "हर एक को पहली बार खोलने पर +{n}। हर 5 पर +{p} बोनस।", "ಪ್ರತಿಯೊಂದನ್ನು ಮೊದಲ ಬಾರಿ ತೆರೆದಾಗ +{n}. ಪ್ರತಿ 5ಕ್ಕೆ +{p} ಬೋನಸ್."],
    "Answer a family poll": ["ഒരു കുടുംബ പോളിന് ഉത്തരം നൽകൂ", "परिवार के पोल का जवाब दें", "ಕುಟುಂಬದ ಪೋಲ್‌ಗೆ ಉತ್ತರಿಸಿ"],
    "Record a story": ["ഒരു കഥ റെക്കോർഡ് ചെയ്യൂ", "एक कहानी रिकॉर्ड करें", "ಒಂದು ಕಥೆ ರೆಕಾರ್ಡ್ ಮಾಡಿ"],
    "After the admin has listened": ["അഡ്മിൻ കേട്ട ശേഷം", "एडमिन के सुनने के बाद", "ಅಡ್ಮಿನ್ ಕೇಳಿದ ನಂತರ"],
    "Stories recorded": ["റെക്കോർഡ് ചെയ്ത കഥകൾ", "रिकॉर्ड की गई कहानियाँ", "ರೆಕಾರ್ಡ್ ಮಾಡಿದ ಕಥೆಗಳು"],
    "Exploring RootMap": ["RootMap പരീക്ഷിച്ചത്", "RootMap आज़माना", "RootMap ನೋಡಿದ್ದು"],
    "Family polls": ["കുടുംബ പോളുകൾ", "परिवार के पोल", "ಕುಟುಂಬ ಪೋಲ್‌ಗಳು"],
    "Find a relative": ["ഒരു ബന്ധുവിനെ കണ്ടെത്തൂ", "किसी रिश्तेदार को खोजें", "ಸಂಬಂಧಿಕರನ್ನು ಹುಡುಕಿ"],
    "Chats": ["ചാറ്റുകൾ", "चैट", "ಚಾಟ್‌ಗಳು"],
    "Get more points": ["കൂടുതൽ പോയിന്റ് നേടൂ", "और अंक पाएँ", "ಇನ್ನಷ್ಟು ಅಂಕ ಪಡೆಯಿರಿ"],
    "All tasks": ["എല്ലാ ജോലികളും", "सभी काम", "ಎಲ್ಲಾ ಕೆಲಸಗಳು"],
    "Next": ["അടുത്തത്", "अगला", "ಮುಂದೆ"],
    "Later": ["പിന്നീട്", "बाद में", "ನಂತರ"],
    "You passed {n}!": ["നിങ്ങൾ {n}-നെ മറികടന്നു!", "आप {n} से आगे निकल गए!", "ನೀವು {n} ಅವರನ್ನು ದಾಟಿದ್ದೀರಿ!"],
    "{n} passed you!": ["{n} നിങ്ങളെ മറികടന്നു!", "{n} आपसे आगे निकल गए!", "{n} ನಿಮ್ಮನ್ನು ದಾಟಿದ್ದಾರೆ!"],
    "You are number {r} this week": ["ഈ ആഴ്ച നിങ്ങൾ {r}-ാം സ്ഥാനത്ത്", "इस हफ़्ते आप नंबर {r} पर हैं", "ಈ ವಾರ ನೀವು {r}ನೇ ಸ್ಥಾನದಲ್ಲಿದ್ದೀರಿ"],
    "Tell {n}": ["{n}-നോട് പറയൂ", "{n} को बताएँ", "{n} ಅವರಿಗೆ ತಿಳಿಸಿ"],
    "I just passed you on the RootMap leaderboard! 😄 Can you catch me?": ["RootMap ലീഡർബോർഡിൽ ഞാൻ നിങ്ങളെ മറികടന്നു! 😄 എന്നെ പിടിക്കാമോ?", "RootMap लीडरबोर्ड पर मैं आपसे आगे निकल गया! 😄 क्या आप मुझे पकड़ सकते हैं?", "RootMap ಲೀಡರ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ನಾನು ನಿಮ್ಮನ್ನು ದಾಟಿದೆ! 😄 ನನ್ನನ್ನು ಹಿಡಿಯಬಲ್ಲಿರಾ?"],
    "You passed me on the RootMap leaderboard! 😄 I am coming back!": ["RootMap ലീഡർബോർഡിൽ നിങ്ങൾ എന്നെ മറികടന്നു! 😄 ഞാൻ തിരിച്ചുവരും!", "RootMap लीडरबोर्ड पर आप मुझसे आगे निकल गए! 😄 मैं वापस आ रहा हूँ!", "RootMap ಲೀಡರ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ ನೀವು ನನ್ನನ್ನು ದಾಟಿದ್ದೀರಿ! 😄 ನಾನು ಮತ್ತೆ ಬರುತ್ತೇನೆ!"],
    "Your family is asking a question": ["കുടുംബം ഒരു ചോദ്യം ചോദിക്കുന്നു", "परिवार एक सवाल पूछ रहा है", "ಕುಟುಂಬ ಒಂದು ಪ್ರಶ್ನೆ ಕೇಳುತ್ತಿದೆ"],
    "Answer": ["ഉത്തരം നൽകൂ", "जवाब दें", "ಉತ್ತರಿಸಿ"],
    "Send wishes": ["ആശംസ അയക്കൂ", "बधाई भेजें", "ಶುಭಾಶಯ ಕಳುಹಿಸಿ"],
    "Say hello": ["ഹലോ പറയൂ", "नमस्ते कहें", "ನಮಸ್ಕಾರ ಹೇಳಿ"],
    "{n} won {a} for adding family members!": ["കുടുംബാംഗങ്ങളെ ചേർത്തതിന് {n}-ന് {a} കിട്ടി!", "परिवार के सदस्य जोड़ने पर {n} ने {a} जीते!", "ಕುಟುಂಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿದ್ದಕ್ಕೆ {n} ಅವರಿಗೆ {a} ಸಿಕ್ಕಿದೆ!"],
    "Won {a}": ["{a} നേടി", "{a} जीते", "{a} ಗೆದ್ದಿದ್ದಾರೆ"],
    "Added family members": ["കുടുംബാംഗങ്ങളെ ചേർത്തു", "परिवार के सदस्य जोड़े", "ಕುಟುಂಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿದ್ದಾರೆ"],
    "Want to try your luck?": ["നിങ്ങളും ഭാഗ്യം പരീക്ഷിക്കുന്നോ?", "आप भी किस्मत आज़माएँगे?", "ನೀವೂ ಅದೃಷ್ಟ ಪರೀಕ್ಷಿಸುತ್ತೀರಾ?"],
    "Try my luck": ["ഭാഗ്യം പരീക്ഷിക്കാം", "किस्मत आज़माऊँ", "ಅದೃಷ್ಟ ಪರೀಕ್ಷಿಸುವೆ"],
    "Add now": ["ഇപ്പോൾ ചേർക്കൂ", "अभी जोड़ें", "ಈಗ ಸೇರಿಸಿ"],
    "Record": ["റെക്കോർഡ് ചെയ്യൂ", "रिकॉर्ड करें", "ರೆಕಾರ್ಡ್ ಮಾಡಿ"],
    "Open": ["തുറക്കൂ", "खोलें", "ತೆರೆಯಿರಿ"],
    "Play": ["കളിക്കൂ", "खेलें", "ಆಡಿ"],
    "Invite": ["ക്ഷണിക്കൂ", "बुलाएँ", "ಆಹ್ವಾನಿಸಿ"],
    "Show me": ["കാണിക്കൂ", "दिखाएँ", "ತೋರಿಸಿ"],
    "Since your last visit": ["നിങ്ങൾ കഴിഞ്ഞ തവണ വന്ന ശേഷം", "आपकी पिछली बार के बाद", "ನಿಮ್ಮ ಕಳೆದ ಭೇಟಿಯ ನಂತರ"],
    "{n} new people in the family": ["കുടുംബത്തിൽ {n} പുതിയ ആളുകൾ", "परिवार में {n} नए लोग", "ಕುಟುಂಬದಲ್ಲಿ {n} ಹೊಸ ಜನರು"],
    "{n} new memories": ["{n} പുതിയ ഓർമ്മകൾ", "{n} नई यादें", "{n} ಹೊಸ ನೆನಪುಗಳು"],
    "Who knows the family best?": ["കുടുംബത്തെ ഏറ്റവും നന്നായി അറിയുന്നത് ആര്?", "परिवार को सबसे अच्छा कौन जानता है?", "ಕುಟುಂಬವನ್ನು ಚೆನ್ನಾಗಿ ತಿಳಿದವರು ಯಾರು?"],
    "Play 7 picture questions and challenge a relative": ["7 ചിത്ര ചോദ്യങ്ങൾ കളിച്ച് ഒരു ബന്ധുവിനെ വെല്ലുവിളിക്കൂ", "7 तस्वीर वाले सवाल खेलें और किसी रिश्तेदार को चुनौती दें", "7 ಚಿತ್ರ ಪ್ರಶ್ನೆ ಆಡಿ, ಸಂಬಂಧಿಕರಿಗೆ ಸವಾಲು ಹಾಕಿ"],
    "{n} is not here yet": ["{n} ഇതുവരെ വന്നിട്ടില്ല", "{n} अभी यहाँ नहीं हैं", "{n} ಇನ್ನೂ ಇಲ್ಲಿಗೆ ಬಂದಿಲ್ಲ"],
    "Invite them. It is more fun together.": ["ക്ഷണിക്കൂ. ഒരുമിച്ചാണ് കൂടുതൽ രസം.", "उन्हें बुलाएँ। साथ में ज़्यादा मज़ा है।", "ಆಹ್ವಾನಿಸಿ. ಒಟ್ಟಿಗೆ ಇದ್ದರೆ ಹೆಚ್ಚು ಮಜಾ."],
    "Have you seen this? {n}": ["ഇത് കണ്ടോ? {n}", "क्या आपने यह देखा? {n}", "ಇದನ್ನು ನೋಡಿದ್ದೀರಾ? {n}"],
    "Well done! +{n}": ["നന്നായി! +{n}", "शाबाश! +{n}", "ಚೆನ್ನಾಗಿದೆ! +{n}"],
    "Well done today!": ["ഇന്ന് നന്നായി ചെയ്തു!", "आज बहुत अच्छा किया!", "ಇಂದು ಚೆನ್ನಾಗಿ ಮಾಡಿದ್ದೀರಿ!"],
    "Come back tomorrow for +{n} points": ["+{n} പോയിന്റിനായി നാളെ വരൂ", "+{n} अंकों के लिए कल आएँ", "+{n} ಅಂಕಗಳಿಗಾಗಿ ನಾಳೆ ಬನ್ನಿ"],
    "Tell the family": ["കുടുംബത്തോട് പറയൂ", "परिवार को बताएँ", "ಕುಟುಂಬಕ್ಕೆ ತಿಳಿಸಿ"],
    "points": ["പോയിന്റ്", "अंक", "ಅಂಕಗಳು"],
    "this week": ["ഈ ആഴ്ച", "इस हफ़्ते", "ಈ ವಾರ"],
    "today": ["ഇന്ന്", "आज", "ಇಂದು"],
    "day streak": ["ദിവസം തുടർച്ചയായി", "दिन लगातार", "ದಿನ ಸತತ"],
    "you": ["നിങ്ങൾ", "आप", "ನೀವು"],
    "Say hello to {n}": ["{n}-നോട് ഒരു ഹലോ പറയൂ", "{n} को नमस्ते कहें", "{n} ಅವರಿಗೆ ನಮಸ್ಕಾರ ಹೇಳಿ"],
    "{n}-day badge": ["{n} ദിവസത്തെ ബാഡ്ജ്", "{n} दिन का बैज", "{n} ದಿನದ ಬ್ಯಾಡ್ಜ್"],
    "{n} members added": ["{n} പേരെ ചേർത്തു", "{n} सदस्य जोड़े", "{n} ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿದ್ದಾರೆ"],
    "Add the father of {n}": ["{n}-ന്റെ അച്ഛനെ ചേർക്കൂ", "{n} के पिता को जोड़ें", "{n} ಅವರ ತಂದೆಯನ್ನು ಸೇರಿಸಿ"],
    "Add the mother of {n}": ["{n}-ന്റെ അമ്മയെ ചേർക്കൂ", "{n} की माँ को जोड़ें", "{n} ಅವರ ತಾಯಿಯನ್ನು ಸೇರಿಸಿ"],
    "Add your father": ["നിങ്ങളുടെ അച്ഛനെ ചേർക്കൂ", "अपने पिता को जोड़ें", "ನಿಮ್ಮ ತಂದೆಯನ್ನು ಸೇರಿಸಿ"],
    "Add your mother": ["നിങ്ങളുടെ അമ്മയെ ചേർക്കൂ", "अपनी माँ को जोड़ें", "ನಿಮ್ಮ ತಾಯಿಯನ್ನು ಸೇರಿಸಿ"],
    "Add brothers / sisters of {n}": ["{n}-ന്റെ സഹോദരങ്ങളെ ചേർക്കൂ", "{n} के भाई-बहन जोड़ें", "{n} ಅವರ ಸಹೋದರ-ಸಹೋದರಿಯರನ್ನು ಸೇರಿಸಿ"],
    "Fill the details of {n}": ["{n}-ന്റെ വിവരങ്ങൾ പൂരിപ്പിക്കൂ", "{n} की जानकारी भरें", "{n} ಅವರ ವಿವರ ತುಂಬಿ"],
    "Said hello": ["ഹലോ പറഞ്ഞു", "नमस्ते कहा", "ನಮಸ್ಕಾರ ಹೇಳಿದ್ದೀರಿ"],
    "Helped the family": ["കുടുംബത്തെ സഹായിച്ചു", "परिवार की मदद की", "ಕುಟುಂಬಕ್ಕೆ ಸಹಾಯ ಮಾಡಿದ್ದೀರಿ"],
    "Open RootMap": ["RootMap തുറക്കൂ", "RootMap खोलें", "RootMap ತೆರೆಯಿರಿ"],
    "Wish {n} a happy birthday": ["{n}-ന് ജന്മദിനാശംസ നേരൂ", "{n} को जन्मदिन की बधाई दें", "{n} ಅವರಿಗೆ ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯ ಹೇಳಿ"],
    "Say hello to a relative": ["ഒരു ബന്ധുവിനോട് ഹലോ പറയൂ", "किसी रिश्तेदार को नमस्ते कहें", "ಒಬ್ಬ ಸಂಬಂಧಿಕರಿಗೆ ನಮಸ್ಕಾರ ಹೇಳಿ"],
    "Start your daily streak": ["ദിവസവും വരൂ, സ്ട്രീക്ക് തുടങ്ങൂ", "अपनी रोज़ की स्ट्रीक शुरू करें", "ನಿಮ್ಮ ದಿನದ ಸ್ಟ್ರೀಕ್ ಆರಂಭಿಸಿ"],
    "Come every day, chat and add family to earn points.": ["ദിവസവും വന്ന് ചാറ്റ് ചെയ്ത്, കുടുംബത്തെ ചേർത്ത് പോയിന്റ് നേടൂ.", "रोज़ आएँ, चैट करें, परिवार जोड़ें और अंक पाएँ।", "ಪ್ರತಿದಿನ ಬನ್ನಿ, ಚಾಟ್ ಮಾಡಿ, ಕುಟುಂಬ ಸೇರಿಸಿ, ಅಂಕ ಗಳಿಸಿ."],
    "{n}-day streak": ["തുടർച്ചയായി {n} ദിവസം", "लगातार {n} दिन", "ಸತತ {n} ದಿನ"],
    "Finish all 3 today: +{n} bonus": ["ഇന്ന് മൂന്നും ചെയ്താൽ: +{n} ബോണസ്", "आज तीनों पूरे करें: +{n} बोनस", "ಇಂದು ಮೂರನ್ನೂ ಮುಗಿಸಿ: +{n} ಬೋನಸ್"],
    "All 3 done today. See you tomorrow! 🎉": ["ഇന്ന് മൂന്നും ചെയ്തു. നാളെ കാണാം! 🎉", "आज तीनों पूरे हुए। कल मिलते हैं! 🎉", "ಇಂದು ಮೂರೂ ಮುಗಿದಿದೆ. ನಾಳೆ ಸಿಗೋಣ! 🎉"],
    "{p} more points to pass {n}": ["{n}-നെ മറികടക്കാൻ {p} പോയിന്റ് കൂടി", "{n} से आगे निकलने के लिए {p} अंक और", "{n} ಅವರನ್ನು ದಾಟಲು ಇನ್ನೂ {p} ಅಂಕ"],
    "You are on top this week! 👑": ["ഈ ആഴ്ച നിങ്ങളാണ് മുന്നിൽ! 👑", "इस हफ़्ते आप सबसे आगे हैं! 👑", "ಈ ವಾರ ನೀವೇ ಮುಂದೆ! 👑"],
    "Leaderboard": ["ലീഡർബോർഡ്", "लीडरबोर्ड", "ಲೀಡರ್‌ಬೋರ್ಡ್"],
    "This week": ["ഈ ആഴ്ച", "इस हफ़्ते", "ಈ ವಾರ"],
    "All time": ["ആകെ", "अब तक", "ಒಟ್ಟು"],
    "See all": ["എല്ലാം കാണുക", "सब देखें", "ಎಲ್ಲಾ ನೋಡಿ"],
    "Streaks need the new Apps Script (Streaks.gs). Ask the admin to update it.": ["സ്ട്രീക്കിന് പുതിയ Apps Script (Streaks.gs) വേണം. അഡ്മിനോട് പറയൂ.", "स्ट्रीक के लिए नया Apps Script (Streaks.gs) चाहिए। एडमिन से कहें।", "ಸ್ಟ್ರೀಕ್‌ಗೆ ಹೊಸ Apps Script (Streaks.gs) ಬೇಕು. ಅಡ್ಮಿನ್‌ಗೆ ಹೇಳಿ."],
    "Please wait a moment and try again.": ["അൽപ്പം കഴിഞ്ഞ് വീണ്ടും ശ്രമിക്കൂ.", "थोड़ा रुककर फिर कोशिश करें।", "ಸ್ವಲ್ಪ ಕಾಯ್ದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
    "Streak & leaderboard": ["സ്ട്രീക്കും ലീഡർബോർഡും", "स्ट्रीक और लीडरबोर्ड", "ಸ್ಟ್ರೀಕ್ ಮತ್ತು ಲೀಡರ್‌ಬೋರ್ಡ್"],
    "My points": ["എന്റെ പോയിന്റ്", "मेरे अंक", "ನನ್ನ ಅಂಕ"],
    "How to earn": ["എങ്ങനെ നേടാം", "कैसे पाएँ", "ಗಳಿಸುವುದು ಹೇಗೆ"],
    "Last week's winner": ["കഴിഞ്ഞ ആഴ്ചയിലെ വിജയി", "पिछले हफ़्ते के विजेता", "ಕಳೆದ ವಾರದ ವಿಜೇತರು"],
    "No points yet this week. Be the first!": ["ഈ ആഴ്ച ആരും പോയിന്റ് നേടിയിട്ടില്ല. ആദ്യം നിങ്ങളാകൂ!", "इस हफ़्ते अभी कोई अंक नहीं। पहले आप बनें!", "ಈ ವಾರ ಇನ್ನೂ ಅಂಕಗಳಿಲ್ಲ. ಮೊದಲಿಗರಾಗಿ!"],
    "A new race starts every Monday, so everyone has a chance.": ["എല്ലാ തിങ്കളാഴ്ചയും പുതുതായി തുടങ്ങും, എല്ലാവർക്കും അവസരമുണ്ട്.", "हर सोमवार नई शुरुआत होती है, इसलिए सबके पास मौका है।", "ಪ್ರತಿ ಸೋಮವಾರ ಹೊಸದಾಗಿ ಶುರುವಾಗುತ್ತದೆ, ಎಲ್ಲರಿಗೂ ಅವಕಾಶವಿದೆ."],
    "Opening every day": ["ദിവസവും തുറന്നതിന്", "रोज़ खोलना", "ಪ್ರತಿದಿನ ತೆರೆದಿದ್ದಕ್ಕೆ"],
    "Days in a row": ["തുടർച്ചയായ ദിവസങ്ങൾ", "लगातार दिन", "ಸತತ ದಿನಗಳು"],
    "Time spent": ["ചെലവഴിച്ച സമയം", "बिताया समय", "ಕಳೆದ ಸಮಯ"],
    "Chatting": ["ചാറ്റ്", "चैट", "ಚಾಟ್"],
    "Family Business orders": ["കുടുംബ ബിസിനസ് ഓർഡറുകൾ", "पारिवारिक बिज़नेस के ऑर्डर", "ಕುಟುಂಬ ವ್ಯಾಪಾರದ ಆರ್ಡರ್‌ಗಳು"],
    "Missing members added": ["വിട്ടുപോയവരെ ചേർത്തത്", "छूटे सदस्य जोड़े", "ಸೇರಿಸಿದ ಸದಸ್ಯರು"],
    "Husband's / wife's family added": ["ഭർത്താവിന്റെ / ഭാര്യയുടെ കുടുംബത്തെ ചേർത്തത്", "पति / पत्नी का परिवार जोड़ा", "ಗಂಡ / ಹೆಂಡತಿಯ ಕುಟುಂಬ ಸೇರಿಸಿದ್ದು"],
    "Details filled": ["പൂരിപ്പിച്ച വിവരങ്ങൾ", "भरी गई जानकारी", "ತುಂಬಿದ ವಿವರಗಳು"],
    "Memories shared": ["പങ്കിട്ട ഓർമ്മകൾ", "साझा की यादें", "ಹಂಚಿದ ನೆನಪುಗಳು"],
    "Today's 3 steps": ["ഇന്നത്തെ 3 കാര്യങ്ങൾ", "आज के 3 काम", "ಇಂದಿನ 3 ಕೆಲಸಗಳು"],
    "Best": ["ഏറ്റവും കൂടുതൽ", "सबसे ज़्यादा", "ಅತ್ಯುತ್ತಮ"],
    "{d} more days to the {n}-day bonus: +{p}": ["{n} ദിവസത്തെ ബോണസിന് {d} ദിവസം കൂടി: +{p}", "{n} दिन के बोनस में {d} दिन बाकी: +{p}", "{n} ದಿನದ ಬೋನಸ್‌ಗೆ ಇನ್ನೂ {d} ದಿನ: +{p}"],
    "{n} points on the way, after approval": ["അംഗീകരിച്ചാൽ {n} പോയിന്റ് കിട്ടും", "मंज़ूरी के बाद {n} अंक मिलेंगे", "ಅನುಮೋದನೆಯ ನಂತರ {n} ಅಂಕ ಸಿಗುತ್ತದೆ"],
    "Share my streak": ["എന്റെ സ്ട്രീക്ക് പങ്കിടൂ", "मेरी स्ट्रीक शेयर करें", "ನನ್ನ ಸ್ಟ್ರೀಕ್ ಹಂಚಿ"],
    "Open RootMap every day": ["ദിവസവും RootMap തുറക്കൂ", "रोज़ RootMap खोलें", "ಪ್ರತಿದಿನ RootMap ತೆರೆಯಿರಿ"],
    "More for each day in a row": ["തുടർച്ചയായ ഓരോ ദിവസത്തിനും കൂടുതൽ", "लगातार हर दिन पर और ज़्यादा", "ಸತತ ಪ್ರತಿ ದಿನಕ್ಕೂ ಹೆಚ್ಚು"],
    "Add a missing family member": ["വിട്ടുപോയ ഒരു കുടുംബാംഗത്തെ ചേർക്കൂ", "छूटे हुए परिवार के सदस्य को जोड़ें", "ಬಿಟ್ಟುಹೋದ ಕುಟುಂಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ"],
    "After the admin approves": ["അഡ്മിൻ അംഗീകരിച്ച ശേഷം", "एडमिन की मंज़ूरी के बाद", "ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಿದ ನಂತರ"],
    "Add the family of {n}": ["{n}-ന്റെ കുടുംബത്തെ ചേർക്കൂ", "{n} के परिवार को जोड़ें", "{n} ಅವರ ಕುಟುಂಬವನ್ನು ಸೇರಿಸಿ"],
    "Add your husband's / wife's family": ["ഭർത്താവിന്റെ / ഭാര്യയുടെ കുടുംബത്തെ ചേർക്കൂ", "पति / पत्नी के परिवार को जोड़ें", "ಗಂಡ / ಹೆಂಡತಿಯ ಕುಟುಂಬವನ್ನು ಸೇರಿಸಿ"],
    "Order from a family business": ["കുടുംബ ബിസിനസിൽ നിന്ന് ഓർഡർ ചെയ്യൂ", "पारिवारिक बिज़नेस से ऑर्डर करें", "ಕುಟುಂಬ ವ್ಯಾಪಾರದಿಂದ ಆರ್ಡರ್ ಮಾಡಿ"],
    "After the shop confirms the order": ["കട ഓർഡർ ഉറപ്പിച്ച ശേഷം", "दुकान के ऑर्डर पक्का करने के बाद", "ಅಂಗಡಿ ಆರ್ಡರ್ ಖಚಿತಪಡಿಸಿದ ನಂತರ"],
    "Chat with a relative": ["ഒരു ബന്ധുവുമായി ചാറ്റ് ചെയ്യൂ", "किसी रिश्तेदार से चैट करें", "ಸಂಬಂಧಿಕರೊಂದಿಗೆ ಚಾಟ್ ಮಾಡಿ"],
    "For each relative, up to 5 a day": ["ഓരോ ബന്ധുവിനും, ദിവസം 5 പേർ വരെ", "हर रिश्तेदार पर, दिन में 5 तक", "ಪ್ರತಿ ಸಂಬಂಧಿಕರಿಗೆ, ದಿನಕ್ಕೆ 5 ರವರೆಗೆ"],
    "Up to 2 a day": ["ദിവസം 2 വരെ", "दिन में 2 तक", "ದಿನಕ್ಕೆ 2 ರವರೆಗೆ"],
    "Fill a missing detail": ["വിട്ടുപോയ ഒരു വിവരം പൂരിപ്പിക്കൂ", "छूटी हुई जानकारी भरें", "ಬಿಟ್ಟುಹೋದ ವಿವರ ತುಂಬಿ"],
    "Write a comment": ["ഒരു കമന്റ് എഴുതൂ", "कमेंट लिखें", "ಕಾಮೆಂಟ್ ಬರೆಯಿರಿ"],
    "Up to 5 a day": ["ദിവസം 5 വരെ", "दिन में 5 तक", "ದಿನಕ್ಕೆ 5 ರವರೆಗೆ"],
    "Spend time here": ["ഇവിടെ സമയം ചെലവഴിക്കൂ", "यहाँ समय बिताएँ", "ಇಲ್ಲಿ ಸಮಯ ಕಳೆಯಿರಿ"],
    "For every 5 minutes, up to 25 minutes a day": ["ഓരോ 5 മിനിറ്റിനും, ദിവസം 25 മിനിറ്റ് വരെ", "हर 5 मिनट पर, दिन में 25 मिनट तक", "ಪ್ರತಿ 5 ನಿಮಿಷಕ್ಕೆ, ದಿನಕ್ಕೆ 25 ನಿಮಿಷದವರೆಗೆ"],
    "Finish today's 3 steps": ["ഇന്നത്തെ 3 കാര്യങ്ങൾ പൂർത്തിയാക്കൂ", "आज के 3 काम पूरे करें", "ಇಂದಿನ 3 ಕೆಲಸಗಳನ್ನು ಮುಗಿಸಿ"],
    "Shown on Home every day": ["ദിവസവും ഹോമിൽ കാണാം", "रोज़ होम पर दिखते हैं", "ಪ್ರತಿದಿನ ಹೋಮ್‌ನಲ್ಲಿ ಕಾಣುತ್ತದೆ"],
    "Missed one day? Your streak is safe once a week.": ["ഒരു ദിവസം വിട്ടുപോയോ? ആഴ്ചയിൽ ഒരിക്കൽ സ്ട്രീക്ക് മുറിയില്ല.", "एक दिन छूट गया? हफ़्ते में एक बार स्ट्रीक नहीं टूटती।", "ಒಂದು ದಿನ ತಪ್ಪಿತೇ? ವಾರಕ್ಕೊಮ್ಮೆ ಸ್ಟ್ರೀಕ್ ಮುರಿಯುವುದಿಲ್ಲ."],
    "Points are for fun and family pride. They are not money.": ["പോയിന്റുകൾ സന്തോഷത്തിനും കുടുംബാഭിമാനത്തിനും മാത്രം. ഇത് പണമല്ല.", "अंक मज़े और परिवार के गर्व के लिए हैं। ये पैसे नहीं हैं।", "ಅಂಕಗಳು ಸಂತೋಷ ಮತ್ತು ಕುಟುಂಬದ ಹೆಮ್ಮೆಗಾಗಿ. ಇವು ಹಣವಲ್ಲ."],
    "{n} days in a row! +{p} bonus 🎉": ["തുടർച്ചയായി {n} ദിവസം! +{p} ബോണസ് 🎉", "लगातार {n} दिन! +{p} बोनस 🎉", "ಸತತ {n} ದಿನ! +{p} ಬೋನಸ್ 🎉"],
    "Day {n}! Welcome back": ["ദിവസം {n}! വീണ്ടും സ്വാഗതം", "दिन {n}! फिर से स्वागत है", "ದಿನ {n}! ಮತ್ತೆ ಸ್ವಾಗತ"],
    "Welcome! Your streak starts today": ["സ്വാഗതം! നിങ്ങളുടെ സ്ട്രീക്ക് ഇന്ന് തുടങ്ങുന്നു", "स्वागत है! आपकी स्ट्रीक आज से शुरू", "ಸ್ವಾಗತ! ನಿಮ್ಮ ಸ್ಟ್ರೀಕ್ ಇಂದು ಆರಂಭ"],
    "+{n} points today": ["ഇന്ന് +{n} പോയിന്റ്", "आज +{n} अंक", "ಇಂದು +{n} ಅಂಕ"],
    "+{n} since your last visit": ["കഴിഞ്ഞ തവണയ്ക്ക് ശേഷം +{n}", "पिछली बार के बाद +{n}", "ಕಳೆದ ಭೇಟಿಯ ನಂತರ +{n}"],
    "Come back tomorrow to keep it going": ["തുടരാൻ നാളെയും വരൂ", "जारी रखने के लिए कल भी आएँ", "ಮುಂದುವರಿಸಲು ನಾಳೆಯೂ ಬನ್ನಿ"],
    "Come back tomorrow for day 2": ["രണ്ടാം ദിവസത്തിനായി നാളെ വരൂ", "दूसरे दिन के लिए कल आएँ", "ಎರಡನೇ ದಿನಕ್ಕಾಗಿ ನಾಳೆ ಬನ್ನಿ"],
    "{m} Number {n} this week": ["{m} ഈ ആഴ്ച {n}-ാം സ്ഥാനം", "{m} इस हफ़्ते नंबर {n}", "{m} ಈ ವಾರ {n}ನೇ ಸ್ಥಾನ"],
    "This week's topper": ["ഈ ആഴ്ചയിലെ ടോപ്പർ", "इस हफ़्ते के टॉपर", "ಈ ವಾರದ ಟಾಪರ್"],
    "Longest streak": ["ഏറ്റവും നീണ്ട സ്ട്രീക്ക്", "सबसे लंबी स्ट्रीक", "ಅತಿ ಉದ್ದದ ಸ್ಟ್ರೀಕ್"],
    "{n} days in a row": ["തുടർച്ചയായി {n} ദിവസം", "लगातार {n} दिन", "ಸತತ {n} ದಿನ"],
    "Added the most family": ["ഏറ്റവും കൂടുതൽ കുടുംബാംഗങ്ങളെ ചേർത്തു", "सबसे ज़्यादा परिवार जोड़ा", "ಅತಿ ಹೆಚ್ಚು ಕುಟುಂಬ ಸೇರಿಸಿದವರು"],
    "Family topper": ["കുടുംബത്തിലെ ടോപ്പർ", "परिवार के टॉपर", "ಕುಟುಂಬದ ಟಾಪರ್"],
    "It is you!": ["അത് നിങ്ങളാണ്!", "वह आप हैं!", "ಅದು ನೀವೇ!"],
    "Cheer": ["അഭിനന്ദിക്കൂ", "बधाई दें", "ಅಭಿನಂದಿಸಿ"],
    "Earn {n} points": ["{n} പോയിന്റ് നേടൂ", "{n} अंक पाएँ", "{n} ಅಂಕ ಗಳಿಸಿ"],
    "Do it": ["ചെയ്യൂ", "करें", "ಮಾಡಿ"],
    "How?": ["എങ്ങനെ?", "कैसे?", "ಹೇಗೆ?"],
    "See": ["കാണുക", "देखें", "ನೋಡಿ"],
    "Saved ✓": ["സേവ് ചെയ്തു ✓", "सेव हो गया ✓", "ಉಳಿಸಲಾಗಿದೆ ✓"],
    "Congratulations! You are a family topper! 👏🏆": ["അഭിനന്ദനങ്ങൾ! നിങ്ങൾ കുടുംബത്തിലെ ടോപ്പറാണ്! 👏🏆", "बधाई हो! आप परिवार के टॉपर हैं! 👏🏆", "ಅಭಿನಂದನೆಗಳು! ನೀವು ಕುಟುಂಬದ ಟಾಪರ್! 👏🏆"],
    "Happy birthday! 🎂🎉": ["ജന്മദിനാശംസകൾ! 🎂🎉", "जन्मदिन मुबारक हो! 🎂🎉", "ಹುಟ್ಟುಹಬ್ಬದ ಶುಭಾಶಯಗಳು! 🎂🎉"]
  };
})();

/* ------------------------------ Cards between the posts · Dec 23 (Ansar) ------------------------------
 * While someone scrolls Memories, People, the Home / family page or the chat list, now and then a card with a relative's photo:
 * a real ₹ winner, a story reward, the topper of the week, who is online, who added the most. Only true things, from the Spins and
 * Story Cards tabs, the leaderboard and the online list; no card when there is nothing to tell. ✕ = this card not again today.
 * The lists are drawn by index.html; this only puts cards between their rows, so index.html needs no change. */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE; };
  var KX = 'rm_feed_hide_v2', KT = 'rm_feed_turn_v1', turn = 0, seen = [];
  function $(q, el) { return (el || document).querySelector(q); }
  function S() { return B().S; }
  function P(id) { return id && S().byId ? S().byId[id] : null; }
  function first(id) { var p = P(id); return p ? p.name.split(/\s+/)[0] : ''; }
  function esc(v) { return B().esc(v); }
  function tf(s, o) { return B().trText(s).replace(/\{(\w+)\}/g, function (m, k) { return !o || o[k] == null ? '' : o[k]; }); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function today() { return new Date(Date.now() + 19800000).toISOString().slice(0, 10); } // India
  function rs(n) { return '₹' + (Number(n) || 0).toLocaleString('en-IN'); }
  function nf(n) { return (Number(n) || 0).toLocaleString('en-IN'); }
  function alive(id) { var p = P(id); return !!p && !B().isDeceased(p); }
  /** Another one first on every visit. */
  function spun(l) { var k = l.length ? turn % l.length : 0; return l.slice(k).concat(l.slice(0, k)); }

  /* ---- what can be told now ---- */
  function wins() {
    var lk = window.RMSpin && window.RMSpin.luck && window.RMSpin.luck(), me = B().meId(); if (!lk) return [];
    return spun(lk.recent || []).map(function (x) {
      var mine = !!me && x.id === me, o = { k: 'win' + (x.id || x.n) + x.a + x.at, c: 'win', id: x.id, ic: '🍀', h: tf('A winner in our family'), t: mine ? tf('You won {a}!', { a: rs(x.a) }) : tf('{n} won {a}!', { n: x.n, a: rs(x.a) }), s: tf('for adding family members') };
      if (mine) { o.b = '📤 ' + tf('Tell the family'); o.a = 'data-sp-share="1"'; } else if (lk.left > 0) { o.q = tf('Want to try your luck?'); o.b = '🍀 ' + tf('Try my luck'); o.a = 'data-sp-add'; }
      return o;
    });
  }
  /** RM_SPONSOR_WHO: "Ansar sponsored ₹500", only between memories. Someone who gave lately, is new or closed the Home card is not asked. */
  function sponsors(place) {
    var S = window.RMSponsor; if (place !== 'mem' || !S || !S.news) return [];
    var ask = S.feedOk();
    return S.news().filter(function (x) { return ask || x.mine; }).slice(0, 2).map(function (x) {
      return { k: 'sponsor' + x.k, c: 'win', id: x.id, ic: '🎁', face: x.id && P(x.id) ? '' : '🎁', h: '💚 ' + B().trText('A sponsor in our family'), t: x.w, s: x.f, q: ask ? B().trText('Do you want to sponsor too?') : '', b: ask ? '👉 ' + B().trText('Click here') : '', a: 'data-sponsor="open"' };
    });
  }
  function stories() {
    var lk = window.RMSpin && window.RMSpin.luck && window.RMSpin.luck(), me = B().meId(), sp = window.RMSpin && window.RMSpin.cardTask && window.RMSpin.cardTask(); if (!lk) return [];
    return spun((lk.stories || []).filter(function (x) { return P(x.id); })).map(function (x) {
      if (x.k === 'top') return { k: 'week' + x.id + x.at, c: 'top', id: x.id, ic: '👑', h: tf('Topper of the week'), t: x.id === me ? tf('You won {a}!', { a: rs(x.a) }) : tf('{n} won {a}!', { n: first(x.id), a: rs(x.a) }), s: tf('for the most points in a week'),
        q: x.id === me ? '' : tf('Want to be the next one?'), b: x.id === me ? '' : tf('Tap here to know how'), a: 'data-rk-tab="how"' };
      var o = { k: 'story' + x.id, c: 'story', id: x.id, ic: '🎙️', h: tf('A family story was saved'), t: x.id === me ? tf('You won {a}!', { a: rs(x.a) }) : tf('{n} won {a}!', { n: first(x.id), a: rs(x.a) }), s: P(x.by) && x.by !== x.id ? tf('for getting {n} to tell a story', { n: first(x.by) }) : tf('for recording a family story') };
      if (x.id !== me && (!sp || sp.s === 'start')) { // visitors too; no amount while it is not known yet if this person can still get one
        o.q = lk.card && (!me || sp) ? tf('Get {a} for a genuine story. Try yours!', { a: rs(lk.card) }) : tf('Ask your father or mother. Try yours!'); o.b = '🎙️ ' + tf('Try yours'); o.a = 'data-sc-rec'; }
      return o;
    });
  }
  function board() { var d = lsGet('rm_streak_v1', null); return d && d.on !== false ? d : null; }
  function toppers() {
    if (!window.RMStreak || !window.RMStreak.live()) return []; // RM_ONLY
    var lk = window.RMSpin && window.RMSpin.luck && window.RMSpin.luck(), prize = lk && lk.top || 0;
    var d = board(), me = B().meId(), l = (d && d.week || []).filter(function (x) { return alive(x[0]) && x[1] > 0; }), x = l[0]; if (!x) return [];
    return [{ k: 'top' + x[0], c: 'top', id: x[0], ic: '👑', h: tf('Meet the topper of the week'), t: x[0] === me ? tf('It is you!') : P(x[0]).name, s: nf(x[1]) + ' ' + tf('points') + (x[2] > 1 ? ' · 🔥 ' + tf('{n} days in a row', { n: x[2] }) : ''),
      q: prize ? tf('The topper on Sunday night gets {a}', { a: rs(prize) }) : x[0] === me ? '' : tf('Want to be the next one?'), b: x[0] === me ? '📤 ' + tf('Share') : tf('Tap here to know how'), a: x[0] === me ? 'data-rk-share="me"' : 'data-rk-tab="how"' }];
  }
  function helpers() {
    var d = board(), me = B().meId(); if (!d || !window.RMStreak || !window.RMStreak.live()) return []; // RM_ONLY
    var a = (d.adders || []).filter(function (x) { return alive(x[0]) && x[1] > 1; })[0], z = (d.streaks || []).filter(function (x) { return alive(x[0]) && x[1] > 2; })[0], out = [];
    if (a) out.push({ k: 'add' + a[0], c: 'add', id: a[0], ic: '🌳', h: tf('Added the most family'), t: a[0] === me ? tf('It is you!') : P(a[0]).name, s: tf('{n} members added', { n: nf(a[1]) }), q: tf('Who is still missing?'), b: '＋ ' + tf('Add missing members'), a: 'data-sp-add' });
    if (z && z[0] !== me) out.push({ k: 'str' + z[0], c: 'top', id: z[0], ic: '🔥', h: tf('Longest streak'), t: P(z[0]).name, s: tf('{n} days in a row', { n: z[1] }), b: '👏 ' + tf('Cheer'), a: 'data-rk-chat="' + esc(z[0]) + '" data-rk-say="cheer"' });
    return spun(out);
  }
  function online() {
    var me = B().meId(), rank = {}; if (!me) return [];
    B().connectedOf(me).forEach(function (x, i) { rank[x.id] = i + 1; });
    return (S().act.online || []).filter(function (x) { return x !== me && alive(x); }).sort(function (a, b) { return (rank[a] || 9999) - (rank[b] || 9999); })
      .map(function (x) { return { k: 'on' + x, c: 'on', id: x, ic: '', h: tf('Online now'), t: tf('{n} is online now', { n: first(x) }), s: '', q: tf('Want to chat?'), b: '💬 ' + tf('Chat'), a: 'data-rk-chat="' + esc(x) + '"' }; });
  }
  /** "Do you know?" cards; what this person has not opened yet comes first. */
  function features(place) {
    if (!window.RMStreak || !window.RMStreak.tips) return [];
    var l = window.RMStreak.tips().filter(function (x) { return x.part !== 'sponsor'; }) /* RM_SPONSOR_FEED: not in chats */, sp = place === 'mem' && window.RMSponsor && window.RMSponsor.feedOk && window.RMSponsor.feedOk() ? [{ part: 'sponsor', ic: '🎁', q: B().trText('You can sponsor a family activity'), s: B().trText('Your gift helps, entertains and grows the family. Only if you wish.'), btn: B().trText('See the activities'), a: 'data-sponsor="open"' }] : [] /* RM_SPONSOR_CARD */, a = l.slice(0, 2), b = l.slice(2), k = b.length ? turn % b.length : 0; // another order at every visit, the two best always early
    return a.concat(sp, b.slice(k), b.slice(0, k)).map(function (x) { return { k: 'feat-' + x.part, c: 'feat', id: '', ic: '', face: x.ic, h: '💡 ' + tf('Do you know?'), t: x.q, s: x.s, b: x.btn, a: x.a }; });
  }
  function hidden() { var h = lsGet(KX, {}); return h.day === today() ? h.k || [] : []; } // closed with ✕ today
  /** The order for one screen: a different kind each time, never the same card twice. */
  function plan(place) {
    var calmH = lsGet('rm_quiet_v1', 0), src = { win: calmH ? [] : wins(), top: calmH ? [] : toppers(), on: online(), story: stories(), add: helpers(), feat: features(place), spon: sponsors(place),
      soc: window.RMHome && window.RMHome.followCard ? [{ k: 'social', c: 'soc', id: '' }] : [] }; // RM_SOCIAL_FEED: WhatsApp, Facebook, Instagram
    if (src.spon.length) src.feat = src.feat.filter(function (x) { return x.k !== 'feat-sponsor'; }); // the named card asks already
    var turnOf = { mem: ['spon', 'soc', 'win', 'feat', 'top', 'feat', 'story', 'feat', 'on', 'feat', 'win', 'feat', 'add', 'feat'], people: ['win', 'soc', 'feat', 'on', 'feat', 'top', 'feat', 'story', 'feat', 'win', 'add'], tree: ['feat', 'win', 'add', 'story'], browse: ['win', 'top', 'story', 'add'], chat: ['win', 'on', 'feat', 'top', 'feat'] }[place], out = [], any = true, no = hidden();
    while (any && out.length < 12) { any = false; turnOf.forEach(function (k) { var x = src[k].shift(); if (x) { if (no.indexOf(x.k) === -1) out.push(x); any = true; } }); }
    return out;
  }

  function cardHtml(o) {
    if (o.c === 'soc') return '<button type="button" class="rf-x" data-rf-x aria-label="' + esc(tf('Hide')) + '">✕</button><div>' + window.RMHome.followCard() + '</div>';
    if (o.k === 'feat-insta' && window.RMInsta && window.RMInsta.box) return '<button type="button" class="rf-x" data-rf-x aria-label="' + esc(tf('Hide')) + '">✕</button>' + window.RMInsta.box(); // RM_IGDIRECT
    var p = P(o.id), face = o.face ? o.face : p ? B().avatarInner(p) : esc((o.t || '?').charAt(0).toUpperCase());
    if (!p && o.c === 'win' && !o.face) face = '🎉'; // a winner whose number is not linked to anyone in the tree
    return '<button type="button" class="rf-x" data-rf-x aria-label="' + esc(tf('Hide')) + '">✕</button><div class="rf-row">' +
      '<' + (p ? 'button type="button" data-rk-open="' + esc(o.id) + '" aria-label="' + esc(p.name) + '"' : 'span') + ' class="rf-ph"><span class="rf-av">' + face + '</span>' + (o.ic ? '<i>' + o.ic + '</i>' : o.c === 'on' ? '<i class="rf-dot"></i>' : '') + '</' + (p ? 'button' : 'span') + '>' +
      '<div class="rf-g"><small class="rf-h">' + esc(o.h) + '</small><b>' + esc(o.t) + '</b>' + (o.s ? '<span>' + esc(o.s) + '</span>' : '') + (o.q ? '<em>' + esc(o.q) + '</em>' : '') + '</div></div>' +
      (o.b ? '<button type="button" class="btn rf-b" ' + o.a + '>' + esc(o.b) + '</button>' : '');
  }
  function make(o, tag) {
    var d = document.createElement(tag || 'div'); d.className = 'rf no-tr rf-' + o.c; d.setAttribute('data-rf', o.k); d.innerHTML = cardHtml(o); return d;
  }

  /* ---- where: after which rows ---- */
  /** spots = the elements a card comes after. late = the list was already on the screen: only below what is visible, so nothing jumps. */
  function put(place, host, spots, tag, late) {
    if (!host || $('.rf', host)) return;
    if (!spots.length) return;
    var l = plan(place), i = 0, h0 = host.getClientRects().length; // h0: the list can be seen
    spots.forEach(function (el) {
      if (i >= l.length || (late && h0 && el.getBoundingClientRect().bottom < innerHeight * 0.6)) return;
      el.parentNode.insertBefore(make(l[i++], tag), el.nextSibling);
    });
    if (i) css();
  }
  function nth(list, from, step, max) { var out = []; for (var i = from; i <= list.length && out.length < max; i += step) out.push(list[i - 1]); return out; }
  var AT = {
    mem: function (late) { var h = $('#memFeed'); if (!h) return;
      var posts = Array.prototype.filter.call(h.children, function (x) { return !x.matches('.fc,.empty,.rf,.ms-sug'); }), at = [], i = 0; // after the first post, then after every 4th; not right before a "help complete the tree" card
      while (i < posts.length && at.length < 12) { var n = posts[i].nextElementSibling; if (n && n.matches('.fc') && i + 1 < posts.length) i++; at.push(posts[i]); i += 4; }
      put('mem', h, at, '', late);
    },
    people: function (late) {
      var h = $('#peopleList'), q = $('#peopleSearch'), f = $('#peopleFilter'); if (!h || (q && q.value.trim()) || (f && f.value !== 'all')) return;
      var cols = Math.max(1, getComputedStyle(h).gridTemplateColumns.split(' ').length), rows = Array.prototype.filter.call(h.children, function (x) { return !x.matches('.empty,.rf'); });
      put('people', h, nth(rows, cols * 3, cols * 6, 6), 'li', late);
    },
    tree: function (late) {
      var h = $('#FamilyNav'), home = h && $('.hm-home', h); if (!h) return;
      if (home) { var a = $('.hm-row', home), kids = a ? Array.prototype.slice.call(a.parentNode.children) : [] /* RM_TABS */, i = kids.indexOf(a), b = kids[i + 5]; if (i !== -1) put('tree', h, b ? [a, b] : [a], '', late); return; }
      put('browse', h, Array.prototype.slice.call(h.querySelectorAll('.nsec')).slice(2, 3), '', late);
    },
    chat: function () { var h = $('#ibBody'), u = h && $('.gh-hero', h) && h.querySelector('.nlist'); if (!u) return; var n = u.children.length, end = h.lastElementChild; put('chat', h, n > 11 ? nth(u.children, 3, 8, 3) : n > 5 ? [u.children[2], u.children[n - 1]] : end !== u ? [u, end] : [u], n > 5 ? 'li' : ''); }
  };
  function safe(k, late) { try { if (B() && B().ready()) AT[k](late); } catch (e) { console.warn('feed card: ' + e.message); } }
  function watch(sel, k) {
    var h = $(sel); if (!h || seen.indexOf(h) !== -1) return; seen.push(h);
    new MutationObserver(function () { safe(k); }).observe(h, { childList: true }); // runs before the screen is painted
  }
  function boot(n) {
    if (!B() || !B().ready()) { if (n < 240) setTimeout(function () { boot(n + 1); }, 250); return; }
    B().addWords(WORDS);
    turn = lsGet(KT, 0); lsSet(KT, (turn + 1) % 5040); // the newest winner first, then the others on later visits
    watch('#memFeed', 'mem'); watch('#peopleList', 'people'); watch('#FamilyNav', 'tree');
    var sc = $('#sheetContent'); if (sc) new MutationObserver(function () { seen = seen.filter(function (x) { return x.isConnected; }); watch('#ibBody', 'chat'); }).observe(sc, { childList: true });
    ['mem', 'people', 'tree'].forEach(function (k) { safe(k, true); });
    setInterval(function () { // the winners and the leaderboard arrive after the first screen, on a slow phone much later
      if (!document.hidden) ['mem', 'people', 'tree'].forEach(function (k) { safe(k, true); });
    }, 2000);
  }
  document.addEventListener('click', function (e) {
    if (!e.target || !e.target.closest || !e.target.closest('[data-rf-x]')) return;
    e.preventDefault(); e.stopPropagation();
    var k = e.target.closest('.rf').getAttribute('data-rf'); lsSet(KX, { day: today(), k: hidden().concat(k) });
    Array.prototype.forEach.call(document.querySelectorAll('.rf,.rf-tile'), function (x) { if (x.getAttribute('data-rf') === k) x.remove(); });
    B().toast(tf('OK, this card is hidden for today.'));
  }, true);

  function css() {
    if (document.getElementById('rfCss')) return;
    var st = document.createElement('style'); st.id = 'rfCss';
    st.textContent = [
      '.rf{position:relative;box-sizing:border-box;list-style:none;border-radius:18px;padding:16px 14px 14px;margin:12px 0;color:#fff;overflow:hidden;box-shadow:0 6px 18px rgba(0,0,0,.16);background:#14532d}',
      '.rf:before{content:"";position:absolute;right:-46px;top:-46px;width:150px;height:150px;border-radius:50%;background:rgba(255,255,255,.09);pointer-events:none}.rf:after{content:"";position:absolute;left:-30px;bottom:-60px;width:130px;height:130px;border-radius:50%;background:rgba(255,255,255,.07);pointer-events:none}',
      '.rf-win{background:linear-gradient(135deg,#14532d,#1f7a43)}.rf-top{background:linear-gradient(135deg,#7a3b00,#b85c00)}.rf-on{background:linear-gradient(135deg,#1f3a5f,#2f5c94)}.rf-story{background:linear-gradient(135deg,#5b2166,#8a3a7c)}.rf-add{background:linear-gradient(135deg,#0b4f51,#14777a)}.rf-feat{background:linear-gradient(135deg,#3b2f8f,#5f4bc4)}',
      '.rf-tile.hm-mem .hm-pic{flex-direction:column;gap:7px;color:#fff;background:inherit;padding:6px;box-sizing:border-box}.rf-tile .rf-av{width:62px;height:62px;font-size:26px;box-shadow:0 0 0 3px #ffd43b}.rf-tile .hm-pic b{font-size:14.5px;line-height:1.2;text-align:center;max-width:100%;overflow-wrap:anywhere;max-height:2.4em;overflow:hidden}.rf-tile.hm-mem{background:none}.rf-tile.rf-win .hm-pic{background:linear-gradient(135deg,#14532d,#1f7a43)}.rf-tile.rf-top .hm-pic{background:linear-gradient(135deg,#7a3b00,#b85c00)}.rf-tile.rf-story .hm-pic{background:linear-gradient(135deg,#5b2166,#8a3a7c)}.rf-tile.hm-mem small{font-weight:700;color:#1f7a43;white-space:normal;line-height:1.2}',
      '#peopleList>.rf{grid-column:1/-1;margin:4px 0}.nlist>.rf{border-bottom:0}.nlist>li.rf>button.rf-b{display:block;width:100%}',
      '.rf-row{position:relative;z-index:1;display:flex;align-items:center;gap:14px}.rf-ph{position:relative;flex:none;border:0;background:none;padding:0;font:inherit;cursor:pointer}.rf-av{display:flex;align-items:center;justify-content:center;width:86px;height:86px;border-radius:50%;overflow:hidden;background:#fff;color:#1f3a5f;font-size:36px;font-weight:800;box-shadow:0 0 0 4px #ffd43b}.rf-av img{width:100%;height:100%;object-fit:cover}',
      '.rf-ph i{position:absolute;right:-6px;bottom:-4px;width:34px;height:34px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:19px;box-shadow:0 2px 6px rgba(0,0,0,.3)}.rf-on .rf-av{box-shadow:0 0 0 4px #51cf66}.rf-ph .rf-dot{width:22px;height:22px;right:2px;bottom:2px;background:#40c057;border:3px solid #fff;box-sizing:border-box}',
      '.rf-g{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;overflow-wrap:anywhere}.rf-g b{font-size:21px;line-height:1.25}.rf-g span{font-size:15px;line-height:1.35}.rf-g em{font-style:normal;font-weight:700;font-size:15px;color:#ffe066;line-height:1.35}.rf-h{font-size:13px;font-weight:700;padding-right:26px}',
      '.rf .rf-b{position:relative;z-index:1;display:block;width:100%;margin-top:12px;min-height:48px;background:#fff;color:#1b2a3a;border:0;border-radius:12px;font-size:16.5px;font-weight:800;text-align:center}.rf .rf-x{position:absolute;z-index:2;top:2px;right:2px;width:40px;height:40px;border:0;background:none;color:#fff;font-size:16px;cursor:pointer;padding:0;display:block;text-align:center}',
      '@media (max-width:340px){.rf-av{width:68px;height:68px;font-size:28px}.rf-g b{font-size:18px}.rf-row{gap:12px}}@media (min-width:900px){.rf{display:flex;align-items:center;gap:16px}.rf-row{flex:1}.rf .rf-b,.nlist>li.rf>button.rf-b{width:auto;margin:0 34px 0 0;padding:0 22px}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  window.RMCards = { _plan: plan, _run: function (k) { safe(k); }, _words: function () { return WORDS; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(0); }); else setTimeout(function () { boot(0); }, 0);

  /* words in Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker); the others are in the lists above and in home.js */
  var WORDS = {
    'Do you know?': ['അറിയാമോ?', 'क्या आप जानते हैं?', 'ನಿಮಗೆ ಗೊತ್ತೇ?'],
    'You can order through RootMap': ['RootMap വഴി സാധനങ്ങൾ ഓർഡർ ചെയ്യാം', 'आप RootMap से ऑर्डर कर सकते हैं', 'RootMap ಮೂಲಕ ಆರ್ಡರ್ ಮಾಡಬಹುದು'],
    'Buy from your own relatives. The order goes to them on WhatsApp': ['സ്വന്തം ബന്ധുക്കളിൽ നിന്ന് വാങ്ങൂ. ഓർഡർ WhatsApp-ൽ അവർക്ക് കിട്ടും', 'अपने रिश्तेदारों से खरीदें। ऑर्डर उन्हें WhatsApp पर मिलता है', 'ನಿಮ್ಮ ಸಂಬಂಧಿಕರಿಂದಲೇ ಖರೀದಿಸಿ. ಆರ್ಡರ್ WhatsApp ನಲ್ಲಿ ಅವರಿಗೆ ಹೋಗುತ್ತದೆ'],
    'Order now': ['ഇപ്പോൾ ഓർഡർ ചെയ്യൂ', 'अभी ऑर्डर करें', 'ಈಗ ಆರ್ಡರ್ ಮಾಡಿ'],
    'What does your father want to tell about his family?': ['നിങ്ങളുടെ അച്ഛന് തന്റെ കുടുംബത്തെക്കുറിച്ച് എന്താണ് പറയാനുള്ളത്?', 'आपके पिता अपने परिवार के बारे में क्या बताना चाहते हैं?', 'ನಿಮ್ಮ ತಂದೆ ತಮ್ಮ ಕುಟುಂಬದ ಬಗ್ಗೆ ಏನು ಹೇಳಲು ಬಯಸುತ್ತಾರೆ?'],
    'What does your mother want to tell about her family?': ['നിങ്ങളുടെ അമ്മയ്ക്ക് തന്റെ കുടുംബത്തെക്കുറിച്ച് എന്താണ് പറയാനുള്ളത്?', 'आपकी माँ अपने परिवार के बारे में क्या बताना चाहती हैं?', 'ನಿಮ್ಮ ತಾಯಿ ತಮ್ಮ ಕುಟುಂಬದ ಬಗ್ಗೆ ಏನು ಹೇಳಲು ಬಯಸುತ್ತಾರೆ?'],
    'What do your elders want to tell about the family?': ['മുതിർന്നവർക്ക് കുടുംബത്തെക്കുറിച്ച് എന്താണ് പറയാനുള്ളത്?', 'आपके बड़े परिवार के बारे में क्या बताना चाहते हैं?', 'ನಿಮ್ಮ ಹಿರಿಯರು ಕುಟುಂಬದ ಬಗ್ಗೆ ಏನು ಹೇಳಲು ಬಯಸುತ್ತಾರೆ?'],
    'Let them speak. Get {a} for a genuine story': ['അവർ സംസാരിക്കട്ടെ. യഥാർത്ഥ കഥയ്ക്ക് {a} നേടൂ', 'उन्हें बोलने दें। सच्ची कहानी पर {a} पाएँ', 'ಅವರು ಮಾತನಾಡಲಿ. ನಿಜವಾದ ಕಥೆಗೆ {a} ಪಡೆಯಿರಿ'],
    'Let them speak and keep their voice for the family': ['അവർ സംസാരിക്കട്ടെ. ആ ശബ്ദം കുടുംബത്തിനായി സൂക്ഷിക്കാം', 'उन्हें बोलने दें और उनकी आवाज़ परिवार के लिए सहेजें', 'ಅವರು ಮಾತನಾಡಲಿ, ಅವರ ಧ್ವನಿಯನ್ನು ಕುಟುಂಬಕ್ಕಾಗಿ ಉಳಿಸಿ'],
    'Let them speak': ['അവർ സംസാരിക്കട്ടെ', 'उन्हें बोलने दें', 'ಅವರು ಮಾತನಾಡಲಿ'],
    'You can watch your family tree play': ['നിങ്ങളുടെ കുടുംബവൃക്ഷം ഓടിച്ചു കാണാം', 'आप अपना परिवार वृक्ष चलता हुआ देख सकते हैं', 'ನಿಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷವನ್ನು ಪ್ಲೇ ಮಾಡಿ ನೋಡಬಹುದು'],
    'You can chat with your whole family here': ['കുടുംബത്തോട് മുഴുവൻ ഇവിടെ സംസാരിക്കാം', 'आप यहाँ पूरे परिवार से बात कर सकते हैं', 'ಇಲ್ಲಿ ಇಡೀ ಕುಟುಂಬದೊಂದಿಗೆ ಮಾತನಾಡಬಹುದು'],
    'Every missing member you add gives you a spin': ['വിട്ടുപോയ ഓരോരുത്തരെയും ചേർക്കുമ്പോൾ ഒരു സ്പിൻ കിട്ടും', 'हर छूटे सदस्य को जोड़ने पर एक स्पिन मिलता है', 'ಬಿಟ್ಟುಹೋದ ಪ್ರತಿ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿದಾಗ ಒಂದು ಸ್ಪಿನ್ ಸಿಗುತ್ತದೆ'],
    'You can ask the whole family a question': ['കുടുംബത്തോട് മുഴുവൻ ഒരു ചോദ്യം ചോദിക്കാം', 'आप पूरे परिवार से एक सवाल पूछ सकते हैं', 'ಇಡೀ ಕುಟುಂಬಕ್ಕೆ ಒಂದು ಪ್ರಶ್ನೆ ಕೇಳಬಹುದು'],
    'You can share old family photos': ['പഴയ കുടുംബ ഫോട്ടോകൾ പങ്കുവെക്കാം', 'आप परिवार की पुरानी तस्वीरें साझा कर सकते हैं', 'ಹಳೆಯ ಕುಟುಂಬದ ಫೋಟೋಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಬಹುದು'],
    'Relatives can like them and write what they remember': ['ബന്ധുക്കൾക്ക് ലൈക്ക് ചെയ്യാനും ഓർമ്മകൾ എഴുതാനും കഴിയും', 'रिश्तेदार पसंद कर सकते हैं और अपनी यादें लिख सकते हैं', 'ಸಂಬಂಧಿಕರು ಲೈಕ್ ಮಾಡಿ ತಮ್ಮ ನೆನಪುಗಳನ್ನು ಬರೆಯಬಹುದು'],
    'Share a photo': ['ഫോട്ടോ പങ്കുവെക്കൂ', 'तस्वीर साझा करें', 'ಫೋಟೋ ಹಂಚಿಕೊಳ್ಳಿ'],
    'You can ask anything about the family': ['കുടുംബത്തെക്കുറിച്ച് എന്തും ചോദിക്കാം', 'आप परिवार के बारे में कुछ भी पूछ सकते हैं', 'ಕುಟುಂಬದ ಬಗ್ಗೆ ಏನನ್ನಾದರೂ ಕೇಳಬಹುದು'],
    'You can play a quiz about your own family': ['സ്വന്തം കുടുംബത്തെക്കുറിച്ചുള്ള ക്വിസ് കളിക്കാം', 'आप अपने ही परिवार पर क्विज़ खेल सकते हैं', 'ನಿಮ್ಮದೇ ಕುಟುಂಬದ ಬಗ್ಗೆ ಕ್ವಿಜ್ ಆಡಬಹುದು'],
    'You can invite the family to a wedding or a gathering': ['കല്യാണത്തിനോ ഒത്തുചേരലിനോ കുടുംബത്തെ ക്ഷണിക്കാം', 'आप परिवार को शादी या मिलन में बुला सकते हैं', 'ಮದುವೆ ಅಥವಾ ಸೇರುವಿಕೆಗೆ ಕುಟುಂಬವನ್ನು ಆಹ್ವಾನಿಸಬಹುದು'],
    'The topper of the week is celebrated here': ['ആഴ്ചയിലെ ടോപ്പറെ ഇവിടെ ആദരിക്കുന്നു', 'हफ़्ते के टॉपर को यहाँ सम्मान मिलता है', 'ವಾರದ ಟಾಪರ್ ಅನ್ನು ಇಲ್ಲಿ ಗೌರವಿಸಲಾಗುತ್ತದೆ'],
    'You get points for visiting, chatting and adding people': ['വരുന്നതിനും ചാറ്റ് ചെയ്യുന്നതിനും ആളുകളെ ചേർക്കുന്നതിനും പോയിന്റ് കിട്ടും', 'आने, चैट करने और लोगों को जोड़ने पर अंक मिलते हैं', 'ಬರುವುದಕ್ಕೆ, ಚಾಟ್ ಮಾಡುವುದಕ್ಕೆ ಮತ್ತು ಜನರನ್ನು ಸೇರಿಸುವುದಕ್ಕೆ ಅಂಕ ಸಿಗುತ್ತದೆ'],
    'See the leaderboard': ['ലീഡർബോർഡ് കാണൂ', 'लीडरबोर्ड देखें', 'ಲೀಡರ್‌ಬೋರ್ಡ್ ನೋಡಿ'],
    'You can show your own business here, free': ['നിങ്ങളുടെ ബിസിനസ് ഇവിടെ സൗജന്യമായി കാണിക്കാം', 'आप अपना व्यवसाय यहाँ मुफ़्त दिखा सकते हैं', 'ನಿಮ್ಮ ವ್ಯಾಪಾರವನ್ನು ಇಲ್ಲಿ ಉಚಿತವಾಗಿ ತೋರಿಸಬಹುದು'],
    'Relatives order from you on WhatsApp': ['ബന്ധുക്കൾ WhatsApp വഴി നിങ്ങളോട് ഓർഡർ ചെയ്യും', 'रिश्तेदार WhatsApp पर आपसे ऑर्डर करते हैं', 'ಸಂಬಂಧಿಕರು WhatsApp ನಲ್ಲಿ ನಿಮಗೆ ಆರ್ಡರ್ ಮಾಡುತ್ತಾರೆ'],
    'Show my business': ['എന്റെ ബിസിനസ് കാണിക്കൂ', 'मेरा व्यवसाय दिखाएँ', 'ನನ್ನ ವ್ಯಾಪಾರ ತೋರಿಸಿ'],
    'You can get family news on this phone': ['കുടുംബ വാർത്തകൾ ഈ ഫോണിൽ കിട്ടും', 'परिवार की खबरें इस फ़ोन पर मिल सकती हैं', 'ಕುಟುಂಬದ ಸುದ್ದಿ ಈ ಫೋನ್‌ನಲ್ಲಿ ಪಡೆಯಬಹುದು'],
    'Birthdays, messages and news, also when RootMap is closed': ['ജന്മദിനങ്ങൾ, സന്ദേശങ്ങൾ, വാർത്തകൾ. RootMap അടച്ചിരിക്കുമ്പോഴും', 'जन्मदिन, संदेश और खबरें, RootMap बंद हो तब भी', 'ಹುಟ್ಟುಹಬ್ಬ, ಸಂದೇಶ ಮತ್ತು ಸುದ್ದಿ, RootMap ಮುಚ್ಚಿದ್ದರೂ ಸಹ'],
    'You can hear the stories of your elders': ['മുതിർന്നവരുടെ കഥകൾ കേൾക്കാം', 'आप अपने बड़ों की कहानियाँ सुन सकते हैं', 'ನಿಮ್ಮ ಹಿರಿಯರ ಕಥೆಗಳನ್ನು ಕೇಳಬಹುದು'],
    'In their own voice': ['അവരുടെ സ്വന്തം ശബ്ദത്തിൽ', 'उनकी अपनी आवाज़ में', 'ಅವರದೇ ಧ್ವನಿಯಲ್ಲಿ'],
    'Listen': ['കേൾക്കൂ', 'सुनें', 'ಕೇಳಿ'],
    'You can find any relative by name': ['ഏത് ബന്ധുവിനെയും പേരുകൊണ്ട് കണ്ടെത്താം', 'आप किसी भी रिश्तेदार को नाम से ढूँढ सकते हैं', 'ಯಾವುದೇ ಸಂಬಂಧಿಕರನ್ನು ಹೆಸರಿನಿಂದ ಹುಡುಕಬಹುದು'],
    'See their parents, children and how to reach them': ['അവരുടെ മാതാപിതാക്കൾ, മക്കൾ, ബന്ധപ്പെടാനുള്ള വഴി എന്നിവ കാണൂ', 'उनके माता-पिता, बच्चे और संपर्क का तरीका देखें', 'ಅವರ ತಂದೆತಾಯಿ, ಮಕ್ಕಳು ಮತ್ತು ಸಂಪರ್ಕಿಸುವ ದಾರಿ ನೋಡಿ'],
    'You can see who is online now': ['ഇപ്പോൾ ആരെല്ലാം ഓൺലൈനിലുണ്ടെന്ന് കാണാം', 'आप देख सकते हैं कि अभी कौन ऑनलाइन है', 'ಈಗ ಯಾರು ಆನ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದಾರೆ ಎಂದು ನೋಡಬಹುದು'],
    'Say hello while they are here': ['അവർ ഇവിടെയുള്ളപ്പോൾ ഒരു ഹലോ പറയൂ', 'जब वे यहाँ हैं तब नमस्ते कहें', 'ಅವರು ಇಲ್ಲಿರುವಾಗಲೇ ಹಲೋ ಹೇಳಿ'],
    'See who is here': ['ആരുണ്ടെന്ന് കാണൂ', 'देखें कौन है', 'ಯಾರಿದ್ದಾರೆ ನೋಡಿ'],
    'You can add your details just by chatting': ['ചാറ്റ് ചെയ്തുകൊണ്ട് തന്നെ വിവരങ്ങൾ ചേർക്കാം', 'आप चैट करके ही अपनी जानकारी जोड़ सकते हैं', 'ಚಾಟ್ ಮಾಡುತ್ತಲೇ ನಿಮ್ಮ ವಿವರ ಸೇರಿಸಬಹುದು'],
    'Answer one question at a time. You can also speak': ['ഒരു സമയം ഒരു ചോദ്യത്തിന് ഉത്തരം പറയൂ. സംസാരിക്കുകയും ചെയ്യാം', 'एक बार में एक सवाल का जवाब दें। बोल भी सकते हैं', 'ಒಮ್ಮೆಗೆ ಒಂದು ಪ್ರಶ್ನೆಗೆ ಉತ್ತರಿಸಿ. ಮಾತನಾಡಲೂಬಹುದು'],
    'Start': ['തുടങ്ങൂ', 'शुरू करें', 'ಪ್ರಾರಂಭಿಸಿ'],
    'How many people are in our family?': ['നമ്മുടെ കുടുംബത്തിൽ എത്ര പേരുണ്ട്?', 'हमारे परिवार में कितने लोग हैं?', 'ನಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ಎಷ್ಟು ಜನರಿದ್ದಾರೆ?'],
    'See the numbers, places and names': ['എണ്ണവും സ്ഥലങ്ങളും പേരുകളും കാണൂ', 'संख्या, जगहें और नाम देखें', 'ಸಂಖ್ಯೆ, ಸ್ಥಳ ಮತ್ತು ಹೆಸರುಗಳನ್ನು ನೋಡಿ'],
    'More relatives, more stories': ['കൂടുതൽ ബന്ധുക്കൾ, കൂടുതൽ കഥകൾ', 'जितने रिश्तेदार, उतनी कहानियाँ', 'ಹೆಚ್ಚು ಸಂಬಂಧಿಕರು, ಹೆಚ್ಚು ಕಥೆಗಳು'],
    'Send RootMap to a relative on WhatsApp': ['ഒരു ബന്ധുവിന് WhatsApp-ൽ RootMap അയയ്ക്കൂ', 'किसी रिश्तेदार को WhatsApp पर RootMap भेजें', 'ಒಬ್ಬ ಸಂಬಂಧಿಕರಿಗೆ WhatsApp ನಲ್ಲಿ RootMap ಕಳುಹಿಸಿ'],
    'You can make the letters bigger': ['അക്ഷരങ്ങൾ വലുതാക്കാം', 'आप अक्षर बड़े कर सकते हैं', 'ಅಕ್ಷರಗಳನ್ನು ದೊಡ್ಡದಾಗಿಸಬಹುದು'],
    'Easier to read for everyone': ['എല്ലാവർക്കും വായിക്കാൻ എളുപ്പം', 'सबके लिए पढ़ना आसान', 'ಎಲ್ಲರಿಗೂ ಓದಲು ಸುಲಭ'],
    'You can read RootMap in your own language': ['RootMap നിങ്ങളുടെ ഭാഷയിൽ വായിക്കാം', 'आप RootMap अपनी भाषा में पढ़ सकते हैं', 'RootMap ಅನ್ನು ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಓದಬಹುದು'],
    'Choose': ['തിരഞ്ഞെടുക്കൂ', 'चुनें', 'ಆಯ್ಕೆಮಾಡಿ'],
    'Watch your family tree play': ['നിങ്ങളുടെ കുടുംബവൃക്ഷം കാണൂ', 'अपना परिवार वृक्ष चलता हुआ देखें', 'ನಿಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷ ನೋಡಿ'],
    'See how everyone is connected, one by one': ['എല്ലാവരും എങ്ങനെ ബന്ധപ്പെട്ടിരിക്കുന്നു എന്ന് ഓരോരുത്തരായി കാണൂ', 'सब कैसे जुड़े हैं, एक-एक करके देखें', 'ಎಲ್ಲರೂ ಹೇಗೆ ಸಂಬಂಧಿಸಿದ್ದಾರೆ ಎಂದು ಒಬ್ಬೊಬ್ಬರಾಗಿ ನೋಡಿ'],
    'Play': ['കളിക്കൂ', 'चलाएँ', 'ಆಡಿ'],
    'How well do you know your family?': ['നിങ്ങളുടെ കുടുംബത്തെ എത്ര അറിയാം?', 'आप अपने परिवार को कितना जानते हैं?', 'ನಿಮ್ಮ ಕುಟುಂಬ ನಿಮಗೆ ಎಷ್ಟು ಗೊತ್ತು?'],
    '7 picture questions. Invite someone to play with you': ['7 ചിത്ര ചോദ്യങ്ങൾ. ഒരാളെ കൂടെ കളിക്കാൻ വിളിക്കൂ', '7 तस्वीर वाले सवाल। किसी को साथ खेलने बुलाएँ', '7 ಚಿತ್ರ ಪ್ರಶ್ನೆಗಳು. ಜೊತೆಗೆ ಆಡಲು ಯಾರನ್ನಾದರೂ ಕರೆಯಿರಿ'],
    'Ask the whole family': ['കുടുംബത്തോട് മുഴുവൻ ചോദിക്കൂ', 'पूरे परिवार से पूछें', 'ಇಡೀ ಕುಟುಂಬವನ್ನು ಕೇಳಿ'],
    'Make a poll: where to meet, what to cook, which date': ['ഒരു പോൾ ഉണ്ടാക്കൂ: എവിടെ കാണാം, എന്ത് പാചകം ചെയ്യാം, ഏത് ദിവസം', 'पोल बनाएँ: कहाँ मिलें, क्या पकाएँ, कौन सी तारीख', 'ಪೋಲ್ ಮಾಡಿ: ಎಲ್ಲಿ ಭೇಟಿ, ಏನು ಅಡುಗೆ, ಯಾವ ದಿನ'],
    'One chat for your whole family': ['കുടുംബത്തിന് മുഴുവൻ ഒരു ചാറ്റ്', 'पूरे परिवार के लिए एक चैट', 'ಇಡೀ ಕುಟುಂಬಕ್ಕೆ ಒಂದು ಚಾಟ್'],
    'Make a family group and talk together': ['ഒരു കുടുംബ ഗ്രൂപ്പ് ഉണ്ടാക്കി ഒരുമിച്ച് സംസാരിക്കൂ', 'परिवार का ग्रुप बनाएँ और साथ बात करें', 'ಕುಟುಂಬದ ಗುಂಪು ಮಾಡಿ ಒಟ್ಟಿಗೆ ಮಾತನಾಡಿ'],
    'Open chats': ['ചാറ്റുകൾ തുറക്കൂ', 'चैट खोलें', 'ಚಾಟ್\u200cಗಳನ್ನು ತೆರೆಯಿರಿ'],
    'Buy from your own relatives, or show your shop here': ['ബന്ധുക്കളിൽ നിന്ന് വാങ്ങൂ, അല്ലെങ്കിൽ നിങ്ങളുടെ കട കാണിക്കൂ', 'अपने रिश्तेदारों से खरीदें, या अपनी दुकान यहाँ दिखाएँ', 'ನಿಮ್ಮ ಸಂಬಂಧಿಕರಿಂದ ಖರೀದಿಸಿ, ಅಥವಾ ನಿಮ್ಮ ಅಂಗಡಿ ತೋರಿಸಿ'],
    'See the shops': ['കടകൾ കാണൂ', 'दुकानें देखें', 'ಅಂಗಡಿಗಳನ್ನು ನೋಡಿ'],
    'A wedding or a gathering?': ['കല്യാണമോ ഒത്തുചേരലോ?', 'शादी या मिलन?', 'ಮದುವೆ ಅಥವಾ ಕೂಟವೇ?'],
    'Tell everyone the date and see who is coming': ['എല്ലാവരോടും തീയതി പറയൂ, ആരൊക്കെ വരുന്നു എന്ന് കാണൂ', 'सबको तारीख बताएँ और देखें कौन आ रहा है', 'ಎಲ್ಲರಿಗೂ ದಿನಾಂಕ ತಿಳಿಸಿ, ಯಾರು ಬರುತ್ತಾರೆ ನೋಡಿ'],
    'Ask anything about the family': ['കുടുംബത്തെക്കുറിച്ച് എന്തും ചോദിക്കൂ', 'परिवार के बारे में कुछ भी पूछें', 'ಕುಟುಂಬದ ಬಗ್ಗೆ ಏನು ಬೇಕಾದರೂ ಕೇಳಿ'],
    'For example: who is the brother of my grandfather?': ['ഉദാഹരണം: എന്റെ മുത്തച്ഛന്റെ സഹോദരൻ ആരാണ്?', 'जैसे: मेरे दादा के भाई कौन हैं?', 'ಉದಾಹರಣೆ: ನನ್ನ ಅಜ್ಜನ ಸಹೋದರ ಯಾರು?'],
    'Ask now': ['ഇപ്പോൾ ചോദിക്കൂ', 'अभी पूछें', 'ಈಗ ಕೇಳಿ'],
    'Never miss family news': ['കുടുംബ വാർത്തകൾ നഷ്ടപ്പെടുത്തരുത്', 'परिवार की कोई ख़बर न छूटे', 'ಕುಟುಂಬದ ಸುದ್ದಿ ತಪ್ಪಿಸಿಕೊಳ್ಳಬೇಡಿ'],
    'Get birthdays, messages and news on this phone': ['ജന്മദിനങ്ങളും സന്ദേശങ്ങളും വാർത്തകളും ഈ ഫോണിൽ', 'जन्मदिन, संदेश और ख़बरें इस फ़ोन पर पाएँ', 'ಹುಟ್ಟುಹಬ್ಬ, ಸಂದೇಶ, ಸುದ್ದಿ ಈ ಫೋನ್\u200cನಲ್ಲಿ'],
    'Turn on': ['ഓൺ ചെയ്യൂ', 'चालू करें', 'ಆನ್ ಮಾಡಿ'],
    'A winner in our family': ['നമ്മുടെ കുടുംബത്തിലെ വിജയി', 'हमारे परिवार के विजेता', 'ನಮ್ಮ ಕುಟುಂಬದ ವಿಜೇತರು'],
    '{n} won {a}!': ['{n}-ന് {a} കിട്ടി!', '{n} ने {a} जीते!', '{n} ಅವರಿಗೆ {a} ಸಿಕ್ಕಿದೆ!'],
    'You won {a}!': ['നിങ്ങൾക്ക് {a} കിട്ടി!', 'आपने {a} जीते!', 'ನಿಮಗೆ {a} ಸಿಕ್ಕಿದೆ!'],
    'for adding family members': ['കുടുംബാംഗങ്ങളെ ചേർത്തതിന്', 'परिवार के सदस्य जोड़ने पर', 'ಕುಟುಂಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿದ್ದಕ್ಕೆ'],
    'Want to try your luck?': ['ഭാഗ്യം പരീക്ഷിക്കണോ?', 'अपनी किस्मत आज़माएँगे?', 'ನಿಮ್ಮ ಅದೃಷ್ಟ ಪರೀಕ್ಷಿಸುವಿರಾ?'],
    'A family story was saved': ['ഒരു കുടുംബ കഥ സൂക്ഷിച്ചു', 'एक पारिवारिक कहानी सहेजी गई', 'ಒಂದು ಕುಟುಂಬದ ಕಥೆ ಉಳಿಯಿತು'],
    'for getting {n} to tell a story': ['{n}-നെക്കൊണ്ട് കഥ പറയിച്ചതിന്', '{n} से कहानी सुनवाने पर', '{n} ಅವರಿಂದ ಕಥೆ ಹೇಳಿಸಿದ್ದಕ್ಕೆ'],
    'for recording a family story': ['ഒരു കുടുംബ കഥ റെക്കോർഡ് ചെയ്തതിന്', 'परिवार की कहानी रिकॉर्ड करने पर', 'ಕುಟುಂಬದ ಕಥೆ ರೆಕಾರ್ಡ್ ಮಾಡಿದ್ದಕ್ಕೆ'],
    'Ask your father or mother. Try yours!': ['നിങ്ങളുടെ അച്ഛനോടോ അമ്മയോടോ ചോദിക്കൂ!', 'अपने पिता या माता से पूछें। आप भी आज़माएँ!', 'ನಿಮ್ಮ ತಂದೆ ಅಥವಾ ತಾಯಿಯನ್ನು ಕೇಳಿ. ನೀವೂ ಪ್ರಯತ್ನಿಸಿ!'],
    'Try yours': ['നിങ്ങളും ശ്രമിക്കൂ', 'आप भी आज़माएँ', 'ನೀವೂ ಪ್ರಯತ್ನಿಸಿ'],
    'Topper of the week': ['ആഴ്ചയിലെ ടോപ്പർ', 'हफ़्ते के टॉपर', 'ವಾರದ ಟಾಪರ್'],
    'for the most points in a week': ['ഒരാഴ്ചയിൽ ഏറ്റവും കൂടുതൽ പോയിന്റിന്', 'हफ़्ते में सबसे ज़्यादा अंकों के लिए', 'ಒಂದು ವಾರದಲ್ಲಿ ಅತಿ ಹೆಚ್ಚು ಅಂಕಗಳಿಗೆ'],
    'The topper on Sunday night gets {a}': ['ഞായറാഴ്ച രാത്രി ഒന്നാമതുള്ളയാൾക്ക് {a}', 'रविवार रात के टॉपर को {a} मिलेंगे', 'ಭಾನುವಾರ ರಾತ್ರಿಯ ಟಾಪರ್‌ಗೆ {a}'],
    'Get {a} for a genuine story. Try yours!': ['യഥാർത്ഥ കഥയ്ക്ക് {a} നേടൂ. നിങ്ങളും ശ്രമിക്കൂ!', 'सच्ची कहानी पर {a} पाएँ। आप भी आज़माएँ!', 'ನಿಜವಾದ ಕಥೆಗೆ {a} ಪಡೆಯಿರಿ. ನೀವೂ ಪ್ರಯತ್ನಿಸಿ!'],
    'Meet the topper of the week': ['ഈ ആഴ്ചയിലെ ടോപ്പറെ കാണൂ', 'मिलिए इस हफ़्ते के टॉपर से', 'ಈ ವಾರದ ಟಾಪರ್ ಅನ್ನು ಭೇಟಿ ಮಾಡಿ'],
    'Want to be the next one?': ['അടുത്തത് നിങ്ങളാകണോ?', 'अगले टॉपर आप बनेंगे?', 'ಮುಂದಿನವರು ನೀವಾಗಬೇಕೇ?'],
    'Tap here to know how': ['എങ്ങനെയെന്ന് അറിയാൻ ഇവിടെ തൊടൂ', 'कैसे? जानने के लिए यहाँ छुएँ', 'ಹೇಗೆಂದು ತಿಳಿಯಲು ಇಲ್ಲಿ ಒತ್ತಿ'],
    'Who is still missing?': ['ഇനിയും ആരാണ് വിട്ടുപോയത്?', 'अभी कौन छूटा है?', 'ಇನ್ನೂ ಯಾರು ಬಿಟ್ಟುಹೋಗಿದ್ದಾರೆ?'],
    'OK, this card is hidden for today.': ['ശരി, ഇന്ന് ഇനി ഈ കാർഡ് ഇല്ല.', 'ठीक है, आज यह कार्ड नहीं दिखेगा।', 'ಸರಿ, ಇಂದು ಈ ಕಾರ್ಡ್ ಮತ್ತೆ ಬರುವುದಿಲ್ಲ.']
  };
})();
