/* RootMap · Family polls · Dec 23, smaller card and pictures Dec 24 (pictures.js). Works with backend/Polls.gs.
 * A relative asks, the family taps an answer. On Home, in More, in the moving strip, and from a notification (#poll=…).
 * window.RMPoll = { homeHtml, open, create } · anything with data-poll="all|new|see|vote|…" · without Polls.gs nothing is shown. */
(function () {
  'use strict';
  var P = { list: null, me: '', old: false, busy: '', at: 0, chain: {}, seq: {}, sheet: '', want: '' };
  function B() { return window.RM_BRIDGE; }
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function esc(s) { return B().esc(s); }
  function api(a, o) { return B().socialApiSoft(a, o || {}); }
  function person(id) { return B().S.byId && B().S.byId[id]; }
  function first(id) { var p = person(id); return p ? p.name.split(/\s+/)[0] : ''; }
  function byId(id) { return (P.list || []).filter(function (x) { return x.id === id; })[0]; }
  function closed(p) { return !!p.closed || (!!p.ends && Date.parse(p.ends) <= Date.now()); }
  function mayChange(p) { return !!B().meId() && p.by === B().meId() || B().isAdmin(); }
  function oldText(e) { return /Unknown action/.test(e.message) ? tr('Polls need the new Apps Script (Polls.gs). Ask the admin to update it.') : e.message.replace(/^NOT_MEMBER: /, ''); }

  /* ------------------------------ data ------------------------------ */
  function load() {
    var me = B().meId() || ''; if (P.busy === me + '|') return P.run; // a visitor (no name yet) gets the open polls for everyone
    P.busy = me + '|'; P.at = Date.now(); if (P.me !== me) { P.me = me; P.list = null; }
    var seq = JSON.stringify(P.seq);
    var run = P.run = api('pollList').then(function (l) {
      P.old = false; if (me !== (B().meId() || '') || P.me !== me || seq !== JSON.stringify(P.seq)) return; // someone voted meanwhile: their own answer is newer
      P.list = l; paint();
    }).catch(function (e) { if (/Unknown action/.test(e.message)) P.old = true; throw e; }).then(function () { if (P.run === run) P.busy = ''; }, function (e) { if (P.run === run) P.busy = ''; throw e; });
    return run;
  }
  function put(p) { P.list = P.list || []; var i = P.list.map(function (x) { return x.id; }).indexOf(p.id); if (i === -1) P.list.unshift(p); else P.list[i] = p; }

  /* ------------------------------ one poll ------------------------------ */
  function ends(p) {
    if (closed(p)) return tr('Closed');
    if (!p.ends) return p.multi ? tr('Choose one or more') : tr('Choose one');
    var h = (Date.parse(p.ends) - Date.now()) / 36e5;
    return h < 24 ? tf('{n} hours left', { n: Math.max(1, Math.round(h)) }) : tf('{n} days left', { n: Math.round(h / 24) });
  }
  /** Small on purpose: the question (with its picture), one slim line per answer with a thin bar, and one line below. Short answers sit side by side. */
  /** RM_POLL_SMALL (Ansar, 27 Dec: "once the poll is done hide it and show only the results with less space"): after the vote, or when it is closed, one thin line for each answer. */
  function done(p) { return P.edit !== p.id && (closed(p) || p.mine.length > 0); }
  function result(p, big) {
    var shut = closed(p), top = Math.max.apply(null, p.n), l = p.o.map(function (o, i) { return { o: o, n: p.n[i], me: p.mine.indexOf(i) !== -1 }; }).sort(function (a, b) { return b.n - a.n; }), more = big ? 0 : l.length - 4, pic = big && window.RMPic && p.img ? window.RMPic.big(p.img) : '';
    return '<div class="pl-card pl-rs no-tr" data-poll-card="' + esc(p.id) + '"><div class="pl-h"><' + (big ? 'h2' : 'b') + ' class="pl-q">' + (big ? '' : '📊 ') + esc(p.q) + '</' + (big ? 'h2' : 'b') + '></div>' + pic + '<ul>' + (more > 0 ? l.slice(0, 4) : l).map(function (x) {
      var pc = p.voters ? Math.round(x.n / p.voters * 100) : 0; return '<li' + (top > 0 && x.n === top ? ' class="top"' : '') + '><i style="width:' + pc + '%"></i><span>' + (shut && top > 0 && x.n === top ? '🏆 ' : '') + esc(x.o) + (x.me ? ' <em>✓ ' + esc(tr('your vote')) + '</em>' : '') + '</span><b>' + pc + '%</b></li>'; }).join('') + '</ul>' +
      '<div class="pl-ft"><span>' + esc(tf(p.voters === 1 ? '1 person voted' : '{n} people voted', { n: p.voters }) + ' · ' + (shut ? tr('Closed') : p.ends ? ends(p) : tr('Open'))) + (more > 0 ? ' · +' + more : '') + '</span>' + (shut ? '' : '<button type="button" class="link small" data-poll="change">' + esc(tr('Change')) + '</button>') + (big ? '' : '<button type="button" class="link small" data-poll="see">' + esc(tr('See votes')) + '</button>') + '</div></div>';
  }
  function card(p, big) {
    if (done(p)) return result(p, big); var shut = closed(p), top = Math.max.apply(null, p.n), who = p.by === B().meId() ? tr('You asked') : tf('{n} asks', { n: first(p.by) || '…' }), pic = window.RMPic && p.img ? (big ? window.RMPic.big(p.img) : window.RMPic.thumb(p.img)) : '';
    var short = p.o.length % 2 === 0 && p.o.every(function (o) { return o.length <= 11; });
    return '<div class="pl-card no-tr" data-poll-card="' + esc(p.id) + '"><div class="pl-h">' + (big ? '' : pic) + '<' + (big ? 'h2' : 'b') + ' class="pl-q">' + (big ? '' : '📊 ') + esc(p.q) + '</' + (big ? 'h2' : 'b') + '></div>' + (big ? pic : '') +
      '<div role="group" class="pl-os' + (short ? ' two' : '') + '" aria-label="' + esc(p.q) + '">' + p.o.map(function (o, i) {
        var on = p.mine.indexOf(i) !== -1, pc = p.voters ? Math.round(p.n[i] / p.voters * 100) : 0, win = shut && top > 0 && p.n[i] === top;
        return '<button type="button" class="pl-o' + (on ? ' on' : '') + (win ? ' win' : '') + '" data-poll="vote" data-i="' + i + '" aria-pressed="' + on + '"' + (shut ? ' disabled' : '') + '>' +
          '<span class="pl-tick' + (p.multi ? ' sq' : '') + '">' + (on ? '✓' : '') + '</span><span class="pl-t">' + (win ? '🏆 ' : '') + esc(o) + '</span><span class="pl-n">' + p.n[i] + '</span><i class="pl-bar"><i style="width:' + pc + '%"></i></i></button>';
      }).join('') + '</div>' +
      '<div class="pl-ft"><span>' + esc(who) + (p.aud !== 'all' ? ' · 🔒 ' + esc(p.aud === 'group' ? p.label : tr('Close family')) : '') + ' · ' + esc(tf(p.voters === 1 ? '1 person voted' : '{n} people voted', { n: p.voters }) + ' · ' + ends(p)) + '</span>' + (P.edit === p.id && p.mine.length ? '<button type="button" class="btn ok small" data-poll="fin">✓ ' + esc(tr('Done')) + '</button>' : big ? '' : '<button type="button" class="link small" data-poll="see">' + esc(tr('See votes')) + '</button>') + '</div></div>';
  }
  function ready() { return P.list && P.me === (B().meId() || ''); }
  function head() { return '<div class="mstrip-h no-tr"><b>📊 ' + esc(tr('Family polls')) + '</b><button type="button" class="link small" data-poll="all">' + esc(tr('See all')) + '</button></div>'; }
  /** The very top of Home: open polls this person has not answered, two at most. The one just answered stays, so the result can be seen. */
  function topList() { return !ready() ? [] : P.list.filter(function (p) { return !closed(p) && (!p.mine.length || p.id === P.keep); }).sort(function (a, b) { return (b.id === P.keep) - (a.id === P.keep); }).slice(0, 2); }
  function topInner() { var l = topList(); return l.length ? head() + l.map(function (p) { return card(p); }).join('') : ''; }
  function topHtml() { css(); return '<div id="plTop">' + topInner() + '</div>'; }
  /** Further down: an open poll that was answered before; without any open poll, a small invitation to ask. */
  function homeInner() {
    if (!ready()) return '';
    var top = topList(), open = P.list.filter(function (p) { return !closed(p); }), l = open.filter(function (p) { return p.mine.length && top.indexOf(p) === -1; }).slice(0, 1);
    if (l.length) return (top.length ? '' : head()) + card(l[0]);
    var old = P.list.filter(function (p) { return closed(p) && p.voters && Date.now() - (Date.parse(p.ends) || 0) < 3 * 864e5; })[0]; // the result of a poll that has just ended
    return open.length ? '' : (old ? head() + card(old) : '') + '<div class="pl-ask no-tr"><span class="pl-ico">📊</span><div><b>' + esc(tr('Ask your family')) + '</b><small>' + esc(tr('Where to meet? What to cook? Let everyone vote.')) + '</small></div><button type="button" class="btn small ok" data-poll="new">' + esc(tr('Create a poll')) + '</button></div>';
  }
  function homeHtml() { css(); return '<div id="plHome">' + homeInner() + '</div>'; }
  /** Draw again only the polls on screen, never the whole page. */
  function paint() {
    [['#plTop', topInner], ['#plHome', homeInner]].forEach(function (x) { var h = $(x[0]); if (!h) return; var n = x[1](); if (h._h !== n) { keepFocus(h, function () { h.innerHTML = n; }); h._h = n; } });
    var l = $('#plList'); if (l) { keepFocus(l, function () { l.innerHTML = listInner(); }); }
    var d = $('#plOne'); if (d) { var p = byId(d.getAttribute('data-id')); if (p) keepFocus(d, function () { d.innerHTML = oneInner(p); }); }
  }
  function keepFocus(el, fn) {
    var a = document.activeElement, c = a && el.contains(a) && a.closest('[data-poll-card]'), i = c && a.getAttribute('data-i'); fn();
    if (i != null && c) { var b = $('[data-poll-card="' + c.getAttribute('data-poll-card') + '"] [data-i="' + i + '"]', el); if (b) b.focus({ preventScroll: true }); }
  }

  /* ------------------------------ voting ------------------------------ */
  function vote(id, i) {
    var p = byId(id), me = B().meId(); if (!p || closed(p)) return;
    if (!me) { // the tap is remembered: after the log-in it becomes their vote
      member(function () {
        load().then(function () {
          var q = byId(id); if (!q) return; P.keep = id;
          if (q.mine.length) { paint(); B().toast(tr('You have already voted. Tap another answer to change it.')); } else { vote(id, i); B().toast(tr('Your vote is saved ✓')); }
          var h = $('#plTop'); if (h && h.scrollIntoView) h.scrollIntoView({ block: 'center' });
        }).catch(function (e) { B().toast(oldText(e), true); });
      });
      return;
    }
    var was = JSON.stringify(p), on = p.mine.indexOf(i) !== -1, next = p.multi ? (on ? p.mine.filter(function (x) { return x !== i; }) : p.mine.concat([i])) : on ? [] : [i];
    p.mine.forEach(function (x) { p.n[x]--; if (p.who) p.who[x] = p.who[x].filter(function (y) { return y !== me; }); });
    next.forEach(function (x) { p.n[x]++; if (p.who) p.who[x].push(me); });
    p.voters += (next.length ? 1 : 0) - (p.mine.length ? 1 : 0); p.mine = next; P.keep = id; P.edit = p.multi || !next.length ? id : ''; paint(); // several answers: open until Done
    var s = P.seq[id] = (P.seq[id] || 0) + 1;
    // one after another, so the last tap is what the family sees
    P.chain[id] = (P.chain[id] || Promise.resolve()).then(function () { if (s !== P.seq[id]) return; return api('pollVote', { id: id, answers: next }).then(function (r) { if (s === P.seq[id]) { put(r); paint(); } }); })
      .catch(function (e) { if (s !== P.seq[id]) return; put(JSON.parse(was)); paint(); B().toast(oldText(e), true); load().catch(function () { /* shown already */ }); });
  }

  /* ------------------------------ sheets ------------------------------ */
  function listInner() {
    if (!P.list) return '<div class="spin"></div>';
    var o = P.list.filter(function (p) { return !closed(p); }), c = P.list.filter(closed);
    return (o.length ? o.map(function (p) { return card(p); }).join('') : '<div class="empty small">' + esc(tr('No open polls. Ask your family something.')) + '</div>') +
      (c.length ? '<details' + (P.past ? ' open' : '') + '><summary class="small muted">' + esc(tr('Closed polls')) + ' (' + c.length + ')</summary>' + c.map(function (p) { return card(p); }).join('') + '</details>' : '');
  }
  /** Logged in: go on. Otherwise the log-in screen (mobile number and password; "New here?" leads to joining), then go on. */
  function member(fn) {
    if (B().meId() || !B().openLogin) B().ensureMember(function () { fn(); }, 'Log in once, so the family knows who is voting.');
    else B().openLogin({ then: function () { fn(); }, msg: tr('Log in once, so the family knows who is voting.') });
  }
  function open() {
    css(); (function () {
      if (B().navAs) B().navAs('polls', function () { open(); }); B().openSheet('<div class="no-tr"><h2 style="margin:0 36px 8px 0">📊 ' + esc(tr('Family polls')) + '</h2><button type="button" class="btn ok qa-main" style="margin:0 0 12px" data-poll="new">＋ ' + esc(tr('Create a poll')) + '</button><div id="plList">' + listInner() + '</div><div class="error small" id="plErr"></div></div>');
      load().catch(function (e) { var x = $('#plErr'), l = $('#plList'); if (x) x.textContent = oldText(e); if (l && !P.list) l.innerHTML = ''; });
    })();
  }
  function oneInner(p) {
    var names = p.who ? p.o.map(function (o, i) {
      return p.who[i].length ? '<div class="pl-w"><b>' + esc(o) + '</b><div class="chips">' + p.who[i].map(function (id) { return '<span class="pchip">' + esc(person(id) ? person(id).name : '…') + '</span>'; }).join(' ') + '</div></div>' : '';
    }).join('') : p.guest ? '<p class="small muted">🔑 ' + esc(tr('Tap an answer to log in and vote. Then you also see who voted.')) + '</p>' : '<p class="small muted">🙈 ' + esc(tr('The names of the voters are hidden in this poll.')) + '</p>';
    var b = function (k, ico, t, x) { return '<button type="button" class="btn light" data-poll="' + k + '"' + (x || '') + '>' + ico + ' ' + esc(tr(t)) + '</button>'; };
    return card(p, true) + names + '<div class="pl-acts" data-poll-card="' + esc(p.id) + '">' + (p.aud === 'all' && !closed(p) ? b('wa', '📲', 'Share on WhatsApp') : '') +
      (mayChange(p) ? (closed(p) ? b('reopen', '↩', 'Open again') : b('close', '🏁', 'Close the poll')) + b('del', '🗑️', 'Remove') : '') + b('all', '📊', 'All polls') + '</div>';
  }
  function see(id) {
    var p = byId(id); css();
    if (!p) { B().toast(tr('This poll is not there any more, or it is only for some relatives.'), true); return; }
    if (B().navAs) B().navAs('poll' + id, function () { see(id); }); B().openSheet('<div id="plOne" class="no-tr" data-id="' + esc(id) + '" style="padding-top:8px">' + oneInner(p) + '</div>');
  }
  function state(id, to) {
    B().busy(true, tr('Saving…'));
    B().api('pollState', { id: id, state: to, me: (B().member() || {}).id, secret: (B().member() || {}).secret }).then(function (r) {
      P.seq[id] = (P.seq[id] || 0) + 1;
      if (r.deleted) { P.list = P.list.filter(function (x) { return x.id !== id; }); B().toast(tr('Removed.')); open(); } else { put(r); paint(); }
      paint();
    }).catch(function (e) { B().toast(oldText(e), true); }).then(function () { B().busy(false); });
  }

  /* ------------------------------ asking ------------------------------ */
  function create() {
    member(function () {
      css();
      var aud = 'all', days = 7, g = (B().groupsAll ? B().groupsAll() : []).filter(function (x) { return (x.members || []).indexOf(B().meId()) !== -1; });
      var chip = function (k, v, on, h) { return '<button type="button" class="pchip pl-c' + (on ? ' on' : '') + '" data-plc="' + k + '" data-v="' + esc(v) + '" aria-pressed="' + on + '">' + h + '</button>'; };
      var opt = function (n) { return '<input class="pl-in" maxlength="80" aria-label="' + esc(tf('Answer {n}', { n: n })) + '" placeholder="' + esc(tf('Answer {n}', { n: n })) + '">'; };
      var sw = function (id, on, t, x) { return '<label class="pl-sw"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span><b>' + esc(tr(t)) + '</b><small>' + esc(tr(x)) + '</small></span></label>'; };
      B().openSheet('<div class="no-tr" id="plNew"><h2 style="margin:0 36px 4px 0">📊 ' + esc(tr('Create a poll')) + '</h2>' +
        '<label for="plQ">' + esc(tr('Your question')) + '</label><textarea id="plQ" rows="2" maxlength="200" placeholder="' + esc(tr('e.g. Where shall we meet for Eid?')) + '"></textarea><div id="plPic"></div>' +
        '<label>' + esc(tr('Answers')) + '</label><div id="plOpts">' + opt(1) + opt(2) + '</div><button type="button" class="btn light small" id="plAdd">＋ ' + esc(tr('Add an answer')) + '</button>' +
        '<label>' + esc(tr('Who can vote?')) + '</label><div class="chips">' + chip('aud', 'all', true, '🌍 ' + esc(tr('Everyone'))) + chip('aud', 'family', false, '👪 ' + esc(tr('My close family'))) + g.map(function (x) { return chip('aud', 'group:' + x.id, false, esc((x.emoji || '👨‍👩‍👧') + ' ' + x.name)); }).join('') + '</div>' +
        '<label>' + esc(tr('Closes after')) + '</label><div class="chips">' + [[1, '1 day'], [3, '3 days'], [7, '1 week'], [30, '1 month'], [0, 'No end']].map(function (x) { return chip('days', x[0], x[0] === 7, esc(tr(x[1]))); }).join('') + '</div>' +
        sw('plMulti', false, 'Allow more than one answer', 'Good for choosing dates') + sw('plNames', true, 'Show who voted', 'Switch off to show only the numbers') +
        '<div class="error small" id="plNErr" role="alert"></div><button type="button" class="btn ok qa-main" id="plGo">📊 ' + esc(tr('Ask the family')) + '</button></div>');
      var pic = window.RMPic ? window.RMPic.field($('#plPic'), {}) : null;
      var box = $('#plNew'), more = function () { var n = $$('.pl-in', box).length; if (n >= 8) return null; $('#plOpts').insertAdjacentHTML('beforeend', opt(n + 1)); $('#plAdd').hidden = n + 1 >= 8; return $$('.pl-in', box)[n]; };
      $('#plAdd').onclick = function () { var x = more(); if (x) x.focus(); };
      $('#plOpts').onkeydown = function (e) { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); var l = $$('.pl-in', box), n = l[l.indexOf(e.target) + 1] || more(); if (n) n.focus(); };
      box.addEventListener('click', function (e) {
        var c = e.target.closest('[data-plc]'); if (!c) return; var k = c.getAttribute('data-plc'), v = c.getAttribute('data-v');
        if (k === 'aud') aud = v; else days = +v;
        $$('[data-plc="' + k + '"]', box).forEach(function (x) { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', x === c); });
      });
      $('#plGo').onclick = function () {
        var q = $('#plQ').value.trim(), seen = {}, o = $$('.pl-in', box).map(function (x) { return x.value.replace(/\s+/g, ' ').trim(); }).filter(function (x) { var k = x.toLowerCase(); if (!x || seen[k]) return false; seen[k] = 1; return true; });
        var err = !q ? 'Please write your question.' : o.length < 2 ? 'Please write at least two different answers.' : ''; $('#plNErr').textContent = err ? tr(err) : ''; if (err) { (!q ? $('#plQ') : $$('.pl-in', box).filter(function (x) { return !x.value.trim(); })[0] || $$('.pl-in', box)[1]).focus(); return; }
        var img = pic ? pic.value().data : ''; B().busy(true, tr('Saving…'));
        api('pollSave', { poll: { photo_data: img, question: q, options: o, audience: aud, days: days, multi: $('#plMulti').checked ? 1 : 0, names: $('#plNames').checked ? 1 : 0 } }).then(function (r) {
          if (pic) window.RMPic.keep(r.img, img);
          P.me = B().meId(); P.seq[r.id] = 1; put(r); P.keep = r.id; paint(); see(r.id); B().toast(tr('Your family can vote now ✓'));
        }).catch(function (e) { var x = $('#plNErr'); if (x) x.textContent = tr(oldText(e)); }).then(function () { B().busy(false); });
      };
      setTimeout(function () { var x = $('#plQ'); if (x) x.focus(); }, 80);
    });
  }

  /* ------------------------------ taps, links, background ------------------------------ */
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-poll]'); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    var k = t.getAttribute('data-poll'), c = t.closest('[data-poll-card]'), id = c ? c.getAttribute('data-poll-card') : '', p = byId(id);
    if (k === 'all') open(); else if (k === 'new') create(); else if (k === 'see') see(id); else if (k === 'change' && p && !closed(p)) { if (!B().meId()) return; P.edit = id; paint(); } else if (k === 'fin') { P.edit = ''; paint(); } else if (k === 'vote') vote(id, +t.getAttribute('data-i'));
    else if (k === 'wa' && p) B().waShare('📊 ' + p.q + '\n' + p.o.map(function (o) { return '▫️ ' + o; }).join('\n') + '\n\n' + tr('Tap to vote') + ': ' + pollUrl(id));
    else if (k === 'close') state(id, 'closed'); else if (k === 'reopen') state(id, 'open');
    else if (k === 'del' && B().confirmInline(t, tr('Tap again to remove'))) state(id, 'deleted');
  }, true);
  /** The language comes after the poll (#poll=Q…&l=ml), so the link opens the poll in every language. */
  function pollUrl(id) { var l = (B().siteUrl().split('#')[1] || '').match(/^l=\w+$/); return location.origin + location.pathname + '#poll=' + id + (l ? '&' + l[0] : ''); }
  /** #poll=Q… from a notification or WhatsApp. Links shared before 24 Dec (#l=ml#poll=Q…) open too. Waits until the page is ready; a visitor sees the poll too. */
  function link() { var m = location.hash.match(/[#&]poll=(Q[\w-]+)/); if (!m) return; P.want = m[1]; window.RM_POLL_LINK = true; P.wantAt = Date.now(); history.replaceState(null, '', location.pathname + location.search); tick(); }
  function tick() {
    var b = B(); if (!b || !b.ready()) return;
    if (!P.words) { P.words = true; b.addWords(WORDS); }
    var me = b.meId() || '';
    if (P.want) {
      if (Date.now() - P.wantAt > 10 * 6e4) { P.want = ''; return; }
      if (P.busy || b.playing()) return;
      var id = P.want; P.want = ''; load().then(function () { see(id); }, function (e) { b.toast(oldText(e), true); }); return;
    }
    if (document.hidden || P.busy || Date.now() - P.at < (P.me !== me ? 0 : P.old ? 36e5 : P.list ? 12e4 : 8000)) return;
    load().catch(function () { /* next time */ });
  }
  window.addEventListener('hashchange', link); link();
  setInterval(function () { try { tick(); } catch (e) { /* page still starting */ } }, 1000);
  document.addEventListener('toggle', function (e) { if (e.target.closest && e.target.closest('#plList')) P.past = e.target.open; }, true);

  function css() {
    if ($('#plCss')) return;
    var s = document.createElement('style'); s.id = 'plCss';
    s.textContent = '.pl-rs{padding:8px 12px 0}.pl-rs .pl-q{font-size:15.5px}.pl-rs ul{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:4px}.pl-rs li{position:relative;display:flex;align-items:center;gap:8px;min-height:27px;padding:2px 9px;border-radius:7px;background:#f1f4f8;overflow:hidden;font-size:14.5px;line-height:1.25}.pl-rs li>i{position:absolute;left:0;top:0;bottom:0;background:#d3dfec}.pl-rs li.top>i{background:#bfe5cd}.pl-rs li.top{font-weight:700}.pl-rs li>span,.pl-rs li>b{position:relative}.pl-rs li>span{flex:1;min-width:0;overflow-wrap:anywhere}.pl-rs em{font-style:normal;font-weight:600;font-size:13px;color:#14643a}.pl-rs .pl-ft{font-size:13.5px}.pl-rs .pl-ft>span{flex:1}#plOne .pl-rs li{min-height:36px;font-size:16px}.pl-ft .btn{white-space:nowrap;flex:none;min-height:44px;margin:0 0 6px}' + '.pl-card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:10px 14px 4px;margin:8px 0}#plOne .pl-card{border:0;padding:0;margin:0}.pl-h{display:flex;align-items:center;gap:10px}#plOne .pl-h{padding-right:40px}.pl-q{flex:1;min-width:0;display:block;font-size:17px;line-height:1.3;margin:0 0 2px;overflow-wrap:anywhere}h2.pl-q{font-size:21px;margin:0 0 6px}' +
      '.pl-os.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(8.6em,100%),1fr));column-gap:18px;font-size:16px}.pl-o{position:relative;display:flex;align-items:center;gap:9px;width:100%;min-height:44px;margin:0;padding:4px 0 9px;border:0;background:none;font:inherit;font-size:16px;line-height:1.25;color:inherit;text-align:left;cursor:pointer}.pl-o.on{font-weight:600}.pl-o:disabled{cursor:default;opacity:1;color:inherit}.pl-o:focus-visible{outline:3px solid var(--brand);outline-offset:1px;border-radius:8px}' +
      '.pl-bar{position:absolute;left:31px;right:0;bottom:4px;height:5px;border-radius:3px;background:#e8edf3;overflow:hidden}.pl-bar i{display:block;height:100%;border-radius:3px;background:#5b8fc9;transition:width .35s}.pl-o.on .pl-bar i{background:var(--ok,#1a7f4b)}.pl-o.win .pl-bar i{background:#e0a100}.pl-t{flex:1;min-width:0;overflow-wrap:anywhere}.pl-n{font-weight:700}' +
      '.pl-tick{flex:none;box-sizing:border-box;width:22px;height:22px;border:2px solid #7d8ea3;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:14px;font-weight:700;color:#fff}.pl-tick.sq{border-radius:6px}.pl-o.on .pl-tick{background:var(--ok,#1a7f4b);border-color:var(--ok,#1a7f4b)}' +
      '.pl-ft{display:flex;justify-content:space-between;align-items:center;gap:4px 10px;font-size:14px;line-height:1.3;color:var(--muted);min-height:44px}.pl-ft>span{min-width:0;overflow-wrap:anywhere}.pl-ft .link{flex:none;min-height:44px;font-size:14.5px}.pl-w{margin:10px 0}.pl-w b{font-size:15px;overflow-wrap:anywhere}.pl-w .pchip{cursor:default}.pl-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.pl-acts .btn{min-height:46px;flex:1 1 auto}' +
      '.pl-ask{display:flex;flex-wrap:wrap;align-items:center;gap:12px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin:8px 0}.pl-ask>div{flex:1 1 150px;min-width:0}.pl-ask b{display:block;font-size:16px}.pl-ask small{color:var(--muted)}.pl-ico{font-size:30px}' +
      '#plNew label{display:block;margin-top:14px;font-weight:600}#plQ,.pl-in{width:100%;box-sizing:border-box;font:inherit;font-size:17px;padding:12px;border:1.5px solid #cfd8e3;border-radius:12px}.pl-in{margin:6px 0 2px}#plNew .chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}.pl-c{min-height:44px;padding:8px 14px;font-size:15px;max-width:100%;overflow-wrap:anywhere}#plAdd{min-height:44px;margin-top:6px}#plAdd[hidden]{display:none}' +
      '#plNew .pl-sw small{font-size:12.5px}#plNew .pl-sw{display:flex;gap:12px;align-items:center;min-height:48px;font-weight:400;cursor:pointer}.pl-sw input{flex:none;width:24px;height:24px;margin:0}.pl-sw b,.pl-sw small{display:block}.pl-sw small{color:var(--muted)}@media(prefers-reduced-motion:reduce){.pl-bar i{transition:none}}';
    document.head.appendChild(s);
  }

  // English: [Malayalam, Hindi, Kannada]
  var WORDS = {
    'your vote': ['നിങ്ങളുടെ വോട്ട്', 'आपका वोट', 'ನಿಮ್ಮ ಮತ'], 'Change': ['മാറ്റൂ', 'बदलें', 'ಬದಲಿಸಿ'], 'Done': ['കഴിഞ്ഞു', 'हो गया', 'ಮುಗಿಯಿತು'], 'Open': ['തുറന്നിരിക്കുന്നു', 'खुला', 'ತೆರೆದಿದೆ'],
    'Polls': ['വോട്ടെടുപ്പ്', 'पोल', 'ಮತದಾನ'], 'Family polls': ['കുടുംബ വോട്ടെടുപ്പ്', 'परिवार के पोल', 'ಕುಟುಂಬ ಮತದಾನ'], 'All polls': ['എല്ലാ വോട്ടെടുപ്പും', 'सभी पोल', 'ಎಲ್ಲಾ ಮತದಾನಗಳು'],
    'Create a poll': ['വോട്ടെടുപ്പ് തുടങ്ങൂ', 'पोल बनाएँ', 'ಮತದಾನ ರಚಿಸಿ'], 'Ask your family': ['കുടുംബത്തോട് ചോദിക്കൂ', 'परिवार से पूछें', 'ಕುಟುಂಬವನ್ನು ಕೇಳಿ'], 'Ask the family': ['കുടുംബത്തോട് ചോദിക്കൂ', 'परिवार से पूछें', 'ಕುಟುಂಬವನ್ನು ಕೇಳಿ'],
    'Where to meet? What to cook? Let everyone vote.': ['എവിടെ കൂടണം? എന്ത് പാചകം ചെയ്യണം? എല്ലാവരും വോട്ട് ചെയ്യട്ടെ.', 'कहाँ मिलें? क्या पकाएँ? सबको वोट करने दें।', 'ಎಲ್ಲಿ ಸೇರೋಣ? ಏನು ಅಡುಗೆ? ಎಲ್ಲರೂ ಮತ ಹಾಕಲಿ.'],
    'You asked': ['നിങ്ങൾ ചോദിച്ചു', 'आपने पूछा', 'ನೀವು ಕೇಳಿದ್ದೀರಿ'], '{n} asks': ['{n} ചോദിക്കുന്നു', '{n} का सवाल', '{n} ಕೇಳುತ್ತಿದ್ದಾರೆ'], 'Closed': ['അവസാനിച്ചു', 'बंद', 'ಮುಗಿದಿದೆ'],
    'Choose one': ['ഒന്ന് തിരഞ്ഞെടുക്കൂ', 'एक चुनें', 'ಒಂದನ್ನು ಆರಿಸಿ'], 'Choose one or more': ['ഒന്നോ അതിലധികമോ തിരഞ്ഞെടുക്കൂ', 'एक या ज़्यादा चुनें', 'ಒಂದು ಅಥವಾ ಹೆಚ್ಚು ಆರಿಸಿ'],
    '{n} hours left': ['{n} മണിക്കൂർ ബാക്കി', '{n} घंटे बाकी', '{n} ಗಂಟೆ ಬಾಕಿ'], '{n} days left': ['{n} ദിവസം ബാക്കി', '{n} दिन बाकी', '{n} ದಿನ ಬಾಕಿ'],
    '1 person voted': ['ഒരാൾ വോട്ട് ചെയ്തു', '1 व्यक्ति ने वोट दिया', '1 ವ್ಯಕ್ತಿ ಮತ ಹಾಕಿದ್ದಾರೆ'], '{n} people voted': ['{n} പേർ വോട്ട് ചെയ്തു', '{n} लोगों ने वोट दिया', '{n} ಜನ ಮತ ಹಾಕಿದ್ದಾರೆ'], 'See votes': ['വോട്ടുകൾ കാണൂ', 'वोट देखें', 'ಮತಗಳನ್ನು ನೋಡಿ'],
    'No open polls. Ask your family something.': ['ഇപ്പോൾ വോട്ടെടുപ്പില്ല. കുടുംബത്തോട് എന്തെങ്കിലും ചോദിക്കൂ.', 'अभी कोई खुला पोल नहीं। परिवार से कुछ पूछें।', 'ತೆರೆದ ಮತದಾನವಿಲ್ಲ. ಕುಟುಂಬವನ್ನು ಏನಾದರೂ ಕೇಳಿ.'], 'Closed polls': ['അവസാനിച്ചവ', 'बंद पोल', 'ಮುಗಿದ ಮತದಾನಗಳು'],
    'Log in once, so the family knows who is voting.': ['ഒരു തവണ ലോഗിൻ ചെയ്യൂ, ആരാണ് വോട്ട് ചെയ്യുന്നതെന്ന് കുടുംബം അറിയട്ടെ.', 'एक बार लॉग इन करें, ताकि परिवार जाने कि कौन वोट कर रहा है।', 'ಒಮ್ಮೆ ಲಾಗಿನ್ ಆಗಿ, ಯಾರು ಮತ ಹಾಕುತ್ತಿದ್ದಾರೆಂದು ಕುಟುಂಬಕ್ಕೆ ತಿಳಿಯಲಿ.'],
    'Tap an answer to log in and vote. Then you also see who voted.': ['ലോഗിൻ ചെയ്ത് വോട്ട് ചെയ്യാൻ ഒരു ഉത്തരം തൊടൂ. ആരൊക്കെ വോട്ട് ചെയ്തെന്നും അപ്പോൾ കാണാം.', 'लॉग इन करके वोट देने के लिए एक जवाब पर टैप करें। फिर आप देख सकेंगे कि किसने वोट दिया।', 'ಲಾಗಿನ್ ಆಗಿ ಮತ ಹಾಕಲು ಒಂದು ಉತ್ತರ ಒತ್ತಿ. ಆಗ ಯಾರು ಮತ ಹಾಕಿದರೆಂದೂ ಕಾಣುತ್ತದೆ.'],
    'Your vote is saved ✓': ['നിങ്ങളുടെ വോട്ട് സേവ് ചെയ്തു ✓', 'आपका वोट सेव हो गया ✓', 'ನಿಮ್ಮ ಮತ ಉಳಿಸಲಾಗಿದೆ ✓'], 'You have already voted. Tap another answer to change it.': ['നിങ്ങൾ വോട്ട് ചെയ്തു കഴിഞ്ഞു. മാറ്റാൻ മറ്റൊരു ഉത്തരം തൊടൂ.', 'आप वोट दे चुके हैं। बदलने के लिए दूसरे जवाब पर टैप करें।', 'ನೀವು ಈಗಾಗಲೇ ಮತ ಹಾಕಿದ್ದೀರಿ. ಬದಲಿಸಲು ಬೇರೆ ಉತ್ತರ ಒತ್ತಿ.'],
    'The names of the voters are hidden in this poll.': ['ഈ വോട്ടെടുപ്പിൽ പേരുകൾ കാണിക്കില്ല.', 'इस पोल में वोट देने वालों के नाम छिपे हैं।', 'ಈ ಮತದಾನದಲ್ಲಿ ಹೆಸರುಗಳನ್ನು ತೋರಿಸುವುದಿಲ್ಲ.'],
    'Share on WhatsApp': ['WhatsApp-ൽ പങ്കിടൂ', 'WhatsApp पर भेजें', 'WhatsApp ನಲ್ಲಿ ಹಂಚಿ'], 'Open again': ['വീണ്ടും തുറക്കൂ', 'फिर से खोलें', 'ಮತ್ತೆ ತೆರೆಯಿರಿ'], 'Close the poll': ['വോട്ടെടുപ്പ് അവസാനിപ്പിക്കൂ', 'पोल बंद करें', 'ಮತದಾನ ಮುಗಿಸಿ'],
    'Remove': ['നീക്കം ചെയ്യൂ', 'हटाएँ', 'ತೆಗೆಯಿರಿ'], 'Removed.': ['നീക്കം ചെയ്തു.', 'हटा दिया।', 'ತೆಗೆಯಲಾಗಿದೆ.'], 'Tap again to remove': ['നീക്കാൻ വീണ്ടും തൊടൂ', 'हटाने के लिए फिर टैप करें', 'ತೆಗೆಯಲು ಮತ್ತೆ ಒತ್ತಿ'],
    'This poll is not there any more, or it is only for some relatives.': ['ഈ വോട്ടെടുപ്പ് ഇപ്പോഴില്ല, അല്ലെങ്കിൽ ചില ബന്ധുക്കൾക്ക് മാത്രമാണ്.', 'यह पोल अब नहीं है, या सिर्फ़ कुछ रिश्तेदारों के लिए है।', 'ಈ ಮತದಾನ ಈಗ ಇಲ್ಲ, ಅಥವಾ ಕೆಲವು ಸಂಬಂಧಿಕರಿಗೆ ಮಾತ್ರ.'],
    'Your question': ['നിങ്ങളുടെ ചോദ്യം', 'आपका सवाल', 'ನಿಮ್ಮ ಪ್ರಶ್ನೆ'], 'e.g. Where shall we meet for Eid?': ['ഉദാ: ഈദിന് എവിടെ കൂടാം?', 'जैसे: ईद पर कहाँ मिलें?', 'ಉದಾ: ಈದ್‌ಗೆ ಎಲ್ಲಿ ಸೇರೋಣ?'], 'Answers': ['ഉത്തരങ്ങൾ', 'जवाब', 'ಉತ್ತರಗಳು'], 'Answer {n}': ['ഉത്തരം {n}', 'जवाब {n}', 'ಉತ್ತರ {n}'], 'Add an answer': ['ഉത്തരം ചേർക്കൂ', 'जवाब जोड़ें', 'ಉತ್ತರ ಸೇರಿಸಿ'],
    'Who can vote?': ['ആർക്ക് വോട്ട് ചെയ്യാം?', 'कौन वोट कर सकता है?', 'ಯಾರು ಮತ ಹಾಕಬಹುದು?'], 'Everyone': ['എല്ലാവർക്കും', 'सभी', 'ಎಲ್ಲರೂ'], 'My close family': ['എന്റെ അടുത്ത കുടുംബം', 'मेरा क़रीबी परिवार', 'ನನ್ನ ಹತ್ತಿರದ ಕುಟುಂಬ'],
    'Closes after': ['എപ്പോൾ അവസാനിക്കണം', 'कब बंद हो', 'ಯಾವಾಗ ಮುಗಿಯಬೇಕು'], '1 day': ['1 ദിവസം', '1 दिन', '1 ದಿನ'], '3 days': ['3 ദിവസം', '3 दिन', '3 ದಿನ'], '1 week': ['1 ആഴ്ച', '1 हफ़्ता', '1 ವಾರ'], '1 month': ['1 മാസം', '1 महीना', '1 ತಿಂಗಳು'], 'No end': ['അവസാനമില്ല', 'कोई सीमा नहीं', 'ಮಿತಿ ಇಲ್ಲ'],
    'Allow more than one answer': ['ഒന്നിലധികം ഉത്തരം അനുവദിക്കൂ', 'एक से ज़्यादा जवाब की अनुमति', 'ಒಂದಕ್ಕಿಂತ ಹೆಚ್ಚು ಉತ್ತರ ಅನುಮತಿಸಿ'], 'Good for choosing dates': ['തീയതി തിരഞ്ഞെടുക്കാൻ നല്ലത്', 'तारीख़ चुनने के लिए अच्छा', 'ದಿನಾಂಕ ಆರಿಸಲು ಒಳ್ಳೆಯದು'],
    'Show who voted': ['ആര് വോട്ട് ചെയ്തെന്ന് കാണിക്കൂ', 'किसने वोट दिया, दिखाएँ', 'ಯಾರು ಮತ ಹಾಕಿದರೆಂದು ತೋರಿಸಿ'], 'Switch off to show only the numbers': ['എണ്ണം മാത്രം കാണിക്കാൻ ഓഫാക്കൂ', 'सिर्फ़ गिनती दिखाने के लिए बंद करें', 'ಸಂಖ್ಯೆ ಮಾತ್ರ ತೋರಿಸಲು ಆಫ್ ಮಾಡಿ'],
    'Please write your question.': ['ദയവായി ചോദ്യം എഴുതൂ.', 'कृपया अपना सवाल लिखें।', 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಬರೆಯಿರಿ.'], 'Please write at least two different answers.': ['കുറഞ്ഞത് രണ്ട് വ്യത്യസ്ത ഉത്തരങ്ങൾ എഴുതൂ.', 'कम से कम दो अलग जवाब लिखें।', 'ಕನಿಷ್ಠ ಎರಡು ಬೇರೆ ಉತ್ತರಗಳನ್ನು ಬರೆಯಿರಿ.'],
    'Your family can vote now ✓': ['ഇനി കുടുംബത്തിന് വോട്ട് ചെയ്യാം ✓', 'अब परिवार वोट कर सकता है ✓', 'ಈಗ ಕುಟುಂಬ ಮತ ಹಾಕಬಹುದು ✓'], 'Tap to vote': ['വോട്ട് ചെയ്യാൻ തൊടൂ', 'वोट देने के लिए टैप करें', 'ಮತ ಹಾಕಲು ಒತ್ತಿ'],
    'Polls need the new Apps Script (Polls.gs). Ask the admin to update it.': ['വോട്ടെടുപ്പിന് പുതിയ Apps Script (Polls.gs) വേണം. അഡ്മിനോട് പറയൂ.', 'पोल के लिए नया Apps Script (Polls.gs) चाहिए। एडमिन से कहें।', 'ಮತದಾನಕ್ಕೆ ಹೊಸ Apps Script (Polls.gs) ಬೇಕು. ಅಡ್ಮಿನ್‌ಗೆ ಹೇಳಿ.']
  };
  window.RMPoll = { topHtml: topHtml, homeHtml: homeHtml, open: open, create: create };
})();
