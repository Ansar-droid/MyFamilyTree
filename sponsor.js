/* RootMap · Sponsor the family · Dec 24. Works with backend/Sponsor.gs.
 * A grown-up relative chooses an activity and an amount, pays the admin's UPI ID in their own payment app and says "I have paid".
 * The admin checks the bank; only then the card of that activity says "Sponsored by ...".
 * window.RMSponsor = { open, homeHtml, tipOk, asked, adminTools } · data-sponsor="open|admin|..." · without Sponsor.gs nothing is shown.
 * No tap-to-pay link on purpose: UPI apps refuse payments to a personal UPI ID that were started from a link (NPCI). Copy and QR work. */
(function () {
  'use strict';
  var K = 'rm_sponsor_v1', D = { info: null, me: null, at: 0, old: false, run: null }, A = null, DAY = 864e5;
  function B() { return window.RM_BRIDGE; }
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function esc(s) { return B().esc(s); }
  function rs(n) { return '₹' + Number(n || 0).toLocaleString('en-IN'); }
  function get() { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } }
  function put(ch) { var o = get(); Object.keys(ch).forEach(function (k) { o[k] = ch[k]; }); try { localStorage.setItem(K, JSON.stringify(o)); } catch (e) { /* storage full */ } }
  function api(a, o) { return B().socialApiSoft(a, o || {}); }
  function P(id) { return B().S.byId && B().S.byId[id]; }
  function msg(e) { return /Unknown action/.test(e.message) ? tr('Sponsoring needs the new Apps Script (Sponsor.gs). Ask the admin to update it.') : tr(e.message.replace(/^NOT_MEMBER: /, '')); }
  function me() { return B().meId() || ''; }
  function info() { return D.info && D.me === me() ? D.info : null; }
  function on() { var i = info(); return !!(i && i.on && i.acts.length); }
  function act(id) { var i = info(); return i && i.acts.filter(function (a) { return a.id === id; })[0]; }

  /* ------------------------------ data ------------------------------ */
  function load() {
    var m = me(); if (D.run && D.runMe === m) return D.run;
    D.at = Date.now(); D.runMe = m;
    var run = D.run = api('sponsorInfo').then(function (d) { D.old = false; if (m === me()) take(d); }, function (e) { if (/Unknown action/.test(e.message)) D.old = true; throw e; });
    var end = function () { if (D.run === run) D.run = null; }; run.then(end, end);
    return run;
  }
  function take(d) { var was = JSON.stringify(D.info); D.info = d; D.me = me(); if (was !== JSON.stringify(d)) { paint(); names(); } }

  /* ------------------------------ "Sponsored by ..." on the card of an activity ------------------------------ */
  function person(w) { return w.id ? (P(w.id) ? P(w.id).name : '') : w.name || ''; }
  /** Names the admin has confirmed and who agreed to be named. '' when there are none. */
  function by(id) {
    var i = info(); if (!i || !i.by) return '';
    var l = (i.by[id] || []).map(person).filter(String), more = l.length - 2;
    if (l.length) return tf('Sponsored by {n}', { n: l.slice(0, 2).join(', ') + (more > 0 ? ' +' + more : '') });
    return i.un[id] ? tr('Sponsored by a family member') : '';
  }
  function byCard(c) { var i = info(), l = i && i.acts ? i.acts.filter(function (a) { return a.card === c; }).map(function (a) { return by(a.id); }).filter(String) : []; return l[0] || ''; }
  /** card -> where it is on the page. The cards belong to other files, so the line is put in after they are drawn. */
  var SPOTS = [['game', '.hm-card.game .hm-g'], ['top', '#rkBoard > .rk-card'], ['story', '.rms-card .rms-ct'], ['spin', '#rmSpinHome .sp-hcard > div'], ['prize', '#rkPrize > .rk-card']];
  function names() {
    if (!B() || !B().S) return;
    gives();
    SPOTS.forEach(function (s) {
      var t = byCard(s[0]);
      $$(s[1]).forEach(function (el) {
        var o = $(':scope > .sn-by', el); if (!t) { if (o) o.remove(); return; }
        if (!o) { o = document.createElement('div'); o.className = 'sn-by no-tr'; css(); el.appendChild(o); }
        if (o.textContent !== '🎁 ' + t) o.textContent = '🎁 ' + t;
      });
    });
  }

  /* ------------------------------ RM_GIFT: a winner gives the prize to the family ------------------------------ */
  var G = null; // the prize on the screen now
  function gaveIt(ids) { var i = info(); return ids && i && i.mine && i.mine.filter(function (x) { return x.src && x.s !== 'notfound' && ids.split(',').some(function (z) { return x.src.replace(/^\w+:/, '').split(',').indexOf(z) !== -1; }); })[0]; }
  /** rewards.js and streaks.js leave an empty box where a prize is shown; the question goes in here. Children and an old Apps Script: it stays empty. */
  function gives() {
    $$('.sn-give').forEach(function (el) {
      var i = info(), a = +el.getAttribute('data-a'), h = '', g = gaveIt(el.getAttribute('data-ids'));
      var k = el.getAttribute('data-give'), t = el.getAttribute('data-t');
      if (k === 'paid' || k === 'go') { // RM_GIFTBACK: the card on Home and "My earnings"
        if (on() && i.gifts && a > 0 && !paidLately() && !open24() && (get().back || 0) < Date.now()) h = '<b>💚 ' + esc(tr('Do you want to sponsor the family with your prize?')) + '</b><small>' + esc(k === 'paid' ? tf('You received {a}. You can give a part of it back to make the family happy. Only if you wish.', { a: rs(a) }) : tr('Give all of it or a part, to make the family happy. Only if you wish.')) + '</small><button type="button" class="btn light" data-sponsor="' + (k === 'paid' ? 'give' : 'mywin') + '">' + esc(tr('Yes, choose how much')) + '</button><button type="button" class="link sn-later" data-sponsor="noback">' + esc(tr('Not now')) + '</button>';
      } else if (on() && i.gifts && a > 0) h = (t && !g ? '<small>' + esc(tr(t)) + ' · ' + rs(a) + '</small>' : '') + (g ? '<p>💚 ' + esc(tf('You gave {a} to the family. Thank you!', { a: rs(g.a) }) + (g.pz > g.a ? ' ' + tf('The admin sends you {b}.', { b: rs(g.pz - g.a) }) : '')) + '</p>'
        : '<b>💚 ' + esc(tr('Do you want to sponsor the family with your prize?')) + '</b><small>' + esc(tr('Give all of it or a part, to make the family happy. Only if you wish.')) + '</small><button type="button" class="btn light" data-sponsor="give">' + esc(tr('Yes, choose how much')) + '</button>');
      if (el._h !== h) { css(); el.innerHTML = h; el._h = h; }
    });
  }
  /** 100, 85, 75, 60, 50 % in whole rupees. On a small prize two of them can be the same amount: then only the closest one is shown. */
  function shares(n) {
    var l = [];
    [100, 85, 75, 60, 50].forEach(function (p) {
      var v = Math.round(n * p / 100), off = Math.abs(v - n * p / 100), k = l.filter(function (x) { return x.v === v; })[0]; if (v < 1) return;
      if (!k) l.push({ p: p, v: v, off: off }); else if (off < k.off) { k.p = p; k.off = off; }
    });
    return l;
  }
  /** RM_GIFTBACK: the prize was paid already, so nothing can be kept back: they choose a share and pay it like every sponsor. */
  function backOpen(g) {
    var l = info().acts, first = l.filter(function (a) { return a.card === 'game'; })[0] || l[0];
    css(); B().openSheet('<div class="no-tr sn" id="snGive"><h2 style="margin:0 36px 4px 0">💚 ' + esc(tr('Sponsor the family with your prize')) + '</h2><p style="margin:0 0 8px">' + esc(tf('You received {a}. How much would you like to give? You send it to the admin with your UPI app in the next step.', { a: rs(g.a) })) + '</p>' +
      '<div class="sn-shs" role="radiogroup">' + shares(g.a).filter(function (x) { return x.v >= 10; }).map(function (x) { return '<label class="sn-sh"><input type="radio" name="snPct" value="' + x.p + '" data-v="' + x.v + '"><b>' + x.p + '%</b><span>💚 ' + esc(tf('{a} to the family', { a: rs(x.v) })) + '<small>' + esc(tf('{b} stays with you', { b: rs(g.a - x.v) })) + '</small></span></label>'; }).join('') + '</div>' +
      '<label for="snFor"><b>' + esc(tr('What should it be used for?')) + '</b></label><select id="snFor">' + l.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a === first ? ' selected' : '') + '>' + esc(a.e + ' ' + tr(a.t)) + '</option>'; }).join('') + '</select><div class="error small" id="snErr" role="alert"></div>' +
      '<button type="button" class="btn ok sn-wide" data-sponsor="back">' + esc(tr('Continue')) + '</button><button type="button" class="btn light sn-wide" data-sponsor="noback">' + esc(tr('Not now')) + '</button></div>');
  }
  function back() {
    var c = $('input[name=snPct]:checked');
    if (!c) { $('#snErr').textContent = tr('Please choose how much you want to give.'); $('.sn-shs').scrollIntoView({ block: 'center' }); $('.sn-shs').classList.add('need'); return; }
    start($('#snFor').value, +c.getAttribute('data-v'));
  }
  function askWinners() {
    B().waShare('💚 *' + tr('Do you want to sponsor the family with your prize?') + '*\n\n' + tr('Did you win a prize in RootMap? You can give all of it or a part (100%, 85%, 75%, 60% or 50%) to make our family happy. Only if you wish. For 18 and above.') + '\n\n👉 ' + url('mywin'));
  }
  function giveOpen(g) {
    if (g.k === 'paid') { backOpen(g); return; }
    G = g; if (window.RMSpin && window.RMSpin.close) window.RMSpin.close();
    if (!me()) { var go = function () { load().then(function () { if (on() && !gaveIt(g.ids)) giveOpen(g); }).catch(function (e) { B().toast(msg(e), true); }); }, t = 'Log in once, so the admin knows who is sponsoring.'; if (B().openLogin) B().openLogin({ then: go, msg: tr(t) }); else B().ensureMember(go, t); return; }
    var l = info().acts, first = l.filter(function (a) { return a.card === 'game'; })[0] || l.filter(function (a) { return a.id === 'any'; })[0] || l[0], b = function (n, c, t) { return '<button type="button" class="btn ' + c + ' sn-wide" data-sponsor="gave" data-named="' + n + '">💚 ' + esc(tr(t)) + '</button>'; };
    css(); B().openSheet('<div class="no-tr sn" id="snGive"><h2 style="margin:0 36px 4px 0">💚 ' + esc(tr('Sponsor the family with your prize')) + '</h2><p style="margin:0 0 8px">' + esc(tf('You won {a}. How much would you like to give? The admin keeps that part for the family and sends you the rest. You do not pay anything.', { a: rs(g.a) })) + '</p>' +
      '<div class="sn-shs" role="radiogroup">' + shares(g.a).map(function (x) { return '<label class="sn-sh"><input type="radio" name="snPct" value="' + x.p + '" data-v="' + x.v + '"><b>' + x.p + '%</b><span>💚 ' + esc(tf('{a} to the family', { a: rs(x.v) })) + '<small>' + esc(x.v < g.a ? tf('{b} to you', { b: rs(g.a - x.v) }) : tr('nothing to you')) + '</small></span></label>'; }).join('') + '</div>' +
      '<label for="snFor"><b>' + esc(tr('What should it be used for?')) + '</b></label><select id="snFor">' + l.map(function (a) { return '<option value="' + esc(a.id) + '"' + (a === first ? ' selected' : '') + '>' + esc(a.e + ' ' + tr(a.t)) + '</option>'; }).join('') + '</select>' +
      b(2, 'ok', 'Yes, show my name and the amount') + b(1, 'light', 'Yes, show only my name') + b(0, 'light', 'Yes, but do not show my name') + '<div class="error small" id="snErr" role="alert"></div>' +
      '<button type="button" class="btn light sn-wide" data-sponsor="keep">💸 ' + esc(tr('No, I want the whole prize')) + '</button><p class="small muted">' + esc(tr('You can change your mind until the admin confirms it. For grown-ups (18 and above). It does not change your points or chance to win.')) + '</p></div>');
  }
  function gave(named) {
    var g = G, c = $('input[name=snPct]:checked'); if (!g) return;
    if (!c) { $('#snErr').textContent = tr('Please choose how much you want to give.'); $('.sn-shs').scrollIntoView({ block: 'center' }); $('.sn-shs').classList.add('need'); return; }
    var v = +c.getAttribute('data-v'); B().busy(true, tr('Saving…'));
    api('sponsorGift', { kind: g.k, ids: g.ids.split(','), phone: g.phone, pct: +c.value, activity: $('#snFor').value, named: named ? 1 : 0, amt: named === 2 ? 1 : 0 }).then(function (d) {
      take(d); paint(); names(); again();
      B().openSheet('<div class="no-tr sn" style="text-align:center;padding-top:14px"><div style="font-size:56px">💚</div><h2>' + esc(tr('Thank you!')) + '</h2><p>' + esc(tf('You gave {a} to the family.', { a: rs(v) }) + (v < g.a ? ' ' + tf('The admin sends you {b}.', { b: rs(g.a - v) }) : '') + ' ' + tr(named === 2 ? 'After the admin confirms it, a card shows your name and the amount to relatives.' : named ? 'After the admin confirms it, your name is shown with this activity.' : 'Your name will not be shown to relatives.')) + '</p><button type="button" class="btn ok sn-wide" data-sponsor="open">' + esc(tr('OK')) + '</button></div>');
    }).catch(function (e) { var x = $('#snErr'); if (x) x.textContent = msg(e); }).then(function () { B().busy(false); });
  }
  /** The wheel and the scratch card read again whether the prize is still to be sent. */
  function again() { var R = window.RMSpin; if (!R) return; if (R.refresh) R.refresh().catch(function () { /* next time */ }); if (R.cardLoad) R.cardLoad(); }

  /* ------------------------------ Home ------------------------------ */
  function open24() { var p = get().pay; return p && p.me === me() && Date.now() - p.at < DAY ? p : null; } // chose to pay and did not say yet how it went
  function paidLately() { var i = info(); return !!(i && i.mine && i.mine.some(function (x) { return x.s !== 'notfound' && Date.now() - Date.parse(x.at) < 30 * DAY; })); }
  /** RM_SPONSOR_WHO: the newest gifts whose sponsor may be named, as the words for a card. Without "a" the amount stays private. */
  function news() {
    var i = info(); if (!on() || !i.last) return [];
    return i.last.map(function (x) {
      var mine = !!x.id && x.id === me(), n = person(x), o = { n: n, a: x.a ? rs(x.a) : '', t: tr(x.t) }; if (!n && !mine) return null;
      return { k: x.k, id: x.id || '', mine: mine, w: mine ? tf(x.a ? 'You sponsored {a}' : 'You are a sponsor', o) : tf(x.a ? '{n} sponsored {a}' : '{n} is a sponsor', o), f: x.t === 'Where it is needed most' ? tr('Their gift helps wherever our family needs it most.') : tf('for “{t}”', o) };
    }).filter(Boolean);
  }
  /** RM_CLEAR: the family under its tree, and a present from which hearts rise. Drawn here, so nothing has to be loaded; it stands still for people who switched animations off. */
  function art() {
    var heart = 'M0 5C-9-4-4-11 0-6 4-11 9-4 0 5Z', H = function (c, x, y, s, f) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path class="' + c + '" d="' + heart + '" fill="' + f + '"/></g>'; };
    var man = function (x, y, s, body, hair, skin, cl) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><g class="' + cl + '"><path d="M-15 44V20Q-15 4 0 4T15 20V44Z" fill="' + body + '"/><circle cy="-9" r="12" fill="' + skin + '"/>' + hair + '<path d="M-6-9q2-2 4 0M2-9q2-2 4 0M-4-4q4 4 8 0" fill="none" stroke="#4a2c1a" stroke-width="1.5" stroke-linecap="round"/></g></g>'; };
    var scarf = function (c) { return '<path d="M-15 8Q-17-24 0-24T15 8Q9 5 9-8 8-17 0-17T-9-8Q-9 5-15 8Z" fill="' + c + '"/>'; }, cap = '<path d="M-12-11Q-11-23 0-23T12-11Q0-16-12-11Z" fill="#fff"/>', hair = '<path d="M-12-9Q-13-23 0-23T12-9Q8-15 0-15T-12-9Z" fill="#2f2018"/>';
    var leaf = [[78, 40, 2.6, '#3fa45b'], [108, 26, 2.8, '#57b96f'], [140, 34, 2.7, '#3fa45b'], [62, 62, 2.4, '#57b96f'], [96, 54, 2.8, '#2f8a4b'], [128, 60, 2.7, '#57b96f'], [156, 60, 2.3, '#2f8a4b']];
    return '<svg class="sn-art" viewBox="0 0 360 170" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><defs><linearGradient id="snSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9c7"/><stop offset="1" stop-color="#fff8ec"/></linearGradient></defs><rect width="360" height="170" fill="url(#snSky)"/><circle cx="318" cy="34" r="17" fill="#ffc94d"/><path d="M0 128Q80 100 180 124T360 116V170H0Z" fill="#cfe8bf"/><path d="M0 146Q110 126 220 144T360 138V170H0Z" fill="#a8d59a"/>' +
      '<path d="M100 146Q106 110 98 78L108 86 112 70 116 88 128 78Q116 112 124 146Z" fill="#8a5a35"/><g class="sn-tree">' + leaf.map(function (l) { return H('', l[0], l[1] + 6, l[2] * 1.5, l[3]); }).join('') + '</g>' +
      man(56, 110, 1, '#2f6f9f', cap, '#e2ac7f', 'sn-p1') + man(162, 110, 1, '#b3477d', scarf('#f3a6c4'), '#f0c39a', 'sn-p2') + man(196, 124, 0.72, '#f08c2e', hair, '#e2ac7f', 'sn-p3') +
      '<g transform="translate(268 112)">' + [[-20, 0, 1.5, '#e8467c'], [2, 0, 1.9, '#ff6b6b'], [22, 0, 1.4, '#ff9f43'], [-8, 0, 1.2, '#ffc94d'], [12, 0, 1.3, '#e8467c']].map(function (h, i) { return '<g class="sn-up u' + i + '">' + H('', h[0], h[1], h[2] * 1.2, h[3]) + '</g>'; }).join('') +
      '<rect x="-34" y="0" width="68" height="44" rx="4" fill="#d9366b"/><rect x="-7" y="0" width="14" height="44" fill="#ffd166"/><g class="sn-lid"><rect x="-39" y="-13" width="78" height="15" rx="4" fill="#ee4d80"/><rect x="-7" y="-13" width="14" height="15" fill="#ffd166"/><path d="M0-13Q-24-34-27-20T0-13Q24-34 27-20T0-13Z" fill="#ffd166" stroke="#e0a800" stroke-width="1.5"/></g></g></svg>';
  }
  function homeInner() {
    if (!on() || !(me() || B().isAdmin())) return ''; // RM_SPONSOR_CARD: the admin sees it without a name too
    var p = open24(), g = get();
    if (p) return '<div class="sn-home no-tr"><span class="sn-ic">🎁</span><div class="sn-g"><b>' + esc(tf('Did you pay {a}?', { a: rs(p.a) })) + '</b><small>' + esc(tr('Tell the admin, or continue the payment.')) + '</small><div class="sn-btns"><button type="button" class="btn ok small" data-sponsor="open">' + esc(tr('Continue')) + '</button></div></div></div>';
    if ((g.hide || 0) > Date.now()) return '';
    var ns = news().slice(0, 3); // "Ansar sponsored ₹500 for ... Do you want to sponsor? Click here"
    if (ns.length) return '<div class="sn-home sn-pic no-tr">' + art() + (paidLately() ? '' : '<button type="button" class="sn-x" data-sponsor="hide" aria-label="' + esc(tr('Hide this for a month')) + '">✕</button>') + '<div class="sn-g">' +
      ns.map(function (x, k) { return k ? '<small class="sn-ty">💚 <b>' + esc(x.w) + '</b> ' + esc(x.f) + '</small>' : '<b>' + esc(x.w) + '</b><small class="sn-for">' + esc(x.f) + '</small>'; }).join('') +
      (paidLately() ? '<div class="sn-btns"><button type="button" class="btn light small" data-sponsor="open">' + esc(tr('See the activities')) + '</button></div>' : '<p class="sn-q">' + esc(tr('Would you like to help our family too?')) + '</p><small>' + esc(tr('Give any amount you like. It pays for family games, prizes and help for relatives.')) + '</small><div class="sn-btns"><button type="button" class="btn ok sn-cta" data-sponsor="open">👉 ' + esc(tr('Click here to sponsor')) + '</button></div>') + '</div></div>';
    var i = info(), who = (i.names || []).map(person).filter(String), ty = who.length || i.unnamed ? '<small class="sn-ty">💚 <b>' + esc(tr('Thank you')) + ':</b> ' + esc(who.slice(0, 6).concat(i.unnamed ? [tr('relatives who want to stay unnamed')] : []).join(', ')) + (who.length > 6 ? ' +' + (who.length - 6) : '') + '</small>' : '';
    if (paidLately()) return ty ? '<div class="sn-home no-tr"><span class="sn-ic">🎁</span><div class="sn-g">' + ty + '<div class="sn-btns"><button type="button" class="btn light small" data-sponsor="open">' + esc(tr('See the activities')) + '</button></div></div></div>' : ''; // they gave: thanks, no new ask for a month
    return '<div class="sn-home sn-pic no-tr">' + art() + '<button type="button" class="sn-x" data-sponsor="hide" aria-label="' + esc(tr('Hide this for a month')) + '">✕</button><div class="sn-g"><b>' + esc(tr('Would you like to sponsor your family?')) + '</b>' +
      '<small>' + esc(tr('Your gift helps, entertains and grows the family. Only if you wish.')) + '</small>' + ty + '<div class="sn-btns"><button type="button" class="btn ok small" data-sponsor="open">' + esc(tr('See the activities')) + '</button></div></div></div>';
  }
  function homeHtml() { css(); return '<div id="snHome">' + homeInner() + '</div>'; }
  function paint() { var h = $('#snHome'); if (h) { var n = homeInner(); if (h._h !== n) { h.innerHTML = n; h._h = n; } } var l = $('#snBody'); if (l) l.innerHTML = body(); }
  /** For the small guide cards (streaks.js): at most once in 14 days, never to visitors, new relatives, children or people who just gave. */
  function tipOk() { return on() && !!me() && !info().fresh && !paidLately() && !open24() && Date.now() - (get().asked || 0) > 14 * DAY; }
  /** One card between the memories: not on a new member's first 3 days, not after a gift or ✕. */
  function feedOk() { return on() && !!me() && !info().fresh && !paidLately() && !open24() && (get().hide || 0) < Date.now(); }
  function asked() { put({ asked: Date.now() }); }

  /* ------------------------------ the list ------------------------------ */
  var GR = [['help', '💝', 'Help'], ['fun', '🎉', 'Entertain'], ['grow', '🌳', 'Grow']];
  var PIC = { '🤝': 'care', '🎮': 'game', '🏆': 'trophy', '🍽️': 'share', '🌳': 'family', '🎙️': 'tale', '🍀': 'grow' }; // RM_SHOW: the first activities have a picture, new ones keep their emoji
  function actRow(a) {
    var b = by(a.id);
    return '<button type="button" class="sn-act" data-sponsor="act" data-id="' + esc(a.id) + '"><span class="sn-ic"' + (window.RMShow && PIC[a.e] ? ' style="width:76px">' + window.RMShow.art(PIC[a.e]) : '>' + esc(a.e)) + '</span><span class="sn-g"><b>' + esc(tr(a.t)) + (a.a ? ' <i>' + rs(a.a) + '</i>' : '') + '</b>' + (window.RMShow && PIC[a.e] ? '' : '<small>' + esc(tr(a.n)) + '</small>') /* RM_SHOW: the next screen says it */ + (b ? '<small class="sn-by">🎁 ' + esc(b) + '</small>' : '') + '</span><span class="sn-go">›</span></button>';
  }
  function body() {
    var i = info(); if (!i) return '<div class="spin"></div>';
    if (!on()) return '<p>' + esc(tr('Sponsoring is not open now.')) + '</p>';
    var p = open24(), h = '';
    if (p && act(p.id)) h += '<div class="sn-box warn"><b>' + esc(tf('Did you pay {a}?', { a: rs(p.a) })) + '</b><br><small>' + esc(act(p.id).e + ' ' + tr(act(p.id).t)) + '</small><div class="sn-btns"><button type="button" class="btn ok small" data-sponsor="again">' + esc(tr('Yes, or continue')) + '</button><button type="button" class="btn light small" data-sponsor="nopay">' + esc(tr('No, I did not pay')) + '</button></div></div>';
    h += mine(i) + '<h3>' + esc(tr('Choose what you want to sponsor')) + '</h3>';
    GR.forEach(function (g) { var l = i.acts.filter(function (a) { return a.g === g[0]; }); if (l.length) h += '<div class="sn-gr">' + g[1] + ' ' + esc(tr(g[2])) + '</div>' + l.map(actRow).join(''); });
    if (!i.guest) h += money(i);
    h += '<div class="sn-box"><b>' + esc(tr('Invite relatives to sponsor')) + '</b><div class="sn-btns"><button type="button" class="btn ok small" data-sponsor="share">📲 ' + esc(tr('Share on WhatsApp')) + '</button><button type="button" class="btn light small" data-sponsor="link">🔗 ' + esc(tr('Copy the link')) + '</button></div></div>';
    return h + (window.RMShow ? '<p class="small">🎁 ' + esc(tr('It is a gift and is not given back. Only for 18 and above.')) + '</p>' + window.RMShow.fold('All the rules', '<p class="small muted">' + esc(tr('For grown-ups (18 and above). Any amount, only if you wish. It is a gift to the family: it is not given back, and it does not change anyone\'s points or chance to win. If an activity has enough money, the admin uses the rest for another one.')) + '</p>') : /* RM_SHOW */ '<p class="small muted">' + esc(tr('For grown-ups (18 and above). Any amount, only if you wish. It is a gift to the family: it is not given back, and it does not change anyone\'s points or chance to win. If an activity has enough money, the admin uses the rest for another one.')) + '</p>');
  }
  var ST = { said: ['⏳', 'The admin is checking'], received: ['✅', 'Received. Thank you!'], notfound: ['❓', 'The admin could not find this payment. Please talk to the admin.'] };
  function mine(i) {
    var l = (i.mine || []).slice(0, 5); if (!l.length) return '';
    return '<div class="sn-box"><b>' + esc(tr('Your gifts')) + '</b>' + l.map(function (x) {
      var s = ST[x.s] || ST.said;
      return '<div class="sn-row wrap"><span class="sn-g"><b>' + rs(x.a) + '</b> · ' + esc(tr(x.t)) + '<small>' + s[0] + ' ' + esc(tr(s[1])) + (x.named ? '' : ' · ' + esc(tr('without your name'))) + '</small></span>' +
        (x.s === 'received' ? '' : x.src ? '<button type="button" class="link small" data-sponsor="ungive" data-id="' + esc(x.id) + '">' + esc(tr('I want the money after all')) + '</button>' : '<button type="button" class="link small" data-sponsor="shot" data-id="' + esc(x.id) + '">📎 ' + esc(tr(x.shot ? 'Change the screenshot' : 'Add the payment screenshot')) + '</button><button type="button" class="link small" data-sponsor="cancel" data-id="' + esc(x.id) + '">' + esc(tr('I did not pay')) + '</button>') + '</div>';
    }).join('') + '</div>';
  }
  function money(i) {
    if (!i.inn && !i.used) return '';
    var left = i.inn - i.used, who = i.names.map(person).filter(String);
    return '<div class="sn-box"><b>' + esc(tr('Where the money goes')) + '</b><div class="sn-sum"><span><small>' + esc(tr('Came in')) + '</small><b>' + rs(i.inn) + '</b></span><span><small>' + esc(tr('Used')) + '</small><b>' + rs(i.used) + '</b></span><span><small>' + esc(tr(left < 0 ? 'Added by the admin' : 'Left')) + '</small><b>' + rs(Math.abs(left)) + '</b></span></div>' +
      (i.out.length ? '<details><summary>' + esc(tr('What it was used for')) + '</summary>' + i.out.map(function (x) { return '<div class="sn-row"><span class="sn-g">' + esc(x.t) + '<small>' + esc(B().fmtDate ? B().fmtDate(x.at.slice(0, 10)) : x.at.slice(0, 10)) + '</small></span><b>' + rs(x.a) + '</b></div>'; }).join('') + '</details>' : '') +
      (who.length || i.unnamed ? '<p class="small">💚 ' + esc(tr('Thank you')) + ': ' + esc(who.concat(i.unnamed ? [tr('relatives who want to stay unnamed')] : []).join(', ')) + '</p>' : '') + '</div>';
  }
  function open() {
    css(); asked(); if (B().navAs) B().navAs('sponsor', function () { open(); });
    B().openSheet('<div class="no-tr sn"><h2 style="margin:0 36px 6px 0">🎁 ' + esc(tr('Sponsor the family')) + '</h2>' + (window.RMShow ? window.RMShow.steps([['gift', 'You give'], ['share', 'The family enjoys'], ['account', 'You see where it went']]) : /* RM_SHOW */ '<p style="margin:0 0 10px">' + esc(tr('Your money is used to help, entertain and grow our family. The admin pays the winners and writes down here what was used.')) + '</p>') +
      (B().isAdmin() ? '<button type="button" class="btn light sn-wide" data-sponsor="admin">⚙️ Check payments (admin)</button>' : '') + '<div id="snBody">' + body() + '</div><div class="error small" id="snErr" role="alert"></div></div>');
    load().catch(function (e) { var x = $('#snErr'), b = $('#snBody'); if (x) x.textContent = msg(e); if (b && !info()) b.innerHTML = ''; });
  }

  /* ------------------------------ amount, then payment ------------------------------ */
  function choose(id) {
    if (!me()) { var go = function () { load().then(function () { if (act(id)) choose(id); else open(); }).catch(function (e) { B().toast(msg(e), true); }); }, t = 'Log in once, so the admin knows who is sponsoring.'; if (B().openLogin) B().openLogin({ then: go, msg: tr(t) }); else B().ensureMember(go, t); return; }
    var a = act(id); if (!a) { open(); return; }
    var l = [50, 100, 250, 500, 1000]; if (a.a && l.indexOf(a.a) === -1) { l.push(a.a); l.sort(function (x, y) { return x - y; }); }
    B().openSheet('<div class="no-tr sn" id="snAmt"><h2 style="margin:0 36px 4px 0">' + esc(a.e + ' ' + tr(a.t)) + '</h2><p style="margin:0 0 8px">' + esc(tr(a.n)) + '</p><label for="snN"><b>' + esc(tr('How much would you like to give?')) + '</b></label><div class="sn-chips">' +
      l.map(function (n) { return '<button type="button" class="sn-chip" data-n="' + n + '" aria-pressed="false">' + rs(n) + '</button>'; }).join('') + '</div><div class="sn-in"><span>₹</span><input id="snN" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="' + esc(tr('or type an amount')) + '"></div>' +
      (window.RMShow ? '<p class="small">🎁 ' + esc(tr('It is a gift and is not given back. Only for 18 and above.')) + '</p>' : '') /* RM_SHOW */ + '<div class="error small" id="snErr" role="alert"></div><button type="button" class="btn ok sn-wide" id="snGo">' + esc(tr('Continue')) + '</button><button type="button" class="link" style="min-height:44px" data-sponsor="share" data-id="' + esc(id) + '">📲 ' + esc(tr('Share this activity')) + '</button></div>');
    var inp = $('#snN'), mark = function () { $$('.sn-chip').forEach(function (c) { var y = c.getAttribute('data-n') === inp.value; c.classList.toggle('on', y); c.setAttribute('aria-pressed', y); }); };
    $('#snAmt').onclick = function (e) { var c = e.target.closest('.sn-chip'); if (c) { inp.value = c.getAttribute('data-n'); mark(); $('#snErr').textContent = ''; } };
    inp.oninput = function () { inp.value = inp.value.replace(/\D/g, ''); mark(); };
    inp.onkeydown = function (e) { if (e.key === 'Enter' && !e.isComposing) $('#snGo').click(); };
    $('#snGo').onclick = function () {
      var n = parseInt(inp.value, 10) || 0; if (n < 10 || n > 100000) { $('#snErr').textContent = tr('Please choose or type an amount from ₹10 to ₹1,00,000.'); return; }
      start(id, n);
    };
  }
  function start(id, n, keep) {
    B().busy(true, tr('One moment…'));
    api('sponsorStart', { activity: id, amount: n }).then(function (d) {
      var c = 'SP' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36);
      put({ pay: { me: me(), id: id, a: n, at: Date.now(), c: (keep && keep.c) || c } }); paint(); pay(d);
    }).catch(function (e) { var x = $('#snErr'); if (x) x.textContent = msg(e); else B().toast(msg(e), true); }).then(function () { B().busy(false); });
  }
  function upiLink(d) { return 'upi://pay?pa=' + d.upi + '&pn=' + encodeURIComponent(d.name) + '&am=' + d.amount + '&cu=INR&tn=' + encodeURIComponent(B().brand().replace(/[^\w ]/g, '').slice(0, 20) + ' family gift'); }
  /* ------------------------------ the payment screenshot ------------------------------ */
  var SH = { key: '', data: '' }; // kept only while the page is open, for this one payment
  function shotNow() { var p = get().pay; return p && SH.key === p.c ? SH.data : ''; }
  function shotHtml() {
    var s = shotNow();
    return (s ? '<div class="sn-shot"><img src="' + s + '" alt=""><b>' + esc(tr('Screenshot added ✓')) + '</b></div>' : '') + '<button type="button" class="btn light sn-wide sn-add" data-sponsor="shot">📎 ' + esc(tr(s ? 'Change the screenshot' : 'Add the payment screenshot')) + '</button><small>🔒 ' + esc(tr('Only the admin sees it. It helps to find your payment.')) + '</small>';
  }
  /** id = a payment that was sent already; '' = the one on the screen now. */
  function shot(id) {
    var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none'; document.body.appendChild(i);
    i.onchange = function () {
      var f = i.files[0]; i.remove(); if (!f) return;
      var bad = function () { B().toast(tr('The picture could not be read. Please choose a screenshot (JPG or PNG).'), true); };
      B().busy(true, tr('One moment…'));
      B().shrinkImage(f, 1500, 0.8).then(function (d) {
        if (!id) { SH = { key: (get().pay || {}).c || '', data: d }; var h = $('#snShot'), e = $('#snErr'); if (h) h.innerHTML = shotHtml(); if (e) e.innerHTML = ''; return; }
        return api('sponsorShot', { id: id, shot: d }).then(function (r) { take(r); paint(); B().toast(tr('Screenshot added ✓')); }, function (e) { B().toast(msg(e), true); });
      }, bad).then(function () { B().busy(false); });
    };
    i.click(); setTimeout(function () { if (!i.files.length) window.addEventListener('focus', function () { setTimeout(function () { if (i.isConnected && !i.files.length) i.remove(); }, 60000); }, { once: true }); }, 500);
  }
  function pay(d) {
    var a = act(d.activity) || { e: '🎁', t: '' }, phone = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), step = function (n, h) { return '<li><span class="sn-no">' + n + '</span><div class="sn-g">' + h + '</div></li>'; };
    var qr = '<div class="sn-qr"><canvas id="snQr" role="img" aria-label="QR"></canvas></div>';
    var manual = '<ol class="sn-steps">' + step(1, '<b>' + esc(tr('Copy this UPI ID')) + '</b><div class="sn-upi"><b>' + esc(d.upi) + '</b><button type="button" class="btn ok small" data-sponsor="copy" data-v="' + esc(d.upi) + '">📋 ' + esc(tr('Copy')) + '</button></div>') +
      step(2, '<b>' + esc(tr('Open Google Pay, PhonePe or Paytm')) + '</b><small>' + esc(tr('Choose "Pay to UPI ID" and paste it there.')) + '</small>') + step(3, '<b>' + esc(tf('Pay {a}', { a: rs(d.amount) })) + '</b><small>' + esc(tf('Check the name first. It should be {n}.', { n: d.name }) + ' ' + tr('Take a screenshot when it is paid.')) + '</small>') + step(4, '<b>' + esc(tr('Come back here and tell us')) + '</b>') + '</ol>';
    var scan = '<p style="margin:6px 0">' + esc(tr('Scan this with the payment app on another phone.')) + '</p>' + qr + (phone && d.amount <= 2000 ? '<button type="button" class="btn light sn-wide" data-sponsor="saveqr">⬇️ ' + esc(tr('Save this picture')) + '</button><p class="small muted">' + esc(tr('Or save it, then in your payment app tap Scan and choose the picture.')) + '</p>' : '');
    B().openSheet('<div class="no-tr sn" id="snPay"><h2 style="margin:0 36px 4px 0">' + rs(d.amount) + '</h2><p style="margin:0 0 8px">' + esc(a.e + ' ' + tr(a.t)) + '</p>' +
      (phone ? manual + '<details class="sn-box"><summary>' + esc(tr('Pay with a QR code instead')) + '</summary>' + scan + '</details>' : scan + '<details class="sn-box"><summary>' + esc(tr('Pay with the UPI ID instead')) + '</summary>' + manual + '</details>') +
      '<div class="sn-box ok"><b>' + esc(tr('Have you paid?')) + '</b><div id="snShot">' + shotHtml() + '</div><button type="button" class="btn ok sn-wide" data-sponsor="paid" data-named="2">✅ ' + esc(tr('Yes, show my name and the amount')) + '</button><button type="button" class="btn light sn-wide" data-sponsor="paid" data-named="1">✅ ' + esc(tr('Yes, show only my name')) + '</button><button type="button" class="btn light sn-wide" data-sponsor="paid" data-named="0">✅ ' + esc(tr('Yes, but do not show my name')) + '</button>' +
      '<small>' + esc(tr('The admin always sees who paid. Relatives see it only after the admin has received the money.')) + '</small></div><div class="error small" id="snErr" role="alert"></div><button type="button" class="link" data-sponsor="nopay">' + esc(tr('I do not want to pay now')) + '</button></div>');
    draw($('#snQr'), upiLink(d), phone ? 5 : 6);
  }
  function paid(named, without) {
    var p = get().pay; if (!p || p.me !== me()) { open(); return; }
    if (!shotNow() && !without) {
      var x = $('#snErr'); x.innerHTML = esc(tr('Please add the payment screenshot first.')) + '<br><button type="button" class="link" style="min-height:44px" data-sponsor="paid" data-named="' + named + '" data-without="1">' + esc(tr('I have no screenshot, send without it')) + '</button>';
      x.scrollIntoView({ block: 'center' }); var a = $('.sn-add'); if (a) a.classList.add('need'); return;
    }
    B().busy(true, tr('Saving…'));
    api('sponsorPaid', { id: p.c, activity: p.id, amount: p.a, named: named ? 1 : 0, amt: named === 2 ? 1 : 0, shot: shotNow() || undefined }).then(function (d) {
      put({ pay: null }); SH = { key: '', data: '' }; take(d); paint();
      B().openSheet('<div class="no-tr sn" style="text-align:center;padding-top:14px"><div style="font-size:56px">💚</div><h2>' + esc(tr('Thank you!')) + '</h2><p>' + esc(tf('The admin now checks that {a} has arrived.', { a: rs(p.a) }) + ' ' + tr(named === 2 ? 'After that a card shows your name and the amount to relatives.' : named ? 'After that your name is shown with this activity.' : 'Your name will not be shown to relatives.')) + '</p><button type="button" class="btn ok sn-wide" data-sponsor="open">' + esc(tr('OK')) + '</button></div>');
    }).catch(function (e) { var x = $('#snErr'); if (x) x.textContent = msg(e); }).then(function () { B().busy(false); });
  }
  function cancel(id) {
    B().busy(true, tr('Saving…'));
    api('sponsorCancel', { id: id }).then(function (d) { take(d); paint(); again(); B().toast(tr('Removed.')); }).catch(function (e) { B().toast(msg(e), true); load().catch(function () { /* shown already */ }); }).then(function () { B().busy(false); });
  }
  /* ------------------------------ the direct link: ...#sponsor or ...#sponsor=top ------------------------------ */
  function url(id) { return location.origin + location.pathname + '#sponsor' + (id ? '=' + id : '') + '&l=' + (B().lang() || 'en'); }
  function share(id) {
    var a = id && act(id);
    B().waShare('🎁 *' + tr('Sponsor the family') + '*' + (a ? '\n' + a.e + ' ' + tr(a.t) + (a.n ? ': ' + tr(a.n) : '') : '') + '\n\n' + tr('Would you like to sponsor a family activity? It helps, entertains and grows our family. Any amount, only if you wish. For 18 and above.') + '\n\n👉 ' + tr('Open the sponsor page') + ': ' + url(a ? id : ''));
  }
  /** Opened from the link. Visitors see the activities first and log in when they choose one. */
  function link() { var m = location.hash.match(/^#sponsor(?:=([\w-]+))?(?=&|$)/); if (!m) return; D.want = { id: m[1] || '', at: Date.now() }; window.RM_SPONSOR_LINK = true; }
  function goLink() {
    var w = D.want; if (B().playing() || (D.run && Date.now() - w.at < 20000)) return;
    D.want = null; if (/^#sponsor/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
    if (w.id === 'mywin' && window.RMSpin && window.RMSpin.earnings) { load().catch(function () { /* the list opens anyway */ }); window.RMSpin.earnings(); return; } // RM_GIFTBACK
    open();
    if (w.id && me()) load().then(function () { if (act(w.id) && $('#snBody')) choose(w.id); }, function () { /* open() shows why */ });
  }
  function copy(v, say) {
    var ok = function () { B().toast(tr(say || 'Copied. Now open your payment app.')); }, hand = function () {
      var t = document.createElement('textarea'); t.value = v; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); var y = false; try { y = document.execCommand('copy'); } catch (e) { /* not allowed */ } t.remove();
      if (y) ok(); else if (say) window.prompt(tr('Copy the link'), v); else B().toast(tr('Please press long on the UPI ID to copy it.'), true);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(ok, hand); else hand();
  }
  function saveQr() {
    var c = $('#snQr'); if (!c) return;
    c.toBlob(function (b) {
      var f = window.File ? new File([b], 'family-gift-qr.png', { type: 'image/png' }) : null, dl = function () { var a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = 'family-gift-qr.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); B().toast(tr('The picture is saved.')); };
      if (f && /iP(hone|ad|od)/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(function () { /* closed */ }); else dl(); // iPhone: only the share window can put it into Photos
    });
  }

  /* ------------------------------ QR code (byte mode, level M, versions 1 to 10) ------------------------------ */
  function qrMake(text) {
    var EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BL = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5], AL = [0, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
    var data = Array.prototype.map.call(unescape(encodeURIComponent(text)), function (c) { return c.charCodeAt(0); }), raw = function (v) { var r = (16 * v + 128) * v + 64, n; if (v > 1) { n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v > 6) r -= 36; } return Math.floor(r / 8); };
    var v = 1, cap; for (; v <= 10; v++) { cap = raw(v) - EC[v] * BL[v]; if (data.length + (v > 9 ? 3 : 2) <= cap) break; } if (v > 10) throw new Error('too long');
    var bits = [], add = function (x, n) { for (var i = n - 1; i >= 0; i--) bits.push(x >>> i & 1); }; add(4, 4); add(data.length, v > 9 ? 16 : 8); data.forEach(function (x) { add(x, 8); });
    add(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    var cw = []; for (var i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (var pd = 236; cw.length < cap; pd ^= 236 ^ 17) cw.push(pd);
    // Reed-Solomon
    var mul = function (x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = z << 1 ^ (z >>> 7) * 285; z ^= (y >>> i & 1) * x; } return z; }, gen = [], root = 1, dg = EC[v]; for (i = 0; i < dg; i++) gen.push(i === dg - 1 ? 1 : 0);
    for (i = 0; i < dg; i++) { for (var j = 0; j < dg; j++) { gen[j] = mul(gen[j], root); if (j + 1 < dg) gen[j] ^= gen[j + 1]; } root = mul(root, 2); }
    var nb = BL[v], total = raw(v), short = nb - total % nb, len = Math.floor(total / nb), blocks = [], k = 0;
    for (i = 0; i < nb; i++) { var d = cw.slice(k, k + len - dg + (i < short ? 0 : 1)); k += d.length; var r = gen.map(function () { return 0; }); d.forEach(function (b) { var f = b ^ r.shift(); r.push(0); gen.forEach(function (g, q) { r[q] ^= mul(g, f); }); }); blocks.push({ d: d, r: r }); }
    var all = []; for (i = 0; i <= len - dg; i++) blocks.forEach(function (b) { if (i < b.d.length) all.push(b.d[i]); }); for (i = 0; i < dg; i++) blocks.forEach(function (b) { all.push(b.r[i]); });
    // the picture
    var n = v * 4 + 17, M = [], F = []; for (i = 0; i < n; i++) { M.push(new Array(n).fill(0)); F.push(new Array(n).fill(0)); }
    var set = function (x, y, b) { if (x >= 0 && y >= 0 && x < n && y < n) { M[y][x] = b ? 1 : 0; F[y][x] = 1; } };
    for (i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(function (c) { for (var y = -4; y <= 4; y++) for (var x = -4; x <= 4; x++) { var q = Math.max(Math.abs(x), Math.abs(y)); set(c[0] + x, c[1] + y, q !== 2 && q !== 4); } });
    var al = AL[v], la = al.length - 1; al.forEach(function (cx, a) { al.forEach(function (cy, b) { if ((a === 0 && b === 0) || (a === 0 && b === la) || (a === la && b === 0)) return; for (var y = -2; y <= 2; y++) for (var x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }); });
    var format = function (mask) {
      var f = mask, rem = f, i; for (i = 0; i < 10; i++) rem = rem << 1 ^ (rem >>> 9) * 0x537; var b = (f << 10 | rem) ^ 0x5412, g = function (i) { return b >>> i & 1; };
      for (i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (i = 9; i < 15; i++) set(14 - i, 8, g(i));
      for (i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1);
    }; format(0);
    if (v > 6) { var rm = v; for (i = 0; i < 12; i++) rm = rm << 1 ^ (rm >>> 11) * 0x1F25; var vb = v << 12 | rm; for (i = 0; i < 18; i++) { var p = n - 11 + i % 3, q = Math.floor(i / 3); set(p, q, vb >>> i & 1); set(q, p, vb >>> i & 1); } }
    var bi = 0; for (var right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (var vt = 0; vt < n; vt++) for (j = 0; j < 2; j++) { var x = right - j, y = (right + 1 & 2) === 0 ? n - 1 - vt : vt; if (!F[y][x] && bi < all.length * 8) { M[y][x] = all[bi >>> 3] >>> 7 - (bi & 7) & 1; bi++; } } }
    var MK = [function (x, y) { return (x + y) % 2; }, function (x, y) { return y % 2; }, function (x) { return x % 3; }, function (x, y) { return (x + y) % 3; }, function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2; }], best = null;
    MK.forEach(function (f, m) { // the mask with the fewest long runs and the most even black and white
      format(m); var T = M.map(function (row, y) { return row.map(function (c, x) { return F[y][x] ? c : c ^ (f(x, y) === 0 ? 1 : 0); }); }), s = 0, dark = 0;
      for (var y = 0; y < n; y++) for (var t = 0; t < 2; t++) { var run = 0, last = -1; for (var x = 0; x < n; x++) { var c = t ? T[x][y] : T[y][x]; if (!t) dark += c; if (c === last) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { last = c; run = 1; } } }
      s += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10; if (!best || s < best.s) best = { s: s, T: T };
    });
    return best.T;
  }
  function draw(c, text, px) {
    if (!c) return;
    var q = qrMake(text), n = q.length, z = px * 2; c.width = c.height = (n + 8) * z; c.style.width = c.style.height = (n + 8) * px + 'px';
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; q.forEach(function (r, y) { r.forEach(function (b, x) { if (b) g.fillRect((x + 4) * z, (y + 4) * z, z, z); }); });
  }

  /* ------------------------------ admin (English, like the other admin pages) ------------------------------ */
  function adminTools() {
    css(); var a = $('#pwPanel'); if (!a) return; var box = $('#snAdmin');
    if (!box) { box = document.createElement('div'); box.id = 'snAdmin'; box.className = 'panel'; a.parentNode.insertBefore(box, a); }
    var T = '<h3>🎁 <span>Sponsor the family</span></h3>'; box.innerHTML = T + '<div class="no-tr sn"><div class="error small" id="snErr" role="alert"></div><div id="snAd"><div class="spin"></div></div></div>'; // RM_UX10: the whole tool is a page
    B().api('sponsorAdminGet', {}).then(adminPaint).catch(function (e) { $('#snAd').innerHTML = ''; $('#snErr').textContent = msg(e); });
  }
  function waiting(d) { return d.list.filter(function (x) { return x.s === 'said'; }).length; }
  function day(x) { return esc(B().fmtDate ? B().fmtDate(x.slice(0, 10)) : x.slice(0, 10)); }
  function acts(sel) { return A.acts.filter(function (a) { return !a.off; }).map(function (a) { return '<option value="' + esc(a.id) + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.e + ' ' + a.t) + '</option>'; }).join(''); }
  function admin() {
    B().adminPage('sponsor');
  }
  function adminPaint(d) {
    A = d; var h = $('#snAd'); if (!h) return; var open = $$('details[open]', h).map(function (x) { return x.id; });
    var w = d.list.filter(function (x) { return x.s === 'said'; }), rest = d.list.filter(function (x) { return x.s !== 'said'; }), det = function (id, t, b) { return '<details class="sn-box" id="' + id + '"' + (open.indexOf(id) !== -1 ? ' open' : '') + '><summary>' + t + '</summary>' + b + '</details>'; };
    h.innerHTML = '<div class="sn-sum"><span><small>Came in</small><b>' + rs(d.inn) + '</b></span><span><small>Used</small><b>' + rs(d.used) + '</b></span><span><small>' + (d.inn < d.used ? 'Paid by you' : 'Left') + '</small><b>' + rs(Math.abs(d.inn - d.used)) + '</b></span></div>' +
      '<h3>To check (' + w.length + ')</h3><p class="small muted">Look in your bank or payment app first; a screenshot can be old or changed. Nobody is thanked before you tap "Money received".</p>' + (w.length ? w.map(function (x) {
        if (x.src) return '<div class="sn-box ok" data-row="' + esc(x.id) + '"><b>💚 ' + esc(x.who) + '</b> gives ' + (x.pz > x.a ? 'a part of ' : '') + 'the prize to the family<br><b>' + rs(x.a) + '</b>' + (x.pz > x.a ? ' of ' + rs(x.pz) : '') + ' · ' + ({ spin: 'Lucky wheel', card: 'Scratch card', prize: 'Countdown prize' }[x.src] || 'Prize') + '<small>For: ' + esc(x.t) + '</small><small>' + day(x.at) + (x.amt ? ' · name and amount may be shown' : x.named ? ' · may be named, amount stays private' : ' · wants to stay unnamed') + '</small><div class="sn-pay">' + (x.pz > x.a ? 'Pay them only ' + rs(x.pz - x.a) + '. Keep ' + rs(x.a) + ' for the family.' : 'Do not pay this prize. Keep the full ' + rs(x.a) + ' for the family.') + '</div><small>If you have paid the whole prize already, tap "Do not keep it".</small><div class="sn-btns"><button type="button" class="btn ok small" data-sna="keep">✅ Keep it for the family</button><button type="button" class="btn light small" data-sna="notfound">Do not keep it</button></div></div>'; // RM_GIFT
        return '<div class="sn-box warn" data-row="' + esc(x.id) + '"><b>' + esc(x.who) + '</b> · ' + esc(x.t) + '<small>' + day(x.at) + (x.amt ? ' · name and amount may be shown' : x.named ? ' · may be named, amount stays private' : ' · wants to stay unnamed') + '</small>' + (x.shot ? '<button type="button" class="btn light small" data-sna="shot" data-id="' + esc(x.id) + '">🖼️ See the screenshot</button><div class="sn-full"></div>' : '<small>No screenshot was added.</small>') + '<div class="sn-in"><span>₹</span><input inputmode="numeric" value="' + x.a + '" aria-label="Amount received"></div><div class="sn-btns"><button type="button" class="btn ok small" data-sna="received">✅ Money received</button><button type="button" class="btn light small" data-sna="notfound">Not found</button>' + (B().adminAsk ? '<button type="button" class="btn light small" data-sna="ask">💬 Ask</button>' : '') /* RM_ADM_ASK */ + '</div></div>';
      }).join('') : '<p class="small">✅ Nothing to check.</p>') +
      det('snA1', '💸 Write down what was used', '<form data-snf="spend"><label>What for? (relatives can read this)</label><input name="title" maxlength="100" placeholder="e.g. Topper of the week prize"><label>Amount ₹</label><input name="amount" inputmode="numeric"><div class="actions"><button class="btn small ok">Save</button></div></form>' + d.out.map(function (x) { return '<div class="sn-row"><span class="sn-g">' + esc(x.t) + '<small>' + day(x.at) + '</small></span><b>' + rs(x.a) + '</b><button type="button" class="link small" data-sna="unspend" data-id="' + esc(x.id) + '">Remove</button></div>'; }).join('')) +
      det('snA2', '➕ Add money that came another way', '<form data-snf="add"><label>Who gave it?</label><input name="name" maxlength="60"><label>Amount ₹</label><input name="amount" inputmode="numeric"><label>For which activity?</label><select name="activity">' + acts() + '</select><label class="sn-ck"><input type="checkbox" name="named"> They agreed that relatives see their name</label><label class="sn-ck"><input type="checkbox" name="amt"> and the amount (the card says "Name sponsored ₹500")</label><div class="actions"><button class="btn small ok">Save</button></div></form>') +
      det('snA3', '📋 Activities (' + d.acts.length + ')', d.acts.map(function (a) { return '<div class="sn-row"><span class="sn-ic">' + esc(a.e) + '</span><span class="sn-g"><b>' + esc(a.t) + '</b><small>' + (a.off ? 'Hidden' : a.a ? rs(a.a) : 'Any amount') + '</small></span><button type="button" class="link small" data-sna="edit" data-id="' + esc(a.id) + '">Change</button></div>'; }).join('') + '<button type="button" class="btn small light" data-sna="edit" data-id="">＋ Add an activity</button><div id="snEd"></div>') +
      det('snA4', '🧾 All gifts', rest.length ? rest.map(function (x) { return '<div class="sn-row"><span class="sn-g"><b>' + esc(x.who) + '</b> · ' + rs(x.a) + ' · ' + esc(x.t) + '<small>' + (x.s === 'received' ? (x.src ? '💚 Prize kept for the family' : '✅ Received') : '❓ Not found') + ' · ' + day(x.at) + (x.named ? '' : ' · unnamed') + '</small>' + (x.named && x.amt != null && x.s === 'received' ? '<button type="button" class="link small" data-sna="amt" data-v="' + (x.amt ? 0 : 1) + '" data-id="' + esc(x.id) + '">' + (x.amt ? 'Hide the amount from relatives' : 'Show the amount too (ask them first)') + '</button> ' : '') + (x.shot ? '<button type="button" class="link small" data-sna="shot" data-id="' + esc(x.id) + '">🖼️ See the screenshot</button><span class="sn-full"></span>' : '') + '</span><button type="button" class="link small" data-sna="undo" data-id="' + esc(x.id) + '">Check again</button></div>'; }).join('') : '<p class="small">None yet.</p>') +
      det('snA5', '🔧 UPI ID and settings', '<form data-snf="set"><label>Ask relatives to sponsor</label><select name="on"><option value="YES">YES</option><option value="NO"' + (d.on ? '' : ' selected') + '>NO</option></select><label>UPI ID that gets the money</label><input name="upi" value="' + esc(d.upi) + '" autocapitalize="off" autocomplete="off" spellcheck="false"><label>Name relatives should see in their payment app</label><input name="name" maxlength="40" value="' + esc(d.name) + '"><label>Show "Sponsored by" for how many days?</label><input name="days" inputmode="numeric" value="' + d.days + '"><div class="actions"><button class="btn small ok">Save</button></div></form>');
    h.onclick = adminTap; h.onsubmit = adminForm;
  }
  function adminDo(action, o, done) {
    $('#snErr').textContent = ''; B().busy(true, tr('Saving…'));
    return B().api(action, o).then(function (d) { adminPaint(d); B().toast(done || tr('Saved ✓')); load().catch(function () { /* later */ }); }).catch(function (e) { var x = $('#snErr'); if (x) { x.textContent = msg(e); x.scrollIntoView({ block: 'center' }); } }).then(function () { B().busy(false); });
  }
  function adminTap(e) {
    var b = e.target.closest('[data-sna]'); if (!b) return; var k = b.getAttribute('data-sna'), id = b.getAttribute('data-id'), r = b.closest('[data-row]');
    if (k === 'received') adminDo('sponsorAdminCheck', { id: r.getAttribute('data-row'), status: k, amount: $('input', r).value }); else if (k === 'notfound') adminDo('sponsorAdminCheck', { id: r.getAttribute('data-row'), status: k });
    else if (k === 'keep') adminDo('sponsorAdminCheck', { id: r.getAttribute('data-row'), status: 'received' }, 'Kept for the family ✓');
    else if (k === 'amt') adminDo('sponsorAdminCheck', { id: id, amt: +b.getAttribute('data-v') });
    else if (k === 'ask') { B().busy(true, 'Opening…'); B().api('adminWho', { id: r.getAttribute('data-row') }).then(function (w) { B().adminAsk({ name: w.name || $('b', r).textContent, pid: w.id, about: '', qs: ['pay'] }); }).catch(function (er) { $('#snErr').textContent = /Unknown action/.test(er.message) ? 'Deploy the latest Apps Script (New version) first.' : msg(er); }).then(function () { B().busy(false); }); }
    else if (k === 'shot') {
      var full = b.nextElementSibling; if (full.firstChild) { full.innerHTML = ''; return; }
      full.textContent = 'Loading…'; B().api('sponsorAdminShot', { id: id }).then(function (d) { full.innerHTML = '<img alt="Payment screenshot" src="' + esc(d.data) + '">'; }).catch(function (er) { full.textContent = msg(er); });
    }
    else if (k === 'undo') adminDo('sponsorAdminCheck', { id: id, status: 'said' }); else if (k === 'unspend') { if (B().confirmInline(b, 'Tap again to remove')) adminDo('sponsorAdminSpend', { remove: id }); }
    else if (k === 'delact') { if (B().confirmInline(b, 'Tap again to remove')) adminDo('sponsorAdminActivity', { item: { id: id, status: 'deleted' } }); }
    else if (k === 'edit') {
      var a = A.acts.filter(function (x) { return x.id === id; })[0] || { id: '', g: 'fun', e: '🎁', t: '', n: '', a: '', card: '' }, opt = function (l, v) { return l.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === v ? ' selected' : '') + '>' + x[1] + '</option>'; }).join(''); };
      $('#snEd').innerHTML = '<form data-snf="act" class="sn-box"><input type="hidden" name="id" value="' + esc(a.id) + '"><label>Name</label><input name="t" maxlength="60" value="' + esc(a.t) + '"><label>What is it for?</label><input name="n" maxlength="120" value="' + esc(a.n) + '"><label>Emoji</label><input name="e" maxlength="8" value="' + esc(a.e) + '"><label>Amount ₹ (empty = any)</label><input name="a" inputmode="numeric" value="' + (a.a || '') + '">' +
        '<label>Group</label><select name="g">' + opt([['help', 'Help'], ['fun', 'Entertain'], ['grow', 'Grow']], a.g) + '</select><label>Card that says "Sponsored by"</label><select name="card">' + opt([['', 'None'], ['game', 'Family game'], ['top', 'Leaderboard'], ['prize', 'Countdown prize'], ['story', 'Tell a story'], ['spin', 'Lucky wheel']], a.card) + '</select>' +
        '<label class="sn-ck"><input type="checkbox" name="off"' + (a.off ? ' checked' : '') + '> Hide it</label><p class="small muted">Your own words are shown as you type them, in every language.</p><div class="actions"><button class="btn small ok">Save</button>' + (a.id ? '<button type="button" class="btn small light" data-sna="delact" data-id="' + esc(a.id) + '">🗑️ Remove</button>' : '') + '</div></form>';
      $('#snEd').scrollIntoView({ block: 'nearest' });
    }
  }
  function adminForm(e) {
    e.preventDefault(); var f = e.target, k = f.getAttribute('data-snf'), v = function (n) { return f.elements[n].value.trim(); };
    if (k === 'spend') adminDo('sponsorAdminSpend', { title: v('title'), amount: v('amount') }); else if (k === 'add') adminDo('sponsorAdminAdd', { name: v('name'), amount: v('amount'), activity: v('activity'), named: f.elements.named.checked || f.elements.amt.checked ? 1 : 0, amt: f.elements.amt.checked ? 1 : 0 });
    else if (k === 'act') adminDo('sponsorAdminActivity', { item: { id: v('id'), t: v('t'), n: v('n'), e: v('e'), a: v('a'), g: v('g'), card: v('card'), off: f.elements.off.checked ? 1 : 0 } });
    else if (k === 'set') adminDo('sponsorAdminSave', { on: v('on'), upi: v('upi'), name: v('name'), days: v('days') });
  }

  /* ------------------------------ taps and background ------------------------------ */
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-sponsor]'); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    var k = t.getAttribute('data-sponsor'), p = get().pay;
    if (k === 'give') { var gb = t.closest('.sn-give'); giveOpen({ k: gb.getAttribute('data-give'), ids: gb.getAttribute('data-ids'), a: +gb.getAttribute('data-a'), phone: gb.getAttribute('data-phone') || '' }); return; }
    if (k === 'back') { back(); return; } if (k === 'askwin') { askWinners(); return; } if (k === 'mywin') { window.RMSpin.earnings(); return; }
    if (k === 'noback') { put({ back: Date.now() + 30 * DAY }); gives(); if ($('#snGive')) B().closeSheet(); return; }
    if (k === 'gave') { gave(+t.getAttribute('data-named')); return; } if (k === 'keep') { B().closeSheet(); return; }
    if (k === 'ungive') { if (B().confirmInline(t, tr('Tap again to get the money'))) cancel(t.getAttribute('data-id')); return; }
    if (k === 'open') open(); else if (k === 'act') choose(t.getAttribute('data-id')); else if (k === 'admin') { if (B().isAdmin()) admin(); }
    else if (k === 'copy') copy(t.getAttribute('data-v')); else if (k === 'saveqr') saveQr(); else if (k === 'share') share(t.getAttribute('data-id') || ''); else if (k === 'link') copy(url(''), 'The link is copied.'); else if (k === 'paid') paid(+t.getAttribute('data-named'), t.hasAttribute('data-without')); else if (k === 'shot') shot(t.getAttribute('data-id') || '');
    else if (k === 'again') { if (p) start(p.id, p.a, p); } else if (k === 'nopay') { put({ pay: null }); paint(); if ($('#snPay')) open(); }
    else if (k === 'cancel') { if (B().confirmInline(t, tr('Tap again if you did not pay'))) cancel(t.getAttribute('data-id')); } else if (k === 'hide') { put({ hide: Date.now() + 30 * DAY, asked: Date.now() }); paint(); }
  }, true);
  function tick() {
    var b = B(); if (!b || !b.ready()) return;
    if (!D.words) { D.words = true; b.addWords(WORDS); watch(); }
    if (D.want) goLink();
    if (document.hidden || D.run || Date.now() - D.at < (D.me !== me() ? 8000 : D.old ? 36e5 : 6e5)) return;
    load().catch(function () { /* next time */ });
  }
  /** Cards are drawn again and again by the other files: put the sponsor's name back before the eye sees it missing. */
  function watch() { if (window.MutationObserver) new MutationObserver(function () { if (D.info && D.info.on && !D.raf) D.raf = requestAnimationFrame(function () { D.raf = 0; names(); }); }).observe(document.body, { childList: true, subtree: true }); }
  window.addEventListener('hashchange', link); link();
  setTimeout(function () { setInterval(function () { try { tick(); } catch (e) { /* page still starting */ } }, 1000); }, D.want ? 0 : 3000);

  function css() {
    if ($('#snCss')) return; var s = document.createElement('style'); s.id = 'snCss';
    s.textContent = 'body:has(#sheet:not(.hidden) .sn) :is(.rk-pop,#chatPop,#spBanner,#rpAsk,.jn-nudge){display:none!important}' + // nothing may cover the payment steps; it comes back when this is closed
      '.sn-home{position:relative;display:flex;gap:12px;background:#f1f8ee;border:1px solid #cfe5c6;border-radius:16px;padding:12px 44px 12px 14px;margin:10px 0}.sn-home b{display:block;font-size:17px;line-height:1.3}.sn-home .sn-for{font-size:15px}.sn-home .sn-q{margin:8px 0 0;font-weight:700}.sn-home .sn-ty{margin-top:6px;color:#14532d}.sn-home .sn-ty b{display:inline;font-size:14px}.sn-g{flex:1;min-width:0;overflow-wrap:anywhere}.sn-g small,.sn-box>small{display:block;font-size:14px;line-height:1.4;color:var(--muted)}.sn-ic{flex:none;font-size:28px;line-height:1.2}' +
      '.sn-home.sn-pic{display:block;padding:0;overflow:hidden;background:#fffdf7}.sn-pic .sn-g{padding:12px 14px 14px}.sn-pic .sn-g>b{font-size:19px}.sn-pic .sn-x{right:6px;top:6px;border-radius:50%;background:rgba(255,255,255,.88);color:#33445a}.sn-art{display:block;width:100%;height:auto;background:#ffe9c7}.sn-pic .sn-cta{width:100%;min-height:50px;margin:4px 0 0;font-size:17px;line-height:1.25}@media (min-width:640px){.sn-home.sn-pic{display:grid;grid-template-columns:50% 1fr}.sn-art{height:100%}.sn-pic .sn-g{align-self:center;padding:14px 48px 14px 18px}}' +
      '.sn-up{opacity:0}.sn-up.u1{opacity:1;transform:translateY(-34px)}.sn-up.u3{opacity:1;transform:translateY(-58px)}.sn-lid{transform:translateY(-6px) rotate(-7deg)}@media (prefers-reduced-motion:no-preference){.sn-up{animation:snUp 3.6s ease-out infinite}.sn-up.u1{animation-delay:.7s}.sn-up.u2{animation-delay:1.4s}.sn-up.u3{animation-delay:2.1s}.sn-up.u4{animation-delay:2.8s}.sn-lid{transform-origin:-38px 0;animation:snLid 3.6s ease-in-out infinite}.sn-tree{transform-origin:112px 90px;animation:snSway 5s ease-in-out infinite}.sn-p1,.sn-p2,.sn-p3{animation:snHop 2.4s ease-in-out infinite}.sn-p2{animation-delay:.4s}.sn-p3{animation-duration:1.2s}}@keyframes snUp{0%{opacity:0;transform:translateY(10px)}15%{opacity:1}75%{opacity:1}100%{opacity:0;transform:translateY(-100px)}}@keyframes snLid{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(-16deg)}}@keyframes snSway{0%,100%{transform:rotate(-1.5deg)}50%{transform:rotate(1.5deg)}}@keyframes snHop{0%,100%{transform:none}50%{transform:translateY(-4px)}}' +
      '.sn-give:empty{display:none}.sn-give{margin-top:10px;padding:10px 12px;border:1px solid #cfe5c6;border-radius:14px;background:#f1f8ee;color:#14532d;text-align:left}.sn-give b{display:block;font-size:16px;line-height:1.35}.sn-give small,.rk-prize .sn-give small{display:block;font-size:14px;line-height:1.4;color:#33543f}.sn-give p{margin:0;font-weight:600}.sn-give .sn-later{display:block;margin:2px auto 0;min-height:44px}.sn-give .btn{width:100%;min-height:46px;margin-top:8px;white-space:normal}' +
      '.sn-shs{display:grid;gap:8px;margin:8px 0 14px}.sn-shs.need .sn-sh{border-color:#c0392b}.sn-sh{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 12px;border:1.5px solid #cfd8e3;border-radius:12px;background:#fff;color:#14213d;font-size:16px;cursor:pointer;margin:0}.sn-sh input{width:22px;height:22px;flex:none;margin:0}.sn-sh b{flex:none;min-width:56px;font-size:19px}.sn-sh span{flex:1;min-width:0;font-weight:600;overflow-wrap:anywhere}.sn-sh small{display:block;font-weight:400;font-size:14px;color:var(--muted)}.sn-sh:has(:checked){background:#d5f0e0;border-color:var(--ok)}.sn-pay{margin:8px 0;padding:8px 10px;border-radius:10px;background:#fff3cd;color:#4d3800;font-weight:700}#snFor{width:100%;min-height:48px;font-size:16px;margin:6px 0}' +
      '.sn-x{position:absolute;right:0;top:0;width:44px;height:44px;border:0;background:none;font-size:18px;color:var(--muted);cursor:pointer}.sn-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.sn-btns .btn{min-height:44px}.sn h3{margin:14px 0 4px}.sn-gr{font-weight:700;margin:12px 0 4px}' +
      '.sn-act{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;margin:6px 0;padding:10px 12px;border:1px solid var(--line);border-radius:14px;background:#fff;color:inherit;font:inherit;text-align:left;cursor:pointer}.sn-act b{display:block;font-size:16px;line-height:1.3}.sn-act i{font-style:normal;color:#11663a;white-space:nowrap}.sn-go{font-size:22px;color:var(--muted)}' +
      '.sn-by{font-size:14px;font-weight:600;color:#7a4b00!important;margin-top:4px;overflow-wrap:anywhere}.rk-prize:not(.done)>.sn-by{color:#ffe9a8!important}.sn-box{border:1px solid var(--line);border-radius:14px;padding:12px;margin:10px 0;background:#fff}.sn-box.warn{background:#fff8e6;border-color:#eed9a0}.sn-box.ok{background:#f1f8ee;border-color:#cfe5c6}.sn summary{min-height:32px;font-weight:600;cursor:pointer;line-height:32px}' +
      '.sn-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line)}.sn-row .link{min-height:44px;flex:none;max-width:45%}.sn-box>b+.sn-row{border-top:0}.sn-sum{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.sn-sum span{flex:1 1 80px;background:#f6f8fb;border-radius:10px;padding:8px;text-align:center}.sn-sum small{display:block;font-size:13px}.sn-sum b{font-size:18px}' +
      '.sn-chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.sn-chip{flex:1 0 80px;min-height:52px;border:1.5px solid #cfd8e3;border-radius:12px;background:#fff;color:inherit;font:inherit;font-size:18px;font-weight:600;cursor:pointer}.sn-chip.on{background:#d5f0e0;border-color:var(--ok)}.sn-in{display:flex;align-items:center;gap:8px;margin:8px 0}.sn-in span{font-size:20px;font-weight:700}.sn-in input{flex:1;min-width:0;font-size:18px;min-height:48px}' +
      '.sn-shot{display:flex;align-items:center;gap:10px;margin-top:8px}.sn-shot img{width:56px;height:80px;object-fit:cover;object-position:top;border:1px solid var(--line);border-radius:8px}.sn-add{border:2px dashed #9dc9ae!important}.sn-add.need{border-color:#c0392b!important}.sn-full img{display:block;width:100%;max-width:420px;margin:8px 0;border:1px solid var(--line);border-radius:10px}.sn-row.wrap{flex-wrap:wrap}.sn-row.wrap .sn-g{flex:1 1 100%}' +
      '.sn-wide{display:block;width:100%;min-height:50px;margin:8px 0;white-space:normal}.sn-steps{list-style:none;margin:8px 0;padding:0}.sn-steps li{display:flex;gap:10px;margin:0 0 12px}.sn-steps b{line-height:1.4}.sn-no{flex:none;width:28px;height:28px;border-radius:50%;background:var(--ok);color:#fff;font-weight:700;display:grid;place-items:center}' +
      '.sn-upi{display:flex;flex-wrap:wrap;align-items:center;gap:8px;border:2px dashed #9dc9ae;border-radius:12px;padding:8px 10px;margin-top:4px}.sn-upi b{flex:1 1 150px;font-size:17px;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all}.sn-upi .btn{min-height:44px}.sn-qr{text-align:center}.sn-qr canvas{max-width:100%;height:auto!important;aspect-ratio:1;border:1px solid var(--line);border-radius:12px}.sn-ck{display:flex;align-items:center;gap:10px;min-height:44px;font-size:15px}.sn-ck input{width:22px;height:22px;flex:none}';
    document.head.appendChild(s);
  }

  /* ------------------------------ words in Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) ------------------------------ */
  var WORDS = {
    'You received {a}. You can give a part of it back to make the family happy. Only if you wish.': ['നിങ്ങൾക്ക് {a} ലഭിച്ചു. കുടുംബത്തിന്റെ സന്തോഷത്തിനായി അതിൽ ഒരു ഭാഗം തിരികെ നൽകാം. ഇഷ്ടമെങ്കിൽ മാത്രം.', 'आपको {a} मिले। परिवार की खुशी के लिए आप इसका कुछ हिस्सा वापस दे सकते हैं। केवल आपकी इच्छा हो तो।', 'ನಿಮಗೆ {a} ಸಿಕ್ಕಿದೆ. ಕುಟುಂಬದ ಸಂತೋಷಕ್ಕಾಗಿ ಅದರ ಒಂದು ಭಾಗವನ್ನು ಮರಳಿ ಕೊಡಬಹುದು. ನಿಮಗೆ ಇಷ್ಟವಿದ್ದರೆ ಮಾತ್ರ.'],
    'You received {a}. How much would you like to give? You send it to the admin with your UPI app in the next step.': ['നിങ്ങൾക്ക് {a} ലഭിച്ചു. എത്ര നൽകാൻ ആഗ്രഹിക്കുന്നു? അടുത്ത ഘട്ടത്തിൽ UPI ആപ്പ് വഴി അഡ്മിന് അയയ്ക്കാം.', 'आपको {a} मिले। आप कितना देना चाहेंगे? अगले कदम में आप इसे UPI ऐप से एडमिन को भेजेंगे।', 'ನಿಮಗೆ {a} ಸಿಕ್ಕಿದೆ. ಎಷ್ಟು ಕೊಡಲು ಬಯಸುವಿರಿ? ಮುಂದಿನ ಹಂತದಲ್ಲಿ UPI ಆ್ಯಪ್ ಮೂಲಕ ಅಡ್ಮಿನ್‌ಗೆ ಕಳುಹಿಸಿ.'],
    '{b} stays with you': ['{b} നിങ്ങളുടെ കൈയിൽ', '{b} आपके पास रहेंगे', '{b} ನಿಮ್ಮ ಬಳಿ ಇರುತ್ತದೆ'],
    'Not now': ['ഇപ്പോൾ വേണ്ട', 'अभी नहीं', 'ಈಗ ಬೇಡ'],
    'Did you win a prize in RootMap? You can give all of it or a part (100%, 85%, 75%, 60% or 50%) to make our family happy. Only if you wish. For 18 and above.': ['RootMap-ൽ സമ്മാനം നേടിയോ? നമ്മുടെ കുടുംബത്തിന്റെ സന്തോഷത്തിനായി മുഴുവനോ ഒരു ഭാഗമോ (100%, 85%, 75%, 60% അല്ലെങ്കിൽ 50%) നൽകാം. ഇഷ്ടമെങ്കിൽ മാത്രം. 18 വയസ്സും അതിനു മുകളിലുമുള്ളവർക്ക്.', 'क्या आपने RootMap में इनाम जीता? हमारे परिवार की खुशी के लिए आप पूरा या कुछ हिस्सा (100%, 85%, 75%, 60% या 50%) दे सकते हैं। केवल आपकी इच्छा हो तो। 18 और उससे ऊपर के लिए।', 'RootMap ನಲ್ಲಿ ಬಹುಮಾನ ಗೆದ್ದಿದ್ದೀರಾ? ನಮ್ಮ ಕುಟುಂಬದ ಸಂತೋಷಕ್ಕಾಗಿ ಪೂರ್ತಿ ಅಥವಾ ಒಂದು ಭಾಗ (100%, 85%, 75%, 60% ಅಥವಾ 50%) ಕೊಡಬಹುದು. ನಿಮಗೆ ಇಷ್ಟವಿದ್ದರೆ ಮಾತ್ರ. 18 ಮತ್ತು ಮೇಲ್ಪಟ್ಟವರಿಗೆ.'],
    'Do you want to sponsor the family with your prize?': ['നിങ്ങളുടെ സമ്മാനം കൊണ്ട് കുടുംബത്തെ സ്പോൺസർ ചെയ്യണോ?', 'क्या आप अपने इनाम से परिवार को स्पॉन्सर करना चाहेंगे?', 'ನಿಮ್ಮ ಬಹುಮಾನದಿಂದ ಕುಟುಂಬಕ್ಕೆ ಪ್ರಾಯೋಜಕರಾಗಲು ಬಯಸುವಿರಾ?'],
    'Give all of it or a part, to make the family happy. Only if you wish.': ['കുടുംബത്തിന്റെ സന്തോഷത്തിനായി മുഴുവനോ ഒരു ഭാഗമോ നൽകാം. ഇഷ്ടമെങ്കിൽ മാത്രം.', 'परिवार की खुशी के लिए पूरा या कुछ हिस्सा दें। केवल आपकी इच्छा हो तो।', 'ಕುಟುಂಬದ ಸಂತೋಷಕ್ಕಾಗಿ ಪೂರ್ತಿ ಅಥವಾ ಒಂದು ಭಾಗ ಕೊಡಿ. ನಿಮಗೆ ಇಷ್ಟವಿದ್ದರೆ ಮಾತ್ರ.'],
    'Yes, choose how much': ['അതെ, എത്രയെന്ന് തിരഞ്ഞെടുക്കാം', 'हाँ, कितना देना है चुनें', 'ಹೌದು, ಎಷ್ಟು ಎಂದು ಆರಿಸಿ'],
    'Sponsor the family with your prize': ['നിങ്ങളുടെ സമ്മാനം കൊണ്ട് കുടുംബത്തെ സ്പോൺസർ ചെയ്യൂ', 'अपने इनाम से परिवार को स्पॉन्सर करें', 'ನಿಮ್ಮ ಬಹುಮಾನದಿಂದ ಕುಟುಂಬಕ್ಕೆ ಪ್ರಾಯೋಜಕರಾಗಿ'],
    'You won {a}. How much would you like to give? The admin keeps that part for the family and sends you the rest. You do not pay anything.': ['നിങ്ങൾ {a} നേടി. എത്ര നൽകാൻ ആഗ്രഹിക്കുന്നു? ആ ഭാഗം അഡ്മിൻ കുടുംബത്തിനായി സൂക്ഷിക്കും, ബാക്കി നിങ്ങൾക്ക് അയയ്ക്കും. നിങ്ങൾ ഒന്നും അടയ്ക്കേണ്ട.', 'आपने {a} जीते। आप कितना देना चाहेंगे? एडमिन वह हिस्सा परिवार के लिए रखेंगे और बाकी आपको भेजेंगे। आपको कुछ भुगतान नहीं करना है।', 'ನೀವು {a} ಗೆದ್ದಿದ್ದೀರಿ. ಎಷ್ಟು ಕೊಡಲು ಬಯಸುವಿರಿ? ಆ ಭಾಗವನ್ನು ಅಡ್ಮಿನ್ ಕುಟುಂಬಕ್ಕಾಗಿ ಇಟ್ಟು ಉಳಿದದ್ದನ್ನು ನಿಮಗೆ ಕಳುಹಿಸುತ್ತಾರೆ. ನೀವು ಏನೂ ಪಾವತಿಸಬೇಕಿಲ್ಲ.'],
    '{a} to the family': ['{a} കുടുംബത്തിന്', '{a} परिवार को', '{a} ಕುಟುಂಬಕ್ಕೆ'],
    '{b} to you': ['{b} നിങ്ങൾക്ക്', '{b} आपको', '{b} ನಿಮಗೆ'],
    'nothing to you': ['നിങ്ങൾക്ക് ഒന്നുമില്ല', 'आपको कुछ नहीं', 'ನಿಮಗೆ ಏನೂ ಇಲ್ಲ'],
    'Please choose how much you want to give.': ['എത്ര നൽകണമെന്ന് തിരഞ്ഞെടുക്കൂ.', 'कृपया चुनें कि कितना देना है।', 'ಎಷ್ಟು ಕೊಡಬೇಕು ಎಂದು ಆರಿಸಿ.'],
    'The admin sends you {b}.': ['അഡ്മിൻ നിങ്ങൾക്ക് {b} അയയ്ക്കും.', 'एडमिन आपको {b} भेजेंगे।', 'ಅಡ್ಮಿನ್ ನಿಮಗೆ {b} ಕಳುಹಿಸುತ್ತಾರೆ.'],
    'The rest of this prize is already paid.': ['ഈ സമ്മാനത്തിന്റെ ബാക്കി ഇതിനകം അയച്ചു.', 'इस इनाम का बाकी हिस्सा पहले ही भेजा जा चुका है।', 'ಈ ಬಹುಮಾನದ ಉಳಿದ ಭಾಗ ಈಗಾಗಲೇ ಕಳುಹಿಸಲಾಗಿದೆ.'],
    'No, I want the whole prize': ['വേണ്ട, എനിക്ക് മുഴുവൻ സമ്മാനവും വേണം', 'नहीं, मुझे पूरा इनाम चाहिए', 'ಬೇಡ, ನನಗೆ ಪೂರ್ತಿ ಬಹುಮಾನ ಬೇಕು'],
    'What should it be used for?': ['ഇത് എന്തിന് ഉപയോഗിക്കണം?', 'इसे किस काम में लगाएँ?', 'ಇದನ್ನು ಯಾವುದಕ್ಕೆ ಬಳಸಬೇಕು?'],
    'You can change your mind until the admin confirms it. For grown-ups (18 and above). It does not change your points or chance to win.': ['അഡ്മിൻ സ്ഥിരീകരിക്കുന്നതുവരെ തീരുമാനം മാറ്റാം. 18 വയസ്സും അതിനു മുകളിലുമുള്ളവർക്ക്. ഇത് നിങ്ങളുടെ പോയിന്റോ ജയസാധ്യതയോ മാറ്റില്ല.', 'एडमिन की पुष्टि तक आप अपना मन बदल सकते हैं। 18 और उससे ऊपर के लिए। इससे आपके पॉइंट या जीतने का मौका नहीं बदलता।', 'ಅಡ್ಮಿನ್ ದೃಢಪಡಿಸುವವರೆಗೆ ನಿರ್ಧಾರ ಬದಲಿಸಬಹುದು. 18 ಮತ್ತು ಮೇಲ್ಪಟ್ಟವರಿಗೆ. ಇದು ನಿಮ್ಮ ಅಂಕಗಳನ್ನು ಅಥವಾ ಗೆಲ್ಲುವ ಅವಕಾಶವನ್ನು ಬದಲಿಸುವುದಿಲ್ಲ.'],
    'You gave {a} to the family.': ['നിങ്ങൾ {a} കുടുംബത്തിന് നൽകി.', 'आपने {a} परिवार को दिए।', 'ನೀವು {a} ಕುಟುಂಬಕ್ಕೆ ಕೊಟ್ಟಿದ್ದೀರಿ.'],
    'You gave {a} to the family. Thank you!': ['നിങ്ങൾ {a} കുടുംബത്തിന് നൽകി. നന്ദി!', 'आपने {a} परिवार को दिए। धन्यवाद!', 'ನೀವು {a} ಕುಟುಂಬಕ್ಕೆ ಕೊಟ್ಟಿದ್ದೀರಿ. ಧನ್ಯವಾದ!'],
    'After the admin confirms it, a card shows your name and the amount to relatives.': ['അഡ്മിൻ സ്ഥിരീകരിച്ചാൽ നിങ്ങളുടെ പേരും തുകയും ബന്ധുക്കൾക്ക് ഒരു കാർഡിൽ കാണാം.', 'एडमिन की पुष्टि के बाद एक कार्ड पर आपका नाम और राशि रिश्तेदारों को दिखेगी।', 'ಅಡ್ಮಿನ್ ದೃಢಪಡಿಸಿದ ನಂತರ ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಮೊತ್ತ ಕಾರ್ಡ್‌ನಲ್ಲಿ ಸಂಬಂಧಿಕರಿಗೆ ಕಾಣಿಸುತ್ತದೆ.'],
    'After the admin confirms it, your name is shown with this activity.': ['അഡ്മിൻ സ്ഥിരീകരിച്ചാൽ ഈ പരിപാടിക്കൊപ്പം നിങ്ങളുടെ പേര് കാണിക്കും.', 'एडमिन की पुष्टि के बाद इस गतिविधि के साथ आपका नाम दिखेगा।', 'ಅಡ್ಮಿನ್ ದೃಢಪಡಿಸಿದ ನಂತರ ಈ ಚಟುವಟಿಕೆಯೊಂದಿಗೆ ನಿಮ್ಮ ಹೆಸರು ಕಾಣಿಸುತ್ತದೆ.'],
    'I want the money after all': ['എനിക്ക് പണം തന്നെ മതി', 'मुझे पैसे ही चाहिए', 'ನನಗೆ ಹಣವೇ ಬೇಕು'],
    'Tap again to get the money': ['പണം ലഭിക്കാൻ വീണ്ടും തൊടൂ', 'पैसे पाने के लिए फिर छुएँ', 'ಹಣ ಪಡೆಯಲು ಮತ್ತೆ ಒತ್ತಿ'],
    'This prize is already paid or given.': ['ഈ സമ്മാനം ഇതിനകം അയച്ചു അല്ലെങ്കിൽ നൽകി.', 'यह इनाम पहले ही भेजा या दिया जा चुका है।', 'ಈ ಬಹುಮಾನ ಈಗಾಗಲೇ ಕಳುಹಿಸಲಾಗಿದೆ ಅಥವಾ ಕೊಡಲಾಗಿದೆ.'],
    'Add the payment screenshot': ['പണമടച്ചതിന്റെ സ്ക്രീൻഷോട്ട് ചേർക്കൂ', 'भुगतान का स्क्रीनशॉट जोड़ें', 'ಪಾವತಿಯ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಸೇರಿಸಿ'],
    'Change the screenshot': ['സ്ക്രീൻഷോട്ട് മാറ്റൂ', 'स्क्रीनशॉट बदलें', 'ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಬದಲಿಸಿ'],
    'Only the admin sees it. It helps to find your payment.': ['അഡ്മിൻ മാത്രമേ കാണൂ. നിങ്ങളുടെ പണം കണ്ടെത്താൻ ഇത് സഹായിക്കും.', 'इसे केवल एडमिन देखते हैं। इससे आपका भुगतान ढूँढना आसान होता है।', 'ಅಡ್ಮಿನ್ ಮಾತ್ರ ನೋಡುತ್ತಾರೆ. ನಿಮ್ಮ ಪಾವತಿ ಹುಡುಕಲು ಸಹಾಯವಾಗುತ್ತದೆ.'],
    'Take a screenshot when it is paid.': ['അടച്ചുകഴിഞ്ഞാൽ സ്ക്രീൻഷോട്ട് എടുക്കൂ.', 'भुगतान होने पर स्क्रीनशॉट लें।', 'ಪಾವತಿಯಾದ ನಂತರ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ತೆಗೆಯಿರಿ.'],
    'Please add the payment screenshot first.': ['ആദ്യം പണമടച്ചതിന്റെ സ്ക്രീൻഷോട്ട് ചേർക്കൂ.', 'कृपया पहले भुगतान का स्क्रीनशॉट जोड़ें।', 'ದಯವಿಟ್ಟು ಮೊದಲು ಪಾವತಿಯ ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಸೇರಿಸಿ.'],
    'I have no screenshot, send without it': ['സ്ക്രീൻഷോട്ട് ഇല്ല, അതില്ലാതെ അയയ്ക്കൂ', 'स्क्रीनशॉट नहीं है, बिना उसके भेजें', 'ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಇಲ್ಲ, ಅದಿಲ್ಲದೆ ಕಳುಹಿಸಿ'],
    'Screenshot added ✓': ['സ്ക്രീൻഷോട്ട് ചേർത്തു ✓', 'स्क्रीनशॉट जुड़ गया ✓', 'ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಸೇರಿಸಲಾಗಿದೆ ✓'],
    'The picture could not be read. Please choose a screenshot (JPG or PNG).': ['ചിത്രം വായിക്കാനായില്ല. ഒരു സ്ക്രീൻഷോട്ട് (JPG അല്ലെങ്കിൽ PNG) തിരഞ്ഞെടുക്കൂ.', 'तस्वीर पढ़ी नहीं जा सकी। कृपया स्क्रीनशॉट (JPG या PNG) चुनें।', 'ಚಿತ್ರ ಓದಲಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಸ್ಕ್ರೀನ್‌ಶಾಟ್ (JPG ಅಥವಾ PNG) ಆರಿಸಿ.'],
    'Share on WhatsApp': ['വാട്സാപ്പിൽ പങ്കിടൂ', 'WhatsApp पर भेजें', 'WhatsApp ನಲ್ಲಿ ಹಂಚಿ'],
    'Invite relatives to sponsor': ['സ്പോൺസർ ചെയ്യാൻ ബന്ധുക്കളെ ക്ഷണിക്കൂ', 'रिश्तेदारों को स्पॉन्सर करने बुलाएँ', 'ಪ್ರಾಯೋಜಿಸಲು ಸಂಬಂಧಿಕರನ್ನು ಆಹ್ವಾನಿಸಿ'],
    'Copy the link': ['ലിങ്ക് കോപ്പി ചെയ്യൂ', 'लिंक कॉपी करें', 'ಲಿಂಕ್ ಕಾಪಿ ಮಾಡಿ'],
    'The link is copied.': ['ലിങ്ക് കോപ്പി ചെയ്തു.', 'लिंक कॉपी हो गया।', 'ಲಿಂಕ್ ಕಾಪಿ ಆಯಿತು.'],
    'Share this activity': ['ഈ പരിപാടി പങ്കിടൂ', 'यह गतिविधि शेयर करें', 'ಈ ಚಟುವಟಿಕೆಯನ್ನು ಹಂಚಿ'],
    'Would you like to sponsor a family activity? It helps, entertains and grows our family. Any amount, only if you wish. For 18 and above.': ['ഒരു കുടുംബ പരിപാടി സ്പോൺസർ ചെയ്യാൻ ആഗ്രഹമുണ്ടോ? ഇത് നമ്മുടെ കുടുംബത്തെ സഹായിക്കാനും സന്തോഷിപ്പിക്കാനും വളർത്താനും. ഏത് തുകയും, ഇഷ്ടമെങ്കിൽ മാത്രം. 18 വയസ്സും അതിനു മുകളിലുമുള്ളവർക്ക്.', 'क्या आप परिवार की कोई गतिविधि स्पॉन्सर करना चाहेंगे? इससे हमारे परिवार की मदद, मनोरंजन और बढ़त होती है। कोई भी राशि, केवल आपकी इच्छा हो तो। 18 और उससे ऊपर के लिए।', 'ಕುಟುಂಬದ ಚಟುವಟಿಕೆಗೆ ಪ್ರಾಯೋಜಕರಾಗಲು ಬಯಸುವಿರಾ? ಇದು ನಮ್ಮ ಕುಟುಂಬದ ಸಹಾಯ, ಮನರಂಜನೆ ಮತ್ತು ಬೆಳವಣಿಗೆಗೆ. ಯಾವುದೇ ಮೊತ್ತ, ಇಷ್ಟವಿದ್ದರೆ ಮಾತ್ರ. 18 ಮತ್ತು ಮೇಲ್ಪಟ್ಟವರಿಗೆ.'],
    'Open the sponsor page': ['സ്പോൺസർ പേജ് തുറക്കൂ', 'स्पॉन्सर पेज खोलें', 'ಪ್ರಾಯೋಜಕ ಪುಟ ತೆರೆಯಿರಿ'],
    'Sponsor the family': ['കുടുംബത്തെ സ്പോൺസർ ചെയ്യൂ', 'परिवार को स्पॉन्सर करें', 'ಕುಟುಂಬಕ್ಕೆ ಪ್ರಾಯೋಜಕರಾಗಿ'],
    'Would you like to sponsor your family?': ['നിങ്ങളുടെ കുടുംബത്തെ സ്പോൺസർ ചെയ്യാൻ ആഗ്രഹമുണ്ടോ?', 'क्या आप अपने परिवार को स्पॉन्सर करना चाहेंगे?', 'ನಿಮ್ಮ ಕುಟುಂಬಕ್ಕೆ ಪ್ರಾಯೋಜಕರಾಗಲು ಬಯಸುವಿರಾ?'],
    'Your gift helps, entertains and grows the family. Only if you wish.': ['നിങ്ങളുടെ സമ്മാനം കുടുംബത്തെ സഹായിക്കാനും സന്തോഷിപ്പിക്കാനും വളർത്താനും. ഇഷ്ടമെങ്കിൽ മാത്രം.', 'आपका उपहार परिवार की मदद, मनोरंजन और बढ़त के लिए है। केवल आपकी इच्छा हो तो।', 'ನಿಮ್ಮ ಕೊಡುಗೆ ಕುಟುಂಬದ ಸಹಾಯ, ಮನರಂಜನೆ ಮತ್ತು ಬೆಳವಣಿಗೆಗೆ. ನಿಮಗೆ ಇಷ್ಟವಿದ್ದರೆ ಮಾತ್ರ.'],
    'See the activities': ['പരിപാടികൾ കാണൂ', 'गतिविधियाँ देखें', 'ಚಟುವಟಿಕೆಗಳನ್ನು ನೋಡಿ'],
    'Your money is used to help, entertain and grow our family. The admin pays the winners and writes down here what was used.': ['നിങ്ങളുടെ പണം നമ്മുടെ കുടുംബത്തെ സഹായിക്കാനും സന്തോഷിപ്പിക്കാനും വളർത്താനും ഉപയോഗിക്കുന്നു. വിജയികൾക്ക് അഡ്മിൻ പണം നൽകും, ചെലവാക്കിയത് ഇവിടെ എഴുതും.', 'आपका पैसा हमारे परिवार की मदद, मनोरंजन और बढ़त में लगता है। विजेताओं को एडमिन पैसे देते हैं और खर्च यहाँ लिखते हैं।', 'ನಿಮ್ಮ ಹಣವನ್ನು ನಮ್ಮ ಕುಟುಂಬದ ಸಹಾಯ, ಮನರಂಜನೆ ಮತ್ತು ಬೆಳವಣಿಗೆಗೆ ಬಳಸಲಾಗುತ್ತದೆ. ವಿಜೇತರಿಗೆ ಅಡ್ಮಿನ್ ಹಣ ಕೊಡುತ್ತಾರೆ ಮತ್ತು ಖರ್ಚನ್ನು ಇಲ್ಲಿ ಬರೆಯುತ್ತಾರೆ.'],
    'Choose what you want to sponsor': ['എന്താണ് സ്പോൺസർ ചെയ്യേണ്ടതെന്ന് തിരഞ്ഞെടുക്കൂ', 'चुनें कि आप क्या स्पॉन्सर करना चाहते हैं', 'ಯಾವುದಕ್ಕೆ ಪ್ರಾಯೋಜಕರಾಗಬೇಕು ಎಂದು ಆರಿಸಿ'],
    'Help': ['സഹായം', 'मदद', 'ಸಹಾಯ'],
    'Entertain': ['സന്തോഷം', 'मनोरंजन', 'ಮನರಂಜನೆ'],
    'Grow': ['വളർച്ച', 'बढ़त', 'ಬೆಳವಣಿಗೆ'],
    'Where it is needed most': ['ഏറ്റവും ആവശ്യമുള്ളിടത്ത്', 'जहाँ सबसे ज़्यादा ज़रूरत हो', 'ಹೆಚ್ಚು ಅಗತ್ಯವಿರುವಲ್ಲಿ'],
    'The admin chooses the activity': ['പരിപാടി അഡ്മിൻ തിരഞ്ഞെടുക്കും', 'गतिविधि एडमिन चुनेंगे', 'ಚಟುವಟಿಕೆಯನ್ನು ಅಡ್ಮಿನ್ ಆರಿಸುತ್ತಾರೆ'],
    'Play your Family Game': ['നിങ്ങളുടെ ഫാമിലി ഗെയിം കളിക്കൂ', 'अपना फ़ैमिली गेम खेलें', 'ನಿಮ್ಮ ಫ್ಯಾಮಿಲಿ ಗೇಮ್ ಆಡಿ'],
    'Keeps the family quiz going, with new questions': ['പുതിയ ചോദ്യങ്ങളുമായി കുടുംബ ക്വിസ് തുടരാൻ', 'नए सवालों के साथ परिवार की क्विज़ चलती रहे', 'ಹೊಸ ಪ್ರಶ್ನೆಗಳೊಂದಿಗೆ ಕುಟುಂಬ ಕ್ವಿಜ್ ಮುಂದುವರಿಯಲು'],
    'Topper of the week': ['ഈ ആഴ്ചയിലെ ടോപ്പർ', 'सप्ताह के टॉपर', 'ವಾರದ ಟಾಪರ್'],
    'The prize for the most active relative of the week': ['ആഴ്ചയിൽ ഏറ്റവും സജീവമായ ബന്ധുവിനുള്ള സമ്മാനം', 'सप्ताह के सबसे सक्रिय रिश्तेदार का इनाम', 'ವಾರದ ಅತ್ಯಂತ ಸಕ್ರಿಯ ಸಂಬಂಧಿಕರಿಗೆ ಬಹುಮಾನ'],
    'Countdown prize': ['കൗണ്ട്ഡൗൺ സമ്മാനം', 'काउंटडाउन इनाम', 'ಕೌಂಟ್‌ಡೌನ್ ಬಹುಮಾನ'],
    'The big prize on Home with the countdown': ['ഹോമിൽ കൗണ്ട്ഡൗണുള്ള വലിയ സമ്മാനം', 'होम पर काउंटडाउन वाला बड़ा इनाम', 'ಹೋಮ್‌ನಲ್ಲಿ ಕೌಂಟ್‌ಡೌನ್ ಇರುವ ದೊಡ್ಡ ಬಹುಮಾನ'],
    'Family get-together': ['കുടുംബ സംഗമം', 'पारिवारिक मिलन', 'ಕುಟುಂಬ ಸಮ್ಮಿಲನ'],
    'For food and games when the family meets': ['കുടുംബം ഒത്തുകൂടുമ്പോൾ ഭക്ഷണത്തിനും കളികൾക്കും', 'परिवार के मिलने पर खाने और खेलों के लिए', 'ಕುಟುಂಬ ಸೇರಿದಾಗ ಊಟ ಮತ್ತು ಆಟಗಳಿಗೆ'],
    'Help a relative in a hard time': ['പ്രയാസത്തിലുള്ള ബന്ധുവിനെ സഹായിക്കൂ', 'मुश्किल समय में रिश्तेदार की मदद', 'ಕಷ್ಟದಲ್ಲಿರುವ ಸಂಬಂಧಿಕರಿಗೆ ಸಹಾಯ'],
    'For example medicine, school fees or travel': ['ഉദാഹരണം: മരുന്ന്, സ്കൂൾ ഫീസ്, യാത്ര', 'जैसे दवा, स्कूल की फ़ीस या यात्रा', 'ಉದಾಹರಣೆಗೆ ಔಷಧಿ, ಶಾಲಾ ಶುಲ್ಕ ಅಥವಾ ಪ್ರಯಾಣ'],
    'Stories of our elders': ['നമ്മുടെ മുതിർന്നവരുടെ കഥകൾ', 'हमारे बुज़ुर्गों की कहानियाँ', 'ನಮ್ಮ ಹಿರಿಯರ ಕಥೆಗಳು'],
    'A thank-you for each genuine story they record': ['അവർ റെക്കോർഡ് ചെയ്യുന്ന ഓരോ യഥാർത്ഥ കഥയ്ക്കും ഒരു നന്ദി', 'उनकी हर सच्ची कहानी के लिए धन्यवाद राशि', 'ಅವರು ರೆಕಾರ್ಡ್ ಮಾಡುವ ಪ್ರತಿ ನಿಜವಾದ ಕಥೆಗೆ ಧನ್ಯವಾದ'],
    'Rewards for adding relatives': ['ബന്ധുക്കളെ ചേർക്കുന്നതിനുള്ള സമ്മാനങ്ങൾ', 'रिश्तेदार जोड़ने के इनाम', 'ಸಂಬಂಧಿಕರನ್ನು ಸೇರಿಸಿದ್ದಕ್ಕೆ ಬಹುಮಾನಗಳು'],
    'Keeps the surprise prizes going, so the tree grows': ['സർപ്രൈസ് സമ്മാനങ്ങൾ തുടരാൻ, കുടുംബവൃക്ഷം വളരാൻ', 'सरप्राइज़ इनाम चलते रहें, ताकि परिवार का पेड़ बढ़े', 'ಅಚ್ಚರಿಯ ಬಹುಮಾನಗಳು ಮುಂದುವರಿಯಲು, ವಂಶವೃಕ್ಷ ಬೆಳೆಯಲು'],
    'Sponsored by {n}': ['സ്പോൺസർ: {n}', 'स्पॉन्सर: {n}', 'ಪ್ರಾಯೋಜಕರು: {n}'],
    'Sponsored by a family member': ['സ്പോൺസർ: ഒരു കുടുംബാംഗം', 'स्पॉन्सर: परिवार के एक सदस्य', 'ಪ್ರಾಯೋಜಕರು: ಕುಟುಂಬದ ಒಬ್ಬ ಸದಸ್ಯರು'],
    'Did you pay {a}?': ['{a} അടച്ചോ?', 'क्या आपने {a} भेज दिए?', '{a} ಪಾವತಿಸಿದಿರಾ?'],
    'Tell the admin, or continue the payment.': ['അഡ്മിനെ അറിയിക്കൂ, അല്ലെങ്കിൽ പണമടയ്ക്കൽ തുടരൂ.', 'एडमिन को बताएँ, या भुगतान जारी रखें।', 'ಅಡ್ಮಿನ್‌ಗೆ ತಿಳಿಸಿ, ಅಥವಾ ಪಾವತಿ ಮುಂದುವರಿಸಿ.'],
    'Yes, or continue': ['അതെ, അല്ലെങ്കിൽ തുടരൂ', 'हाँ, या जारी रखें', 'ಹೌದು, ಅಥವಾ ಮುಂದುವರಿಸಿ'],
    'No, I did not pay': ['ഇല്ല, അടച്ചില്ല', 'नहीं, मैंने नहीं भेजे', 'ಇಲ್ಲ, ಪಾವತಿಸಿಲ್ಲ'],
    'I did not pay': ['ഞാൻ അടച്ചില്ല', 'मैंने नहीं भेजे', 'ನಾನು ಪಾವತಿಸಿಲ್ಲ'],
    'Tap again if you did not pay': ['അടച്ചില്ലെങ്കിൽ വീണ്ടും അമർത്തൂ', 'नहीं भेजे तो फिर दबाएँ', 'ಪಾವತಿಸದಿದ್ದರೆ ಮತ್ತೆ ಒತ್ತಿ'],
    'Your gifts': ['നിങ്ങളുടെ സമ്മാനങ്ങൾ', 'आपके उपहार', 'ನಿಮ್ಮ ಕೊಡುಗೆಗಳು'],
    'The admin is checking': ['അഡ്മിൻ പരിശോധിക്കുന്നു', 'एडमिन जाँच रहे हैं', 'ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸುತ್ತಿದ್ದಾರೆ'],
    'Received. Thank you!': ['കിട്ടി. നന്ദി!', 'मिल गया। धन्यवाद!', 'ತಲುಪಿದೆ. ಧನ್ಯವಾದ!'],
    'The admin could not find this payment. Please talk to the admin.': ['ഈ പണം അഡ്മിന് കണ്ടെത്താനായില്ല. ദയവായി അഡ്മിനോട് സംസാരിക്കൂ.', 'एडमिन को यह भुगतान नहीं मिला। कृपया एडमिन से बात करें।', 'ಈ ಪಾವತಿ ಅಡ್ಮಿನ್‌ಗೆ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಅಡ್ಮಿನ್ ಜೊತೆ ಮಾತನಾಡಿ.'],
    'without your name': ['നിങ്ങളുടെ പേരില്ലാതെ', 'आपके नाम के बिना', 'ನಿಮ್ಮ ಹೆಸರಿಲ್ಲದೆ'],
    'Where the money goes': ['പണം എവിടെ പോകുന്നു', 'पैसा कहाँ जाता है', 'ಹಣ ಎಲ್ಲಿಗೆ ಹೋಗುತ್ತದೆ'],
    'Came in': ['വന്നത്', 'आया', 'ಬಂದದ್ದು'],
    'Used': ['ചെലവാക്കിയത്', 'खर्च', 'ಬಳಸಿದ್ದು'],
    'Left': ['ബാക്കി', 'बाकी', 'ಉಳಿದಿದ್ದು'],
    'Added by the admin': ['അഡ്മിൻ ചേർത്തത്', 'एडमिन ने जोड़ा', 'ಅಡ್ಮಿನ್ ಸೇರಿಸಿದ್ದು'],
    'What it was used for': ['എന്തിനാണ് ചെലവാക്കിയത്', 'किस काम में लगा', 'ಯಾವುದಕ್ಕೆ ಬಳಸಲಾಯಿತು'],
    'Thank you': ['നന്ദി', 'धन्यवाद', 'ಧನ್ಯವಾದ'],
    'Thank you!': ['നന്ദി!', 'धन्यवाद!', 'ಧನ್ಯವಾದ!'],
    'relatives who want to stay unnamed': ['പേര് വെളിപ്പെടുത്താത്ത ബന്ധുക്കൾ', 'रिश्तेदार जो नाम नहीं बताना चाहते', 'ಹೆಸರು ಹೇಳಲು ಬಯಸದ ಸಂಬಂಧಿಕರು'],
    'For grown-ups (18 and above). Any amount, only if you wish. It is a gift to the family: it is not given back, and it does not change anyone\'s points or chance to win. If an activity has enough money, the admin uses the rest for another one.': ['മുതിർന്നവർക്ക് (18 വയസ്സും അതിനു മുകളിലും). ഏത് തുകയും, ഇഷ്ടമെങ്കിൽ മാത്രം. ഇത് കുടുംബത്തിനുള്ള സമ്മാനമാണ്: തിരികെ നൽകില്ല, ആരുടെയും പോയിന്റോ വിജയസാധ്യതയോ മാറില്ല. ഒരു പരിപാടിക്ക് ആവശ്യത്തിന് പണമായാൽ ബാക്കി അഡ്മിൻ മറ്റൊന്നിന് ഉപയോഗിക്കും.', 'वयस्कों के लिए (18 और उससे ऊपर)। कोई भी राशि, केवल आपकी इच्छा हो तो। यह परिवार को उपहार है: वापस नहीं होता, और किसी के अंक या जीतने की संभावना नहीं बदलता। किसी गतिविधि में पैसा काफ़ी हो जाए तो बाकी एडमिन दूसरी में लगाते हैं।', 'ವಯಸ್ಕರಿಗೆ (18 ಮತ್ತು ಮೇಲ್ಪಟ್ಟವರು). ಯಾವುದೇ ಮೊತ್ತ, ಇಷ್ಟವಿದ್ದರೆ ಮಾತ್ರ. ಇದು ಕುಟುಂಬಕ್ಕೆ ಕೊಡುಗೆ: ಹಿಂತಿರುಗಿಸುವುದಿಲ್ಲ, ಯಾರ ಅಂಕಗಳನ್ನೂ ಗೆಲ್ಲುವ ಅವಕಾಶವನ್ನೂ ಬದಲಿಸುವುದಿಲ್ಲ. ಒಂದು ಚಟುವಟಿಕೆಗೆ ಸಾಕಷ್ಟು ಹಣ ಬಂದರೆ, ಉಳಿದದ್ದನ್ನು ಅಡ್ಮಿನ್ ಇನ್ನೊಂದಕ್ಕೆ ಬಳಸುತ್ತಾರೆ.'],
    'Sponsoring is not open now.': ['സ്പോൺസർഷിപ്പ് ഇപ്പോൾ ലഭ്യമല്ല.', 'स्पॉन्सरशिप अभी खुली नहीं है।', 'ಪ್ರಾಯೋಜಕತ್ವ ಈಗ ತೆರೆದಿಲ್ಲ.'],
    'Log in once, so the admin knows who is sponsoring.': ['ആരാണ് സ്പോൺസർ ചെയ്യുന്നതെന്ന് അഡ്മിന് അറിയാൻ ഒരിക്കൽ ലോഗിൻ ചെയ്യൂ.', 'एक बार लॉग इन करें, ताकि एडमिन जानें कि कौन स्पॉन्सर कर रहा है।', 'ಯಾರು ಪ್ರಾಯೋಜಿಸುತ್ತಿದ್ದಾರೆ ಎಂದು ಅಡ್ಮಿನ್‌ಗೆ ತಿಳಿಯಲು ಒಮ್ಮೆ ಲಾಗಿನ್ ಮಾಡಿ.'],
    'How much would you like to give?': ['എത്ര നൽകാൻ ആഗ്രഹിക്കുന്നു?', 'आप कितना देना चाहेंगे?', 'ಎಷ್ಟು ಕೊಡಲು ಬಯಸುತ್ತೀರಿ?'],
    'or type an amount': ['അല്ലെങ്കിൽ തുക എഴുതൂ', 'या राशि लिखें', 'ಅಥವಾ ಮೊತ್ತ ಬರೆಯಿರಿ'],
    'Please choose or type an amount from ₹10 to ₹1,00,000.': ['₹10 മുതൽ ₹1,00,000 വരെയുള്ള തുക തിരഞ്ഞെടുക്കൂ അല്ലെങ്കിൽ എഴുതൂ.', '₹10 से ₹1,00,000 तक की राशि चुनें या लिखें।', '₹10 ರಿಂದ ₹1,00,000 ವರೆಗಿನ ಮೊತ್ತವನ್ನು ಆರಿಸಿ ಅಥವಾ ಬರೆಯಿರಿ.'],
    'Continue': ['തുടരൂ', 'आगे बढ़ें', 'ಮುಂದುವರಿಸಿ'],
    'One moment…': ['ഒരു നിമിഷം…', 'एक पल…', 'ಒಂದು ಕ್ಷಣ…'],
    'Copy this UPI ID': ['ഈ UPI ID കോപ്പി ചെയ്യൂ', 'यह UPI ID कॉपी करें', 'ಈ UPI ID ಕಾಪಿ ಮಾಡಿ'],
    'Copy': ['കോപ്പി', 'कॉपी', 'ಕಾಪಿ'],
    'Open Google Pay, PhonePe or Paytm': ['Google Pay, PhonePe അല്ലെങ്കിൽ Paytm തുറക്കൂ', 'Google Pay, PhonePe या Paytm खोलें', 'Google Pay, PhonePe ಅಥವಾ Paytm ತೆರೆಯಿರಿ'],
    'Choose "Pay to UPI ID" and paste it there.': ['"Pay to UPI ID" തിരഞ്ഞെടുത്ത് അവിടെ പേസ്റ്റ് ചെയ്യൂ.', '"Pay to UPI ID" चुनें और वहाँ पेस्ट करें।', '"Pay to UPI ID" ಆರಿಸಿ ಅಲ್ಲಿ ಪೇಸ್ಟ್ ಮಾಡಿ.'],
    'Pay {a}': ['{a} അടയ്ക്കൂ', '{a} भेजें', '{a} ಪಾವತಿಸಿ'],
    'Check the name first. It should be {n}.': ['ആദ്യം പേര് നോക്കൂ. അത് {n} ആയിരിക്കണം.', 'पहले नाम देखें। वह {n} होना चाहिए।', 'ಮೊದಲು ಹೆಸರು ನೋಡಿ. ಅದು {n} ಆಗಿರಬೇಕು.'],
    'Come back here and tell us': ['ഇവിടെ തിരിച്ചുവന്ന് അറിയിക്കൂ', 'यहाँ वापस आकर बताएँ', 'ಇಲ್ಲಿಗೆ ಹಿಂತಿರುಗಿ ತಿಳಿಸಿ'],
    'Scan this with the payment app on another phone.': ['മറ്റൊരു ഫോണിലെ പേയ്മെന്റ് ആപ്പ് ഉപയോഗിച്ച് ഇത് സ്കാൻ ചെയ്യൂ.', 'इसे दूसरे फ़ोन के पेमेंट ऐप से स्कैन करें।', 'ಇದನ್ನು ಇನ್ನೊಂದು ಫೋನ್‌ನ ಪಾವತಿ ಆ್ಯಪ್‌ನಿಂದ ಸ್ಕ್ಯಾನ್ ಮಾಡಿ.'],
    'Save this picture': ['ഈ ചിത്രം സേവ് ചെയ്യൂ', 'यह तस्वीर सेव करें', 'ಈ ಚಿತ್ರವನ್ನು ಉಳಿಸಿ'],
    'Or save it, then in your payment app tap Scan and choose the picture.': ['അല്ലെങ്കിൽ സേവ് ചെയ്ത്, പേയ്മെന്റ് ആപ്പിൽ Scan അമർത്തി ചിത്രം തിരഞ്ഞെടുക്കൂ.', 'या इसे सेव करें, फिर पेमेंट ऐप में Scan दबाकर तस्वीर चुनें।', 'ಅಥವಾ ಉಳಿಸಿ, ನಂತರ ಪಾವತಿ ಆ್ಯಪ್‌ನಲ್ಲಿ Scan ಒತ್ತಿ ಚಿತ್ರ ಆರಿಸಿ.'],
    'The picture is saved.': ['ചിത്രം സേവ് ചെയ്തു.', 'तस्वीर सेव हो गई।', 'ಚಿತ್ರ ಉಳಿಸಲಾಗಿದೆ.'],
    'Pay with a QR code instead': ['പകരം QR കോഡ് ഉപയോഗിച്ച് അടയ്ക്കൂ', 'इसके बजाय QR कोड से भेजें', 'ಬದಲಿಗೆ QR ಕೋಡ್‌ನಿಂದ ಪಾವತಿಸಿ'],
    'Pay with the UPI ID instead': ['പകരം UPI ID ഉപയോഗിച്ച് അടയ്ക്കൂ', 'इसके बजाय UPI ID से भेजें', 'ಬದಲಿಗೆ UPI ID ಯಿಂದ ಪಾವತಿಸಿ'],
    'Have you paid?': ['പണം അടച്ചോ?', 'क्या आपने पैसे भेज दिए?', 'ಪಾವತಿಸಿದಿರಾ?'],
    '{n} sponsored {a}': ['{n} {a} സ്പോൺസർ ചെയ്തു', '{n} ने {a} स्पॉन्सर किए', '{n} ಅವರು {a} ಪ್ರಾಯೋಜಿಸಿದ್ದಾರೆ'],
    /* RM_CLEAR */
    'Their gift helps wherever our family needs it most.': ['ഈ സമ്മാനം കുടുംബത്തിന് ഏറ്റവും ആവശ്യമുള്ളിടത്ത് സഹായിക്കും.', 'यह उपहार वहाँ मदद करता है जहाँ परिवार को सबसे ज़्यादा ज़रूरत है।', 'ಈ ಉಡುಗೊರೆ ಕುಟುಂಬಕ್ಕೆ ಹೆಚ್ಚು ಅಗತ್ಯವಿರುವ ಕಡೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ.'],
    'Would you like to help our family too?': ['നിങ്ങൾക്കും നമ്മുടെ കുടുംബത്തെ സഹായിക്കണോ?', 'क्या आप भी हमारे परिवार की मदद करना चाहेंगे?', 'ನೀವೂ ನಮ್ಮ ಕುಟುಂಬಕ್ಕೆ ಸಹಾಯ ಮಾಡಲು ಬಯಸುವಿರಾ?'],
    'Give any amount you like. It pays for family games, prizes and help for relatives.': ['ഇഷ്ടമുള്ള തുക നൽകാം. കുടുംബ കളികൾക്കും സമ്മാനങ്ങൾക്കും ബന്ധുക്കളെ സഹായിക്കാനും ഉപയോഗിക്കും.', 'जितना चाहें उतना दें। इससे परिवार के खेल, इनाम और रिश्तेदारों की मदद होती है।', 'ನಿಮಗೆ ಇಷ್ಟವಾದಷ್ಟು ನೀಡಿ. ಕುಟುಂಬದ ಆಟಗಳು, ಬಹುಮಾನಗಳು ಮತ್ತು ಸಂಬಂಧಿಕರ ಸಹಾಯಕ್ಕೆ ಬಳಸಲಾಗುತ್ತದೆ.'],
    'Click here to sponsor': ['സ്പോൺസർ ചെയ്യാൻ ഇവിടെ അമർത്തൂ', 'स्पॉन्सर करने के लिए यहाँ दबाएँ', 'ಪ್ರಾಯೋಜಿಸಲು ಇಲ್ಲಿ ಒತ್ತಿ'],
    '{n} is a sponsor': ['{n} ഒരു സ്പോൺസറാണ്', '{n} स्पॉन्सर हैं', '{n} ಅವರು ಪ್ರಾಯೋಜಕರು'],
    'You sponsored {a}': ['നിങ്ങൾ {a} സ്പോൺസർ ചെയ്തു', 'आपने {a} स्पॉन्सर किए', 'ನೀವು {a} ಪ್ರಾಯೋಜಿಸಿದ್ದೀರಿ'],
    'You are a sponsor': ['നിങ്ങൾ ഒരു സ്പോൺസറാണ്', 'आप स्पॉन्सर हैं', 'ನೀವು ಪ್ರಾಯೋಜಕರು'],
    'for “{t}”': ['“{t}” എന്ന പരിപാടിക്ക്', '“{t}” के लिए', '“{t}” ಗಾಗಿ'],
    'A sponsor in our family': ['നമ്മുടെ കുടുംബത്തിലെ ഒരു സ്പോൺസർ', 'हमारे परिवार के एक स्पॉन्सर', 'ನಮ್ಮ ಕುಟುಂಬದ ಒಬ್ಬ ಪ್ರಾಯೋಜಕರು'],
    'Do you want to sponsor too?': ['നിങ്ങൾക്കും സ്പോൺസർ ചെയ്യണോ?', 'क्या आप भी स्पॉन्सर करना चाहते हैं?', 'ನೀವೂ ಪ್ರಾಯೋಜಿಸಲು ಬಯಸುವಿರಾ?'],
    'Click here': ['ഇവിടെ അമർത്തൂ', 'यहाँ दबाएँ', 'ಇಲ್ಲಿ ಒತ್ತಿ'],
    'Yes, show my name and the amount': ['അതെ, എന്റെ പേരും തുകയും കാണിക്കാം', 'हाँ, मेरा नाम और राशि दिखाएँ', 'ಹೌದು, ನನ್ನ ಹೆಸರು ಮತ್ತು ಮೊತ್ತ ತೋರಿಸಿ'],
    'Yes, show only my name': ['അതെ, എന്റെ പേര് മാത്രം കാണിക്കാം', 'हाँ, केवल मेरा नाम दिखाएँ', 'ಹೌದು, ನನ್ನ ಹೆಸರು ಮಾತ್ರ ತೋರಿಸಿ'],
    'The admin always sees who paid. Relatives see it only after the admin has received the money.': ['ആരാണ് അടച്ചതെന്ന് അഡ്മിന് എപ്പോഴും കാണാം. അഡ്മിന് പണം കിട്ടിയ ശേഷം മാത്രമേ ബന്ധുക്കൾ ഇത് കാണൂ.', 'एडमिन को हमेशा दिखता है कि किसने भुगतान किया। रिश्तेदारों को यह तभी दिखेगा जब एडमिन को पैसा मिल जाए।', 'ಯಾರು ಪಾವತಿಸಿದರು ಎಂದು ಅಡ್ಮಿನ್‌ಗೆ ಯಾವಾಗಲೂ ಕಾಣುತ್ತದೆ. ಅಡ್ಮಿನ್‌ಗೆ ಹಣ ಬಂದ ನಂತರವೇ ಸಂಬಂಧಿಕರಿಗೆ ಇದು ಕಾಣುತ್ತದೆ.'],
    'After that a card shows your name and the amount to relatives.': ['അതിനു ശേഷം ഒരു കാർഡിൽ ബന്ധുക്കൾ നിങ്ങളുടെ പേരും തുകയും കാണും.', 'उसके बाद एक कार्ड पर रिश्तेदारों को आपका नाम और राशि दिखेगी।', 'ಅದರ ನಂತರ ಒಂದು ಕಾರ್ಡ್‌ನಲ್ಲಿ ಸಂಬಂಧಿಕರಿಗೆ ನಿಮ್ಮ ಹೆಸರು ಮತ್ತು ಮೊತ್ತ ಕಾಣುತ್ತದೆ.'],
    'Yes, and you may show my name': ['അതെ, എന്റെ പേര് കാണിക്കാം', 'हाँ, मेरा नाम दिखा सकते हैं', 'ಹೌದು, ನನ್ನ ಹೆಸರು ತೋರಿಸಬಹುದು'],
    'Yes, but do not show my name': ['അതെ, പക്ഷേ എന്റെ പേര് കാണിക്കരുത്', 'हाँ, पर मेरा नाम न दिखाएँ', 'ಹೌದು, ಆದರೆ ನನ್ನ ಹೆಸರು ತೋರಿಸಬೇಡಿ'],
    'The admin always sees who paid. Relatives see your name only after the admin has received the money.': ['ആരാണ് അടച്ചതെന്ന് അഡ്മിന് എപ്പോഴും കാണാം. അഡ്മിന് പണം കിട്ടിയ ശേഷം മാത്രമേ ബന്ധുക്കൾ നിങ്ങളുടെ പേര് കാണൂ.', 'किसने भेजा, यह एडमिन हमेशा देखते हैं। रिश्तेदार आपका नाम तभी देखते हैं जब एडमिन को पैसे मिल जाएँ।', 'ಯಾರು ಪಾವತಿಸಿದರು ಎಂದು ಅಡ್ಮಿನ್ ಯಾವಾಗಲೂ ನೋಡುತ್ತಾರೆ. ಅಡ್ಮಿನ್‌ಗೆ ಹಣ ತಲುಪಿದ ನಂತರವೇ ಸಂಬಂಧಿಕರು ನಿಮ್ಮ ಹೆಸರು ನೋಡುತ್ತಾರೆ.'],
    'I do not want to pay now': ['ഇപ്പോൾ അടയ്ക്കുന്നില്ല', 'अभी नहीं भेजना है', 'ಈಗ ಪಾವತಿಸುವುದಿಲ್ಲ'],
    'The admin now checks that {a} has arrived.': ['{a} കിട്ടിയോ എന്ന് അഡ്മിൻ ഇനി പരിശോധിക്കും.', 'अब एडमिन जाँचेंगे कि {a} पहुँचे या नहीं।', '{a} ತಲುಪಿದೆಯೇ ಎಂದು ಅಡ್ಮಿನ್ ಈಗ ಪರಿಶೀಲಿಸುತ್ತಾರೆ.'],
    'After that your name is shown with this activity.': ['അതിനു ശേഷം ഈ പരിപാടിക്കൊപ്പം നിങ്ങളുടെ പേര് കാണിക്കും.', 'उसके बाद इस गतिविधि के साथ आपका नाम दिखेगा।', 'ನಂತರ ಈ ಚಟುವಟಿಕೆಯೊಂದಿಗೆ ನಿಮ್ಮ ಹೆಸರು ಕಾಣಿಸುತ್ತದೆ.'],
    'Your name will not be shown to relatives.': ['നിങ്ങളുടെ പേര് ബന്ധുക്കളെ കാണിക്കില്ല.', 'आपका नाम रिश्तेदारों को नहीं दिखेगा।', 'ನಿಮ್ಮ ಹೆಸರನ್ನು ಸಂಬಂಧಿಕರಿಗೆ ತೋರಿಸುವುದಿಲ್ಲ.'],
    'Copied. Now open your payment app.': ['കോപ്പി ചെയ്തു. ഇനി പേയ്മെന്റ് ആപ്പ് തുറക്കൂ.', 'कॉपी हो गया। अब अपना पेमेंट ऐप खोलें।', 'ಕಾಪಿ ಆಯಿತು. ಈಗ ನಿಮ್ಮ ಪಾವತಿ ಆ್ಯಪ್ ತೆರೆಯಿರಿ.'],
    'Please press long on the UPI ID to copy it.': ['കോപ്പി ചെയ്യാൻ UPI ID-യിൽ അമർത്തിപ്പിടിക്കൂ.', 'कॉपी करने के लिए UPI ID को देर तक दबाएँ।', 'ಕಾಪಿ ಮಾಡಲು UPI ID ಮೇಲೆ ದೀರ್ಘವಾಗಿ ಒತ್ತಿ.'],
    'Sponsoring needs the new Apps Script (Sponsor.gs). Ask the admin to update it.': ['സ്പോൺസർഷിപ്പിന് പുതിയ Apps Script (Sponsor.gs) വേണം. അഡ്മിനോട് പറയൂ.', 'स्पॉन्सरशिप के लिए नया Apps Script (Sponsor.gs) चाहिए। एडमिन से कहें।', 'ಪ್ರಾಯೋಜಕತ್ವಕ್ಕೆ ಹೊಸ Apps Script (Sponsor.gs) ಬೇಕು. ಅಡ್ಮಿನ್‌ಗೆ ತಿಳಿಸಿ.'],
    'The admin still has to check your earlier payments. Please wait for that first.': ['നിങ്ങളുടെ മുൻ പണമടയ്ക്കലുകൾ അഡ്മിൻ പരിശോധിക്കാനുണ്ട്. ആദ്യം അതിനായി കാത്തിരിക്കൂ.', 'एडमिन को आपके पिछले भुगतान अभी जाँचने हैं। कृपया पहले उसका इंतज़ार करें।', 'ನಿಮ್ಮ ಹಿಂದಿನ ಪಾವತಿಗಳನ್ನು ಅಡ್ಮಿನ್ ಇನ್ನೂ ಪರಿಶೀಲಿಸಬೇಕು. ದಯವಿಟ್ಟು ಮೊದಲು ಕಾಯಿರಿ.'],
    'Only grown-ups can sponsor.': ['മുതിർന്നവർക്ക് മാത്രമേ സ്പോൺസർ ചെയ്യാനാകൂ.', 'केवल वयस्क ही स्पॉन्सर कर सकते हैं।', 'ವಯಸ್ಕರು ಮಾತ್ರ ಪ್ರಾಯೋಜಿಸಬಹುದು.'],
    'Hide this for a month': ['ഒരു മാസത്തേക്ക് മറയ്ക്കൂ', 'एक महीने के लिए छिपाएँ', 'ಒಂದು ತಿಂಗಳು ಮರೆಮಾಡಿ'],
    'You can sponsor a family activity': ['ഒരു കുടുംബ പരിപാടി സ്പോൺസർ ചെയ്യാം', 'आप परिवार की कोई गतिविधि स्पॉन्सर कर सकते हैं', 'ನೀವು ಕುಟುಂಬದ ಚಟುವಟಿಕೆಗೆ ಪ್ರಾಯೋಜಕರಾಗಬಹುದು']
  };
  window.RMSponsor = { askWinners: askWinners, open: open, homeHtml: homeHtml, tipOk: tipOk, feedOk: feedOk, news: news, asked: asked, adminTools: adminTools, by: byCard, _qr: qrMake };
})();
