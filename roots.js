/* RootMap · My Roots (RM_ROOTS, 26 Dec, Ansar: "Ancestor pack")
 * Home: how many parents, grandparents, great-grandparents and older ancestors I know, and the next name to find. Not logged in, or nothing missing nearby: the question of the week for the whole family.
 * "Ask an elder" makes one short question for WhatsApp (Malayalam first). The elder answers with a voice message; nobody has to open RootMap or type. "I know" adds the father or mother with "Who told you?" and sure / not sure.
 * That stands in the notes of the person as "Told by <name>. Sure." or "Told by <name>. Not sure yet." (Rewards.gs, rootTold_, gives the score for it after the approval).
 * Link: ?by=<me>#root=<person>:<f or m>&by=<me> opens the form without a login. Points and score are shown only when RMWeek.sees() (RM_ONLY). */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function P(id) { var S = B().S; return id && S.byId ? S.byId[id] || null : null; }
  function real(id) { var p = P(id); return p && !B().isPh(p) ? p : null; }
  function av(p) { return '<span class="rt-av">' + B().avatarInner(p) + '</span>'; }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function year(p) { var m = String(p && p.birth_date || '').match(/\d{4}/); return m ? +m[0] : 0; }
  function admin() { return !!(B().S.me && B().S.me.isAdmin); }
  function people() { return B().S.data.people; }
  function ready() { return !!(B() && B().ready() && B().S.byId && B().S.data.people.length); }
  var KS = 'rm_root_sent_v1', KA = 'rm_root_ask_v1', DAY = 864e5, T = { kids: null, src: null, of: '', lang: '', who: '' };
  var LEVEL = ['Parents', 'Grandparents', 'Great-grandparents', 'One step older'];

  /* ------------------------------ what is known, what is missing ------------------------------ */
  function kidsMap() { var d = B().S.data; if (T.src === d) return T.kids; var k = {}; d.people.forEach(function (p) { [p.father_id, p.mother_id].forEach(function (x) { if (x) (k[x] = k[x] || []).push(p); }); }); T.src = d; T.kids = k; return k; }
  function kids(id) { return (kidsMap()[id] || []).filter(function (p) { return !B().isPh(p); }).sort(function (a, b) { return (year(a) || 9999) - (year(b) || 9999); }); }
  function sent(id, side) { var t = get(KS)[id + ':' + side]; return !!t && Date.now() - t < 14 * DAY; }
  function parentId(p, side) { return side === 'f' ? p.father_id : p.mother_id; }
  function missing(p, side) { return !!p && !real(parentId(p, side)); }
  /** Four rows of slots above one person: { p } known, { of, side } a name to find, null = the step below is not known yet. */
  function lines(id) {
    var row = [P(id)].map(function (p) { return { p: p }; }), out = [];
    for (var i = 0; i < 4; i++) {
      var next = []; row.forEach(function (x) { ['f', 'm'].forEach(function (s) { if (!x || !x.p) { next.push(null); return; } var q = real(parentId(x.p, s)); next.push(q ? { p: q } : { of: x.p, side: s }); }); });
      out.push(next); row = next;
    }
    return out;
  }
  function gaps(id) { var l = []; lines(id).forEach(function (r) { r.forEach(function (x) { if (x && x.of && !sent(x.of.id, x.side) && !l.some(function (y) { return y.of === x.of && y.side === x.side; })) l.push(x); }); }); return l; }
  /** For the whole family: people at the top of a line, with the most descendants first. Another one every week. */
  function family() {
    var seen = {}, down = function (id) { var s = {}, st = [id], n = 0; while (st.length) (kidsMap()[st.pop()] || []).forEach(function (k) { if (!s[k.id]) { s[k.id] = 1; n++; st.push(k.id); } }); return n; }, l = [];
    people().forEach(function (p) { if (B().isPh(p) || seen[p.id]) return; seen[p.id] = 1; if (!missing(p, 'f') && !missing(p, 'm')) return; if (!kids(p.id).some(function (k) { return kids(k.id).length; })) return; l.push([down(p.id), p]); });
    return l.sort(function (a, b) { return b[0] - a[0] || (a[1].id < b[1].id ? -1 : 1); }).slice(0, 12).map(function (x) { return { of: x[1], side: missing(x[1], 'f') ? 'f' : 'm', n: x[0] }; });
  }
  function weekly() { var l = family().filter(function (x) { return !sent(x.of.id, x.side); }), w = Math.floor((Date.now() + 19800000 + 3 * DAY) / (7 * DAY)); return l.length ? l[w % l.length] : null; }
  function who(p) { var k = kids(p.id), nm = k.slice(0, 3).map(function (x) { return x.name; }).join(', '); return nm ? tf('Children: {n}', { n: nm }) + (k.length > 3 ? ' …' : '') : p.place || ''; }
  function ask(x) { return tf(x.side === 'f' ? 'Who was the father of {n}?' : 'Who was the mother of {n}?', { n: x.of.name }); }
  /** Score: only for a logged-in influencer (RM_ONLY). */
  function score() { var W = window.RMWeek, d = W && W.sees() ? W.plan() : null; return d && d.rt ? d : null; }
  function day(v) { return new Date(v + 'T00:00:00Z').toLocaleDateString(({ ml: 'ml-IN', hi: 'hi-IN', kn: 'kn-IN' })[B().lang()] || 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }); }
  function scoreLine() { var d = score(); return d ? '<p class="rt-sc">⭐ ' + esc(tf('+{n} score for each ancestor after the admin has approved it.', { n: d.rt })) + (d.live ? '' : ' ' + esc(tf('It counts for what you send from Monday, {d}.', { d: day(d.from) }))) + '</p>' : ''; }

  /* ------------------------------ Home ------------------------------ */
  function gapBox(x, small) {
    var a = get(KA)[x.of.id + ':' + x.side], d = ' data-of="' + esc(x.of.id) + '" data-side="' + x.side + '"';
    return '<div class="rt-q"><div class="rt-h">' + av(x.of) + '<div><b>' + esc(ask(x)) + '</b><small>' + esc(who(x.of)) + (x.n && !small ? ' · ' + esc(tf('{n} relatives come from here', { n: x.n })) : '') + '</small>' + (a ? '<small class="rt-a">📤 ' + esc(tf('You asked on {d}. Did you get the answer?', { d: day(new Date(a + 19800000).toISOString().slice(0, 10)) })) + '</small>' : '') + '</div></div>' +
      '<div class="rt-b"><button type="button" class="btn ok" data-rt="add"' + d + '>✏️ ' + esc(tr('I know')) + '</button><button type="button" class="btn light" data-rt="ask"' + d + '>🎤 ' + esc(tr('Ask an elder')) + '</button></div></div>';
  }
  function bars(l) {
    return '<div class="rt-bars">' + l.map(function (r, i) { var n = r.filter(function (x) { return x && x.p; }).length; return '<div><span>' + esc(tr(LEVEL[i])) + '</span><i><u style="width:' + Math.round(n * 100 / r.length) + '%"></u></i><b>' + n + '/' + r.length + '</b></div>'; }).join('') + '</div>';
  }
  function homeHtml() {
    if (!ready()) return ''; css(); var me = B().meId(), mine = me && P(me), g = mine ? gaps(me) : [], w = weekly(); if (!mine && !w) return '';
    var film = mine && window.RMRootPlay ? window.RMRootPlay.html(me) : ''; // RM_ROOTPLAY
    return '<section class="rt no-tr' + (film && window.RMRootPlay.on() ? ' rmf-on' : '') + '"><h3>🌳 ' + esc(tr(mine ? 'My roots' : 'Help us find our ancestors')) + '</h3>' + (film ? film : window.RMShow ? (mine ? window.RMShow.roots(lines(me), mine, av, LEVEL.map(tr)) : window.RMShow.hero('elder', 'An elder tells the old names of the family')) /* RM_SHOW */ : mine ? bars(lines(me)) : '<p>' + esc(tr('The elders know the old names. Ask them now, one question at a time.')) + '</p>') + (film ? scoreLine() : '<div id="rtNext">' + // RM_FILM: the film asks for the next name
      (g.length ? '<small class="rt-n">' + esc(tr('The next name to find')) + '</small>' + gapBox(g[0]) : w ? '<small class="rt-n">' + esc(tr('Question of the week for the whole family')) + '</small>' + gapBox(w) : '<p>🎉 ' + esc(tr('Wonderful! You know them all.')) + '</p>') + scoreLine() + '</div>') +
      '<button type="button" class="btn light rt-w" data-rt="' + (mine ? 'open' : 'me') + '">' + (mine ? '🌳 ' + esc(tr('See all my roots')) : '🙋 ' + esc(tr('Find my name and see my roots'))) + '</button></section>';
  }

  /* ------------------------------ the page ------------------------------ */
  function open(id) {
    if (!ready()) return; id = id && P(id) ? id : B().meId(); if (!id || !P(id)) { B().ensureMember(function () { open(B().meId()); }, 'Log in to see your roots.'); return; }
    css(); if (B().navAs) B().navAs('roots' + id, function () { open(id); });
    var me = B().meId(), p = P(id), L = lines(id), n = 0, w = weekly(), G = gaps(id); L.forEach(function (r) { r.forEach(function (x) { if (x && x.p) n++; }); });
    B().openSheet('<div class="bd no-tr rt-page"><h2>🌳 ' + esc(id === me ? tr('My roots') : tf('Roots of {n}', { n: p.name })) + '</h2>' + (window.RMShow ? (window.RMRootPlay ? window.RMRootPlay.rows(id, L) : window.RMShow.roots(L, p, av, LEVEL.map(tr))) + '<p><b>👉 ' + esc(tr('Tap a ? to fill it')) + '</b></p>' /* RM_SHOW */ : '<p>' + esc(tf('{n} of 30 ancestors known', { n: n })) + '. ' + esc(tr('Tap an empty place to fill it or to ask an elder.')) + '</p>') + scoreLine() +
      L.map(function (r, i) {
        var hid = r.filter(function (x) { return !x; }).length, seen = {}, cells = r.map(function (x) {
          if (!x) return ''; if (x.p) return '<button type="button" class="rt-c" data-nav="' + esc(x.p.id) + '">' + av(x.p) + '<b>' + esc(x.p.name) + '</b>' + (told(x.p.notes) && !told(x.p.notes)[2] ? '<small>❓ ' + esc(tr('Not sure yet')) + '</small>' : '') + '</button>';
          var k = x.of.id + x.side; if (seen[k]) return ''; seen[k] = 1; var s = sent(x.of.id, x.side);
          return '<button type="button" class="rt-c gap' + (s ? ' wait' : '') + '" data-rt="pick" data-of="' + esc(x.of.id) + '" data-side="' + x.side + '"' + (s ? ' disabled' : '') + '><span class="rt-av">' + (s ? '⏳' : '?') + '</span><b>' + esc(tf(x.side === 'f' ? 'Father of {n}' : 'Mother of {n}', { n: x.of.name })) + '</b>' + (s ? '<small>' + esc(tr('Sent. It waits for the admin.')) + '</small>' : '') + '</button>';
        }).join('');
        return '<h3>' + esc(tr(LEVEL[i])) + ' <small>' + r.filter(function (x) { return x && x.p; }).length + '/' + r.length + '</small></h3>' + (cells ? '<div class="rt-g">' + cells + '</div>' : '') + (hid ? '<p class="muted" title="' + esc(tf('{n} more places open when the step before is known.', { n: hid })) + '">🔒 ' + (window.RMShow ? '× ' + hid /* RM_SHOW */ : esc(tf('{n} more places open when the step before is known.', { n: hid }))) + '</p>' : '');
      }).join('') +
      (G.length ? '<button type="button" class="btn ok rt-w" data-rt="group" data-of="' + esc(id) + '">📤 ' + esc(tr('Send my questions to the family group')) + '</button>' : '') +
      (w ? '<h3>🔎 ' + esc(tr('Question of the week for the whole family')) + '</h3>' + gapBox(w) : '') + '</div>');
    $('#sheetContent').onclick = null;
  }
  function pick(x) {
    css(); if (B().navAs) B().navAs('rootpick' + x.of.id + x.side, function () { pick(x); });
    B().openSheet('<div class="bd no-tr"><h2>🔎 ' + esc(tr('The next name to find')) + '</h2>' + gapBox(x) + '</div>'); $('#sheetContent').onclick = null;
  }

  /* ------------------------------ ask an elder on WhatsApp ------------------------------ */
  /** Living relatives near this person who may still know: the oldest generation first. */
  function elders(id) {
    var S = B().S, d = {}, q = [id], l = []; d[id] = 0;
    while (q.length) { var x = q.shift(), p = P(x); if (!p || d[x] >= 4) continue; [p.father_id, p.mother_id].concat((kidsMap()[x] || []).map(function (k) { return k.id; }), (S.unionsOf[x] || []).map(function (u) { return u.spouseId; })).forEach(function (y) { if (y && P(y) && d[y] == null) { d[y] = d[x] + 1; q.push(y); } }); }
    var deep = function (y, n) { var k = kidsMap()[y] || []; return n > 6 || !k.length ? 0 : 1 + Math.max.apply(null, k.map(function (z) { return deep(z.id, n + 1); })); }, me = B().meId();
    Object.keys(d).forEach(function (y) { var p = P(y); if (y !== me && p.is_living === 'YES' && !p.death_date && !B().isPh(p) && (!year(p) || year(p) > 1915)) { var g = deep(y, 0); if (!year(p) && (g >= 4 || kids(y).some(function (k) { return B().isDeceased(k); }))) return; /* marked as living, but surely not certain: never named in a message (the same care as RM_LIVING in story.js) */ if (g >= 1) l.push([g * 2 - d[y], year(p) || 2100, p]); } });
    return l.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }).slice(0, 6).map(function (x) { return x[2]; });
  }
  /* Written the way one speaks to an elder at home. No link: the answer is a voice message in WhatsApp. {c} = the person, {k} = the children, so that the elder knows who is meant. */
  var Q = {
    ml: { n: 'മലയാളം', hi: '{e}, ', a: '🌳 നമ്മുടെ കുടുംബത്തിന്റെ വേരുകൾ കണ്ടെത്താൻ ഒരു ചെറിയ സഹായം വേണം.', k: ' (മക്കൾ: {k})', f: '❓ {c}{k} – ഇവരുടെ ഉപ്പയുടെ (പിതാവിന്റെ) പേര് എന്തായിരുന്നു?', m: '❓ {c}{k} – ഇവരുടെ ഉമ്മയുടെ (മാതാവിന്റെ) പേര് എന്തായിരുന്നു?', h: '🏠 അവരുടെ വീട്ടുപേരും നാടും ഓർമ്മയുണ്ടോ?', v: '🎤 മറുപടിയായി ഒരു വോയ്സ് മെസേജ് അയച്ചാൽ മതി. ഒന്നും തുറക്കുകയോ ടൈപ്പ് ചെയ്യുകയോ വേണ്ട. അറിയില്ലെങ്കിൽ, ആർക്ക് അറിയാമെന്ന് പറഞ്ഞാലും മതി.', g: 'അറിയാവുന്നവർ ഇവിടെ വോയ്സ് മെസേജ് അയക്കൂ, അല്ലെങ്കിൽ ലിങ്ക് തുറന്ന് എഴുതൂ. ലോഗിൻ വേണ്ട:' },
    en: { n: 'English', hi: '{e}, ', a: '🌳 I need a little help to find the roots of our family.', k: ' (children: {k})', f: '❓ {c}{k}: what was the name of the father?', m: '❓ {c}{k}: what was the name of the mother?', h: '🏠 Do you remember the house name and the place?', v: '🎤 Just send a voice message as the answer. You do not need to open or type anything. If you do not know it, tell me who may know.', g: 'If you know it, send a voice message here, or open the link and write it. No login is needed:' },
    hi: { n: 'हिन्दी', hi: '{e}, ', a: '🌳 हमारे परिवार की जड़ें खोजने में थोड़ी मदद चाहिए।', k: ' (बच्चे: {k})', f: '❓ {c}{k}: इनके पिता का नाम क्या था?', m: '❓ {c}{k}: इनकी माता का नाम क्या था?', h: '🏠 क्या घर का नाम और जगह याद है?', v: '🎤 जवाब में बस एक वॉइस मैसेज भेज दीजिए। कुछ खोलने या टाइप करने की ज़रूरत नहीं। अगर नहीं पता, तो बताइए किसे पता होगा।', g: 'जिन्हें पता हो, यहाँ वॉइस मैसेज भेजें या लिंक खोलकर लिखें। लॉगिन की ज़रूरत नहीं:' },
    kn: { n: 'ಕನ್ನಡ', hi: '{e}, ', a: '🌳 ನಮ್ಮ ಕುಟುಂಬದ ಬೇರುಗಳನ್ನು ಹುಡುಕಲು ಸ್ವಲ್ಪ ಸಹಾಯ ಬೇಕು.', k: ' (ಮಕ್ಕಳು: {k})', f: '❓ {c}{k}: ಇವರ ತಂದೆಯ ಹೆಸರು ಏನು?', m: '❓ {c}{k}: ಇವರ ತಾಯಿಯ ಹೆಸರು ಏನು?', h: '🏠 ಮನೆಯ ಹೆಸರು ಮತ್ತು ಊರು ನೆನಪಿದೆಯೇ?', v: '🎤 ಉತ್ತರವಾಗಿ ಒಂದು ವಾಯ್ಸ್ ಮೆಸೇಜ್ ಕಳುಹಿಸಿದರೆ ಸಾಕು. ಏನನ್ನೂ ತೆರೆಯಬೇಕಿಲ್ಲ, ಟೈಪ್ ಮಾಡಬೇಕಿಲ್ಲ. ಗೊತ್ತಿಲ್ಲದಿದ್ದರೆ, ಯಾರಿಗೆ ಗೊತ್ತಿರಬಹುದು ಎಂದು ಹೇಳಿ.', g: 'ಗೊತ್ತಿದ್ದವರು ಇಲ್ಲಿ ವಾಯ್ಸ್ ಮೆಸೇಜ್ ಕಳುಹಿಸಿ, ಅಥವಾ ಲಿಂಕ್ ತೆರೆದು ಬರೆಯಿರಿ. ಲಾಗಿನ್ ಬೇಡ:' }
  };
  function fill(s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return o[k] || ''; }); }
  function line(x, l) { var k = kids(x.of.id).slice(0, 3).map(function (y) { return y.name; }).join(', '); return fill(Q[l][x.side], { c: x.of.name, k: k ? fill(Q[l].k, { k: k }) : '' }); }
  function text(x, l, e) { var q = Q[l]; return (e ? fill(q.hi, { e: e }) : '') + q.a + '\n\n' + line(x, l) + '\n' + q.h + '\n\n' + q.v; }
  function link(x) { var me = B().meId(), e = encodeURIComponent; return location.origin + location.pathname + (me ? '?by=' + e(me) : '') + '#root=' + e(x.of.id) + ':' + x.side + (me ? '&by=' + e(me) : ''); }
  function noteAsk(x) { var a = get(KA); a[x.of.id + ':' + x.side] = Date.now(); put(KA, a); }
  function langNow() { return T.lang || (T.lang = get('rm_root_lang_v1').l || (B().lang() && B().lang() !== 'en' ? B().lang() : 'ml')); }
  function openAsk(x) {
    css(); if (B().navAs) B().navAs('rootask' + x.of.id + x.side, function () { openAsk(x); }); T.who = ''; var E = elders(x.of.id);
    B().openSheet('<div class="bd no-tr"><h2>🎤 ' + esc(tr('Ask an elder')) + '</h2><p><b>' + esc(ask(x)) + '</b></p>' + (E.length ? '<p>' + esc(tr('Who may know it? Tap a name to put it into the message.')) + '</p><div class="rt-e">' + E.map(function (p) { return '<button type="button" data-rt="who" data-id="' + esc(p.id) + '" aria-pressed="false">' + av(p) + '<span>' + esc(p.name) + '</span></button>'; }).join('') + '</div>' : '') +
      '<p>' + esc(tr('Language of the message')) + '</p><div class="rt-l">' + Object.keys(Q).map(function (l) { return '<button type="button" data-rt="lang" data-l="' + l + '" aria-pressed="' + (l === langNow()) + '">' + Q[l].n + '</button>'; }).join('') + '</div><div class="rt-msg" id="rtMsg"></div>' +
      '<button type="button" class="btn ok rt-w" data-rt="send">📤 ' + esc(tr('Send on WhatsApp')) + '</button>' + (window.RMShow ? window.RMShow.steps([['send', 'You send the question'], ['voice', 'The elder sends a voice message'], ['write', 'You write the name here']]) /* RM_SHOW */ : '<p class="muted">' + esc(tr('The elder answers with a voice message. Then come back here and write the name.')) + '</p>') +
      '<button type="button" class="btn light rt-w" data-rt="sendlink">👥 ' + esc(tr('Ask in the family group, with a link')) + '</button><button type="button" class="btn light rt-w" data-rt="add" data-of="' + esc(x.of.id) + '" data-side="' + x.side + '">✏️ ' + esc(tr('I have the answer')) + '</button></div>');
    $('#sheetContent').onclick = null; T.x = x; msg();
  }
  function msg() { var m = $('#rtMsg'); if (m) m.textContent = text(T.x, langNow(), T.who); }
  function group(id) {
    var l = langNow(), g = gaps(id).slice(0, 4); if (!g.length) return; g.forEach(noteAsk);
    B().waShare(Q[l].a + '\n\n' + g.map(function (x) { return line(x, l) + '\n👉 ' + link(x); }).join('\n\n') + '\n\n' + Q[l].g.replace(/:$/, '.'));
  }

  /* ------------------------------ I know: add the father or mother ------------------------------ */
  function told(n) { var m = String(n || '').trim().match(/^Told by (.+)\. (Sure|Not sure yet)\.$/); return m ? [0, m[1], m[2] === 'Sure'] : null; }
  function note(n) { var t = told(n); return t ? tf('Told by {n}', { n: t[1] }) + ' · ' + (t[2] ? '✓ ' + tr('Sure') : '❓ ' + tr('Not sure yet')) : n; }
  function under(id) { var s = {}, st = [id]; s[id] = 1; while (st.length) (kidsMap()[st.pop()] || []).forEach(function (k) { if (!s[k.id]) { s[k.id] = 1; st.push(k.id); } }); return s; }
  function openAdd(x, by, IN) { // IN = { host, done }: the form stands inside the film (rootplay.js), not on a page of its own
    css(); var sheet = function (h) { if (IN) IN.host.innerHTML = h; else B().openSheet(h); }; if (!IN && B().navAs) B().navAs('rootadd' + x.of.id + x.side, function () { openAdd(x, by); }); var me = B().meId(), w = B().sender(), known = admin() || (!!me && B().phoneOk(w.phone)), E = elders(x.of.id), f = x.side === 'f'; by = by && P(by) && by !== me ? by : '';
    if (!missing(x.of, x.side)) { sheet('<div class="bd no-tr"><h2>✓ ' + esc(tr('Somebody has already added this name. Thank you!')) + '</h2>' + gapless(x) + '</div>'); $('#sheetContent').onclick = null; return; }
    sheet('<div class="bd no-tr">' + (IN ? '<b class="rmf-qt">❓ ' + esc(ask(x)) + '</b>' : '<h2>' + (f ? '👨' : '👩') + ' ' + esc(ask(x)) + '</h2><p class="muted">' + esc(who(x.of)) + '</p>') + (by ? '<p class="okbox">' + esc(tf('{n} asks for your help. No login is needed.', { n: P(by).name })) + '</p>' : '') + '<form id="rtAdd" novalidate autocomplete="off">' +
      '<label>' + esc(tr('Name')) + '<input name="nm" maxlength="80" autocapitalize="words"></label><div id="rtSame"></div>' +
      (IN ? '<details class="rmf-more"><summary>🏠 📍 ' + esc(tr('House name and place, if you know them')) + '</summary>' : '') + '<label>🏠 ' + esc(tr('House or family name, if you know it')) + '<input name="fam" maxlength="60" autocapitalize="words"></label>' + famChip(x) + '<label>📍 ' + esc(tr('Place, if you know it')) + '<input name="place" data-ez-place="' + esc(x.of.id) + '" maxlength="80" autocapitalize="words"></label>' + (IN ? '</details>' : '') +
      set('live', 'Is this person alive?', [['NO', 'Passed away'], ['YES', 'Alive'], ['UNKNOWN', 'I do not know']]) +
      '<label>👂 ' + esc(tr('Who told you?')) + '<input name="told" maxlength="60" list="rtTold" autocapitalize="words" placeholder="' + esc(tr('Name of the person who knows it')) + '"></label><datalist id="rtTold">' + E.map(function (p) { return '<option value="' + esc(p.name) + '">'; }).join('') + '</datalist><button type="button" class="link rt-self" data-rt="self">' + esc(tr('I know it myself')) + '</button>' +
      set('sure', 'How sure is it?', [['Sure', 'Sure'], ['Not sure yet', 'Not sure yet']]) + '<p class="muted">' + esc(tr('A name that is not sure is welcome too. We can correct it later.')) + '</p>' +
      (known ? '' : '<fieldset class="rt-f"><legend>' + esc(tr('Who are you?')) + '</legend><label>' + esc(tr('Your name')) + '<input name="wn" autocomplete="name" maxlength="80" value="' + esc(w.name && w.name !== 'Admin' ? w.name : me && P(me) ? P(me).name : '') + '"></label><label>' + esc(tr('Your mobile number')) + '<input name="wp" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(w.phone || '') + '"><small>' + esc(tr('Only the admin sees it, to ask you if something is not clear.')) + '</small></label></fieldset>') +
      '<div class="error small" id="rtErr" role="alert"></div><button type="submit" class="btn ok rt-w">✓ ' + esc(tr('Save')) + '</button></form></div>');
    if (!IN) $('#sheetContent').onclick = null; var F = $('#rtAdd'), no = under(x.of.id), same = '';
    if (B().famTypeahead) B().famTypeahead(F.fam); // RM_LESS: house names of the tree while typing
    if (IN && me && P(me)) F.told.value = P(me).name;
    F.nm.oninput = function () {
      same = ''; var v = F.nm.value.trim(), l = v.length < 3 ? [] : (B().findPeople(v) || []).map(function (y) { return P(y.id || y); }).filter(function (p) { return p && !no[p.id] && !B().isPh(p) && p.gender !== (f ? 'female' : 'male') && kids(p.id).length + (B().S.unionsOf[p.id] || []).length > 0; }).slice(0, 3);
      $('#rtSame').innerHTML = l.length ? '<small>' + esc(tr('Is it one of these? Then tap. If not, go on.')) + '</small>' + l.map(function (p) { return '<button type="button" class="rt-s" data-rt="same" data-id="' + esc(p.id) + '" aria-pressed="false">' + av(p) + '<span><b>' + esc(p.name) + '</b><small>' + esc(who(p)) + '</small></span></button>'; }).join('') : '';
    };
    F.addEventListener('click', function (e) { var s = e.target.closest('[data-rt=same]'); if (!s) return; var on = same !== s.getAttribute('data-id'); same = on ? s.getAttribute('data-id') : ''; Array.prototype.forEach.call(F.querySelectorAll('[data-rt=same]'), function (y) { y.setAttribute('aria-pressed', String(on && y === s)); }); });
    F.onsubmit = function (e) {
      e.preventDefault(); if (F.done) return; var val = function (k) { return F[k] ? String(F[k].value || '').replace(/\s+/g, ' ').trim() : ''; }, stop = function (t, i) { $('#rtErr').textContent = tr(t); if (i && i.focus) i.focus(); }, S;
      if (!same && val('nm').length < 2) return stop('Please write the name.', F.nm); if (/\d/.test(val('nm'))) return stop('Please check the name.', F.nm); if (!same && B().norm(val('nm')) === B().norm(x.of.name)) return stop('This is the same name as the child. Please check.', F.nm);
      if (!same && !val('live')) return stop('Is this person alive?'); if (!val('told')) return stop('Please write who told you.', F.told); if (!same && !val('sure')) return stop('Tap Sure or Not sure yet.');
      if (known) S = { name: w.name || (P(me) || {}).name || 'Admin', phone: w.phone }; else { S = { name: val('wn'), phone: val('wp') }; if (S.name.length < 2) return stop('Please type your name.', F.wn); if (!B().phoneOk(S.phone)) return stop('Please type your mobile number.', F.wp); B().saveWho(S); }
      F.done = 1; S = { name: S.name, phone: S.phone, relation: by ? 'via:' + by : '' }; save(x, { same: same, name: val('nm'), fam: val('fam'), place: val('place'), live: val('live'), note: 'Told by ' + val('told').replace(/[.\s]+$/, '') + '. ' + (val('sure') || 'Sure') + '.' }, S); if (IN) IN.done(); else done(x, by, same);
    };
  }
  /** The house name of the child is the likeliest one for the father. */
  function famChip(x) { var n = x.side === 'f' && B().famOf && B().famOf(x.of.id); return n ? '<div class="qa-quick"><button type="button" class="qa-pchip" data-rt="fam" data-n="' + esc(n) + '">🏠 ' + esc(n) + '</button></div>' : ''; }
  function set(n, t, l) { return '<fieldset class="rt-p"><legend>' + esc(tr(t)) + '</legend>' + l.map(function (o) { return '<label><input type="radio" name="' + n + '" value="' + o[0] + '"><span>' + esc(tr(o[1])) + '</span></label>'; }).join('') + '</fieldset>'; }
  function save(x, v, S) {
    var side = x.side === 'f' ? 'father' : 'mother', kid = x.of, adm = admin(), ph = P(parentId(kid, x.side)), one = function (id, person, label) { return B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: id, person: person, submitter: S } }, { label: label, opt: { t: 'edit', admin: adm, id: id, person: person } }); };
    if (v.same) { var lk = {}; lk[side + '_id'] = v.same; lk[side + '_type'] = 'biological'; one(kid.id, lk, side + ' of ' + kid.name); }
    else {
      var p = { name: v.name, is_living: v.live, notes: v.note }; if (v.fam) p.family_name = v.fam; if (v.place) p.place = v.place;
      if (ph) { p.placeholder = ''; one(ph.id, p, 'Name ' + v.name); } // the stand-in father gets the real name; brothers and sisters stay linked
      else { p.gender = x.side === 'f' ? 'male' : 'female'; var o = real(x.side === 'f' ? kid.mother_id : kid.father_id); B().addPerson({ person: p, spouse: o ? { id: o.id, status: 'married', start_date: '' } : null, sub: S, parentOf: kid.id, role: side }); }
    }
    if (!adm) { var s = get(KS); Object.keys(s).forEach(function (k) { if (Date.now() - s[k] > 14 * DAY) delete s[k]; }); s[kid.id + ':' + x.side] = Date.now(); put(KS, s); }
    var a = get(KA); delete a[kid.id + ':' + x.side]; put(KA, a);
  }
  function gapless(x) { return '<button type="button" class="btn ok rt-w" data-nav="' + esc(x.of.id) + '">🌳 ' + esc(tr('See the family')) + '</button>'; }
  function done(x, by, same) {
    if (window.RMRootPlay && window.RMRootPlay.back()) return; // the film goes on
    var me = B().meId(), g = me ? gaps(me)[0] : null, d = score(); g = g || weekly();
    B().openSheet('<div class="bd no-tr rt-ok"><div>🎉</div><h2>' + esc(tr('Thank you! One more root is found.')) + '</h2><p>' + esc(tr(admin() ? 'Saved ✓' : 'The admin checks it, then everybody can see it.')) + '</p>' + (d && !same && !admin() && d.live && kids(x.of.id).length ? '<p><b>+' + d.rt + '</b> ' + esc(tr('score after the admin has approved it')) + '</p>' : '') +
      (g ? '<small class="rt-n">' + esc(tr('The next name to find')) + '</small>' + gapBox(g) : '') + (me ? '<button type="button" class="btn light rt-w" data-rt="open">🌳 ' + esc(tr('See all my roots')) + '</button>' : gapless(x)) + '</div>'); $('#sheetContent').onclick = null; B().rerenderHome();
  }

  /* ------------------------------ taps and links ------------------------------ */
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-rt]'); if (!t) return; var k = t.getAttribute('data-rt'), g = function (n) { return t.getAttribute('data-' + n); }, x = { of: P(g('of')), side: g('side') };
    if (k === 'same') return; e.preventDefault(); e.stopPropagation();
    if (k === 'open') open(); else if (k === 'me') B().ensureMember(function () { open(B().meId()); }, 'Log in to see your roots.');
    else if (k === 'add' && x.of) openAdd(x); else if (k === 'ask' && x.of) openAsk(x); else if (k === 'pick' && x.of) pick(x); else if (k === 'group') group(g('of'));
    else if (k === 'who') { var on = t.getAttribute('aria-pressed') !== 'true'; mark('who', on ? t : null); T.who = on ? P(g('id')).name : ''; msg(); } else if (k === 'lang') { T.lang = g('l'); put('rm_root_lang_v1', { l: T.lang }); mark('lang', t); msg(); }
    else if (k === 'send') { noteAsk(T.x); B().waShare(text(T.x, langNow(), T.who)); B().rerenderHome(); } else if (k === 'sendlink') { var q = Q[langNow()]; noteAsk(T.x); B().waShare(q.a + '\n\n' + line(T.x, langNow()) + '\n' + q.h + '\n\n' + q.g + '\n👉 ' + link(T.x)); B().rerenderHome(); }
    else if (k === 'fam') $('#rtAdd').fam.value = g('n');
    else if (k === 'self') { var i = $('#rtAdd').told, w = B().sender(), me = P(B().meId()); i.value = me ? me.name : ($('#rtAdd').wn || {}).value || w.name || ''; if (!i.value) i.focus(); }
  }, true);
  function mark(k, t) { Array.prototype.forEach.call(document.querySelectorAll('[data-rt=' + k + ']'), function (y) { y.setAttribute('aria-pressed', String(y === t)); }); }
  function fromHash() {
    var m = location.hash.match(/^#root(?:=([^&:]+):([fm]))?/), by = (location.hash.match(/[&]by=([\w-]{1,40})/) || [])[1]; if (!m || /^#root\w/.test(location.hash)) return; window.RM_TASK_LINK = 1; history.replaceState(null, '', location.pathname + location.search);
    var id = m[1] && decodeURIComponent(m[1]), go = function (n) { var sh = $('#sheet'); if (!ready() || (sh && !sh.classList.contains('hidden')) || $('.hm-intro')) { if (n) setTimeout(function () { go(n - 1); }, 500); return; } if (!id) open(); else if (P(id)) openAdd({ of: P(id), side: m[2] }, by); else B().toast(tr('This person was not found.'), true); }; go(120);
  }

  function css() {
    if (B().addWords) B().addWords(WORDS); if (window.RMBday) window.RMBday.css(); if ($('#rtCss')) return; var s = document.createElement('style'); s.id = 'rtCss';
    s.textContent = '.rt{background:linear-gradient(180deg,#fdf3e1,#fff 70%);border:1px solid #e3c48f;border-radius:14px;padding:12px;margin:8px 0}.rt h3{margin:0 0 6px;font-size:19px}.rt p{margin:4px 0 8px;font-size:15px;line-height:1.4}.rt-bars>div{display:grid;grid-template-columns:minmax(0,9.5em) minmax(0,1fr) 3em;gap:8px;align-items:center;font-size:14.5px;margin:4px 0}.rt-bars span{overflow-wrap:anywhere}.rt-bars i{height:10px;border-radius:6px;background:#eadfcb;overflow:hidden}.rt-bars u{display:block;height:100%;background:#8a5a14}.rt-bars b{text-align:right}' +
      '.rt-n{display:block;margin-top:10px;font-size:14px;font-weight:700;color:#7a4a00}.rt-q{border:1px solid var(--line);border-radius:12px;background:#fff;padding:10px;margin:6px 0;text-align:left}.rt-h{display:flex;gap:10px;align-items:center}.rt-h>div{min-width:0;flex:1}.rt-h b{display:block;font-size:16.5px;line-height:1.3;overflow-wrap:anywhere}.rt-h small{display:block;font-size:13.5px;color:#51606f;overflow-wrap:anywhere}.rt-h .rt-a{color:#7a4a00;font-weight:600}.rt-av{width:44px;height:44px;border-radius:50%;overflow:hidden;flex:none;display:inline-flex;align-items:center;justify-content:center;background:#e8eef7;color:#1d3557;font-weight:700}.rt-av img{width:100%;height:100%;object-fit:cover}' +
      '.rt-b{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-top:10px}.rt-b .btn,.rt-w{min-height:48px;margin:0}.rt-w{width:100%;margin-top:8px}.rt .rt-sc,.rt-page .rt-sc{font-size:14px;font-weight:600;color:#7a4a00}.rt-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.rt-c{display:flex;flex-direction:column;align-items:center;gap:4px;min-height:92px;padding:8px;border:1px solid var(--line);border-radius:12px;background:#fff;font:inherit;color:inherit;cursor:pointer;min-width:0;text-align:center}.rt-c b{font-size:14.5px;line-height:1.25;overflow-wrap:anywhere;max-width:100%}.rt-c small{font-size:13px;color:#7a4a00}.rt-c.gap{border:2px dashed #c58a2b;background:#fffaf0}.rt-c.gap .rt-av{background:#f6e3bf;color:#7a4a00;font-size:20px}.rt-c.wait{cursor:default}.rt-page h3{margin:16px 0 6px}.rt-page h3 small{color:#51606f}' +
      '.rt-e{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.rt-e button{display:flex;flex-direction:column;align-items:center;gap:4px;border:1px solid var(--line);border-radius:12px;background:#fff;padding:8px 4px;min-height:84px;font:inherit;font-size:14px;color:inherit;min-width:0}.rt-e span:last-child{overflow-wrap:anywhere;max-width:100%}.rt-l{display:flex;flex-wrap:wrap;gap:8px}.rt-l button{min-height:44px;padding:0 14px;border:1px solid var(--line);border-radius:22px;background:#fff;font:inherit;color:inherit}[data-rt][aria-pressed=true]{border:2px solid #1b7f4b;background:#e6f7ee}.rt-msg{white-space:pre-wrap;overflow-wrap:anywhere;background:#e7fbd9;border-radius:12px;padding:12px;margin:12px 0;font-size:15.5px;line-height:1.5}' +
      '#rtAdd>label,.rt-f label{display:block;margin:12px 0 0;font-weight:600}#rtAdd input:not([type=radio]){width:100%;min-height:48px;font-size:16px;margin-top:4px}.rt-p,.rt-f{border:0;padding:0;margin:14px 0 0;min-width:0}.rt-f{border:1px solid var(--line);border-radius:12px;padding:4px 12px 12px}.rt-p legend,.rt-f legend{font-weight:700;padding:0}.rt-p{display:flex;flex-wrap:wrap;gap:8px}.rt-p legend{margin-bottom:6px}.rt-p label{position:relative;margin:0}.rt-p input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0}.rt-p span{display:flex;align-items:center;min-height:46px;padding:0 16px;border:1px solid var(--line);border-radius:23px;background:#fff}.rt-p input:checked+span{border:2px solid #1b7f4b;background:#e6f7ee;font-weight:700}.rt-p input:focus-visible+span{outline:3px solid #1d3557}.rt-self{min-height:44px}.rt-s{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid var(--line);border-radius:12px;background:#fff;padding:8px;margin-top:6px;font:inherit;color:inherit}.rt-s small{display:block;color:#51606f}.rt-s>span:last-child{min-width:0;overflow-wrap:anywhere}.rt-ok{text-align:center}.rt-ok>div:first-child{font-size:44px}@media(max-width:350px){.rt-bars>div{grid-template-columns:minmax(0,7.5em) minmax(0,1fr) 2.8em}}';
    document.head.appendChild(s);
  }
  window.RMRoots = { homeHtml: homeHtml, open: open, note: note, form: openAdd, ask: openAsk, add: openAdd, lines: lines, gaps: gaps, family: family, sent: sent, askText: ask };

  /* Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var WORDS = {
    'My roots': ['എന്റെ വേരുകൾ', 'मेरी जड़ें', 'ನನ್ನ ಬೇರುಗಳು'], 'Roots of {n}': ['{n}: വേരുകൾ', '{n} की जड़ें', '{n} ಅವರ ಬೇರುಗಳು'],
    'Help us find our ancestors': ['നമ്മുടെ പൂർവ്വികരെ കണ്ടെത്താൻ സഹായിക്കൂ', 'हमारे पूर्वजों को खोजने में मदद करें', 'ನಮ್ಮ ಪೂರ್ವಜರನ್ನು ಹುಡುಕಲು ಸಹಾಯ ಮಾಡಿ'],
    'The elders know the old names. Ask them now, one question at a time.': ['പഴയ പേരുകൾ മുതിർന്നവർക്ക് അറിയാം. ഇപ്പോൾ തന്നെ ചോദിക്കൂ, ഒരു സമയം ഒരു ചോദ്യം.', 'पुराने नाम बड़ों को पता हैं। अभी पूछें, एक बार में एक सवाल।', 'ಹಳೆಯ ಹೆಸರುಗಳು ಹಿರಿಯರಿಗೆ ಗೊತ್ತು. ಈಗಲೇ ಕೇಳಿ, ಒಮ್ಮೆಗೆ ಒಂದು ಪ್ರಶ್ನೆ.'],
    'Parents': ['മാതാപിതാക്കൾ', 'माता-पिता', 'ತಂದೆ ತಾಯಿ'], 'Grandparents': ['ഉപ്പൂപ്പ, ഉമ്മൂമ്മ', 'दादा-दादी, नाना-नानी', 'ಅಜ್ಜ ಅಜ್ಜಿ'], 'Great-grandparents': ['അവരുടെ മാതാപിതാക്കൾ', 'परदादा-परनाना', 'ಮುತ್ತಜ್ಜ ಮುತ್ತಜ್ಜಿ'], 'One step older': ['അതിനും മുമ്പുള്ളവർ', 'उनसे एक पीढ़ी पहले', 'ಇನ್ನೊಂದು ತಲೆಮಾರು ಹಿಂದೆ'],
    'Children: {n}': ['മക്കൾ: {n}', 'बच्चे: {n}', 'ಮಕ್ಕಳು: {n}'], 'Who was the father of {n}?': ['{n}: പിതാവ് ആരായിരുന്നു?', '{n} के पिता कौन थे?', '{n} ಅವರ ತಂದೆ ಯಾರು?'], 'Who was the mother of {n}?': ['{n}: മാതാവ് ആരായിരുന്നു?', '{n} की माता कौन थीं?', '{n} ಅವರ ತಾಯಿ ಯಾರು?'],
    'Father of {n}': ['{n}: പിതാവ്', '{n} के पिता', '{n} ಅವರ ತಂದೆ'], 'Mother of {n}': ['{n}: മാതാവ്', '{n} की माता', '{n} ಅವರ ತಾಯಿ'],
    '{n} relatives come from here': ['{n} ബന്ധുക്കൾ ഈ വഴിയിലുണ്ട്', '{n} रिश्तेदार इन्हीं से हैं', '{n} ಸಂಬಂಧಿಕರು ಇವರಿಂದ ಬಂದವರು'], 'You asked on {d}. Did you get the answer?': ['{d}-ന് നിങ്ങൾ ചോദിച്ചു. ഉത്തരം കിട്ടിയോ?', 'आपने {d} को पूछा था। जवाब मिला?', 'ನೀವು {d} ರಂದು ಕೇಳಿದ್ದೀರಿ. ಉತ್ತರ ಸಿಕ್ಕಿತೇ?'],
    'I know': ['എനിക്കറിയാം', 'मुझे पता है', 'ನನಗೆ ಗೊತ್ತು'], 'Ask an elder': ['മുതിർന്നവരോട് ചോദിക്കൂ', 'बड़ों से पूछें', 'ಹಿರಿಯರನ್ನು ಕೇಳಿ'], 'The next name to find': ['അടുത്തതായി കണ്ടെത്തേണ്ട പേര്', 'अगला नाम जो खोजना है', 'ಮುಂದೆ ಹುಡುಕಬೇಕಾದ ಹೆಸರು'],
    'Question of the week for the whole family': ['കുടുംബത്തിന് ഈ ആഴ്ചയിലെ ചോദ്യം', 'पूरे परिवार के लिए इस हफ़्ते का सवाल', 'ಇಡೀ ಕುಟುಂಬಕ್ಕೆ ಈ ವಾರದ ಪ್ರಶ್ನೆ'], 'Wonderful! You know them all.': ['വളരെ നന്നായി! എല്ലാവരെയും നിങ്ങൾക്കറിയാം.', 'बहुत बढ़िया! आप सबको जानते हैं।', 'ಅದ್ಭುತ! ನಿಮಗೆ ಎಲ್ಲರೂ ಗೊತ್ತು.'],
    'See all my roots': ['എന്റെ എല്ലാ വേരുകളും കാണൂ', 'मेरी सारी जड़ें देखें', 'ನನ್ನ ಎಲ್ಲಾ ಬೇರುಗಳನ್ನು ನೋಡಿ'], 'Find my name and see my roots': ['എന്റെ പേര് കണ്ടെത്തി വേരുകൾ കാണൂ', 'मेरा नाम ढूँढें और जड़ें देखें', 'ನನ್ನ ಹೆಸರು ಹುಡುಕಿ ಬೇರುಗಳನ್ನು ನೋಡಿ'],
    '+{n} score for each ancestor after the admin has approved it.': ['അഡ്മിൻ അംഗീകരിച്ചാൽ ഓരോ പൂർവ്വികനും +{n} സ്കോർ.', 'एडमिन की मंज़ूरी के बाद हर पूर्वज के लिए +{n} स्कोर।', 'ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಿದ ನಂತರ ಪ್ರತಿ ಪೂರ್ವಜರಿಗೆ +{n} ಸ್ಕೋರ್.'], 'It counts for what you send from Monday, {d}.': ['തിങ്കളാഴ്ച ({d}) മുതൽ അയക്കുന്നവയ്ക്കാണ് ഇത്.', 'यह सोमवार, {d} से भेजे गए नामों के लिए है।', 'ಇದು ಸೋಮವಾರ, {d} ರಿಂದ ಕಳುಹಿಸುವುದಕ್ಕೆ ಅನ್ವಯ.'], 'score after the admin has approved it': ['സ്കോർ, അഡ്മിൻ അംഗീകരിച്ചാൽ', 'स्कोर, एडमिन की मंज़ूरी के बाद', 'ಸ್ಕೋರ್, ಅಡ್ಮಿನ್ ಅನುಮೋದಿಸಿದ ನಂತರ'],
    '{n} of 30 ancestors known': ['30 പൂർവ്വികരിൽ {n} പേരെ അറിയാം', '30 में से {n} पूर्वज पता हैं', '30 ರಲ್ಲಿ {n} ಪೂರ್ವಜರು ಗೊತ್ತು'], 'Tap an empty place to fill it or to ask an elder.': ['ഒഴിഞ്ഞ സ്ഥലത്ത് തൊട്ട് പേര് ചേർക്കൂ, അല്ലെങ്കിൽ മുതിർന്നവരോട് ചോദിക്കൂ.', 'खाली जगह छूकर नाम भरें या बड़ों से पूछें।', 'ಖಾಲಿ ಜಾಗವನ್ನು ಒತ್ತಿ ಹೆಸರು ತುಂಬಿಸಿ ಅಥವಾ ಹಿರಿಯರನ್ನು ಕೇಳಿ.'], '{n} more places open when the step before is known.': ['മുമ്പത്തെ പടി അറിഞ്ഞാൽ {n} സ്ഥലങ്ങൾ കൂടി തുറക്കും.', 'पिछला कदम पता होने पर {n} और जगहें खुलेंगी।', 'ಹಿಂದಿನ ಹಂತ ತಿಳಿದಾಗ ಇನ್ನೂ {n} ಜಾಗಗಳು ತೆರೆಯುತ್ತವೆ.'],
    'Send my questions to the family group': ['എന്റെ ചോദ്യങ്ങൾ ഫാമിലി ഗ്രൂപ്പിലേക്ക് അയക്കൂ', 'मेरे सवाल परिवार ग्रुप में भेजें', 'ನನ್ನ ಪ್ರಶ್ನೆಗಳನ್ನು ಕುಟುಂಬ ಗುಂಪಿಗೆ ಕಳುಹಿಸಿ'], 'Log in to see your roots.': ['നിങ്ങളുടെ വേരുകൾ കാണാൻ ലോഗിൻ ചെയ്യൂ.', 'अपनी जड़ें देखने के लिए लॉग इन करें।', 'ನಿಮ್ಮ ಬೇರುಗಳನ್ನು ನೋಡಲು ಲಾಗಿನ್ ಆಗಿ.'],
    'Who may know it? Tap a name to put it into the message.': ['ആർക്ക് അറിയാമായിരിക്കും? പേരിൽ തൊട്ടാൽ മെസേജിൽ ചേരും.', 'किसे पता हो सकता है? नाम छूएँ, वह संदेश में आ जाएगा।', 'ಯಾರಿಗೆ ಗೊತ್ತಿರಬಹುದು? ಹೆಸರನ್ನು ಒತ್ತಿದರೆ ಸಂದೇಶದಲ್ಲಿ ಸೇರುತ್ತದೆ.'], 'Language of the message': ['മെസേജിന്റെ ഭാഷ', 'संदेश की भाषा', 'ಸಂದೇಶದ ಭಾಷೆ'], 'Send on WhatsApp': ['വാട്സാപ്പിൽ അയക്കൂ', 'WhatsApp पर भेजें', 'WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ'],
    'The elder answers with a voice message. Then come back here and write the name.': ['മുതിർന്നയാൾ വോയ്സ് മെസേജിൽ മറുപടി തരും. പിന്നെ ഇവിടെ വന്ന് പേര് എഴുതൂ.', 'बड़े वॉइस मैसेज से जवाब देंगे। फिर यहाँ आकर नाम लिखें।', 'ಹಿರಿಯರು ವಾಯ್ಸ್ ಮೆಸೇಜ್‌ನಲ್ಲಿ ಉತ್ತರಿಸುತ್ತಾರೆ. ನಂತರ ಇಲ್ಲಿಗೆ ಬಂದು ಹೆಸರು ಬರೆಯಿರಿ.'], 'Ask in the family group, with a link': ['ലിങ്ക് സഹിതം ഫാമിലി ഗ്രൂപ്പിൽ ചോദിക്കൂ', 'लिंक के साथ परिवार ग्रुप में पूछें', 'ಲಿಂಕ್ ಜೊತೆ ಕುಟುಂಬ ಗುಂಪಿನಲ್ಲಿ ಕೇಳಿ'], 'I have the answer': ['എനിക്ക് ഉത്തരം കിട്ടി', 'मुझे जवाब मिल गया', 'ನನಗೆ ಉತ್ತರ ಸಿಕ್ಕಿದೆ'],
    'Told by {n}': ['പറഞ്ഞത്: {n}', 'बताया: {n}', 'ಹೇಳಿದವರು: {n}'], 'Sure': ['ഉറപ്പാണ്', 'पक्का', 'ಖಚಿತ'], 'Not sure yet': ['ഉറപ്പില്ല', 'अभी पक्का नहीं', 'ಇನ್ನೂ ಖಚಿತವಿಲ್ಲ'], 'Somebody has already added this name. Thank you!': ['ഈ പേര് ആരോ ചേർത്തുകഴിഞ്ഞു. നന്ദി!', 'यह नाम कोई पहले ही जोड़ चुका है। धन्यवाद!', 'ಈ ಹೆಸರನ್ನು ಯಾರೋ ಈಗಾಗಲೇ ಸೇರಿಸಿದ್ದಾರೆ. ಧನ್ಯವಾದ!'],
    '{n} asks for your help. No login is needed.': ['{n} നിങ്ങളുടെ സഹായം ചോദിക്കുന്നു. ലോഗിൻ വേണ്ട.', '{n} आपकी मदद माँग रहे हैं। लॉगिन की ज़रूरत नहीं।', '{n} ನಿಮ್ಮ ಸಹಾಯ ಕೇಳುತ್ತಿದ್ದಾರೆ. ಲಾಗಿನ್ ಬೇಡ.'], 'Name': ['പേര്', 'नाम', 'ಹೆಸರು'], 'House or family name, if you know it': ['വീട്ടുപേര്, അറിയാമെങ്കിൽ', 'घर या परिवार का नाम, अगर पता हो', 'ಮನೆಯ ಹೆಸರು, ಗೊತ್ತಿದ್ದರೆ'], 'Place, if you know it': ['നാട്, അറിയാമെങ്കിൽ', 'जगह, अगर पता हो', 'ಊರು, ಗೊತ್ತಿದ್ದರೆ'],
    'Is this person alive?': ['ഇവർ ജീവിച്ചിരിപ്പുണ്ടോ?', 'क्या वे जीवित हैं?', 'ಇವರು ಜೀವಂತವಾಗಿದ್ದಾರೆಯೇ?'], 'Passed away': ['മരിച്ചുപോയി', 'गुज़र गए', 'ತೀರಿಕೊಂಡಿದ್ದಾರೆ'], 'Alive': ['ജീവിച്ചിരിപ്പുണ്ട്', 'जीवित हैं', 'ಜೀವಂತವಾಗಿದ್ದಾರೆ'], 'I do not know': ['എനിക്കറിയില്ല', 'मुझे नहीं पता', 'ನನಗೆ ಗೊತ್ತಿಲ್ಲ'],
    'Who told you?': ['ആരാണ് പറഞ്ഞുതന്നത്?', 'आपको किसने बताया?', 'ನಿಮಗೆ ಯಾರು ಹೇಳಿದರು?'], 'Name of the person who knows it': ['അറിയാവുന്ന ആളുടെ പേര്', 'जिन्हें पता है उनका नाम', 'ಗೊತ್ತಿರುವವರ ಹೆಸರು'], 'I know it myself': ['എനിക്ക് നേരിട്ട് അറിയാം', 'मुझे खुद पता है', 'ನನಗೇ ಗೊತ್ತು'], 'How sure is it?': ['എത്ര ഉറപ്പുണ്ട്?', 'कितना पक्का है?', 'ಎಷ್ಟು ಖಚಿತ?'], 'A name that is not sure is welcome too. We can correct it later.': ['ഉറപ്പില്ലാത്ത പേരും എഴുതാം. പിന്നീട് തിരുത്താം.', 'जो नाम पक्का नहीं है वह भी लिखें। बाद में ठीक कर सकते हैं।', 'ಖಚಿತವಿಲ್ಲದ ಹೆಸರನ್ನೂ ಬರೆಯಬಹುದು. ನಂತರ ಸರಿಪಡಿಸಬಹುದು.'],
    'Is it one of these? Then tap. If not, go on.': ['ഇവരിൽ ആരെങ്കിലുമാണോ? എങ്കിൽ തൊടൂ. അല്ലെങ്കിൽ തുടരൂ.', 'क्या इनमें से कोई हैं? तो छूएँ। नहीं तो आगे बढ़ें।', 'ಇವರಲ್ಲಿ ಒಬ್ಬರೇ? ಹಾಗಿದ್ದರೆ ಒತ್ತಿ. ಇಲ್ಲದಿದ್ದರೆ ಮುಂದುವರಿಯಿರಿ.'], 'Please write the name.': ['പേര് എഴുതൂ.', 'नाम लिखें।', 'ಹೆಸರು ಬರೆಯಿರಿ.'], 'This is the same name as the child. Please check.': ['ഇത് മകന്റെ/മകളുടെ അതേ പേരാണ്. ഒന്ന് നോക്കൂ.', 'यह बच्चे का ही नाम है। कृपया जाँचें।', 'ಇದು ಮಗುವಿನದೇ ಹೆಸರು. ದಯವಿಟ್ಟು ಪರಿಶೀಲಿಸಿ.'],
    'Please write who told you.': ['ആരാണ് പറഞ്ഞതെന്ന് എഴുതൂ.', 'लिखें कि किसने बताया।', 'ಯಾರು ಹೇಳಿದರು ಎಂದು ಬರೆಯಿರಿ.'], 'Tap Sure or Not sure yet.': ['"ഉറപ്പാണ്" അല്ലെങ്കിൽ "ഉറപ്പില്ല" തൊടൂ.', '"पक्का" या "अभी पक्का नहीं" छूएँ।', '"ಖಚಿತ" ಅಥವಾ "ಇನ್ನೂ ಖಚಿತವಿಲ್ಲ" ಒತ್ತಿ.'], 'Thank you! One more root is found.': ['നന്ദി! ഒരു വേര് കൂടി കണ്ടെത്തി.', 'धन्यवाद! एक और जड़ मिल गई।', 'ಧನ್ಯವಾದ! ಇನ್ನೊಂದು ಬೇರು ಸಿಕ್ಕಿತು.']
  };
  (function reg(n) { if (B() && B().addWords) { B().addWords(WORDS); if (ready()) B().rerenderHome(); } else if (n) setTimeout(function () { reg(n - 1); }, 100); })(100);
  window.addEventListener('hashchange', fromHash); fromHash();
})();
