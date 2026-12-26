/* RootMap · "Know Your Family" · Dec 23
 * A relative invites others; everyone answers the same 7 picture questions from the family tree, together or days later,
 * and compares. No typing, no clock. The questions are made here from the tree on screen; backend/Game.gs keeps the game and the scores.
 * Loaded after index.html's main script; talks to it through window.RM_BRIDGE. Entry: RMGame.open(), RMGame.cardInfo().
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  var KEY = 'rm_game_v1', WANT = 7, LEAST = 5;
  var G = { g: null, i: 0, ans: [], pick: {}, find: '', all: false, screen: '', sent: {}, list: null, old: false, timer: null, solo: false, link: null, imgs: [] };

  /* ------------------------------ small helpers ------------------------------ */
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function S() { return B().S; }
  function P(id) { return S().byId && S().byId[id]; }
  function first(id) { var p = P(id); return p ? p.name.split(/\s+/)[0] : tr('a relative'); }
  function store() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function save(ch) { var s = Object.assign(store(), ch); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage full */ } return s; }
  function myId() { var m = B().member && B().member(); return m && P(m.id) ? m.id : ''; }
  function guest() { var s = store(); if (!s.guest) s = save({ guest: 'v' + rnd(20) }); return s.guest; }
  function rnd(n) { var a = new Uint8Array(n), c = 'abcdefghijklmnopqrstuvwxyz0123456789', o = ''; crypto.getRandomValues(a); for (var i = 0; i < n; i++) o += c[a[i] % 36]; return o; }
  function hasPic(p) { return !!p && /^https:\/\//i.test(p.photo_url || ''); }
  function av(id, cls) { var p = P(id); return '<span class="gm-av ' + (cls || '') + '">' + (p ? B().avatarInner(p) : '👤') + '</span>'; }
  function shuffle(l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
  function online(id) { return !!(S().act && S().act.online.indexOf(id) !== -1); }
  function call(action, args) { return B().socialApiSoft(action, args || {}).then(function (d) { G.old = false; return d; }, function (e) { if (/Unknown action/.test(e.message)) { G.old = true; e.message = tr('The game needs the new Apps Script (Game.gs). Ask the admin to update it.'); } throw e; }); }
  function link(id, to) { var L = B().lang(); return location.origin + location.pathname + '#game=' + id + (to ? '&to=' + encodeURIComponent(to) : '') + (L && L !== 'en' ? '&l=' + L : ''); }

  /* ------------------------------ questions ------------------------------ */
  function living(p) { return !B().isDeceased(p); }
  function kids(id) { return (S().childrenOf[id] || []).filter(P); }
  /** Someone who passed away is only ever the answer to "who is the father / grandmother of…", and never within a year of the loss. */
  function elder(p) {
    if (living(p)) return true;
    var d = String(p.death_date || ''), y = (d.match(/\d{4}/) || [])[0];
    if (y) { var t = /^\d{4}-\d{2}-\d{2}$/.test(d) ? Date.parse(d) : Date.parse(y + '-12-31'); return Date.now() - t > 366 * 864e5; }
    return kids(p.id).some(function (k) { return kids(k).length; }); // no date written: only grandparents of someone
  }
  function mates(id) { return (S().unionsOf[id] || []).filter(function (x) { return P(x.spouseId); }); }
  function born(p, k) { var t = p[k + '_type']; return P(p[k + '_id']) && !B().isPh(P(p[k + '_id'])) && (!t || t === 'biological') ? p[k + '_id'] : ''; } // adopted / step: never a quiz question
  /** How far everyone is from the players, so that questions are about people they can know. */
  function distances(seeds) {
    var d = {}, q = [];
    seeds.forEach(function (x) { if (P(x)) { d[x] = 0; q.push(x); } });
    for (var i = 0; i < q.length; i++) {
      var p = P(q[i]);
      [p.father_id, p.mother_id].concat(kids(p.id), mates(p.id).map(function (x) { return x.spouseId; })).forEach(function (x) { if (P(x) && d[x] === undefined) { d[x] = d[p.id] + 1; q.push(x); } });
    }
    return d;
  }
  function makeQuestions(players) {
    var norm = B().norm, gen = S().gen || {}, used = store().used || [], dist = distances(players);
    var all = S().data.people.filter(function (p) { return /^P[\w-]{1,30}$/.test(p.id) && P(p.id) && !B().isPh(p) && p.name && (p.gender === 'male' || p.gender === 'female'); });
    var live = all.filter(living), count = {}; all.forEach(function (p) { var n = norm(p.name); count[n] = (count[n] || 0) + 1; });
    var rank = {}; live.forEach(function (p) { rank[p.id] = (dist[p.id] === undefined ? 9 : dist[p.id]) + Math.random() * 3; });
    var order = function (l, kind) { return l.slice().sort(function (a, b) { return rank[a.id] + (used.indexOf(kind + a.id) !== -1 ? 20 : 0) - rank[b.id] - (used.indexOf(kind + b.id) !== -1 ? 20 : 0); }); };
    var out = [], busy = {};
    var ask = function (kind, s, ans, pool) {
      if (busy[s.id] || busy[ans.id]) return false;
      var names = {}; names[norm(ans.name)] = 1; if (s.id !== ans.id) names[norm(s.name)] = 1;
      var wrong = pool.filter(function (p) { return p.id !== s.id && p.id !== ans.id && p.gender === ans.gender; })
        .map(function (p) { return [p, Math.abs((gen[p.id] || 1) - (gen[ans.id] || 1)) * 2 + (living(p) === living(ans) ? 0 : 1) + Math.min(dist[p.id] === undefined ? 9 : dist[p.id], 9) / 5 + Math.random() * 2]; })
        .sort(function (a, b) { return a[1] - b[1]; }).map(function (x) { return x[0]; })
        .filter(function (p) { var n = norm(p.name); if (names[n]) return false; names[n] = 1; return true; }).slice(0, 3);
      if (wrong.length < 2) return false;
      var o = shuffle([ans].concat(wrong)).map(function (p) { return p.id; });
      out.push({ k: kind, s: s.id, o: o, a: o.indexOf(ans.id) }); busy[s.id] = busy[ans.id] = 1;
      return true;
    };
    // round 1: who is this? (living people with a photo, not the players themselves)
    var photos = order(live.filter(function (p) { return hasPic(p) && players.indexOf(p.id) === -1; }), 'photo');
    for (var i = 0, n = 0; i < photos.length && n < 4; i++) if (ask('photo', photos[i], photos[i], live)) n++;
    // round 2: who belongs to whom?
    var single = function (p) { return count[norm(p.name)] === 1; }, sp = function (id) { return mates(id).map(function (x) { return x.spouseId; }); };
    var olds = all.filter(elder), rel = [];
    var no = function (l, ids) { return l.filter(function (p) { return ids.indexOf(p.id) === -1; }); };
    var parent = function (k) { return function (s) { var a = P(born(s, k)); return !!a && elder(a) && ask(k, s, a, no(olds, sp(s.id).concat(kids(s.id)))); }; };
    var maker = {
      father: parent('father'), mother: parent('mother'),
      spouse: function (s) {
        var m = mates(s.id); if (m.length !== 1 || (m[0].union.status && ['married', 'unknown'].indexOf(m[0].union.status) === -1)) return false;
        var a = P(m[0].spouseId); if (!living(a) || B().isPh(a) || mates(a.id).length !== 1 || a.gender === s.gender) return false;
        var near = {}; [s.father_id, s.mother_id].forEach(function (x) { if (!P(x)) return; near[x] = 1; kids(x).forEach(function (y) { near[y] = 1; kids(y).forEach(function (z) { near[z] = 1; }); }); [P(x).father_id, P(x).mother_id].forEach(function (g) { if (P(g)) { near[g] = 1; kids(g).forEach(function (u) { near[u] = 1; }); } }); });
        kids(s.id).forEach(function (x) { near[x] = 1; sp(x).forEach(function (y) { near[y] = 1; }); });
        return ask('spouse', s, a, live.filter(function (p) { return !near[p.id] && mates(p.id).length; })); // other choices are married adults, never close blood relatives
      },
      child: function (s) {
        var side = s.gender === 'male' ? 'father' : 'mother', c = shuffle(kids(s.id)).map(P).filter(function (p) { return living(p) && !B().isPh(p) && born(p, side) === s.id && p.gender; })[0];
        return !!c && ask('child', s, c, no(live, sp(s.id)).filter(function (p) { return P(p[side + '_id']) && p[side + '_id'] !== s.id; }));
      },
      sib: function (s) {
        if (!born(s, 'father')) return false;
        var c = shuffle(kids(s.father_id)).map(P).filter(function (p) { return p.id !== s.id && living(p) && !B().isPh(p) && born(p, 'father') && p.gender; })[0];
        return !!c && ask('sib', s, c, no(live, sp(s.id).concat(kids(s.id), [s.father_id, s.mother_id])).filter(function (p) { return P(p.father_id) && p.father_id !== s.father_id && (!p.mother_id || p.mother_id !== s.mother_id); }));
      },
      grand: function (s) {
        var gp = []; ['father', 'mother'].forEach(function (k) { var x = P(born(s, k)); if (x) ['father', 'mother'].forEach(function (j) { if (born(x, j)) gp.push(x[j + '_id']); }); });
        var a = shuffle(gp).map(P).filter(elder)[0], full = [s.father_id, s.mother_id].filter(P);
        full.forEach(function (x) { gp.push(P(x).father_id, P(x).mother_id); });
        return !!a && ask('grand', s, a, no(olds, gp.concat(full, sp(s.id), kids(s.id))));
      }
    };
    var kinds = shuffle(['father', 'mother', 'spouse', 'child', 'sib', 'grand']), dead = 0, k = 0;
    while (out.length < WANT && dead < kinds.length) {
      var kind = kinds[k++ % kinds.length], l = order(live.filter(single), kind), hit = l.some(function (s) { return !busy[s.id] && maker[kind](s); });
      dead = hit ? 0 : dead + 1;
    }
    return out;
  }
  function remember(q) { save({ used: q.map(function (x) { return x.k + x.s; }).concat(store().used || []).slice(0, 80) }); }
  function qText(q) {
    var s = P(q.s), a = P(q.o[q.a]), f = a && a.gender === 'female';
    return tf(q.k === 'photo' ? 'Who is this?' : q.k === 'father' ? 'Who is the father of {n}?' : q.k === 'mother' ? 'Who is the mother of {n}?'
      : q.k === 'child' ? (f ? 'Who is the daughter of {n}?' : 'Who is the son of {n}?') : q.k === 'sib' ? (f ? 'Who is the sister of {n}?' : 'Who is the brother of {n}?')
        : q.k === 'spouse' ? (f ? 'Who is the wife of {n}?' : 'Who is the husband of {n}?') : (f ? 'Who is the grandmother of {n}?' : 'Who is the grandfather of {n}?'), { n: s ? s.name : '…' });
  }
  function family(id) { // "daughter of Abdul & Fathima"
    var p = P(id), l = p ? [P(p.father_id), P(p.mother_id)].filter(function (x) { return x && !B().isPh(x); }) : [];
    if (!l.length) return '';
    var w = tr(p.gender === 'female' ? 'daughter of' : 'son of'), n = l.map(function (x) { return x.name; }).join(' & ');
    return B().lang() === 'hi' ? n + ' ' + w : w + ' ' + n; // Hindi says the names first
  }

  /* ------------------------------ the sheet ------------------------------ */
  function show(screen, html) {
    css(); clearTimeout(G.timer); G.screen = screen;
    if (!$('#gmBody') && window.RMStreak && window.RMStreak._hide) window.RMStreak._hide(); // no streak card over the game
    if (!$('#gmBody')) { B().openSheet('<div id="gmBody" class="no-tr"></div>'); $('#sheetContent').onclick = null; }
    $('#gmBody').innerHTML = html;
    var sb = $('.sheet-body'); if (sb) sb.scrollTop = 0;
  }
  function head(ico, t, sub) { return '<h2 class="gm-h">' + ico + ' ' + esc(t) + '</h2>' + (sub ? '<p class="gm-sub">' + esc(sub) + '</p>' : ''); }
  function btn(attr, text, cls) { return '<button type="button" class="btn ' + (cls || 'ok') + ' gm-big" ' + attr + '>' + text + '</button>'; }

  /* ---- 1. lobby ---- */
  function open() {
    if (!B() || !B().ready()) return;
    if (G.link) { openLink(); return; }
    lobby(); refresh();
  }
  function lobby() {
    var me = myId(), l = (me && games()) || [], w = l.filter(waiting), rest = l.filter(function (g) { return !waiting(g); }).slice(0, 6);
    var row = function (g, turn) {
      var who = g.host === me ? g.invited.concat(g.plays.map(function (p) { return p.p; })).filter(function (x, i, a) { return x && x !== me && a.indexOf(x) === i; })[0] || me : g.host;
      var best = g.plays.slice().sort(function (a, b) { return b.s - a.s; })[0];
      return '<button type="button" class="gm-row' + (turn ? ' turn' : '') + '" data-gm-game="' + esc(g.id) + '">' + av(who) + '<span class="gm-g"><b>' + esc(g.host === me ? tr('Your game') : tf('Game from {n}', { n: first(g.host) })) + '</b><small>' +
        esc(best ? '👑 ' + pname(best) + ' ' + best.s + '/' + g.q.length : tr('Nobody has played yet')) + '</small></span><em>' + esc(turn ? tr('Play') : tr('Scores')) + ' ›</em></button>';
    };
    show('lobby', head('🎮', tr('Know Your Family'), tr('7 picture questions about our own family. Invite a relative, both answer, and see who knows the family best!')) +
      (w.length ? '<div class="gm-t">' + esc(tr('Your turn')) + '</div>' + w.map(function (g) { return row(g, true); }).join('') : '') +
      btn('data-gm-invite', '👨‍👩‍👧 ' + esc(tr('Invite and play'))) + btn('data-gm-solo', '▶ ' + esc(tr('Practise alone')), 'light') +
      (rest.length ? '<div class="gm-t">' + esc(tr('Recent games')) + '</div>' + rest.map(function (g) { return row(g, false); }).join('') : ''));
  }
  function games() { var s = store(); return s.me === myId() ? s.list || [] : []; }
  function waiting(g) { return !g.done && !(store().done || {})[g.id] && Date.now() - Date.parse(g.at) < 14 * 864e5; }
  function refresh() {
    var me = myId(); if (!me) return Promise.resolve();
    return call('gameList').then(function (d) {
      if (me !== myId()) return;
      var before = games().filter(waiting).length; // a game started a moment ago may not be in the answer yet
      var fresh = games().filter(function (g) { return Date.now() - Date.parse(g.at) < 36e5 && !d.games.some(function (x) { return x.id === g.id; }); });
      save({ list: fresh.concat(d.games).slice(0, 20), me: me });
      if (G.screen === 'lobby' && $('#gmBody')) lobby();
      if (before !== games().filter(waiting).length) { try { B().rerenderHome(); } catch (e) { /* not on Home */ } }
    }).catch(function () { /* old Apps Script or weak signal: the lobby still works */ });
  }
  function keep(g) { if (!myId()) return; var l = games().filter(function (x) { return x.id !== g.id; }); l.unshift(g); save({ list: l.slice(0, 20), me: myId() }); }

  /* ---- 2. choose who to play with ---- */
  function invite() {
    if (!myId()) { B().ensureMember(function () { invite(); }, tr('Log in once, so your relatives know who is inviting them.')); return; }
    if (makeQuestions([myId()]).length < LEAST) { thin(); return; }
    G.pick = {}; G.find = ''; G.all = false;
    show('invite', head('👨‍👩‍👧', tr('Who do you want to play with?'), tr('Tap one or more faces.')) +
      '<input id="gmFind" type="search" autocomplete="off" placeholder="' + esc(tr('Search a name')) + '"><div id="gmFaces" class="gm-faces"></div>' +
      '<div class="gm-bar">' + btn('data-gm-create id="gmGo"', '') + '</div>');
    $('#gmFind').oninput = function () { G.find = this.value; faces(); };
    faces();
  }
  function people() {
    var me = myId(), near = {}; B().connectedOf(me).forEach(function (x, i) { near[x.id] = i + 1; });
    var sc = function (p) { return (online(p.id) ? 0 : B().hasJoined(p.id) ? 1000 : 2000) + (near[p.id] || 900); };
    return S().data.people.filter(function (p) { return P(p.id) && p.id !== me && /^P[\w-]{1,30}$/.test(p.id) && living(p) && !B().isPh(p); }).sort(function (a, b) { return sc(a) - sc(b) || (a.name < b.name ? -1 : 1); });
  }
  function faces() {
    var q = B().norm(G.find).trim(), l = people().filter(function (p) { return !q || B().norm(p.name + ' ' + (p.alt_name || '')).indexOf(q) !== -1; }), n = Object.keys(G.pick).length;
    var cut = q || G.all ? 60 : 9;
    $('#gmFaces').innerHTML = l.filter(function (p, i) { return i < cut || G.pick[p.id]; }).map(function (p) {
      return '<button type="button" class="gm-face' + (G.pick[p.id] ? ' on' : '') + '" aria-pressed="' + !!G.pick[p.id] + '" data-gm-pick="' + esc(p.id) + '">' + av(p.id, online(p.id) ? 'live' : '') + '<b>' + esc(p.name) + '</b><small>' + (online(p.id) ? '🟢 ' + esc(tr('Online')) : B().hasJoined(p.id) ? '' : esc(tr('on WhatsApp'))) + '</small></button>';
    }).join('') + (l.length > cut ? '<button type="button" class="gm-face more" data-gm-all>＋<b>' + esc(tr('Show more')) + '</b></button>' : '') + (l.length ? '' : '<p class="muted">' + esc(tr('No one found')) + '</p>');
    $('#gmGo').innerHTML = n ? '✉️ ' + esc(tf('Invite {n} and play', { n: n })) : '📤 ' + esc(tr('Share in a WhatsApp group'));
  }
  function thin() {
    show('thin', head('🌱', tr('A few more relatives are needed'), tr('The questions come from our own family tree. Add some more people and photos, and the game opens by itself.')) +
      btn('data-gm-add', '➕ ' + esc(tr('Add family members'))));
  }

  /* ---- 3. create and share ---- */
  function create(ids) {
    var me = myId(), q = makeQuestions([me].concat(ids)); if (q.length < LEAST) { thin(); return; }
    remember(q);
    G.solo = false; G.sent = {};
    G.g = { id: 'K' + rnd(9), at: new Date().toISOString(), host: me, q: q, invited: ids, plays: [], on: [], done: false };
    keep(G.g); ready(); push(G.g, ids);
    if (!ids.length) shareGame('');
  }
  /** The game goes to the server while the player already shares or plays. Joined relatives get a RootMap chat message. */
  function push(g, ids) {
    g.saving = sendNew(g, 3).then(function () {
      g.saved = true;
      ids.filter(function (x) { return B().hasJoined(x); }).forEach(function (x) {
        G.sent[x] = 1; paintSent();
        B().socialApiSoft('sendMessage', { to: x, text: inviteText(g, x), cid: 'gm' + g.id + x }).then(function () { G.sent[x] = 2; }, function () { G.sent[x] = 3; }).then(paintSent);
      });
    }).catch(function (e) { g.failed = e.message; if (G.g === g && (G.screen === 'ready' || G.screen === 'result')) B().toast(e.message, true); paintSent(); throw e; });
    g.saving.catch(function () { /* shown above */ });
  }
  function sendNew(g, tries) {
    return call('gameNew', { id: g.id, q: g.q, invited: g.invited }).catch(function (e) {
      if (!e.retry || tries < 2) throw e;
      return new Promise(function (r) { setTimeout(r, 2500); }).then(function () { return sendNew(g, tries - 1); });
    });
  }
  function inviteText(g, to) {
    var mine = g.plays.filter(function (p) { return p.me; })[0];
    return '🎮 ' + tr('Know Your Family') + '\n' + (mine ? tf('I got {s} out of {n}. Can you beat me?', { s: mine.s, n: g.q.length }) : tr('I am playing a game about our own family. Come and play with me!')) + '\n' + tr('Tap to play, no typing:') + '\n👉 ' + link(g.id, to);
  }
  function shareGame(to) { if (G.g) B().waShare(inviteText(G.g, to)); }
  function ready() {
    var g = G.g;
    show('ready', head('✅', tr('Your game is ready'), g.invited.length ? tr('They get the same questions as you. They can play now or later.') : tr('Share it, then play your turn.')) +
      '<div id="gmSent">' + sentHtml() + '</div>' + btn('data-gm-share=""', '📤 ' + esc(tr('Share in a WhatsApp group')), 'light') + btn('data-gm-play', '▶ ' + esc(tr('Play my turn now'))));
  }
  function sentHtml() {
    return G.g.invited.map(function (x) {
      var j = B().hasJoined(x), st = G.sent[x];
      return '<div class="gm-row">' + av(x, online(x) ? 'live' : '') + '<span class="gm-g"><b>' + esc(P(x) ? P(x).name : '') + '</b><small>' + esc(!j ? tr('Send the link on WhatsApp') : st === 2 ? '✓ ' + tr('Invited in RootMap chat') : st === 3 || G.g.failed ? '⚠ ' + tr('Not sent. Use WhatsApp.') : tr('Sending…')) + '</small></span>' +
        '<button type="button" class="btn ' + (j ? 'light' : 'ok') + ' small" data-gm-share="' + esc(x) + '">WhatsApp</button></div>';
    }).join('');
  }
  function paintSent() { var e = $('#gmSent'); if (e && G.screen === 'ready') e.innerHTML = sentHtml(); }

  /* ---- 4. play ---- */
  function begin(g) {
    G.g = g; var s = store(), cur = s.cur && s.cur.id === g.id ? s.cur : null; // closed half way: go on from there
    G.ans = !G.solo && cur ? cur.a.slice(0, g.q.length) : []; G.i = G.ans.length;
    G.imgs = []; g.q.forEach(function (q) { [q.s].concat(q.o).forEach(function (x) { var p = P(x); if (hasPic(p)) { var im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = p.photo_url; G.imgs.push(im); } }); });
    if (!G.solo) (g.saving || Promise.resolve()).then(function () { return call('gameStart', { id: g.id, guest: guest(), as: g.to || '' }); }).catch(function () { /* only shows "playing now" */ });
    if (G.i >= g.q.length) finish(); else question();
  }
  function question() {
    var g = G.g, q = g.q[G.i], pic = q.k === 'photo', s = P(q.s);
    show('play', '<div class="gm-dots">' + g.q.map(function (x, i) { return '<i class="' + (i < G.i ? (G.ans[i] === x.a ? 'ok' : 'no') : i === G.i ? 'now' : '') + '"></i>'; }).join('') + '</div>' +
      (pic ? '<div class="gm-photo">' + (hasPic(s) ? '<img alt="" referrerpolicy="no-referrer" src="' + esc(s.photo_url) + '">' : clue(q.s)) + '</div>' : '<div class="gm-who">' + av(q.s, 'big') + '</div>') +
      '<div class="gm-q"><b>' + esc(qText(q)) + '</b>' + (B().canSpeak() ? '<button type="button" class="gm-say" data-gm-say aria-label="' + esc(tr('Listen')) + '">🔊</button>' : '') + '</div>' +
      '<div class="gm-o' + (pic ? ' names' : '') + '">' + q.o.map(function (x, i) { return '<button type="button" data-gm-a="' + i + '">' + (pic ? '' : av(x)) + '<b>' + esc(P(x) ? P(x).name : '—') + '</b></button>'; }).join('') + '</div><div id="gmFb" aria-live="polite"></div>');
    var im = $('.gm-photo img'); if (im) im.onerror = function () { im.parentNode.innerHTML = clue(q.s); };
    if (B().voiceOn()) setTimeout(function () { if (G.screen === 'play' && G.g === g && g.q[G.i] === q && G.ans.length === G.i && $('#gmBody')) say(); }, 350);
  }
  function clue(id) { return '<span class="gm-clue">🧩<b>' + esc(family(id) || tr('The photo did not open. Take a guess!')) + '</b></span>'; }
  function say() { var q = G.g.q[G.i]; if (q) B().say([{ raw: qText(q) }].concat(q.o.map(function (x) { return { raw: P(x) ? P(x).name : '' }; }))); }
  function hush() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* none */ } }
  function answer(i) {
    var g = G.g, q = g.q[G.i]; if (!q || G.ans.length !== G.i) return;
    hush(); G.ans.push(i); if (!G.solo) save({ cur: { id: g.id, a: G.ans } });
    var ok = i === q.a, right = q.o[q.a], p = P(right);
    Array.prototype.forEach.call(document.querySelectorAll('.gm-o button'), function (b, n) { b.disabled = true; b.className = n === q.a ? 'ok' : n === i ? 'no' : 'dim'; });
    var gone = p && !living(p), more = q.k === 'photo' ? family(right) : '';
    $('#gmFb').innerHTML = '<div class="gm-fb ' + (ok ? 'ok' : 'no') + '"><span class="gm-g"><b>' + (ok ? '✓ ' + esc(tr('Correct!')) : esc(tf('It is {n}', { n: p ? p.name : '' }))) + (gone ? ' 🕊️' : '') + '</b>' + (more ? '<small>' + esc(more) + '</small>' : '') + '</span>' +
      '<button type="button" class="btn ok" data-gm-next>' + esc(tr(G.i + 1 < g.q.length ? 'Next' : 'See scores')) + ' ›</button></div>';
  }
  function next() { G.i++; if (G.i < G.g.q.length) question(); else finish(); }

  /* ---- 5. scores ---- */
  function finish() {
    var g = G.g; if (G.solo) { result(); return; }
    var s = store(), done = s.done || {}; done[g.id] = G.ans; var ks = Object.keys(done); while (ks.length > 40) delete done[ks.shift()];
    save({ done: done, cur: null });
    if (myId()) { submit(g); result(); } else whoAreYou();
  }
  function score(q, a) { return q.filter(function (x, i) { return a[i] === x.a; }).length; }
  /** A visitor who is not logged in: one tap or one word, so the family sees whose score it is. */
  function whoAreYou() {
    var g = G.g, to = g.to && P(g.to) && !(g.plays || []).some(function (p) { return p.v && p.p === g.to; }) ? g.to : '';
    show('name', head('🎉', tf('You got {s} out of {n}!', { s: score(g.q, G.ans), n: g.q.length }), tf('Tell {n} who played', { n: first(g.host) })) +
      (to ? btn('data-gm-iam="' + esc(to) + '"', av(to) + ' ' + esc(tf('I am {n}', { n: P(to).name }))) + '<div class="gm-or">' + esc(tr('or')) + '</div>' : '') +
      '<form id="gmName"><input name="n" maxlength="40" autocomplete="name" placeholder="' + esc(tr('Your name')) + '" value="' + esc(B().savedSubmitter().name || '') + '"><button class="btn ' + (to ? 'light' : 'ok') + ' gm-big" type="submit">' + esc(tr('Show the scores')) + '</button></form>');
    $('#gmName').onsubmit = function (e) { e.preventDefault(); var n = this.n.value.trim(); if (!n) { this.n.focus(); return; } g.name = n; g.as = ''; submit(g); result(); };
  }
  function submit(g) {
    var a = (store().done || {})[g.id]; if (!a) return Promise.resolve();
    var out = store().out || {}; out[g.id] = { name: g.name || '', as: g.as || '' }; save({ out: out });
    g.sending = true; g.err = '';
    return (g.saving || Promise.resolve()).then(function () { return call('gameDone', { id: g.id, answers: a, guest: guest(), name: g.name || '', as: g.as || '' }); }).then(function (d) {
      var o = store().out || {}; delete o[g.id];
      var gs = store().asGuest || {}; if (myId()) delete gs[g.id]; else gs[g.id] = 1; save({ out: o, asGuest: gs });
      take(g, d);
    }).catch(function (e) { g.err = e.message; }).then(function () { g.sending = false; if (G.g === g && G.screen === 'result') { result(true); poll(0); } });
  }
  function take(g, d) { g.plays = d.plays; g.on = d.on; g.done = d.done; g.invited = d.invited; keep({ id: g.id, at: g.at, host: g.host, q: g.q, invited: g.invited, plays: g.plays, on: g.on, done: g.done }); }
  /** Results made while offline, or as a visitor before logging in, are sent again when the page opens. */
  function flush() {
    var s = store(), l = Object.keys(s.out || {}); if (myId()) l = l.concat(Object.keys(s.asGuest || {}));
    l.filter(function (x, i) { return l.indexOf(x) === i && (s.done || {})[x]; }).slice(0, 5).forEach(function (id) {
      var o = (s.out || {})[id] || {};
      call('gameDone', { id: id, answers: s.done[id], guest: guest(), name: o.name || '', as: o.as || '' }).then(function () { var n = store(), a = n.out || {}, b = n.asGuest || {}; delete a[id]; if (myId()) delete b[id]; save({ out: a, asGuest: b }); }, function (e) {
        if (!e.retry && !G.old) { var n = store(), a = n.out || {}; delete a[id]; save({ out: a }); }
      });
    });
  }
  function pname(p) { return p.p && P(p.p) ? P(p.p).name : p.n || tr('A relative'); }
  function result(again) {
    var g = G.g, me = myId(), a = G.solo ? G.ans : (store().done || {})[g.id], mineSrv = (g.plays || []).filter(function (p) { return p.me; })[0];
    if (mineSrv && mineSrv.a) a = mineSrv.a;
    var plays = (g.plays || []).slice(), n = g.q.length, sc = a ? score(g.q, a) : 0;
    if (!mineSrv && a && !G.solo) plays.push({ p: me || g.as || '', n: g.name || '', v: !!me, s: sc, d: new Date().toISOString(), a: a, me: true });
    plays.sort(function (x, y) { return y.s - x.s || (x.d < y.d ? -1 : 1); });
    var top = plays[0] && plays[0].s, tops = plays.filter(function (p) { return p.s === top; }), iWin = tops.some(function (p) { return p.me; });
    var on = g.on || [], wait = (g.invited || []).filter(function (x) { return x !== me && P(x) && !plays.some(function (p) { return p.p === x; }); });
    var line = G.solo ? tr(sc === n ? 'Perfect! You know everyone!' : sc >= n / 2 ? 'Well done! You know your family.' : 'Nice try! Every game teaches you a relative.') : plays.length < 2 ? tr('Now it is their turn. You will see their score here.') : iWin && tops.length > 1 ? tr('It is a tie! Both win 🤝') : iWin ? tr('You know the family best! 👑') : tf('{n} knows the family best! 👑', { n: pname(plays[0]).split(/\s+/)[0] });
    var rank = 0, last = -1, html = head(sc === n ? '🏆' : '🎉', a ? tf('You got {s} out of {n}!', { s: sc, n: n }) : tr('Scores'), line);
    if (!G.solo) {
      html += '<div class="gm-list">' + plays.map(function (p, i) { if (p.s !== last) { rank = i; last = p.s; } return '<div class="gm-row' + (p.me ? ' self' : '') + '"><span class="gm-m">' + (['🥇', '🥈', '🥉'][rank] || rank + 1) + '</span>' + av(p.p) + '<span class="gm-g"><b>' + esc(p.me ? tr('You') : pname(p)) + '</b>' + (p.v || p.me ? '' : '<small>' + esc(tr('Not logged in')) + '</small>') + '</span><b class="gm-s">' + p.s + '<small>/' + n + '</small></b></div>'; }).join('') +
        wait.map(function (x) { var pl = on.some(function (o) { return o.p === x; }); return '<div class="gm-row wait">' + av(x, online(x) ? 'live' : '') + '<span class="gm-g"><b>' + esc(P(x).name) + '</b><small>' + (pl ? '🎮 ' + esc(tr('Playing now…')) : '⏳ ' + esc(tr('Has not played yet'))) + '</small></span>' + (pl ? '' : '<button type="button" class="btn light small" data-gm-share="' + esc(x) + '">' + esc(tr('Remind')) + '</button>') + '</div>'; }).join('') +
        on.filter(function (o) { return !o.p || wait.indexOf(o.p) === -1 && !plays.some(function (p) { return p.p === o.p; }) && o.p !== me; }).map(function (o) { return '<div class="gm-row wait">' + av(o.p) + '<span class="gm-g"><b>' + esc(pname(o)) + '</b><small>🎮 ' + esc(tr('Playing now…')) + '</small></span></div>'; }).join('') + '</div>';
      if (g.sending) html += '<p class="gm-note">' + esc(tr('Saving your score…')) + '</p>';
      if (g.err) html += '<div class="gm-note bad">⚠ ' + esc(g.err) + ' <button type="button" class="btn light small" data-gm-retry>' + esc(tr('Try again')) + '</button></div>';
      if (!a) html += btn('data-gm-play', '▶ ' + esc(tr('Play')));
      var pts = !!(window.RMStreak && window.RMStreak.live()); // RM_ONLY
      if (!me) html += '<div class="gm-note">' + esc(tr('Log in to keep this score.')) + btn('data-gm-login', esc(tr('Log in')), 'light') + '</div>';
      else if (pts && plays.some(function (p) { return !p.me && !p.v; }) && plays.filter(function (p) { return p.v; }).length < 2) html += '<p class="gm-note">🔥 ' + esc(tr('Leaderboard points come when a logged-in relative finishes this game too.')) + '</p>';
      html += btn('data-gm-share=""', '📤 ' + esc(tr('Challenge more family')));
    }
    html += G.solo ? btn('data-gm-invite', '👨‍👩‍👧 ' + esc(tr('Invite and play'))) + btn('data-gm-solo', '🔁 ' + esc(tr('Practise again')), 'light')
      : me ? btn('data-gm-again', '🔁 ' + esc(tr('New questions, same people')), 'light') : '';
    if (window.RMSpin && window.RMSpin.canAdd && window.RMSpin.canAdd()) html += '<button type="button" class="btn light gm-big" data-sp-add>🍀 ' + esc(tr('Add your family & try your luck')) + '</button>'; // RM_SPIN2_GAME
    if (a) html += '<details class="gm-rev"' + (again && $('.gm-rev') && $('.gm-rev').open ? ' open' : '') + '><summary>' + esc(tr('See the answers')) + '</summary>' + g.q.map(function (q, i) {
      var r = q.o[q.a], who = plays.filter(function (p) { return !p.me && p.a && p.a[i] === q.a; });
      return '<div class="gm-row"><span class="gm-m">' + (a[i] === q.a ? '✅' : '❌') + '</span>' + av(r) + '<span class="gm-g"><small>' + esc(qText(q)) + '</small><b>' + esc(P(r) ? P(r).name : '') + '</b>' + (who.length ? '<small>✓ ' + esc(who.map(function (p) { return pname(p).split(/\s+/)[0]; }).join(', ')) + '</small>' : '') + '</span></div>';
    }).join('') + '</details>';
    var sb = $('.sheet-body'), y = again && sb ? sb.scrollTop : 0;
    show('result', html); if (sb && y) sb.scrollTop = y;
  }
  /** While the scores are on screen: look for the others every few seconds, then less and less, then stop. */
  function poll(n) {
    clearTimeout(G.timer); if (G.solo || n > 24) return;
    var g = G.g;
    G.timer = setTimeout(function () {
      if (G.g !== g || G.screen !== 'result' || !$('#gmBody')) return;
      if (document.hidden) { poll(n); return; }
      call('gameGet', { id: g.id, guest: guest() }).then(function (d) {
        if (G.g !== g || G.screen !== 'result' || !$('#gmBody')) return;
        var a = JSON.stringify([g.plays, g.on]), had = g.plays.length; take(g, d);
        if (JSON.stringify([g.plays, g.on]) !== a) { result(true); if (g.plays.length > had) { n = 0; if (window.RMStreak && myId()) window.RMStreak.refresh(); } }
        poll(n + 1);
      }, function () { if (G.g === g) poll(n + 2); });
    }, n < 10 ? 6000 : n < 18 ? 15000 : 30000);
  }

  /* ---- someone opens an invite link, or a game from the list ---- */
  function readLink(hash) {
    var m = String(hash || '').match(/[#&]game=(K[0-9a-z]{9})\b/); if (!m) return null;
    var t = String(hash).match(/[#&]to=(P[\w-]{1,30})/); return { id: m[1], to: t ? t[1] : '' };
  }
  function openLink() { var l = G.link; G.link = null; enter(l.id, l.to); }
  function enter(id, to) {
    var mine = G.g && G.g.id === id ? G.g : games().filter(function (g) { return g.id === id; })[0];
    G.solo = false;
    if (mine) { mine.to = to || mine.to; G.g = mine; route(mine); } else show('load', head('🎮', tr('Know Your Family'), tr('Opening the game…')) + '<div class="spin"></div>');
    var go = function (n) {
      call('gameGet', { id: id, guest: guest() }).then(function (d) {
        var miss = d.q.some(function (q) { return !P(q.s) || q.o.some(function (x) { return !P(x); }); });
        if (miss && n > 0) return B().reload().then(function () { return d; }, function () { return d; });
        return d;
      }).then(function (d) {
        if (mine) { var a = JSON.stringify(mine.plays); take(mine, d); if (G.g === mine && G.screen === 'result') { if (a !== JSON.stringify(mine.plays)) result(true); poll(0); } return; }
        if (G.screen !== 'load' || !$('#gmBody')) return;
        d.to = to; G.g = d; route(d);
      }).catch(function (e) {
        if (mine) { if (G.g === mine && G.screen === 'result') poll(2); return; }
        if (n > 0 && (e.retry || /GAME_NONE/.test(e.message))) { setTimeout(function () { go(n - 1); }, 2500); return; } // the link can arrive a moment before the game
        if (G.screen === 'load' && $('#gmBody')) show('none', head('🤷', tr('This game did not open'), /GAME_NONE/.test(e.message) ? tr('Ask for the link again, or start your own game.') : e.message) + btn('data-game-open', '🎮 ' + esc(tr('Know Your Family'))));
      });
    };
    go(3);
  }
  function route(g) {
    if (g.done) { result(); poll(0); return; }
    if ((store().done || {})[g.id]) { G.ans = store().done[g.id]; if (myId() || (store().asGuest || {})[g.id]) { submit(g); result(); } else whoAreYou(); return; }
    if (g.host === myId()) { G.sent = {}; g.invited.forEach(function (x) { G.sent[x] = 2; }); ready(); return; }
    var best = g.plays.slice().sort(function (a, b) { return b.s - a.s; })[0], cur = store().cur;
    show('welcome', '<div class="gm-who">' + av(g.host, 'big') + '</div>' + head('🎮', tf('{n} invited you to play!', { n: first(g.host) }), tr('7 picture questions about our own family. No typing, no hurry.').replace('7', g.q.length)) +
      (best ? '<p class="gm-note">👑 ' + esc(tf('{n} got {s} out of {t}. Can you do better?', { n: pname(best).split(/\s+/)[0], s: best.s, t: g.q.length })) + '</p>' : '') + btn('data-gm-play', '▶ ' + esc(tr(cur && cur.id === g.id && cur.a.length ? 'Continue' : 'Play'))));
  }
  function fromHash() {
    var l = readLink(location.hash); if (!l) return;
    window.RM_GAME_LINK = true; G.link = l;
    if (!B() || !B().ready() || !S().loadedOnce) return; // boot() opens it
    history.replaceState(null, '', location.pathname + location.search);
    if (window.RMHome && window.RMHome.stop) { try { window.RMHome.stop(); } catch (e) { /* no animation */ } }
    openLink();
  }

  /** Chat messages are plain text: an invite in a RootMap chat gets a ▶ Play button in place of the bare link. */
  function chatButtons() {
    var box = $('#sheetContent'); if (!box || box.textContent.indexOf('#game=K') === -1) return;
    Array.prototype.forEach.call(box.querySelectorAll('.bub .t'), function (t) {
      if (t.querySelector('[data-gm-link]')) return;
      var m = t.textContent.match(/^([\s\S]*?)\n?(?:👉\s*)?https?:\/\/\S*(#game=K[0-9a-z]{9}\S*)\s*$/); if (!m || !readLink(m[2])) return;
      css(); t.textContent = m[1];
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn ok gm-big'; b.setAttribute('data-gm-link', m[2]); b.textContent = '▶ ' + tr('Play'); t.appendChild(b);
    });
  }
  function watchChat() {
    var box = $('#sheetContent'), on = false; if (!box || !window.MutationObserver) return;
    new MutationObserver(function () { if (on || !$('.bub', box)) return; on = true; requestAnimationFrame(function () { on = false; chatButtons(); }); }).observe(box, { childList: true, subtree: true });
  }

  /* ------------------------------ Home card ------------------------------ */
  function cardInfo() {
    if (!B() || !B().ready()) return null;
    var w = myId() ? games().filter(waiting).filter(function (g) { return g.host !== myId(); }) : [];
    if (w.length) return { title: tf('{n} invited you to play!', { n: first(w[0].host) }), text: tr('Same questions for both. Who knows the family better?'), button: tr('Play'), badge: w.length, who: w[0].host };
    return { title: tr('Know Your Family'), text: tr('7 picture questions. Invite a relative and see who knows the family best!'), button: tr('Invite and play'), badge: 0, who: '' };
  }

  /* ------------------------------ taps ------------------------------ */
  document.addEventListener('click', function (e) {
    if (!B() || !e.target || !e.target.closest) return;
    var a = e.target.closest('a[href*="game=K"]'), l = a && a.href.split('#')[0] === location.href.split('#')[0] ? readLink(a.hash) : null;
    if (l) { e.preventDefault(); e.stopPropagation(); enter(l.id, l.to); return; } // an invite inside a RootMap chat opens right here
    if (e.target.closest('[data-close]')) { if (G.screen === 'play') hush(); if (!myId() && window.RM_GAME_LINK && $('#gmBody')) S().welcomeAfterShare = true; return; }
    var t = e.target.closest('[data-game-open],[data-gm-link],[data-gm-invite],[data-gm-solo],[data-gm-game],[data-gm-pick],[data-gm-all],[data-gm-create],[data-gm-share],[data-gm-play],[data-gm-a],[data-gm-next],[data-gm-say],[data-gm-iam],[data-gm-login],[data-gm-retry],[data-gm-again],[data-gm-add]');
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    var g = function (k) { return t.getAttribute(k); }, has = function (k) { return t.hasAttribute(k); };
    if (has('data-game-open')) open();
    else if (has('data-gm-link')) { var k = readLink(g('data-gm-link')); enter(k.id, k.to); }
    else if (has('data-gm-invite')) invite();
    else if (has('data-gm-solo')) { var q = makeQuestions(myId() ? [myId()] : []); if (q.length < LEAST) { thin(); return; } remember(q); G.solo = true; begin({ id: '', q: q, plays: [], on: [], invited: [], host: myId() }); }
    else if (has('data-gm-game')) enter(g('data-gm-game'), '');
    else if (has('data-gm-pick')) { var id = g('data-gm-pick'); if (G.pick[id]) delete G.pick[id]; else G.pick[id] = 1; faces(); }
    else if (has('data-gm-all')) { G.all = true; faces(); }
    else if (has('data-gm-create')) create(Object.keys(G.pick));
    else if (has('data-gm-share')) shareGame(g('data-gm-share'));
    else if (has('data-gm-play')) { G.solo = false; begin(G.g); }
    else if (has('data-gm-a')) answer(Number(g('data-gm-a')));
    else if (has('data-gm-next')) next();
    else if (has('data-gm-say')) say();
    else if (has('data-gm-iam')) { G.g.as = g('data-gm-iam'); G.g.name = P(G.g.as).name; submit(G.g); result(); }
    else if (has('data-gm-login')) { var gg = G.g; B().ensureMember(function () { G.g = gg; submit(gg); result(); }, tr('Log in to keep this score.')); }
    else if (has('data-gm-retry')) { if (G.g.failed) { G.g.failed = ''; push(G.g, G.g.invited); } submit(G.g); result(true); }
    else if (has('data-gm-again')) { var me = myId(); create((G.g.host === me ? G.g.invited : [G.g.host]).concat(G.g.plays.filter(function (p) { return p.v; }).map(function (p) { return p.p; })).filter(function (x, i, l2) { return x && x !== me && P(x) && l2.indexOf(x) === i; })); }
    else if (has('data-gm-add')) { if (myId()) B().openMfSheet(myId()); else B().ensureMember(function (m) { B().openMfSheet(m.id); }); }
  }, true);
  if (readLink(location.hash)) window.RM_GAME_LINK = true;
  window.addEventListener('hashchange', fromHash);
  window.addEventListener('online', function () { if (B() && B().ready()) flush(); });
  function boot(n) {
    if (!B() || !B().ready() || (!S().loadedOnce && n < 60)) { if (n < 480) setTimeout(function () { boot(n + 1); }, 250); return; } // after the first fresh load, so nothing opens over the game
    B().addWords(WORDS); watchChat();
    fromHash(); if (G.link) { history.replaceState(null, '', location.pathname + location.search); openLink(); }
    setTimeout(function () { flush(); refresh(); }, 5000); // after Home's own calls
  }

  /* ------------------------------ styles ------------------------------ */
  function css() {
    if (document.getElementById('gmCss')) return;
    var st = document.createElement('style'); st.id = 'gmCss';
    st.textContent = [
      '#gmBody{font-size:16px}.gm-h{margin:0 36px 4px 0;font-size:22px;line-height:1.25}.gm-sub{margin:0 0 12px;color:var(--muted)}.gm-t{font-weight:700;margin:14px 0 6px}',
      '.gm-big{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:52px;font-size:17px;margin-top:10px}',
      '.gm-g{flex:1;min-width:0;display:flex;flex-direction:column;text-align:left}.gm-g b{overflow-wrap:anywhere}.gm-g small{color:var(--muted);font-size:13px}',
      '.gm-av{flex:none;position:relative;width:46px;height:46px;border-radius:50%;background:#dbe4ee;color:var(--brand);font-weight:700;font-size:19px;display:inline-flex;align-items:center;justify-content:center}.gm-av img{width:100%;height:100%;object-fit:cover;border-radius:50%}.gm-av.big{width:104px;height:104px;font-size:40px}.gm-av.live:after{content:"";position:absolute;right:0;bottom:0;width:13px;height:13px;border-radius:50%;background:#2fb344;border:2px solid #fff}',
      '.gm-row{display:flex;align-items:center;gap:10px;width:100%;border:0;border-bottom:1px solid var(--line);background:none;font:inherit;color:var(--text);padding:8px 4px}button.gm-row{cursor:pointer}.gm-row em{font-style:normal;font-weight:700;color:var(--brand)}.gm-row.turn{background:#fff4e6;border:1px solid #ffc078;border-radius:12px;padding:10px;margin-bottom:6px}.gm-row.self{background:#eef6ff;border-radius:10px}.gm-row.wait .gm-g>b{color:var(--muted)}.gm-m{flex:none;width:28px;text-align:center;font-size:20px}.gm-s{font-size:22px}.gm-s small{font-size:14px;color:var(--muted)}',
      '.gm-faces{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin:10px 0}.gm-face{display:flex;flex-direction:column;align-items:center;gap:3px;border:2px solid var(--line);background:#fff;border-radius:14px;padding:9px 4px;font:inherit;color:var(--text);cursor:pointer;min-width:0;min-height:112px}.gm-face .gm-av{width:58px;height:58px}.gm-face b{font-size:14px;line-height:1.2;max-width:100%;overflow-wrap:anywhere}.gm-face small{color:var(--muted);font-size:12px}.gm-face.on{border-color:var(--ok);background:#ebfbee}.gm-face.more{justify-content:center;font-size:26px}',
      '.gm-bar{position:sticky;bottom:-24px;background:#fff;padding:2px 0 10px}',
      '.gm-dots{display:flex;gap:6px;margin:4px 40px 12px 0}.gm-dots i{flex:1;height:8px;border-radius:4px;background:#e3e8ef}.gm-dots .ok{background:#2f9e44}.gm-dots .no{background:#f08c00}.gm-dots .now{background:var(--brand-2)}',
      '.gm-photo{display:flex;justify-content:center}.gm-photo img{height:min(34vh,300px);max-width:100%;object-fit:contain;border-radius:16px;background:#f1f3f5;min-width:140px}.gm-clue{display:flex;flex-direction:column;align-items:center;font-size:40px;padding:24px}.gm-clue b{font-size:17px;text-align:center}.gm-who{display:flex;justify-content:center;margin-bottom:6px}',
      '.gm-q{display:flex;align-items:center;justify-content:center;gap:8px;margin:10px 0;font-size:20px;text-align:center;line-height:1.3}.gm-say{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:#eef4fb;font-size:20px;cursor:pointer}',
      '.gm-o{display:grid;grid-template-columns:1fr 1fr;gap:8px}.gm-o button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;min-height:56px;border:2px solid var(--line);border-radius:14px;background:#fff;font:inherit;font-size:16px;color:var(--text);padding:8px;cursor:pointer;min-width:0}.gm-o b{max-width:100%;overflow-wrap:anywhere;line-height:1.25}.gm-o .gm-av{width:64px;height:64px;font-size:24px}.gm-o .ok{border-color:#2f9e44;background:#d3f9d8}.gm-o .no{border-color:#f08c00;background:#fff3bf}.gm-o .dim{opacity:.55}',
      '.gm-fb{position:sticky;bottom:0;display:flex;align-items:center;gap:10px;margin-top:10px;border-radius:14px;padding:10px 12px;background:#fff3bf}.gm-fb.ok{background:#d3f9d8}.gm-fb .btn{min-height:48px;font-size:17px}.gm-fb small{color:#495057}',
      '.gm-note{background:#fff9db;border-radius:12px;padding:10px 12px;margin:10px 0;font-size:15px}.gm-note.bad{background:#fff0f0}.gm-or{text-align:center;color:var(--muted);margin:10px 0}.gm-rev{margin-top:14px}.gm-rev summary{cursor:pointer;font-weight:700;padding:8px 0}',
      '@media (max-height:620px){.gm-photo img{height:28vh}.gm-av.big{width:76px;height:76px}.gm-o .gm-av{width:50px;height:50px}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  window.RMGame = { open: open, cardInfo: cardInfo, play: enter, refresh: refresh, _make: makeQuestions, _words: function () { return WORDS; } };

  /* ------------------------------ words in Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) ------------------------------ */
  var WORDS = {
    "Know Your Family": ["കുടുംബത്തെ അറിയാമോ?", "अपने परिवार को पहचानो", "ನಿಮ್ಮ ಕುಟುಂಬ ಗೊತ್ತೇ?"],
    "a relative": ["ഒരു ബന്ധു", "एक रिश्तेदार", "ಒಬ್ಬ ಸಂಬಂಧಿ"],
    "A relative": ["ഒരു ബന്ധു", "एक रिश्तेदार", "ಒಬ್ಬ ಸಂಬಂಧಿ"],
    "The game needs the new Apps Script (Game.gs). Ask the admin to update it.": ["ഗെയിമിന് പുതിയ Apps Script (Game.gs) വേണം. അഡ്മിനോട് പറയൂ.", "गेम के लिए नया Apps Script (Game.gs) चाहिए। एडमिन से कहें।", "ಆಟಕ್ಕೆ ಹೊಸ Apps Script (Game.gs) ಬೇಕು. ಅಡ್ಮಿನ್‌ಗೆ ಹೇಳಿ."],
    "Who is this?": ["ഇത് ആരാണ്?", "ये कौन हैं?", "ಇವರು ಯಾರು?"],
    "Who is the father of {n}?": ["{n}-ന്റെ അച്ഛൻ ആരാണ്?", "{n} के पिता कौन हैं?", "{n} ಅವರ ತಂದೆ ಯಾರು?"],
    "Who is the mother of {n}?": ["{n}-ന്റെ അമ്മ ആരാണ്?", "{n} की माँ कौन हैं?", "{n} ಅವರ ತಾಯಿ ಯಾರು?"],
    "Who is the son of {n}?": ["{n}-ന്റെ മകൻ ആരാണ്?", "{n} का बेटा कौन है?", "{n} ಅವರ ಮಗ ಯಾರು?"],
    "Who is the daughter of {n}?": ["{n}-ന്റെ മകൾ ആരാണ്?", "{n} की बेटी कौन है?", "{n} ಅವರ ಮಗಳು ಯಾರು?"],
    "Who is the brother of {n}?": ["{n}-ന്റെ സഹോദരൻ ആരാണ്?", "{n} का भाई कौन है?", "{n} ಅವರ ಸಹೋದರ ಯಾರು?"],
    "Who is the sister of {n}?": ["{n}-ന്റെ സഹോദരി ആരാണ്?", "{n} की बहन कौन है?", "{n} ಅವರ ಸಹೋದರಿ ಯಾರು?"],
    "Who is the husband of {n}?": ["{n}-ന്റെ ഭർത്താവ് ആരാണ്?", "{n} के पति कौन हैं?", "{n} ಅವರ ಪತಿ ಯಾರು?"],
    "Who is the wife of {n}?": ["{n}-ന്റെ ഭാര്യ ആരാണ്?", "{n} की पत्नी कौन हैं?", "{n} ಅವರ ಪತ್ನಿ ಯಾರು?"],
    "Who is the grandfather of {n}?": ["{n}-ന്റെ മുത്തച്ഛൻ ആരാണ്?", "{n} के दादा या नाना कौन हैं?", "{n} ಅವರ ಅಜ್ಜ ಯಾರು?"],
    "Who is the grandmother of {n}?": ["{n}-ന്റെ മുത്തശ്ശി ആരാണ്?", "{n} की दादी या नानी कौन हैं?", "{n} ಅವರ ಅಜ್ಜಿ ಯಾರು?"],
    "7 picture questions about our own family. Invite a relative, both answer, and see who knows the family best!": ["നമ്മുടെ കുടുംബത്തെക്കുറിച്ച് 7 ചിത്ര ചോദ്യങ്ങൾ. ഒരു ബന്ധുവിനെ ക്ഷണിക്കൂ, രണ്ടുപേരും ഉത്തരം പറയൂ, ആർക്കാണ് കുടുംബത്തെ കൂടുതൽ അറിയുക എന്ന് നോക്കാം!", "हमारे परिवार के बारे में 7 तस्वीर वाले सवाल। किसी रिश्तेदार को बुलाएँ, दोनों जवाब दें और देखें परिवार को सबसे अच्छा कौन जानता है!", "ನಮ್ಮ ಕುಟುಂಬದ ಬಗ್ಗೆ 7 ಚಿತ್ರ ಪ್ರಶ್ನೆಗಳು. ಒಬ್ಬ ಸಂಬಂಧಿಯನ್ನು ಕರೆಯಿರಿ, ಇಬ್ಬರೂ ಉತ್ತರಿಸಿ, ಯಾರಿಗೆ ಕುಟುಂಬ ಹೆಚ್ಚು ಗೊತ್ತು ನೋಡಿ!"],
    "7 picture questions. Invite a relative and see who knows the family best!": ["7 ചിത്ര ചോദ്യങ്ങൾ. ഒരു ബന്ധുവിനെ ക്ഷണിക്കൂ, ആർക്കാണ് കുടുംബത്തെ കൂടുതൽ അറിയുക എന്ന് നോക്കാം!", "7 तस्वीर वाले सवाल। किसी रिश्तेदार को बुलाएँ और देखें परिवार को कौन सबसे अच्छा जानता है!", "7 ಚಿತ್ರ ಪ್ರಶ್ನೆಗಳು. ಸಂಬಂಧಿಯನ್ನು ಕರೆಯಿರಿ, ಯಾರಿಗೆ ಕುಟುಂಬ ಹೆಚ್ಚು ಗೊತ್ತು ನೋಡಿ!"],
    "7 picture questions about our own family. No typing, no hurry.": ["നമ്മുടെ കുടുംബത്തെക്കുറിച്ച് 7 ചിത്ര ചോദ്യങ്ങൾ. ടൈപ്പ് ചെയ്യേണ്ട, തിരക്കും വേണ്ട.", "हमारे परिवार के बारे में 7 तस्वीर वाले सवाल। न टाइप करना, न जल्दी।", "ನಮ್ಮ ಕುಟುಂಬದ ಬಗ್ಗೆ 7 ಚಿತ್ರ ಪ್ರಶ್ನೆಗಳು. ಟೈಪ್ ಮಾಡಬೇಕಿಲ್ಲ, ಅವಸರವಿಲ್ಲ."],
    "Same questions for both. Who knows the family better?": ["രണ്ടുപേർക്കും ഒരേ ചോദ്യങ്ങൾ. ആർക്കാണ് കുടുംബത്തെ കൂടുതൽ അറിയുക?", "दोनों के लिए वही सवाल। परिवार को कौन बेहतर जानता है?", "ಇಬ್ಬರಿಗೂ ಒಂದೇ ಪ್ರಶ್ನೆಗಳು. ಯಾರಿಗೆ ಕುಟುಂಬ ಹೆಚ್ಚು ಗೊತ್ತು?"],
    "Your game": ["നിങ്ങളുടെ ഗെയിം", "आपका गेम", "ನಿಮ್ಮ ಆಟ"],
    "Game from {n}": ["{n} അയച്ച ഗെയിം", "{n} का गेम", "{n} ಅವರ ಆಟ"],
    "Nobody has played yet": ["ആരും കളിച്ചിട്ടില്ല", "अभी किसी ने नहीं खेला", "ಇನ್ನೂ ಯಾರೂ ಆಡಿಲ್ಲ"],
    "Play": ["കളിക്കൂ", "खेलें", "ಆಡಿ"],
    "Continue": ["തുടരൂ", "जारी रखें", "ಮುಂದುವರಿಸಿ"],
    "Scores": ["സ്കോർ", "स्कोर", "ಅಂಕಗಳು"],
    "Your turn": ["നിങ്ങളുടെ ഊഴം", "आपकी बारी", "ನಿಮ್ಮ ಸರದಿ"],
    "Invite and play": ["ക്ഷണിച്ച് കളിക്കൂ", "बुलाएँ और खेलें", "ಕರೆದು ಆಡಿ"],
    "Practise alone": ["ഒറ്റയ്ക്ക് കളിച്ചു നോക്കൂ", "अकेले अभ्यास करें", "ಒಬ್ಬರೇ ಅಭ್ಯಾಸ ಮಾಡಿ"],
    "Practise again": ["വീണ്ടും കളിക്കൂ", "फिर अभ्यास करें", "ಮತ್ತೆ ಅಭ್ಯಾಸ ಮಾಡಿ"],
    "Recent games": ["അടുത്തിടെ കളിച്ചവ", "हाल के गेम", "ಇತ್ತೀಚಿನ ಆಟಗಳು"],
    "Log in once, so your relatives know who is inviting them.": ["ആരാണ് ക്ഷണിക്കുന്നതെന്ന് അറിയാൻ ഒരു തവണ ലോഗിൻ ചെയ്യൂ.", "एक बार लॉग इन करें, ताकि रिश्तेदार जानें कौन बुला रहा है।", "ಯಾರು ಕರೆಯುತ್ತಿದ್ದಾರೆ ಎಂದು ತಿಳಿಯಲು ಒಮ್ಮೆ ಲಾಗಿನ್ ಆಗಿ."],
    "Who do you want to play with?": ["ആരോടൊപ്പം കളിക്കണം?", "किसके साथ खेलना है?", "ಯಾರ ಜೊತೆ ಆಡಬೇಕು?"],
    "Tap one or more faces.": ["ഒന്നോ അതിലധികമോ മുഖങ്ങളിൽ തൊടൂ.", "एक या ज़्यादा चेहरों पर टैप करें।", "ಒಂದು ಅಥವಾ ಹೆಚ್ಚು ಮುಖಗಳನ್ನು ಒತ್ತಿ."],
    "Search a name": ["പേര് തിരയൂ", "नाम खोजें", "ಹೆಸರು ಹುಡುಕಿ"],
    "Online": ["ഓൺലൈൻ", "ऑनलाइन", "ಆನ್‌ಲೈನ್"],
    "on WhatsApp": ["WhatsApp വഴി", "WhatsApp पर", "WhatsApp ಮೂಲಕ"],
    "Show more": ["കൂടുതൽ കാണൂ", "और दिखाएँ", "ಇನ್ನಷ್ಟು ತೋರಿಸಿ"],
    "No one found": ["ആരെയും കണ്ടില്ല", "कोई नहीं मिला", "ಯಾರೂ ಸಿಗಲಿಲ್ಲ"],
    "Invite {n} and play": ["{n} പേരെ ക്ഷണിച്ച് കളിക്കൂ", "{n} को बुलाएँ और खेलें", "{n} ಜನರನ್ನು ಕರೆದು ಆಡಿ"],
    "Share in a WhatsApp group": ["WhatsApp ഗ്രൂപ്പിൽ പങ്കിടൂ", "WhatsApp ग्रुप में भेजें", "WhatsApp ಗುಂಪಿನಲ್ಲಿ ಹಂಚಿ"],
    "A few more relatives are needed": ["കുറച്ച് ബന്ധുക്കൾ കൂടി വേണം", "कुछ और रिश्तेदार चाहिए", "ಇನ್ನೂ ಕೆಲವು ಸಂಬಂಧಿಕರು ಬೇಕು"],
    "The questions come from our own family tree. Add some more people and photos, and the game opens by itself.": ["ചോദ്യങ്ങൾ നമ്മുടെ കുടുംബവൃക്ഷത്തിൽ നിന്നാണ്. കുറച്ച് പേരെയും ഫോട്ടോകളും കൂടി ചേർത്താൽ ഗെയിം തനിയെ തുറക്കും.", "सवाल हमारे अपने परिवार से बनते हैं। कुछ और लोग और फ़ोटो जोड़ें, गेम अपने आप खुल जाएगा।", "ಪ್ರಶ್ನೆಗಳು ನಮ್ಮ ವಂಶವೃಕ್ಷದಿಂದ ಬರುತ್ತವೆ. ಇನ್ನಷ್ಟು ಜನ ಮತ್ತು ಫೋಟೋ ಸೇರಿಸಿ, ಆಟ ತಾನಾಗಿಯೇ ತೆರೆಯುತ್ತದೆ."],
    "Add family members": ["കുടുംബാംഗങ്ങളെ ചേർക്കൂ", "परिवार के सदस्य जोड़ें", "ಕುಟುಂಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ"],
    "I got {s} out of {n}. Can you beat me?": ["എനിക്ക് {n}-ൽ {s} കിട്ടി. എന്നെ തോൽപ്പിക്കാമോ?", "मुझे {n} में से {s} मिले। क्या आप मुझे हरा सकते हैं?", "ನನಗೆ {n} ರಲ್ಲಿ {s} ಸಿಕ್ಕಿತು. ನನ್ನನ್ನು ಸೋಲಿಸಬಲ್ಲಿರಾ?"],
    "I am playing a game about our own family. Come and play with me!": ["നമ്മുടെ കുടുംബത്തെക്കുറിച്ചുള്ള ഒരു ഗെയിം ഞാൻ കളിക്കുന്നു. എന്നോടൊപ്പം കളിക്കാൻ വരൂ!", "मैं हमारे परिवार के बारे में एक गेम खेल रहा/रही हूँ। मेरे साथ खेलें!", "ನಾನು ನಮ್ಮ ಕುಟುಂಬದ ಬಗ್ಗೆ ಒಂದು ಆಟ ಆಡುತ್ತಿದ್ದೇನೆ. ನನ್ನ ಜೊತೆ ಆಡಲು ಬನ್ನಿ!"],
    "Tap to play, no typing:": ["കളിക്കാൻ തൊടൂ, ടൈപ്പ് ചെയ്യേണ്ട:", "खेलने के लिए टैप करें, टाइप नहीं करना:", "ಆಡಲು ಒತ್ತಿ, ಟೈಪ್ ಬೇಡ:"],
    "Your game is ready": ["നിങ്ങളുടെ ഗെയിം തയ്യാർ", "आपका गेम तैयार है", "ನಿಮ್ಮ ಆಟ ಸಿದ್ಧ"],
    "They get the same questions as you. They can play now or later.": ["അവർക്കും ഇതേ ചോദ്യങ്ങളാണ്. ഇപ്പോഴോ പിന്നീടോ കളിക്കാം.", "उन्हें भी यही सवाल मिलेंगे। वे अभी या बाद में खेल सकते हैं।", "ಅವರಿಗೂ ಇದೇ ಪ್ರಶ್ನೆಗಳು. ಈಗ ಅಥವಾ ನಂತರ ಆಡಬಹುದು."],
    "Share it, then play your turn.": ["പങ്കിടൂ, പിന്നെ നിങ്ങളുടെ ഊഴം കളിക്കൂ.", "शेयर करें, फिर अपनी बारी खेलें।", "ಹಂಚಿ, ನಂತರ ನಿಮ್ಮ ಸರದಿ ಆಡಿ."],
    "Play my turn now": ["എന്റെ ഊഴം കളിക്കൂ", "अपनी बारी अभी खेलें", "ನನ್ನ ಸರದಿ ಈಗ ಆಡುತ್ತೇನೆ"],
    "Send the link on WhatsApp": ["WhatsApp-ൽ ലിങ്ക് അയയ്ക്കൂ", "WhatsApp पर लिंक भेजें", "WhatsApp ನಲ್ಲಿ ಲಿಂಕ್ ಕಳುಹಿಸಿ"],
    "Invited in RootMap chat": ["RootMap ചാറ്റിൽ ക്ഷണിച്ചു", "RootMap चैट में बुलाया", "RootMap ಚಾಟ್‌ನಲ್ಲಿ ಕರೆದಿದ್ದೇವೆ"],
    "Not sent. Use WhatsApp.": ["അയച്ചില്ല. WhatsApp ഉപയോഗിക്കൂ.", "नहीं भेजा गया। WhatsApp से भेजें।", "ಕಳುಹಿಸಲಾಗಲಿಲ್ಲ. WhatsApp ಬಳಸಿ."],
    "Sending…": ["അയയ്ക്കുന്നു…", "भेज रहे हैं…", "ಕಳುಹಿಸುತ್ತಿದೆ…"],
    "Listen": ["കേൾക്കൂ", "सुनें", "ಕೇಳಿ"],
    "The photo did not open. Take a guess!": ["ഫോട്ടോ തുറന്നില്ല. ഊഹിക്കൂ!", "फ़ोटो नहीं खुली। अंदाज़ा लगाएँ!", "ಫೋಟೋ ತೆರೆಯಲಿಲ್ಲ. ಊಹಿಸಿ!"],
    "Correct!": ["ശരിയാണ്!", "सही जवाब!", "ಸರಿ ಉತ್ತರ!"],
    "It is {n}": ["ഇത് {n} ആണ്", "सही जवाब: {n}", "ಸರಿ ಉತ್ತರ: {n}"],
    "Next": ["അടുത്തത്", "अगला", "ಮುಂದೆ"],
    "See scores": ["സ്കോർ കാണൂ", "स्कोर देखें", "ಅಂಕ ನೋಡಿ"],
    "You got {s} out of {n}!": ["നിങ്ങൾക്ക് {n}-ൽ {s} കിട്ടി!", "आपको {n} में से {s} मिले!", "ನಿಮಗೆ {n} ರಲ್ಲಿ {s} ಸಿಕ್ಕಿತು!"],
    "Tell {n} who played": ["ആരാണ് കളിച്ചതെന്ന് {n}-നോട് പറയൂ", "{n} को बताएँ कि किसने खेला", "ಯಾರು ಆಡಿದರೆಂದು {n} ಅವರಿಗೆ ತಿಳಿಸಿ"],
    "I am {n}": ["ഞാൻ {n} ആണ്", "मैं {n} हूँ", "ನಾನು {n}"],
    "or": ["അല്ലെങ്കിൽ", "या", "ಅಥವಾ"],
    "Your name": ["നിങ്ങളുടെ പേര്", "आपका नाम", "ನಿಮ್ಮ ಹೆಸರು"],
    "Show the scores": ["സ്കോർ കാണിക്കൂ", "स्कोर दिखाएँ", "ಅಂಕ ತೋರಿಸಿ"],
    "Perfect! You know everyone!": ["ഗംഭീരം! നിങ്ങൾക്ക് എല്ലാവരെയും അറിയാം!", "शानदार! आप सबको जानते हैं!", "ಅದ್ಭುತ! ನಿಮಗೆ ಎಲ್ಲರೂ ಗೊತ್ತು!"],
    "Well done! You know your family.": ["നന്നായി! നിങ്ങൾക്ക് കുടുംബത്തെ അറിയാം.", "बहुत बढ़िया! आप अपने परिवार को जानते हैं।", "ಚೆನ್ನಾಗಿದೆ! ನಿಮಗೆ ಕುಟುಂಬ ಗೊತ್ತು."],
    "Nice try! Every game teaches you a relative.": ["നല്ല ശ്രമം! ഓരോ കളിയിലും ഒരു ബന്ധുവിനെ കൂടി അറിയാം.", "अच्छी कोशिश! हर गेम में एक नया रिश्तेदार जानेंगे।", "ಒಳ್ಳೆಯ ಪ್ರಯತ್ನ! ಪ್ರತಿ ಆಟದಲ್ಲೂ ಒಬ್ಬ ಸಂಬಂಧಿ ಪರಿಚಯ."],
    "Now it is their turn. You will see their score here.": ["ഇനി അവരുടെ ഊഴം. അവരുടെ സ്കോർ ഇവിടെ കാണാം.", "अब उनकी बारी है। उनका स्कोर यहाँ दिखेगा।", "ಈಗ ಅವರ ಸರದಿ. ಅವರ ಅಂಕ ಇಲ್ಲಿ ಕಾಣುತ್ತದೆ."],
    "It is a tie! Both win 🤝": ["സമനില! രണ്ടുപേരും ജയിച്ചു 🤝", "बराबरी! दोनों जीते 🤝", "ಸಮ! ಇಬ್ಬರೂ ಗೆದ್ದರು 🤝"],
    "You know the family best! 👑": ["കുടുംബത്തെ ഏറ്റവും നന്നായി അറിയുന്നത് നിങ്ങൾക്കാണ്! 👑", "परिवार को सबसे अच्छा आप जानते हैं! 👑", "ಕುಟುಂಬ ನಿಮಗೇ ಹೆಚ್ಚು ಗೊತ್ತು! 👑"],
    "{n} knows the family best! 👑": ["കുടുംബത്തെ ഏറ്റവും നന്നായി അറിയുന്നത് {n} ആണ്! 👑", "परिवार को सबसे अच्छा {n} जानते हैं! 👑", "ಕುಟುಂಬ {n} ಅವರಿಗೆ ಹೆಚ್ಚು ಗೊತ್ತು! 👑"],
    "You": ["നിങ്ങൾ", "आप", "ನೀವು"],
    "Not logged in": ["ലോഗിൻ ചെയ്തിട്ടില്ല", "लॉग इन नहीं", "ಲಾಗಿನ್ ಆಗಿಲ್ಲ"],
    "Playing now…": ["ഇപ്പോൾ കളിക്കുന്നു…", "अभी खेल रहे हैं…", "ಈಗ ಆಡುತ್ತಿದ್ದಾರೆ…"],
    "Has not played yet": ["ഇതുവരെ കളിച്ചിട്ടില്ല", "अभी नहीं खेला", "ಇನ್ನೂ ಆಡಿಲ್ಲ"],
    "Remind": ["ഓർമ്മിപ്പിക്കൂ", "याद दिलाएँ", "ನೆನಪಿಸಿ"],
    "Saving your score…": ["സ്കോർ സേവ് ചെയ്യുന്നു…", "स्कोर सेव हो रहा है…", "ಅಂಕ ಉಳಿಸುತ್ತಿದೆ…"],
    "Try again": ["വീണ്ടും ശ്രമിക്കൂ", "फिर कोशिश करें", "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ"],
    "Log in": ["ലോഗിൻ", "लॉग इन", "ಲಾಗಿನ್"],
    "Log in to keep this score.": ["ഈ സ്കോർ സൂക്ഷിക്കാൻ ലോഗിൻ ചെയ്യൂ.", "यह स्कोर रखने के लिए लॉग इन करें।", "ಈ ಸ್ಕೋರ್ ಉಳಿಸಲು ಲಾಗಿನ್ ಮಾಡಿ."],
    "Log in to keep this score and earn points for the family leaderboard.": ["ഈ സ്കോർ സൂക്ഷിക്കാനും ലീഡർബോർഡിൽ പോയിന്റ് നേടാനും ലോഗിൻ ചെയ്യൂ.", "यह स्कोर रखने और लीडरबोर्ड के अंक पाने के लिए लॉग इन करें।", "ಈ ಅಂಕ ಉಳಿಸಲು ಮತ್ತು ಲೀಡರ್‌ಬೋರ್ಡ್ ಅಂಕ ಗಳಿಸಲು ಲಾಗಿನ್ ಆಗಿ."],
    "Leaderboard points come when a logged-in relative finishes this game too.": ["ലോഗിൻ ചെയ്ത ഒരു ബന്ധു കൂടി ഈ ഗെയിം പൂർത്തിയാക്കിയാൽ ലീഡർബോർഡ് പോയിന്റ് കിട്ടും.", "जब लॉग इन किया हुआ कोई रिश्तेदार भी यह गेम पूरा करेगा, तब लीडरबोर्ड के अंक मिलेंगे।", "ಲಾಗಿನ್ ಆದ ಸಂಬಂಧಿಯೂ ಈ ಆಟ ಮುಗಿಸಿದಾಗ ಲೀಡರ್‌ಬೋರ್ಡ್ ಅಂಕ ಸಿಗುತ್ತದೆ."],
    "Challenge more family": ["കൂടുതൽ പേരെ വെല്ലുവിളിക്കൂ", "और रिश्तेदारों को चुनौती दें", "ಇನ್ನಷ್ಟು ಜನರಿಗೆ ಸವಾಲು ಹಾಕಿ"],
    "New questions, same people": ["പുതിയ ചോദ്യങ്ങൾ, അതേ ആളുകൾ", "नए सवाल, वही लोग", "ಹೊಸ ಪ್ರಶ್ನೆಗಳು, ಅದೇ ಜನ"],
    "See the answers": ["ഉത്തരങ്ങൾ കാണൂ", "जवाब देखें", "ಉತ್ತರಗಳನ್ನು ನೋಡಿ"],
    "Opening the game…": ["ഗെയിം തുറക്കുന്നു…", "गेम खुल रहा है…", "ಆಟ ತೆರೆಯುತ್ತಿದೆ…"],
    "This game did not open": ["ഈ ഗെയിം തുറന്നില്ല", "यह गेम नहीं खुला", "ಈ ಆಟ ತೆರೆಯಲಿಲ್ಲ"],
    "Ask for the link again, or start your own game.": ["ലിങ്ക് വീണ്ടും ചോദിക്കൂ, അല്ലെങ്കിൽ സ്വന്തം ഗെയിം തുടങ്ങൂ.", "लिंक फिर से माँगें, या अपना गेम शुरू करें।", "ಲಿಂಕ್ ಮತ್ತೆ ಕೇಳಿ, ಅಥವಾ ನಿಮ್ಮ ಆಟ ಶುರು ಮಾಡಿ."],
    "{n} invited you to play!": ["{n} നിങ്ങളെ കളിക്കാൻ ക്ഷണിച്ചു!", "{n} ने आपको खेलने बुलाया है!", "{n} ನಿಮ್ಮನ್ನು ಆಡಲು ಕರೆದಿದ್ದಾರೆ!"],
    "{n} got {s} out of {t}. Can you do better?": ["{n}-ന് {t}-ൽ {s} കിട്ടി. നിങ്ങൾക്ക് അതിലും നന്നായി പറ്റുമോ?", "{n} को {t} में से {s} मिले। क्या आप बेहतर कर सकते हैं?", "{n} ಅವರಿಗೆ {t} ರಲ್ಲಿ {s} ಸಿಕ್ಕಿತು. ನೀವು ಇನ್ನೂ ಚೆನ್ನಾಗಿ ಆಡಬಲ್ಲಿರಾ?"],
    "Family games": ["കുടുംബ ഗെയിമുകൾ", "परिवार के गेम", "ಕುಟುಂಬ ಆಟಗಳು"],
    "Play a family game together": ["ഒരുമിച്ച് കുടുംബ ഗെയിം കളിക്കൂ", "साथ में परिवार का गेम खेलें", "ಒಟ್ಟಿಗೆ ಕುಟುಂಬ ಆಟ ಆಡಿ"],
    "When a relative finishes it too, up to 2 a day": ["ഒരു ബന്ധുവും പൂർത്തിയാക്കിയാൽ, ദിവസം 2 വരെ", "जब रिश्तेदार भी पूरा करे, दिन में 2 तक", "ಸಂಬಂಧಿಯೂ ಮುಗಿಸಿದಾಗ, ದಿನಕ್ಕೆ 2 ರವರೆಗೆ"]
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(0); }); else setTimeout(function () { boot(0); }, 0);
})();
