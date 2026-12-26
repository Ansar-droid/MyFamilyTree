/* RootMap · Spin the wheel: "Add your family & try your luck" · Dec 21
 * Add a missing family member -> one spin. Some spins win money, until the budget is used. The winner types a UPI ID once; the admin checks the new
 * member and pays (Admin › Tools › Lucky wheel rewards).
 * Dec 24 (Ansar): as soon as a person is added, by any way of adding, the wheel opens by itself over the screen (openWheel). There is no Spin button: a tap or a swipe on the wheel spins it.
 * The SERVER picks the result; this wheel only shows it. Slices of type "show" are drawn but never land.
 * Loaded after index.html's main script; talks to it through window.RM_BRIDGE. Backend: backend/Rewards.gs.
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  var K = { cfg: 'rm_spin_cfg_v1', cred: 'rm_spin_cred_v1', hide: 'rm_spin_hide_v1', wins: 'rm_spin_wins_v1', earned: 'rm_earned_v1' };
  var SP = { cfg: null, old: false, booted: false, spinning: false, rot: 0 };
  var COLORS = ['#1f3a5f', '#f08c00', '#2b8a3e', '#c2255c', '#1c7ed6', '#7048e8', '#0f8b8d', '#e8590c'];
  var REL = {
    son: ['👦', 'Son'], daughter: ['👧', 'Daughter'], wife: ['👰', 'Wife'], husband: ['🤵', 'Husband'],
    father: ['👨', 'Father'], mother: ['👩', 'Mother'], brother: ['🧑', 'Brother'], sister: ['👩‍🦱', 'Sister']
  };

  /* ------------------------------ small helpers ------------------------------ */
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function S() { return B().S; }
  function isAdmin() { return B().isAdmin ? B().isAdmin() : !!(S().me && S().me.isAdmin); }
  function digits(v) { return String(v || '').replace(/\D/g, ''); }
  function pkey(v) { var d = digits(v); if (d.indexOf('00') === 0) d = d.slice(2); if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1); if (d.length === 10) d = '91' + d; return d.length >= 11 && d.length <= 15 ? d : ''; }
  function rupee(n) { return '₹' + (Number(n) || 0).toLocaleString('en-IN'); }
  function siteUrl() { return location.origin + location.pathname; }
  function myPhone() { var w = B().savedSubmitter ? B().savedSubmitter() : {}; return w.phone || ''; }
  function err(e) {
    var m = String(e && e.message || e);
    if (/Unknown action: spin/.test(m)) { SP.old = true; return tr('The lucky wheel needs the new Apps Script (Rewards.gs). Ask the admin to update it.'); }
    return m;
  }
  /** Ansar chose (Dec 23, decision card): promise only prizes that a spin can win. An older headline in the Settings tab that names ₹1000 is not shown. */
  function pts() { return !!(SP.cfg && SP.cfg.pts); } // RM_WEEK: from the first Monday of the weekly rewards the wheel gives points, no money
  function headline() { if (pts()) return '🍀 Add a relative and spin for points!'; var h = SP.cfg && SP.cfg.headline || ''; return !h || /1,?000/.test(h) ? '🎁 Surprise cash prizes for you!' : h; }
  function spinLink() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'spin.html'; }
  /** The whole flow in 4 steps (Ansar, Dec 21: "make it crystal clear"). on = the step the person is at now. */
  function stepsHtml(on, compact) {
    var st = [['➕', 'Add a missing family member', 'Someone who is not in RootMap yet'], ['🍀', 'Spin the wheel', 'One spin for each new member'],
      ['💳', 'Won? Type your UPI ID', 'GPay, PhonePe, Paytm…'], ['✅', 'Admin checks and sends your reward to UPI', 'After the new member is approved']];
    if (pts()) st = [st[0], ['🍀', 'Spin the wheel for points', 'One spin for each new member'], ['📷', 'Add photo, birth year and place', 'A full profile counts for the weekly rewards'], ['👛', 'Payments are settled every Monday', 'See everything in My wallet. A new count starts every Monday.']];
    return '<ol class="sp-steps' + (compact ? ' sp-compact' : '') + '">' + st.map(function (x, i) {
      return '<li class="' + (i + 1 === on ? 'on' : i + 1 < on ? 'done' : '') + '"><span class="sp-n">' + (i + 1 < on ? '✓' : i + 1) + '</span><span class="sp-ic">' + x[0] + '</span><span class="sp-tx"><b>' + esc(tr(x[1])) + '</b>' + (compact ? '' : '<small>' + esc(tr(x[2])) + '</small>') + '</span></li>';
    }).join('') + '</ol>';
  }
  /** A short true line about the prizes. The amounts and which spin wins are not shown (Ansar, Dec 23). Nothing when the budget is used up. */
  /** RM_WEEK: rewards add up, the admin pays every Monday (Ansar, Dec 25; before that once in 24 hours). */
  function waitHtml() { return '<div class="sp-wait no-tr"><b>⏳ ' + esc(tr('Your rewards add up. Payments are settled every Monday.')) + '</b><small>' + esc(tr('After that, please check your UPI app or wallet.')) + '</small></div>'; }
  /** RM_FAIR: the wheel is luck, this is certain. */
  function fairHtml() { var c = SP.cfg; return c && c.help ? '<div class="sp-fair no-tr">🌳 <b>' + esc(tf('At least {a} for every member the admin approves', { a: rupee(c.help) })) + '</b></div>' : ''; }
  function prizeHtml() {
    var c = SP.cfg; if (pts()) return window.RMWeek && window.RMWeek.plan() ? '<button type="button" class="sp-prizes no-tr" data-wk="how" style="width:100%;font:inherit"><b>📋 ' + esc(tr(window.RMWeek.inf() ? 'Influencers earn money every week' : 'Full profiles earn money every week')) + '</b><small>' + esc(tr(window.RMWeek.inf() ? 'Share your link, complete profiles, get likes. Tap to see how.' : 'Add photo, birth year and place too. Tap to see how.')) + '</small></button>' : '';
    if (!c || !c.wins || !(c.left > 0)) return '';
    return '<div class="sp-prizes no-tr"><b>🎁 ' + esc(tr('Some spins win a surprise cash prize')) + '</b><small>' + esc(tr('Not every spin wins money, but every new member gives you points.')) + '</small></div>';
  }
  /** RM_ONLY: only a logged-in influencer sees rewards, points and streaks (weekly.js decides). */
  function sees() { return !!(window.RMWeek && window.RMWeek.sees && window.RMWeek.sees()); }
  function ready() { return !!(SP.cfg && SP.cfg.on && !SP.old); }
  function live() { return ready() && sees(); }
  function budgetLeft() { return pts() ? 1 : SP.cfg ? SP.cfg.left : 0; }

  /* ------------------------------ spins earned ("credits") ------------------------------ */
  function creds() { return lsGet(K.cred, []).filter(function (c) { return Date.now() - c.at < 7 * 864e5; }); }
  function addCred(c) { var l = creds().filter(function (x) { return x.rid !== c.rid; }); l.unshift(c); lsSet(K.cred, l.slice(0, 30)); }
  function dropCred(rid) { lsSet(K.cred, creds().filter(function (x) { return x.rid !== rid; })); }

  /* W.pend: people added on this page whose save is still on its way: {op, name, rid, want}. W.soon: the wheel opens in a moment. */
  var W = { el: null, pend: [], soon: 0, cur: null, demo: false, adm: [] }; // adm: spins of the admin, for fun (RM_ADMIN_SPIN)
  function isStandIn(p) { return !!p && p.placeholder === 'YES'; } // "Father of X", made only to link brothers and sisters: not a person somebody added
  function canSpin(rq) { return !!rq && rq.type === 'add_person' && !isStandIn(rq.person); }
  /** queueSave() calls this the moment somebody is added, before the server has answered: the wheel is on the screen at once. */
  function onQueue(op, rq, saved) {
    if (!canSpin(rq) || !sees()) return; // RM_ONLY: no wheel for the others
    var name = (rq.person && rq.person.name) || '';
    if (isAdmin()) { // RM_ADMIN_SPIN: spins like everyone, no money, nothing is counted
      var a = { name: name }; W.adm.push(a);
      if (saved && saved.catch) saved.catch(function () { W.adm = W.adm.filter(function (x) { return x !== a; }); if (W.el && !SP.spinning) note(tf('{n} could not be saved, so there is no spin for it yet.', { n: name }), true); });
      soon(); return;
    }
    if (!pkey(rq.submitter && rq.submitter.phone)) return;
    var p = { op: op, name: name };
    W.pend.push(p);
    if (saved && saved.catch) saved.catch(function () { // not saved: no spin for this one
      W.pend = W.pend.filter(function (x) { return x !== p; });
      if (!W.el) return;
      if (W.cur === p) { stopFree(); W.cur = null; note(tf('{n} could not be saved, so there is no spin for it yet.', { n: name }), true); } else paintWheel();
    });
    soon();
  }
  /** The wheel, a blink later: several names saved together share one wheel, and the next screen opens under it first. */
  function soon() {
    if (W.el) { paintWheel(); return; }
    if (!SP.cfg && !SP.old) { load().then(function () { if (live()) soon(); }).catch(function (e) { err(e); }); return; }
    if (!live() || budgetLeft() <= 0) return;
    clearTimeout(W.soon);
    W.soon = setTimeout(function () { W.soon = 0; if (W.adm.length) openWheel('', true); else if (W.pend.length || creds().length) openWheel(); else done(); }, 350);
  }
  function isOpen() { return !!(W.el || W.soon); }
  function done() { if (B().spinDone) B().spinDone(); }
  /** api() in index.html calls this after every saved "submitRequest" (any add path: quick add, full form, helper chat, outbox). */
  function onApi(body, data) {
    if (window.RMWeek && body && body.request) window.RMWeek.stale(); // RM_WEEK
    var rq = body && body.request;
    if (!canSpin(rq) || !data || !/^R[0-9a-f]{8}$/.test(String(data.id || '')) || isAdmin()) return;
    var sub = rq.submitter || {}, name = (rq.person && rq.person.name) || '';
    if (!pkey(sub.phone)) return;
    addCred({ rid: data.id, phone: sub.phone, who: sub.name || '', added: name, at: Date.now() });
    paintHome();
    var p = body.opId && W.pend.filter(function (x) { return x.op === body.opId; })[0];
    if (p) {
      W.pend = W.pend.filter(function (x) { return x !== p; });
      if (W.cur === p) { W.cur = null; if (p.want) { play(data.id); return; } }
      if (W.el) paintWheel(); else if (!W.soon && live() && budgetLeft() > 0) banner(name); // the wheel was closed before the save was through
      return;
    }
    if (!body.opId) { soon(); return; }
    if (live() && budgetLeft() > 0) banner(name); // kept from an earlier visit and sent now
  }
  /** Small bar at the bottom, only when the wheel cannot open by itself. */
  function banner(name) { bar('🍀', tr('You unlocked a spin!'), (name ? name + ' · ' : '') + tr('Try your luck'), 'data-spin-open', tr('Spin now'), 20000); }
  function bar(ico, title, sub, attr, btn, ms) {
    css();
    var old = $('#spBanner'); if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'spBanner'; d.className = 'sp-banner no-tr';
    d.innerHTML = '<span class="sp-bwheel">' + ico + '</span><div><b>' + esc(title) + '</b><div class="small">' + esc(sub) + '</div></div>' +
      '<button type="button" class="btn ok small" ' + attr + '>' + esc(btn) + '</button><button type="button" class="link" data-sp-bx aria-label="Close">✕</button>';
    document.body.appendChild(d);
    var t = setInterval(function () { // hidden while somebody types: only the seconds it can be seen count
      if (!d.isConnected) { clearInterval(t); return; }
      if (getComputedStyle(d).visibility !== 'hidden' && (ms -= 1000) <= 0) { clearInterval(t); d.remove(); }
    }, 1000);
  }

  /* ------------------------------ data ------------------------------ */
  function load() {
    SP.at = Date.now();
    return B().api('spinState', { phone: myPhone() }).then(function (d) { SP.old = false; if (d.earned) { lsSet(K.earned, d.earned); paintEarned(); } SP.cfg = d; lsSet(K.cfg, d); markUsed(d); return d; });
  }
  function markUsed(d) { if (d && d.mine && d.mine.used) d.mine.used.forEach(function (rid) { dropCred(rid); }); if (d && d.mine) lsSet(K.wins, d.mine.wins || []); }

  /* ------------------------------ home card ------------------------------ */
  function homeHtml() {
    if (!B() || SP.old) return '';
    css();
    return '<div id="rmSpinHome">' + homeInner() + '</div>';
  }
  function homeInner() {
    if (!live() || isAdmin()) return '';
    var n = creds().length, wins = lsGet(K.wins, []).filter(function (x) { return x.status !== 'given' && x.status !== 'rejected'; }) /* RM_GIFT */, left = budgetLeft();
    var w = wins.filter(function (x) { return x.status === 'won' && !x.upi; })[0] || wins.filter(function (x) { return x.status === 'won'; })[0] || wins[0];
    if (w) {
      var due = wins.filter(function (x) { return x.status === 'won'; }), sum = (due.length ? due : wins).reduce(function (a, x) { return a + (Number(x.amount) || 0); }, 0); // what is on the way, or all of it once paid
      return '<div class="sp-hcard"><span class="big">🎉</span><div><b>' + esc(tr('You won')) + ' ' + rupee(sum) + '</b><div class="small muted">' +
        esc(w.status === 'paid' ? tr('Paid to your UPI. Thank you! Share it and invite the family to try their luck.') : w.upi ? tr('The admin will check and send it to your UPI.') : tr('Add your UPI ID so the admin can send it.')) + '</div>' + (due.length ? waitHtml() : '') + (n ? '' : fairHtml() + prizeHtml()) +
        '<div class="sp-hbtns">' + (n ? '<button type="button" class="btn ok small" data-spin-open>🍀 <span>Spin now</span>' + (n > 1 ? ' <b class="no-tr">×' + n + '</b>' : '') + '</button>' : '') +
        (!w.upi && w.status !== 'paid' ? '<button type="button" class="btn ok small" data-sp-upi="' + esc(w.id) + '">💳 <span>Add UPI ID</span></button>' : '') +
        (w.status === 'paid' ? '<button type="button" class="btn ok small" data-sp-share="2">📤 <span>Tell the family</span></button>' : '') +
        '<button type="button" class="btn light small" data-sp-add>＋ <span>Add missing members</span></button></div>' + giveBox(due.filter(function (x) { return !x.gave; }), myPhone()) + '</div></div>';
    }
    if (left <= 0 && !n) return '';
    if (lsGet(K.hide, 0) > Date.now() && !n) return '';
    return '<div class="sp-hcard"><span class="big sp-hspin">🍀</span><div style="flex:1;min-width:0"><b class="sp-head">' + esc(tr(headline())) + '</b>' +
      '<div class="small">' + (left > 0 && !pts() ? '<span class="sp-left">' + rupee(left) + ' ' + esc(tr('left')) + '</span>' : '') + '</div>' +
      fairHtml() + prizeHtml() + '<details class="sp-more"><summary>' + esc(tr('Want to know how?')) + '</summary>' + stepsHtml(n ? 2 : 1, true) + '</details>' + /* RM_AUDIT: the steps open with a tap */
      '<div class="sp-hbtns">' + (n ? '<button type="button" class="btn ok small" data-spin-open>🍀 <span>Spin now</span>' + (n > 1 ? ' <b class="no-tr">×' + n + '</b>' : '') + '</button>' : '') +
      '<button type="button" class="btn ' + (n ? 'light' : 'ok') + ' small" data-sp-add>＋ <span>Add & spin</span></button></div></div>' +
      (n ? '' : '<button type="button" class="link" data-sp-hhide aria-label="Hide">✕</button>') + '</div>';
  }
  function paintHome() { var h = document.getElementById('rmSpinHome'); if (h) { h.innerHTML = homeInner(); try { B().translate(h); } catch (e) { /* ignore */ } } }

  /* ------------------------------ RM_EARNED: "Who earned money" on Home ------------------------------ */
  function earnedHtml() {
    if (!B()) return '';
    css();
    if (SP.booted && Date.now() - (SP.at || 0) > 60000) load().then(paintHome).catch(function (e) { err(e); }); // back on Home: new prizes and payments
    return '<div id="rmEarned">' + earnedInner() + '</div>';
  }
  function earnedInner() {
    var l = lsGet(K.earned, []); if (!l.length || !sees()) return '';
    var me = B().meId(), sum = l.reduce(function (a, x) { return a + x.a; }, 0), FROM = { p: '📋 Weekly rewards', b: '🎡 Weekly spin', h: '🌳 Adding members', w: '🍀 Lucky wheel', s: '🎤 Family story', t: '👑 Topper of the week', c: '⏳ Countdown prize' };
    var row = function (x, i) {
      var p = x.id && S().byId[x.id], due = x.a - x.p, self = p && x.id === me;
      return '<button type="button" class="er-r' + (self ? ' self' : '') + '"' + (self ? ' data-er-mine' : p ? ' data-er-open="' + esc(x.id) + '"' : ' disabled') + '><span class="er-av">' + (p ? B().avatarInner(p) : esc(x.n.charAt(0).toUpperCase())) + '</span>' +
        '<span class="er-g"><b>' + esc(p ? p.name : x.n) + (self ? ' (' + esc(tr('You')) + ')' : '') + '</b><small>' + x.k.split('').map(function (k) { return FROM[k] ? esc(tr(FROM[k])) : ''; }).filter(Boolean).join(' · ') + '</small></span>' +
        '<span class="er-a"><b>' + rupee(x.a) + '</b>' + (x.p > 0 ? '<small class="ok">✅ ' + (due > 0 ? esc(tf('{a} paid', { a: rupee(x.p) })) : esc(tr('Paid'))) + '</small>' : '') + (due > 0 ? '<small>⏳ ' + (x.p > 0 ? esc(tf('{a} not paid yet', { a: rupee(due) })) : esc(tr('Not paid yet'))) + '</small>' : '') + '</span></button>';
    };
    // RM_HOME3: everybody in one row of faces; "Show details" opens the list
    var faces = '<div class="er-fs">' + l.map(function (x) {
      var p = x.id && S().byId[x.id], self = p && x.id === me, nm = self ? tr('You') : (p ? p.name : x.n).split(/\s+/)[0];
      return '<button type="button" class="er-f' + (self ? ' self' : '') + '"' + (self ? ' data-er-mine' : p ? ' data-er-open="' + esc(x.id) + '"' : ' disabled') + '><span class="er-av">' + (p ? B().avatarInner(p) : esc(x.n.charAt(0).toUpperCase())) + '</span><small>' + esc(nm) + '</small><b>' + rupee(x.a) + '</b><span class="' + (x.a > x.p ? '' : 'ok') + '">' + esc(tr(x.a > x.p ? 'Not paid yet' : 'Paid')) + '</span></button>';
    }).join('') + '</div>';
    var mineE = me && l.filter(function (x) { return x.id === me; })[0], dueE = mineE ? mineE.a - mineE.p : 0; // RM_GIFTBACK: ask the winner here too. Not paid yet: a share is kept back; paid: they send a share
    var ask = !mineE ? '' : dueE > 0 && (dueE >= 10 || mineE.p < 10) ? '<div class="sn-give" data-give="go" data-a="' + dueE + '"></div>' : mineE.p >= 10 ? '<div class="sn-give" data-give="paid" data-a="' + mineE.p + '"></div>' : '';
    return '<div class="er-card no-tr"><div class="er-h"><b>💰 ' + esc(tr('Who earned money')) + '</b><small>' + esc(tf('{n} members earned {a}', { n: l.length, a: rupee(sum) })) + '</small></div>' + (SP.earnAll ? l.map(row).join('') : faces) + ask +
      '<div class="er-bt"><button type="button" class="btn light small er-all" data-er-all>' + esc(tr(SP.earnAll ? 'Show less' : 'Show details')) + '</button><button type="button" class="btn light small er-all" data-er-mine>' + esc(tr('My wallet')) + ' ›</button></div></div>'; // RM_MYEARN
  }
  /* ------------------------------ RM_MYEARN: my own prizes and gifts, one line each ------------------------------ */
  var ME = { d: null, me: '' };
  function openEarnings() {
    B().ensureMember(function () {
      css(); var me = B().meId(); if (ME.me !== me) { ME.d = null; ME.me = me; }
      if (B().navAs) B().navAs('earn', openEarnings);
      B().openSheet('<div class="no-tr"><h2 class="pf-ttl" style="margin:0 36px 8px 0">' + (window.RMPoints && window.RMPoints.pic ? window.RMPoints.pic('wallet') : '👛 ') + esc(tr('My wallet')) + '</h2>' + (window.RMPoints ? window.RMPoints.wallet() : '') /* RM_FLY */ + (window.RMWeek ? window.RMWeek.walletHtml() : '') /* RM_WEEK */ + '<div id="myEarn">' + (ME.d ? myInner() : '<p class="muted">' + esc(tr('Loading…')) + '</p>') + '</div></div>');
      $('#sheetContent').onclick = null;
      B().socialApiSoft('spinMyEarnings', {}).then(function (d) { if (B().meId() !== me) return; ME.d = d; var h = document.getElementById('myEarn'); if (h) h.innerHTML = myInner(); })
        .catch(function (e) { var h = document.getElementById('myEarn'); if (h && !ME.d) h.innerHTML = '<p class="muted">' + esc(/Unknown action/.test(e.message) ? tr('This page opens after the admin updates RootMap.') : /NOT_MEMBER/.test(e.message) ? tr('Please log out and log in again to see your earnings.') : tr(e.message)) + '</p>'; });
    }, 'Log in to see your earnings.');
  }
  function myDay(v) { var d = new Date(String(v).length === 10 ? v + 'T12:00:00' : v); return v && !isNaN(d) ? d.toLocaleDateString(({ ml: 'ml-IN', hi: 'hi-IN', kn: 'kn-IN' })[document.documentElement.lang] || 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function myInner() {
    var d = ME.d, mine = lsGet(K.wins, []), NAME = { p: ['📋', 'Weekly rewards'], b: ['🎡', 'Weekly spin'], a: ['🏅', 'Weekly award'], h: ['🌳', 'Adding members'], w: ['🍀', 'Lucky wheel'], s: ['🎤', 'Family story'], t: ['👑', 'Topper of the week'], c: ['⏳', 'Countdown prize'] };
    var gave = d.l.reduce(function (a, x) { return a + (x.s === 'no' ? 0 : x.g); }, 0) + d.gifts.reduce(function (a, x) { return a + (x.s === 'received' ? x.n : 0); }, 0);
    var row = function (ico, name, sub, amt, st, btn) { return '<div class="me-r"><span class="me-i">' + ico + '</span><span class="er-g"><b>' + esc(name) + '</b><small>' + esc(sub) + '</small><small class="me-s ' + st[0] + '">' + st[1] + ' ' + esc(st[2]) + '</small>' + (btn || '') + '</span><b class="me-n ' + st[0] + '">' + amt + '</b></div>'; };
    var win = function (x) {
      var due = Math.max(0, x.n - x.g), k = NAME[x.k] || ['🎁', 'Reward'], btn = '', st;
      if (x.s === 'paid') st = ['ok', '✅', x.pd ? tf('Paid on {d}. Please check your UPI app.', { d: myDay(x.pd) }) : tr('Paid')];
      else if (x.s === 'given') st = ['', '💚', tr('You gave all of it to the family')];
      else if (x.s === 'no') st = ['no', '✕', tr('Not paid: the admin did not accept this member')];
      else if (x.s === 'ready') { st = ['', '🎁', tr('Scratch the card to see your prize')]; btn = '<button type="button" class="btn ok" data-sc-open>' + esc(tr('Scratch now')) + '</button>'; }
      else if (x.s === 'scratched') { st = ['', '⏳', tr('Not paid yet')]; btn = '<button type="button" class="btn ok" data-sc-open>' + esc(tr('Tell us where to send it')) + '</button>'; }
      else {
        st = ['', '⏳', x.s === 'check' ? tr('The admin checks the new member first') : x.to ? tf('Will be sent to {t}', { t: x.to }) : tr('Not paid yet')];
        if (x.k === 'w' && !x.to) { if (mine.some(function (y) { return y.id === x.id; })) btn = '<button type="button" class="btn ok" data-sp-upi="' + esc(x.id) + '">💳 ' + esc(tr('Add UPI ID')) + '</button>'; else if (x.s === 'wait') st[2] = tr('Not paid yet. The admin will ask you for your UPI ID.'); }
      }
      var sub = (x.k === 'w' && x.who ? tf('For adding {n}', { n: x.who }) + ' · ' : '') + (x.c ? tf('Score {n}', { n: x.c }) + ' · ' : '') + (x.w ? tf('Week of {d}', { d: myDay(x.w) }) : x.k === 'c' ? tf('Started on {d}', { d: myDay(x.at) }) : myDay(x.at)) + (x.g && x.s !== 'given' && x.s !== 'no' ? ' · ' + tf('{a} given to the family', { a: rupee(x.g) }) : '');
      return row(k[0], tr(k[0] + ' ' + k[1]).replace(/^\S+\s/, ''), sub, x.s === 'ready' ? '₹?' : x.s === 'given' ? rupee(x.n) : x.s === 'no' ? '<s>' + rupee(x.n) + '</s>' : '+' + rupee(due), st, btn);
    };
    /* RM_GIFTBACK: "Do you want to sponsor the family with it?" for every prize that is still to be paid, then for the money they have */
    var open = d.l.filter(function (x) { return x.n - x.g > 0 && !x.g && ['wait', 'check', 'scratched'].indexOf(x.s) !== -1; }), give = function (kind, name, l) { return l.length ? '<div class="sn-give" data-give="' + kind + '" data-t="' + esc(name) + '" data-ids="' + esc(l.map(function (x) { return x.id.replace(/^prize/, ''); }).join(',')) + '" data-a="' + l.reduce(function (a, x) { return a + x.n; }, 0) + '" data-phone="' + esc(myPhone()) + '"></div>' : ''; }, of = function (k) { return open.filter(function (x) { return k.indexOf(x.k) !== -1; }); };
    var gives = give('spin', '🍀 Lucky wheel', of('w')) + of('sthpb').map(function (x) { return give('card', NAME[x.k].join(' '), [x]); }).join('') + of('c').map(function (x) { return give('prize', NAME.c.join(' '), [x]); }).join('') + (d.p >= 10 ? '<div class="sn-give" data-give="paid" data-a="' + d.p + '"></div>' : '');
    var gift = function (x) { return row('🎁', x.t || tr('Sponsor the family'), myDay(x.at), rupee(x.n), x.s === 'received' ? ['ok', '✅', tr('Received. Thank you!')] : x.s === 'notfound' ? ['no', '✕', tr('The admin could not find this payment')] : ['', '⏳', tr('The admin is checking it')]); };
    var box = function (t, n, c) { return '<div class="' + (c || '') + '"><small>' + esc(tr(t)) + '</small><b>' + rupee(n) + '</b></div>'; };
    var hp = d.help, fair = !hp ? '' : '<div class="me-fair"><b>🌳 ' + esc(tf('{n} approved members × {a} = {s}', { n: hp.n, a: rupee(hp.each), s: rupee(hp.n * hp.each) })) + '</b><small>' + esc(hp.due > 0 ? tf('You have {a} from the wheel and bonus so far. The admin adds {b} more.', { a: rupee(hp.w + hp.b), b: rupee(hp.due) }) : tr('You have at least this much already. Every new approved member adds more.')) + (hp.over ? '<br>' + esc(tr('For members sent before the weekly rewards started.')) : '') + '</small></div>'; // RM_FAIR
    return '<div class="me-top">' + box('Earned', d.a) + box('Paid to you', d.p, 'ok') + box('Coming on Monday', d.a - d.p) + '</div>' + (d.a > d.p ? waitHtml() : '') + (gave ? '<p class="me-gave">💚 ' + esc(tf('You gave {a} to the family. Thank you!', { a: rupee(gave) })) + '</p>' : '') + fair + gives +
      (d.l.length ? '<h3 class="me-h">' + esc(tr('Money you won')) + '</h3>' + d.l.map(win).join('') : '<div class="okbox" style="margin-top:12px"><b>' + esc(tr('No prize yet')) + '</b>' + (!sees() ? '</div>' : '<br>' + esc(tr(window.RMWeek && window.RMWeek.live() ? window.RMWeek.inf() === 1 ? 'Join as an influencer to earn money every week.' : 'Complete profiles with photo, birth year and place. Full profiles earn money every week.' : 'Add a missing family member and spin the wheel to try your luck.')) + '<br>' + (window.RMWeek && window.RMWeek.live() ? '<button type="button" class="btn ok" data-wk="list" style="margin-top:10px">📋 ' + esc(tr('Complete a profile')) + '</button>' : '<button type="button" class="btn ok" data-sp-add style="margin-top:10px">＋ ' + esc(tr('Add & spin')) + '</button>') + '</div>')) +
      (d.gifts.length ? '<h3 class="me-h">' + esc(tr('Money you gave as a sponsor')) + '</h3>' + d.gifts.map(gift).join('') : '') +
      '<p class="muted small" style="margin-top:14px">🔒 ' + esc(tr('Only you see this list. The Home card shows the family your total only.')) + '</p>';
  }
  function paintEarned() { var h = document.getElementById('rmEarned'); if (h) h.innerHTML = earnedInner(); }

  /* ------------------------------ add a member (the key to a spin) ------------------------------ */
  function contactsOk() { return 'contacts' in navigator && 'ContactsManager' in window; }
  /** "34" -> born about 1992 · "1992" -> 1992. */
  function ageToYear(v) {
    var s = String(v || '').trim(), now = new Date().getFullYear();
    if (!s) return { year: '' };
    var n = parseInt(digits(s), 10);
    if (!/^\d{1,4}$/.test(s.replace(/\s|years?|yrs?|y/gi, ''))) return { bad: true };
    if (n >= 1900 && n <= now) return { year: String(n) };
    if (n >= 0 && n <= 120) return { year: String(now - n), age: true };
    return { bad: true };
  }
  function openAdd(pre) {
    if (!B() || !B().ready()) return;
    css();
    if (isAdmin() && sees()) { B().toast(tr('No payment for admin.') + ' ' + tr('You still get points for adding people.')); }
    closeWheel(true);
    B().ensureMember(function () { formSheet(pre || {}); }, 'spin');
  }
  function formSheet(pre) {
    // me = the person the new one is related to: the visitor, or anybody else in the tree (Ansar, Dec 24: not only my own children and parents)
    var self = B().meId(), me = pre.of && S().byId[pre.of] ? pre.of : self, mp = S().byId[me], mine = me === self, sp0 = S().byId[self];
    if (!mp || !sp0) { B().toast(tr('Pick your own name first.'), true); return; }
    var real = function (id) { var q = S().byId[id]; return q && !(B().isPh && B().isPh(q)); };
    var who = B().qaWho ? B().qaWho() : (B().savedSubmitter() || {});
    var st = { rel: pre.rel || '', other: '', otherPicked: false, dups: [], dupOk: false };
    var spouses = (S().unionsOf[me] || []).map(function (x) { return x.spouseId; }).filter(function (s) { return S().byId[s]; });
    var rels = ['son', 'daughter', mp.gender === 'female' ? 'husband' : 'wife', 'father', 'mother', 'brother', 'sister'].filter(function (r) { return !((r === 'father' && S().byId[mp.father_id]) || (r === 'mother' && S().byId[mp.mother_id])); });
    if (rels.indexOf(st.rel) === -1) st.rel = '';
    var html = '<div class="sp"><h2 style="margin:0 36px 4px 0">' + (sees() ? '🍀 <span>Add your family & try your luck</span>' : '➕ <span class="no-tr">' + esc(tr('Add a missing family member')) + '</span>') + '</h2>' +
      (sees() ? fairHtml() + prizeHtml() + '<details class="sp-more"><summary>' + esc(tr('Want to know how?')) + '</summary>' + stepsHtml(1, true) + '</details>' : '') +
      '<form id="spF" novalidate autocomplete="off">' +
      '<div class="sp-of"><button type="button" class="qa-pchip' + (mine ? ' on' : '') + '" data-sp-of="' + esc(self) + '">🙋 <span>' + esc(tr('My relative')) + '</span></button>' +
      '<button type="button" class="qa-pchip' + (mine ? '' : ' on') + '" data-sp-ofpick>👥 <span class="no-tr">' + esc(mine ? tr("Someone else's relative") : mp.name) + '</span>' + (mine ? '' : ' ✎') + '</button></div><div id="spOf"></div>' +
      '<div class="qa-q small"><b class="no-tr">' + esc(mine ? tr('Who is this person to you?') : tf('Who is this person to {n}?', { n: mp.name })) + '</b></div><div class="sp-rels">' +
      rels.map(function (r) { return '<button type="button" class="qa-choice sp-rel' + (st.rel === r ? ' on' : '') + '" data-sp-rel="' + r + '"><span class="qa-ico">' + REL[r][0] + '</span><span>' + esc(tr(REL[r][1])) + '</span></button>'; }).join('') + '</div>' +
      '<div id="spOther"></div><div id="spRelNote"></div>' +
      (contactsOk() ? '<button type="button" class="btn light sp-pick" data-sp-pick>📇 <span>Pick from my contacts</span></button>' : '') +
      '<label class="qa-lbl">' + esc(tr('Full name')) + '</label><input name="name" class="qa-big" placeholder="' + esc(tr('Type the name')) + '" autocapitalize="words">' +
      '<div id="spDup"></div>' +
      '<div class="grid2"><div><label>' + esc(tr('Their mobile')) + ' <span class="muted">(' + esc(tr('optional')) + ')</span></label><input name="phone" type="tel" inputmode="tel" placeholder="98xxxxxxxx"></div>' +
      '<div><label>' + esc(tr('Age or year of birth')) + '</label><input name="age" inputmode="numeric" placeholder="' + esc(tr('e.g. 34 or 1990')) + '"><div id="spAgeHint" class="small muted"></div></div></div>' +
      '<div class="qa-who"><div class="small"><b>' + esc(tr('About you')) + '</b>' + (sees() ? ' <span class="muted">(' + esc(tr('for the reward')) + ')</span>' : '') + '</div><div class="grid2">' +
      '<div><label>' + esc(tr('Your name')) + ' *</label><input name="sub_name" autocomplete="name" value="' + esc(who.name && who.name !== 'Admin' ? who.name : sp0.name) + '"></div>' +
      '<div><label>' + esc(tr('Your mobile')) + ' *</label><input name="sub_phone" type="tel" autocomplete="tel" value="' + esc(who.phone && who.phone !== '-' ? who.phone : '') + '"></div></div></div>' +
      '<div class="small muted sp-rules">' + (sees() ? esc(ruleText()) : '') + '</div>' +
      '<div id="spErr" class="error small"></div>' +
      '<button class="btn ok qa-main" type="submit">' + (sees() ? '🍀 <span>Add & spin</span>' : '➕ <span class="no-tr">' + esc(tr('Add')) + '</span>') + '</button></form></div>';
    B().openSheet(html);
    var f = $('#spF');

    function paintOther() {
      var box = $('#spOther'), note = $('#spRelNote'); if (!box) return;
      box.innerHTML = ''; note.innerHTML = '';
      if ((st.rel === 'son' || st.rel === 'daughter') && spouses.length > 1) {
        box.innerHTML = '<div class="qa-q small"><span>' + esc(tr(mp.gender === 'female' ? 'Who is the father?' : 'Who is the mother?')) + '</span></div><div class="qa-quick">' +
          spouses.map(function (s) { return '<button type="button" class="qa-pchip' + (st.other === s ? ' on' : '') + '" data-sp-other="' + esc(s) + '">💍 <span class="no-tr">' + esc(S().byId[s].name) + '</span></button>'; }).join('') +
          '<button type="button" class="qa-pchip' + (st.otherPicked && !st.other ? ' on' : '') + '" data-sp-other="">' + esc(tr('Not known')) + '</button></div>';
      }
    }
    /** Anybody in the tree: the close family with one tap, everybody else by name. Uncle = my father, then Brother. */
    function pickOf() {
      var box = $('#spOf'); if (box.innerHTML) { box.innerHTML = ''; return; }
      var row = function (id, rel) { return '<button type="button" class="qa-pchip no-tr" data-sp-of="' + esc(id) + '">' + esc(S().byId[id].name) + (rel ? ' <small class="muted">' + esc(tr(rel)) + '</small>' : '') + '</button>'; };
      box.innerHTML = '<div class="sp-ofbox"><input id="spOfQ" type="search" autocomplete="off" placeholder="' + esc(tr('Search by name…')) + '"><div class="qa-quick" id="spOfL"></div><div class="small muted">' + esc(tr('To add an uncle: tap your father here, then Brother.')) + '</div></div>';
      var near = (B().connectedOf ? B().connectedOf(self) : []).filter(function (x) { return real(x.id); }).slice(0, 8), q = $('#spOfQ'), l = $('#spOfL');
      var paint = function () {
        var v = q.value.trim();
        l.innerHTML = v ? B().findPeople(v).slice(0, 8).map(function (id) { return row(id); }).join('') || '<span class="small muted">' + esc(tr('No match')) + '</span>' : near.map(function (x) { return row(x.id, x.rel); }).join('');
      };
      q.addEventListener('input', debounce(paint, 150)); q.addEventListener('keydown', function (e) { if (e.key === 'Enter') e.preventDefault(); }); paint();
    }
    function moveTo(id) { formSheet({ of: id, name: f.name.value, phone: f.phone.value, age: f.age.value, sub: [f.sub_name.value, f.sub_phone.value] }); }
    var dupCheck = debounce(function () {
      if (!f.isConnected) return;
      var name = f.name.value.trim(); st.dupOk = false;
      if (name.length < 3 || !st.rel) { st.dups = []; paintDup(); return; }
      var c = candidate();
      B().api('checkDuplicates', { candidate: { name: name, gender: c.gender, father_id: c.father_id || '', mother_id: c.mother_id || '' }, excludeId: '' })
        .then(function (l) { st.dups = l || []; paintDup(); }).catch(function () { /* best effort */ });
    }, 600);
    function paintDup() {
      var box = $('#spDup'); if (!box) return;
      if (!st.dups.length) { box.innerHTML = ''; return; }
      if (st.dupOk) { box.innerHTML = '<div class="okbox small">' + esc(tr('OK, this will be sent as a new, different person.')) + '</div>'; return; }
      box.innerHTML = '<div class="warnbox"><b>' + esc(tr('This name may already be in the tree.')) + '</b>' + st.dups.map(function (d) {
        return '<div class="sp-dup"><span class="no-tr">' + esc(d.name) + (d.birth_year ? ' (' + esc(d.birth_year) + ')' : '') + '</span>' +
          (d.pending ? ' <span class="small muted">' + esc(tr('waiting for approval')) + '</span>' : ' <button type="button" class="link small" data-sp-see="' + esc(d.id) + '">' + esc(tr('See')) + '</button>') + '</div>';
      }).join('') + '<div class="small">' + esc(tr('Duplicates get no spin.')) + '</div><div class="actions"><button type="button" class="btn small light" data-sp-dupno>' + esc(tr('No, this is a different person')) + '</button></div></div>';
    }
    /** The new person, linked to the visitor by the chosen relation. */
    function candidate() {
      var r = st.rel, p = { gender: /^(son|father|brother|husband)$/.test(r) ? 'male' : 'female' };
      if (r === 'son' || r === 'daughter') {
        var other = spouses.length === 1 ? spouses[0] : st.other;
        if (mp.gender === 'female') { p.mother_id = me; if (other) p.father_id = other; } else { p.father_id = me; if (other) p.mother_id = other; }
      }
      if (r === 'brother' || r === 'sister') { if (mp.father_id) p.father_id = mp.father_id; if (mp.mother_id) p.mother_id = mp.mother_id; }
      return p;
    }
    if (pre.name) f.name.value = pre.name; if (pre.phone) f.phone.value = pre.phone; if (pre.age) f.age.value = pre.age;
    if (pre.sub) { f.sub_name.value = pre.sub[0]; f.sub_phone.value = pre.sub[1]; }
    f.name.addEventListener('input', dupCheck);
    f.age.addEventListener('input', function () {
      var a = ageToYear(f.age.value), h = $('#spAgeHint');
      h.textContent = a.bad ? tr('Type the age (34) or the year (1990).') : a.age ? tr('Born about') + ' ' + a.year : '';
    });
    $('#sheetContent').onclick = function (e) {
      var t;
      if ((t = e.target.closest('[data-sp-rel]'))) { st.rel = t.getAttribute('data-sp-rel'); $$('[data-sp-rel]').forEach(function (b) { b.classList.toggle('on', b === t); }); paintOther(); dupCheck(); return; }
      if ((t = e.target.closest('[data-sp-other]'))) { st.other = t.getAttribute('data-sp-other'); st.otherPicked = true; $$('[data-sp-other]').forEach(function (b) { b.classList.toggle('on', b === t); }); dupCheck(); return; }
      if (e.target.closest('[data-sp-ofpick]')) { pickOf(); return; }
      if ((t = e.target.closest('[data-sp-of]'))) { if (t.getAttribute('data-sp-of') !== me) moveTo(t.getAttribute('data-sp-of')); else $('#spOf').innerHTML = ''; return; }
      if (e.target.closest('[data-sp-dupno]')) { st.dupOk = true; paintDup(); return; }
      if ((t = e.target.closest('[data-sp-see]'))) { B().closeSheet(); B().openPerson(t.getAttribute('data-sp-see')); return; }
      if (window.RMEasy && (t = e.target.closest('[data-sp-pick]'))) { // RM_LESS: clean number, choice when there are several
        window.RMEasy.pick(t, function (n, tel) { if (n) { f.name.value = n; dupCheck(); } if (tel) f.phone.value = tel; f.age.focus(); }); return;
      }
      if (e.target.closest('[data-sp-pick]')) {
        navigator.contacts.select(['name', 'tel'], { multiple: false }).then(function (l) {
          var c = l && l[0]; if (!c) return;
          if (c.name && c.name[0]) { f.name.value = String(c.name[0]).replace(/[^\p{L}\p{M} .'-]/gu, ' ').replace(/\s+/g, ' ').trim(); dupCheck(); }
          if (c.tel && c.tel[0]) f.phone.value = String(c.tel[0]).replace(/[^\d+ ]/g, '').trim();
          f.age.focus();
        }).catch(function () { /* the person closed the picker */ });
      }
    };
    f.onsubmit = function (e) {
      e.preventDefault();
      var E = $('#spErr'), say = function (m, el) { E.textContent = tr(m); if (el) el.focus(); };
      E.textContent = '';
      if (!st.rel) return say(mine ? 'Tap who this person is to you.' : 'Tap how they are related.');
      var c = candidate(), name = f.name.value.trim();
      if ((st.rel === 'son' || st.rel === 'daughter') && spouses.length > 1 && !st.otherPicked) return say(mp.gender === 'female' ? 'Tap the father above (or "Not known").' : 'Tap the mother above (or "Not known").');
      if (name.length < 2 || /\d/.test(name) || !/\p{L}/u.test(name)) return say('Please type the full name (letters only).', f.name);
      if (st.dups.length && !st.dupOk) return say('This name may already be in the tree. Please answer the question above first.');
      var a = ageToYear(f.age.value);
      if (a.bad) return say('Type the age (34) or the year (1990).', f.age);
      var ph = f.phone.value.trim(), subName = f.sub_name.value.trim(), subPh = f.sub_phone.value.trim();
      if (ph && !pkey(ph)) return say('Their mobile number looks wrong. Type 10 digits or leave it empty.', f.phone);
      if (!subName) return say('Please type your name.', f.sub_name);
      if (!pkey(subPh)) return say(sees() ? 'Please type your 10-digit mobile number (for the reward).' : 'Please type your 10-digit mobile number.', f.sub_phone);
      if (ph && pkey(ph) === pkey(subPh)) return say('Type their own mobile number, not yours (or leave it empty).', f.phone);
      var person = { name: name, gender: c.gender, is_living: 'YES', father_id: c.father_id || '', mother_id: c.mother_id || '' };
      if (a.year) person.birth_date = a.year;
      if (ph) person.phone = ph;
      var sub = { name: subName, phone: subPh, relation: REL[st.rel][1].toLowerCase() + (mine ? '' : ' of ' + mp.name) }, role = st.rel === 'father' || st.rel === 'mother' ? st.rel : '';
      var other = role && S().byId[role === 'father' ? mp.mother_id : mp.father_id];
      var spouse = st.rel === 'wife' || st.rel === 'husband' ? { id: me, status: 'married', start_date: '' } : other && real(other.id) ? { id: other.id, status: 'married', start_date: '' } : null;
      B().saveWho({ name: subName, phone: subPh });
      // saved in the background like every other add: onQueue opens the wheel straight away
      B().addPerson({ person: person, spouse: spouse, sub: sub, parentOf: role ? me : '', role: role, sibOf: st.rel === 'brother' || st.rel === 'sister' ? me : '' });
      B().closeSheet();
      if (!live() || budgetLeft() <= 0) B().toast(tr('Sent! The admin will review it.'));
    };
    paintOther();
    setTimeout(function () { if (f.isConnected && !st.rel) { var b = $('.sp-rels'); if (b) b.scrollIntoView({ block: 'nearest' }); } }, 80);
  }
  function ruleText() { return SP.cfg && SP.cfg.wins ? tr('The admin checks every new member before sending a reward.') : tr('One reward per mobile number. The admin checks every new member before sending a reward.'); }
  function debounce(fn, ms) { var t; return function () { var a = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(null, a); }, ms); }; }

  /* ------------------------------ the wheel ------------------------------ */
  /** Slices of the type "show" can never win, so they are not drawn. */
  function canWin(x) { return x[1] !== 'show'; }
  function slices() { return (SP.cfg && SP.cfg.slices && SP.cfg.slices.length ? SP.cfg.slices.filter(canWin) : [['₹5', 'win'], ['Better luck next time', 'lose'], ['₹5', 'win'], ['Better luck next time', 'lose']]); }
  function wheelSvg() {
    var l = slices(), n = l.length, seg = 360 / n, c = 150, r = 146, out = '';
    var pt = function (a, rr) { var rad = a * Math.PI / 180; return [(c + rr * Math.sin(rad)).toFixed(2), (c - rr * Math.cos(rad)).toFixed(2)]; };
    l.forEach(function (s, i) {
      var a0 = i * seg, a1 = (i + 1) * seg, p0 = pt(a0, r), p1 = pt(a1, r), mid = a0 + seg / 2;
      var fill = s[1] === 'show' ? (i % 2 ? '#e0a800' : '#c98a00') : COLORS[(i === n - 1 && i && i % COLORS.length === 0 ? i + 3 : i) % COLORS.length]; // the last one never like the first
      out += '<path d="M' + c + ',' + c + ' L' + p0[0] + ',' + p0[1] + ' A' + r + ',' + r + ' 0 0,1 ' + p1[0] + ',' + p1[1] + ' Z" fill="' + fill + '" stroke="#fff" stroke-width="2"/>';
      var label = /^₹\s?\d+$/.test(s[0]) ? '🎁' : tr(s[0]), words = String(label).split(' '), lines = [], cur = '';
      words.forEach(function (w) { if ((cur + ' ' + w).trim().length > 11 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); });
      if (cur) lines.push(cur); lines = lines.slice(0, 3);
      var big = label === '🎁', fs = big ? 34 : /^\+\d+ ⭐$/.test(label) ? 21 : lines.length > 2 ? 10.5 : 12;
      out += '<g transform="rotate(' + mid.toFixed(2) + ' ' + c + ' ' + c + ')"><text x="' + c + '" y="' + (c - r * (big ? 0.7 : 0.72)) + '" text-anchor="middle" fill="#fff" font-weight="800" font-size="' + fs + '">' +
        lines.map(function (ln, k) { return '<tspan x="' + c + '" dy="' + (k ? fs * 1.1 : 0) + '">' + esc(ln) + '</tspan>'; }).join('') + '</text></g>';
    });
    return '<svg viewBox="0 0 300 300" class="sp-svg" aria-hidden="true"><circle cx="150" cy="150" r="149" fill="#fff"/>' + out +
      '</svg>';
  }
  function openWheel(rid, demo) {
    if (!B()) return;
    css(); if (B().addWords) B().addWords(WORDS);
    clearTimeout(W.soon); W.soon = 0;
    if (!SP.cfg) { load().then(function () { openWheel(rid, demo); }).catch(function (e) { B().toast(err(e), true); }); return; }
    if (!live()) { B().toast(tr('The lucky wheel is switched off right now.')); done(); return; }
    var bn = $('#spBanner'); if (bn) bn.remove();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // the keyboard goes away
    if (window.RMStreak && window.RMStreak._hide) window.RMStreak._hide(); // no small card over the wheel
    W.demo = !!demo; W.first = rid || '';
    if (!W.el) {
      var o = W.el = document.createElement('div');
      o.className = 'sp-ov no-tr'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', tr('Try your luck'));
      o.innerHTML = '<div class="sp sp-wheelbox"><button type="button" class="sp-x" data-sp-close aria-label="' + esc(tr('Close')) + '">✕</button><h2 id="spTitle"></h2><div id="spSub" class="sp-sub"></div>' +
        '<div class="sp-stage" id="spStage" role="button" tabindex="0"><div class="sp-pointer"></div><div class="sp-rot" id="spRot" style="transform:rotate(' + SP.rot + 'deg)">' + wheelSvg() + '</div><div class="sp-hub" id="spHub"></div></div>' +
        '<div class="sp-hint" id="spHint" aria-live="polite"></div><div id="spOut"></div><div id="spFoot"></div></div>';
      o.close = function () { closeWheel(); };
      o.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); closeWheel(); } else if ((e.key === 'Enter' || e.key === ' ') && e.target.id === 'spStage') { e.preventDefault(); tap(); } });
      document.body.appendChild(o);
      swipe($('#spStage')); $('#spStage').addEventListener('click', tap);
      try { $('#spStage').focus({ preventScroll: true }); } catch (e) { /* old phone */ }
    }
    SP.after = false; paintWheel();
  }
  /** Turning the wheel with a finger is the same as a tap. */
  function swipe(st) {
    var x = 0, y = 0, on = false;
    st.addEventListener('pointerdown', function (e) { x = e.clientX; y = e.clientY; on = true; });
    st.addEventListener('pointermove', function (e) { if (on && Math.abs(e.clientX - x) + Math.abs(e.clientY - y) > 28) { on = false; tap(); } });
    ['pointerup', 'pointercancel'].forEach(function (n) { st.addEventListener(n, function () { on = false; }); });
  }
  function closeWheel(quiet) {
    clearTimeout(W.soon); W.soon = 0; clearTimeout(W.slow);
    if (!W.el) return;
    W.el.remove(); W.el = null; W.demo = false; W.adm = []; W.pend.forEach(function (p) { p.want = false; }); W.cur = null;
    if (!SP.playing) SP.spinning = false;
    if (!quiet) done();
  }
  /** Who the next spin is for: the one that was just added. Saved ones first, so nobody waits longer than needed. */
  function nextUp() {
    var l = creds(), c = W.first && l.filter(function (x) { return x.rid === W.first; })[0] || (l[0] && (!W.pend.length || Date.now() - l[0].at < 12e4) ? l[0] : null);
    return c ? { rid: c.rid, name: c.added || '' } : W.pend[0] || null;
  }
  function count() { return creds().length + W.pend.length; }
  /** Before and between spins. */
  function paintWheel() {
    if (!W.el || SP.spinning) return;
    var n = W.demo ? W.adm.length : count(), up = W.demo ? W.adm[0] || null : nextUp(), left = budgetLeft(), T = $('#spTitle'), sub = $('#spSub'), st = $('#spStage');
    st.classList.toggle('ready', !!up); st.setAttribute('aria-label', tr('Tap the wheel to spin'));
    $('#spHub').textContent = up ? '👆' : '🌳';
    if (!SP.after) {
      T.innerHTML = up && up.name ? '🎉 ' + esc(tf('{n} is added!', { n: up.name })) : '🍀 ' + esc(tr('Try your luck'));
      sub.textContent = W.demo && up ? tr('You unlocked a spin!') + ' ' + tr('No payment for admin.') : n > 1 ? tf('You have {n} spins', { n: n }) : up ? tr('You unlocked a spin!') : tr('Add a missing family member to unlock your spin.');
      $('#spFoot').innerHTML = (up ? '' : '<button type="button" class="btn ok sp-go" data-sp-add>＋ ' + esc(tr('Add & spin')) + '</button>') + prizeHtml() +
        '<div class="small muted sp-rules">' + (pts() ? '' : left > 0 ? rupee(left) + ' ' + esc(tr('left')) : esc(tr('All rewards are given out now. Thank you for adding the family!'))) + (SP.cfg.funNote && funNote() ? '<br>' + esc(funNote()) : '') + '</div>' +
        '<details class="sp-more"><summary>' + esc(tr('Want to know how?')) + '</summary>' + stepsHtml(up ? 2 : 1, true) + '</details>' + (up ? '<button type="button" class="link sp-later" data-sp-close>' + esc(tr(W.demo ? 'Close' : 'Later')) + '</button>' : '');
    }
    $('#spHint').textContent = up ? '👆 ' + (SP.after ? tr('Tap the wheel to spin again') + (n > 1 ? ' ×' + n : '') : tr('Tap the wheel to spin')) : '';
  }
  function note(text, bad) { var o = $('#spOut'); if (o) o.innerHTML = '<div class="' + (bad ? 'warnbox' : 'okbox') + ' small">' + esc(text) + '</div>'; SP.after = SP.after && !bad; paintWheel(); }
  function startFree() {
    SP.spinning = true;
    var r = $('#spRot'); r.style.transition = 'none'; r.style.setProperty('--a', curAngle(r) + 'deg'); r.classList.add('sp-free');
    $('#spStage').classList.remove('ready'); $('#spHub').textContent = '🌳'; $('#spHint').textContent = tr('Spinning…');
    try { navigator.vibrate && navigator.vibrate(30); } catch (e0) { /* ignore */ }
  }
  function stopFree() { clearTimeout(W.slow); SP.spinning = false; var r = $('#spRot'); if (r) { r.classList.remove('sp-free'); r.style.transform = 'rotate(' + SP.rot + 'deg)'; } }
  /** Tap or swipe on the wheel. */
  function tap() {
    if (SP.spinning || !W.el) return;
    if (W.demo) { if (!W.adm.length) return; $('#spOut').innerHTML = ''; W.el.classList.remove('sp-has'); startFree(); demoStop(); return; }
    var up = nextUp(); if (!up) return;
    $('#spOut').innerHTML = ''; W.el.classList.remove('sp-has');
    startFree();
    if (up.rid) { play(up.rid); return; }
    // still being saved: the wheel turns until the server has the new member
    W.cur = up; up.want = true; if (up.name) $('#spHint').textContent = '⏳ ' + tf('Saving {n}. The wheel stops in a moment.', { n: up.name });
    W.slow = setTimeout(function () { if (W.cur !== up) return; up.want = false; W.cur = null; stopFree(); note(tr('The internet is slow. Your spin is safe: you can spin as soon as it is saved.')); }, 25000);
  }
  /** Turn on to slice i (as drawn), then call then(). */
  function landOn(i, then) {
    var rot = $('#spRot'), a0 = curAngle(rot), n = slices().length, seg = 360 / n;
    rot.classList.remove('sp-free'); rot.style.transform = 'rotate(' + a0 + 'deg)'; void rot.offsetWidth;
    var jitter = (Math.random() - 0.5) * seg * 0.6, target = (360 - ((i + 0.5) * seg + jitter) % 360 + 360) % 360, end = a0 + 360 * 3 + ((target - a0 % 360) + 360) % 360;
    rot.style.transition = 'transform 2.8s cubic-bezier(.15,.75,.12,1)'; rot.style.transform = 'rotate(' + end + 'deg)';
    SP.rot = end % 360;
    setTimeout(then, 2900); // RM_SPIN_FAST (Ansar, Dec 24: "spinning for long time")
  }
  /** RM_ADMIN_SPIN: any slice, only for fun. */
  function demoStop() {
    var l = slices(), i = Math.floor(Math.random() * l.length), up = W.adm[0], box = W.el;
    setTimeout(function () { if (W.el !== box) return; landOn(i, function () { if (W.el !== box) return; SP.spinning = false; W.adm = W.adm.filter(function (x) { return x !== up; }); adminResult(l[i][1] === 'win'); }); }, 200);
  }
  function adminResult(gift) {
    var named = B().meId && B().meId(); SP.after = true; W.el.classList.add('sp-has');
    $('#spTitle').innerHTML = '🍀 ' + esc(tr('Try your luck')); $('#spSub').textContent = '';
    $('#spOut').innerHTML = '<div class="sp-lose"><div class="sp-big">' + (gift ? '🎁 ' + esc(tr('You landed on a gift!')) : '⭐ ' + esc(tr('Well done!'))) + '</div><div class="small"><b>' + esc(tr('No payment for admin.')) + '</b> ' + esc(tr(named ? 'You get your points for adding this person.' : 'Log in with your own name to get points for adding people.')) + '</div></div>';
    $('#spFoot').innerHTML = '<div class="sp-acts"><button type="button" class="btn ok" data-sp-close>✓ ' + esc(tr('Continue')) + '</button><button type="button" class="btn light" data-sp-add>＋ ' + esc(tr('Add another member')) + '</button></div>';
    paintWheel();
  }
  function funNote() {
    var shows = slices().filter(function (s) { return s[1] === 'show'; }).map(function (s) { return s[0]; });
    return shows.length ? shows.join(', ') + ' ' + tr('are shown for fun. The prize is') + ' ' + (SP.cfg.wins || [SP.cfg.amount]).map(rupee).join(', ') + '.' : '';
  }
  function curAngle(el) {
    var m = getComputedStyle(el).transform;
    if (!m || m === 'none') return 0;
    var v = m.match(/matrix\(([^)]+)\)/); if (!v) return 0;
    var p = v[1].split(',').map(parseFloat);
    return (Math.atan2(p[1], p[0]) * 180 / Math.PI + 360) % 360;
  }
  function play(rid) {
    clearTimeout(W.slow);
    var c = creds().filter(function (x) { return x.rid === rid; })[0];
    if (!c) { stopFree(); note(tr('This spin is already used. Add another missing member to spin again.'), true); return; }
    SP.playing = true; W.first = '';
    B().api('spinPlay', { requestId: rid, phone: c.phone }).then(function (d) {
      SP.cfg = d; lsSet(K.cfg, d); dropCred(rid);
      var won = d.spin.result === 'win';
      if (won) lsSet(K.wins, [{ id: d.spin.id, amount: d.spin.amount, status: 'won', upi: d.spin.upi || '' }].concat(lsGet(K.wins, [])));
      var end = function () { SP.spinning = SP.playing = false; paintHome(); if (W.el) result(d, c); else if (won) B().toast('🎉 ' + tr('You received') + ' ' + rupee(d.spin.amount) + '!'); };
      if (!W.el) { end(); return; } // closed while it was turning
      landOn((d.slices || []).slice(0, d.spin.slice).filter(canWin).length, end); // the server counts the slices that are not drawn too
    }).catch(function (e) {
      SP.playing = false; stopFree();
      var m = err(e);
      if (/already spun|expired|duplicate|did not accept|Only the mobile/i.test(m)) dropCred(rid);
      paintHome(); if (!W.el) return;
      note(m, true);
    });
  }
  /** kind: 0 = spun, 1 = won (money on the way), 2 = money received (Ansar, Dec 21: "I received an amount through RootMap…"). */
  function shareText(kind) {
    if (window.RMWeek && window.RMWeek.inviteText) return window.RMWeek.inviteText(); // RM_ONLY: others do not see rewards, so the message is an invitation with my own link
    var b = B().brand(), link = siteUrl() + '#spin';
    if (pts()) return '🌳 ' + b + ': complete our family tree and earn every week!\n\n1️⃣ Add a relative, or complete a profile: photo, birth year, place\n2️⃣ Spin the wheel for points when you add someone\n3️⃣ Join as an influencer and earn every week, settled every Monday\n\n👉 ' + spinLink(); // RM_WEEK
    link = spinLink(); // spin.html: WhatsApp shows the RootMap wheel picture, then it opens the wheel
    var how = '\n\nWant to know how?\n1️⃣ Add a missing family member\n2️⃣ Spin the ' + b + ' wheel\n3️⃣ Win a cash reward straight to your UPI\n\n👉 ' + link;
    if (kind === 2) return '🎉 I received a cash reward through ' + b + '! 🌳 Build our family tree and try your luck 🍀' + how;
    if (kind === 1) return '🎉 I just won a cash reward on ' + b + ' for adding our family members! 🍀' + how;
    return headline() + ' 🍀' + how;
  }
  function result(d, c) {
    var out = $('#spOut'); if (!out) return;
    var more = count(), won = d.spin.result === 'win';
    SP.after = true; W.el.classList.add('sp-has');
    $('#spTitle').innerHTML = '🍀 ' + esc(tr('Try your luck')); $('#spSub').textContent = '';
    if (won) {
      confetti();
      out.innerHTML = '<div class="sp-win"><div class="sp-big">🎉 ' + esc(tr('You received')) + ' ' + rupee(d.spin.amount) + '!</div>' +
        (d.spin.upi ? '<div class="small no-tr">💸 ' + esc(tr('We will send it to {u} after the admin checks the new member.').replace('{u}', d.spin.upi)) + '</div><button type="button" class="link small" data-sp-upi="' + esc(d.spin.id) + '">' + esc(tr('Change UPI ID')) + '</button>'
          : '<div class="small">' + esc(tr('Type your UPI ID. The admin will check the new member and send the money.')) + '</div>' +
          '<form id="spUpiF" class="sp-upi"><input name="upi" placeholder="name@okaxis" autocapitalize="off" autocomplete="off" spellcheck="false"><button class="btn ok" type="submit">' + esc(tr('Send')) + '</button></form><div id="spUpiErr" class="error small"></div>') +
        '<div class="small" style="margin-top:6px">' + esc(d.canWinAgain ? tr('To get more, please keep adding missing members.') : tr('Please keep adding missing members. Every new member makes our family tree stronger.')) + '</div></div>' + waitHtml() + giveBox([d.spin], c.phone);
    } else {
      if (d.spin.pts) out.innerHTML = '<div class="sp-win"><div class="sp-big">⭐ ' + esc(tf('+{n} points!', { n: d.spin.pts })) + '</div><div class="small">' + esc(tf('They are added when the admin approves {n}.', { n: d.spin.added_name })) + '</div></div>' + prizeHtml();
      else out.innerHTML = '<div class="sp-lose"><div class="sp-big">⭐ ' + esc(tr('Well done! You earn points')) + '</div><div class="small">' +
        esc(budgetLeft() <= 0 ? tr('All rewards are given out now. Thank you for adding the family!') : tr('No money on this spin. You get points when the admin approves the new member.') + ' ' + tr('Add one more and try again!')) + '</div></div>';
    }
    $('#spFoot').innerHTML = '<div class="sp-acts"><button type="button" class="btn ok" data-sp-close>✓ ' + esc(tr('Continue')) + '</button>' +
      '<button type="button" class="btn light" data-sp-add>＋ ' + esc(tr('Add another member')) + '</button>' +
      '<button type="button" class="btn light" data-sp-share="' + (won ? 1 : 0) + '">📤 ' + esc(tr('Share on WhatsApp')) + '</button></div>';
    paintWheel();
    if (won) wireUpi(d.spin.id, c.phone);
  }
  /** RM_GIFT: "Do you want to sponsor the family with it?" sponsor.js fills it; without the new Sponsor.gs it stays empty. */
  function giveBox(l, phone) { if (!l.length) return ''; var sum = l.reduce(function (a, x) { return a + (Number(x.amount) || 0); }, 0); return '<div class="sn-give no-tr" data-give="spin" data-ids="' + esc(l.map(function (x) { return x.id; }).join(',')) + '" data-a="' + esc(sum) + '" data-phone="' + esc(phone) + '"></div>'; }
  function wireUpi(spinId, phone) {
    var f = $('#spUpiF'); if (!f) return;
    f.onsubmit = function (e) {
      e.preventDefault();
      var v = f.upi.value.replace(/\s+/g, '').toLowerCase(), E = $('#spUpiErr');
      if (!/^[a-z0-9.\-_]{2,256}@[a-z][a-z0-9.]{1,64}$/.test(v)) { E.textContent = tr('That does not look like a UPI ID. It looks like name@okaxis or 98xxxxxxxx@ybl.'); return; }
      B().busy(true, tr('Sending…'));
      B().api('spinUpi', { spinId: spinId, phone: phone, upi: v }).then(function (r) {
        lsSet(K.wins, lsGet(K.wins, []).map(function (w) { if (w.status === 'won') w.upi = r.upi; return w; }));
        f.outerHTML = '<div class="okbox small">✓ ' + esc(tr('Saved:')) + ' <b class="no-tr">' + esc(r.upi) + '</b>. ' + esc(tr('Payments are settled every Monday.')) + '</div>';
        paintHome();
      }).catch(function (er) { E.textContent = err(er); }).finally(function () { B().busy(false); });
    };
  }
  function upiSheet(id) {
    var w = lsGet(K.wins, []).filter(function (x) { return x.id === id; })[0]; if (!w) return;
    css(); closeWheel(true);
    B().openSheet('<div class="sp"><h2 style="margin:0 36px 4px 0">💳 <span>Your UPI ID</span></h2><p class="small muted">' + esc(tr('Type your UPI ID. The admin will check the new member and send the money.')) + '</p>' +
      '<form id="spUpiF" class="sp-upi"><input name="upi" placeholder="name@okaxis" autocapitalize="off" autocomplete="off" spellcheck="false"><button class="btn ok" type="submit">' + esc(tr('Send')) + '</button></form><div id="spUpiErr" class="error small"></div></div>');
    wireUpi(id, myPhone());
  }
  function confetti() {
    try { navigator.vibrate && navigator.vibrate([60, 40, 120]); } catch (e) { /* ignore */ }
    var box = document.createElement('div'); box.className = 'sp-conf';
    var e = ['🎉', '✨', '🪙', '🎊', '💛'];
    for (var i = 0; i < 28; i++) { var s = document.createElement('span'); s.textContent = e[i % e.length]; s.style.left = (Math.random() * 100) + '%'; s.style.animationDelay = (Math.random() * 0.6) + 's'; s.style.fontSize = (16 + Math.random() * 18) + 'px'; box.appendChild(s); }
    document.body.appendChild(box); setTimeout(function () { box.remove(); }, 3200);
  }

  /* ------------------------------ admin: Admin › Tools › Lucky wheel rewards ------------------------------ */
  var AD = { d: null, all: false };
  function adminTools() {
    css();
    var anchor = document.getElementById('pwHelpHost'); if (!anchor) return;
    var card = anchor.closest('.card') || anchor.parentNode;
    var box = document.getElementById('spAdmin');
    if (!box) { box = document.createElement('div'); box.id = 'spAdmin'; box.className = card.className || 'card'; card.parentNode.insertBefore(box, card); }
    box.innerHTML = '<h3>💸 <span>Pay rewards</span></h3><div id="spAdBody" class="small muted">' + esc(tr('Loading…')) + '</div>';
    box.onclick = adminClick; box.onsubmit = adminSave; AD.tab = 'pay';
    if (window.RMSpin.topAdmin) window.RMSpin.topAdmin(card);
    B().api('spinAdminList', {}).then(function (d) { AD.d = d; paintAdmin(); }).catch(function (e) { $('#spAdBody').textContent = err(e); });
  }
  function paintAdmin() {
    var d = AD.d, host = $('#spAdBody'); if (!host || !d) return;
    var wins = d.list.filter(function (x) { return x.result === 'win'; });
    var due = wins.filter(function (x) { return x.status === 'won'; });
    var by = {}, ppl = []; due.forEach(function (x) { var g = by[x.phone_key]; if (!g) ppl.push(g = by[x.phone_key] = { x: x, l: [], wait: 0 }); if (x.added_status === 'approved') g.l.push(x); else if (x.added_status !== 'rejected') g.wait += Number(x.amount) || 0; if (x.upi) g.upi = g.upi || x.upi; });
    /* hours since the reward could be paid; red after a week, because relatives are told it comes on Monday (RM_WEEK) */
    var hrs = function (v) { var t = Date.parse(v); return t ? Math.max(0, Math.floor((Date.now() - t) / 36e5)) : 0; }, age = function (g) { return g.l.reduce(function (a, y) { return Math.max(a, hrs(y.ok_at > y.at ? y.ok_at : y.at)); }, 0); }, late = function (h) { return ' · <span class="py-w8' + (h >= 168 ? ' late' : '') + '">' + (h >= 168 ? '⚠️ ' : '⏳ ') + (h < 1 ? 'new' : h < 48 ? 'waiting ' + h + ' h' : 'waiting ' + Math.floor(h / 24) + ' days') + '</span>'; };
    AD.by = by;
    var badge = function (s) { return s === 'approved' ? '<span class="sp-tag ok">✓ approved</span>' : s === 'rejected' ? '<span class="sp-tag bad">✗ rejected</span>' : s === 'missing' ? '<span class="sp-tag bad">request missing</span>' : '<span class="sp-tag">⏳ waiting</span>'; };
    var row = function (x) {
      var wa = pkey(x.phone) ? 'https://wa.me/' + pkey(x.phone) + '?text=' + encodeURIComponent('Hi ' + (x.name || '') + ', we sent ' + rupee(x.amount) + ' to your UPI ' + (x.upi || '') + ' for adding ' + x.added_name + ' to ' + B().brand() + '. Thank you! Please keep adding missing members: ' + siteUrl()) : '';
      return '<li class="sp-arow' + (x.status === 'won' ? ' due' : '') + '"><div><b class="no-tr">' + esc(x.name) + '</b> · <a class="no-tr" href="tel:' + esc(digits(x.phone)) + '">' + esc(x.phone) + '</a> · <b>' + rupee(x.amount) + '</b> ' + (x.gave && x.status !== 'given' ? '<span class="sp-tag">+ ' + rupee(x.gave) + ' to the family</span> ' : '') +
        (x.status === 'paid' ? '<span class="sp-tag ok">💸 paid</span>' : x.status === 'rejected' ? '<span class="sp-tag bad">rejected</span>' : x.status === 'given' ? '<span class="sp-tag ok">💚 given to the family, do not pay</span>' : '<span class="sp-tag">to pay</span>') + '</div>' +
        '<div class="small"><span>Added</span>: ' + (x.result_id ? '<button type="button" class="link small no-tr" data-open="' + esc(x.result_id) + '">' + esc(x.added_name) + '</button>' : '<b class="no-tr">' + esc(x.added_name) + '</b>') + ' ' + badge(x.added_status) +
        ' · <span class="muted">#' + esc(x.seq) + ' · ' + esc(String(x.at).slice(0, 10)) + '</span></div>' +
        (x.dup_note ? '<div class="small sp-warn">⚠️ <span>Same name as</span> <span class="no-tr">' + esc(x.dup_note) + '</span></div>' : '') +
        '<div class="small">UPI: ' + (x.upi ? '<b class="no-tr">' + esc(x.upi) + '</b> <button type="button" class="link small" data-sp-copy="' + esc(x.upi) + '">Copy</button>' : '<span class="muted">' + esc(tr('not given yet')) + '</span>') + '</div>' +
        '<div class="sp-abtns">' + 
        (x.status === 'won' ? '<button type="button" class="btn light small" data-sp-set="paid" data-id="' + esc(x.id) + '">✓ <span>Mark paid</span></button><button type="button" class="btn danger small" data-sp-set="rejected" data-id="' + esc(x.id) + '">✗ <span>Reject</span></button>'
          : x.status === 'given' ? '' : '<button type="button" class="link small" data-sp-set="won" data-id="' + esc(x.id) + '">' + esc(tr('Undo')) + '</button>') +
        (x.status === 'paid' && wa ? '<a class="btn light small" target="_blank" rel="noopener" href="' + esc(wa) + '">💬 <span>Tell them</span></a>' : '') + '</div></li>';
    };
    /* RM_PAY: three parts. Each person is one card, with everything for approved members in one payment. */
    var cards = (AD.cards || []).filter(function (r) { return r.status !== 'rejected'; }), tab = AD.tab || 'pay', touch = /Android|iPhone|iPad/i.test(navigator.userAgent), sumOf = function (l) { return l.reduce(function (a, y) { return a + (Number(y.amount) || 0); }, 0); };
    var kind = function (r) { return /^WK:/.test(r.story_id) ? '📋 ' + esc(String(r.story_id).split(':')[2]) + ' weekly score, week of ' + esc(String(r.story_id).split(':')[1]) : /^BIG:/.test(r.story_id) ? '🎡 Weekly spin, week of ' + esc(String(r.story_id).split(':')[1]) : /^AW:/.test(r.story_id) ? 'Weekly award: ' + esc(window.RMWeek ? window.RMWeek.awardName(String(r.story_id).split(':')[2], 1) : '') + (/:daily$/.test(r.story_id) ? ', ' : ', week of ') /* RM_CHAL */ + esc(String(r.story_id).split(':')[1]) : /^HELP:/.test(r.story_id) ? '🌳 Bonus for ' + esc(String(r.story_id).split(':')[2]) + ' members' : /^WEEK:/.test(r.story_id) ? '👑 Topper of the week' : '🎤 Family story'; };
    var to = function (v) { return '<div class="py-to"><span>' + (v.indexOf('@') === -1 ? 'Mobile' : 'UPI') + '</span><b class="no-tr">' + esc(v) + '</b><button type="button" class="btn light small" data-sp-copy="' + esc(v) + '">📋 <span>Copy</span></button></div>'; };
    var link = function (v, name, n) { return touch && v.indexOf('@') !== -1 ? '<a class="btn light small" href="' + esc('upi://pay?pa=' + encodeURIComponent(v) + '&pn=' + encodeURIComponent(name || 'Family') + '&am=' + encodeURIComponent(n) + '&cu=INR&tn=' + encodeURIComponent(B().brand() + ' reward')) + '">💳 <span>Open my UPI app</span></a>' : ''; };
    var box = function (name, why, n, mid, btns, more) { return '<li class="py-c"><div class="py-h"><div><b class="no-tr">' + esc(name) + '</b><small>' + why + '</small></div><strong>' + rupee(n) + '</strong></div>' + mid + (btns ? '<div class="sp-abtns">' + btns + '</div>' : '') + (more ? '<details><summary>Details</summary>' + more + '</details>' : '') + '</li>'; };
    var person = function (g) {
      var x = g.x, sum = sumOf(g.l), all = due.filter(function (y) { return y.phone_key === x.phone_key; });
      return box(x.name, '🍀 <span>Lucky wheel</span> · <span>added</span> <span class="no-tr">' + esc((g.l.length ? g.l : all).map(function (y) { return y.added_name; }).join(', ')) + '</span>' + (sum ? late(age(g)) : ''), sum || g.wait,
        (g.upi && sum ? to(g.upi) : '') + (g.wait && sum ? '<p class="small muted">⏳ ' + rupee(g.wait) + ' more after you approve the other relatives they added.</p>' : ''),
        (sum ? (g.upi ? link(g.upi, x.name, sum) : B().adminAsk ? '<button type="button" class="btn ok small" data-sp-ask="' + esc(x.phone_key) + '">💬 <span>Ask for the UPI ID</span></button>' : '') + '<button type="button" class="btn ' + (g.upi ? 'ok' : 'light') + ' small" data-sp-payall="' + esc(x.phone_key) + '">✓ <span>Mark paid</span> ' + rupee(sum) + '</button>' : ''),
        '<ul class="plist">' + all.map(row).join('') + '</ul>');
    };
    var cardBox = function (r) { return box(r.name, kind(r) + late(hrs(r.since || r.at)), r.amount, to(r.to || ''), link(r.to || '', r.name, r.amount) + '<button type="button" class="btn ok small" data-sc-set="paid" data-id="' + esc(r.id) + '">✓ <span>Mark paid</span> ' + rupee(r.amount) + '</button>', '<button type="button" class="link small" data-sc-set="rejected" data-id="' + esc(r.id) + '">Cancel card</button>'); };
    var group = function (h, sub, l) { return l.length ? '<div class="py-g"><b>' + h + ' (' + l.length + ')</b><small>' + sub + '</small></div><ul class="py-l">' + l.join('') + '</ul>' : ''; };
    var ready = ppl.filter(function (g) { return g.l.length && g.upi; }), ask = ppl.filter(function (g) { return g.l.length && !g.upi; }), wait = ppl.filter(function (g) { return !g.l.length && g.wait; }), cl = cards.filter(function (r) { return r.status === 'claimed'; }), sleep = cards.filter(function (r) { return r.status === 'ready' || r.status === 'scratched'; });
    var topay = sumOf(cl) + ready.concat(ask).reduce(function (a, g) { return a + sumOf(g.l); }, 0), n = ready.length + ask.length + cl.length;
    var old = wins.filter(function (x) { return x.status !== 'won'; }), cPaid = cards.filter(function (r) { return r.status === 'paid' || r.status === 'given'; }), paid = d.paid + (AD.cardPaid || 0), body;
    var H = AD.help, hl = H && H.on ? H.list : [], hs = hl.reduce(function (a, x) { return a + x.due; }, 0), hsleep = sleep.filter(function (r) { return /^(HELP|WK|BIG|AW):/.test(r.story_id); }); sleep = sleep.filter(function (r) { return hsleep.indexOf(r) === -1; }); // RM_FAIR
    var give = !hl.length ? '' : '<div class="py-g"><b>🌳 Thank the helpers (' + hl.length + ')</b><small>At least ' + rupee(H.each) + ' for every approved member' + (H.over ? ' sent before ' + esc(H.from) + '. This is what you promised before the weekly rewards' : '') + '. Wheel wins are counted already.</small></div>' + (hs > H.left ? '<div class="warnbox small">⚠️ This needs ' + rupee(hs) + ', the budget has ' + rupee(H.left) + ' left. Raise it in Settings.</div>' : '') +
      '<div class="py-hl">' + hl.map(function (x) { return '<div class="py-s"><span><b class="no-tr">' + esc(x.name) + '</b><small>' + x.n + ' × ' + rupee(H.each) + ' = ' + rupee(x.n * H.each) + ', won ' + rupee(x.w + x.b) + '</small></span><button type="button" class="btn light small" data-hp-give="' + esc(x.id) + '">Give ' + rupee(x.due) + '</button></div>'; }).join('') + '</div>' +
      (hl.length > 1 ? '<button type="button" class="btn ok small py-w" data-hp-give="*">🌳 Give to all ' + hl.length + ': ' + rupee(hs) + '</button>' : '') + '<p class="muted">They see it at once. Those whose UPI ID you have move to "Ready to pay".</p>';
    var waitUpi = hsleep.map(function (r) { var q = S().byId[r.person_id] || {}, ph = pkey(q.phone), msg = 'Hi ' + String(r.name).split(/\s+/)[0] + (/^HELP:/.test(r.story_id) ? ', thank you for adding family members to ' : ', thank you for bringing our family together on ') + B().brand() + '! Your ' + (/^HELP:/.test(r.story_id) ? 'bonus' : 'reward') + ' is ' + rupee(r.amount) + '. Open this and tell us your UPI ID or Google Pay number: ' + location.origin + location.pathname + '#earn'; return '<div class="py-s"><span><b class="no-tr">' + esc(r.name) + '</b> · ' + rupee(r.amount) + '<small>' + kind(r) + '</small></span><a class="btn light small" target="_blank" rel="noopener" href="' + esc('https://wa.me/' + (ph || '') + '?text=' + encodeURIComponent(msg)) + '">💬 Ask</a><button type="button" class="link small" data-sc-set="rejected" data-id="' + esc(r.id) + '">Cancel</button></div>'; }).join('');
    if (tab === 'pay') body = give + (hl.length && !n ? '' : n ? '<p class="py-how">1. <span>Copy the UPI ID and pay in your UPI app.</span> 2. <span>Come back and tap</span> <b>Mark paid</b>. <span>Relatives are told that payments are settled every Monday, and they get a message when you tap it.</span></p>' : '<div class="py-none">✅ <b>Nobody is waiting for money.</b></div>') +
      group('💳 Ready to pay', 'You have their UPI ID or number', cl.map(function (r) { return [hrs(r.since || r.at), r, cardBox]; }).concat(ready.map(function (g) { return [age(g), g, person]; })).sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[2](x[1]); })) + group('💬 Ask for the UPI ID', 'They won, but did not tell where to send it', ask.map(person)) + (waitUpi ? '<div class="py-g"><b>💬 Given, no UPI ID yet (' + hsleep.length + ')</b><small>They can type it in RootMap. Send them a reminder.</small></div>' + waitUpi : '') +
      (wait.length ? group('⏳ Check the relative first', 'Pay only after you approve who they added', wait.map(person)) + '<button type="button" class="btn light small py-w" data-sp-go="changes">🌳 <span>Open the people waiting for approval</span></button>' : '') +
      (sleep.length ? '<details class="py-d"><summary>🎁 Scratch cards the winner still has to open (' + sleep.length + ')</summary>' + sleep.map(function (r) { return '<div class="py-s"><span><b class="no-tr">' + esc(r.name) + '</b> · ' + rupee(r.amount) + '<small>' + kind(r) + ' · ' + (r.status === 'ready' ? 'not opened yet' : 'opened, no number given yet') + '</small></span><button type="button" class="link small" data-sc-set="rejected" data-id="' + esc(r.id) + '">Cancel card</button></div>'; }).join('') + '</details>' : '');
    else if (tab === 'paid') body = (cPaid.length || old.length ? '' : '<p class="muted">Nothing paid yet.</p>') + (cPaid.length ? '<div class="py-g"><b>🎁 Scratch cards (' + cPaid.length + ')</b></div>' + cPaid.map(function (r) {
        return '<div class="py-s"><span><b class="no-tr">' + esc(r.name) + '</b> · ' + rupee(r.amount) + '<small>' + kind(r) + ' · ' + (r.status === 'given' ? '💚 given to the family' : '✅ paid ' + esc(String(r.paid_at || '').slice(0, 10))) + '</small></span>' + (r.status === 'paid' ? '<button type="button" class="link small" data-sc-set="claimed" data-id="' + esc(r.id) + '">Undo</button>' : '') + '</div>'; }).join('') : '') +
      (old.length ? '<div class="py-g"><b>🍀 Lucky wheel (' + old.length + ')</b></div>' + old.map(function (x) { return '<details class="py-p"><summary><b class="no-tr">' + esc(x.name) + '</b> · ' + rupee(x.amount) + ' · ' + (x.status === 'paid' ? '✅ paid ' + esc(String(x.paid_at || '').slice(0, 10)) : x.status === 'given' ? '💚 given to the family' : '✗ rejected') + '</summary><ul class="plist">' + row(x) + '</ul></details>'; }).join('') : '') +
      '<details class="py-d"' + (AD.all ? ' open' : '') + '><summary>' + esc(tr('All spins')) + ' (' + d.spins + ')</summary><ul class="plist">' + d.list.slice(0, AD.all ? 300 : 15).map(function (x) {
        return '<li class="small"><b class="no-tr">' + esc(x.name) + '</b> <span class="no-tr muted">' + esc(x.phone) + '</span> → <span class="no-tr">' + esc(x.added_name) + '</span> ' + badge(x.added_status) +
          ' · ' + (x.result === 'win' ? '🎉 ' + rupee(x.amount) : '—') + (x.seq ? ' · #' + esc(x.seq) : ' · ' + esc(tr('already won'))) + (x.dup_note ? ' ⚠️' : '') + '</li>';
      }).join('') + '</ul>' + (!AD.all && d.list.length > 15 ? '<button type="button" class="link small" data-sp-all>' + esc(tr('Show all')) + '</button>' : '') + '</details>';
    else body = '<button type="button" class="btn light small py-w" data-sp-go="week">📋 Weekly rewards: levels and amounts ›</button>' + (d.pts ? '<div class="okbox small">⭐ The wheel gives points now, no money. The budget below is only for what was promised before the weekly rewards.</div>' : '') + '<div class="py-g"><b>🍀 Lucky wheel money</b><small>' + rupee(d.budget - d.left) + ' of ' + rupee(d.budget) + ' is won, ' + rupee(d.left) + ' is left' + (d.on ? '' : ' · <b>The wheel is off (SPIN = NO)</b>') + '</small></div>' +
      (d.prizes && !d.pts && d.left < 30 ? '<div class="warnbox small">⚠️ <span>Only a little money is left on the wheel:</span> <b>' + rupee(d.left) + '</b>. <span>Raise the budget to keep the prizes going.</span></div>' : '') +
      (d.prizes ? '<form id="spAdF" class="sp-adf"><label><span>Total budget (₹)</span><input name="budget" type="number" inputmode="numeric" min="0" max="1000000" value="' + esc(d.budget) + '"></label><button class="btn ok small" type="submit">Save</button></form><div id="spAdE" class="error small"></div>' +
        (d.pts ? '' : '<div class="py-g"><b>🔒 Which spin wins</b><small>Only you see this</small></div>') + '<p class="no-tr">' + d.prizes.map(function (x) { return 'Every ' + x[0] + (x[0] % 10 === 3 && x[0] !== 13 ? 'rd' : x[0] % 10 === 2 && x[0] !== 12 ? 'nd' : x[0] % 10 === 1 && x[0] !== 11 ? 'st' : 'th') + ' spin: <b>' + rupee(x[1]) + '</b>'; }).join('<br>') + '</p>' : '') +
      '<p class="muted">' + d.spins + ' spins so far (now #' + d.lastSeq + ').' + (d.pts ? '' : ' Next win: #' + (d.next ? d.next[0] + ', ' + rupee(d.next[1]) : d.nextWinAt || '-') + '.') + ' To change the rule or the wheel, open the Settings tab of your Google Sheet, rows that start with SPIN_.</p>' +
      (H ? '<div class="py-g"><b>🌳 Bonus for helpers</b><small>' + (H.over ? 'Ended: only members sent before ' + esc(H.from) + ' count.' : 'Every approved member brings at least this much. From ' + esc(H.from) + ' the weekly rewards replace it.') + ' It comes out of the total budget above.</small></div><form id="spHelpF" class="sp-adf"><label><span>For each approved member (₹)</span><input name="amount" type="number" inputmode="numeric" min="1" max="5000" value="' + esc(H.each) + '"></label><label class="py-ck"><input type="checkbox" name="on"' + (H.on ? ' checked' : '') + '> <span>On</span></label><button class="btn ok small" type="submit">Save</button></form>' : '') +
      '<div class="py-g"><b>Other rewards</b></div>' + [['week', '📋 Weekly rewards'], ['topper', '👑 Topper of the week'], ['prize', '🏆 Prize with a countdown'], ['stories', '🎙️ Story scratch cards'], ['sponsor', '🎁 Sponsor the family']].map(function (x) { return '<button type="button" class="btn light small py-w" data-sp-go="' + x[0] + '">' + x[1] + ' ›</button>'; }).join('');
    host.className = 'small py';
    host.innerHTML = '<div class="py-top"><div><b>' + rupee(topay) + '</b><span>to pay</span></div><div class="ok"><b>' + rupee(paid) + '</b><span>paid</span></div><div><b>' + rupee(d.left) + '</b><span>left for the wheel</span></div></div>' +
      '<div class="py-seg" role="tablist">' + [['pay', 'To pay' + (n ? ' (' + n + ')' : '')], ['paid', 'Paid'], ['set', '⚙️ Settings']].map(function (x) { return '<button type="button" role="tab" aria-selected="' + (tab === x[0]) + '" class="' + (tab === x[0] ? 'on' : '') + '" data-sp-tab="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' + body +
      (tab !== 'set' && window.RMSponsor && window.RMSponsor.askWinners && (wins.length || cards.length) ? '<div class="py-g"><b>💚 Ask winners to sponsor the family</b><small>' + (tab === 'pay' ? 'Ask before you pay: then they can leave a share with you.' : 'They have the money: they can send back a share by UPI.') + '</small></div><button type="button" class="btn light small py-w" data-sponsor="askwin">📲 <span>Send the question on WhatsApp</span></button>' : '');
  }
  function adminSave(e) {
    e.preventDefault(); var f = e.target;
    if (f.id === 'spHelpF') { B().api('spinCardSave', { what: 'help', on: f.on.checked ? 1 : 0, amount: f.amount.value.trim() }).then(function (d) { AD.cards = d.list; AD.help = d.help; SP.at = 0; paintAdmin(); B().toast(tr('Saved ✓')); }).catch(function (er) { B().toast(err(er), true); }); return; } // RM_FAIR
    if (f.id !== 'spAdF') return;
    B().busy(true, tr('Saving…'));
    B().api('spinAdminSave', { budget: f.budget.value.trim() === '' ? 'empty' : f.budget.value }).then(function (d) { AD.d = d; paintAdmin(); B().toast(tr('Saved ✓')); load().then(paintHome, function () { /* later */ }); })
      .catch(function (er) { $('#spAdE').textContent = err(er); }).finally(function () { B().busy(false); });
  }
  function adminClick(e) {
    var t;
    if ((t = e.target.closest('[data-sp-tab]'))) { AD.tab = t.getAttribute('data-sp-tab'); paintAdmin(); return; }
    if ((t = e.target.closest('[data-hp-give]'))) { // RM_FAIR
      var hid = t.getAttribute('data-hp-give'), hids = hid === '*' ? AD.help.list.map(function (x) { return x.id; }) : [hid];
      if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Sure? Tap again'; return; }
      t.disabled = true;
      B().api('spinHelpGive', { ids: hids }).then(function (d) { AD.cards = d.list; AD.cardPaid = d.paid; AD.help = d.help; SP.at = 0; paintAdmin(); B().toast(tr('Saved ✓')); return B().api('spinAdminList', {}).then(function (x) { AD.d = x; paintAdmin(); }); }).catch(function (er) { B().toast(err(er), true); paintAdmin(); });
      return;
    }
    if ((t = e.target.closest('[data-sp-go]'))) { B().adminPage(t.getAttribute('data-sp-go')); return; }
    if ((t = e.target.closest('[data-sp-payall]'))) {
      var g = AD.by[t.getAttribute('data-sp-payall')]; if (!g || !g.l.length) return;
      t.disabled = true;
      B().api('spinAdminSet', { id: g.l[0].id, ids: g.l.map(function (y) { return y.id; }), status: 'paid' }).then(function () { SP.at = 0; B().toast(tr('Saved ✓')); return B().api('spinAdminList', {}).then(function (d) { AD.d = d; paintAdmin(); }); })
        .catch(function (er) { t.disabled = false; B().toast(err(er), true); });
      return;
    }
    if ((t = e.target.closest('[data-open]'))) { B().openPerson(t.getAttribute('data-open')); return; }
    if ((t = e.target.closest('[data-sp-ask]'))) { var ag = AD.by[t.getAttribute('data-sp-ask')]; if (ag) B().adminAsk({ name: ag.x.name, phone: ag.x.phone, about: '', qs: ['upi'] }); return; }
    if ((t = e.target.closest('[data-sp-copy]'))) { var v = t.getAttribute('data-sp-copy'); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { B().toast(tr('Copied.')); }, function () { prompt('UPI', v); }); return; }
    if (e.target.closest('[data-sp-all]')) { AD.all = true; paintAdmin(); return; }
    if ((t = e.target.closest('[data-sp-set]'))) {
      var st = t.getAttribute('data-sp-set'), id = t.getAttribute('data-id');
      var x = AD.d.list.filter(function (y) { return y.id === id; })[0];
      if (st === 'paid' && x && x.added_status !== 'approved' && !confirm(tr('The new member is not approved yet. Mark as paid anyway?'))) return;
      if (st === 'rejected' && !confirm(tr('Reject this reward? The money goes back to the budget.'))) return;
      t.disabled = true;
      B().api('spinAdminSet', { id: id, status: st }).then(function () { SP.at = 0;
        AD.d.list.forEach(function (y) { if (y.id === id) { y.status = st; } });
        B().toast(tr('Saved ✓'));
        return B().api('spinAdminList', {}).then(function (d) { AD.d = d; paintAdmin(); });
      }).catch(function (er) { t.disabled = false; B().toast(err(er), true); });
    }
  }

  /* ------------------------------ styles ------------------------------ */
  function css() {
    if (document.getElementById('spCss')) return;
    var st = document.createElement('style'); st.id = 'spCss';
    st.textContent = [
      '.sp-hcard{position:relative;display:flex;gap:12px;align-items:flex-start;background:linear-gradient(135deg,#fff7e6,#fff);border:1px solid #f3d9a4;border-radius:14px;padding:12px 14px;margin:10px 0}',
      '.me-top{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.me-top>div{border:1px solid var(--line);border-radius:12px;padding:9px 8px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;background:#f7f9fb}.me-top>div.ok{background:#effaf1;border-color:#b9e3c3}.me-top small{font-size:13px;color:#555}.me-top b{font-size:20px}.me-top .ok b{color:#1b5e33}.me-gave{margin:10px 0 0;font-size:14.5px;color:#1b5e33}.me-h{margin:18px 0 2px;font-size:16px}',
      '.me-r{display:flex;gap:10px;align-items:flex-start;padding:11px 0;border-top:1px solid var(--line)}.me-h+.me-r{border-top:0}.me-i{flex:none;width:36px;height:36px;border-radius:50%;background:#eef2f6;display:flex;align-items:center;justify-content:center;font-size:18px}.me-r small{font-size:13.5px;color:#555;line-height:1.4}.me-r .me-s{color:#8a4b00;font-weight:600}.me-r .me-s.ok{color:#1b5e33}.me-r .me-s.no{color:#a32020}.me-r .btn{align-self:flex-start;min-height:44px;margin-top:6px}.me-n{flex:none;font-size:17px;color:var(--text)}.me-n.ok{color:#1b5e33}.me-n.no{color:#777;font-weight:400}',
      '.er-card{background:linear-gradient(180deg,#effaf1,#fff 45%);border:1px solid #b9e3c3;border-radius:14px;padding:10px 12px;margin:8px 0}.er-h{display:flex;flex-direction:column;gap:1px;margin-bottom:4px}.er-h b{font-size:17px}.er-h small{color:var(--muted);font-size:13px}',
      '.sp-fair,.me-fair{margin:8px 0;padding:8px 12px;border-radius:12px;background:#ebfbee;color:#1b5e33;font-size:15px;line-height:1.35}.me-fair small{display:block;margin-top:2px;font-size:13.5px;color:#33543f}.py-hl .py-s .btn{flex:none}.py-ck{display:flex;align-items:center;gap:8px;min-height:44px}.py-ck input{width:22px;height:22px}',
      '.sp-wait{margin:8px 0;padding:8px 12px;border-radius:12px;background:#e7f1fb;color:#1f3a5f;font-size:14.5px;line-height:1.35;text-align:left}.sp-wait b,.sp-wait small{display:block}.sp-wait small{font-size:13.5px;margin-top:2px}.py-w8{white-space:nowrap}.py-w8.late{color:#b42318;font-weight:700}',
      '.er-fs{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;padding:4px 0}.er-fs::-webkit-scrollbar{display:none}.er-f{flex:0 0 74px;min-width:0;display:flex;flex-direction:column;align-items:center;border:0;border-radius:12px;background:none;padding:4px 2px;font:inherit;line-height:1.25;color:var(--text);cursor:pointer}.er-f:disabled{opacity:1;color:var(--text);cursor:default}.er-f.self{background:#fff3bf}.er-f small{max-width:100%;margin-top:3px;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.er-f b{font-size:16px;color:#1b5e33}.er-f>span:last-child{font-size:12px;color:#6b4a00;text-align:center}.er-f>span.ok{color:#1b5e33}.er-bt{display:flex;gap:8px}.er-bt .er-all{flex:1;margin-bottom:0}#rmEarned .sn-give:not(:empty){display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;padding:8px 12px 4px}#rmEarned .sn-give b,#rmEarned .sn-give p{flex:1 1 100%}#rmEarned .sn-give small{display:none}#rmEarned .sn-give .btn{flex:1 1 60%;width:auto;margin:4px 0}#rmEarned .sn-give .sn-later{margin:0}',
      '.er-r{display:flex;align-items:center;gap:10px;width:100%;min-height:54px;border:0;border-top:1px solid var(--line);background:none;font:inherit;color:var(--text);text-align:left;padding:7px 4px;cursor:pointer}.er-r[hidden]{display:none}.er-r:disabled{cursor:default;opacity:1;color:var(--text)}.er-r.self{background:#fff3bf;border-radius:10px}',
      '.er-av{flex:none;width:40px;height:40px;border-radius:50%;background:#dbe4ee;color:var(--brand);font-weight:700;display:flex;align-items:center;justify-content:center;overflow:hidden}.er-av img{width:100%;height:100%;object-fit:cover}.er-g{flex:1;min-width:0;display:flex;flex-direction:column}.er-g b{overflow-wrap:anywhere;font-size:15px;line-height:1.3}.er-r small{color:#555;font-size:12.5px}.er-a{flex:none;max-width:44%;display:flex;flex-direction:column;align-items:flex-end;text-align:right}.er-a b{font-size:18px;color:#1b5e33}.er-a small.ok{color:#1b5e33;font-weight:700}.er-all{width:100%;min-height:44px;margin-top:6px}',
      '.sp-hcard .big{font-size:34px;line-height:1}.sp-hspin{display:inline-block;animation:spWob 3s ease-in-out infinite}',
      '.sp-head{display:block;font-size:17px;padding-right:18px}',
      '.sp-more{margin:6px 0}.sp-more summary{font-weight:700;font-size:15px;color:var(--brand-2);cursor:pointer;padding:8px 0;min-height:28px}',
      '.sp-steps{list-style:none;margin:8px 0;padding:0;display:flex;flex-direction:column;gap:6px;text-align:left}',
      '.sp-steps li{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #e9ecef;border-radius:10px;padding:7px 9px;font-size:14px;line-height:1.25}',
      '.sp-steps li.on{border-color:#2b8a3e;background:#ebfbee;box-shadow:0 0 0 2px #b2f2bb}.sp-steps li.done{opacity:.6}',
      '.sp-steps .sp-n{flex:none;width:24px;height:24px;border-radius:50%;background:#1f3a5f;color:#fff;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center}',
      '.sp-steps li.on .sp-n{background:#2b8a3e}.sp-steps .sp-ic{flex:none;font-size:18px}.sp-steps .sp-tx{display:flex;flex-direction:column}.sp-steps small{color:#666;font-size:12px}',
      '.sp-compact li{padding:5px 8px;font-size:13px}.sp-compact .sp-n{width:20px;height:20px;font-size:12px}.sp-compact .sp-ic{font-size:15px}',
      '.sp-hcard>.link{position:absolute;top:6px;right:8px}.sp-hbtns{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}',
      '.sp-left{display:inline-block;background:#2b8a3e;color:#fff;border-radius:999px;padding:0 8px;font-weight:700;font-size:12px}',
      '@keyframes spWob{0%,100%{transform:rotate(0)}50%{transform:rotate(25deg)}}',
      '.sp-rels{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:6px 0 10px}.sp .sp-rel{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:62px;padding:6px 2px;font-size:13px;min-width:0}.sp .sp-rel span{overflow:hidden;text-overflow:ellipsis;max-width:100%;white-space:nowrap}.sp .sp-rel .qa-ico{font-size:22px}',
      '@media (max-width:330px){.sp-rels{grid-template-columns:repeat(3,minmax(0,1fr))}}',
      '.sp-pick{width:100%;margin:4px 0 6px}.sp-rules{text-align:center;margin:6px 0}.sp-dup{margin:4px 0}',
      '.sp-ov{position:fixed;inset:0;z-index:9990;background:rgba(10,20,40,.72);overflow-y:auto;overscroll-behavior:contain;display:flex;padding:12px;animation:spIn .25s ease-out}@keyframes spIn{from{opacity:0}to{opacity:1}}',
      '.sp-wheelbox{position:relative;text-align:center;margin:auto;width:min(440px,100%);background:#fff;color:var(--text);border-radius:20px;padding:16px 16px calc(14px + env(safe-area-inset-bottom));box-shadow:0 20px 60px rgba(0,0,0,.4)}',
      '.sp-wheelbox h2{margin:4px 44px 2px;font-size:21px;line-height:1.25;overflow-wrap:anywhere}.sp-sub{font-size:15px;color:#51606f;margin:0 0 6px}.sp-x{position:absolute;top:10px;right:10px;width:44px;height:44px;border:0;border-radius:50%;background:#eef1f5;color:#1f2937;font-size:18px;cursor:pointer;z-index:3}',
      '.sp-ov .sp-stage{outline:none}.sp-ov .sp-stage:focus-visible .sp-hub{box-shadow:0 0 0 4px #ffd43b}.sp-stage{position:relative;width:min(78vw,320px,48vh);width:min(78vw,320px,48dvh);margin:10px auto 4px;aspect-ratio:1;border-radius:50%;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;transition:width .3s;outline-offset:6px}',
      '.sp-stage.ready{cursor:pointer;animation:spPulse 1.6s ease-in-out infinite}@keyframes spPulse{0%,100%{box-shadow:0 0 0 0 rgba(240,140,0,.55)}50%{box-shadow:0 0 0 14px rgba(240,140,0,.12)}}.sp-has .sp-stage{width:min(56vw,220px,30vh)}',
      '.sp-hub{position:absolute;left:50%;top:50%;width:26%;height:26%;margin:-13% 0 0 -13%;border-radius:50%;background:#fff;border:4px solid #1f3a5f;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:32px;z-index:2;pointer-events:none}.sp-has .sp-hub{font-size:24px}.ready .sp-hub{animation:spTap 1.1s ease-in-out infinite}@keyframes spTap{0%,100%{transform:scale(1)}50%{transform:scale(1.14)}}',
      '.sp-hint{font-size:20px;font-weight:800;color:#a84300;min-height:28px;margin:12px 0 6px}.sp-hint:empty{display:none}.sp-later{display:inline-block;padding:10px 24px;font-size:16px;min-height:44px}.sp-wheelbox .sp-more summary{font-size:14px;padding:6px 0;min-height:24px}',
      '.sp-of{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}.sp-of .qa-pchip.on{border-color:#2b8a3e;background:#ebfbee}.sp-ofbox{background:#f6f8fa;border-radius:12px;padding:10px;margin:4px 0 10px}.sp-ofbox input{width:100%;margin-bottom:8px}',
      '.sp-rot{width:100%;height:100%;border-radius:50%;box-shadow:0 6px 24px rgba(0,0,0,.18),0 0 0 6px #1f3a5f inset}',
      '.sp-svg{width:100%;height:100%;display:block}.sp-free{animation:spFree .5s linear infinite}',
      '@keyframes spFree{from{transform:rotate(var(--a,0deg))}to{transform:rotate(calc(var(--a,0deg) + 360deg))}}',
      '.sp-pointer{position:absolute;left:50%;top:-6px;transform:translateX(-50%);width:0;height:0;border-left:16px solid transparent;border-right:16px solid transparent;border-top:30px solid #e03131;z-index:2;filter:drop-shadow(0 2px 2px rgba(0,0,0,.3))}',
      '.sp-go{width:100%;font-size:20px;font-weight:800;padding:14px;margin-top:8px;letter-spacing:1px}',
      '.sp-win,.sp-lose{border-radius:12px;padding:12px;margin:8px 0}.sp-win{background:#ebfbee;border:1px solid #b2f2bb}.sp-lose{background:#f1f3f5}',
      '.sp-big{font-size:22px;font-weight:800;margin-bottom:4px}.sp-upi{display:flex;gap:6px;margin-top:8px}.sp-upi input{flex:1;min-width:0}',
      '.sp-acts{display:flex;flex-direction:column;gap:8px;margin-top:8px}',
      '.sp-banner{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom));z-index:9999;display:flex;align-items:center;gap:10px;background:#1f3a5f;color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,.3);width:min(94vw,440px);animation:spUp .35s ease-out}',
      '.sp-banner .small{opacity:.85}.sp-banner .link{color:#fff}.sp-banner>div{flex:1}.sp-bwheel{font-size:30px;animation:spFree 2s linear infinite;display:inline-block}',
      '@keyframes spUp{from{transform:translate(-50%,40px);opacity:0}to{transform:translate(-50%,0);opacity:1}}',
      '.sp-conf{position:fixed;inset:0;pointer-events:none;z-index:10000;overflow:hidden}.sp-conf span{position:absolute;top:-40px;animation:spFall 2.6s ease-in forwards}',
      '@keyframes spFall{to{transform:translateY(110vh) rotate(540deg)}}',
      '.sp-astats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0}.sp-astats div{background:#f1f3f5;border-radius:10px;padding:6px;text-align:center}',
      '.sp-astats b{display:block;font-size:16px}.sp-astats span{font-size:12.5px;color:#666}@media (max-width:380px){.sp-astats{grid-template-columns:repeat(2,1fr)}}',
      '.py{color:var(--text)}.py-top{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0 10px}.py-top div{background:#fff4e6;border-radius:12px;padding:9px 4px;text-align:center}.py-top div.ok{background:#e3f5ea}.py-top div:last-child{background:#f1f3f5}.py-top b{display:block;font-size:20px;line-height:1.2}.py-top span{font-size:12.5px;color:#555}',
      '.py-seg{display:flex;background:#eef2f7;border-radius:12px;padding:3px;margin-bottom:8px}.py-seg button{flex:1;border:0;background:none;font:inherit;font-size:15px;color:#475467;border-radius:10px;padding:8px 4px;min-height:44px;cursor:pointer}.py-seg button.on{background:#fff;color:var(--brand);font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.18)}.py-how{margin:6px 0;color:#475467;font-size:14px}',
      '.py-g{display:flex;flex-direction:column;margin:16px 0 6px}.py-g b{font-size:16px}.py-g small{color:#5b6675;font-size:13px}.py-l{list-style:none;margin:0;padding:0}.py-c{border:1px solid var(--line);border-radius:14px;padding:11px 12px;margin:0 0 9px;background:#fff}.py-h{display:flex;gap:10px;align-items:flex-start}.py-h>div{flex:1;min-width:0;display:flex;flex-direction:column}.py-h b{font-size:17px;overflow-wrap:anywhere}.py-h small{color:#5b6675;font-size:13px;overflow-wrap:anywhere}.py-h strong{font-size:22px;color:#1b5e33}',
      '.py-to{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#f6f8fa;border-radius:10px;padding:6px 8px;margin-top:8px}.py-to span{color:#5b6675}.py-to b{flex:1;min-width:0;overflow-wrap:anywhere;font-size:15px}.py-c .sp-abtns .btn{flex:1 1 140px;min-height:44px}.py-c details{margin-top:8px}.py summary{cursor:pointer;color:var(--brand);padding:6px 0}.py-p{border-top:1px solid var(--line)}.py-p summary{color:var(--text);padding:11px 2px}.py .plist{list-style:none;padding-left:0;margin:4px 0}.py-w{width:100%;min-height:44px;margin:4px 0}.py-d{border-top:1px solid var(--line);margin-top:12px;padding-top:4px}',
      '.py-s{display:flex;align-items:center;gap:8px;border-top:1px solid var(--line);padding:8px 2px}.py-s>span{flex:1;min-width:0}.py-s small{display:block;color:#5b6675;font-size:13px}.py-none{background:#e3f5ea;border-radius:12px;padding:14px;text-align:center;font-size:16px;margin:8px 0}',
      '.sp-arow.due{border-left:4px solid #f08c00;padding-left:8px}.sp-abtns{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}',
      '.sp-tag{display:inline-block;font-size:12.5px;border-radius:999px;padding:0 7px;background:#fff3bf;color:#7a5b00}.sp-tag.ok{background:#d3f9d8;color:#2b8a3e}.sp-tag.bad{background:#ffe3e3;color:#c92a2a}',
      '.sp-warn{color:#c92a2a}',
      '.sp-prizes{display:flex;flex-direction:column;align-items:center;gap:6px;background:#fff9db;border:1px solid #ffe066;border-radius:12px;padding:9px 8px;margin:8px 0;font-size:14px;line-height:1.35;color:#5c4400;text-align:center}.sp-coins{display:flex;flex-wrap:wrap;justify-content:center;gap:6px}.sp-coins i{font-style:normal;font-weight:800;font-size:15px;background:#b84300;color:#fff;border-radius:999px;padding:2px 10px}.sp-prizes small{font-size:12.5px}',
      '.sp-adf{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin:8px 0;color:var(--text)}.sp-adf label{flex:1 1 130px;margin:0}.sp-adf input,.sp-adf select{width:100%}',
      '@media (prefers-reduced-motion:reduce){.sp-hspin,.sp-bwheel,.sp-ov,.sp-stage.ready,.ready .sp-hub{animation:none}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ------------------------------ wiring ------------------------------ */
  document.addEventListener('click', function (e) {
    if (!B() || !e.target || !e.target.closest) return;
    var t;
    if (e.target.closest('[data-sp-close]')) { e.preventDefault(); e.stopPropagation(); closeWheel(); return; }
    if ((t = e.target.closest('[data-spin-open]'))) { e.preventDefault(); e.stopPropagation(); var bn = $('#spBanner'); if (bn) bn.remove(); if (creds().length) openWheel(); else openAdd(); return; }
    if ((t = e.target.closest('[data-sp-add]'))) { e.preventDefault(); e.stopPropagation(); var nw = !!W.el; openAdd({ of: t.getAttribute('data-sp-add') || '' }); if (nw && B().spinDrop) B().spinDrop(); return; }
    if ((t = e.target.closest('[data-sp-upi]'))) { e.preventDefault(); e.stopPropagation(); upiSheet(t.getAttribute('data-sp-upi')); return; }
    if ((t = e.target.closest('[data-sp-share]'))) { e.preventDefault(); e.stopPropagation(); B().waShare(shareText(parseInt(t.getAttribute('data-sp-share'), 10) || 0)); return; }
    if ((t = e.target.closest('[data-er-mine]'))) { e.preventDefault(); e.stopPropagation(); openEarnings(); return; }
    if ((t = e.target.closest('[data-er-open]'))) { e.preventDefault(); e.stopPropagation(); B().openPerson(t.getAttribute('data-er-open')); return; }
    if ((t = e.target.closest('[data-er-all]'))) { e.preventDefault(); e.stopPropagation(); SP.earnAll = !SP.earnAll; paintEarned(); var ec = document.getElementById('rmEarned'); if (!SP.earnAll && ec && ec.getBoundingClientRect().top < 0) ec.scrollIntoView(); return; }
    if ((t = e.target.closest('[data-sp-bx]'))) { e.preventDefault(); var b2 = $('#spBanner'); if (b2) b2.remove(); return; }
    if ((t = e.target.closest('[data-sp-hhide]'))) { e.preventDefault(); e.stopPropagation(); lsSet(K.hide, Date.now() + 14 * 864e5); paintHome(); }
  }, true);
  function fromHash() {
    if (/^#earn$/.test(location.hash)) { history.replaceState(null, '', location.pathname + location.search); openEarnings(); return; } // RM_DAILY: from the message "was sent to you"
    if (!/[#&]spin\b/.test(location.hash)) return;
    history.replaceState(null, '', location.pathname + location.search);
    var wait = function (n) { // let the language / login screens go first
      var sh = document.getElementById('sheet');
      if (n > 0 && sh && !sh.classList.contains('hidden')) { setTimeout(function () { wait(n - 1); }, 700); return; }
      if (live()) { if (creds().length) openWheel(); else openAdd(); }
    };
    wait(40);
  }
  window.addEventListener('hashchange', function () { if (B() && B().ready()) fromHash(); });
  function boot(n) {
    if (!B() || !B().ready()) { if (n < 120) setTimeout(function () { boot(n + 1); }, 250); return; }
    if (SP.booted) return; SP.booted = true;
    if (B().addWords) B().addWords(WORDS);
    SP.cfg = lsGet(K.cfg, null);
    var had = JSON.stringify(SP.cfg || {});
    if (SP.cfg) paintHome();
    load().then(function (d) {
      if (JSON.stringify(d) === had) return;
      if (document.getElementById('rmSpinHome')) paintHome(); else if (B().rerenderHome) B().rerenderHome();
    }).catch(function (e) { err(e); }).then(fromHash);
  }
  window.RMSpin = { css: css, walletAgain: function () { SP.at = 0; if (document.getElementById('myEarn')) openEarnings(); }, /* RM_WEEK */ waitHtml: waitHtml, earnings: openEarnings, onApi: onApi, onQueue: onQueue, isOpen: isOpen, canAdd: function () { return live() && budgetLeft() > 0; }, homeHtml: homeHtml, earnedHtml: earnedHtml, stale: function () { SP.at = 0; }, payCards: function (d) { AD.cards = d.list; AD.help = d.help; AD.cardPaid = d.paid; paintAdmin(); }, adminTools: adminTools, open: function () { if (creds().length) openWheel(); else openAdd(); }, add: openAdd, wheel: openWheel, confetti: confetti, myPhone: myPhone, close: function () { closeWheel(true); },
    luck: function () { return live() ? { pts: pts(), week: SP.cfg.week && SP.cfg.week.on ? SP.cfg.week : null, spins: creds().length, left: budgetLeft(), recent: SP.cfg.recent || [], stories: SP.cfg.stories || [], top: SP.cfg.top || 0, card: SP.cfg.card || 0 } : null; }, // for the small guide cards (streaks.js)
    ageToYear: ageToYear, refresh: function () { return load().then(paintHome); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(0); }); else boot(0);

  /* ------------------------------ words in Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) ------------------------------ */
  var WORDS = {
    'Please type your 10-digit mobile number.': ['നിങ്ങളുടെ 10 അക്ക മൊബൈൽ നമ്പർ നൽകൂ.', 'अपना 10 अंकों का मोबाइल नंबर लिखें।', 'ನಿಮ್ಮ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಬರೆಯಿರಿ.'],
    'Add': ['ചേർക്കൂ', 'जोड़ें', 'ಸೇರಿಸಿ'],
    '{n} is added!': ['{n} ചേർത്തു!', '{n} जुड़ गए!', '{n} ಸೇರಿಸಲಾಗಿದೆ!'],
    'Your rewards add up. Payments are settled every Monday.': ['നിങ്ങളുടെ സമ്മാനങ്ങൾ ഒരുമിച്ച് കൂട്ടും. എല്ലാ തിങ്കളാഴ്ചയും പണം നൽകും.', 'आपके इनाम जुड़ते रहते हैं। भुगतान हर सोमवार को होता है।', 'ನಿಮ್ಮ ಬಹುಮಾನಗಳು ಒಟ್ಟಾಗುತ್ತವೆ. ಪ್ರತಿ ಸೋಮವಾರ ಪಾವತಿ ಆಗುತ್ತದೆ.'],
    'Payments are settled every Monday.': ['എല്ലാ തിങ്കളാഴ്ചയും പണം നൽകും.', 'भुगतान हर सोमवार को होता है।', 'ಪ್ರತಿ ಸೋಮವಾರ ಪಾವತಿ ಆಗುತ್ತದೆ.'],
    'My wallet': ['എന്റെ വാലറ്റ്', 'मेरा वॉलेट', 'ನನ್ನ ವಾಲೆಟ್'], 'Coming on Monday': ['തിങ്കളാഴ്ച കിട്ടും', 'सोमवार को मिलेगा', 'ಸೋಮವಾರ ಸಿಗುತ್ತದೆ'], 'Full profiles': ['പൂർണ്ണ പ്രൊഫൈലുകൾ', 'पूरी प्रोफ़ाइल', 'ಪೂರ್ಣ ಪ್ರೊಫೈಲ್‌ಗಳು'], '📋 Full profiles': ['📋 പൂർണ്ണ പ്രൊഫൈലുകൾ', '📋 पूरी प्रोफ़ाइल', '📋 ಪೂರ್ಣ ಪ್ರೊಫೈಲ್‌ಗಳು'], 'Weekly spin': ['ആഴ്ചയിലെ കറക്കം', 'हफ़्ते का स्पिन', 'ವಾರದ ಸುತ್ತು'], '🎡 Weekly spin': ['🎡 ആഴ്ചയിലെ കറക്കം', '🎡 हफ़्ते का स्पिन', '🎡 ವಾರದ ಸುತ್ತು'],
    'Score {n}': ['സ്കോർ {n}', 'स्कोर {n}', 'ಸ್ಕೋರ್ {n}'], 'Weekly rewards': ['ആഴ്ചയിലെ സമ്മാനങ്ങൾ', 'हफ़्ते के इनाम', 'ವಾರದ ಬಹುಮಾನಗಳು'], '📋 Weekly rewards': ['📋 ആഴ്ചയിലെ സമ്മാനങ്ങൾ', '📋 हफ़्ते के इनाम', '📋 ವಾರದ ಬಹುಮಾನಗಳು'],
    'Influencers earn money every week': ['ഇൻഫ്ലുവൻസർമാർക്ക് ആഴ്ചതോറും പണം', 'इन्फ्लुएंसर हर हफ़्ते पैसे कमाते हैं', 'ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್‌ಗಳಿಗೆ ಪ್ರತಿ ವಾರ ಹಣ'], 'Share your link, complete profiles, get likes. Tap to see how.': ['ലിങ്ക് അയയ്ക്കൂ, പ്രൊഫൈൽ പൂർത്തിയാക്കൂ, ലൈക്ക് നേടൂ. എങ്ങനെ എന്നറിയാൻ തൊടൂ.', 'लिंक भेजें, प्रोफ़ाइल पूरी करें, लाइक पाएँ। कैसे, यह देखने के लिए छुएँ।', 'ಲಿಂಕ್ ಕಳುಹಿಸಿ, ಪ್ರೊಫೈಲ್ ಪೂರ್ಣಗೊಳಿಸಿ, ಲೈಕ್ ಪಡೆಯಿರಿ. ಹೇಗೆಂದು ನೋಡಲು ಒತ್ತಿ.'],
    'Join as an influencer to earn money every week.': ['ആഴ്ചതോറും പണം നേടാൻ ഇൻഫ്ലുവൻസർ ആയി ചേരൂ.', 'हर हफ़्ते पैसे कमाने के लिए इन्फ्लुएंसर बनें।', 'ಪ್ರತಿ ವಾರ ಹಣ ಗಳಿಸಲು ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಆಗಿ ಸೇರಿ.'], 'Join as an influencer to get this money. It is free.': ['ഈ പണം കിട്ടാൻ ഇൻഫ്ലുവൻസർ ആയി ചേരൂ. ചേരാൻ പണം വേണ്ട.', 'यह पैसे पाने के लिए इन्फ्लुएंसर बनें। यह मुफ़्त है।', 'ಈ ಹಣ ಪಡೆಯಲು ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಆಗಿ ಸೇರಿ. ಇದು ಉಚಿತ.'], 'Join as an influencer': ['ഇൻഫ്ലുവൻസർ ആയി ചേരൂ', 'इन्फ्लुएंसर बनें', 'ಇನ್‌ಫ್ಲುಯೆನ್ಸರ್ ಆಗಿ ಸೇರಿ'], 'Week of {d}': ['{d}-ന് തുടങ്ങിയ ആഴ്ച', '{d} वाला हफ़्ता', '{d} ರ ವಾರ'], 'Your weekly reward': ['നിങ്ങളുടെ ആഴ്ചയിലെ സമ്മാനം', 'आपका हफ़्ते का इनाम', 'ನಿಮ್ಮ ವಾರದ ಬಹುಮಾನ'], '{a} for the score {n}': ['സ്കോർ {n}-ന് {a}', 'स्कोर {n} के लिए {a}', 'ಸ್ಕೋರ್ {n} ಗೆ {a}'],
    'For members sent before the weekly rewards started.': ['ആഴ്ചയിലെ സമ്മാനം തുടങ്ങും മുമ്പ് അയച്ച അംഗങ്ങൾക്ക്.', 'हफ़्ते के इनाम शुरू होने से पहले भेजे गए सदस्यों के लिए।', 'ವಾರದ ಬಹುಮಾನ ಆರಂಭವಾಗುವ ಮೊದಲು ಕಳುಹಿಸಿದ ಸದಸ್ಯರಿಗೆ.'],
    'Complete profiles with photo, birth year and place. Full profiles earn money every week.': ['ഫോട്ടോ, ജനിച്ച വർഷം, സ്ഥലം എന്നിവ ചേർത്ത് പ്രൊഫൈൽ പൂർത്തിയാക്കൂ. പൂർണ്ണ പ്രൊഫൈലുകൾക്ക് ആഴ്ചതോറും പണം കിട്ടും.', 'फ़ोटो, जन्म का साल और जगह जोड़कर प्रोफ़ाइल पूरी करें। पूरी प्रोफ़ाइल से हर हफ़्ते पैसे मिलते हैं।', 'ಫೋಟೋ, ಹುಟ್ಟಿದ ವರ್ಷ ಮತ್ತು ಸ್ಥಳ ಸೇರಿಸಿ ಪ್ರೊಫೈಲ್ ಪೂರ್ಣಗೊಳಿಸಿ. ಪೂರ್ಣ ಪ್ರೊಫೈಲ್‌ಗಳಿಗೆ ಪ್ರತಿ ವಾರ ಹಣ ಸಿಗುತ್ತದೆ.'],
    '🍀 Add a relative and spin for points!': ['🍀 ഒരു ബന്ധുവിനെ ചേർത്ത് പോയിന്റിനായി കറക്കൂ!', '🍀 एक रिश्तेदार जोड़ें और अंकों के लिए घुमाएँ!', '🍀 ಒಬ್ಬ ಸಂಬಂಧಿಯನ್ನು ಸೇರಿಸಿ, ಅಂಕಗಳಿಗಾಗಿ ತಿರುಗಿಸಿ!'], 'Spin the wheel for points': ['പോയിന്റിനായി ചക്രം കറക്കൂ', 'अंकों के लिए पहिया घुमाएँ', 'ಅಂಕಗಳಿಗಾಗಿ ಚಕ್ರ ತಿರುಗಿಸಿ'],
    'Add photo, birth year and place': ['ഫോട്ടോ, ജനിച്ച വർഷം, സ്ഥലം ചേർക്കൂ', 'फ़ोटो, जन्म का साल और जगह जोड़ें', 'ಫೋಟೋ, ಹುಟ್ಟಿದ ವರ್ಷ, ಸ್ಥಳ ಸೇರಿಸಿ'], 'A full profile counts for the weekly rewards': ['പൂർണ്ണ പ്രൊഫൈൽ ആഴ്ചയിലെ പണത്തിന് കണക്കാക്കും', 'पूरी प्रोफ़ाइल हफ़्ते के पैसों में गिनी जाती है', 'ಪೂರ್ಣ ಪ್ರೊಫೈಲ್ ವಾರದ ಹಣಕ್ಕೆ ಲೆಕ್ಕವಾಗುತ್ತದೆ'],
    'Payments are settled every Monday': ['എല്ലാ തിങ്കളാഴ്ചയും പണം നൽകും', 'भुगतान हर सोमवार को होता है', 'ಪ್ರತಿ ಸೋಮವಾರ ಪಾವತಿ ಆಗುತ್ತದೆ'],
    'Full profiles earn money every week': ['പൂർണ്ണ പ്രൊഫൈലുകൾക്ക് ആഴ്ചതോറും പണം', 'पूरी प्रोफ़ाइल से हर हफ़्ते पैसे', 'ಪೂರ್ಣ ಪ್ರೊಫೈಲ್‌ಗಳಿಗೆ ಪ್ರತಿ ವಾರ ಹಣ'], 'Add photo, birth year and place too. Tap to see how.': ['ഫോട്ടോ, ജനിച്ച വർഷം, സ്ഥലം കൂടി ചേർക്കൂ. എങ്ങനെ എന്നറിയാൻ തൊടൂ.', 'फ़ोटो, जन्म का साल और जगह भी जोड़ें। कैसे, यह देखने के लिए छुएँ।', 'ಫೋಟೋ, ಹುಟ್ಟಿದ ವರ್ಷ, ಸ್ಥಳವನ್ನೂ ಸೇರಿಸಿ. ಹೇಗೆಂದು ನೋಡಲು ಒತ್ತಿ.'],
    '+{n} points!': ['+{n} പോയിന്റ്!', '+{n} अंक!', '+{n} ಅಂಕ!'], 'They are added when the admin approves {n}.': ['അഡ്മിൻ {n}-നെ അംഗീകരിക്കുമ്പോൾ ചേർക്കും.', 'जब एडमिन {n} को मंज़ूर करेंगे, तब जुड़ेंगे।', 'ಅಡ್ಮಿನ್ {n} ಅವರನ್ನು ಒಪ್ಪಿದಾಗ ಸೇರುತ್ತವೆ.'],
    'My earnings': ['എന്റെ വരുമാനം', 'मेरी कमाई', 'ನನ್ನ ಗಳಿಕೆ'], 'Earned': ['നേടിയത്', 'कमाया', 'ಗಳಿಸಿದ್ದು'], 'Paid to you': ['നിങ്ങൾക്ക് തന്നത്', 'आपको मिला', 'ನಿಮಗೆ ಪಾವತಿಸಿದ್ದು'],
    'Money you won': ['നിങ്ങൾ നേടിയ പണം', 'आपका जीता हुआ पैसा', 'ನೀವು ಗೆದ್ದ ಹಣ'], 'Money you gave as a sponsor': ['സ്പോൺസറായി നിങ്ങൾ നൽകിയ പണം', 'प्रायोजक के रूप में आपका दिया पैसा', 'ಪ್ರಾಯೋಜಕರಾಗಿ ನೀವು ನೀಡಿದ ಹಣ'],
    'Paid on {d}': ['{d}-ന് നൽകി', '{d} को भुगतान हुआ', '{d} ರಂದು ಪಾವತಿಸಲಾಗಿದೆ'], 'Started on {d}': ['{d}-ന് തുടങ്ങി', '{d} को शुरू हुआ', '{d} ರಂದು ಪ್ರಾರಂಭ'], 'For adding {n}': ['{n}-നെ ചേർത്തതിന്', '{n} को जोड़ने के लिए', '{n} ಅವರನ್ನು ಸೇರಿಸಿದ್ದಕ್ಕೆ'],
    'You gave all of it to the family': ['മുഴുവനും കുടുംബത്തിന് നൽകി', 'आपने सब परिवार को दे दिया', 'ಎಲ್ಲವನ್ನೂ ಕುಟುಂಬಕ್ಕೆ ನೀಡಿದ್ದೀರಿ'], '{a} given to the family': ['{a} കുടുംബത്തിന് നൽകി', '{a} परिवार को दिए', '{a} ಕುಟುಂಬಕ್ಕೆ ನೀಡಲಾಗಿದೆ'],
    'You gave {a} to the family. Thank you!': ['നിങ്ങൾ കുടുംബത്തിന് {a} നൽകി. നന്ദി!', 'आपने परिवार को {a} दिए। धन्यवाद!', 'ನೀವು ಕುಟುಂಬಕ್ಕೆ {a} ನೀಡಿದ್ದೀರಿ. ಧನ್ಯವಾದ!'],
    'Not paid: the admin did not accept this member': ['നൽകിയില്ല: ഈ അംഗത്തെ അഡ്മിൻ അംഗീകരിച്ചില്ല', 'भुगतान नहीं: एडमिन ने इस सदस्य को स्वीकार नहीं किया', 'ಪಾವತಿಸಿಲ್ಲ: ಅಡ್ಮಿನ್ ಈ ಸದಸ್ಯರನ್ನು ಒಪ್ಪಲಿಲ್ಲ'],
    'Scratch the card to see your prize': ['സമ്മാനം കാണാൻ കാർഡ് ഉരയ്ക്കുക', 'इनाम देखने के लिए कार्ड खुरचें', 'ಬಹುಮಾನ ನೋಡಲು ಕಾರ್ಡ್ ಉಜ್ಜಿ'], 'Scratch now': ['ഇപ്പോൾ ഉരയ്ക്കുക', 'अभी खुरचें', 'ಈಗ ಉಜ್ಜಿ'],
    'The admin checks the new member first': ['അഡ്മിൻ ആദ്യം പുതിയ അംഗത്തെ പരിശോധിക്കും', 'एडमिन पहले नए सदस्य की जाँच करेंगे', 'ಅಡ್ಮಿನ್ ಮೊದಲು ಹೊಸ ಸದಸ್ಯರನ್ನು ಪರಿಶೀಲಿಸುತ್ತಾರೆ'], 'Will be sent to {t}': ['{t}-ലേക്ക് അയക്കും', '{t} पर भेजा जाएगा', '{t} ಗೆ ಕಳುಹಿಸಲಾಗುವುದು'],
    'Not paid yet. The admin will ask you for your UPI ID.': ['ഇതുവരെ നൽകിയില്ല. അഡ്മിൻ നിങ്ങളുടെ UPI ID ചോദിക്കും.', 'अभी भुगतान नहीं हुआ। एडमिन आपसे UPI ID पूछेंगे।', 'ಇನ್ನೂ ಪಾವತಿಸಿಲ್ಲ. ಅಡ್ಮಿನ್ ನಿಮ್ಮ UPI ID ಕೇಳುತ್ತಾರೆ.'],
    'Received. Thank you!': ['കിട്ടി. നന്ദി!', 'मिल गया। धन्यवाद!', 'ಸಿಕ್ಕಿದೆ. ಧನ್ಯವಾದ!'], 'The admin could not find this payment': ['ഈ പണം അഡ്മിന് കണ്ടെത്താനായില്ല', 'एडमिन को यह भुगतान नहीं मिला', 'ಅಡ್ಮಿನ್‌ಗೆ ಈ ಪಾವತಿ ಸಿಗಲಿಲ್ಲ'], 'The admin is checking it': ['അഡ്മിൻ പരിശോധിക്കുന്നു', 'एडमिन जाँच रहे हैं', 'ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸುತ್ತಿದ್ದಾರೆ'],
    'No prize yet': ['ഇതുവരെ സമ്മാനമില്ല', 'अभी कोई इनाम नहीं', 'ಇನ್ನೂ ಬಹುಮಾನವಿಲ್ಲ'], 'Add a missing family member and spin the wheel to try your luck.': ['വിട്ടുപോയ ഒരു കുടുംബാംഗത്തെ ചേർത്ത് ചക്രം കറക്കി ഭാഗ്യം പരീക്ഷിക്കൂ.', 'छूटे हुए सदस्य को जोड़ें और पहिया घुमाकर किस्मत आज़माएँ।', 'ಬಿಟ್ಟುಹೋದ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ, ಚಕ್ರ ತಿರುಗಿಸಿ ಅದೃಷ್ಟ ಪರೀಕ್ಷಿಸಿ.'],
    'Only you see this list. The Home card shows the family your total only.': ['ഈ പട്ടിക നിങ്ങൾ മാത്രമേ കാണൂ. ഹോമിലെ കാർഡിൽ കുടുംബം നിങ്ങളുടെ ആകെ തുക മാത്രം കാണും.', 'यह सूची केवल आप देखते हैं। होम कार्ड पर परिवार को केवल आपका कुल दिखता है।', 'ಈ ಪಟ್ಟಿ ನಿಮಗೆ ಮಾತ್ರ ಕಾಣುತ್ತದೆ. ಹೋಮ್ ಕಾರ್ಡ್‌ನಲ್ಲಿ ಕುಟುಂಬಕ್ಕೆ ನಿಮ್ಮ ಒಟ್ಟು ಮಾತ್ರ ಕಾಣುತ್ತದೆ.'],
    'This page opens after the admin updates RootMap.': ['അഡ്മിൻ RootMap പുതുക്കിയ ശേഷം ഈ പേജ് തുറക്കും.', 'एडमिन के RootMap अपडेट करने के बाद यह पेज खुलेगा।', 'ಅಡ್ಮಿನ್ RootMap ನವೀಕರಿಸಿದ ನಂತರ ಈ ಪುಟ ತೆರೆಯುತ್ತದೆ.'], 'Please log out and log in again to see your earnings.': ['വരുമാനം കാണാൻ ലോഗ് ഔട്ട് ചെയ്ത് വീണ്ടും ലോഗിൻ ചെയ്യുക.', 'कमाई देखने के लिए लॉग आउट करके फिर लॉग इन करें।', 'ಗಳಿಕೆ ನೋಡಲು ಲಾಗ್ ಔಟ್ ಮಾಡಿ ಮತ್ತೆ ಲಾಗಿನ್ ಆಗಿ.'],
    'Log in to see your earnings.': ['വരുമാനം കാണാൻ ലോഗിൻ ചെയ്യുക.', 'अपनी कमाई देखने के लिए लॉग इन करें।', 'ನಿಮ್ಮ ಗಳಿಕೆ ನೋಡಲು ಲಾಗಿನ್ ಮಾಡಿ.'],
    'Show details': ['വിശദമായി കാണൂ', 'विवरण देखें', 'ವಿವರ ನೋಡಿ'],
    'Your rewards add up. The admin pays once in 24 hours.': ['നിങ്ങളുടെ സമ്മാനങ്ങൾ ഒരുമിച്ച് കൂട്ടും. അഡ്മിൻ 24 മണിക്കൂറിൽ ഒരിക്കൽ പണം അയക്കും.', 'आपके इनाम जुड़ते रहते हैं। एडमिन 24 घंटे में एक बार भुगतान करते हैं।', 'ನಿಮ್ಮ ಬಹುಮಾನಗಳು ಒಟ್ಟುಗೂಡುತ್ತವೆ. ಅಡ್ಮಿನ್ 24 ಗಂಟೆಗೊಮ್ಮೆ ಹಣ ಕಳುಹಿಸುತ್ತಾರೆ.'],
    'After that, please check your UPI app or wallet.': ['അതിനുശേഷം നിങ്ങളുടെ UPI ആപ്പ് അല്ലെങ്കിൽ വാലറ്റ് നോക്കൂ.', 'उसके बाद अपना UPI ऐप या वॉलेट देखें।', 'ನಂತರ ನಿಮ್ಮ UPI ಆ್ಯಪ್ ಅಥವಾ ವಾಲೆಟ್ ನೋಡಿ.'],
    'The admin pays once in 24 hours.': ['അഡ്മിൻ 24 മണിക്കൂറിൽ ഒരിക്കൽ പണം അയക്കും.', 'एडमिन 24 घंटे में एक बार भुगतान करते हैं।', 'ಅಡ್ಮಿನ್ 24 ಗಂಟೆಗೊಮ್ಮೆ ಹಣ ಕಳುಹಿಸುತ್ತಾರೆ.'],
    'Paid on {d}. Please check your UPI app.': ['{d}-ന് പണം അയച്ചു. നിങ്ങളുടെ UPI ആപ്പ് നോക്കൂ.', '{d} को भुगतान हुआ। अपना UPI ऐप देखें।', '{d} ರಂದು ಪಾವತಿಸಲಾಗಿದೆ. ನಿಮ್ಮ UPI ಆ್ಯಪ್ ನೋಡಿ.'],
    'At least {a} for every member the admin approves': ['അഡ്മിൻ അംഗീകരിക്കുന്ന ഓരോ അംഗത്തിനും കുറഞ്ഞത് {a}', 'एडमिन जिस हर सदस्य को मंज़ूर करे, उसके लिए कम से कम {a}', 'ಅಡ್ಮಿನ್ ಒಪ್ಪಿದ ಪ್ರತಿ ಸದಸ್ಯರಿಗೆ ಕನಿಷ್ಠ {a}'],
    '🌳 Adding members': ['🌳 അംഗങ്ങളെ ചേർത്തതിന്', '🌳 सदस्य जोड़ने के लिए', '🌳 ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿದ್ದಕ್ಕೆ'],
    '{n} approved members × {a} = {s}': ['അംഗീകരിച്ച {n} അംഗങ്ങൾ × {a} = {s}', '{n} मंज़ूर सदस्य × {a} = {s}', 'ಒಪ್ಪಿದ {n} ಸದಸ್ಯರು × {a} = {s}'],
    'You have {a} from the wheel and bonus so far. The admin adds {b} more.': ['ചക്രത്തിൽ നിന്നും ബോണസായും ഇതുവരെ {a} കിട്ടി. അഡ്മിൻ {b} കൂടി തരും.', 'व्हील और बोनस से अब तक {a} मिले। एडमिन {b} और देंगे।', 'ಚಕ್ರ ಮತ್ತು ಬೋನಸ್‌ನಿಂದ ಇದುವರೆಗೆ {a} ಬಂದಿದೆ. ಅಡ್ಮಿನ್ ಇನ್ನೂ {b} ಕೊಡುತ್ತಾರೆ.'],
    'You have at least this much already. Every new approved member adds more.': ['ഇത്രയും നിങ്ങൾക്ക് ഇതിനകം കിട്ടി. അംഗീകരിക്കുന്ന ഓരോ പുതിയ അംഗവും ഇത് കൂട്ടും.', 'इतना आपको मिल चुका है। हर नया मंज़ूर सदस्य इसे बढ़ाता है।', 'ಇಷ್ಟು ನಿಮಗೆ ಈಗಾಗಲೇ ಬಂದಿದೆ. ಒಪ್ಪಿದ ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರಿಂದ ಇದು ಹೆಚ್ಚುತ್ತದೆ.'],
    'Thank you! {a} bonus for adding {n} members': ['നന്ദി! {n} അംഗങ്ങളെ ചേർത്തതിന് {a} ബോണസ്', 'धन्यवाद! {n} सदस्य जोड़ने के लिए {a} बोनस', 'ಧನ್ಯವಾದ! {n} ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿದ್ದಕ್ಕೆ {a} ಬೋನಸ್'],
    'It will be sent to {t}': ['{t}-ലേക്ക് അയക്കും', '{t} पर भेजा जाएगा', '{t} ಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ'],
    'Thank you for adding the family!': ['കുടുംബത്തെ ചേർത്തതിന് നന്ദി!', 'परिवार को जोड़ने के लिए धन्यवाद!', 'ಕುಟುಂಬವನ್ನು ಸೇರಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ!'],
    'Your bonus for {n} members': ['{n} അംഗങ്ങൾക്കുള്ള നിങ്ങളുടെ ബോണസ്', '{n} सदस्यों के लिए आपका बोनस', '{n} ಸದಸ್ಯರಿಗಾಗಿ ನಿಮ್ಮ ಬೋನಸ್'],
    'Who earned money': ['പണം നേടിയവർ', 'किसने पैसे कमाए', 'ಹಣ ಗಳಿಸಿದವರು'],
    '{n} members earned {a}': ['{n} പേർ {a} നേടി', '{n} सदस्यों ने {a} कमाए', '{n} ಸದಸ್ಯರು {a} ಗಳಿಸಿದ್ದಾರೆ'],
    'Show all {n} members': ['{n} പേരെയും കാണുക', 'सभी {n} सदस्य देखें', 'ಎಲ್ಲಾ {n} ಸದಸ್ಯರನ್ನು ನೋಡಿ'],
    'Show less': ['ചുരുക്കുക', 'कम दिखाएँ', 'ಕಡಿಮೆ ತೋರಿಸಿ'], 'Paid': ['പണം നൽകി', 'भुगतान हुआ', 'ಪಾವತಿಸಲಾಗಿದೆ'], 'Not paid yet': ['പണം നൽകിയിട്ടില്ല', 'अभी भुगतान नहीं हुआ', 'ಇನ್ನೂ ಪಾವತಿಸಿಲ್ಲ'],
    '{a} paid': ['{a} നൽകി', '{a} दिए गए', '{a} ಪಾವತಿಸಲಾಗಿದೆ'], '{a} not paid yet': ['{a} നൽകാനുണ്ട്', '{a} बाकी', '{a} ಬಾಕಿ'],
    '🍀 Lucky wheel': ['🍀 ഭാഗ്യചക്രം', '🍀 लकी व्हील', '🍀 ಅದೃಷ್ಟ ಚಕ್ರ'], '🎤 Family story': ['🎤 കുടുംബ കഥ', '🎤 परिवार की कहानी', '🎤 ಕುಟುಂಬದ ಕಥೆ'],
    '👑 Topper of the week': ['👑 ആഴ്ചയിലെ ടോപ്പർ', '👑 हफ़्ते के टॉपर', '👑 ವಾರದ ಟಾಪರ್'], '⏳ Countdown prize': ['⏳ കൗണ്ട്ഡൗൺ സമ്മാനം', '⏳ काउंटडाउन इनाम', '⏳ ಕೌಂಟ್‌ಡೌನ್ ಬಹುಮಾನ'],
    'Tap the wheel to spin': ['കറക്കാൻ ചക്രത്തിൽ തൊടൂ', 'घुमाने के लिए पहिए को छुएँ', 'ತಿರುಗಿಸಲು ಚಕ್ರವನ್ನು ಮುಟ್ಟಿ'],
    'Tap the wheel to spin again': ['വീണ്ടും കറക്കാൻ ചക്രത്തിൽ തൊടൂ', 'फिर घुमाने के लिए पहिए को छुएँ', 'ಮತ್ತೆ ತಿರುಗಿಸಲು ಚಕ್ರವನ್ನು ಮುಟ್ಟಿ'],
    'You have {n} spins': ['നിങ്ങൾക്ക് {n} കറക്കം ഉണ്ട്', 'आपके पास {n} स्पिन हैं', 'ನಿಮಗೆ {n} ಸುತ್ತುಗಳಿವೆ'],
    'Continue': ['തുടരൂ', 'आगे बढ़ें', 'ಮುಂದುವರಿಸಿ'],
    'My relative': ['എന്റെ ബന്ധു', 'मेरे रिश्तेदार', 'ನನ್ನ ಸಂಬಂಧಿ'],
    "Someone else's relative": ['മറ്റൊരാളുടെ ബന്ധു', 'किसी और के रिश्तेदार', 'ಬೇರೆಯವರ ಸಂಬಂಧಿ'],
    'Who is this person to {n}?': ['ഇവർ {n}-ന്റെ ആരാണ്?', 'यह व्यक्ति {n} के क्या लगते हैं?', 'ಇವರು {n} ಅವರಿಗೆ ಏನಾಗಬೇಕು?'],
    'Tap how they are related.': ['ബന്ധം ഏതാണെന്ന് തൊടൂ.', 'रिश्ता चुनें।', 'ಸಂಬಂಧವನ್ನು ಆರಿಸಿ.'],
    'To add an uncle: tap your father here, then Brother.': ['അമ്മാവനെയോ കൊച്ചാപ്പയെയോ ചേർക്കാൻ: ഇവിടെ മാതാവിനെയോ പിതാവിനെയോ തൊടൂ, പിന്നെ സഹോദരൻ.', 'चाचा को जोड़ने के लिए: यहाँ अपने पिता को छुएँ, फिर भाई।', 'ಚಿಕ್ಕಪ್ಪನನ್ನು ಸೇರಿಸಲು: ಇಲ್ಲಿ ನಿಮ್ಮ ತಂದೆಯನ್ನು ಮುಟ್ಟಿ, ನಂತರ ಸಹೋದರ.'],
    'No match': ['ആരെയും കണ്ടില്ല', 'कोई नहीं मिला', 'ಯಾರೂ ಸಿಗಲಿಲ್ಲ'],
    '{n} could not be saved, so there is no spin for it yet.': ['{n} സേവ് ആയില്ല, അതിനാൽ ഇപ്പോൾ കറക്കമില്ല.', '{n} सेव नहीं हुए, इसलिए अभी स्पिन नहीं है।', '{n} ಉಳಿಸಲಾಗಲಿಲ್ಲ, ಆದ್ದರಿಂದ ಈಗ ಸುತ್ತು ಇಲ್ಲ.'],
    'The internet is slow. Your spin is safe: you can spin as soon as it is saved.': ['ഇന്റർനെറ്റ് പതുക്കെയാണ്. നിങ്ങളുടെ കറക്കം സുരക്ഷിതമാണ്: സേവ് ആയാൽ ഉടൻ കറക്കാം.', 'इंटरनेट धीमा है। आपका स्पिन सुरक्षित है: सेव होते ही घुमा सकते हैं।', 'ಇಂಟರ್ನೆಟ್ ನಿಧಾನವಾಗಿದೆ. ನಿಮ್ಮ ಸುತ್ತು ಸುರಕ್ಷಿತವಾಗಿದೆ: ಉಳಿಸಿದ ತಕ್ಷಣ ತಿರುಗಿಸಬಹುದು.'],
    'You are the admin, so there is no spin for you': ['നിങ്ങൾ അഡ്മിൻ ആയതിനാൽ നിങ്ങൾക്ക് കറക്കമില്ല', 'आप एडमिन हैं, इसलिए आपके लिए स्पिन नहीं है', 'ನೀವು ಅಡ್ಮಿನ್, ಆದ್ದರಿಂದ ನಿಮಗೆ ಸುತ್ತು ಇಲ್ಲ'],
    'No payment for admin.': ['അഡ്മിന് പണം ഇല്ല.', 'एडमिन के लिए भुगतान नहीं।', 'ಅಡ್ಮಿನ್‌ಗೆ ಹಣ ಇಲ್ಲ.'],
    'You landed on a gift!': ['നിങ്ങൾക്ക് സമ്മാനം വന്നു!', 'पहिया इनाम पर रुका!', 'ಚಕ್ರ ಉಡುಗೊರೆಯ ಮೇಲೆ ನಿಂತಿತು!'],
    'You get your points for adding this person.': ['ഈ ആളെ ചേർത്തതിന് നിങ്ങൾക്ക് പോയിന്റ് കിട്ടും.', 'इन्हें जोड़ने के लिए आपको अंक मिलेंगे।', 'ಇವರನ್ನು ಸೇರಿಸಿದ್ದಕ್ಕೆ ನಿಮಗೆ ಅಂಕಗಳು ಸಿಗುತ್ತವೆ.'],
    'You still get points for adding people.': ['ആളുകളെ ചേർത്താൽ പോയിന്റ് കിട്ടും.', 'लोगों को जोड़ने पर आपको अंक मिलते हैं।', 'ಜನರನ್ನು ಸೇರಿಸಿದರೆ ಅಂಕಗಳು ಸಿಗುತ್ತವೆ.'],
    'Log in with your own name to get points for adding people.': ['ആളുകളെ ചേർക്കുമ്പോൾ പോയിന്റ് കിട്ടാൻ നിങ്ങളുടെ പേരിൽ ലോഗിൻ ചെയ്യൂ.', 'लोगों को जोड़ने पर अंक पाने के लिए अपने नाम से लॉग इन करें।', 'ಜನರನ್ನು ಸೇರಿಸಿ ಅಂಕ ಪಡೆಯಲು ನಿಮ್ಮ ಹೆಸರಿನಲ್ಲಿ ಲಾಗಿನ್ ಆಗಿ.'],
    'Relatives see the wheel now.': ['ബന്ധുക്കൾ ചേർക്കുമ്പോൾ ചക്രം കാണും.', 'रिश्तेदारों को इस समय पहिया दिखता है।', 'ಸಂಬಂಧಿಕರಿಗೆ ಈಗ ಚಕ್ರ ಕಾಣುತ್ತದೆ.'],
    'See it': ['കാണൂ', 'देखें', 'ನೋಡಿ'],
    'This is only a preview for the admin. Nothing is counted or paid.': ['ഇത് അഡ്മിന് കാണാൻ മാത്രം. ഒന്നും എണ്ണുകയോ പണം നൽകുകയോ ഇല്ല.', 'यह केवल एडमिन के देखने के लिए है। न गिना जाएगा, न पैसे मिलेंगे।', 'ಇದು ಅಡ್ಮಿನ್ ನೋಡಲು ಮಾತ್ರ. ಏನೂ ಎಣಿಕೆಯಾಗುವುದಿಲ್ಲ, ಹಣವೂ ಇಲ್ಲ.'],
    'Try your luck': ['ഭാഗ്യം പരീക്ഷിക്കൂ', 'अपनी किस्मत आज़माएँ', 'ನಿಮ್ಮ ಅದೃಷ್ಟ ಪರೀಕ್ಷಿಸಿ'],
    'Add your family & try your luck': ['കുടുംബത്തെ ചേർക്കൂ, ഭാഗ്യം പരീക്ഷിക്കൂ', 'परिवार जोड़ें और किस्मत आज़माएँ', 'ಕುಟುಂಬವನ್ನು ಸೇರಿಸಿ, ಅದೃಷ್ಟ ಪರೀಕ್ಷಿಸಿ'],
    'Add a missing family member, then spin the wheel. Win up to': ['വിട്ടുപോയ ഒരു കുടുംബാംഗത്തെ ചേർത്ത് ചക്രം കറക്കൂ. നേടാം', 'छूटे हुए परिवार के सदस्य को जोड़ें, फिर पहिया घुमाएँ। जीतें', 'ಬಿಟ್ಟುಹೋದ ಕುಟುಂಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ, ಚಕ್ರ ತಿರುಗಿಸಿ. ಗೆಲ್ಲಿ'],
    'Add one missing family member. You get one spin for each new member.': ['വിട്ടുപോയ ഒരു കുടുംബാംഗത്തെ ചേർക്കൂ. ഓരോ പുതിയ അംഗത്തിനും ഒരു കറക്കം.', 'छूटे हुए एक सदस्य को जोड़ें। हर नए सदस्य पर एक बार घुमाने का मौका।', 'ಬಿಟ್ಟುಹೋದ ಒಬ್ಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ. ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರಿಗೆ ಒಂದು ಸುತ್ತು.'],
    'Who is this person to you?': ['ഇവർ നിങ്ങളുടെ ആരാണ്?', 'यह व्यक्ति आपके क्या लगते हैं?', 'ಇವರು ನಿಮಗೆ ಏನಾಗಬೇಕು?'],
    'Pick from my contacts': ['എന്റെ കോൺടാക്റ്റുകളിൽ നിന്ന് എടുക്കുക', 'मेरे कॉन्टैक्ट से चुनें', 'ನನ್ನ ಸಂಪರ್ಕಗಳಿಂದ ಆಯ್ಕೆ'],
    'Their mobile': ['അവരുടെ മൊബൈൽ', 'उनका मोबाइल', 'ಅವರ ಮೊಬೈಲ್'],
    'Your mobile': ['നിങ്ങളുടെ മൊബൈൽ', 'आपका मोबाइल', 'ನಿಮ್ಮ ಮೊಬೈಲ್'],
    'Age or year of birth': ['പ്രായം അല്ലെങ്കിൽ ജനന വർഷം', 'उम्र या जन्म वर्ष', 'ವಯಸ್ಸು ಅಥವಾ ಹುಟ್ಟಿದ ವರ್ಷ'],
    'Born about': ['ഏകദേശം ജനിച്ചത്', 'लगभग जन्म', 'ಸುಮಾರು ಹುಟ್ಟಿದ್ದು'],
    'for the reward': ['സമ്മാനത്തിനായി', 'इनाम के लिए', 'ಬಹುಮಾನಕ್ಕಾಗಿ'],
    'Add & spin': ['ചേർത്ത് കറക്കൂ', 'जोड़ें और घुमाएँ', 'ಸೇರಿಸಿ ಮತ್ತು ತಿರುಗಿಸಿ'],
    'Spin now': ['ഇപ്പോൾ കറക്കൂ', 'अभी घुमाएँ', 'ಈಗ ತಿರುಗಿಸಿ'],
    'SPIN': ['കറക്കൂ', 'घुमाएँ', 'ತಿರುಗಿಸಿ'],
    'Saving {n}. The wheel stops in a moment.': ['{n} സേവ് ചെയ്യുന്നു. ചക്രം ഉടൻ നിൽക്കും.', '{n} सेव हो रहे हैं। पहिया अभी रुकेगा।', '{n} ಉಳಿಸಲಾಗುತ್ತಿದೆ. ಚಕ್ರ ಈಗಲೇ ನಿಲ್ಲುತ್ತದೆ.'],
    'Spinning…': ['കറങ്ങുന്നു…', 'घूम रहा है…', 'ತಿರುಗುತ್ತಿದೆ…'],
    'You unlocked a spin!': ['നിങ്ങൾക്ക് ഒരു കറക്കം കിട്ടി!', 'आपको एक स्पिन मिला!', 'ನಿಮಗೆ ಒಂದು ಸುತ್ತು ಸಿಕ್ಕಿತು!'],
    'Some spins win a surprise cash prize': ['ചില കറക്കങ്ങളിൽ ഒരു സർപ്രൈസ് പണസമ്മാനം കിട്ടും', 'कुछ स्पिन पर सरप्राइज़ नकद इनाम मिलता है', 'ಕೆಲವು ಸುತ್ತುಗಳಲ್ಲಿ ಅಚ್ಚರಿಯ ನಗದು ಬಹುಮಾನ ಸಿಗುತ್ತದೆ'],
    'Not every spin wins money, but every new member gives you points.': ['എല്ലാ കറക്കത്തിനും പണം കിട്ടില്ല, പക്ഷേ ഓരോ പുതിയ അംഗത്തിനും പോയിന്റ് കിട്ടും.', 'हर स्पिन पर पैसे नहीं मिलते, पर हर नए सदस्य पर अंक मिलते हैं।', 'ಪ್ರತಿ ಸುತ್ತಿಗೂ ಹಣ ಸಿಗುವುದಿಲ್ಲ, ಆದರೆ ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರಿಗೆ ಅಂಕ ಸಿಗುತ್ತದೆ.'],
    'Add one more and try again!': ['ഒരാളെ കൂടി ചേർത്ത് വീണ്ടും ശ്രമിക്കൂ!', 'एक और जोड़ें और फिर कोशिश करें!', 'ಇನ್ನೊಬ್ಬರನ್ನು ಸೇರಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ!'],
    'Well done! You earn points': ['നന്നായി! നിങ്ങൾക്ക് പോയിന്റ് കിട്ടും', 'शाबाश! आपको अंक मिलेंगे', 'ಚೆನ್ನಾಗಿದೆ! ನಿಮಗೆ ಅಂಕ ಸಿಗುತ್ತದೆ'],
    'No money on this spin. You get points when the admin approves the new member.': ['ഈ കറക്കത്തിന് പണമില്ല. പുതിയ അംഗത്തെ അഡ്മിൻ അംഗീകരിക്കുമ്പോൾ നിങ്ങൾക്ക് പോയിന്റ് കിട്ടും.', 'इस स्पिन पर पैसे नहीं। एडमिन नए सदस्य को मंज़ूर करेंगे तब आपको अंक मिलेंगे।', 'ಈ ಸುತ್ತಿಗೆ ಹಣ ಇಲ್ಲ. ಅಡ್ಮಿನ್ ಹೊಸ ಸದಸ್ಯರನ್ನು ಅನುಮೋದಿಸಿದಾಗ ನಿಮಗೆ ಅಂಕ ಸಿಗುತ್ತದೆ.'],
    '⭐ Points': ['⭐ പോയിന്റ്', '⭐ अंक', '⭐ ಅಂಕ'],
    'Add 1 more': ['ഒരാളെ കൂടി ചേർക്കൂ', 'एक और जोड़ें', 'ಇನ್ನೊಬ್ಬರನ್ನು ಸೇರಿಸಿ'],
    'We will send it to {u} after the admin checks the new member.': ['അഡ്മിൻ പുതിയ അംഗത്തെ പരിശോധിച്ച ശേഷം {u}-ലേക്ക് അയയ്ക്കും.', 'एडमिन नए सदस्य की जाँच के बाद {u} पर भेजेंगे।', 'ಅಡ್ಮಿನ್ ಹೊಸ ಸದಸ್ಯರನ್ನು ಪರಿಶೀಲಿಸಿದ ನಂತರ {u} ಗೆ ಕಳುಹಿಸುತ್ತಾರೆ.'],
    'Change UPI ID': ['UPI ID മാറ്റുക', 'UPI ID बदलें', 'UPI ID ಬದಲಿಸಿ'],
    'The admin checks every new member before sending a reward.': ['സമ്മാനം അയയ്ക്കുന്നതിന് മുമ്പ് അഡ്മിൻ ഓരോ പുതിയ അംഗത്തെയും പരിശോധിക്കും.', 'इनाम भेजने से पहले एडमिन हर नए सदस्य की जाँच करते हैं।', 'ಬಹುಮಾನ ಕಳುಹಿಸುವ ಮೊದಲು ಅಡ್ಮಿನ್ ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರನ್ನು ಪರಿಶೀಲಿಸುತ್ತಾರೆ.'],
    'All rewards are given out now. Thank you for adding the family!': ['എല്ലാ സമ്മാനങ്ങളും നൽകിക്കഴിഞ്ഞു. കുടുംബത്തെ ചേർത്തതിന് നന്ദി!', 'सभी इनाम दिए जा चुके हैं। परिवार को जोड़ने के लिए धन्यवाद!', 'ಎಲ್ಲಾ ಬಹುಮಾನಗಳನ್ನು ನೀಡಲಾಗಿದೆ. ಕುಟುಂಬವನ್ನು ಸೇರಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ!'],
    'Better luck next time': ['അടുത്ത തവണ ഭാഗ്യം', 'अगली बार किस्मत', 'ಮುಂದಿನ ಬಾರಿ ಅದೃಷ್ಟ'],
    'Better luck next time!': ['അടുത്ത തവണ ഭാഗ്യം ഉണ്ടാകട്ടെ!', 'अगली बार किस्मत साथ दे!', 'ಮುಂದಿನ ಬಾರಿ ಅದೃಷ್ಟ ಸಿಗಲಿ!'],
    'You received': ['നിങ്ങൾക്ക് ലഭിച്ചു', 'आपको मिले', 'ನಿಮಗೆ ಸಿಕ್ಕಿದೆ'],
    'You won': ['നിങ്ങൾ നേടി', 'आप जीते', 'ನೀವು ಗೆದ್ದಿದ್ದೀರಿ'],
    'left': ['ബാക്കി', 'बाकी', 'ಉಳಿದಿದೆ'],
    'Win up to': ['നേടാം', 'जीतें', 'ಗೆಲ್ಲಿ'],
    'one reward per mobile': ['ഒരു മൊബൈലിന് ഒരു സമ്മാനം', 'एक मोबाइल पर एक इनाम', 'ಒಂದು ಮೊಬೈಲ್‌ಗೆ ಒಂದು ಬಹುಮಾನ'],
    'Add another missing member to spin again.': ['വീണ്ടും കറക്കാൻ മറ്റൊരു അംഗത്തെ ചേർക്കൂ.', 'फिर से घुमाने के लिए एक और सदस्य जोड़ें।', 'ಮತ್ತೆ ತಿರುಗಿಸಲು ಇನ್ನೊಬ್ಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ.'],
    'Add another member': ['മറ്റൊരു അംഗത്തെ ചേർക്കൂ', 'एक और सदस्य जोड़ें', 'ಇನ್ನೊಬ್ಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ'],
    'Add missing members': ['വിട്ടുപോയവരെ ചേർക്കൂ', 'छूटे सदस्य जोड़ें', 'ಬಿಟ್ಟುಹೋದವರನ್ನು ಸೇರಿಸಿ'],
    'Spin again': ['വീണ്ടും കറക്കൂ', 'फिर घुमाएँ', 'ಮತ್ತೆ ತಿರುಗಿಸಿ'],
    'Won? Type your UPI ID': ['നേടിയോ? UPI ID നൽകൂ', 'जीते? अपना UPI ID लिखें', 'ಗೆದ್ದಿರಾ? UPI ID ಬರೆಯಿರಿ'],
    'Admin checks and sends your reward to UPI': ['അഡ്മിൻ പരിശോധിച്ച് സമ്മാനം UPI-ലേക്ക് അയയ്ക്കും', 'एडमिन जाँच कर इनाम UPI पर भेजेंगे', 'ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸಿ ಬಹುಮಾನವನ್ನು UPI ಗೆ ಕಳುಹಿಸುತ್ತಾರೆ'],
    'Want to know how?': ['എങ്ങനെയെന്ന് അറിയണോ?', 'जानना चाहते हैं कैसे?', 'ಹೇಗೆಂದು ತಿಳಿಯಬೇಕೆ?'],
    '🎁 Surprise cash prizes for you!': ['🎁 നിങ്ങൾക്കായി സർപ്രൈസ് പണസമ്മാനങ്ങൾ!', '🎁 आपके लिए सरप्राइज़ नकद इनाम!', '🎁 ನಿಮಗಾಗಿ ಅಚ್ಚರಿಯ ನಗದು ಬಹುಮಾನಗಳು!'],
    'Add a missing family member': ['വിട്ടുപോയ ഒരു കുടുംബാംഗത്തെ ചേർക്കൂ', 'छूटे हुए परिवार के सदस्य को जोड़ें', 'ಬಿಟ್ಟುಹೋದ ಕುಟುಂಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ'],
    'Someone who is not in RootMap yet': ['RootMap-ൽ ഇതുവരെ ഇല്ലാത്ത ഒരാൾ', 'जो अभी RootMap में नहीं हैं', 'ಇನ್ನೂ RootMap ನಲ್ಲಿ ಇಲ್ಲದವರು'],
    'Spin the wheel': ['ചക്രം കറക്കൂ', 'पहिया घुमाएँ', 'ಚಕ್ರ ತಿರುಗಿಸಿ'],
    'One spin for each new member': ['ഓരോ പുതിയ അംഗത്തിനും ഒരു കറക്കം', 'हर नए सदस्य पर एक स्पिन', 'ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರಿಗೆ ಒಂದು ಸುತ್ತು'],
    'After the new member is approved': ['പുതിയ അംഗത്തെ അംഗീകരിച്ച ശേഷം', 'नए सदस्य की मंज़ूरी के बाद', 'ಹೊಸ ಸದಸ್ಯರನ್ನು ಅನುಮೋದಿಸಿದ ನಂತರ'],
    'Tell the family': ['കുടുംബത്തോട് പറയൂ', 'परिवार को बताएँ', 'ಕುಟುಂಬಕ್ಕೆ ತಿಳಿಸಿ'],
    'Paid to your UPI. Thank you! Share it and invite the family to try their luck.': ['നിങ്ങളുടെ UPI-ലേക്ക് അയച്ചു. നന്ദി! പങ്കിട്ട് കുടുംബത്തെ ക്ഷണിക്കൂ.', 'आपके UPI में भेज दिया। धन्यवाद! शेयर करें और परिवार को बुलाएँ।', 'ನಿಮ್ಮ UPI ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ. ಧನ್ಯವಾದ! ಹಂಚಿ, ಕುಟುಂಬವನ್ನು ಆಹ್ವಾನಿಸಿ.'],
    'Share on WhatsApp': ['WhatsApp-ൽ പങ്കിടൂ', 'WhatsApp पर भेजें', 'WhatsApp ನಲ್ಲಿ ಹಂಚಿ'],
    'Type your UPI ID. The admin will check the new member and send the money.': ['നിങ്ങളുടെ UPI ID നൽകൂ. പുതിയ അംഗത്തെ പരിശോധിച്ച ശേഷം അഡ്മിൻ പണം അയയ്ക്കും.', 'अपना UPI ID लिखें। एडमिन नए सदस्य की जाँच करके पैसे भेजेंगे।', 'ನಿಮ್ಮ UPI ID ಬರೆಯಿರಿ. ಹೊಸ ಸದಸ್ಯರನ್ನು ಪರಿಶೀಲಿಸಿ ಅಡ್ಮಿನ್ ಹಣ ಕಳುಹಿಸುತ್ತಾರೆ.'],
    'To get more, please keep adding missing members.': ['കൂടുതൽ നേടാൻ വിട്ടുപോയ അംഗങ്ങളെ ചേർത്തുകൊണ്ടിരിക്കൂ.', 'और पाने के लिए छूटे सदस्य जोड़ते रहें।', 'ಇನ್ನಷ್ಟು ಪಡೆಯಲು ಬಿಟ್ಟುಹೋದ ಸದಸ್ಯರನ್ನು ಸೇರಿಸುತ್ತಿರಿ.'],
    'Please keep adding missing members. Every new member makes our family tree stronger.': ['വിട്ടുപോയ അംഗങ്ങളെ ചേർത്തുകൊണ്ടിരിക്കൂ. ഓരോ പുതിയ അംഗവും നമ്മുടെ കുടുംബവൃക്ഷത്തെ ശക്തമാക്കുന്നു.', 'छूटे सदस्य जोड़ते रहें। हर नया सदस्य हमारे परिवार के पेड़ को मज़बूत बनाता है।', 'ಬಿಟ್ಟುಹೋದ ಸದಸ್ಯರನ್ನು ಸೇರಿಸುತ್ತಿರಿ. ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರು ನಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷವನ್ನು ಬಲಪಡಿಸುತ್ತಾರೆ.'],
    'One reward per mobile number. The admin checks every new member before sending a reward.': ['ഒരു മൊബൈൽ നമ്പറിന് ഒരു സമ്മാനം. സമ്മാനം അയയ്ക്കുന്നതിന് മുമ്പ് അഡ്മിൻ ഓരോ പുതിയ അംഗത്തെയും പരിശോധിക്കും.', 'एक मोबाइल नंबर पर एक इनाम। इनाम भेजने से पहले एडमिन हर नए सदस्य की जाँच करते हैं।', 'ಒಂದು ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ ಒಂದು ಬಹುಮಾನ. ಬಹುಮಾನ ಕಳುಹಿಸುವ ಮೊದಲು ಅಡ್ಮಿನ್ ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರನ್ನು ಪರಿಶೀಲಿಸುತ್ತಾರೆ.'],
    'Duplicates get no spin.': ['ആവർത്തിച്ചവർക്ക് കറക്കമില്ല.', 'दोहराए गए सदस्य पर स्पिन नहीं।', 'ಪುನರಾವರ್ತಿತರಿಗೆ ಸುತ್ತು ಇಲ್ಲ.'],
    'Add a missing family member to unlock your spin.': ['കറക്കാൻ വിട്ടുപോയ ഒരു കുടുംബാംഗത്തെ ചേർക്കൂ.', 'स्पिन पाने के लिए छूटे हुए सदस्य को जोड़ें।', 'ಸುತ್ತು ಪಡೆಯಲು ಬಿಟ್ಟುಹೋದ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ.'],
    'Add UPI ID': ['UPI ID ചേർക്കൂ', 'UPI ID जोड़ें', 'UPI ID ಸೇರಿಸಿ'],
    'Your UPI ID': ['നിങ്ങളുടെ UPI ID', 'आपका UPI ID', 'ನಿಮ್ಮ UPI ID'],
    'Spin for adding': ['ചേർത്തതിനുള്ള കറക്കം:', 'जोड़ने का स्पिन:', 'ಸೇರಿಸಿದ್ದಕ್ಕಾಗಿ ಸುತ್ತು:'],
    'spins left': ['ബാക്കി കറക്കങ്ങൾ', 'बाकी स्पिन', 'ಉಳಿದ ಸುತ್ತುಗಳು'],
    'Son': ['മകൻ', 'बेटा', 'ಮಗ'], 'Daughter': ['മകൾ', 'बेटी', 'ಮಗಳು'], 'Wife': ['ഭാര്യ', 'पत्नी', 'ಹೆಂಡತಿ'], 'Husband': ['ഭർത്താവ്', 'पति', 'ಗಂಡ'],
    'Father': ['പിതാവ്', 'पिता', 'ತಂದೆ'], 'Mother': ['മാതാവ്', 'माता', 'ತಾಯಿ'], 'Brother': ['സഹോദരൻ', 'भाई', 'ಸಹೋದರ'], 'Sister': ['സഹോദരി', 'बहन', 'ಸಹೋದರಿ']
  };
})();

/* ------------------------------ Scratch card for a father's or mother's story · Dec 23 ------------------------------
 * A relative records a story from their father or mother (story.js). When the admin approves it, one scratch card appears.
 * Every card wins; how much stays a surprise until it is scratched. They type a mobile number or UPI ID, the admin pays.
 * One card per person. The server keeps and checks everything: backend/Rewards.gs (spinCard...). */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  var KC = 'rm_story_card_v1', KP = 'rm_story_card_pop_v1';
  var C = { d: null, me: '', at: 0, off: false, busy: false, ad: null, adT: 0 };
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function rs(n) { return '₹' + (Number(n) || 0).toLocaleString('en-IN'); }
  function P(id) { var S = B().S; return id && S.byId ? S.byId[id] : null; }
  function first(id) { return P(id) ? P(id).name.split(/\s+/)[0] : ''; }
  function storiesOn() { var d = B().S.data; return !!(window.RMStory && d && d.voiceStories !== false); }
  function amt() { var d = mine(); return d && d.on && d.amount || 0; } // known since Dec 23
  function mine() { return C.d && C.me === B().meId() ? C.d : null; }

  /* ---- data ---- */
  function load() {
    var me = B().meId(); if (!me || C.busy || C.off) return;
    C.busy = true;
    B().socialApiSoft('spinCardMine', {}).then(function (d) { if (me !== B().meId()) return; C.d = d; C.me = me; lsSet(KC, { me: me, d: d }); paint(); })
      .catch(function (e) { if (/Unknown action/.test(e.message)) { C.off = true; C.d = null; paint(); } }).then(function () { C.busy = false; C.at = Date.now(); });
  }
  function set(ch) { if (!C.d || !C.d.card) return; Object.assign(C.d.card, ch); lsSet(KC, { me: C.me, d: C.d }); paint(); }
  function paint() { if (window.RMStory && window.RMStory.refreshCard) window.RMStory.refreshCard(); }

  /* ---- which step is this person at? '' = nothing to show ---- */
  function state() {
    if (!B() || !storiesOn() || C.off) return '';
    var d = mine(); if (!d) return '';
    if (d.card && d.card.status === 'given') return ''; // RM_GIFT: nothing left to do here
    if (d.card) return d.card.status === 'paid' && Date.now() - Date.parse(d.card.paid_at) > 7 * 864e5 ? '' : d.card.status;
    return !d.on ? '' : d.waiting ? 'waiting' : 'start';
  }
  /** RM_ONLY: only a logged-in influencer sees rewards, points and streaks (weekly.js decides). */
  function sees() { return !!(window.RMWeek && window.RMWeek.sees && window.RMWeek.sees()); }
  /** Small line inside the story screens and under the Home card. */
  function cardNote(k) {
    var s = state(); if (!s || !sees()) return '';
    css();
    var c = C.d.card, btn = function (a, i, t, sub) { return '<button type="button" class="sc-n" ' + a + '><i>' + i + '</i><span class="no-tr"><b>' + esc(t) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><em>›</em></button>'; };
    var line = function (i, t) { return '<div class="sc-n"><i>' + i + '</i><span class="no-tr"><b>' + esc(t) + '</b></span></div>'; };
    if (k === 'start') return s === 'start' ? line('🎁', amt() ? tf('Get {n} for a genuine story. The admin listens to every story first.', { n: rs(amt()) }) : tr("Record your father's or mother's story. After the admin approves it, you get a surprise scratch card.")) : '';
    if (k === 'sent') return s === 'start' || s === 'waiting' ? line('🎁', tr('After the admin approves it, your surprise scratch card appears here in RootMap.')) : '';
    if (s === 'start') return btn('data-sc-rec', '🎁', amt() ? tf('Get {n} for a genuine family story', { n: rs(amt()) }) : tr('Get a surprise scratch card'), tr(amt() ? 'Ask your father, mother or any elder to tell it' : "Record your father's or mother's story"));
    if (s === 'waiting') return line('⏳', tr('The admin is listening to your story. Your surprise scratch card comes next.'));
    if (s === 'ready') return btn('data-sc-open', '🎁', tr('Your scratch card is ready!'), tr('Tap to scratch'));
    if (c && c.kind === 'help' && (s === 'scratched' || s === 'claimed')) return btn('data-sc-open', '🌳', tf('Thank you! {a} bonus for adding {n} members', { a: rs(c.amount), n: c.n }), s === 'claimed' ? tf('It will be sent to {t}', { t: c.to }) : tr('Tell us where to send it'));
    if (c && (c.kind === 'week' || c.kind === 'big' || c.kind === 'award') && (s === 'scratched' || s === 'claimed')) return btn('data-sc-open', c.kind === 'award' ? '🏅' : c.kind === 'big' ? '🎡' : '📋', c.kind !== 'week' ? tf('You won {n}!', { n: rs(c.amount) }) : tf('{a} for the score {n}', { a: rs(c.amount), n: c.n }), s === 'claimed' ? tf('It will be sent to {t}', { t: c.to }) : tr('Tell us where to send it')); // RM_WEEK
    if (s === 'scratched') return btn('data-sc-open', '💰', tf('You won {n}!', { n: rs(c.amount) }), tr('Tell us where to send it'));
    if (s === 'claimed') return btn('data-sc-open', '💸', tf('{n} is on the way', { n: rs(c.amount) }), c.to);
    return btn('data-sc-share', '✅', tf('{n} was sent to you. Thank you!', { n: rs(c.amount) }), tr('Tell the family'));
  }
  /** The father or mother who can tell it (living first); otherwise a story about them; otherwise the normal screen. */
  function record() {
    B().ensureMember(function () {
      var p = P(B().meId()); if (!p) return;
      var l = [p.father_id, p.mother_id].filter(function (id) { return P(id) && !B().isPh(P(id)); }), R = window.RMStory, alive = l.filter(function (id) { return R.sure ? R.sure(id) : !B().isDeceased(P(id)); });
      if (alive.length) R.openFor(alive[0]); else R.openFor(R.next ? R.next() : ''); // RM_LIVING: only someone who is with us; otherwise the elder is chosen on the screen
    }, 'streak');
  }

  /* ---- the card ---- */
  function openCard() {
    var d = mine(), c = d && d.card; if (!c) { load(); return; }
    css();
    if (c.status === 'ready') {
      B().openSheet('<div class="sc" id="sc"><h2 class="no-tr">🎁 ' + esc(tr('Your scratch card is ready!')) + '</h2><p class="muted no-tr">' + esc(tr(c.kind === 'top' ? 'You were the topper of the week. Well done!' : 'Thank you for keeping your family story alive.')) + '</p>' +
        '<div class="sc-box no-tr" id="scBox"><div class="sc-in"><small>' + esc(tr('You won')) + '</small><b>' + rs(c.amount) + '</b><span>🎉 🎉 🎉</span></div><canvas id="scCv"></canvas></div>' +
        '<p class="sc-tip no-tr" id="scTip">👆 ' + esc(tr('Rub the card with your finger')) + '</p><div id="scPay"></div><button type="button" class="btn light" id="scAll" data-sc-all>' + esc(tr('Open it for me')) + '</button></div>');
      $('#sheetContent').onclick = null;
      foil();
    } else {
      var hb = c.kind === 'help', wb = c.kind === 'week' ? '📋 ' + tr('Your weekly reward') : c.kind === 'big' ? '🎡 ' + tr('Weekly spin') : c.kind === 'award' ? '🏅 ' + tr('Weekly award') : ''; // RM_WEEK, RM_AWARD
      B().openSheet('<div class="sc" id="sc"><h2 class="no-tr" style="padding:0 40px">' + (wb ? esc(wb) : hb ? '🌳 ' + esc(tr('Thank you for adding the family!')) : '🎁 ' + esc(tr('Your scratch card'))) + '</h2><div class="sc-box no-tr"><div class="sc-in"><small>' + esc(c.kind === 'award' && window.RMWeek ? window.RMWeek.awardName(c.ak) : c.kind === 'week' ? tf('Score {n}', { n: c.n }) : hb ? tf('Your bonus for {n} members', { n: c.n }) : tr('You won')) + '</small><b>' + rs(c.amount) + '</b><span>🎉 🎉 🎉</span></div></div><div id="scPay"></div></div>');
      $('#sheetContent').onclick = null;
      payHtml();
    }
  }
  /** Silver paper on top; it opens by itself when about half is rubbed away. */
  function foil() {
    var cv = $('#scCv'), box = $('#scBox'), r = box.getBoundingClientRect(), k = Math.min(2, window.devicePixelRatio || 1), g = cv.getContext('2d'), w = r.width, h = r.height, seen = {}, n = 0, last = null, down = false;
    cv.width = Math.round(w * k); cv.height = Math.round(h * k); g.scale(k, k);
    var gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#aeb7c2'); gr.addColorStop(0.45, '#e6ebf0'); gr.addColorStop(1, '#98a3b0');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.font = '26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = 0.5;
    for (var y = 22; y < h; y += 44) for (var x = 26 + (y % 88 > 40 ? 26 : 0); x < w; x += 54) g.fillText('🌳', x, y);
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round'; g.lineWidth = 46;
    var COLS = 14, ROWS = 7;
    var rub = function (e) {
      var b = cv.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top;
      g.beginPath(); g.moveTo(last ? last[0] : px, last ? last[1] : py); g.lineTo(px + 0.1, py); g.stroke();
      var steps = last ? Math.ceil(Math.hypot(px - last[0], py - last[1]) / 10) : 1;
      for (var i = 1; i <= steps; i++) { // which squares are open now
        var qx = last ? last[0] + (px - last[0]) * i / steps : px, qy = last ? last[1] + (py - last[1]) * i / steps : py;
        for (var a = -1; a <= 1; a++) for (var c = -1; c <= 1; c++) { var ix = Math.floor((qx + a * 16) / w * COLS), iy = Math.floor((qy + c * 16) / h * ROWS); if (ix >= 0 && iy >= 0 && ix < COLS && iy < ROWS && !seen[ix + '_' + iy]) { seen[ix + '_' + iy] = 1; n++; } }
      }
      last = [px, py];
      if (n > COLS * ROWS * 0.45) reveal();
    };
    cv.onpointerdown = function (e) { down = true; last = null; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* old phone */ } rub(e); };
    cv.onpointermove = function (e) { if (down) rub(e); };
    cv.onpointerup = cv.onpointercancel = function () { down = false; last = null; };
  }
  function reveal() {
    var cv = $('#scCv'); if (!cv || cv.dataset.done) return;
    cv.dataset.done = 1; cv.classList.add('off'); setTimeout(function () { cv.remove(); }, 450);
    var t = $('#scTip'), a = $('#scAll'); if (t) t.remove(); if (a) a.remove();
    if (window.RMSpin.confetti) window.RMSpin.confetti();
    var id = C.d.card.id; set({ status: 'scratched' });
    B().socialApiSoft('spinCardScratch', { id: id }).catch(function () { /* weak signal: typing the number saves it too */ });
    payHtml();
    setTimeout(function () { var p = $('#scPay'); if (p) p.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, 700);
  }
  function payHtml(edit) {
    var h = $('#scPay'), c = C.d && C.d.card; if (!h || !c) return;
    if (c.status === 'paid') { h.innerHTML = '<div class="okbox no-tr">✅ ' + esc(tf('{n} was sent to you. Thank you!', { n: rs(c.amount) })) + '</div>' + shareBtn(); return; }
    if (c.status === 'given') { h.innerHTML = '<div class="okbox no-tr">💚 ' + esc(tf('You gave {a} to the family. Thank you!', { a: rs(c.amount) })) + '</div>'; return; }
    var give = c.gave ? '<p class="no-tr">💚 ' + esc(tf('You gave {a} to the family. Thank you!', { a: rs(c.gave) })) + '</p>' : '<div class="sn-give no-tr" data-give="card" data-ids="' + esc(c.id) + '" data-a="' + esc(c.amount) + '"></div>'; // RM_GIFT
    if (c.inf) { h.innerHTML = '<div class="okbox no-tr">📣 ' + esc(tr('Join as an influencer to get this money. It is free.')) + '</div><button type="button" class="btn ok" data-wk="how" style="width:100%">📣 ' + esc(tr('Join as an influencer')) + '</button>'; return; } // RM_INF
    if (c.status === 'claimed' && !edit) {
      h.innerHTML = '<div class="okbox no-tr">✓ ' + esc(tf('The admin will send {n} to {t}', { n: rs(c.amount), t: c.to })) + '</div>' + (window.RMSpin.waitHtml ? window.RMSpin.waitHtml() : '') + '<button type="button" class="link" data-sc-edit>' + esc(tr('Change the number')) + '</button>' + shareBtn() + give; return;
    }
    var ph = String((window.RMSpin.myPhone && window.RMSpin.myPhone()) || '').replace(/\D/g, '').slice(-10);
    h.innerHTML = '<form id="scF" class="no-tr" novalidate><label for="scTo"><b>' + esc(tf('Where shall we send {n}?', { n: rs(c.amount) })) + '</b><small>' + esc(tr('Your Google Pay / PhonePe mobile number, or UPI ID')) + '</small></label>' +
      '<input id="scTo" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="98xxxxxxxx" value="' + (/^[6-9]\d{9}$/.test(ph) ? ph : '') + '"><div id="scE" class="error small" role="alert"></div><button type="submit" class="btn ok">💸 ' + esc(tr('Send it here')) + '</button></form>' + give;
    $('#scF').onsubmit = function (e) {
      e.preventDefault();
      var v = $('#scTo').value.replace(/\s+/g, ''), d = v.replace(/^\+?91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');
      if (!/^[6-9]\d{9}$/.test(d) && !/^[a-z0-9.\-_]{2,256}@[a-z][a-z0-9.]{1,64}$/i.test(v)) { $('#scE').textContent = tr('Type a 10-digit mobile number, or a UPI ID like name@okaxis.'); return; }
      B().busy(true, tr('Sending…'));
      B().socialApiSoft('spinCardPay', { id: c.id, to: v }).then(function (r) { set({ status: 'claimed', to: r.to }); payHtml(); setTimeout(load, 1500); }).catch(function (er) { var x = $('#scE'); if (x) x.textContent = tr(er.message); }).then(function () { B().busy(false); });
    };
  }
  function shareBtn() { return '<button type="button" class="btn light" data-sc-share>📤 <span class="no-tr">' + esc(tr('Tell the family')) + '</span></button>'; }
  function shareText() { if (window.RMWeek && window.RMWeek.inviteText) return window.RMWeek.inviteText(); /* RM_ONLY */ if (C.d && C.d.card && /^(week|big)$/.test(C.d.card.kind)) return '📋 I helped our family on ' + B().brand() + ' and earned a weekly reward! 🎉\n\nJoin as an influencer and earn too.\n\n👉 ' + location.origin + location.pathname; // RM_WEEK
    if (C.d && C.d.card && C.d.card.kind === 'help') return '🌳 I added ' + C.d.card.n + ' family members on ' + B().brand() + ' and got a bonus! 🎉\n\nAdd your missing relatives too, everyone counts.\n\n👉 ' + location.origin + location.pathname;
    if (C.d && C.d.card && C.d.card.kind === 'top') return '👑 I was the topper of the week on ' + B().brand() + ' and won ' + rs(C.d.card.amount) + '! 🎉\n\nOpen it every day, add missing relatives, chat and play. Can you beat me?\n\n👉 ' + location.origin + location.pathname;
    return '🎁 I recorded a story from my parents on ' + B().brand() + ' and got a surprise scratch card! 🎉\n\nSit with your father or mother, press the red button and let them speak.\n\n👉 ' + (window.RMStory.link ? window.RMStory.link() : location.origin + location.pathname); }

  /* ---- a card that is ready opens by itself, once a day, at a free moment ---- */
  function free() {
    var sh = $('#sheet'), a = document.activeElement;
    return !document.hidden && B().ready() && !B().playing() && !(B().popBusy && B().popBusy()) && sh && sh.classList.contains('hidden') && !$('.rk-pop, #spBanner, .crop-ov, #rpAsk') && B().S.tab !== 'admin' && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  }
  setInterval(function () {
    try {
      if (!B() || !B().ready() || document.hidden) return;
      var me = B().meId(); if (!me) return;
      if (C.me !== me) { var k = lsGet(KC, {}); C.me = me; C.d = k.me === me ? k.d : null; C.at = 0; }
      if (Date.now() - C.at > (state() === 'waiting' ? 90000 : 600000)) load();
      var day = new Date().toDateString() + (C.d && C.d.card && C.d.card.kind === 'top' ? C.d.card.id : ''), link = /^#card\b/.test(location.hash);
      if (link && C.at && C.d && C.d.card && /^(help|week|big|award)$/.test(C.d.card.kind) && /^(scratched|claimed)$/.test(state()) && $('#sheet').classList.contains('hidden') && !document.querySelector('.hm-intro')) { history.replaceState(null, '', location.pathname + location.search); openCard(); return; } // RM_FAIR: from the message
      if (state() === 'ready' && C.at && (link || (sees() && lsGet(KP, '') !== day)) && free()) { lsSet(KP, day); if (link) history.replaceState(null, '', location.pathname + location.search); openCard(); }
    } catch (e) { /* page still starting */ }
  }, 2500);
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-sc-rec],[data-sc-open],[data-sc-share],[data-sc-all],[data-sc-edit],[data-sc-give],[data-sc-no],[data-sc-top],[data-sc-set],[data-sc-copy],[data-sc-pay]'); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    var g = function (k) { return t.getAttribute('data-sc-' + k); };
    if (g('pay') != null) B().adminPage('wheel'); else if (g('copy') != null) copyUpi(g('copy')); else if (g('rec') != null) record(); else if (g('open') != null) openCard(); else if (g('share') != null) B().waShare(shareText()); else if (g('all') != null) reveal(); else if (g('edit') != null) payHtml(true); else adminTap(t);
  }, true);

  /* ---- admin: inside each voice story, plus what is still to pay ---- */
  function adLoad(fresh) {
    if (C.adT && !fresh) return; C.adT = 1;
    setTimeout(function () { B().api('spinCardList', {}).then(function (d) { C.ad = d; C.adT = 0; adPaint(); }).catch(function () { C.adT = 0; }); }, 60); // an older Apps Script: nothing is shown
  }
  function cardAdmin(x) { css(); adLoad(); return '<div class="sc-ad" data-sc-story="' + esc(x.id) + '" data-from="' + esc(x.from_id || '') + '"></div>'; }
  function sure(t, text) { if (t.dataset.sure) return true; t.dataset.sure = 1; t.textContent = text; return false; }
  function copyUpi(v) { (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { B().toast(tr('Copied.')); }, function () { prompt('UPI', v); }); }
  function payRow(r) {
    var upi = r.to && r.to.indexOf('@') !== -1, link = upi ? 'upi://pay?pa=' + encodeURIComponent(r.to) + '&pn=' + encodeURIComponent(r.name) + '&am=' + encodeURIComponent(r.amount) + '&cu=INR&tn=' + encodeURIComponent(B().brand() + ' story reward') : '';
    var st = { ready: '🎁 ' + tr('Card not opened yet'), scratched: '⏳ ' + tr('Opened, number not given yet'), claimed: '💳 ' + tr('To pay'), paid: '✅ ' + tr('Paid'), rejected: '✗ ' + tr('Cancelled'), given: '💚 given to the family, do not pay' }[r.status] + (r.gave && r.status !== 'given' ? ' · 💚 ' + rs(r.gave) + ' goes to the family' : '');
    return '<div class="sc-row' + (r.status === 'claimed' ? ' due' : '') + '"><div class="no-tr"><b>' + esc(r.name) + '</b> · ' + rs(r.amount) + ' · ' + esc(st) + (r.to ? '<br>' + (upi ? 'UPI: ' : '📱 ') + '<b>' + esc(r.to) + '</b> <button type="button" class="link small" data-sc-copy="' + esc(r.to) + '">' + esc(tr('Copy')) + '</button>' : '') + '</div><div class="sc-bt">' +
      (r.status === 'claimed' ? (link ? '<a class="btn small ok" href="' + esc(link) + '">💳 ' + esc(tr('Pay')) + '</a>' : '') + '<button type="button" class="btn small ' + (link ? 'light' : 'ok') + '" data-sc-set="paid" data-id="' + esc(r.id) + '">✓ ' + esc(tr('Mark as paid')) + '</button>' : '') +
      (r.status === 'paid' ? '<button type="button" class="link small" data-sc-set="claimed" data-id="' + esc(r.id) + '">' + esc(tr('Undo')) + '</button>' : '') +
      (/^(ready|scratched|claimed)$/.test(r.status) ? '<button type="button" class="link small" data-sc-set="rejected" data-id="' + esc(r.id) + '">' + esc(tr('Cancel card')) + '</button>' : '') + '</div></div>';
  }
  function payLink(l) { return '<button type="button" class="btn ok small py-w" data-sc-pay>💸 ' + l.length + (l.length > 1 ? ' rewards' : ' reward') + ' to pay: open Pay rewards ›</button>'; } // RM_PAY: money is paid in one place
  function adPaint() {
    var d = C.ad; if (!d) return;
    var stories = B().S.stories || [], live = d.list.filter(function (r) { return r.status !== 'rejected'; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-sc-story]'), function (e) {
      var id = e.getAttribute('data-sc-story'), from = e.getAttribute('data-from'), c = live.filter(function (r) { return r.story_id === id; })[0], had = live.filter(function (r) { return r.person_id === from && !/^(WEEK|HELP|WK|BIG|AW):/.test(r.story_id); })[0], no = d.list.some(function (r) { return r.story_id === id && r.status === 'rejected'; }), p = P(from), x = stories.filter(function (y) { return y.id === id; })[0] || {};
      var par = p && ([p.father_id, p.mother_id].indexOf(x.teller_id) !== -1 || [p.father_id, p.mother_id].indexOf(x.about_id) !== -1) && (x.teller_id || x.about_id);
      e.innerHTML = c ? payRow(c) : no ? '<small class="muted no-tr">✗ ' + esc(tr('No reward for this story.')) + '</small>' + (d.on && p && !had ? '<button type="button" class="link small" data-sc-give="' + esc(id) + '">' + esc(tr('It is genuine after all')) + '</button>' : '') : had ? '<small class="muted no-tr">🎁 ' + esc(tf('{n} already has a scratch card.', { n: first(from) })) + '</small>' : !d.on ? '' : !p ? '<small class="muted">🎁 ' + esc(tr('No scratch card: this person was not logged in.')) + '</small>'
        : '<b class="no-tr">' + esc(tr('Is this a genuine story?')) + '</b><small class="muted no-tr">' + esc(par ? tr('Told by or about their father or mother.') : tr('Check: a real person speaks, about a real person or event in the family, longer than a few words.')) + '</small>' +
          '<div class="sc-bt"><button type="button" class="btn small ok" data-sc-give="' + esc(id) + '">✓ ' + esc(tf('Genuine: give {n} to {p}', { n: rs(d.amount), p: first(from) })) + '</button><button type="button" class="btn small light" data-sc-no="' + esc(id) + '">✗ ' + esc(tr('Not genuine')) + '</button></div>';
    });
    topPaint(); if (window.RMSpin.payCards) window.RMSpin.payCards(d); // RM_PAY
    var h = $('#admin-stories .st-admin'), b = $('#scSum'); if (!h) return;
    if (!b) { b = document.createElement('div'); b.id = 'scSum'; h.insertBefore(b, h.children[1] || null); }
    var due = d.list.filter(function (r) { return r.status === 'claimed'; });
    b.innerHTML = '<details class="sc-sum"' + (due.length || b.dataset.open ? ' open' : '') + '><summary>🎁 <b>' + esc(tr('Story scratch cards')) + '</b> · <span class="no-tr">' + rs(d.given) + ' ' + esc(tr('given')) + ' · ' + rs(d.paid) + ' ' + esc(tr('paid')) + (due.length ? ' · <b>' + due.length + ' ' + esc(tr('to pay')) + '</b>' : '') + '</span></summary>' +
      (due.length ? payLink(due) : '') + '<form id="scSet" class="sc-set"><label><input type="checkbox" name="on"' + (d.on ? ' checked' : '') + '> ' + esc(tr('Give scratch cards')) + '</label><label>₹ <input name="amount" inputmode="numeric" value="' + esc(d.amount) + '" aria-label="' + esc(tr('Rupees on every new scratch card')) + '"></label><button type="submit" class="btn small ok">' + esc(tr('Save')) + '</button></form><small class="muted">' + esc(tr('One card per person. The amount is used for new cards only.')) + '</small></details>';
    $('#scSet').onsubmit = function (e) { e.preventDefault(); B().api('spinCardSave', { on: e.target.on.checked ? 1 : 0, amount: e.target.amount.value.trim() }).then(function (r) { C.ad = r; adPaint(); B().toast(tr('Saved ✓')); }).catch(function (er) { B().toast(tr(er.message), true); }); };
  }
  /** Admin > Tools: last week's best three; one tap gives the topper a scratch card. */
  function topAdmin(before) {
    css();
    var b = $('#scTop'); if (!b) { b = document.createElement('div'); b.id = 'scTop'; b.className = before.className || 'card'; before.parentNode.insertBefore(b, before); }
    b.innerHTML = '<h3>👑 <span>Topper of the week</span></h3><div class="small muted">' + esc(tr('Loading…')) + '</div>'; adLoad(true);
  }
  function topPaint() {
    var h = $('#scTop'), t = C.ad && C.ad.top; if (!h) return; if (!t) { h.innerHTML = ''; h.classList.add('hidden'); return; }
    var day = function (v, n) { return new Date(Date.parse(v) + n * 864e5).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }); }, rows = C.ad.list.filter(function (r) { return /^WEEK:/.test(r.story_id) && r.status !== 'rejected'; });
    var l = (t.list || []).filter(function (x) { return P(x[0]); }), body;
    if (!t.on) body = '<p class="small muted">' + esc(tr('Switched off.')) + '</p>';
    else if (t.over && t.given) body = '<div class="okbox small no-tr">✓ ' + esc(tf('{n} was given to {p}.', { n: rs(t.amount), p: first(t.given) })) + '</div>';
    else if (!t.open) body = '<p class="small no-tr">' + esc(tf('This week counts (Monday to Sunday). Come here on {d} to give {n} to the topper.', { d: day(t.next, 0), n: rs(t.amount) })) + '</p>';
    else body = '<p class="small no-tr">' + esc(tf('Last week, {a} to {b}', { a: day(t.week, 0), b: day(t.week, 6) })) + '</p>' + (t.given ? '<div class="okbox small no-tr">✓ ' + esc(tf('{n} was given to {p}.', { n: rs(t.amount), p: first(t.given) })) + '</div>' : !l.length ? '<p class="small muted">' + esc(tr('Nobody earned points last week.')) + '</p>' :
      l.map(function (x, i) { return '<div class="sc-row no-tr"><b>' + ['🥇', '🥈', '🥉'][i] + ' ' + esc(P(x[0]).name) + '</b> · ' + Number(x[1]).toLocaleString('en-IN') + ' ' + esc(tr('points')) + '<div class="sc-bt"><button type="button" class="btn small ' + (i ? 'light' : 'ok') + '" data-sc-top="' + esc(x[0]) + '">🎁 ' + esc(tf('Give {n}', { n: rs(t.amount) })) + '</button></div></div>'; }).join(''));
    var tdue = rows.filter(function (r) { return r.status === 'claimed'; }), trest = rows.filter(function (r) { return r.status !== 'claimed'; });
    if (t.on && t.end) body = '<div class="okbox small">📋 ' + (t.over ? 'This reward has ended. ' : 'This reward ends on Sunday. ') + 'From ' + esc(t.end) + ' the weekly rewards for influencers replace it. The week before can still be paid here.</div>' + body; // RM_WEEK
    h.innerHTML = '<h3>👑 <span>Topper of the week</span></h3>' + body + (tdue.length ? payLink(tdue) : '') + (trest.length ? '<details class="py-d"><summary>Earlier toppers (' + trest.length + ')</summary>' + trest.map(payRow).join('') + '</details>' : '') +
      '<form id="scTopSet" class="sc-set"><label><input type="checkbox" name="on"' + (t.on ? ' checked' : '') + '> ' + esc(tr('Reward the topper')) + '</label><label>₹ <input name="amount" inputmode="numeric" value="' + esc(t.amount) + '" aria-label="' + esc(tr('Rupees for the topper of the week')) + '"></label><button type="submit" class="btn small light">' + esc(tr('Save')) + '</button></form>';
    $('#scTopSet').onsubmit = function (e) { e.preventDefault(); B().api('spinCardSave', { what: 'top', on: e.target.on.checked ? 1 : 0, amount: e.target.amount.value.trim() }).then(function (r) { C.ad = r; adPaint(); B().toast(tr('Saved ✓')); }).catch(function (er) { B().toast(tr(er.message), true); }); };
  }
  function adminTap(t) {
    var top = t.getAttribute('data-sc-top'), no = t.getAttribute('data-sc-no');
    if (top) {
      if (!sure(t, tr('Sure? Tap again to give the card'))) return; t.disabled = true;
      B().api('spinTopGive', { id: top, week: C.ad.top.week }).then(function (d) { C.ad = d; adPaint(); B().toast(tr('The scratch card is on their phone now.')); }).catch(function (e) { t.disabled = false; B().toast(tr(e.message), true); adPaint(); });
      return;
    }
    var give = t.getAttribute('data-sc-give') || no, id = t.getAttribute('data-id'), st = t.getAttribute('data-sc-set');
    if (give) {
      var x = (B().S.stories || []).filter(function (y) { return y.id === give; })[0];
      if (x && x.status === 'new') { B().toast(tr('Listen to the story first, then approve it.'), true); return; }
      if (!sure(t, tr(no ? 'Sure? No reward for this story' : 'Sure? Tap again to give the card'))) return;
    } else if (st === 'rejected' && !sure(t, tr('Sure? Tap again to cancel'))) return;
    t.disabled = true;
    B().api(give ? 'spinCardGive' : 'spinCardSet', give ? { story: give, no: no ? 1 : 0 } : { id: id, status: st }).then(function (d) { C.ad = d; if (window.RMSpin.stale) window.RMSpin.stale(); adPaint(); B().toast(tr(no ? 'Saved ✓' : give ? 'Approved. The scratch card is on their phone now.' : 'Saved ✓')); }).catch(function (e) { t.disabled = false; B().toast(tr(e.message), true); adPaint(); });
  }

  function css() {
    if ($('#scCss')) return;
    var s = document.createElement('style'); s.id = 'scCss';
    s.textContent = '.sc-n{display:flex;align-items:center;gap:10px;width:100%;margin:8px 0 0;border:1px solid #ffd43b;background:#fff9db;border-radius:12px;padding:9px 12px;font:inherit;color:#4d3800;text-align:left;min-height:48px}button.sc-n{cursor:pointer;border-width:2px}.sc-n i{font-style:normal;font-size:26px;flex:none}.sc-n span{flex:1;min-width:0;display:flex;flex-direction:column;overflow-wrap:anywhere}.sc-n b{font-size:15px;line-height:1.3}.sc-n small{font-size:13px;color:#6b5200}.sc-n em{font-style:normal;font-size:22px}' +
      '.sc{text-align:center}.sc h2{margin:0 36px 4px}.sc p{margin:4px 0 10px}.sc-box{position:relative;width:min(100%,340px);height:180px;margin:10px auto;border-radius:18px;overflow:hidden;background:radial-gradient(circle,#fff9db,#ffd43b);box-shadow:0 6px 20px rgba(0,0,0,.18);user-select:none;-webkit-user-select:none}.sc-in{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#5c3d00}.sc-in b{font-size:58px;line-height:1.1}.sc-box canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab;transition:opacity .4s}.sc-box canvas.off{opacity:0;pointer-events:none}' +
      '.sc-tip{font-weight:700;font-size:16px}#scPay .btn,#scAll{width:100%;margin-top:10px;min-height:48px}#scF{text-align:left}#scF label small{display:block;color:var(--muted);font-size:13.5px}#scTo{width:100%;font-size:22px;padding:12px;margin-top:8px;letter-spacing:.5px}' +
      '.sc-ad{margin:6px 0;display:flex;flex-direction:column;align-items:flex-start;gap:4px}.sc-row{width:100%;padding:7px 9px;border:1px solid var(--line);border-radius:10px;margin:5px 0;font-size:14px;overflow-wrap:anywhere}.sc-row.due{border-left:4px solid #f08c00}.sc-bt{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:5px}.sc-sum{background:#fff9db;border-radius:10px;padding:8px 10px;margin:6px 0}.sc-sum summary{cursor:pointer}.sc-set{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin:8px 0 4px}.sc-set label{display:flex;align-items:center;gap:6px}.sc-set input[name=amount]{width:76px}.sc-set input[type=checkbox]{width:20px;height:20px}';
    document.head.appendChild(s);
  }
  /** For the task list and the small reminder cards (streaks.js). */
  function cardTask() {
    var s = state(); if (!s || !sees()) return null;
    return { s: s, i: s === 'waiting' ? '⏳' : '🎁', a: s === 'start' ? 'data-sc-rec' : /^(ready|scratched|claimed)$/.test(s) ? 'data-sc-open' : '', t: s !== 'ready' && amt() ? tr('Record a family story') : tr(s === 'ready' ? 'Your scratch card is ready!' : "Record your father's or mother's story"),
      x: s === 'start' && amt() ? tf('Get {n} for a genuine story', { n: rs(amt()) }) : tr(s === 'start' ? 'Surprise scratch card after the admin approves' : s === 'waiting' ? 'The admin is listening to your story. Your surprise scratch card comes next.' : s === 'ready' ? 'Tap to scratch' : s === 'scratched' ? 'Tell us where to send it' : 'Your scratch card') };
  }
  Object.assign(window.RMSpin, { cardNote: cardNote, cardTask: cardTask, cardAdmin: cardAdmin, topAdmin: topAdmin, cardSent: function () { if (C.d && !C.d.card && C.d.on && B().meId()) { C.d.waiting = true; paint(); } setTimeout(load, 4000); }, cardLoad: load });

  /* words: Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var W = {
    'Get {n} for a genuine story. The admin listens to every story first.': ['യഥാർത്ഥ കഥയ്ക്ക് {n} നേടൂ. അഡ്മിൻ ആദ്യം ഓരോ കഥയും കേൾക്കും.', 'सच्ची कहानी पर {n} पाएँ। एडमिन पहले हर कहानी सुनते हैं।', 'ನಿಜವಾದ ಕಥೆಗೆ {n} ಪಡೆಯಿರಿ. ಅಡ್ಮಿನ್ ಮೊದಲು ಪ್ರತಿ ಕಥೆಯನ್ನು ಕೇಳುತ್ತಾರೆ.'],
    'Get {n} for a genuine family story': ['യഥാർത്ഥ കുടുംബ കഥയ്ക്ക് {n} നേടൂ', 'सच्ची पारिवारिक कहानी पर {n} पाएँ', 'ನಿಜವಾದ ಕುಟುಂಬದ ಕಥೆಗೆ {n} ಪಡೆಯಿರಿ'],
    'Get {n} for a genuine story': ['യഥാർത്ഥ കഥയ്ക്ക് {n} നേടൂ', 'सच्ची कहानी पर {n} पाएँ', 'ನಿಜವಾದ ಕಥೆಗೆ {n} ಪಡೆಯಿರಿ'],
    'Ask your father, mother or any elder to tell it': ['അച്ഛനോടോ അമ്മയോടോ മുതിർന്നവരോടോ പറയാൻ പറയൂ', 'अपने पिता, माता या किसी बड़े से सुनाने को कहें', 'ನಿಮ್ಮ ತಂದೆ, ತಾಯಿ ಅಥವಾ ಹಿರಿಯರನ್ನು ಹೇಳಲು ಕೇಳಿ'],
    'Record a family story': ['ഒരു കുടുംബ കഥ റെക്കോർഡ് ചെയ്യൂ', 'परिवार की एक कहानी रिकॉर्ड करें', 'ಕುಟುಂಬದ ಒಂದು ಕಥೆ ರೆಕಾರ್ಡ್ ಮಾಡಿ'],
    'You were the topper of the week. Well done!': ['ആഴ്ചയിലെ ടോപ്പർ നിങ്ങളായിരുന്നു. അഭിനന്ദനങ്ങൾ!', 'आप हफ़्ते के टॉपर रहे। शाबाश!', 'ನೀವು ವಾರದ ಟಾಪರ್ ಆಗಿದ್ದೀರಿ. ಅಭಿನಂದನೆಗಳು!'],
    "Record your father's or mother's story. After the admin approves it, you get a surprise scratch card.": ["അച്ഛന്റെയോ അമ്മയുടെയോ കഥ റെക്കോർഡ് ചെയ്യൂ. അഡ്മിൻ അംഗീകരിച്ചാൽ നിങ്ങൾക്ക് ഒരു സർപ്രൈസ് സ്ക്രാച്ച് കാർഡ് കിട്ടും.", "अपने पिता या माँ की कहानी रिकॉर्ड करें। एडमिन की मंज़ूरी के बाद आपको एक सरप्राइज़ स्क्रैच कार्ड मिलेगा।", "ನಿಮ್ಮ ತಂದೆ ಅಥವಾ ತಾಯಿಯ ಕಥೆ ರೆಕಾರ್ಡ್ ಮಾಡಿ. ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಿದ ನಂತರ ಅಚ್ಚರಿಯ ಸ್ಕ್ರ್ಯಾಚ್ ಕಾರ್ಡ್ ಸಿಗುತ್ತದೆ."],
    'After the admin approves it, your surprise scratch card appears here in RootMap.': ['അഡ്മിൻ അംഗീകരിച്ചാൽ നിങ്ങളുടെ സർപ്രൈസ് സ്ക്രാച്ച് കാർഡ് RootMap-ൽ കാണാം.', 'एडमिन की मंज़ूरी के बाद आपका सरप्राइज़ स्क्रैच कार्ड यहीं RootMap में दिखेगा।', 'ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಿದ ನಂತರ ನಿಮ್ಮ ಅಚ್ಚರಿಯ ಸ್ಕ್ರ್ಯಾಚ್ ಕಾರ್ಡ್ ಇಲ್ಲೇ RootMap ನಲ್ಲಿ ಕಾಣುತ್ತದೆ.'],
    'Get a surprise scratch card': ['സർപ്രൈസ് സ്ക്രാച്ച് കാർഡ് നേടൂ', 'सरप्राइज़ स्क्रैच कार्ड पाएँ', 'ಅಚ್ಚರಿಯ ಸ್ಕ್ರ್ಯಾಚ್ ಕಾರ್ಡ್ ಪಡೆಯಿರಿ'],
    "Record your father's or mother's story": ["അച്ഛന്റെയോ അമ്മയുടെയോ കഥ റെക്കോർഡ് ചെയ്യൂ", "अपने पिता या माँ की कहानी रिकॉर्ड करें", "ನಿಮ್ಮ ತಂದೆ ಅಥವಾ ತಾಯಿಯ ಕಥೆ ರೆಕಾರ್ಡ್ ಮಾಡಿ"],
    'Surprise scratch card after the admin approves': ['അഡ്മിൻ അംഗീകരിച്ചാൽ സർപ്രൈസ് സ്ക്രാച്ച് കാർഡ്', 'एडमिन की मंज़ूरी के बाद सरप्राइज़ स्क्रैच कार्ड', 'ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಿದ ನಂತರ ಅಚ್ಚರಿಯ ಸ್ಕ್ರ್ಯಾಚ್ ಕಾರ್ಡ್'],
    'The admin is listening to your story. Your surprise scratch card comes next.': ['അഡ്മിൻ നിങ്ങളുടെ കഥ കേൾക്കുകയാണ്. അടുത്തത് നിങ്ങളുടെ സ്ക്രാച്ച് കാർഡ്.', 'एडमिन आपकी कहानी सुन रहे हैं। इसके बाद आपका स्क्रैच कार्ड आएगा।', 'ಅಡ್ಮಿನ್ ನಿಮ್ಮ ಕಥೆ ಕೇಳುತ್ತಿದ್ದಾರೆ. ನಂತರ ನಿಮ್ಮ ಸ್ಕ್ರ್ಯಾಚ್ ಕಾರ್ಡ್ ಬರುತ್ತದೆ.'],
    'Your scratch card is ready!': ['നിങ്ങളുടെ സ്ക്രാച്ച് കാർഡ് റെഡി!', 'आपका स्क्रैच कार्ड तैयार है!', 'ನಿಮ್ಮ ಸ್ಕ್ರ್ಯಾಚ್ ಕಾರ್ಡ್ ಸಿದ್ಧ!'],
    'Your scratch card': ['നിങ്ങളുടെ സ്ക്രാച്ച് കാർഡ്', 'आपका स्क्रैच कार्ड', 'ನಿಮ್ಮ ಸ್ಕ್ರ್ಯಾಚ್ ಕಾರ್ಡ್'],
    'Tap to scratch': ['സ്ക്രാച്ച് ചെയ്യാൻ തൊടൂ', 'स्क्रैच करने के लिए छुएँ', 'ಸ್ಕ್ರ್ಯಾಚ್ ಮಾಡಲು ಒತ್ತಿ'],
    'You won': ['നിങ്ങൾക്ക് കിട്ടി', 'आपने जीते', 'ನೀವು ಗೆದ್ದಿದ್ದೀರಿ'],
    'You won {n}!': ['നിങ്ങൾക്ക് {n} കിട്ടി!', 'आपने {n} जीते!', 'ನೀವು {n} ಗೆದ್ದಿದ್ದೀರಿ!'],
    'Tell us where to send it': ['എവിടേക്ക് അയക്കണമെന്ന് പറയൂ', 'बताएँ कहाँ भेजें', 'ಎಲ್ಲಿಗೆ ಕಳುಹಿಸಬೇಕು ಎಂದು ತಿಳಿಸಿ'],
    '{n} is on the way': ['{n} ഉടൻ എത്തും', '{n} जल्द पहुँचेंगे', '{n} ಶೀಘ್ರದಲ್ಲೇ ಬರುತ್ತದೆ'],
    '{n} was sent to you. Thank you!': ['{n} നിങ്ങൾക്ക് അയച്ചു. നന്ദി!', '{n} आपको भेज दिए गए। धन्यवाद!', '{n} ನಿಮಗೆ ಕಳುಹಿಸಲಾಗಿದೆ. ಧನ್ಯವಾದಗಳು!'],
    'Tell the family': ['കുടുംബത്തോട് പറയൂ', 'परिवार को बताएँ', 'ಕುಟುಂಬಕ್ಕೆ ತಿಳಿಸಿ'],
    'Thank you for keeping your family story alive.': ['കുടുംബത്തിന്റെ കഥ കാത്തുസൂക്ഷിച്ചതിന് നന്ദി.', 'परिवार की कहानी सँजोने के लिए धन्यवाद।', 'ನಿಮ್ಮ ಕುಟುಂಬದ ಕಥೆಯನ್ನು ಉಳಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು.'],
    'Rub the card with your finger': ['വിരൽ കൊണ്ട് കാർഡിൽ ഉരയ്ക്കൂ', 'कार्ड को उँगली से रगड़ें', 'ಕಾರ್ಡ್ ಅನ್ನು ಬೆರಳಿನಿಂದ ಉಜ್ಜಿ'],
    'Open it for me': ['എനിക്കായി തുറക്കൂ', 'मेरे लिए खोल दें', 'ನನಗಾಗಿ ತೆರೆಯಿರಿ'],
    'Where shall we send {n}?': ['{n} എവിടേക്ക് അയക്കണം?', '{n} कहाँ भेजें?', '{n} ಎಲ್ಲಿಗೆ ಕಳುಹಿಸಬೇಕು?'],
    'Your Google Pay / PhonePe mobile number, or UPI ID': ['Google Pay / PhonePe മൊബൈൽ നമ്പർ, അല്ലെങ്കിൽ UPI ID', 'आपका Google Pay / PhonePe मोबाइल नंबर, या UPI ID', 'ನಿಮ್ಮ Google Pay / PhonePe ಮೊಬೈಲ್ ಸಂಖ್ಯೆ, ಅಥವಾ UPI ID'],
    'Send it here': ['ഇവിടേക്ക് അയക്കൂ', 'यहाँ भेजें', 'ಇಲ್ಲಿಗೆ ಕಳುಹಿಸಿ'],
    'Type a 10-digit mobile number, or a UPI ID like name@okaxis.': ['10 അക്ക മൊബൈൽ നമ്പർ അല്ലെങ്കിൽ name@okaxis പോലുള്ള UPI ID ടൈപ്പ് ചെയ്യൂ.', '10 अंकों का मोबाइल नंबर या name@okaxis जैसा UPI ID लिखें।', '10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಅಥವಾ name@okaxis ನಂತಹ UPI ID ಬರೆಯಿರಿ.'],
    'The admin will send {n} to {t}': ['അഡ്മിൻ {n} {t}-ലേക്ക് അയക്കും', 'एडमिन {n} {t} पर भेजेंगे', 'ಅಡ್ಮಿನ್ {n} ಅನ್ನು {t} ಗೆ ಕಳುಹಿಸುತ್ತಾರೆ'],
    'Change the number': ['നമ്പർ മാറ്റുക', 'नंबर बदलें', 'ಸಂಖ್ಯೆ ಬದಲಿಸಿ']
  };
  (function words(n) { if (B() && B().addWords) B().addWords(W); else if (n > 0) setTimeout(function () { words(n - 1); }, 250); })(240);
})();
