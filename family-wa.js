/* RootMap · WhatsApp with my family · RM_NUM · Dec 26
 * Ansar (Dec 26, 23:46): "add WhatsApp to the direct connections and cousins connected through father and mother"; (23:47) "give an option to the user to show number only to my direct connections, others on request".
 * Home card with three lists (direct, father's side, mother's side), a WhatsApp button on the page of each relative, and one simple question: who may see my number?
 * Numbers come only from the script (Rewards.gs, spinNum) for a relative with a login, and only as far as each person allows; they are kept in memory, not on the phone.
 * No number yet: ask for it, take it from the own contacts (stays on this phone), or open WhatsApp and choose the person there.
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function P(id) { var S = B().S; return id && S.byId ? S.byId[id] || null : null; }
  function first(p) { return String(p.name || '').trim().split(/\s+/)[0]; }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  var KN = 'rm_wa_own_v1', T = { d: null, me: '', busy: false, off: false, tab: 'd', at: 0 };
  var LOGO = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';
  function logo() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + LOGO + '"/></svg>'; }

  /* ------------------------------ who is who ------------------------------ */
  function year(p) { var m = String(p.birth_date || '').match(/\d{4}/); return m ? +m[0] : 0; }
  function ok(id) { var p = P(id); return p && !B().isPh(p) && !B().isDeceased(p) && !/^T~/.test(id) && !(year(p) && new Date().getFullYear() - year(p) < 13); }
  function groups() {
    var me = B().meId(), S = B().S, p = P(me), out = { d: [], f: [], m: [] }, rel = {}, seen = {}; if (!p) return out; B().connectedOf(me).forEach(function (x) { rel[x.id] = x; });
    var kids = function (id) { return (S.childrenOf[id] || []).filter(P); }, add = function (g, id) { if (id === me || seen[id] || !ok(id)) return; seen[id] = 1; out[g].push({ id: id, rel: (rel[id] || {}).rel || '' }); };
    B().connectedOf(me).forEach(function (x) { if (x.tier === 1 || /^Grand(father|mother|son|daughter)$/.test(x.rel)) add('d', x.id); });
    [['f', p.father_id], ['m', p.mother_id]].forEach(function (z) { var a = P(z[1]); if (!a) return; var sib = B().siblingsOf(a.id), l = sib.full.concat(sib.half.map(function (h) { return h.id; })); l.forEach(function (x) { add(z[0], x); }); l.forEach(function (x) { kids(x).forEach(function (c) { add(z[0], c); }); }); });
    return out;
  }

  /* ------------------------------ numbers ------------------------------ */
  function load(o) {
    var me = B().meId(); if (!me || T.off) return Promise.resolve(null); if (T.me !== me) { T.d = null; T.me = me; } T.busy = true; T.at = Date.now();
    return B().socialApiSoft('spinNum', o || {}).then(function (d) { T.busy = false; if (B().meId() !== me) return null; T.d = d; paint(); return d; }, function (e) { T.busy = false; if (/Unknown action/.test(e.message)) { T.off = true; paint(); } if (o) throw e; return null; });
  }
  function fresh() { if (B().meId() && !T.busy && !T.off && (T.me !== B().meId() || Date.now() - T.at > 5 * 60000)) load(); }
  function digits(v) { var d = String(v || '').replace(/\D/g, ''); if (/^00/.test(d)) d = d.slice(2); if (d.length === 11 && d[0] === '0') d = d.slice(1); if (d.length === 10) d = '91' + d; return d.length > 10 && d.length < 16 ? d : ''; }
  function number(id) { var p = P(id) || {}; return digits(p.phone) || (T.d && T.me === B().meId() && T.d.nums[id]) || digits(get(KN)[id]); }
  function wa(id, cls, text) {
    var n = number(id), s = T.d && T.d.st[id]; return n ? '<a class="' + cls + ' on" href="https://wa.me/' + n + '" target="_blank" rel="noopener" data-fw="direct" aria-label="' + esc(tf('WhatsApp to {n}', { n: P(id).name })) + '">' + logo() + (text ? '<span>WhatsApp</span>' : '') + '</a>'
      : '<button type="button" class="' + cls + '" data-fw="ask" data-id="' + esc(id) + '" aria-label="' + esc(tf('WhatsApp to {n}', { n: P(id).name })) + '">' + logo() + (text ? '<span>WhatsApp</span>' : '') + (s === 'ASK' ? '<i>⏳</i>' : '') + '</button>';
  }

  /* ------------------------------ Home ------------------------------ */
  function homeHtml() { if (!B() || !B().ready() || !B().meId() || !P(B().meId())) return ''; css(); setTimeout(fresh, 0); var h = inner(); return h ? '<section class="fw no-tr" id="fwHome">' + h + '</section>' : ''; }
  var TAB = [['d', 'Close family'], ['f', 'Father\'s side'], ['m', 'Mother\'s side']];
  function inner() {
    var g = groups(), tabs = TAB.filter(function (t) { return g[t[0]].length; }); if (!tabs.length) return ''; if (!g[T.tab].length) T.tab = tabs[0][0]; var l = g[T.tab];
    return '<div class="fw-t"><i>' + logo() + '</i><b>' + esc(tr('WhatsApp my family')) + '</b></div>' + askedHtml() + '<div class="fw-tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-fw="tab" data-v="' + t[0] + '" aria-selected="' + (T.tab === t[0]) + '">' + esc(tr(t[1])) + ' <small>' + g[t[0]].length + '</small></button>'; }).join('') + '</div>' +
      '<div class="fw-row">' + l.slice(0, 30).map(function (x) { var p = P(x.id); return '<div class="fw-c"><button type="button" class="fw-av" data-nav="' + esc(x.id) + '" aria-label="' + esc(p.name) + '">' + B().avatarInner(p) + '</button><b>' + esc(first(p)) + '</b><small>' + esc(tr(x.rel)) + '</small>' + wa(x.id, 'fw-w') + '</div>'; }).join('') + '</div>' + mineHtml();
  }
  /** Somebody asked for my number. */
  function askedHtml() { var d = T.d; if (!d || T.me !== B().meId() || !d.asks.length) return ''; return d.asks.filter(P).slice(0, 5).map(function (id) { return '<div class="fw-q"><span class="fw-av s">' + B().avatarInner(P(id)) + '</span><div><b>' + esc(tf('{n} asks for your WhatsApp number', { n: P(id).name })) + '</b><div class="fw-b"><button type="button" class="btn ok" data-fw="yes" data-id="' + esc(id) + '">✓ ' + esc(tr('Give it')) + '</button><button type="button" class="btn light" data-fw="no" data-id="' + esc(id) + '">' + esc(tr('No')) + '</button></div></div></div>'; }).join(''); }
  var SHOW = [['NEAR', '👨‍👩‍👧', 'Only my direct connections', 'Father, mother, husband or wife, children, brothers and sisters. Others must ask me.'], ['WIDE', '👨‍👩‍👧‍👦', 'Also uncles, aunts and cousins', 'And grandparents, grandchildren, nephews and nieces. Others must ask me.'], ['NONE', '🔒', 'Nobody without asking me', 'You say yes or no to each person.']];
  function mineHtml() {
    var d = T.d; if (!d || d.kid || T.me !== B().meId()) return ''; if (!d.has) return ''; var c = SHOW.filter(function (x) { return x[0] === d.mine; })[0];
    return '<button type="button" class="fw-me' + (c ? '' : ' new') + '" data-fw="mine"><i>' + (c ? c[1] : '❓') + '</i><span><b>' + esc(tr('Who may see my number?')) + '</b><small>' + esc(tr(c ? c[2] : 'Not chosen yet: everybody must ask you')) + '</small></span><u>›</u></button>';
  }
  function paint() { var h = $('#fwHome'); if (h) { var r = $('.fw-row', h), x = r ? r.scrollLeft : 0, t = T.tab; h.innerHTML = inner(); r = $('.fw-row', h); if (r && h._t === t) r.scrollLeft = x; h._t = t; } Array.prototype.forEach.call(document.querySelectorAll('[data-fw-p]'), function (e) { e.innerHTML = wa(e.getAttribute('data-fw-p'), 'btn small light fw-pb', 1); }); if ($('#fwMine')) openMine(); }
  /** The page of a relative: the button beside "Message". */
  function personHtml(id) { if (!B() || !B().meId() || id === B().meId() || !ok(id)) return ''; css(); setTimeout(fresh, 0); return '<span data-fw-p="' + esc(id) + '">' + wa(id, 'btn small light fw-pb', 1) + '</span>'; }

  /* ------------------------------ pages ------------------------------ */
  function sheet(h) { css(); B().openSheet('<div class="bd no-tr">' + h + '</div>'); $('#sheetContent').onclick = null; }
  function openMine() {
    var d = T.d; if (!d) { B().ensureMember(function () { load().then(function (r) { if (r) openMine(); }); }, 'Log in'); return; } if (!$('#fwMine') && B().navAs) B().navAs('fwmine', openMine);
    var h = '<div id="fwMine"><h2>📱 ' + esc(tr('Who may see my number?')) + '</h2>' + (d.kid ? '<p>' + esc(tr('Under 18: your number is never shown.')) + '</p>' : !d.has ? '<p>' + esc(tr('RootMap does not have your number yet. Add it on your own page.')) + '</p>' : askedHtml() + SHOW.map(function (x) { return '<button type="button" class="fw-o" data-fw="show" data-v="' + x[0] + '" aria-pressed="' + (d.mine === x[0]) + '"><i>' + x[1] + '</i><span><b>' + esc(tr(x[2])) + '</b><small>' + esc(tr(x[3])) + '</small></span><u>' + (d.mine === x[0] ? '✓' : '') + '</u></button>'; }).join('') +
      ((P(B().meId()) || {}).phone_public === 'YES' ? '<p class="warnbox">' + esc(tr('Your profile also shows your number to everybody. To stop that, open your page, Edit, and take away the tick at the number.')) + '</p>' : '') + '<p class="muted">🔒 ' + esc(tr('Only relatives who are logged in can see or ask.')) + '</p>' +
      (d.given.filter(P).length ? '<h3>' + esc(tr('You said yes to')) + '</h3>' + d.given.filter(P).map(function (id) { return '<div class="fw-g"><span class="fw-av s">' + B().avatarInner(P(id)) + '</span><b>' + esc(P(id).name) + '</b><button type="button" class="link" data-fw="no" data-id="' + esc(id) + '">' + esc(tr('Take back')) + '</button></div>'; }).join('') : '')) + '</div>';
    if ($('#fwMine')) $('#fwMine').outerHTML = h; else sheet(h);
  }
  function openAsk(id) {
    var p = P(id); if (!p) return; if (!B().meId()) { B().ensureMember(function () { openAsk(id); }, 'Log in'); return; } var s = T.d && T.d.st[id], login = T.d && T.d.login.indexOf(id) !== -1, E = window.RMEasy; if (B().navAs) B().navAs('fwask' + id, function () { openAsk(id); });
    sheet('<div class="fw-h"><span class="fw-av">' + B().avatarInner(p) + '</span><h2>' + esc(tf('WhatsApp to {n}', { n: p.name })) + '</h2></div><p>' + esc(tf('{n} has not shown the number to you.', { n: first(p) })) + '</p>' +
      (!login || (year(p) && new Date().getFullYear() - year(p) < 18) ? '' : s === 'ASK' ? '<p class="okbox">⏳ ' + esc(tf('You asked. {n} can say yes or no.', { n: first(p) })) + '</p>' : s === 'NO' ? '<p class="warnbox">' + esc(tf('{n} does not want to give the number now.', { n: first(p) })) + '</p>' : '<button type="button" class="btn ok fw-w1" data-fw="req" data-id="' + esc(id) + '">🙋 ' + esc(tf('Ask {n} for the number', { n: first(p) })) + '</button>') +
      (E && E.can() ? '<button type="button" class="btn light fw-w1" data-fw="pick" data-id="' + esc(id) + '">📇 ' + esc(tr('Take it from my contacts')) + '</button><small class="fw-n">🔒 ' + esc(tr('It stays on this phone.')) + '</small>' : '') +
      '<button type="button" class="btn light fw-w1" data-fw="open" data-id="' + esc(id) + '">' + '<i class="fw-l">' + logo() + '</i> ' + esc(tf('Open WhatsApp and choose {n}', { n: first(p) })) + '</button><button type="button" class="btn light fw-w1" data-soc="message" data-id="' + esc(id) + '">💬 ' + esc(tr('Write in RootMap instead')) + '</button><div class="error small" id="fwErr" role="alert"></div>');
  }
  var HI = { en: 'Hello {n}, this is {m}. I found you in our family tree 🌳\n👉 ', ml: 'ഹലോ {n}, ഞാൻ {m}. നമ്മുടെ കുടുംബവൃക്ഷത്തിൽ കണ്ടു 🌳\n👉 ', hi: 'नमस्ते {n}, मैं {m}। आपको हमारे परिवार वृक्ष में देखा 🌳\n👉 ', kn: 'ನಮಸ್ಕಾರ {n}, ನಾನು {m}. ನಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷದಲ್ಲಿ ನಿಮ್ಮನ್ನು ನೋಡಿದೆ 🌳\n👉 ' };

  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-fw]'); if (!t) return; var k = t.getAttribute('data-fw'), id = t.getAttribute('data-id'), v = t.getAttribute('data-v'); e.stopPropagation(); if (k === 'direct') return; e.preventDefault();
    var send = function (o, msg) { if (T.sending) return; T.sending = 1; t.disabled = true; load(o).then(function () { T.sending = 0; if (msg) B().toast(msg); if (o.ask) openAsk(id); }, function (er) { T.sending = 0; t.disabled = false; B().toast(tr(er.message.replace(/^[A-Z_]+: /, '')), true); }); };
    if (k === 'tab') { T.tab = v; paint(); } else if (k === 'ask') openAsk(id); else if (k === 'mine') openMine(); else if (k === 'show') send({ show: v }, '✓ ' + tr('Saved'));
    else if (k === 'yes') send({ answer: 'YES', to: id }, '✓ ' + tf('{n} can write to you now.', { n: first(P(id)) })); else if (k === 'no') send({ answer: 'NO', to: id }, tr('Saved')); else if (k === 'req') send({ ask: 1, to: id }, '✓ ' + tr('Asked'));
    else if (k === 'pick') window.RMEasy.pick(t, function (n, tel) { var d = digits(tel); if (!d) return; var o = get(KN); o[id] = d; put(KN, o); paint(); B().closeSheet(); B().toast('✓ ' + tr('Saved on this phone. Tap WhatsApp now.')); });
    else if (k === 'open') B().waShare((HI[B().lang()] || HI.en).replace('{n}', first(P(id))).replace('{m}', (P(B().meId()) || { name: '' }).name) + location.origin + location.pathname);
  }, true);
  /** The reminder on the phone opens #number: who asks. */
  function fromHash() { if (location.hash !== '#number') return; history.replaceState(null, '', location.pathname + location.search); var go = function (n) { if (!B() || !B().ready() || $('.hm-intro') || !$('#sheet.hidden')) { if (n) setTimeout(function () { go(n - 1); }, 700); return; } openMine(); }; go(80); }
  window.addEventListener('hashchange', fromHash); fromHash();

  function css() {
    if (B().addWords) B().addWords(WORDS); if ($('#fwCss')) return; var s = document.createElement('style'); s.id = 'fwCss';
    s.textContent = '.fw{border:1px solid #9bd8b3;border-radius:14px;background:linear-gradient(180deg,#e7f8ee,#fff 70%);padding:12px;margin:8px 0}.fw-t{display:flex;align-items:center;gap:8px}.fw-t b{font-size:19px}.fw-t i{width:30px;height:30px;border-radius:50%;background:#25d366;display:inline-flex;align-items:center;justify-content:center}.fw svg,.fw-pb svg,.fw-l svg{width:20px;height:20px;fill:currentColor}.fw-t svg{fill:#fff}.fw-tabs{display:flex;gap:6px;margin:10px 0 8px;overflow-x:auto}.fw-tabs button{flex:1 0 auto;min-height:44px;padding:0 10px;border:1px solid #9bd8b3;border-radius:22px;background:#fff;font:inherit;font-size:14.5px;color:#14532d;cursor:pointer}.fw-tabs [aria-selected=true]{background:#0b6b3a;color:#fff;font-weight:700}' +
      '.fw-row{display:flex;gap:10px;overflow-x:auto;padding:2px 0 8px}.fw-c{flex:0 0 78px;min-width:0;display:flex;flex-direction:column;align-items:center;text-align:center}.fw-c>b{font-size:14px;line-height:1.2;max-width:100%;overflow-wrap:anywhere;margin-top:4px}.fw-c>small{font-size:12.5px;color:#51606f;line-height:1.2;flex:1;max-width:100%;overflow-wrap:anywhere}.fw-av{width:56px;height:56px;border-radius:50%;overflow:hidden;flex:none;border:0;padding:0;display:inline-flex;align-items:center;justify-content:center;background:#e8eef7;color:#1d3557;font:700 20px sans-serif;cursor:pointer}.fw-av.s{width:44px;height:44px;cursor:default}.fw-av img{width:100%;height:100%;object-fit:cover}.fw-w{position:relative;width:64px;height:44px;margin-top:6px;border-radius:22px;border:2px solid #25a35a;background:#fff;color:#128c4a;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.fw-w.on{background:#128c4a;color:#fff}.fw-w i{position:absolute;right:-4px;top:-8px;font-style:normal;font-size:15px}' +
      '.fw-q{display:flex;gap:10px;border:2px solid #c58a2b;background:#fffaf0;border-radius:12px;padding:10px;margin:10px 0}.fw-q>div{flex:1;min-width:0}.fw-q b{overflow-wrap:anywhere}.fw-b{display:flex;gap:8px;margin-top:8px}.fw-b .btn{flex:1;min-height:46px;margin:0}.fw-me,.fw-o{display:flex;align-items:center;gap:10px;width:100%;min-height:54px;border:1px solid var(--line);border-radius:12px;background:#fff;font:inherit;color:inherit;text-align:left;padding:8px 10px;margin-top:4px;cursor:pointer}.fw-me.new{border:2px dashed #c58a2b}.fw-me i,.fw-o i{font-style:normal;font-size:22px}.fw-me span,.fw-o span{flex:1;min-width:0}.fw-me small,.fw-o small{display:block;font-size:13.5px;color:#51606f;line-height:1.3}.fw-me u,.fw-o u{text-decoration:none;font-size:22px;color:#1b7f4b;font-weight:700}.fw-o{margin-top:10px;min-height:66px}.fw-o[aria-pressed=true]{border:2px solid #1b7f4b;background:#e6f7ee}' +
      '.fw-g,.fw-h{display:flex;align-items:center;gap:10px;margin:8px 0}.fw-h{margin-right:40px}.fw-h h2{margin:0;min-width:0;overflow-wrap:anywhere}.fw-g b{flex:1;min-width:0;overflow-wrap:anywhere}.fw-g .link{min-height:44px}.fw-w1{width:100%;min-height:50px;margin:10px 0 0;display:flex;align-items:center;justify-content:center;gap:6px}.fw-n{display:block;text-align:center;font-size:13.5px;color:#51606f;margin-top:4px}.fw-l{display:inline-flex;color:#128c4a}.fw-pb{display:inline-flex;align-items:center;gap:6px;color:#0b6b3a;text-decoration:none}.fw-pb.on{background:#128c4a;color:#fff}.fw-pb i{font-style:normal}';
    document.head.appendChild(s);
  }
  window.RMFamWa = { homeHtml: homeHtml, personHtml: personHtml, mine: openMine, ask: openAsk, _: T };

  /* Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var WORDS = {
    'WhatsApp my family': ['എന്റെ കുടുംബത്തിന് WhatsApp', 'मेरे परिवार को WhatsApp', 'ನನ್ನ ಕುಟುಂಬಕ್ಕೆ WhatsApp'], 'Close family': ['അടുത്ത കുടുംബം', 'नज़दीकी परिवार', 'ಹತ್ತಿರದ ಕುಟುಂಬ'], 'Father\'s side': ['അച്ഛന്റെ വഴി', 'पिता की ओर', 'ತಂದೆಯ ಕಡೆ'], 'Mother\'s side': ['അമ്മയുടെ വഴി', 'माता की ओर', 'ತಾಯಿಯ ಕಡೆ'],
    'WhatsApp to {n}': ['{n}: WhatsApp', '{n} को WhatsApp', '{n} ಅವರಿಗೆ WhatsApp'], '{n} asks for your WhatsApp number': ['{n} നിങ്ങളുടെ WhatsApp നമ്പർ ചോദിക്കുന്നു', '{n} आपका WhatsApp नंबर माँग रहे हैं', '{n} ನಿಮ್ಮ WhatsApp ಸಂಖ್ಯೆ ಕೇಳುತ್ತಿದ್ದಾರೆ'], 'Give it': ['കൊടുക്കൂ', 'दे दें', 'ಕೊಡಿ'],
    'Who may see my number?': ['എന്റെ നമ്പർ ആർക്ക് കാണാം?', 'मेरा नंबर कौन देख सकता है?', 'ನನ್ನ ಸಂಖ್ಯೆ ಯಾರು ನೋಡಬಹುದು?'], 'Not chosen yet: everybody must ask you': ['തിരഞ്ഞെടുത്തിട്ടില്ല: എല്ലാവരും ചോദിക്കണം', 'अभी चुना नहीं: सबको पूछना होगा', 'ಇನ್ನೂ ಆಯ್ಕೆ ಮಾಡಿಲ್ಲ: ಎಲ್ಲರೂ ಕೇಳಬೇಕು'],
    'Only my direct connections': ['എന്റെ അടുത്ത ബന്ധുക്കൾക്ക് മാത്രം', 'सिर्फ़ मेरे सीधे रिश्तेदार', 'ನನ್ನ ನೇರ ಸಂಬಂಧಿಕರು ಮಾತ್ರ'], 'Father, mother, husband or wife, children, brothers and sisters. Others must ask me.': ['അച്ഛൻ, അമ്മ, ഭർത്താവ് / ഭാര്യ, മക്കൾ, സഹോദരങ്ങൾ. മറ്റുള്ളവർ ചോദിക്കണം.', 'पिता, माता, पति या पत्नी, बच्चे, भाई-बहन। बाकी को पूछना होगा।', 'ತಂದೆ, ತಾಯಿ, ಪತಿ ಅಥವಾ ಪತ್ನಿ, ಮಕ್ಕಳು, ಸಹೋದರ ಸಹೋದರಿಯರು. ಇತರರು ಕೇಳಬೇಕು.'],
    'Also uncles, aunts and cousins': ['അമ്മാവന്മാർ, അമ്മായിമാർ, കസിൻസ് എന്നിവർക്കും', 'चाचा, मामा, बुआ, मौसी और कज़िन भी', 'ಚಿಕ್ಕಪ್ಪ, ಚಿಕ್ಕಮ್ಮ, ಕಸಿನ್‌ಗಳೂ ಸಹ'], 'And grandparents, grandchildren, nephews and nieces. Others must ask me.': ['മുത്തച്ഛൻ, മുത്തശ്ശി, പേരക്കുട്ടികൾ, മരുമക്കൾ എന്നിവർക്കും. മറ്റുള്ളവർ ചോദിക്കണം.', 'दादा-दादी, नाना-नानी, पोते-पोतियाँ, भतीजे-भतीजियाँ भी। बाकी को पूछना होगा।', 'ಅಜ್ಜ ಅಜ್ಜಿ, ಮೊಮ್ಮಕ್ಕಳು, ಸೋದರಳಿಯ ಸೊಸೆಯರೂ ಸಹ. ಇತರರು ಕೇಳಬೇಕು.'],
    'Nobody without asking me': ['ചോദിക്കാതെ ആർക്കും ഇല്ല', 'बिना पूछे कोई नहीं', 'ಕೇಳದೆ ಯಾರಿಗೂ ಇಲ್ಲ'], 'You say yes or no to each person.': ['ഓരോരുത്തർക്കും നിങ്ങൾ തീരുമാനിക്കും.', 'हर व्यक्ति के लिए आप तय करेंगे।', 'ಪ್ರತಿಯೊಬ್ಬರಿಗೂ ನೀವು ನಿರ್ಧರಿಸುತ್ತೀರಿ.'], 'Only relatives who are logged in can see or ask.': ['ലോഗിൻ ചെയ്ത ബന്ധുക്കൾക്ക് മാത്രം കാണാം, ചോദിക്കാം.', 'सिर्फ़ लॉग इन किए रिश्तेदार देख या पूछ सकते हैं।', 'ಲಾಗಿನ್ ಆದ ಸಂಬಂಧಿಕರು ಮಾತ್ರ ನೋಡಬಹುದು ಅಥವಾ ಕೇಳಬಹುದು.'],
    'Under 18: your number is never shown.': ['18-ൽ താഴെ: നിങ്ങളുടെ നമ്പർ ആർക്കും കാണിക്കില്ല.', '18 से कम: आपका नंबर कभी नहीं दिखेगा।', '18 ಕ್ಕಿಂತ ಕಡಿಮೆ: ನಿಮ್ಮ ಸಂಖ್ಯೆ ಎಂದಿಗೂ ತೋರಿಸುವುದಿಲ್ಲ.'], 'RootMap does not have your number yet. Add it on your own page.': ['RootMap-ൽ നിങ്ങളുടെ നമ്പർ ഇല്ല. നിങ്ങളുടെ പേജിൽ ചേർക്കൂ.', 'RootMap के पास आपका नंबर नहीं है। अपने पेज पर जोड़ें।', 'RootMap ನಲ್ಲಿ ನಿಮ್ಮ ಸಂಖ್ಯೆ ಇಲ್ಲ. ನಿಮ್ಮ ಪುಟದಲ್ಲಿ ಸೇರಿಸಿ.'],
    'Your profile also shows your number to everybody. To stop that, open your page, Edit, and take away the tick at the number.': ['നിങ്ങളുടെ പ്രൊഫൈൽ നമ്പർ എല്ലാവർക്കും കാണിക്കുന്നു. നിർത്താൻ നിങ്ങളുടെ പേജ് തുറന്ന് Edit-ൽ നമ്പറിന്റെ ടിക്ക് മാറ്റൂ.', 'आपका प्रोफ़ाइल नंबर सबको दिखाता है। बंद करने के लिए अपना पेज, Edit खोलें और नंबर का टिक हटाएँ।', 'ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ಎಲ್ಲರಿಗೂ ತೋರಿಸುತ್ತದೆ. ನಿಲ್ಲಿಸಲು ನಿಮ್ಮ ಪುಟ, Edit ತೆರೆದು ಸಂಖ್ಯೆಯ ಟಿಕ್ ತೆಗೆಯಿರಿ.'],
    'You said yes to': ['നിങ്ങൾ സമ്മതിച്ചവർ', 'आपने हाँ कहा', 'ನೀವು ಒಪ್ಪಿದವರು'], 'Take back': ['തിരിച്ചെടുക്കൂ', 'वापस लें', 'ಹಿಂಪಡೆಯಿರಿ'], '{n} has not shown the number to you.': ['{n} നമ്പർ കാണിച്ചിട്ടില്ല.', '{n} ने नंबर आपको नहीं दिखाया है।', '{n} ಸಂಖ್ಯೆಯನ್ನು ನಿಮಗೆ ತೋರಿಸಿಲ್ಲ.'],
    'You asked. {n} can say yes or no.': ['നിങ്ങൾ ചോദിച്ചു. {n} തീരുമാനിക്കും.', 'आपने पूछा। {n} हाँ या नहीं कह सकते हैं।', 'ನೀವು ಕೇಳಿದ್ದೀರಿ. {n} ನಿರ್ಧರಿಸುತ್ತಾರೆ.'], '{n} does not want to give the number now.': ['{n} ഇപ്പോൾ നമ്പർ തരാൻ ആഗ്രഹിക്കുന്നില്ല.', '{n} अभी नंबर नहीं देना चाहते।', '{n} ಈಗ ಸಂಖ್ಯೆ ಕೊಡಲು ಬಯಸುವುದಿಲ್ಲ.'], 'Ask {n} for the number': ['{n}-നോട് നമ്പർ ചോദിക്കൂ', '{n} से नंबर माँगें', '{n} ಅವರ ಸಂಖ್ಯೆ ಕೇಳಿ'],
    'Take it from my contacts': ['എന്റെ കോൺടാക്റ്റിൽ നിന്ന് എടുക്കൂ', 'मेरे संपर्कों से लें', 'ನನ್ನ ಸಂಪರ್ಕಗಳಿಂದ ತೆಗೆದುಕೊಳ್ಳಿ'], 'It stays on this phone.': ['ഇത് ഈ ഫോണിൽ മാത്രം.', 'यह इसी फ़ोन पर रहता है।', 'ಇದು ಈ ಫೋನ್‌ನಲ್ಲೇ ಇರುತ್ತದೆ.'], 'Open WhatsApp and choose {n}': ['WhatsApp തുറന്ന് {n}-നെ തിരഞ്ഞെടുക്കൂ', 'WhatsApp खोलें और {n} को चुनें', 'WhatsApp ತೆರೆದು {n} ಅವರನ್ನು ಆರಿಸಿ'], 'Write in RootMap instead': ['പകരം RootMap-ൽ എഴുതൂ', 'इसके बजाय RootMap में लिखें', 'ಬದಲಿಗೆ RootMap ನಲ್ಲಿ ಬರೆಯಿರಿ'],
    '{n} can write to you now.': ['ഇനി {n}-ന് നിങ്ങൾക്ക് എഴുതാം.', 'अब {n} आपको लिख सकते हैं।', 'ಈಗ {n} ನಿಮಗೆ ಬರೆಯಬಹುದು.'], 'Asked': ['ചോദിച്ചു', 'पूछ लिया', 'ಕೇಳಲಾಗಿದೆ'], 'Saved on this phone. Tap WhatsApp now.': ['ഈ ഫോണിൽ സേവ് ചെയ്തു. ഇനി WhatsApp തൊടൂ.', 'इस फ़ोन पर सेव हुआ। अब WhatsApp दबाएँ।', 'ಈ ಫೋನ್‌ನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ. ಈಗ WhatsApp ಒತ್ತಿ.'],
    'That is enough for today. Please go on tomorrow.': ['ഇന്നത്തേക്ക് മതി. നാളെ തുടരൂ.', 'आज के लिए इतना काफ़ी है। कल जारी रखें।', 'ಇಂದಿಗೆ ಸಾಕು. ನಾಳೆ ಮುಂದುವರಿಸಿ.'], 'This number cannot be asked for.': ['ഈ നമ്പർ ചോദിക്കാൻ കഴിയില്ല.', 'यह नंबर नहीं माँगा जा सकता।', 'ಈ ಸಂಖ್ಯೆ ಕೇಳಲು ಸಾಧ್ಯವಿಲ್ಲ.']
  };
})();
