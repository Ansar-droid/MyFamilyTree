/* RootMap · Smart update · RM_SMART · Dec 26
 * Ansar (Dec 26, 23:44): "add a smart update: Fill in many at once as a card. One click add all. Reduce the error opportunity. Figure out what can be updated like this."
 * RootMap looks for details that the tree itself already tells, and shows them as ready answers, one family at a time. Everybody is ticked; one tap adds all, a tap on a face leaves that person out.
 *   parent  children of one father whose brothers and sisters have a mother in the tree (and the other way round)
 *   place   the husband or wife lives there, or all the close relatives with a known place live at the same one
 *   house   the children have the house name of the father
 *   couple  two people with children together who are not linked as a couple
 *   alive   alive or passed away, five people on one card
 *   phone   several numbers from the contacts (Android, influencers and admin)
 * Nothing that is filled in already is ever changed. Four seconds to undo; then it is sent, and the admin checks it. easy.js keeps the longer lists ("Fill in many at once").
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; }, X = function () { return window.RMEasy && window.RMEasy.x; };
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function P(id) { var S = B().S; return id && S.byId ? S.byId[id] || null : null; }
  function real(id) { var p = P(id); return p && !B().isPh(p) && !/^T~/.test(p.id) ? p : null; }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function admin() { return !!(B().S.me && B().S.me.isAdmin); }
  function year(p) { var m = String(p.birth_date || '').match(/\d{4}/); return m ? +m[0] : 0; }
  var KS = 'rm_smart_v1', MAX = 8, T = { off: {}, live: {}, hold: null, src: null, l: null, page: false };

  /* ------------------------------ what the tree already tells ------------------------------ */
  function gone(k) { var t = get(KS)[k]; return !!t && t > Date.now(); } // sent (14 days) or "not now" (30 days)
  function remember(ks, days) { var s = get(KS); Object.keys(s).forEach(function (k) { if (s[k] < Date.now()) delete s[k]; }); ks.forEach(function (k) { s[k] = Date.now() + days * 864e5; }); put(KS, s); }
  function spouses(id) { return (B().S.unionsOf[id] || []).map(function (u) { return u.spouseId; }).filter(real); }
  function build() {
    var S = B().S, x = X(), G = {}, all = S.data.people.filter(function (p) { return real(p.id); }), add = function (key, o, it) { if (gone(it.k)) return; var g = G[key] = G[key] || Object.assign({ key: key, l: [] }, o); g.l.push(it); };
    all.forEach(function (p) {
      [['father_id', 'mother_id', 'female'], ['mother_id', 'father_id', 'male']].forEach(function (z) {
        var a = real(p[z[0]]); if (!a || p[z[1]]) return; var sp = spouses(a.id); if (sp.length !== 1) return; var o = P(sp[0]); if (o.gender !== z[2] || (year(p) && year(o) && year(p) < year(o) + 13)) return;
        if ((S.childrenOf[a.id] || []).some(function (c) { var q = P(c); return q && q[z[1]] && q[z[1]] !== o.id; })) return; // children with somebody else: not certain
        var v = {}; v[z[1]] = o.id; v[z[1].replace('_id', '_type')] = 'biological'; add('parent:' + a.id + ':' + o.id, { t: 'parent', a: a, o: o, f: z[2] }, { p: p, v: v, k: p.id + ':' + z[1], label: z[2] === 'female' ? 'Mother' : 'Father' });
      });
      if (!x.key(p.place) && !x.waits(p.id, 3)) {
        var sp1 = spouses(p.id).map(P).filter(function (q) { return x.key(q.place); })[0], n = x.near(p.id).slice(1).filter(function (q) { return real(q.id) && x.key(q.place); }), one = sp1 || (n.length && n.every(function (q) { return x.key(q.place) === x.key(n[0].place); }) ? n[0] : null);
        if (one) add('place:' + one.id, { t: 'place', a: one, w: one.place.trim() }, { p: p, v: { place: one.place.trim() }, k: p.id + ':place', label: 'Place' });
      }
      var f = real(p.father_id); if (f && f.family_name && !p.family_name) add('house:' + f.id, { t: 'house', a: f, w: f.family_name.trim() }, { p: p, v: { family_name: f.family_name.trim() }, k: p.id + ':house', label: 'House name' });
      var m = real(p.mother_id); if (f && m && f.gender === 'male' && m.gender === 'female' && spouses(f.id).indexOf(m.id) === -1) { var ck = 'couple:' + f.id + ':' + m.id; if (!G[ck]) add(ck, { t: 'couple', a: f, o: m, kid: p }, { p: f, v: {}, spouse: m.id, k: ck, label: 'Married' }); }
    });
    var un = x.unsure().filter(function (p) { return !gone(p.id + ':alive'); }), i; for (i = 0; i < un.length; i += 5) { var g5 = un.slice(i, i + 5); G['alive:' + g5[0].id] = { key: 'alive:' + g5[0].id, t: 'alive', a: g5[0], l: g5.map(function (p) { return { p: p, k: p.id + ':alive', label: 'Alive or not' }; }) }; }
    var R = x.rank(), KIND = { parent: 0, couple: 1, place: 2, house: 3, alive: 4 }, L = Object.keys(G).map(function (k) { var g = G[k]; g.l.sort(function (a, b) { return R(a.p.id) - R(b.p.id); }); g.r = R(g.l[0].p.id); return g; });
    L.sort(function (a, b) { return (a.r > 40) - (b.r > 40) || Math.floor(a.r / 8) - Math.floor(b.r / 8) || KIND[a.t] - KIND[b.t] || a.r - b.r || b.l.length - a.l.length; }); return L;
  }
  function list() { if (!T.l || T.src !== B().S.data || T.st !== localStorage.getItem(KS)) { T.src = B().S.data; T.st = localStorage.getItem(KS); T.l = build(); } return T.l; }
  function count(l) { return l.reduce(function (n, g) { return n + g.l.length; }, 0); }

  /* ------------------------------ one card ------------------------------ */
  var ICON = { parent: '👪', place: '📍', house: '🏠', couple: '💍', alive: '🌿' };
  function text(g) {
    if (g.t === 'parent') return [tf(g.f === 'female' ? 'Is {n} their mother?' : 'Is {n} their father?', { n: g.o.name }), tf('Children of {n}', { n: g.a.name })];
    if (g.t === 'place') return [tf('Do they live in {n}?', { n: g.w }), tf('{n} lives there', { n: g.a.name })]; if (g.t === 'house') return [tf('Is "{n}" their house name?', { n: g.w }), tf('Children of {n}', { n: g.a.name })];
    if (g.t === 'couple') return [tf('Are {a} and {b} married?', { a: g.a.name, b: g.o.name }), tf('Parents of {n}', { n: g.kid.name })]; return [tr('Alive or passed away?'), tr('Tap what you know')];
  }
  function face(p) { return '<span class="ez-av">' + B().avatarInner(p) + '</span><b>' + esc(p.name) + '</b>'; }
  function shown(g) { return g.l.slice(0, MAX); }
  function chosen(g) { return shown(g).filter(function (i) { return g.t === 'alive' ? T.live[i.k] : !T.off[i.k]; }); }
  function card(g) {
    var t = text(g), n = chosen(g).length, more = g.l.length - shown(g).length;
    return '<div class="sm-c" data-sm-g="' + esc(g.key) + '"><div class="sm-h"><i>' + ICON[g.t] + '</i><div><b>' + esc(t[0]) + '</b><small>' + esc(t[1]) + '</small></div></div>' +
      (g.t === 'couple' ? '<div class="sm-f">' + [g.a, g.o].map(function (p) { return '<span class="sm-p on">' + face(p) + '</span>'; }).join('') + '</div>' : g.t === 'alive' ? shown(g).map(function (i) { return '<div class="sm-a"><span>' + face(i.p) + '</span>' + [['YES', 'Alive'], ['NO', 'Passed away']].map(function (o) { return '<button type="button" data-sm="live" data-k="' + esc(i.k) + '" data-v="' + o[0] + '" aria-pressed="' + (T.live[i.k] === o[0]) + '">' + esc(tr(o[1])) + '</button>'; }).join('') + '</div>'; }).join('') :
        '<div class="sm-f">' + shown(g).map(function (i) { var on = !T.off[i.k]; return '<button type="button" class="sm-p' + (on ? ' on' : '') + '" data-sm="tog" data-k="' + esc(i.k) + '" aria-pressed="' + on + '">' + face(i.p) + '<u>' + (on ? '✓' : '') + '</u></button>'; }).join('') + '</div><small class="sm-n">' + esc(tr('Tap a face to leave it out')) + (more > 0 ? ' · ' + esc(tf('{n} more follow', { n: more })) : '') + '</small>') +
      '<div class="sm-b"><button type="button" class="btn ok" data-sm="add"' + (n ? '' : ' disabled') + '>✓ ' + esc(g.t === 'couple' ? tr('Yes, they are') : g.t === 'alive' ? tr('Save') + (n ? ' (' + n + ')' : '') : n === 1 ? tr('Add 1') : tf('Add all {n}', { n: n })) + '</button><button type="button" class="btn light" data-sm="skip">' + esc(tr('Not sure')) + ' ›</button></div></div>';
  }
  function holdHtml() { return '<div class="sm-c sm-ok"><b>✓ ' + esc(tf('{n} added', { n: T.hold.l.length })) + '</b><small>' + esc(tr(admin() ? 'Everybody sees it now.' : 'The admin checks it.')) + '</small><button type="button" class="btn light" data-sm="undo">↶ ' + esc(tr('Undo')) + '</button></div>'; }
  function ready() { return !!(B() && B().ready() && X() && (B().meId() || admin()) && B().S.data.people.length); }
  function homeHtml() {
    if (!ready() || get('rm_smart_hide_v1').t > Date.now()) return ''; css(); return '<section class="sm no-tr" id="smHome">' + inner() + '</section>';
  }
  function inner() {
    var l = list(), n = count(l); if (!l.length && !T.hold) return '<div class="sm-t"><b>⚡ ' + esc(tr('Smart update')) + '</b></div><p class="sm-w">🎉 ' + esc(tr('All ready answers are done. Thank you!')) + '</p>' + more();
    return '<div class="sm-t"><b>⚡ ' + esc(tr('Smart update')) + '</b><span>' + esc(tf('{n} ready', { n: n })) + '</span><button type="button" class="link" data-sm="hide" aria-label="' + esc(tr('Hide')) + '">✕</button></div>' + (T.hold ? holdHtml() : card(l[0])) + more();
  }
  function more() { return '<button type="button" class="btn light sm-m" data-ez="hub">⚡ ' + esc(tr('Fill in many at once')) + ' ›</button>'; }
  /** On top of the page "Fill in many at once": several families below each other. */
  function hubHtml() { if (!ready()) return ''; css(); var l = list(); T.page = true; return '<div class="sm no-tr" id="smHub">' + hubIn(l) + '</div>'; }
  function hubIn(l) { return (T.hold ? holdHtml() : '') + l.slice(0, 5).map(card).join('') + (l.length > 5 ? '<p class="muted">' + esc(tf('{n} more follow', { n: count(l.slice(5)) })) + '</p>' : ''); }
  function paint() { var h = $('#smHome'), p = $('#smHub'); if (h) h.innerHTML = inner(); if (p) p.innerHTML = hubIn(list()); }

  /* ------------------------------ one tap ------------------------------ */
  function add(g) {
    var l = chosen(g); if (!l.length) return; if (!X().known()) { B().ensureMember(function () { if (X().known()) add(g); else if (window.RMTasks) window.RMTasks.fix(B().meId()); }, 'Log in'); return; }
    flush(); var out = shown(g).filter(function (i) { return l.indexOf(i) === -1; }); T.was = localStorage.getItem(KS) || '{}';
    remember(l.map(function (i) { return i.k; }), 14); if (out.length) remember(out.map(function (i) { return i.k; }), 30); // left out = the answer was "no" for them
    T.hold = { l: l.map(function (i) { return { id: i.p.id, k: i.k, t: g.t, label: i.label, spouse: i.spouse, v: g.t === 'alive' ? { is_living: T.live[i.k] } : i.v }; }), tm: setTimeout(function () { flush(); paint(); }, 4000) }; paint();
  }
  function flush() {
    var h = T.hold; if (!h) return; T.hold = null; clearTimeout(h.tm); var w = X().sender();
    h.l.forEach(function (i) {
      if (!P(i.id)) return; if (i.spouse) B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: i.id, person: {}, spouse: { id: i.spouse, status: 'married', start_date: '' }, submitter: w } }, { label: 'Married: ' + P(i.id).name });
      else X().edit(i.id, i.v, i.label, w); if (i.t === 'place') X().got(i.id, 3);
    });
    if (window.RMWeek && window.RMWeek.stale && B().meId()) window.RMWeek.stale();
  }
  window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); }); // never lost when the page is closed within the four seconds
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-sm]'); if (!t) return; e.preventDefault(); e.stopPropagation(); var k = t.getAttribute('data-sm'), id = t.getAttribute('data-k'), c = t.closest('[data-sm-g]'), g = c && list().filter(function (x) { return x.key === c.getAttribute('data-sm-g'); })[0];
    if (k === 'undo') { if (T.hold) { clearTimeout(T.hold.tm); T.hold = null; localStorage.setItem(KS, T.was); } paint(); } else if (k === 'hide') { flush(); put('rm_smart_hide_v1', { t: Date.now() + 7 * 864e5 }); var s = $('#smHome'); if (s) s.remove(); B().toast(tr('Hidden for a week. You find it in My tasks and in More.')); }
    else if (!g) paint(); else if (k === 'tog') { T.off[id] = !T.off[id]; paint(); } else if (k === 'live') { var v = t.getAttribute('data-v'); T.live[id] = T.live[id] === v ? '' : v; paint(); }
    else if (k === 'add') add(g); else if (k === 'skip') { flush(); remember(shown(g).map(function (i) { return i.k; }), 30); paint(); }
  }, true);

  function css() {
    if (B().addWords) B().addWords(WORDS); X().css(); if ($('#smCss')) return; var s = document.createElement('style'); s.id = 'smCss';
    s.textContent = '.sm{margin:8px 0}section.sm{border:1px solid #a9c4ec;border-radius:14px;padding:12px;background:linear-gradient(180deg,#eaf2ff,#fff 70%)}.sm-t{display:flex;align-items:center;gap:8px}.sm-t b{font-size:19px;flex:1;min-width:0}.sm-t span{font-size:13.5px;font-weight:700;color:#1d4e80;background:#fff;border:1px solid #a9c4ec;border-radius:12px;padding:2px 9px}.sm-t .link{min-width:40px;min-height:40px;margin:-6px -6px -6px 0}.sm-w{margin:8px 0;font-size:15.5px}.sm-c{border:1px solid var(--line);border-radius:14px;background:#fff;padding:12px;margin:10px 0 0;text-align:left}.sm-h{display:flex;gap:10px;align-items:center}.sm-h i{font-style:normal;font-size:28px}.sm-h div{min-width:0;flex:1}.sm-h b{display:block;font-size:17px;line-height:1.3;overflow-wrap:anywhere}.sm-h small,.sm-n{display:block;font-size:14px;color:#51606f;overflow-wrap:anywhere}' +
      '.sm-f{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin:10px 0 6px}.sm-p{display:flex;align-items:center;gap:6px;min-height:52px;min-width:0;border:1px solid var(--line);border-radius:12px;background:#fff;padding:5px 7px;font:inherit;color:inherit;text-align:left;opacity:.6}button.sm-p{cursor:pointer}.sm-p.on{border:2px solid #1b7f4b;background:#e6f7ee;padding:4px 6px;opacity:1}.sm-p .ez-av{width:32px;height:32px}.sm-p b,.sm-a b{flex:1;min-width:0;font-size:14px;line-height:1.2;overflow-wrap:break-word}.sm-p u{text-decoration:none;font-weight:700;color:#1b7f4b;font-size:18px}.sm-a{display:grid;grid-template-columns:1fr 1fr;gap:6px;border-top:1px solid var(--line);padding:8px 0}.sm-a:first-of-type{margin-top:8px}.sm-a>span{grid-column:1/-1;display:flex;align-items:center;gap:8px;min-width:0}.sm-a button{min-height:44px;border:1px solid var(--line);border-radius:12px;background:#fff;font:inherit;color:inherit}.sm-a button[aria-pressed=true]{border:2px solid #1b7f4b;background:#e6f7ee;font-weight:700}' +
      '.sm-b{display:flex;gap:8px;margin-top:10px}.sm-b .btn{min-height:50px;margin:0;font-size:16.5px;flex:1}.sm-b .ok{flex:2}.sm-b .ok:disabled{opacity:1;background:#8a97a3}.sm-ok{background:#e6f7ee;text-align:center}.sm-ok b{display:block;font-size:19px;color:#1b5e33}.sm-ok small{display:block;font-size:14.5px;margin:2px 0 8px}.sm-ok .btn{min-height:46px;margin:0}.sm-m{width:100%;min-height:46px;margin:10px 0 0}@media(min-width:700px){.sm-a{grid-template-columns:2fr 1fr 1fr}.sm-a>span{grid-column:auto}}';
    document.head.appendChild(s);
  }
  window.RMSmart = { homeHtml: homeHtml, hubHtml: hubHtml, list: list, flush: flush };

  /* Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var WORDS = {
    'Smart update': ['എളുപ്പത്തിൽ പുതുക്കാം', 'आसान अपडेट', 'ಸುಲಭ ಅಪ್ಡೇಟ್'], '{n} ready': ['{n} തയ്യാർ', '{n} तैयार', '{n} ಸಿದ್ಧ'],
    'Is {n} their mother?': ['{n} ഇവരുടെ അമ്മയാണോ?', 'क्या {n} इनकी माता हैं?', '{n} ಇವರ ತಾಯಿಯೇ?'], 'Is {n} their father?': ['{n} ഇവരുടെ അച്ഛനാണോ?', 'क्या {n} इनके पिता हैं?', '{n} ಇವರ ತಂದೆಯೇ?'],
    'Children of {n}': ['{n}: മക്കൾ', '{n} के बच्चे', '{n} ಅವರ ಮಕ್ಕಳು'], 'Parents of {n}': ['{n}: മാതാപിതാക്കൾ', '{n} के माता-पिता', '{n} ಅವರ ಪೋಷಕರು'], 'Do they live in {n}?': ['ഇവർ താമസിക്കുന്നത് {n} ആണോ?', 'क्या ये {n} में रहते हैं?', 'ಇವರು {n} ನಲ್ಲಿ ಇದ್ದಾರೆಯೇ?'],
    '{n} lives there': ['{n} അവിടെയാണ്', '{n} वहाँ रहते हैं', '{n} ಅಲ್ಲಿದ್ದಾರೆ'], 'Is "{n}" their house name?': ['ഇവരുടെ വീട്ടുപേര് "{n}" ആണോ?', 'क्या "{n}" इनके घर का नाम है?', 'ಇವರ ಮನೆ ಹೆಸರು "{n}" ಆಗಿದೆಯೇ?'], 'Are {a} and {b} married?': ['{a}, {b}: വിവാഹിതരാണോ?', 'क्या {a} और {b} विवाहित हैं?', '{a} ಮತ್ತು {b} ವಿವಾಹಿತರೇ?'],
    'Tap what you know': ['അറിയാവുന്നതിൽ തൊടൂ', 'जो पता हो उसे दबाएँ', 'ಗೊತ್ತಿರುವುದನ್ನು ಒತ್ತಿ'], 'Tap a face to leave it out': ['ഒഴിവാക്കാൻ മുഖത്ത് തൊടൂ', 'छोड़ने के लिए चेहरे पर दबाएँ', 'ಬಿಡಲು ಮುಖ ಒತ್ತಿ'], '{n} more follow': ['ഇനിയും {n}', '{n} और आएँगे', 'ಇನ್ನೂ {n}'],
    'Yes, they are': ['അതെ', 'हाँ', 'ಹೌದು'], 'Add 1': ['ചേർക്കൂ', 'जोड़ें', 'ಸೇರಿಸಿ'], 'Add all {n}': ['{n} പേരെയും ചേർക്കൂ', 'सभी {n} जोड़ें', 'ಎಲ್ಲಾ {n} ಸೇರಿಸಿ'], 'Not sure': ['ഉറപ്പില്ല', 'पक्का नहीं', 'ಖಚಿತವಿಲ್ಲ'], '{n} added': ['{n} ചേർത്തു', '{n} जोड़े', '{n} ಸೇರಿಸಲಾಗಿದೆ'],
    'Everybody sees it now.': ['ഇനി എല്ലാവർക്കും കാണാം.', 'अब सब देख सकते हैं।', 'ಈಗ ಎಲ್ಲರೂ ನೋಡಬಹುದು.'], 'The admin checks it.': ['അഡ്മിൻ പരിശോധിക്കും.', 'एडमिन जाँच करेगा।', 'ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸುತ್ತಾರೆ.'], 'Undo': ['തിരികെ', 'वापस लें', 'ಹಿಂದಕ್ಕೆ'],
    'All ready answers are done. Thank you!': ['എല്ലാം കഴിഞ്ഞു. നന്ദി!', 'सब हो गया। धन्यवाद!', 'ಎಲ್ಲಾ ಮುಗಿದಿದೆ. ಧನ್ಯವಾದ!'], 'Hidden for a week. You find it in My tasks and in More.': ['ഒരാഴ്ച മറച്ചു. എന്റെ ജോലികളിലും കൂടുതലിലും കാണാം.', 'एक हफ़्ते के लिए छिपाया। मेरे काम और और में मिलेगा।', 'ಒಂದು ವಾರ ಮರೆಮಾಡಲಾಗಿದೆ. ನನ್ನ ಕೆಲಸ ಮತ್ತು ಇನ್ನಷ್ಟು ನಲ್ಲಿ ಸಿಗುತ್ತದೆ.']
  };
})();
