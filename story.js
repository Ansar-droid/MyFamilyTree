/* RootMap · "Help your elders tell a story" (voice stories) · Dec 23
 * One screen: whose story it is (faces), a question to ask, and one big mic that never leaves the bottom of the screen.
 * A story is kept on this phone (IndexedDB) until the server has it, so a closed page, a call or weak signal loses nothing.
 * The voice note goes to a private Drive folder. The admin listens first; the family can hear it only when the speaker agreed
 * AND the admin opened it (backend/Stories.gs checks both every time; the audio is never a public link).
 * Loaded after index.html's main script; talks to it through window.RM_BRIDGE. Hooks: tools/apply-story-hooks.py (RM_STORY_*).
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  var MAX = 600, MAX_BYTES = 14 * 1024 * 1024;
  var Q = { open: false, state: 'idle', teller: '', tellerName: '', about: '', rec: null, draft: null, url: '', audio: null, qi: 0, qs: [], marks: [], agree: '', find: '', findFor: '', wait: [], err: null, quiet: 0, sending: false, token: 0 };

  /* ------------------------------ small helpers ------------------------------ */
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function S() { return B().S; }
  function P(id) { return id && S().byId ? S().byId[id] : null; }
  function first(id) { var p = P(id); return p ? String(p.name).trim().split(/\s+/)[0] : ''; }
  function on() { var d = B() && S() && S().data; return !!d && d.voiceStories !== false; }
  function clock(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function vis(sel) { var e = $(sel); return !!e && !e.classList.contains('hidden'); }
  function av(id) { var p = P(id); return '<span class="rms-av ' + (p && p.gender === 'female' ? 'f' : 'm') + '">' + (p ? B().avatarInner(p) : '👤') + '</span>'; }
  var MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="2" width="7" height="12" rx="3.5" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  /* ------------------------------ questions to ask ------------------------------ */
  // k: what it helps to fill in the tree. Questions about something missing for this elder come first.
  var ASK = [
    ['parents', '👴', "What were your father's and mother's names? What were they like?"],
    ['sib', '👫', 'How many brothers and sisters did you have? Tell us their names.'],
    ['home', '🏠', 'What was your childhood home like?'],
    ['grand', '🌳', 'Who were your grandparents? Where did they live?'],
    ['wed', '💍', 'How did your wedding happen? Who came?'],
    ['inlaw', '👪', "Tell us about your husband's or wife's family."],
    ['link', '🤝', 'How is our family connected to other families?'],
    ['house', '🏡', 'Where does our family name or house name come from?'],
    ['work', '💼', 'What work did you do? How did you begin?'],
    ['fest', '🎉', 'How did you celebrate festivals when you were small?'],
    ['fun', '😄', 'What is the funniest thing that happened in our family?'],
    ['miss', '🔍', 'Is there anyone we have forgotten in the family tree?'],
    ['wish', '💛', 'What would you like to tell your grandchildren?']
  ];
  var ASK_ABOUT = [
    ['a1', '💛', 'What do you remember most about them?'],
    ['a2', '👴', 'Who were their father and mother?'],
    ['a3', '👪', 'Who were their husband or wife and children?'],
    ['a4', '🏠', 'Where did they live, and what work did they do?'],
    ['a5', '😄', 'Tell us one thing they always said or did.']
  ];
  function pickQuestions() {
    if (Q.about) return ASK_ABOUT.slice();
    var p = P(Q.teller); if (!p) return ASK.slice();
    var gap = { parents: !P(p.father_id) || !P(p.mother_id) || B().isPh(P(p.father_id)) || B().isPh(P(p.mother_id)) };
    try { var s = B().siblingsOf(Q.teller); gap.sib = !(s.full.length + s.half.length); } catch (e) { /* none */ }
    var sp = ((S().unionsOf || {})[Q.teller] || []).map(function (u) { return P(u.spouseId); }).filter(Boolean);
    gap.inlaw = sp.some(function (x) { return !P(x.father_id) && !P(x.mother_id); });
    return ASK.filter(function (q) { return gap[q[0]]; }).concat(ASK.filter(function (q) { return !gap[q[0]]; }));
  }

  /* ------------------------------ whose story ------------------------------ */
  var RANK = ['Great-grandmother', 'Great-grandfather', 'Grandmother', 'Grandfather', 'Mother', 'Father', 'Mother-in-law', 'Father-in-law', 'Aunt', 'Uncle'];
  /** Living elders of the person on this phone, oldest generation first: [{id, rel}] */
  function elders(all) { // RM_LIVING: only relatives who are surely with us are named; all = also the ones we are not sure about
    var me = B().meId(); if (!me) return [];
    return B().connectedOf(me).filter(function (x) { var p = P(x.id); return p && RANK.indexOf(x.rel) !== -1 && !B().isDeceased(p) && !B().isPh(p) && !gone()[x.id] && (all || living(x.id, x.rel)); })
      .sort(function (a, b) { return RANK.indexOf(a.rel) - RANK.indexOf(b.rel); }).slice(0, 9);
  }

  /** RM_LIVING: reported on this phone as passed away; not named again while the admin looks at it. */
  function gone() { try { return JSON.parse(localStorage.getItem('rm_story_gone_v1') || '{}') || {}; } catch (e) { return {}; } }
  /** Surely living: written down as living (or logged in here), at most 100 years old. A great-grandparent whose own child has passed away is only named after somebody checks. */
  function living(id, rel) {
    var p = P(id); if (!p || B().isDeceased(p) || B().isPh(p) || gone()[id]) return false;
    if (p.is_living !== 'YES' && !B().hasJoined(id)) return false;
    var y = parseInt(p.birth_date, 10); if (y > 1000 && new Date().getFullYear() - y > 100) return false;
    if (rel == null) { var r = B().connectedOf(B().meId() || '').filter(function (x) { return x.id === id; })[0]; rel = r ? r.rel : ''; }
    return !(/^Great/.test(rel) && !okd()[id] && ((S().childrenOf || {})[id] || []).some(function (c) { var k = P(c.id || c); return k && B().isDeceased(k); }));
  }
  function okd() { try { return JSON.parse(localStorage.getItem('rm_story_ok_v1') || '{}') || {}; } catch (e) { return {}; } }
  /** Who to ask today: father and mother first, then the husband's / wife's parents, then grandparents, then aunts and uncles. Another one each day. */
  function next() {
    var l = elders(), day = Math.floor(Date.now() / 864e5), g = [/^(Father|Mother)$/, /-in-law$/, /^Grand/, /^Great/, /./];
    for (var i = 0; i < g.length; i++) { var m = l.filter(function (x) { return g[i].test(x.rel); }); if (m.length) return m[day % m.length]; }
    return null;
  }
  /** "Someone else?": choose a living elder, or tell us gently that somebody is no longer here. */
  var WH = { mark: false, ask: '' };
  function openWho() {
    if (B().navAs) B().navAs('rmswho', openWho);
    B().openSheet('<div class="rms" id="rmsWho"></div>'); WH.mark = false; WH.ask = ''; paintWho();
    $('#sheetContent').onclick = function (e) {
      var t = e.target.closest('[data-w]'); if (!t) return; var k = t.getAttribute('data-w'), id = t.getAttribute('data-id');
      if (k === 'go') { if (!living(id)) { WH.ask = ''; return; } openFor(id); return; }
      if (k === 'other') { openFor(''); return; }
      if (k === 'mark') WH.mark = !WH.mark;
      if (k === 'ask') WH.ask = id;
      if (k === 'no') WH.ask = '';
      if (k === 'yes' || k === 'gone') {
        var w = B().deWhoRead('rmsW'); if (w.err) { $('#rmsWE').textContent = tr(w.err); return; }
        var o = k === 'gone' ? gone() : okd(); o[id] = Date.now(); try { localStorage.setItem(k === 'gone' ? 'rm_story_gone_v1' : 'rm_story_ok_v1', JSON.stringify(o)); } catch (e2) { /* full */ }
        if (k === 'gone' || P(id).is_living !== 'YES') B().deEdit(id, { is_living: k === 'gone' ? 'NO' : 'YES' }, w.who);
        B().toast(tr(k === 'gone' ? 'Thank you for telling us. We will not ask this again.' : 'Thank you!')); WH.ask = ''; refreshCard();
      }
      paintWho();
    };
  }
  function paintWho() {
    var h = $('#rmsWho'); if (!h) return; var all = elders(true), yes = all.filter(function (x) { return living(x.id, x.rel); }), un = all.filter(function (x) { return !living(x.id, x.rel); });
    var face = function (x) { return av(x.id) + '<span class="rms-wn"><b>' + esc(P(x.id).name) + '</b><small>' + esc(tr(x.rel)) + '</small></span>'; };
    var quiet = function (x) { return '<div class="rms-wa"><p>' + esc(tf('Has {n} passed away?', { n: first(x.id) })) + '</p>' + '<button type="button" class="btn small" data-w="gone" data-id="' + esc(x.id) + '">' + esc(tr('Yes, passed away')) + '</button><button type="button" class="btn small light" data-w="no">' + esc(tr('No')) + '</button></div>'; };
    h.innerHTML = '<div class="rms-main no-tr"><div class="rms-hd"><span class="rms-duo">👵👴</span><h2>' + esc(tr('Who can tell a story?')) + '</h2></div>' +
      yes.map(function (x) { return WH.mark ? '<div class="rms-wr">' + face(x) + (WH.ask === x.id ? '' : '<button type="button" class="btn small light" data-w="ask" data-id="' + esc(x.id) + '">🕯️ ' + esc(tr('Passed away')) + '</button>') + '</div>' + (WH.ask === x.id ? quiet(x) : '')
        : '<button type="button" class="rms-wr" data-w="go" data-id="' + esc(x.id) + '">' + face(x) + '<i>🎙️</i></button>'; }).join('') +
      (yes.length ? '' : '<p>' + esc(tr('Sit with any elder of the family and let them speak.')) + '</p>') + '<button type="button" class="rms-wr" data-w="other"><span class="rms-av x">🔍</span><span class="rms-wn"><b>' + esc(tr('Someone else')) + '</b></span><i>›</i></button>' +
      (un.length ? '<div class="rms-l">' + esc(tr('We are not sure about these relatives')) + '</div>' + un.map(function (x) { return '<div class="rms-wr w2">' + face(x) + '<span class="rms-w2"><button type="button" class="btn small light" data-w="yes" data-id="' + esc(x.id) + '">🙂 ' + esc(tr('With us')) + '</button><button type="button" class="btn small light" data-w="ask" data-id="' + esc(x.id) + '">🕯️ ' + esc(tr('Passed away')) + '</button></span></div>' + (WH.ask === x.id ? quiet(x) : ''); }).join('') : '') +
      B().deWhoHtml('rmsW') + '<div class="error small" id="rmsWE"></div>' +
      (yes.length ? '<button type="button" class="rms-link" data-w="mark">' + esc(tr(WH.mark ? 'Back to the list' : 'Is someone here no longer with us?')) + '</button>' : '') + '</div>';
    B().translate(h);
  }
  /** A child sits with grandfather and holds the mic; his story rises as small pictures. Drawn here, no picture to load. */
  function scene() {
    var gf = '#f1c7a0', dk = '#6b4a33';
    return '<svg class="rms-sc" viewBox="0 0 320 128" aria-hidden="true"><rect width="320" height="128" fill="#fdebd0"/><circle cx="262" cy="34" r="60" fill="#fff6e3"/><path d="M0 108H320V128H0Z" fill="#e9c79a"/><ellipse cx="150" cy="113" rx="122" ry="10" fill="#b5533c"/><ellipse cx="150" cy="113" rx="106" ry="6.5" fill="none" stroke="#f3d9b1" stroke-width="1.6" stroke-dasharray="5 4"/>' +
      '<g stroke="#8a5a3a" stroke-width="3" fill="none"><path d="M36 108V44"/><path d="M26 108H46"/></g><path d="M22 46 28 24H44L50 46Z" fill="#f4b942"/>' +
      // armchair and grandfather
      '<path d="M176 112V56Q176 36 200 36H222Q244 36 244 58V112Z" fill="#7a3b2e"/><path d="M182 74Q182 44 202 44H220Q236 44 236 62V88H182Z" fill="#96503f"/>' +
      '<path d="M186 108V84Q186 66 208 66Q231 66 231 86V108Z" fill="#fbfaf5"/><path d="M184 90H226Q230 90 230 98V110H172Q172 92 184 90Z" fill="#f0ece0"/><path d="M172 104H186V113H168Q168 106 172 104Z" fill="' + dk + '"/>' +
      '<g class="rms-gf"><circle cx="206" cy="52" r="13.5" fill="' + gf + '"/><path d="M193 54Q193 74 206 75 219 74 219 54 212 61 206 60 199 61 193 54Z" fill="#fff"/><path d="M192.500 49Q192 35 206 35 220 35 219.500 49 206 44 192.500 49Z" fill="#fff" stroke="#d8cdb6"/><path d="M198 51q2-2 4 0M208 51q2-2 4 0" stroke="#3a2a20" stroke-width="1.500" fill="none" stroke-linecap="round"/><path d="M202 60q4 3 8 0" stroke="#b05a48" stroke-width="1.600" fill="none" stroke-linecap="round"/></g>' +
      '<path d="M190 84Q178 88 170 80" stroke="#fbfaf5" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="169" cy="79" r="4.200" fill="' + gf + '"/>' +
      '<path d="M174 88H188V112H174ZM230 84H246V112H230Z" fill="#6a3125"/>' +
      // child on the rug
      '<path d="M98 112Q96 82 114 82 131 82 130 112Z" fill="#2f8f83"/><path d="M90 113Q92 101 114 102 136 101 139 113Z" fill="#335c81"/>' +
      '<circle cx="114" cy="69" r="13" fill="#f3cda8"/><path d="M101 68Q99 53 114 53 129 53 127 67 122 60 114 61 106 61 101 68Z" fill="#33241b"/><path d="M104 57Q106 50 114 50 122 50 124 57 114 53 104 57Z" fill="#fff"/><circle cx="114" cy="69" r="1.500" fill="#33241b"/><circle cx="121" cy="69" r="1.500" fill="#33241b"/><path d="M114 75q4 3 7 0" stroke="#b05a48" stroke-width="1.600" fill="none" stroke-linecap="round"/>' +
      '<path d="M122 92Q134 94 143 85" stroke="#2f8f83" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="144" cy="84" r="4" fill="#f3cda8"/><g transform="rotate(28 146 78)"><rect x="143.500" y="72" width="5" height="13" rx="2" fill="#444"/><rect x="141.500" y="62" width="9" height="13" rx="4.500" fill="#d62f2f"/></g>' +
      '<g class="rms-wv" fill="none" stroke="#d62f2f" stroke-width="2.200" stroke-linecap="round"><path d="M158 63q3 4 1 9"/><path d="M164 59q5 7 2 15"/></g>' +
      // the story
      '<g class="rms-st"><path d="M250 6H300Q312 6 312 18V38Q312 50 300 50H262L246 58 249 47Q240 45 240 36V18Q240 6 250 6Z" fill="#fff" stroke="#ecd3a8"/><g class="s1"><path d="M250 28 259 20 268 28V40H250Z" fill="#e07a5f"/><path d="M247 29 259 18 271 29" fill="none" stroke="#8a3d2a" stroke-width="2.500"/></g><g class="s2"><path d="M281 41V31" stroke="#7a5230" stroke-width="3"/><circle cx="281" cy="25" r="8.500" fill="#4a9d5f"/></g><path class="s3" d="M300 34q-7-5-5-9 2.500-4 5 0 2.500-4 5 0 2 4-5 9Z" fill="#d62f2f"/></g></svg>';
  }

  /* ------------------------------ recorder (also for other features: window.RMStory.recorder) ------------------------------ */
  function canRecord() { return !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function mimeOk() {
    var c = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < c.length; i++) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(c[i])) return c[i];
    return '';
  }
  /** opts: max (seconds), onTime(sec), onLevel(0..1), onEnd({blob, seconds, mime}) when it stops by itself (time is up, a call came in). */
  function recorder(opts) {
    opts = opts || {};
    var stream = null, mr = null, chunks = [], ms = 0, t0 = 0, tick = null, ac = null, an = null, buf = null, wake = null, mime = '', done = null, dead = false;
    function secs() { return (ms + (t0 ? Date.now() - t0 : 0)) / 1000; }
    function lock() { try { if (navigator.wakeLock && document.visibilityState === 'visible') navigator.wakeLock.request('screen').then(function (w) { if (dead) w.release(); else wake = w; }, function () { /* not allowed */ }); } catch (e) { /* old phone */ } }
    function clean() {
      dead = true; clearInterval(tick); t0 = 0;
      if (stream) stream.getTracks().forEach(function (t) { t.onended = null; t.stop(); });
      if (ac) try { ac.close(); } catch (e) { /* closed */ }
      if (wake) try { wake.release(); } catch (e2) { /* gone */ }
      stream = ac = wake = null;
    }
    function result() { return { blob: new Blob(chunks, { type: mime }), seconds: secs(), mime: mime }; }
    var me = {
      start: function () {
        if (!canRecord()) { var e0 = new Error('no recorder'); e0.name = 'NotSupportedError'; return Promise.reject(e0); }
        return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (s) {
          if (dead) { s.getTracks().forEach(function (t) { t.stop(); }); var e1 = new Error('closed'); e1.name = 'AbortError'; throw e1; } // the screen was closed while the phone was asking
          stream = s;
          var mt = mimeOk(), o = { audioBitsPerSecond: 32000 }; if (mt) o.mimeType = mt;
          try { mr = new MediaRecorder(s, o); } catch (e) { mr = new MediaRecorder(s); }
          mime = String(mr.mimeType || mt || 'audio/webm');
          mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
          mr.onstop = function () { var total = secs(); clean(); ms = total * 1000; var r = result(); if (done) done(r); else if (opts.onEnd) opts.onEnd(r); };
          s.getTracks().forEach(function (t) { t.onended = function () { if (mr && mr.state !== 'inactive') mr.stop(); }; }); // a phone call can take the mic away
          mr.start(1000); t0 = Date.now(); lock();
          try {
            var AC = window.AudioContext || window.webkitAudioContext;
            ac = new AC(); an = ac.createAnalyser(); an.fftSize = 512; buf = new Uint8Array(an.fftSize); ac.createMediaStreamSource(s).connect(an);
            if (ac.state === 'suspended') ac.resume();
          } catch (e) { an = null; }
          tick = setInterval(function () {
            var t = secs(); if (opts.onTime) opts.onTime(t);
            if (an && opts.onLevel && ac && ac.state === 'running') { an.getByteTimeDomainData(buf); var x = 0; for (var i = 0; i < buf.length; i++) { var d = (buf[i] - 128) / 128; x += d * d; } opts.onLevel(mr.state === 'recording' ? Math.min(1, Math.sqrt(x / buf.length) * 5) : 0); }
            if (opts.max && t >= opts.max && mr.state !== 'inactive') mr.stop();
          }, 120);
        });
      },
      canPause: function () { return !!(mr && mr.pause && mr.resume); },
      pause: function () { if (mr && mr.state === 'recording') { mr.pause(); ms += Date.now() - t0; t0 = 0; } },
      resume: function () { if (mr && mr.state === 'paused') { mr.resume(); t0 = Date.now(); lock(); } },
      stop: function () { return new Promise(function (ok) { if (!mr || mr.state === 'inactive') { ok(result()); return; } done = ok; mr.stop(); }); },
      /** What has been recorded so far, without stopping. */
      soFar: function () { return new Promise(function (ok) { if (mr && mr.state === 'recording') try { mr.requestData(); } catch (e) { /* not supported */ } setTimeout(function () { ok(result()); }, 60); }); },
      cancel: function () { if (mr) { mr.onstop = null; if (mr.state !== 'inactive') try { mr.stop(); } catch (e) { /* stopped */ } } clean(); chunks = []; },
      seconds: secs, state: function () { return mr ? mr.state : 'inactive'; }, relock: function () { if (mr && mr.state === 'recording') lock(); }
    };
    return me;
  }

  /* ------------------------------ microphone blocked: what to do ------------------------------ */
  var UA = navigator.userAgent || '';
  function isIos() { return /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1); }
  function inApp() { return /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Snapchat|\bLine\//i.test(UA) || (/iPhone|iPad|iPod/.test(UA) && !/Safari\//.test(UA)); }
  function baseUrl() { return location.origin + location.pathname; }
  function storyUrl() { return baseUrl() + '#story=1&l=' + (B().lang() || 'en'); }
  function chromeUrl() { return 'intent://' + location.host + location.pathname + '?go=story#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(baseUrl() + '?go=story') + ';end'; }
  function micHelpHtml(err) {
    var n = (err && err.name) || '', t, steps = [], btn = '';
    var li = function (a) { return a.map(function (x) { return '<li>' + esc(tr(x)) + '</li>'; }).join(''); };
    if (n === 'NotReadableError' || n === 'AbortError') { t = 'Another app is using the microphone'; steps = ['End the phone call or close the other app.', 'Then press "Try again".']; }
    else if (n === 'NotFoundError' || n === 'OverconstrainedError') { t = 'No microphone was found'; steps = ['Connect a microphone, or open this page on your phone.']; }
    else if (n === 'NotSupportedError') { t = 'This browser cannot record'; steps = isIos() ? ['Open this page in Safari.'] : ['Open this page in Chrome.']; }
    else if (inApp()) { t = 'The microphone is blocked in this app'; steps = isIos() ? ['Press "Copy the link".', 'Open Safari and paste it there.'] : ['Press "Open in Chrome".', 'When Chrome asks, tap "Allow".']; }
    else {
      t = 'The microphone is switched off for this page';
      steps = isIos() ? ['Tap the icon at the side of the web address.', 'Open "Website Settings", then set Microphone to "Allow".', 'Come back and press "Try again".']
        : ['Tap the icon to the left of the web address, at the top.', 'Open "Permissions", then switch on "Microphone".', 'Come back and press "Try again".'];
    }
    if ((inApp() || n === 'NotSupportedError') && !isIos() && /Android/.test(UA)) btn = '<a class="rms-b main" href="' + esc(chromeUrl()) + '">🌐 <span>' + esc(tr('Open in Chrome')) + '</span></a>';
    else if (inApp()) btn = '<button type="button" class="rms-b main" data-rms-copy>🔗 <span>' + esc(tr('Copy the link')) + '</span></button>';
    return '<div class="rms-help" role="alert"><b>🎤 ' + esc(tr(t)) + '</b><ol>' + li(steps) + '</ol>' + btn + '</div>';
  }

  /* ------------------------------ stories kept on this phone until they are sent ------------------------------ */
  var mem = {}; // private mode without IndexedDB: at least until the page closes
  function db() {
    return new Promise(function (ok, no) {
      if (!window.indexedDB) { no(new Error('none')); return; }
      var r = indexedDB.open('rm_story', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('d', { keyPath: 'id' }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; r.onblocked = function () { no(new Error('blocked')); };
    });
  }
  function tx(mode, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction('d', mode), q = fn(t.objectStore('d')); t.oncomplete = function () { d.close(); ok(q && q.result); }; t.onerror = t.onabort = function () { d.close(); no(t.error); }; }); }); }
  /** One write at a time: a slow early copy must never land on top of the finished story. */
  var chain = Promise.resolve();
  function keep(x) {
    mem[x.id] = x;
    chain = chain.then(function () {
      if (mem[x.id] !== x) return null; // sent, deleted or replaced by a newer copy meanwhile
      return new Response(x.blob).arrayBuffer().then(function (ab) { var o = {}; Object.keys(x).forEach(function (k) { if (k !== 'blob') o[k] = x[k]; }); o.ab = ab; return tx('readwrite', function (s) { return s.put(o); }); });
    }).catch(function () { /* phone storage full or private mode: kept in memory */ });
    return chain;
  }
  function drop(id) { delete mem[id]; Q.wait = Q.wait.filter(function (x) { return x.id !== id; }); chain = chain.then(function () { return tx('readwrite', function (s) { return s.delete(id); }); }).catch(function () { /* none */ }); return chain; }
  function waiting() {
    return tx('readonly', function (s) { return s.getAll(); }).catch(function () { return []; }).then(function (l) {
      var seen = {}, out = (l || []).map(function (o) { seen[o.id] = 1; var x = {}; Object.keys(o).forEach(function (k) { if (k !== 'ab') x[k] = o[k]; }); x.blob = new Blob([o.ab], { type: o.mime }); return x; });
      Object.keys(mem).forEach(function (k) { if (!seen[k]) out.push(mem[k]); });
      Q.wait = out.sort(function (a, b) { return a.at - b.at; });
      return Q.wait;
    });
  }

  /* ------------------------------ the screen ------------------------------ */
  function open(aboutId) {
    if (!B() || !B().ready()) return;
    var me = B().meId();
    B().openSheet('<div class="rms" id="rms"><div class="rms-main" id="rmsMain"></div><div class="rms-dock" id="rmsDock"></div></div>');
    reset(); Q.token++; Q.open = true; Q.sending = false; Q.find = Q.findFor = ''; Q.err = null; Q.tellerName = '';
    Q.about = aboutId && aboutId !== me && P(aboutId) ? aboutId : ''; Q.teller = Q.about ? me : '';
    Q.qs = pickQuestions(); Q.qi = 0;
    $('#sheet').classList.add('rms-on'); document.body.classList.add('rms-open');
    $('#sheetContent').onclick = click; $('#sheetContent').oninput = input; $('#sheetContent').onchange = change;
    S().sheetHook = closed;
    paint();
    if (B().voiceOn()) B().speak([Q.about ? 'Tell us a story' : 'Help your grandmother, grandfather, mother or father tell a story.', 'Sit beside them, press the red button and let them speak. Any language is fine.']);
    var tk = Q.token;
    waiting().then(function () { if (Q.open && tk === Q.token && Q.state === 'idle') paintMain(); });
    try { navigator.permissions.query({ name: 'microphone' }).then(function (p) { if (tk !== Q.token) return; Q.ask = p.state === 'prompt'; if (Q.open && Q.state === 'idle') paintDock(); }, function () { /* Safari, Firefox */ }); } catch (e) { /* old phone */ }
  }
  function reset() {
    if (Q.audio) { Q.audio.pause(); Q.audio = null; }
    if (Q.url) URL.revokeObjectURL(Q.url);
    Q.url = ''; Q.draft = null; Q.rec = null; Q.agree = ''; Q.marks = []; Q.state = 'idle'; Q.quiet = 0;
  }
  /** Closed or replaced by another sheet. Whatever was recorded stays on this phone. */
  function closed() {
    var r = Q.rec, st = Q.state;
    Q.open = false; Q.token++;
    $('#sheet').classList.remove('rms-on'); document.body.classList.remove('rms-open');
    $('#sheetContent').oninput = null; $('#sheetContent').onchange = null;
    if (/#story|[?&]go=story/.test(location.href)) history.replaceState(null, '', location.pathname);
    var saved = function () { B().toast(tr('The story is saved on this phone. Open "Tell a story" to send it.')); refreshCard(); };
    if (r && (st === 'rec' || st === 'pause')) { var d = Q.draft; r.stop().then(function (x) { if (x.blob.size) { finishDraft(d, x); keep(d).then(saved); } }); }
    else { if (r) r.cancel(); if (st === 'done' && Q.draft && !Q.sending) saved(); }
    var sending = Q.sending; reset(); Q.sending = sending;
  }
  function paint() { paintMain(); paintDock(); }

  function facesHtml(label) {
    var me = B().meId(), list = elders(), shown = {}, h = '';
    var face = function (id, name, sub) { shown[id] = 1; return '<button type="button" class="rms-f' + (Q.teller === id && !Q.tellerName ? ' on' : '') + '" data-rms-t="' + esc(id) + '" aria-pressed="' + (Q.teller === id) + '">' + av(id) + '<b class="no-tr">' + esc(name) + '</b><small class="no-tr">' + esc(sub) + '</small></button>'; };
    if (Q.teller && Q.teller !== me && !list.some(function (x) { return x.id === Q.teller; })) h += face(Q.teller, first(Q.teller), '✓');
    if (Q.tellerName) h += '<button type="button" class="rms-f on" data-rms-find="t"><span class="rms-av m">👤</span><b class="no-tr">' + esc(Q.tellerName.split(/\s+/)[0]) + '</b><small>✓</small></button>';
    list.forEach(function (x) { h += face(x.id, first(x.id), tr(x.rel)); });
    if (me) h += face(me, tr('Me'), tr('My own story'));
    h += '<button type="button" class="rms-f" data-rms-find="t"><span class="rms-av x">🔍</span><b>' + esc(tr('Someone else')) + '</b><small>&nbsp;</small></button>';
    return '<div class="rms-l">' + esc(tr(label)) + '</div><div class="rms-fs">' + h + '</div>' + (Q.findFor === 't' ? findHtml() : '');
  }
  function findHtml() { return '<div class="rms-find"><input id="rmsQ" type="search" autocomplete="off" placeholder="' + esc(tr('Type a name…')) + '" value="' + esc(Q.find) + '"><div id="rmsHits">' + hitsHtml() + '</div></div>'; }
  function hitsHtml() {
    var q = Q.find.trim(); if (!q) return '';
    var ids = B().findPeople(q).filter(function (id) { return Q.findFor !== 't' || !B().isDeceased(P(id)); }).slice(0, 5);
    return ids.map(function (id) { return '<button type="button" class="rms-hit" data-rms-pick="' + esc(id) + '">' + av(id) + '<b class="no-tr">' + esc(P(id).name) + '</b></button>'; }).join('') +
      (Q.findFor === 't' ? '<button type="button" class="rms-hit new" data-rms-name>＋ <span class="no-tr">' + esc(tf('Not in the list: use "{n}"', { n: q })) + '</span></button>' : ids.length ? '' : '<p class="small muted">' + esc(tr('Not in the tree? Just say the name in the story.')) + '</p>');
  }
  function questionHtml() {
    var q = Q.qs[Q.qi], live = Q.state === 'rec' || Q.state === 'pause';
    return '<div class="rms-q"><div class="rms-qt"><span>' + esc(tr(Q.about || Q.teller && Q.teller === B().meId() ? 'Think about this' : live ? 'Ask this next' : 'Ask them this')) + '</span><span class="no-tr">' + (Q.qi + 1) + ' / ' + Q.qs.length + '</span></div>' +
      '<div class="rms-qb"><i>' + q[1] + '</i><p>' + esc(tr(q[2])) + '</p></div>' +
      '<div class="rms-qn"><button type="button" data-rms-q="-1" aria-label="' + esc(tr('Previous question')) + '">‹</button>' +
      (!live && B().canSpeak() ? '<button type="button" class="say" data-rms-say>🔊 <span>' + esc(tr('Read it aloud')) + '</span></button>' : '<span class="say off">' + esc(tr('Or tell anything you like')) + '</span>') +
      '<button type="button" data-rms-q="1" aria-label="' + esc(tr('Next question')) + '">›</button></div></div>';
  }
  function whoHtml() { // visitors without a login: who should the admin call back?
    if (B().meId() || B().isAdmin()) return '';
    var s = B().savedSubmitter();
    return '<div class="rms-l">👤 ' + esc(tr('Your name and phone (so the admin can call you back)')) + '</div><input id="rmsName" autocomplete="name" placeholder="' + esc(tr('Your name')) + '" value="' + esc(s.name || '') + '"><input id="rmsPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="' + esc(tr('Phone number')) + '" value="' + esc(s.phone || '') + '">' +
      '<p class="small muted">🔒 ' + esc(tr('Your number will not be shown or shared with anyone without your permission.')) + '</p>';
  }
  function aboutHtml() {
    if (Q.about) return '<div class="rms-l">🏷️ ' + esc(tr('This story is about')) + '</div><div class="rms-about">' + av(Q.about) + '<b class="no-tr">' + esc(P(Q.about).name) + '</b><button type="button" class="rms-x" data-rms-noabout aria-label="' + esc(tr('Change')) + '">✕</button></div>';
    return Q.state === 'done' ? (Q.findFor === 'a' ? '<div class="rms-l">🏷️ ' + esc(tr('Who is this story about?')) + '</div>' + findHtml() : '<button type="button" class="rms-link" data-rms-find="a">🏷️ ' + esc(tr('Who is this story about?')) + ' <small>(' + esc(tr('optional')) + ')</small></button>') : '';
  }
  /** The speaker decides, in simple words, before the story is sent. */
  function agreeHtml() {
    var self = Q.teller && !Q.tellerName && Q.teller === B().meId(), n = Q.tellerName ? Q.tellerName.split(/\s+/)[0] : first(Q.teller);
    var b = function (v, ico, t, sub) { return '<button type="button" class="rms-ab' + (Q.agree === v ? ' on' : '') + '" data-rms-agree="' + v + '" aria-pressed="' + (Q.agree === v) + '"><i>' + ico + '</i><span><b>' + esc(tr(t)) + '</b><small>' + esc(tr(sub)) + '</small></span></button>'; };
    return '<div class="rms-ag" id="rmsAg"><div class="rms-l">' + (B().canSpeak() ? '<button type="button" class="rms-spk" data-rms-agsay aria-label="' + esc(tr('Read it aloud')) + '">🔊</button> ' : '') + '<span class="no-tr">' + esc(self ? tr('May your family listen to this story?') : n ? tf('Ask {n}: may the family listen to your story?', { n: n }) : tr('Ask the speaker: may the family listen to your story?')) + '</span></div>' +
      b('YES', '👍', 'Yes, the family can listen', 'The admin listens first. You can stop it any time.') + b('NO', '🔒', 'No, only the admin', 'Nobody else will hear it.') + '</div>';
  }
  function title() {
    if (Q.state === 'done') return tr('Listen, then send');
    if (Q.about) return tf('Tell us about {n}', { n: first(Q.about) });
    if (Q.teller && Q.teller === B().meId()) return tr('Tell us your story');
    var n = Q.tellerName ? Q.tellerName.split(/\s+/)[0] : first(Q.teller);
    return n ? tf('Help {n} tell a story', { n: n }) : tr('Help your elders tell their story');
  }
  /** The surprise scratch card for a father's or mother's story (rewards.js). */
  function cardNote(k) { return window.RMSpin && window.RMSpin.cardNote ? window.RMSpin.cardNote(k) : ''; }
  function paintMain() {
    var m = $('#rmsMain'); if (!m) return;
    var spk = B().canSpeak() ? '<button type="button" class="rms-spk" data-rms-voice aria-label="' + esc(tr('Voice on or off')) + '">' + (B().voiceOn() ? '🔊' : '🔇') + '</button>' : '';
    var hd = '<div class="rms-hd">' + (Q.teller || Q.about ? av(Q.about || Q.teller) : '<span class="rms-duo">👵👴</span>') + '<h2 class="no-tr">' + esc(title()) + '</h2>' + spk + '</div>';
    var h = hd;
    if (Q.state === 'sent') {
      h = '<div class="rms-ty"><div>🙏</div><h2>' + esc(tr('Thank you!')) + '</h2><p>' + esc(tr('Our admin will listen to your story and help add them to the tree.')) + '</p>' + cardNote('sent') +
        '<button type="button" class="rms-b" data-rms-share>📲 <span>' + esc(tr('Ask a relative to record a story too')) + '</span></button></div>';
    } else if (Q.state === 'done') {
      h += '<div class="rms-pl"><button type="button" data-rms-play aria-label="' + esc(tr('Listen')) + '">▶</button><div><div class="bar"><i id="rmsBar"></i></div><span class="no-tr" id="rmsPos">' + (Q.draft.secs ? '0:00 / ' + clock(Q.draft.secs) : '') + '</span></div></div>' +
        '<div class="rms-safe">✓ ' + esc(tr('Saved on this phone until it is sent.')) + '</div>' + facesHtml('Whose voice is this?') + agreeHtml() + aboutHtml() + whoHtml();
    } else {
      var live = Q.state === 'rec' || Q.state === 'pause';
      if (!live) h += listenHtml() + (window.RMShow ? window.RMShow.steps(Q.about ? [['press', 'Press the red button'], ['speak', 'Speak, any language']] : [['beside', 'Sit beside them'], ['press', 'Press the red button'], ['speak', 'They speak, any language']]) : /* RM_SHOW */ '<p class="rms-sub">' + esc(tr(Q.about ? 'Press the red button and speak, in any language.' : 'Sit beside them, press the red button and let them speak. Any language is fine.')) + '</p>') + cardNote('start') + waitHtml();
      if (Q.about) h += aboutHtml(); else if (!live) h += facesHtml('Whose story is it?');
      h += questionHtml();
      if (!live) h += '<p class="rms-lock">🔒 ' + esc(tr('The admin listens first. The family can hear it only if the speaker agrees.')) + '</p>';
    }
    m.innerHTML = h;
  }
  function waitHtml() {
    var w = Q.wait.filter(function (x) { return x.secs > 0 || x.file; }); if (!w.length) return '';
    var x = w[0], n = x.tellerName || (P(x.teller) ? P(x.teller).name : '');
    return '<div class="rms-wait"><b>📦 ' + esc(w.length > 1 ? tf('{n} stories are not sent yet', { n: w.length }) : tr('A story is not sent yet')) + '</b><small class="no-tr">' + esc([n, x.secs ? clock(x.secs) : '', new Date(x.at).toLocaleDateString()].filter(Boolean).join(' · ')) + '</small>' +
      '<button type="button" class="rms-b main" data-rms-wait="' + esc(x.id) + '">▶ <span>' + esc(tr('Listen and send')) + '</span></button></div>';
  }
  function fileLabel(txt, cls) { return '<label class="' + cls + '">' + txt + '<input type="file" accept="audio/*" capture hidden data-rms-file></label>'; }
  function paintDock() {
    var d = $('#rmsDock'); if (!d) return;
    var big = function (attr, cls, inner, label) { return '<button type="button" class="rms-mic ' + cls + '" ' + attr + ' aria-label="' + esc(tr(label)) + '">' + inner + '</button>'; };
    var h = '';
    if (Q.state === 'idle') {
      if (Q.err) h = micHelpHtml(Q.err) + '<div class="rms-row"><button type="button" class="rms-b" data-rms="start">🔄 <span>' + esc(tr('Try again')) + '</span></button>' + fileLabel('📁 <span>' + esc(tr("Use the phone's recorder")) + '</span>', 'rms-b') + '</div>';
      else if (!canRecord()) h = fileLabel(MIC, 'rms-mic') + '<div class="rms-cap">' + esc(tr('Record with your phone, then send')) + '</div>';
      else h = big('data-rms="start"', '', MIC, 'Start recording') + '<div class="rms-cap">' + esc(tr('Press and speak')) + (Q.ask ? '<small>' + esc(tr('If the phone asks, tap "Allow".')) + '</small>' : '') + '</div>';
    } else if (Q.state === 'asking') {
      h = big('disabled', 'dim', MIC, 'Start recording') + '<div class="rms-cap">' + esc(tr('Tap "Allow" to use the microphone')) + '</div>';
    } else if (Q.state === 'rec' || Q.state === 'pause') {
      var p = Q.state === 'pause';
      h = '<div class="rms-time no-tr"><i class="' + (p ? 'p' : '') + '"></i><span id="rmsTime">' + clock(Q.rec.seconds()) + '</span></div><div class="rms-cap" id="rmsHint">' + esc(tr(p ? 'Paused' : 'Recording. Let them speak…')) + '</div>' +
        '<div class="rms-row c">' + (Q.rec.canPause() ? '<button type="button" class="rms-b" data-rms="' + (p ? 'resume' : 'pause') + '">' + (p ? '⏺' : '⏸') + ' <span>' + esc(tr(p ? 'Continue' : 'Pause now')) + '</span></button>' : '') +
        big('data-rms="stop"', p ? 'rec p' : 'rec', '<b></b>', 'Finish') + '<button type="button" class="rms-b" data-rms="stop">✓ <span>' + esc(tr('Finish')) + '</span></button></div>';
    } else if (Q.state === 'done') {
      h = Q.sending ? '<div class="rms-cap"><span class="rms-spin"></span> ' + esc(tr('Sending your story…')) + '</div>'
        : '<div class="rms-row"><button type="button" class="rms-b" data-rms="again">🔄 <span>' + esc(tr('Record again')) + '</span></button><button type="button" class="rms-b main wide" data-rms="send">📤 <span>' + esc(tr('Send to the admin')) + '</span></button></div>';
    } else {
      h = '<div class="rms-row"><button type="button" class="rms-b" data-rms="more">🎙️ <span>' + esc(tr('Tell another story')) + '</span></button><button type="button" class="rms-b main" data-rms="close">✓ <span>' + esc(tr('Done')) + '</span></button></div>';
    }
    d.innerHTML = h;
  }

  /* ------------------------------ recording ------------------------------ */
  function newDraft() { return { id: 'st' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: Date.now(), secs: 0, mime: '', blob: null, teller: Q.teller, tellerName: Q.tellerName, about: Q.about, marks: [] }; }
  function finishDraft(d, r) { d.blob = r.blob; d.secs = Math.round(r.seconds); d.mime = r.blob.type; }
  function mark() { if (Q.draft && Q.rec) { var t = Math.floor(Q.rec.seconds()), m = Q.draft.marks, l = m[m.length - 1]; if (l && t - l[0] < 4) m.pop(); m.push([t, Q.qs[Q.qi][2]]); } } // quick skipping keeps only the last question
  function start() {
    B().hush(); if (Q.audio) Q.audio.pause();
    var tk = Q.token, d = newDraft(), quiet = 0, lastSave = 0, slow;
    var r = recorder({
      max: MAX,
      onTime: function (s) {
        if (tk !== Q.token) return;
        var e = $('#rmsTime'); if (e) e.textContent = clock(s) + (s > MAX - 60 ? ' / ' + clock(MAX) : '');
        if (s - lastSave > 15 && Q.state === 'rec') { lastSave = s; snapshot(); }
      },
      onLevel: function (v) {
        if (tk !== Q.token) return;
        var m = $('.rms-mic.rec'); if (m) m.style.setProperty('--lv', v.toFixed(2));
        if (Q.state !== 'rec') return;
        quiet = v < 0.02 ? quiet + 1 : 0;
        var h = $('#rmsHint'), txt = tr(quiet > 60 ? 'No sound. Hold the phone closer.' : 'Recording. Let them speak…'); if (h && h.textContent !== txt) { h.textContent = txt; h.classList.toggle('warn', quiet > 60); }
      },
      onEnd: function (x) { if (tk === Q.token) got(d, x); else if (x.blob.size) { finishDraft(d, x); keep(d); } }
    });
    Q.rec = r; Q.err = null;
    slow = setTimeout(function () { if (tk === Q.token && Q.rec === r && Q.state === 'idle') { Q.state = 'asking'; paintDock(); } }, 350); // the phone is showing its own question
    r.start().then(function () { clearTimeout(slow); Q.draft = d; Q.state = 'rec'; Q.ask = false; mark(); paint(); $('#rmsMain').scrollTop = 0; if (navigator.vibrate) try { navigator.vibrate(40); } catch (e) { /* none */ } })
      .catch(function (e) {
        clearTimeout(slow); r.cancel();
        if (tk !== Q.token) return;
        Q.rec = null; Q.state = 'idle'; Q.err = e; paintDock();
        if (B().voiceOn()) B().speak(['Allow the microphone to record your story.']);
      });
  }
  function snapshot() { var d = Q.draft, r = Q.rec; if (d && r) r.soFar().then(function (x) { if (r.state() !== 'inactive' && x.blob.size) { var c = Object.assign({}, d); finishDraft(c, x); keep(c); } }); }
  function got(d, x) {
    if (!x.blob.size) { reset(); B().toast(tr('Nothing was recorded. Please try again.'), true); paint(); return; }
    finishDraft(d, x); d.teller = Q.teller; d.tellerName = Q.tellerName; keep(d); showDraft(d);
  }
  function showDraft(d) {
    if (Q.audio) Q.audio.pause(); if (Q.url) URL.revokeObjectURL(Q.url);
    Q.rec = null; Q.draft = d; Q.state = 'done'; Q.agree = d.agree || ''; Q.teller = P(d.teller) ? d.teller : ''; Q.tellerName = d.tellerName || ''; Q.about = P(d.about) ? d.about : ''; Q.findFor = Q.find = '';
    Q.url = URL.createObjectURL(d.blob); Q.audio = new Audio(Q.url);
    Q.audio.ontimeupdate = function () { var b = $('#rmsBar'), a = Q.audio, len = d.secs || (a && isFinite(a.duration) ? a.duration : 0); if (!b || !a || !len) return; b.style.width = Math.min(100, a.currentTime / len * 100) + '%'; $('#rmsPos').textContent = clock(Math.min(a.currentTime, len)) + ' / ' + clock(len); };
    Q.audio.onplay = Q.audio.onpause = Q.audio.onended = function () { var p = $('[data-rms-play]'); if (p && Q.audio) p.textContent = Q.audio.paused || Q.audio.ended ? '▶' : '⏸'; };
    paint(); $('#rmsMain').scrollTop = 0;
    if (B().voiceOn()) B().speak(['Listen to your story. Press send when it is good.']);
  }
  function audioType(b, name) {
    var t = String(b.type || '').toLowerCase().split(';')[0], x = String(name || '').toLowerCase().split('.').pop();
    var e = { m4a: 'mp4', mp4: 'mp4', mp3: 'mpeg', aac: 'aac', ogg: 'ogg', opus: 'ogg', webm: 'webm', wav: 'wav', '3gp': '3gpp', '3gpp': '3gpp' };
    var k = { 'audio/x-m4a': 'mp4', 'audio/m4a': 'mp4', 'audio/mp3': 'mpeg', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/vnd.wave': 'wav', 'audio/opus': 'ogg', 'audio/x-aac': 'aac' }[t] || (t.match(/^(?:audio|video)\/(webm|ogg|mp4|mpeg|aac|wav|3gpp)$/) || [])[1] || (!t || t === 'application/octet-stream' ? e[x] : '');
    return k ? 'audio/' + k : '';
  }
  function gotFile(f) {
    if (!f) return;
    var t = audioType(f, f.name);
    if (!t) { B().toast(tr('This file is not a voice recording that we can use.'), true); return; }
    if (f.size > MAX_BYTES) { B().toast(tr('This recording is too big. Please keep it under 10 minutes.'), true); return; }
    var d = newDraft(); d.blob = f.slice(0, f.size, t); d.mime = t; d.file = 1; Q.err = null; keep(d); showDraft(d);
  }
  function send() {
    var d = Q.draft; if (!d || Q.sending) return;
    if (d.blob.size > MAX_BYTES) { B().toast(tr('This recording is too big. Please keep it under 10 minutes.'), true); return; }
    if (!Q.agree) { var ag = $('#rmsAg'); ag.classList.add('miss'); ag.scrollIntoView({ block: 'center', behavior: 'smooth' }); B().toast(tr('Please answer first: may the family listen?'), true); if (B().voiceOn()) B().say(['May your family listen to this story?']); return; }
    var nm = $('#rmsName'), ph = $('#rmsPhone'), me = B().meId(), s = B().savedSubmitter();
    var who = { name: (nm && nm.value.trim()) || s.name || '', phone: (ph && ph.value.trim()) || s.phone || '' };
    if (nm && (who.name || who.phone)) B().saveWho(who);
    d.teller = Q.teller; d.tellerName = Q.tellerName; d.about = Q.about; d.agree = Q.agree; keep(d);
    if (Q.audio) Q.audio.pause();
    Q.sending = true; paintDock(); var tk = Q.token;
    var fr = new FileReader();
    var fail = function (e) {
      Q.sending = false;
      var m = /Unknown action/.test(e.message) ? 'The admin has to update the website first (Apps Script).' : e.retry ? 'Not sent: the internet is weak. The story is safe on this phone, try again later.' : e.message;
      B().toast(tr(m), true); if (tk === Q.token) paintDock(); else refreshCard();
    };
    fr.onerror = function () { fail(new Error('The voice note could not be read. Please record again.')); };
    fr.onload = function () {
      var raw = String(fr.result), t = audioType(d.blob, '') || 'audio/webm';
      B().api('submitStory', { opId: d.id, audio_data: 'data:' + t + raw.slice(raw.indexOf(';base64,')), seconds: d.secs, about_id: d.about, from_id: me, from_name: me ? P(me).name : who.name, from_phone: who.phone,
        teller_id: d.teller, teller_name: d.tellerName, agree: d.agree, questions: JSON.stringify(d.marks.slice(0, 40)) })
        .then(function () { Q.sending = false; drop(d.id).then(refreshCard); if (window.RMSpin && window.RMSpin.cardSent) window.RMSpin.cardSent(); if (tk === Q.token) { reset(); Q.state = 'sent'; paint(); if (B().voiceOn()) B().speak(['Thank you!', 'Our admin will listen to your story and help add them to the tree.']); } else B().toast(tr('Your story was sent. Thank you!')); }, fail);
    };
    fr.readAsDataURL(d.blob);
  }

  /* ------------------------------ taps ------------------------------ */
  /** A recording is precious: the first tap only asks. */
  function sure(btn, text) { if (btn.dataset.sure) return true; btn.dataset.sure = 1; btn.classList.add('ask'); btn.innerHTML = '<span>' + esc(tr(text)) + '</span>'; setTimeout(function () { if (btn.isConnected && !Q.sending) paintDock(); }, 4000); return false; }
  function click(e) {
    var t = e.target.closest('button, a, label'); if (!t || !$('#rms')) return;
    var k = t.getAttribute('data-rms'), at = function (a) { return t.getAttribute('data-rms-' + a); }, has = function (a) { return t.hasAttribute('data-rms-' + a); };
    if (k === 'start') start();
    else if (k === 'pause') { Q.rec.pause(); Q.state = 'pause'; snapshotPaused(); paint(); }
    else if (k === 'resume') { Q.rec.resume(); Q.state = 'rec'; paint(); }
    else if (k === 'stop') { var d = Q.draft, tk = Q.token; t.disabled = true; Q.rec.stop().then(function (x) { if (tk === Q.token) got(d, x); }); }
    else if (k === 'again') { if (sure(t, 'Delete this story?')) { drop(Q.draft.id).then(refreshCard); reset(); paint(); } }
    else if (k === 'send') send();
    else if (k === 'more') open(Q.about);
    else if (k === 'close') B().closeSheet();
    else if (has('t')) { Q.teller = at('t'); Q.tellerName = ''; Q.findFor = ''; retell(); }
    else if (has('find')) { var f = at('find'); Q.findFor = Q.findFor === f ? '' : f; Q.find = ''; repaint(); var i = $('#rmsQ'); if (i) i.focus(); }
    else if (has('pick')) { if (Q.findFor === 'a') { Q.about = at('pick'); Q.findFor = ''; repaint(); } else { Q.teller = at('pick'); Q.tellerName = ''; Q.findFor = ''; retell(); } }
    else if (has('name')) { Q.tellerName = Q.find.trim().slice(0, 80); Q.teller = ''; Q.findFor = ''; retell(); }
    else if (has('noabout')) { Q.about = ''; Q.teller = Q.state === 'done' ? Q.teller : ''; retell(); }
    else if (has('agree')) { Q.agree = at('agree'); if (Q.draft) { Q.draft.agree = Q.agree; keep(Q.draft); } B().hush(); repaint(); }
    else if (has('agsay')) B().say(['May your family listen to this story?', 'Yes, the family can listen', 'No, only the admin']);
    else if (has('list')) openList('');
    else if (has('q')) { Q.qi = (Q.qi + +at('q') + Q.qs.length) % Q.qs.length; if (Q.state === 'rec' || Q.state === 'pause') mark(); var b = $('.rms-q'); b.outerHTML = questionHtml(); }
    else if (has('say')) B().say([Q.qs[Q.qi][2]]);
    else if (has('voice')) { B().toggleVoice(); t.textContent = B().voiceOn() ? '🔊' : '🔇'; }
    else if (has('play')) { if (!Q.audio) return; if (Q.audio.paused) { B().hush(); var pr = Q.audio.play(); if (pr) pr.catch(function () { B().toast(tr('This phone cannot play it, but you can still send it.'), true); }); } else Q.audio.pause(); }
    else if (has('wait')) { var x = Q.wait.filter(function (y) { return y.id === at('wait'); })[0]; if (x) showDraft(x); }
    else if (has('share')) B().waShare(tr('Sit with your grandparents or parents and record their story for our family tree. Open this link and press the red button:') + ' ' + storyUrl());
    else if (has('copy')) { var u = storyUrl(), ok = function () { B().toast(tr('Link copied. Open Safari and paste it there.')); }; if (navigator.clipboard) navigator.clipboard.writeText(u).then(ok, function () { window.prompt('', u); }); else window.prompt('', u); }
  }
  function snapshotPaused() { var d = Q.draft; Q.rec.soFar().then(function (x) { if (Q.draft === d && Q.state === 'pause' && x.blob.size) { var c = Object.assign({}, d); finishDraft(c, x); keep(c); } }); }
  function repaint() { var m = $('#rmsMain'), y = m.scrollTop, fs = $('.rms-fs'), x = fs ? fs.scrollLeft : 0; paintMain(); m.scrollTop = y; fs = $('.rms-fs'); if (fs) fs.scrollLeft = x; }
  function retell() { if (Q.draft && Q.state === 'done' && (Q.draft.teller !== Q.teller || Q.draft.tellerName !== Q.tellerName)) { Q.agree = Q.draft.agree = ''; Q.draft.teller = Q.teller; Q.draft.tellerName = Q.tellerName; keep(Q.draft); } if (Q.state !== 'done') { Q.qs = pickQuestions(); Q.qi = 0; } repaint(); }
  function input(e) { if (e.target.id === 'rmsQ') { Q.find = e.target.value; $('#rmsHits').innerHTML = hitsHtml(); } }
  function change(e) { if (e.target.hasAttribute && e.target.hasAttribute('data-rms-file')) gotFile(e.target.files && e.target.files[0]); }

  /* ------------------------------ Home card, floating mic, links ------------------------------ */
  function cardHtml() {
    if (!on()) return '';
    var who = next(), w = Q.wait.length;
    return '<div class="rms-cardw"><div class="rms-card" data-rms-open="' + (who ? esc(who.id) : '') + '" role="button" tabindex="0">' +
      scene() + '<div class="rms-cr">' + (who ? '<div class="rms-cf">' + av(who.id) + '</div>' : '') +
      '<div class="rms-ct"><b class="no-tr">' + esc(who ? tf('Help {n} tell a story', { n: first(who.id) }) : tr('Help your elders tell their story')) + '</b>' +
      '<small class="no-tr">' + esc(w ? tr('A story is not sent yet') : (who ? tr(who.rel) + ' · ' : '') + tr('Sit beside them and press the mic')) + '</small></div>' +
      '<span class="rms-cm">' + MIC + '</span></div></div>' + (B().meId() ? '<button type="button" class="rms-ce no-tr" data-rms-who>' + esc(tr('Ask someone else')) + ' ›</button>' : '') + cardNote('home') + listenHtml() + '</div>';
  }
  function refreshCard() { waiting().then(function () { if (on() && $('.rms-cardw')) { var c = $('.rms-cardw'), x = document.createElement('div'); x.innerHTML = cardHtml(); c.replaceWith(x.firstChild); } }); }
  function openFor(teller) { open(''); if (!Q.open) return; if (P(teller)) { Q.teller = teller; retell(); } }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-rms-who]')) { openWho(); return; } var c = e.target.closest && e.target.closest('[data-rms-open]'); if (c) openFor(c.getAttribute('data-rms-open')); });
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-rms-open]')) { e.preventDefault(); openFor(e.target.getAttribute('data-rms-open')); } });
  document.addEventListener('visibilitychange', function () { if (Q.state === 'rec' && Q.rec) { if (document.hidden) snapshot(); else Q.rec.relock(); } });
  /** The floating mic moves up when a card slides in over it, instead of disappearing behind it. */
  function fab() {
    var b = $('#stFab'); if (!b) return;
    if (!b.dataset.rms) { b.dataset.rms = 1; b.innerHTML = MIC + '<span>' + esc(tr('Tell a story')) + '</span>'; }
    var top = 1e9;
    ['.jn-nudge.in', '.rk-pop', '.sp-banner'].forEach(function (s) { Array.prototype.forEach.call(document.querySelectorAll(s), function (x) { var r = x.getBoundingClientRect(); if (r.height && r.left < 80) top = Math.min(top, window.innerHeight - x.offsetHeight - parseFloat(getComputedStyle(x).bottom || 0)); }); });
    b.style.bottom = top < 1e9 ? Math.round(window.innerHeight - top + 10) + 'px' : '';
  }
  setInterval(function () { try { if (!document.hidden) fab(); } catch (e) { /* page still starting */ } }, 600);
  /** Links: …#story=1 (shared on WhatsApp) and …?go=story (from "Open in Chrome"). */
  function fromLink(n) {
    if (!/#story\b|[?&]go=story\b/.test(location.href)) return;
    if (B() && B().ready() && B().lang() && !vis('#loading') && !vis('#sheet') && !(window.RMHome && window.RMHome.busy && window.RMHome.busy())) { if (on()) open(''); return; }
    if (n > 0) setTimeout(function () { fromLink(n - 1); }, 400);
  }

  /* ------------------------------ family stories: listen ------------------------------ */
  var L = { open: false, list: null, who: '', cur: '', audio: null, url: '', got: {}, load: '', pct: 0, err: '', token: 0 }, SEEN = 'rm_story_seen_v1';
  function fam() { var f = on() && S().data.famStories; return f && f.n ? f : null; }
  function seen() { try { return localStorage.getItem(SEEN) || ''; } catch (e) { return ''; } }
  /** "🎧 Family stories (3)": on the Home card and on top of the recording screen. Empty until the first story is open. */
  function listenHtml() {
    var f = fam(); if (!f) return '';
    return '<button type="button" class="rms-lis" data-rms-list>🎧 <span class="no-tr">' + esc(tf('Hear family stories ({n})', { n: f.n })) + '</span>' + (f.at > seen() ? '<b>' + esc(tr('New')) + '</b>' : '') + '<i>›</i></button>';
  }
  /** On a profile: stories told by or about this person. */
  function profile(id) {
    var f = fam(), n = f && f.p && f.p[id]; if (!n) return '';
    return '<button type="button" class="rms-lis pf" data-rms-list="' + esc(id) + '">🎧 <span class="no-tr">' + esc(tf("Hear {n}'s stories", { n: first(id) })) + ' (' + n + ')</span><i>›</i></button>';
  }
  function openList(who) {
    B().ensureMember(function () { // only relatives with a login can listen
      if (B().navAs) B().navAs('stories', function () { openList(who); }); B().openSheet('<div class="rms" id="rmsL"><div class="rms-main"><div class="rms-hd"><span class="rms-duo">🎧</span><h2>' + esc(tr('Family stories')) + '</h2></div><div id="rmsLs"></div></div></div>');
      L.open = true; L.token++; L.who = who || ''; L.cur = L.err = L.load = '';
      $('#sheet').classList.add('rms-on'); document.body.classList.add('rms-open');
      S().sheetHook = function () { L.open = false; L.token++; stopAudio(); L.got = {}; $('#sheet').classList.remove('rms-on'); document.body.classList.remove('rms-open'); };
      $('#sheetContent').onclick = listClick;
      paintList(); var tk = L.token, f = fam();
      B().socialApi('storyList', {}).then(function (r) {
        L.list = r.list || []; if (tk !== L.token) return;
        try { localStorage.setItem(SEEN, L.list.reduce(function (a, x) { return x.shared > a ? x.shared : a; }, (f && f.at) || '')); } catch (e) { /* private mode */ }
        paintList(); refreshCard();
      }).catch(function (e) { if (tk !== L.token) return; L.err = /Unknown action/.test(e.message) ? 'The admin has to update the website first (Apps Script).' : e.retry ? 'The internet is weak. Please try again.' : e.message; paintList(); });
    }, tr('Log in to hear the family stories.'));
  }
  function stopAudio() { if (L.audio) { L.audio.pause(); L.audio.onended = L.audio.onplay = L.audio.onpause = L.audio.ontimeupdate = null; L.audio = null; } if (L.url) URL.revokeObjectURL(L.url); L.url = ''; }
  function relOf(id) { var me = B().meId(), x = me && id !== me ? B().connectedOf(me).filter(function (y) { return y.id === id; })[0] : null; return x ? tr(x.rel) : id === me ? tr('Me') : ''; }
  function asked(x) { try { var m = JSON.parse(x.q || '[]'); return Array.isArray(m) ? m : []; } catch (e) { return []; } }
  function paintList() {
    var h = $('#rmsLs'); if (!h) return;
    if (L.err) { h.innerHTML = '<p class="rms-sub">' + esc(tr(L.err)) + '</p><button type="button" class="rms-b" data-rms-list="' + esc(L.who) + '">🔄 <span>' + esc(tr('Try again')) + '</span></button>'; return; }
    if (!L.list) { h.innerHTML = '<p class="rms-sub"><span class="rms-spin"></span> ' + esc(tr('Loading…')) + '</p>'; return; }
    var l = L.list.filter(function (x) { return !L.who || x.teller === L.who || x.about === L.who; });
    h.innerHTML = (L.who ? '<button type="button" class="rms-link" data-rms-all>‹ ' + esc(tr('All family stories')) + '</button>' : '') +
      (l.length ? l.map(itemHtml).join('') : '<p class="rms-sub">' + esc(tr('No stories here yet. Record the first one!')) + '</p>') +
      '<button type="button" class="rms-b red" data-rms-rec>🎙️ <span>' + esc(tr('Record a story')) + '</span></button>';
  }
  function itemHtml(x) {
    var n = P(x.teller) ? P(x.teller).name : x.tellerName || x.fromName || tr('A relative'), cur = L.cur === x.id, busy = L.load === x.id, m = cur ? asked(x) : [];
    var ab = P(x.about) && x.about !== x.teller ? tf('About {n}', { n: P(x.about).name }) : '';
    return '<div class="rms-it' + (cur ? ' on' : '') + '" data-sid="' + esc(x.id) + '"><div class="rms-ih">' + av(x.teller) + '<div class="no-tr"><b>' + esc(n) + '</b><small>' + esc([relOf(x.teller), ab, B().fmtDate ? B().fmtDate(x.at) : '', x.secs ? clock(x.secs) : ''].filter(Boolean).join(' · ')) + '</small></div>' +
      '<button type="button" class="rms-pb" data-rms-lplay aria-label="' + esc(tr('Listen')) + '">' + (busy ? '<span class="rms-spin w"></span>' : cur && L.audio && !L.audio.paused ? '⏸' : '▶') + '</button></div>' +
      (cur ? '<div class="rms-pl in"><div><div class="bar" data-rms-seek><i></i></div><span class="no-tr rms-ps">' + (busy ? esc(tr('Loading…')) + (L.pct ? ' ' + L.pct + '%' : '') : clock(L.audio ? L.audio.currentTime : 0) + (x.secs ? ' / ' + clock(x.secs) : '')) + '</span></div></div>' +
        (m.length && !busy ? '<div class="rms-ch">' + m.map(function (q) { return '<button type="button" class="no-tr" data-rms-at="' + (+q[0] || 0) + '"><i>' + clock(+q[0] || 0) + '</i> <span>' + esc(tr(String(q[1] || ''))) + '</span></button>'; }).join('') + '</div>' : '') +
        (x.mine ? '<button type="button" class="rms-link stop" data-rms-stop>🔒 ' + esc(tr('Stop sharing this story')) + '</button>' : '') : '') + '</div>';
  }
  function item(id) { return (L.list || []).filter(function (x) { return x.id === id; })[0]; }
  function redraw(id) { var e = document.querySelector('#rmsLs [data-sid="' + id + '"]'), x = item(id); if (!e || !x) return; var d = document.createElement('div'); d.innerHTML = itemHtml(x); e.replaceWith(d.firstChild); tickBar(); }
  function tickBar() {
    var a = L.audio, x = item(L.cur), e = $('.rms-it.on'); if (!a || !x || !e || L.load) return;
    var len = x.secs || (isFinite(a.duration) ? a.duration : 0); if (!len) return;
    $('.bar i', e).style.width = Math.min(100, a.currentTime / len * 100) + '%'; $('.rms-ps', e).textContent = clock(Math.min(a.currentTime, len)) + ' / ' + clock(len);
  }
  /** Pieces of audio through the server (never a Drive link); kept only while this screen is open, so "stop sharing" really stops it. */
  function fetchStory(x, tk) {
    if (L.got[x.id]) return Promise.resolve(L.got[x.id]);
    var bufs = [], mime = '';
    var next = function (n) {
      return B().socialApi('storyGet', { id: x.id, n: n }).then(function (r) {
        if (tk !== L.token) throw new Error('closed');
        var bin = atob(r.data), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        bufs.push(u); mime = r.mime;
        if (r.parts > 1) { L.pct = Math.round((n + 1) / r.parts * 100); redraw(x.id); }
        return n + 1 < r.parts ? next(n + 1) : (L.got[x.id] = new Blob(bufs, { type: mime }));
      });
    };
    return next(0);
  }
  function playItem(id, at) {
    var x = item(id), tk = L.token, old = L.cur; if (!x || L.load === id) return;
    B().hush();
    if (L.cur === id && L.audio) { if (at != null) seek(at); else if (!L.audio.paused) { L.audio.pause(); return; } go(); return; }
    stopAudio(); L.cur = id; L.load = id; L.pct = 0; if (old && old !== id) redraw(old); redraw(id);
    var same = function () { return tk === L.token && L.cur === id; };
    fetchStory(x, tk).then(function (b) {
      if (!same()) return;
      L.load = ''; L.url = URL.createObjectURL(b); L.audio = new Audio(L.url);
      L.audio.ontimeupdate = tickBar; L.audio.onplay = L.audio.onpause = L.audio.onended = function () { var p = $('.rms-it.on .rms-pb'); if (p && L.audio) p.textContent = L.audio.paused || L.audio.ended ? '▶' : '⏸'; };
      redraw(id); if (at) seek(at); go();
    }).catch(function (e) {
      if (!same()) { if (L.load === id) L.load = ''; return; }
      L.load = ''; L.cur = ''; redraw(id); B().toast(tr(e.retry ? 'The internet is weak. Please try again.' : e.message), true);
    });
    function go() {
      var a = L.audio, p = a.play(); if (p) p.catch(function (e) {
        if (a !== L.audio) return;
        B().toast(tr(e.name === 'NotAllowedError' ? 'Ready. Press ▶ to listen.' : 'This phone cannot play this recording.'), e.name !== 'NotAllowedError'); // some phones want a second tap after loading
      });
    }
    /** A recorded webm has no length written in it: phones can jump only after they have looked for its end once. */
    function seek(t) {
      var a = L.audio, set = function () { try { a.currentTime = t; } catch (e) { /* cannot jump */ } };
      if (isFinite(a.duration) && a.duration > 0) { set(); return; }
      var probe = function () { if (isFinite(a.duration)) { set(); return; } a.ondurationchange = function () { if (isFinite(a.duration)) { a.ondurationchange = null; set(); } }; try { a.currentTime = 1e7; } catch (e) { /* cannot jump */ } };
      if (a.readyState > 0) probe(); else a.onloadedmetadata = function () { a.onloadedmetadata = null; probe(); };
    }
  }
  function listClick(e) {
    var t = e.target.closest('button, .bar'); if (!t || !$('#rmsL')) return;
    var it = t.closest('[data-sid]'), id = it && it.getAttribute('data-sid'), has = function (a) { return t.hasAttribute('data-rms-' + a); };
    if (has('lplay')) playItem(id);
    else if (has('at')) playItem(id, +t.getAttribute('data-rms-at'));
    else if (has('seek')) { var r = t.getBoundingClientRect(), x = item(id); if (L.audio && x.secs) playItem(id, Math.max(0, (e.clientX - r.left) / r.width * x.secs)); }
    else if (has('all')) { L.who = ''; paintList(); }
    else if (has('rec')) open('');
    else if (has('stop')) {
      if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = tr('Stop sharing? Tap again'); return; }
      t.disabled = true;
      B().socialApi('storyStop', { id: id }).then(function () { stopAudio(); L.cur = ''; L.list = L.list.filter(function (y) { return y.id !== id; }); var f = fam(); if (f) f.n--; paintList(); refreshCard(); B().toast(tr('Stopped. The family cannot hear it any more.')); })
        .catch(function (e2) { t.disabled = false; B().toast(tr(e2.retry ? 'The internet is weak. Please try again.' : e2.message), true); });
    }
  }
  document.addEventListener('click', function (e) {
    var l = e.target.closest && e.target.closest('[data-rms-list]'); if (l && !l.closest('#rms')) { openList(l.getAttribute('data-rms-list')); return; }
    var a = e.target.closest && e.target.closest('[data-rms-adm]'); if (a) adminTap(a);
  });

  /* ------------------------------ admin: open a story to the family ------------------------------ */
  function adminShare(x) {
    if (x.agree === undefined && x.shared === undefined) return ''; // old Apps Script
    var b = function (k, t, cls) { return '<button type="button" class="btn small ' + (cls || '') + '" data-rms-adm="' + k + '">' + esc(tr(t)) + '</button>'; }, yes = x.agree === 'YES';
    return '<div class="rms-adm' + (yes && x.shared === 'YES' ? ' open' : '') + '" data-id="' + esc(x.id) + '"><div>' +
      (yes && x.shared === 'YES' ? '👪 ' + esc(tr('The family can hear this story.')) + '</div>' + b('stop', 'Stop sharing', 'light')
        : yes ? '👍 ' + esc(tr('The speaker agreed that the family may listen.')) + '</div>' + b('open', 'Let the family listen', 'ok')
        : x.agree === 'NO' ? '🔒 ' + esc(tr('The speaker said no. Only you can listen.')) + '</div>' + b('asked', 'I asked again: they agree', 'light')
        : '❔ ' + esc(tr('The speaker was not asked yet. Only you can listen.')) + '</div>' + b('asked', 'I asked them: they agree', 'light')) + '</div>';
  }
  function adminTap(t) {
    var box = t.closest('.rms-adm'), id = box.getAttribute('data-id'), k = t.getAttribute('data-rms-adm'), x = (S().stories || []).filter(function (y) { return y.id === id; })[0]; if (!x) return;
    if (k !== 'stop' && x.status === 'new') { B().toast(tr('Listen to the story first, then let the family hear it.'), true); return; }
    if (k === 'asked' && !t.dataset.sure) { t.dataset.sure = 1; t.textContent = tr('They said yes: open it to the family'); t.classList.remove('light'); t.classList.add('ok'); return; }
    t.disabled = true;
    B().api('storyShare', { id: id, on: k === 'stop' ? 0 : 1, asked: k === 'asked' ? 1 : 0 }).then(function (r) {
      x.agree = r.agree; x.shared = r.shared; var d = document.createElement('div'); d.innerHTML = adminShare(x); if (box.isConnected) box.replaceWith(d.firstChild);
      B().toast(tr(r.shared === 'YES' ? 'The family can hear it now.' : 'Stopped. The family cannot hear it any more.')); B().reload();
    }).catch(function (e) { t.disabled = false; B().toast(tr(/Unknown action/.test(e.message) ? 'Add Stories.gs to the Apps Script and deploy a New version first.' : e.message), true); });
  }

  /* ------------------------------ admin list: who tells it, and what was asked when ------------------------------ */
  function adminRow(x) {
    var t = P(x.teller_id), n = t ? t.name : x.teller_name, m = [];
    try { m = JSON.parse(x.questions || '[]'); } catch (e) { /* old story */ }
    return (n ? '<div class="small">🎤 <span>' + esc(tr('Told by')) + '</span> ' + (t ? '<button type="button" class="link no-tr" data-open="' + esc(t.id) + '">' + esc(n) + '</button>' : '<b class="no-tr">' + esc(n) + '</b>') + '</div>' : '') +
      (Array.isArray(m) && m.length ? '<details class="small"><summary>❓ ' + esc(tr('Questions asked')) + '</summary>' + m.map(function (q) { return '<div class="no-tr">' + clock(+q[0] || 0) + ' · ' + esc(tr(String(q[1] || ''))) + '</div>'; }).join('') + '</details>' : '') + adminShare(x) + (window.RMSpin && window.RMSpin.cardAdmin ? window.RMSpin.cardAdmin(x) : '');
  }

  /* ------------------------------ words: [Malayalam, Hindi, Kannada] ------------------------------ */
  var W = {
    "What were your father's and mother's names? What were they like?": ["നിങ്ങളുടെ മാതാപിതാക്കളുടെ പേര് എന്തായിരുന്നു? അവർ എങ്ങനെയുള്ളവരായിരുന്നു?", "आपके पिता और माता के नाम क्या थे? वे कैसे थे?", "ನಿಮ್ಮ ತಂದೆ ತಾಯಿಯ ಹೆಸರೇನು? ಅವರು ಹೇಗಿದ್ದರು?"],
    "How many brothers and sisters did you have? Tell us their names.": ["നിങ്ങൾക്ക് എത്ര സഹോദരങ്ങൾ ഉണ്ടായിരുന്നു? അവരുടെ പേരുകൾ പറയൂ.", "आपके कितने भाई-बहन थे? उनके नाम बताइए।", "ನಿಮಗೆ ಎಷ್ಟು ಜನ ಸಹೋದರ ಸಹೋದರಿಯರು? ಅವರ ಹೆಸರು ಹೇಳಿ."],
    "What was your childhood home like?": ["കുട്ടിക്കാലത്തെ വീട് എങ്ങനെയായിരുന്നു?", "आपके बचपन का घर कैसा था?", "ನಿಮ್ಮ ಬಾಲ್ಯದ ಮನೆ ಹೇಗಿತ್ತು?"],
    "Who were your grandparents? Where did they live?": ["നിങ്ങളുടെ മുത്തച്ഛനും മുത്തശ്ശിയും ആരായിരുന്നു? അവർ എവിടെയാണ് താമസിച്ചിരുന്നത്?", "आपके दादा-दादी और नाना-नानी कौन थे? वे कहाँ रहते थे?", "ನಿಮ್ಮ ಅಜ್ಜ ಅಜ್ಜಿ ಯಾರು? ಅವರು ಎಲ್ಲಿ ವಾಸಿಸುತ್ತಿದ್ದರು?"],
    "How did your wedding happen? Who came?": ["നിങ്ങളുടെ കല്യാണം എങ്ങനെയായിരുന്നു? ആരൊക്കെ വന്നു?", "आपकी शादी कैसे हुई? कौन-कौन आया था?", "ನಿಮ್ಮ ಮದುವೆ ಹೇಗೆ ನಡೆಯಿತು? ಯಾರೆಲ್ಲ ಬಂದಿದ್ದರು?"],
    "Tell us about your husband's or wife's family.": ["ഭർത്താവിന്റെ അല്ലെങ്കിൽ ഭാര്യയുടെ കുടുംബത്തെക്കുറിച്ച് പറയൂ.", "अपने पति या पत्नी के परिवार के बारे में बताइए।", "ನಿಮ್ಮ ಗಂಡ ಅಥವಾ ಹೆಂಡತಿಯ ಕುಟುಂಬದ ಬಗ್ಗೆ ಹೇಳಿ."],
    "How is our family connected to other families?": ["നമ്മുടെ കുടുംബം മറ്റു കുടുംബങ്ങളുമായി എങ്ങനെയാണ് ബന്ധപ്പെട്ടിരിക്കുന്നത്?", "हमारा परिवार दूसरे परिवारों से कैसे जुड़ा है?", "ನಮ್ಮ ಕುಟುಂಬ ಬೇರೆ ಕುಟುಂಬಗಳ ಜೊತೆ ಹೇಗೆ ಸಂಬಂಧ ಹೊಂದಿದೆ?"],
    "Where does our family name or house name come from?": ["നമ്മുടെ തറവാട്ടു പേര് എവിടെ നിന്നാണ് വന്നത്?", "हमारे परिवार या घर का नाम कहाँ से आया?", "ನಮ್ಮ ಮನೆತನದ ಹೆಸರು ಎಲ್ಲಿಂದ ಬಂತು?"],
    "What work did you do? How did you begin?": ["നിങ്ങൾ എന്ത് ജോലിയാണ് ചെയ്തിരുന്നത്? എങ്ങനെയാണ് തുടങ്ങിയത്?", "आप क्या काम करते थे? शुरुआत कैसे हुई?", "ನೀವು ಯಾವ ಕೆಲಸ ಮಾಡುತ್ತಿದ್ದಿರಿ? ಹೇಗೆ ಆರಂಭಿಸಿದಿರಿ?"],
    "How did you celebrate festivals when you were small?": ["ചെറുപ്പത്തിൽ ആഘോഷങ്ങൾ എങ്ങനെയായിരുന്നു?", "बचपन में आप त्योहार कैसे मनाते थे?", "ಚಿಕ್ಕವರಿದ್ದಾಗ ಹಬ್ಬಗಳನ್ನು ಹೇಗೆ ಆಚರಿಸುತ್ತಿದ್ದಿರಿ?"],
    "What is the funniest thing that happened in our family?": ["നമ്മുടെ കുടുംബത്തിൽ നടന്ന ഏറ്റവും രസകരമായ സംഭവം എന്താണ്?", "हमारे परिवार में सबसे मज़ेदार बात क्या हुई थी?", "ನಮ್ಮ ಕುಟುಂಬದಲ್ಲಿ ನಡೆದ ಅತ್ಯಂತ ತಮಾಷೆಯ ಘಟನೆ ಯಾವುದು?"],
    "Is there anyone we have forgotten in the family tree?": ["കുടുംബവൃക്ഷത്തിൽ നമ്മൾ വിട്ടുപോയ ആരെങ്കിലും ഉണ്ടോ?", "क्या परिवार के पेड़ में हम किसी को भूल गए हैं?", "ವಂಶವೃಕ್ಷದಲ್ಲಿ ನಾವು ಯಾರನ್ನಾದರೂ ಮರೆತಿದ್ದೇವೆಯೇ?"],
    "What would you like to tell your grandchildren?": ["പേരക്കുട്ടികളോട് എന്താണ് പറയാൻ ആഗ്രഹിക്കുന്നത്?", "आप अपने पोते-पोतियों और नाती-नातिनों से क्या कहना चाहेंगे?", "ನಿಮ್ಮ ಮೊಮ್ಮಕ್ಕಳಿಗೆ ಏನು ಹೇಳಲು ಇಷ್ಟಪಡುತ್ತೀರಿ?"],
    "What do you remember most about them?": ["അവരെക്കുറിച്ച് ഏറ്റവും കൂടുതൽ ഓർക്കുന്നത് എന്താണ്?", "उनके बारे में आपको सबसे ज़्यादा क्या याद है?", "ಅವರ ಬಗ್ಗೆ ನಿಮಗೆ ಹೆಚ್ಚು ನೆನಪಿರುವುದು ಏನು?"],
    "Who were their father and mother?": ["അവരുടെ അച്ഛനും അമ്മയും ആരാണ്?", "उनके पिता और माता कौन थे?", "ಅವರ ತಂದೆ ತಾಯಿ ಯಾರು?"],
    "Who were their husband or wife and children?": ["അവരുടെ ഭർത്താവ് അല്ലെങ്കിൽ ഭാര്യ, മക്കൾ ആരൊക്കെയാണ്?", "उनके पति या पत्नी और बच्चे कौन थे?", "ಅವರ ಗಂಡ ಅಥವಾ ಹೆಂಡತಿ ಮತ್ತು ಮಕ್ಕಳು ಯಾರು?"],
    "Where did they live, and what work did they do?": ["അവർ എവിടെയാണ് താമസിച്ചിരുന്നത്? എന്ത് ജോലിയാണ് ചെയ്തിരുന്നത്?", "वे कहाँ रहते थे और क्या काम करते थे?", "ಅವರು ಎಲ್ಲಿ ವಾಸಿಸುತ್ತಿದ್ದರು, ಯಾವ ಕೆಲಸ ಮಾಡುತ್ತಿದ್ದರು?"],
    "Tell us one thing they always said or did.": ["അവർ എപ്പോഴും പറയാറുള്ള അല്ലെങ്കിൽ ചെയ്യാറുള്ള ഒരു കാര്യം പറയൂ.", "कोई एक बात बताइए जो वे हमेशा कहते या करते थे।", "ಅವರು ಯಾವಾಗಲೂ ಹೇಳುತ್ತಿದ್ದ ಅಥವಾ ಮಾಡುತ್ತಿದ್ದ ಒಂದು ವಿಷಯ ಹೇಳಿ."],
    "Ask someone else": ["മറ്റൊരാളോട് ചോദിക്കാം", "किसी और से पूछें", "ಬೇರೆಯವರನ್ನು ಕೇಳಿ"],
    "Who can tell a story?": ["ആർക്കാണ് കഥ പറയാൻ കഴിയുക?", "कहानी कौन सुना सकता है?", "ಯಾರು ಕಥೆ ಹೇಳಬಹುದು?"],
    "Sit with any elder of the family and let them speak.": ["കുടുംബത്തിലെ ഒരു മുതിർന്ന ആളുടെ അടുത്തിരിക്കൂ, അവർ സംസാരിക്കട്ടെ.", "परिवार के किसी बड़े के पास बैठें और उन्हें बोलने दें।", "ಕುಟುಂಬದ ಹಿರಿಯರ ಪಕ್ಕ ಕುಳಿತು ಅವರು ಮಾತನಾಡಲು ಬಿಡಿ."],
    "We are not sure about these relatives": ["ഇവരെക്കുറിച്ച് ഞങ്ങൾക്ക് ഉറപ്പില്ല", "इन रिश्तेदारों के बारे में हमें पक्का नहीं पता", "ಈ ಸಂಬಂಧಿಕರ ಬಗ್ಗೆ ನಮಗೆ ಖಚಿತವಿಲ್ಲ"],
    "With us": ["നമ്മോടൊപ്പമുണ്ട്", "हमारे साथ हैं", "ನಮ್ಮೊಂದಿಗಿದ್ದಾರೆ"],
    "Is someone here no longer with us?": ["ഇവരിൽ ആരെങ്കിലും മരണപ്പെട്ടിട്ടുണ്ടോ?", "क्या इनमें से कोई अब हमारे बीच नहीं हैं?", "ಇವರಲ್ಲಿ ಯಾರಾದರೂ ಈಗ ನಮ್ಮೊಂದಿಗಿಲ್ಲವೇ?"],
    "Has {n} passed away?": ["{n} മരണപ്പെട്ടോ?", "क्या {n} का निधन हो गया है?", "{n} ನಿಧನರಾಗಿದ್ದಾರೆಯೇ?"],
    "Yes, passed away": ["അതെ, മരണപ്പെട്ടു", "हाँ, निधन हो गया", "ಹೌದು, ನಿಧನರಾಗಿದ್ದಾರೆ"],
    "Back to the list": ["പട്ടികയിലേക്ക് മടങ്ങാം", "सूची पर वापस", "ಪಟ್ಟಿಗೆ ಹಿಂತಿರುಗಿ"],
    "Thank you for telling us. We will not ask this again.": ["അറിയിച്ചതിന് നന്ദി. ഇനി ഇത് ചോദിക്കില്ല.", "बताने के लिए धन्यवाद। हम यह दोबारा नहीं पूछेंगे।", "ತಿಳಿಸಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ. ಇದನ್ನು ಮತ್ತೆ ಕೇಳುವುದಿಲ್ಲ."],
    "Help your elders tell their story": ["വീട്ടിലെ മുതിർന്നവരുടെ കഥ കേൾക്കാം", "अपने बड़ों को उनकी कहानी सुनाने में मदद करें", "ನಿಮ್ಮ ಹಿರಿಯರಿಗೆ ಅವರ ಕಥೆ ಹೇಳಲು ಸಹಾಯ ಮಾಡಿ"],
    "Help {n} tell a story": ["{n} ഒരു കഥ പറയട്ടെ", "{n} को कहानी सुनाने में मदद करें", "{n} ಅವರಿಗೆ ಕಥೆ ಹೇಳಲು ಸಹಾಯ ಮಾಡಿ"],
    "Help your grandmother, grandfather, mother or father tell a story.": ["മുത്തശ്ശിയോ മുത്തച്ഛനോ അമ്മയോ അച്ഛനോ ഒരു കഥ പറയട്ടെ.", "अपनी दादी, नानी, दादा, नाना, माँ या पिता को कहानी सुनाने में मदद करें।", "ನಿಮ್ಮ ಅಜ್ಜಿ, ಅಜ್ಜ, ತಾಯಿ ಅಥವಾ ತಂದೆಗೆ ಕಥೆ ಹೇಳಲು ಸಹಾಯ ಮಾಡಿ."],
    "Tell us about {n}": ["{n}: ഓർമ്മകൾ പറയൂ", "{n} के बारे में बताइए", "{n} ಅವರ ಬಗ್ಗೆ ಹೇಳಿ"],
    "Tell us your story": ["നിങ്ങളുടെ കഥ പറയൂ", "अपनी कहानी सुनाइए", "ನಿಮ್ಮ ಕಥೆ ಹೇಳಿ"],
    "Listen, then send": ["കേട്ടു നോക്കി അയയ്ക്കൂ", "सुनें, फिर भेजें", "ಕೇಳಿ, ನಂತರ ಕಳುಹಿಸಿ"],
    "Sit beside them, press the red button and let them speak. Any language is fine.": ["അടുത്തിരുന്ന് ചുവന്ന ബട്ടൺ അമർത്തൂ, അവർ സംസാരിക്കട്ടെ. ഏത് ഭാഷയും ആകാം.", "उनके पास बैठें, लाल बटन दबाएँ और उन्हें बोलने दें। कोई भी भाषा चलेगी।", "ಅವರ ಪಕ್ಕ ಕುಳಿತು ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ, ಅವರು ಮಾತನಾಡಲಿ. ಯಾವ ಭಾಷೆಯಾದರೂ ಸರಿ."],
    "Press the red button and speak, in any language.": ["ചുവന്ന ബട്ടൺ അമർത്തി സംസാരിക്കൂ, ഏത് ഭാഷയിലും.", "लाल बटन दबाएँ और किसी भी भाषा में बोलें।", "ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ ಯಾವ ಭಾಷೆಯಲ್ಲಾದರೂ ಮಾತನಾಡಿ."],
    "Sit beside them and press the mic": ["അടുത്തിരുന്ന് മൈക്ക് അമർത്തൂ", "उनके पास बैठें और माइक दबाएँ", "ಅವರ ಪಕ್ಕ ಕುಳಿತು ಮೈಕ್ ಒತ್ತಿ"],
    "Whose story is it?": ["ആരുടെ കഥയാണ്?", "यह किसकी कहानी है?", "ಇದು ಯಾರ ಕಥೆ?"],
    "Whose voice is this?": ["ഇത് ആരുടെ ശബ്ദമാണ്?", "यह किसकी आवाज़ है?", "ಇದು ಯಾರ ಧ್ವನಿ?"],
    "Me": ["ഞാൻ", "मैं", "ನಾನು"],
    "My own story": ["എന്റെ കഥ", "मेरी कहानी", "ನನ್ನ ಕಥೆ"],
    "Someone else": ["മറ്റൊരാൾ", "कोई और", "ಬೇರೆಯವರು"],
    "Not in the list: use \"{n}\"": ["ലിസ്റ്റിൽ ഇല്ല: \"{n}\" എന്ന് ചേർക്കൂ", "सूची में नहीं: \"{n}\" लिखें", "ಪಟ್ಟಿಯಲ್ಲಿಲ್ಲ: \"{n}\" ಬಳಸಿ"],
    "Not in the tree? Just say the name in the story.": ["ലിസ്റ്റിൽ ഇല്ലേ? കഥയിൽ പേര് പറഞ്ഞാൽ മതി.", "पेड़ में नहीं हैं? कहानी में नाम बोल दें।", "ವೃಕ್ಷದಲ್ಲಿ ಇಲ್ಲವೇ? ಕಥೆಯಲ್ಲಿ ಹೆಸರು ಹೇಳಿ."],
    "Ask them this": ["ഇത് ചോദിക്കൂ", "उनसे यह पूछें", "ಇದನ್ನು ಕೇಳಿ"],
    "Ask this next": ["ഇനി ഇത് ചോദിക്കൂ", "अब यह पूछें", "ಮುಂದೆ ಇದನ್ನು ಕೇಳಿ"],
    "Read it aloud": ["ഉറക്കെ വായിക്കൂ", "ज़ोर से पढ़ें", "ಗಟ್ಟಿಯಾಗಿ ಓದಿ"],
    "Or tell anything you like": ["അല്ലെങ്കിൽ ഇഷ്ടമുള്ളത് പറയാം", "या जो मन करे बताइए", "ಅಥವಾ ಇಷ್ಟವಾದದ್ದು ಹೇಳಿ"],
    "Previous question": ["മുമ്പത്തെ ചോദ്യം", "पिछला सवाल", "ಹಿಂದಿನ ಪ್ರಶ್ನೆ"],
    "Next question": ["അടുത്ത ചോദ്യം", "अगला सवाल", "ಮುಂದಿನ ಪ್ರಶ್ನೆ"],
    "Saved on this phone until it is sent.": ["അയയ്ക്കുന്നതുവരെ ഈ ഫോണിൽ സൂക്ഷിച്ചിട്ടുണ്ട്.", "भेजे जाने तक इस फ़ोन में सुरक्षित है।", "ಕಳುಹಿಸುವವರೆಗೆ ಈ ಫೋನಿನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ."],
    "The story is saved on this phone. Open \"Tell a story\" to send it.": ["കഥ ഈ ഫോണിൽ സൂക്ഷിച്ചു. അയയ്ക്കാൻ \"ഒരു കഥ പറയുക\" തുറക്കൂ.", "कहानी इस फ़ोन में सुरक्षित है। भेजने के लिए \"कहानी सुनाएँ\" खोलें।", "ಕಥೆ ಈ ಫೋನಿನಲ್ಲಿ ಉಳಿದಿದೆ. ಕಳುಹಿಸಲು \"ಕಥೆ ಹೇಳಿ\" ತೆರೆಯಿರಿ."],
    "A story is not sent yet": ["ഒരു കഥ ഇനിയും അയച്ചിട്ടില്ല", "एक कहानी अभी भेजी नहीं गई", "ಒಂದು ಕಥೆ ಇನ್ನೂ ಕಳುಹಿಸಿಲ್ಲ"],
    "{n} stories are not sent yet": ["{n} കഥകൾ ഇനിയും അയച്ചിട്ടില്ല", "{n} कहानियाँ अभी भेजी नहीं गईं", "{n} ಕಥೆಗಳು ಇನ್ನೂ ಕಳುಹಿಸಿಲ್ಲ"],
    "Listen and send": ["കേട്ട് അയയ്ക്കൂ", "सुनें और भेजें", "ಕೇಳಿ ಕಳುಹಿಸಿ"],
    "If the phone asks, tap \"Allow\".": ["ഫോൺ ചോദിച്ചാൽ \"Allow\" അമർത്തൂ.", "फ़ोन पूछे तो \"Allow\" दबाएँ।", "ಫೋನ್ ಕೇಳಿದರೆ \"Allow\" ಒತ್ತಿ."],
    "Tap \"Allow\" to use the microphone": ["മൈക്ക് ഉപയോഗിക്കാൻ \"Allow\" അമർത്തൂ", "माइक के लिए \"Allow\" दबाएँ", "ಮೈಕ್ ಬಳಸಲು \"Allow\" ಒತ್ತಿ"],
    "Recording. Let them speak…": ["റെക്കോർഡ് ചെയ്യുന്നു. സംസാരിക്കട്ടെ…", "रिकॉर्ड हो रहा है। उन्हें बोलने दें…", "ರೆಕಾರ್ಡ್ ಆಗುತ್ತಿದೆ. ಅವರು ಮಾತನಾಡಲಿ…"],
    "No sound. Hold the phone closer.": ["ശബ്ദം കേൾക്കുന്നില്ല. ഫോൺ അടുത്തു പിടിക്കൂ.", "आवाज़ नहीं आ रही। फ़ोन पास रखें।", "ಧ್ವನಿ ಕೇಳುತ್ತಿಲ್ಲ. ಫೋನ್ ಹತ್ತಿರ ಹಿಡಿಯಿರಿ."],
    "Paused": ["നിർത്തി വെച്ചു", "रुका हुआ", "ವಿರಾಮ"],
    "Pause now": ["ഇടവേള", "थोड़ा रुकें", "ವಿರಾಮ"],
    "Continue": ["തുടരൂ", "जारी रखें", "ಮುಂದುವರಿಸಿ"],
    "Finish": ["കഴിഞ്ഞു", "पूरा हुआ", "ಮುಗಿಯಿತು"],
    "Think about this": ["ഇത് ഓർത്തു പറയൂ", "यह याद करके बताइए", "ಇದನ್ನು ನೆನಪಿಸಿಕೊಂಡು ಹೇಳಿ"],
    "Try again": ["വീണ്ടും ശ്രമിക്കൂ", "फिर कोशिश करें", "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ"],
    "Use the phone's recorder": ["ഫോണിലെ റെക്കോർഡർ ഉപയോഗിക്കൂ", "फ़ोन का रिकॉर्डर इस्तेमाल करें", "ಫೋನಿನ ರೆಕಾರ್ಡರ್ ಬಳಸಿ"],
    "Delete this story?": ["ഈ കഥ കളയണോ?", "यह कहानी हटाएँ?", "ಈ ಕಥೆ ಅಳಿಸಬೇಕೇ?"],
    "Ask a relative to record a story too": ["ഒരു ബന്ധുവിനോടും കഥ പറയാൻ പറയൂ", "किसी रिश्तेदार से भी कहानी रिकॉर्ड करने को कहें", "ಇನ್ನೊಬ್ಬ ಸಂಬಂಧಿಗೂ ಕಥೆ ಹೇಳಲು ತಿಳಿಸಿ"],
    "Sit with your grandparents or parents and record their story for our family tree. Open this link and press the red button:": ["മുത്തശ്ശീമുത്തച്ഛന്മാരുടെയോ മാതാപിതാക്കളുടെയോ അടുത്തിരുന്ന് അവരുടെ കഥ നമ്മുടെ കുടുംബവൃക്ഷത്തിനായി റെക്കോർഡ് ചെയ്യൂ. ഈ ലിങ്ക് തുറന്ന് ചുവന്ന ബട്ടൺ അമർത്തൂ:", "अपने दादा-दादी, नाना-नानी या माता-पिता के पास बैठकर हमारे परिवार के पेड़ के लिए उनकी कहानी रिकॉर्ड करें। यह लिंक खोलें और लाल बटन दबाएँ:", "ನಿಮ್ಮ ಅಜ್ಜ ಅಜ್ಜಿ ಅಥವಾ ತಂದೆ ತಾಯಿಯ ಜೊತೆ ಕುಳಿತು ನಮ್ಮ ವಂಶವೃಕ್ಷಕ್ಕಾಗಿ ಅವರ ಕಥೆ ರೆಕಾರ್ಡ್ ಮಾಡಿ. ಈ ಲಿಂಕ್ ತೆರೆದು ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ:"],
    "Another app is using the microphone": ["മറ്റൊരു ആപ്പ് മൈക്ക് ഉപയോഗിക്കുന്നു", "कोई दूसरा ऐप माइक इस्तेमाल कर रहा है", "ಬೇರೆ ಆ್ಯಪ್ ಮೈಕ್ ಬಳಸುತ್ತಿದೆ"],
    "End the phone call or close the other app.": ["ഫോൺ കോൾ അവസാനിപ്പിക്കുക, അല്ലെങ്കിൽ മറ്റേ ആപ്പ് അടയ്ക്കുക.", "फ़ोन कॉल ख़त्म करें या दूसरा ऐप बंद करें।", "ಫೋನ್ ಕರೆ ಮುಗಿಸಿ ಅಥವಾ ಬೇರೆ ಆ್ಯಪ್ ಮುಚ್ಚಿ."],
    "Then press \"Try again\".": ["പിന്നെ \"വീണ്ടും ശ്രമിക്കൂ\" അമർത്തൂ.", "फिर \"फिर कोशिश करें\" दबाएँ।", "ನಂತರ \"ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ\" ಒತ್ತಿ."],
    "No microphone was found": ["മൈക്ക് കണ്ടെത്തിയില്ല", "माइक नहीं मिला", "ಮೈಕ್ ಸಿಗಲಿಲ್ಲ"],
    "Connect a microphone, or open this page on your phone.": ["മൈക്ക് ഘടിപ്പിക്കുക, അല്ലെങ്കിൽ ഈ പേജ് ഫോണിൽ തുറക്കുക.", "माइक लगाएँ या यह पेज फ़ोन पर खोलें।", "ಮೈಕ್ ಜೋಡಿಸಿ ಅಥವಾ ಈ ಪುಟವನ್ನು ಫೋನಿನಲ್ಲಿ ತೆರೆಯಿರಿ."],
    "This browser cannot record": ["ഈ ബ്രൗസറിൽ റെക്കോർഡ് ചെയ്യാനാകില്ല", "यह ब्राउज़र रिकॉर्ड नहीं कर सकता", "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ರೆಕಾರ್ಡ್ ಆಗುವುದಿಲ್ಲ"],
    "Open this page in Safari.": ["ഈ പേജ് Safari-യിൽ തുറക്കുക.", "यह पेज Safari में खोलें।", "ಈ ಪುಟವನ್ನು Safari ಯಲ್ಲಿ ತೆರೆಯಿರಿ."],
    "Open this page in Chrome.": ["ഈ പേജ് Chrome-ൽ തുറക്കുക.", "यह पेज Chrome में खोलें।", "ಈ ಪುಟವನ್ನು Chrome ನಲ್ಲಿ ತೆರೆಯಿರಿ."],
    "The microphone is blocked in this app": ["ഈ ആപ്പിൽ മൈക്ക് തടഞ്ഞിരിക്കുന്നു", "इस ऐप में माइक बंद है", "ಈ ಆ್ಯಪ್‌ನಲ್ಲಿ ಮೈಕ್ ತಡೆಯಲಾಗಿದೆ"],
    "Press \"Open in Chrome\".": ["\"Chrome-ൽ തുറക്കൂ\" അമർത്തൂ.", "\"Chrome में खोलें\" दबाएँ।", "\"Chrome ನಲ್ಲಿ ತೆರೆಯಿರಿ\" ಒತ್ತಿ."],
    "When Chrome asks, tap \"Allow\".": ["Chrome ചോദിക്കുമ്പോൾ \"Allow\" അമർത്തൂ.", "Chrome पूछे तो \"Allow\" दबाएँ।", "Chrome ಕೇಳಿದಾಗ \"Allow\" ಒತ್ತಿ."],
    "Press \"Copy the link\".": ["\"ലിങ്ക് കോപ്പി ചെയ്യൂ\" അമർത്തൂ.", "\"लिंक कॉपी करें\" दबाएँ।", "\"ಲಿಂಕ್ ಕಾಪಿ ಮಾಡಿ\" ಒತ್ತಿ."],
    "Open Safari and paste it there.": ["Safari തുറന്ന് അവിടെ പേസ്റ്റ് ചെയ്യൂ.", "Safari खोलें और वहाँ पेस्ट करें।", "Safari ತೆರೆದು ಅಲ್ಲಿ ಪೇಸ್ಟ್ ಮಾಡಿ."],
    "The microphone is switched off for this page": ["ഈ പേജിന് മൈക്ക് ഓഫാണ്", "इस पेज के लिए माइक बंद है", "ಈ ಪುಟಕ್ಕೆ ಮೈಕ್ ಆಫ್ ಆಗಿದೆ"],
    "Tap the icon at the side of the web address.": ["വെബ് വിലാസത്തിന്റെ വശത്തുള്ള ഐക്കൺ അമർത്തൂ.", "वेब पते के बगल वाला आइकन दबाएँ।", "ವೆಬ್ ವಿಳಾಸದ ಪಕ್ಕದ ಐಕಾನ್ ಒತ್ತಿ."],
    "Open \"Website Settings\", then set Microphone to \"Allow\".": ["\"Website Settings\" തുറന്ന് Microphone \"Allow\" ആക്കൂ.", "\"Website Settings\" खोलें और Microphone को \"Allow\" करें।", "\"Website Settings\" ತೆರೆದು Microphone ಅನ್ನು \"Allow\" ಮಾಡಿ."],
    "Come back and press \"Try again\".": ["തിരികെ വന്ന് \"വീണ്ടും ശ്രമിക്കൂ\" അമർത്തൂ.", "वापस आकर \"फिर कोशिश करें\" दबाएँ।", "ಮರಳಿ ಬಂದು \"ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ\" ಒತ್ತಿ."],
    "Tap the icon to the left of the web address, at the top.": ["മുകളിൽ വെബ് വിലാസത്തിന്റെ ഇടതുവശത്തുള്ള ഐക്കൺ അമർത്തൂ.", "ऊपर वेब पते के बाईं ओर वाला आइकन दबाएँ।", "ಮೇಲೆ ವೆಬ್ ವಿಳಾಸದ ಎಡಕ್ಕಿರುವ ಐಕಾನ್ ಒತ್ತಿ."],
    "Open \"Permissions\", then switch on \"Microphone\".": ["\"Permissions\" തുറന്ന് \"Microphone\" ഓണാക്കൂ.", "\"Permissions\" खोलें और \"Microphone\" चालू करें।", "\"Permissions\" ತೆರೆದು \"Microphone\" ಆನ್ ಮಾಡಿ."],
    "Open in Chrome": ["Chrome-ൽ തുറക്കൂ", "Chrome में खोलें", "Chrome ನಲ್ಲಿ ತೆರೆಯಿರಿ"],
    "Copy the link": ["ലിങ്ക് കോപ്പി ചെയ്യൂ", "लिंक कॉपी करें", "ಲಿಂಕ್ ಕಾಪಿ ಮಾಡಿ"],
    "Link copied. Open Safari and paste it there.": ["ലിങ്ക് കോപ്പി ചെയ്തു. Safari തുറന്ന് പേസ്റ്റ് ചെയ്യൂ.", "लिंक कॉपी हुआ। Safari खोलकर पेस्ट करें।", "ಲಿಂಕ್ ಕಾಪಿ ಆಗಿದೆ. Safari ತೆರೆದು ಪೇಸ್ಟ್ ಮಾಡಿ."],
    "This file is not a voice recording that we can use.": ["ഈ ഫയൽ ഉപയോഗിക്കാവുന്ന ശബ്ദ റെക്കോർഡിംഗ് അല്ല.", "यह फ़ाइल काम आने वाली आवाज़ रिकॉर्डिंग नहीं है।", "ಈ ಫೈಲ್ ಬಳಸಬಹುದಾದ ಧ್ವನಿ ರೆಕಾರ್ಡಿಂಗ್ ಅಲ್ಲ."],
    "This recording is too big. Please keep it under 10 minutes.": ["ഈ റെക്കോർഡിംഗ് വലുതാണ്. 10 മിനിറ്റിൽ താഴെയാക്കൂ.", "यह रिकॉर्डिंग बहुत बड़ी है। 10 मिनट से कम रखें।", "ಈ ರೆಕಾರ್ಡಿಂಗ್ ತುಂಬಾ ದೊಡ್ಡದು. 10 ನಿಮಿಷಕ್ಕಿಂತ ಕಡಿಮೆ ಇರಲಿ."],
    "Not sent: the internet is weak. The story is safe on this phone, try again later.": ["അയച്ചില്ല: ഇന്റർനെറ്റ് ദുർബലമാണ്. കഥ ഈ ഫോണിൽ സുരക്ഷിതമാണ്, പിന്നീട് ശ്രമിക്കൂ.", "नहीं भेजा गया: इंटरनेट कमज़ोर है। कहानी इस फ़ोन में सुरक्षित है, बाद में कोशिश करें।", "ಕಳುಹಿಸಿಲ್ಲ: ಇಂಟರ್ನೆಟ್ ದುರ್ಬಲವಾಗಿದೆ. ಕಥೆ ಈ ಫೋನಿನಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿದೆ, ನಂತರ ಪ್ರಯತ್ನಿಸಿ."],
    "Your story was sent. Thank you!": ["നിങ്ങളുടെ കഥ അയച്ചു. നന്ദി!", "आपकी कहानी भेज दी गई। धन्यवाद!", "ನಿಮ್ಮ ಕಥೆ ಕಳುಹಿಸಲಾಗಿದೆ. ಧನ್ಯವಾದಗಳು!"],
    "This phone cannot play it, but you can still send it.": ["ഈ ഫോണിൽ കേൾക്കാനാകില്ല, എന്നാലും അയയ്ക്കാം.", "यह फ़ोन इसे चला नहीं सकता, फिर भी आप भेज सकते हैं।", "ಈ ಫೋನಿನಲ್ಲಿ ಪ್ಲೇ ಆಗುವುದಿಲ್ಲ, ಆದರೂ ಕಳುಹಿಸಬಹುದು."],
    "May your family listen to this story?": ["നിങ്ങളുടെ കുടുംബം ഈ കഥ കേൾക്കട്ടെ?", "क्या आपका परिवार यह कहानी सुन सकता है?", "ನಿಮ್ಮ ಕುಟುಂಬ ಈ ಕಥೆ ಕೇಳಬಹುದೇ?"],
    "Ask {n}: may the family listen to your story?": ["{n} സമ്മതിക്കുമോ? കുടുംബം ഈ കഥ കേൾക്കട്ടെ?", "{n} से पूछें: क्या परिवार आपकी कहानी सुन सकता है?", "{n} ಅವರನ್ನು ಕೇಳಿ: ಕುಟುಂಬ ನಿಮ್ಮ ಕಥೆ ಕೇಳಬಹುದೇ?"],
    "Ask the speaker: may the family listen to your story?": ["പറഞ്ഞ ആളോട് ചോദിക്കൂ: കുടുംബം ഈ കഥ കേൾക്കട്ടെ?", "बोलने वाले से पूछें: क्या परिवार आपकी कहानी सुन सकता है?", "ಹೇಳಿದವರನ್ನು ಕೇಳಿ: ಕುಟುಂಬ ನಿಮ್ಮ ಕಥೆ ಕೇಳಬಹುದೇ?"],
    "Yes, the family can listen": ["അതെ, കുടുംബത്തിന് കേൾക്കാം", "हाँ, परिवार सुन सकता है", "ಹೌದು, ಕುಟುಂಬ ಕೇಳಬಹುದು"],
    "The admin listens first. You can stop it any time.": ["ആദ്യം അഡ്മിൻ കേൾക്കും. എപ്പോൾ വേണമെങ്കിലും നിർത്താം.", "पहले एडमिन सुनेगा। आप इसे कभी भी रोक सकते हैं।", "ಮೊದಲು ಅಡ್ಮಿನ್ ಕೇಳುತ್ತಾರೆ. ಯಾವಾಗ ಬೇಕಾದರೂ ನಿಲ್ಲಿಸಬಹುದು."],
    "No, only the admin": ["വേണ്ട, അഡ്മിൻ മാത്രം", "नहीं, सिर्फ़ एडमिन", "ಬೇಡ, ಅಡ್ಮಿನ್ ಮಾತ್ರ"],
    "Nobody else will hear it.": ["മറ്റാരും കേൾക്കില്ല.", "और कोई नहीं सुनेगा।", "ಬೇರೆ ಯಾರೂ ಕೇಳುವುದಿಲ್ಲ."],
    "Please answer first: may the family listen?": ["ആദ്യം ഉത്തരം പറയൂ: കുടുംബത്തിന് കേൾക്കാമോ?", "पहले जवाब दें: क्या परिवार सुन सकता है?", "ಮೊದಲು ಉತ್ತರಿಸಿ: ಕುಟುಂಬ ಕೇಳಬಹುದೇ?"],
    "The admin listens first. The family can hear it only if the speaker agrees.": ["ആദ്യം അഡ്മിൻ കേൾക്കും. പറയുന്ന ആൾ സമ്മതിച്ചാൽ മാത്രം കുടുംബത്തിന് കേൾക്കാം.", "पहले एडमिन सुनेगा। बोलने वाले की हाँ होने पर ही परिवार सुन सकता है।", "ಮೊದಲು ಅಡ್ಮಿನ್ ಕೇಳುತ್ತಾರೆ. ಹೇಳಿದವರು ಒಪ್ಪಿದರೆ ಮಾತ್ರ ಕುಟುಂಬ ಕೇಳಬಹುದು."],
    "Hear family stories ({n})": ["കുടുംബകഥകൾ കേൾക്കൂ ({n})", "परिवार की कहानियाँ सुनें ({n})", "ಕುಟುಂಬದ ಕಥೆಗಳನ್ನು ಕೇಳಿ ({n})"],
    "Hear {n}'s stories": ["{n}: കഥകൾ കേൾക്കൂ", "{n} की कहानियाँ सुनें", "{n} ಅವರ ಕಥೆಗಳನ್ನು ಕೇಳಿ"],
    "New": ["പുതിയത്", "नया", "ಹೊಸದು"],
    "Family stories": ["കുടുംബകഥകൾ", "परिवार की कहानियाँ", "ಕುಟುಂಬದ ಕಥೆಗಳು"],
    "All family stories": ["എല്ലാ കുടുംബകഥകളും", "परिवार की सभी कहानियाँ", "ಎಲ್ಲ ಕುಟುಂಬದ ಕಥೆಗಳು"],
    "Log in to hear the family stories.": ["കുടുംബകഥകൾ കേൾക്കാൻ ലോഗിൻ ചെയ്യൂ.", "परिवार की कहानियाँ सुनने के लिए लॉग इन करें।", "ಕುಟುಂಬದ ಕಥೆಗಳನ್ನು ಕೇಳಲು ಲಾಗಿನ್ ಮಾಡಿ."],
    "No stories here yet. Record the first one!": ["ഇവിടെ കഥകൾ ഇല്ല. ആദ്യത്തേത് റെക്കോർഡ് ചെയ്യൂ!", "यहाँ अभी कोई कहानी नहीं। पहली कहानी रिकॉर्ड करें!", "ಇಲ್ಲಿ ಇನ್ನೂ ಕಥೆಗಳಿಲ್ಲ. ಮೊದಲನೆಯದನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ!"],
    "Record a story": ["ഒരു കഥ റെക്കോർഡ് ചെയ്യൂ", "कहानी रिकॉर्ड करें", "ಕಥೆ ರೆಕಾರ್ಡ್ ಮಾಡಿ"],
    "A relative": ["ഒരു ബന്ധു", "एक रिश्तेदार", "ಒಬ್ಬ ಸಂಬಂಧಿ"],
    "About {n}": ["{n}: ഓർമ്മകൾ", "{n} के बारे में", "{n} ಅವರ ಬಗ್ಗೆ"],
    "Loading…": ["ലോഡ് ചെയ്യുന്നു…", "लोड हो रहा है…", "ಲೋಡ್ ಆಗುತ್ತಿದೆ…"],
    "The internet is weak. Please try again.": ["ഇന്റർനെറ്റ് ദുർബലമാണ്. വീണ്ടും ശ്രമിക്കൂ.", "इंटरनेट कमज़ोर है। फिर कोशिश करें।", "ಇಂಟರ್ನೆಟ್ ದುರ್ಬಲವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
    "Ready. Press ▶ to listen.": ["തയ്യാർ. കേൾക്കാൻ ▶ അമർത്തൂ.", "तैयार है। सुनने के लिए ▶ दबाएँ।", "ಸಿದ್ಧವಾಗಿದೆ. ಕೇಳಲು ▶ ಒತ್ತಿ."],
    "This phone cannot play this recording.": ["ഈ ഫോണിൽ ഇത് കേൾക്കാനാകില്ല.", "यह फ़ोन यह रिकॉर्डिंग नहीं चला सकता।", "ಈ ಫೋನಿನಲ್ಲಿ ಇದು ಪ್ಲೇ ಆಗುವುದಿಲ್ಲ."],
    "Stop sharing this story": ["ഈ കഥ പങ്കിടുന്നത് നിർത്തൂ", "यह कहानी साझा करना बंद करें", "ಈ ಕಥೆ ಹಂಚುವುದನ್ನು ನಿಲ್ಲಿಸಿ"],
    "Stop sharing? Tap again": ["നിർത്തണോ? വീണ്ടും അമർത്തൂ", "बंद करें? फिर दबाएँ", "ನಿಲ್ಲಿಸಬೇಕೇ? ಮತ್ತೆ ಒತ್ತಿ"],
    "Stopped. The family cannot hear it any more.": ["നിർത്തി. ഇനി കുടുംബത്തിന് കേൾക്കാനാകില്ല.", "बंद किया। अब परिवार इसे नहीं सुन सकता।", "ನಿಲ್ಲಿಸಲಾಗಿದೆ. ಇನ್ನು ಕುಟುಂಬ ಕೇಳಲಾಗುವುದಿಲ್ಲ."],
    "This story is not open to the family any more.": ["ഈ കഥ ഇപ്പോൾ കുടുംബത്തിന് ലഭ്യമല്ല.", "यह कहानी अब परिवार के लिए उपलब्ध नहीं है।", "ಈ ಕಥೆ ಈಗ ಕುಟುಂಬಕ್ಕೆ ಲಭ್ಯವಿಲ್ಲ."],
    "The family can hear this story.": ["കുടുംബത്തിന് ഈ കഥ കേൾക്കാം.", "परिवार यह कहानी सुन सकता है।", "ಕುಟುಂಬ ಈ ಕಥೆ ಕೇಳಬಹುದು."],
    "Stop sharing": ["പങ്കിടൽ നിർത്തൂ", "साझा करना बंद करें", "ಹಂಚುವುದನ್ನು ನಿಲ್ಲಿಸಿ"],
    "The speaker agreed that the family may listen.": ["കുടുംബം കേൾക്കാൻ പറഞ്ഞ ആൾ സമ്മതിച്ചു.", "बोलने वाले ने परिवार को सुनाने की अनुमति दी है।", "ಕುಟುಂಬ ಕೇಳಲು ಹೇಳಿದವರು ಒಪ್ಪಿದ್ದಾರೆ."],
    "Let the family listen": ["കുടുംബം കേൾക്കട്ടെ", "परिवार को सुनने दें", "ಕುಟುಂಬ ಕೇಳಲಿ"],
    "The speaker said no. Only you can listen.": ["പറഞ്ഞ ആൾ സമ്മതിച്ചില്ല. നിങ്ങൾക്ക് മാത്രം കേൾക്കാം.", "बोलने वाले ने मना किया। सिर्फ़ आप सुन सकते हैं।", "ಹೇಳಿದವರು ಒಪ್ಪಲಿಲ್ಲ. ನೀವು ಮಾತ್ರ ಕೇಳಬಹುದು."],
    "The speaker was not asked yet. Only you can listen.": ["പറഞ്ഞ ആളോട് ചോദിച്ചിട്ടില്ല. നിങ്ങൾക്ക് മാത്രം കേൾക്കാം.", "बोलने वाले से अभी पूछा नहीं गया। सिर्फ़ आप सुन सकते हैं।", "ಹೇಳಿದವರನ್ನು ಇನ್ನೂ ಕೇಳಿಲ್ಲ. ನೀವು ಮಾತ್ರ ಕೇಳಬಹುದು."],
    "I asked again: they agree": ["വീണ്ടും ചോദിച്ചു: സമ്മതിച്ചു", "मैंने फिर पूछा: वे सहमत हैं", "ಮತ್ತೆ ಕೇಳಿದೆ: ಒಪ್ಪಿದ್ದಾರೆ"],
    "I asked them: they agree": ["ഞാൻ ചോദിച്ചു: സമ്മതിച്ചു", "मैंने पूछा: वे सहमत हैं", "ನಾನು ಕೇಳಿದೆ: ಒಪ್ಪಿದ್ದಾರೆ"],
    "They said yes: open it to the family": ["സമ്മതിച്ചു: കുടുംബത്തിന് തുറക്കൂ", "उन्होंने हाँ कहा: परिवार के लिए खोलें", "ಅವರು ಒಪ್ಪಿದರು: ಕುಟುಂಬಕ್ಕೆ ತೆರೆಯಿರಿ"],
    "Listen to the story first, then let the family hear it.": ["ആദ്യം കഥ കേൾക്കൂ, പിന്നെ കുടുംബത്തിന് തുറക്കൂ.", "पहले कहानी सुनें, फिर परिवार को सुनने दें।", "ಮೊದಲು ಕಥೆ ಕೇಳಿ, ನಂತರ ಕುಟುಂಬಕ್ಕೆ ತೆರೆಯಿರಿ."],
    "The family can hear it now.": ["ഇപ്പോൾ കുടുംബത്തിന് കേൾക്കാം.", "अब परिवार इसे सुन सकता है।", "ಈಗ ಕುಟುಂಬ ಕೇಳಬಹುದು."],
    "The files stay in your private Drive folder. The family hears a story only after the speaker agrees and you allow it.": ["ഫയലുകൾ നിങ്ങളുടെ സ്വകാര്യ Drive ഫോൾഡറിലാണ്. പറഞ്ഞ ആൾ സമ്മതിച്ച് നിങ്ങൾ അനുവദിച്ചാൽ മാത്രം കുടുംബത്തിന് കേൾക്കാം.", "फ़ाइलें आपके निजी Drive फ़ोल्डर में रहती हैं। बोलने वाले की सहमति और आपकी अनुमति के बाद ही परिवार सुन सकता है।", "ಫೈಲ್‌ಗಳು ನಿಮ್ಮ ಖಾಸಗಿ Drive ಫೋಲ್ಡರ್‌ನಲ್ಲಿ ಇರುತ್ತವೆ. ಹೇಳಿದವರು ಒಪ್ಪಿ ನೀವು ಅನುಮತಿಸಿದ ಮೇಲೆ ಮಾತ್ರ ಕುಟುಂಬ ಕೇಳಬಹುದು."],
    "optional": ["നിർബന്ധമില്ല", "ज़रूरी नहीं", "ಐಚ್ಛಿಕ"],
    "Told by": ["പറഞ്ഞത്", "सुनाने वाले", "ಹೇಳಿದವರು"],
    "Questions asked": ["ചോദിച്ച ചോദ്യങ്ങൾ", "पूछे गए सवाल", "ಕೇಳಿದ ಪ್ರಶ್ನೆಗಳು"],
    "Voice on or off": ["ശബ്ദം ഓൺ / ഓഫ്", "आवाज़ चालू या बंद", "ಧ್ವನಿ ಆನ್ ಅಥವಾ ಆಫ್"],
    "Listen": ["കേൾക്കൂ", "सुनें", "ಕೇಳಿ"],
    "Great-grandmother": ["മുതുമുത്തശ്ശി", "परदादी / परनानी", "ಮುತ್ತಜ್ಜಿ"],
    "Great-grandfather": ["മുതുമുത്തച്ഛൻ", "परदादा / परनाना", "ಮುತ್ತಜ್ಜ"]
  };

  var CSS = '.sheet.rms-on{z-index:46}.sheet.rms-on .sheet-body{padding:0;overflow:hidden;height:96vh;height:96dvh;max-height:none;background:#fffaf3}.sheet.rms-on #sheetContent{height:100%}' +
    '@media(min-width:760px){.sheet.rms-on .sheet-body{width:480px;height:min(800px,92vh)}}' +
    'body.rms-open .rk-pop,body.rms-open .jn-nudge,body.rms-open .sp-banner,body.rms-open #chatPop{visibility:hidden}' +
    '.rms{display:flex;flex-direction:column;height:100%}.rms-main{flex:1 1 auto;min-height:0;overflow:auto;padding:14px 16px 10px;-webkit-overflow-scrolling:touch}' +
    '.rms-dock{flex:0 0 auto;padding:10px 16px calc(12px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid #f0e2cf;box-shadow:0 -6px 18px rgba(120,60,20,.08);display:flex;flex-direction:column;align-items:center;gap:6px}' +
    '.rms-hd{display:flex;align-items:center;gap:10px;margin-right:44px;min-height:44px}.rms-hd h2{margin:0;font-size:21px;line-height:1.25;flex:1;min-width:0;overflow-wrap:anywhere}.rms-spk{border:0;background:#fff;border-radius:50%;width:40px;height:40px;font-size:18px;flex:0 0 auto;cursor:pointer}' +
    '.rms-duo{font-size:27px;letter-spacing:-6px;padding-right:6px;white-space:nowrap}.rms-sub{margin:6px 0 4px;color:#6b5a48;line-height:1.4}.rms-l{font-weight:700;margin:12px 0 6px}' +
    '.rms-av{width:52px;height:52px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;font-weight:800;font-size:22px;flex:0 0 auto;background:var(--male);color:var(--brand)}.rms-av.f{background:var(--female);color:#8a3b5c}.rms-av.x{background:#fff;border:1.5px dashed #c9b89f}.rms-av img{width:100%;height:100%;object-fit:cover}' +
    '.rms-fs{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px;margin:0 -2px;scrollbar-width:none}.rms-fs::-webkit-scrollbar{display:none}.rms-f{flex:0 0 auto;width:86px;border:2px solid transparent;background:#fff;border-radius:16px;padding:8px 4px;display:flex;flex-direction:column;align-items:center;gap:3px;font:inherit;color:inherit;cursor:pointer;box-shadow:0 1px 4px rgba(120,60,20,.1)}' +
    '.rms-f b{font-size:14px;line-height:1.2;max-width:100%;overflow:hidden;text-overflow:ellipsis}.rms-f small{font-size:12px;color:var(--muted);line-height:1.2;text-align:center}.rms-f.on{border-color:#c62f2f;background:#fff1ee}' +
    '.rms-find input,.rms-main>input{width:100%;font:inherit;font-size:17px;padding:12px;border:1px solid var(--line);border-radius:12px;margin:4px 0}.rms-hit{display:flex;width:100%;align-items:center;gap:10px;border:1px solid var(--line);background:#fff;border-radius:12px;padding:6px 10px;margin:5px 0;font:inherit;color:inherit;text-align:left;min-height:48px;cursor:pointer}.rms-hit .rms-av{width:36px;height:36px;font-size:16px}.rms-hit.new{color:#a52a2a;font-weight:600}' +
    '.rms-q{background:linear-gradient(135deg,#8e2430,#c9503f);color:#fff;border-radius:18px;padding:12px 14px;margin-top:10px}.rms-qt{display:flex;justify-content:space-between;font-size:14px;opacity:.95;font-weight:600}.rms-qb{display:flex;gap:12px;align-items:center;min-height:78px}.rms-qb i{font-style:normal;font-size:34px}.rms-qb p{flex:1;min-width:0;overflow-wrap:anywhere;margin:6px 0;font-size:19px;line-height:1.35;font-weight:700}' +
    '.rms-qn{display:flex;gap:8px;align-items:center}.rms-qn button{border:0;background:rgba(255,255,255,.2);color:#fff;border-radius:12px;min-width:48px;height:44px;font:inherit;font-weight:700;font-size:24px;line-height:1;cursor:pointer}.rms-qn .say{flex:1;font-size:15px;text-align:center}.rms-qn .off{opacity:.95}' +
    '.rms-lock{font-size:14px;color:#6b5a48;margin:10px 2px 0}.rms-about{display:flex;align-items:center;gap:10px;background:#fff;border-radius:14px;padding:8px 10px}.rms-about b{flex:1}.rms-x{border:0;background:#f3ece2;border-radius:50%;width:38px;height:38px;cursor:pointer}.rms-link{border:0;background:none;font:inherit;font-weight:600;color:var(--brand);padding:12px 0;cursor:pointer;text-align:left}' +
    '.rms-mic{width:92px;height:92px;border-radius:50%;border:0;background:#d62f2f;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 0 0 7px rgba(214,47,47,.14),0 8px 20px rgba(214,47,47,.35);flex:0 0 auto}.rms-mic svg{width:46px;height:46px}.rms-mic.dim{opacity:.55}.rms-mic:active{transform:scale(.96)}' +
    '.rms-mic.rec{--lv:0;width:76px;height:76px;box-shadow:0 0 0 calc(5px + var(--lv)*22px) rgba(214,47,47,.22);transition:box-shadow .12s linear}.rms-mic.rec b{width:26px;height:26px;border-radius:6px;background:#fff}.rms-mic.rec.p{background:#8a7560;box-shadow:none}' +
    '.rms-cap{font-weight:700;text-align:center;color:#4a3b2d}.rms-cap small{display:block;font-weight:500;color:var(--muted)}.rms-cap.warn{color:#b42318}.rms-time{font-size:28px;font-weight:800;font-variant-numeric:tabular-nums;display:flex;align-items:center;gap:8px;line-height:1.1}.rms-time i{width:13px;height:13px;border-radius:50%;background:#d62f2f;animation:rmsB 1.2s infinite}.rms-time i.p{animation:none;background:#8a7560}@keyframes rmsB{50%{opacity:.25}}' +
    '.rms-row{display:flex;gap:10px;width:100%;align-items:stretch}.rms-row.c{align-items:center;justify-content:center;gap:22px;padding:8px 0}.rms-row.c .rms-b{flex:1 1 0;min-width:0;max-width:120px;flex-direction:column;gap:2px;padding:8px 4px;font-size:14px;overflow-wrap:anywhere}.rms-help .rms-b{width:100%}.rms-b{flex:1;min-width:0;overflow-wrap:anywhere;display:flex;align-items:center;justify-content:center;gap:6px;border:0;border-radius:14px;background:#f3ece2;color:#4a3b2d;font:inherit;font-weight:700;font-size:15px;min-height:52px;padding:8px 10px;cursor:pointer;text-decoration:none;text-align:center;line-height:1.25}'+
    'html.big-text .rms-row .rms-b{flex-direction:column;gap:2px;padding:6px 4px;font-size:13px}.rms-b>span{min-width:0}.rms-b.main{background:var(--ok);color:#fff}.rms-b.wide{flex:1.6}.rms-b.ask{background:#b42318;color:#fff}' +
    '.rms-help{width:100%;background:#fff6e5;border:1px solid #f1d19a;border-radius:14px;padding:12px}.rms-help ol{margin:8px 0;padding-left:22px;line-height:1.5}.rms-wait{background:#fff6e5;border:1px solid #f1d19a;border-radius:14px;padding:10px 12px;margin:8px 0;display:flex;flex-direction:column;gap:4px}.rms-wait .rms-b{margin-top:4px;min-height:46px}' +
    '.rms-pl{display:flex;align-items:center;gap:12px;background:#fff;border-radius:18px;padding:12px;margin-top:10px;box-shadow:0 1px 4px rgba(120,60,20,.1)}.rms-pl button{width:60px;height:60px;border-radius:50%;border:0;background:var(--brand);color:#fff;font-size:24px;flex:0 0 auto;cursor:pointer}.rms-pl>div{flex:1}.rms-pl .bar{height:8px;border-radius:4px;background:#efe5d8;overflow:hidden;margin-bottom:6px}.rms-pl .bar i{display:block;height:100%;width:0;background:#d62f2f}.rms-safe{color:var(--ok);font-weight:600;font-size:14px;margin:8px 2px 0}' +
    '.rms-ag{background:#fff;border:2px solid #f0e2cf;border-radius:18px;padding:4px 12px 12px;margin-top:12px}.rms-ag.miss{border-color:#d62f2f}.rms-ag .rms-l{display:flex;align-items:center;gap:8px;line-height:1.35}.rms-ag .rms-spk{background:#f3ece2}.rms-ab{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;border:2px solid var(--line);background:#fff;border-radius:14px;padding:8px 12px;margin-top:8px;font:inherit;color:inherit;text-align:left;cursor:pointer}.rms-ab i{font-style:normal;font-size:28px}.rms-ab b{display:block;line-height:1.25}.rms-ab small{color:var(--muted);line-height:1.3;display:block}.rms-ab.on{border-color:var(--ok);background:#eefaf3}' +
    '.rms-lis{display:flex;align-items:center;gap:8px;width:100%;min-height:48px;border:1.5px solid #e8c9b8;background:#fff7f1;color:#7d2a20;border-radius:14px;padding:8px 14px;margin:8px 0;font:inherit;font-weight:700;text-align:left;cursor:pointer}.rms-lis span{flex:1;min-width:0}.rms-lis b{background:#d62f2f;color:#fff;border-radius:10px;padding:1px 8px;font-size:13px}.rms-lis i{font-style:normal;font-size:22px;line-height:1}' +
    '.rms-it{background:#fff;border:2px solid transparent;border-radius:18px;padding:10px 12px;margin:10px 0;box-shadow:0 1px 4px rgba(120,60,20,.1)}.rms-it.on{border-color:#e2a793}.rms-ih{display:flex;align-items:center;gap:12px}.rms-ih>div{flex:1;min-width:0}.rms-ih b{display:block;overflow-wrap:anywhere;line-height:1.25}.rms-ih small{color:var(--muted);line-height:1.35;display:block}.rms-pb{width:56px;height:56px;border-radius:50%;border:0;background:#d62f2f;color:#fff;font-size:22px;flex:0 0 auto;cursor:pointer}.rms-spin.w{border-color:rgba(255,255,255,.4);border-top-color:#fff}' +
    '.rms-pl.in{box-shadow:none;padding:8px 2px 2px;margin:0}.rms-pl.in .bar{height:14px;border-radius:7px;cursor:pointer}.rms-ch button{display:flex;gap:8px;width:100%;border:0;border-top:1px solid #f3e8da;background:none;font:inherit;font-size:15px;color:inherit;text-align:left;padding:10px 2px;min-height:44px;cursor:pointer}.rms-ch span{min-width:0;overflow-wrap:anywhere}.rms-ch i{font-style:normal;font-weight:700;color:#a52a2a;font-variant-numeric:tabular-nums}.rms-link.stop{color:#b42318;font-size:14px}.rms-b.red{width:100%;background:#d62f2f;color:#fff;margin-top:14px}' +
    '.rms-adm{display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#f7f4ef;border-radius:10px;padding:8px 10px;margin-top:8px;font-size:14px}.rms-adm>div{flex:1 1 180px}.rms-adm.open{background:#eefaf3}' +
    '.rms-ty{text-align:center;padding:12vh 8px 0}.rms-ty>div{font-size:64px}.rms-ty p{font-size:17px;line-height:1.45}.rms-ty .rms-b{width:100%;background:#25d366;color:#073b1c;margin-top:18px}.rms-spin{display:inline-block;width:18px;height:18px;border:3px solid #e7d9c6;border-top-color:#d62f2f;border-radius:50%;animation:rmsS .8s linear infinite;vertical-align:-3px}@keyframes rmsS{to{transform:rotate(360deg)}}' +
    '.rms-card{margin:10px 0 0;border-radius:18px;overflow:hidden;background:linear-gradient(135deg,#8e2430,#b8402f);color:#fff;cursor:pointer;box-shadow:0 4px 14px rgba(160,50,40,.25)}.rms-sc{display:block;width:100%;max-height:230px;background:#fdebd0}.rms-cr{display:flex;align-items:center;gap:12px;padding:12px 14px}.rms-ce{display:block;margin:0 0 6px auto;border:0;background:none;color:#8e2430;font:inherit;font-size:15px;font-weight:600;min-height:40px;padding:4px 6px;cursor:pointer}' +
    '.rms-gf{transform-box:fill-box;transform-origin:50% 100%;animation:rmsNod 3.6s ease-in-out 6}.rms-wv path{animation:rmsWv 1.8s ease-in-out 12}.rms-wv path+path{animation-delay:.25s}.rms-st>g,.rms-st>.s3{transform-box:fill-box;transform-origin:50% 100%;animation:rmsUp 7.2s ease-out 3}.rms-st>.s2{animation-delay:.7s}.rms-st>.s3{animation-delay:1.4s}@keyframes rmsNod{0%,100%{transform:none}50%{transform:rotate(-4deg)}}@keyframes rmsWv{0%,100%{opacity:1}50%{opacity:.2}}@keyframes rmsUp{0%{opacity:0;transform:translateY(6px) scale(.6)}12%,92%{opacity:1;transform:none}100%{opacity:0}}@media (prefers-reduced-motion:reduce){.rms-sc *{animation:none!important}}' +
    '.rms-wr{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;padding:6px 8px;border:0;border-bottom:1px solid var(--line);background:none;font:inherit;color:var(--text);text-align:left;box-sizing:border-box}button.rms-wr{cursor:pointer}.rms-wr i{font-style:normal;font-size:22px}.rms-wn{flex:1;min-width:0;overflow-wrap:anywhere}.rms-wn b,.rms-wn small{display:block}.rms-wn small{color:var(--muted);font-size:14px}.rms-w2{display:flex;gap:6px}.rms-wr.w2{flex-wrap:wrap}.rms-wr.w2 .rms-wn{flex:1 1 60%}.rms-wr.w2 .rms-w2{width:100%;padding-bottom:6px}.rms-w2 .btn{flex:1}.rms-wr .btn,.rms-wa .btn{margin:0;min-height:42px}.rms-wa{background:#f6f3ee;border-radius:12px;padding:10px 12px;margin:6px 0}.rms-wa p{margin:0 0 8px}.rms-wa .btn{margin-right:8px}' +
    '.rms-cf{display:flex;flex:0 0 auto}.rms-cf .rms-av{width:44px;height:44px;border:2px solid #fff;font-size:18px}.rms-cf .rms-av+.rms-av{margin-left:-20px}.rms-ct{flex:1;min-width:0}.rms-ct b{display:block;font-size:17px;line-height:1.25}.rms-ct small{display:block;font-size:14px;margin-top:2px;opacity:.95}' +
    '.rms-cm{width:54px;height:54px;border-radius:50%;background:#fff;color:#d62f2f;display:flex;align-items:center;justify-content:center;flex:0 0 auto}.rms-cm svg{width:28px;height:28px}.st-fab svg{width:26px;height:26px;flex:0 0 auto}' +
    '@media(max-height:620px){.rms-main{padding-top:8px}.rms-mic{width:76px;height:76px}.rms-mic svg{width:38px;height:38px}.rms-sub{display:none}.rms-f{padding:5px 4px}.rms-av{width:42px;height:42px;font-size:18px}.rms-qb{min-height:60px}.rms-qb p{font-size:17px}}' +
    '@media(prefers-reduced-motion:reduce){.rms-time i,.rms-spin{animation:none}}';

  /* ------------------------------ start ------------------------------ */
  function boot(n) {
    if (!B() || !B().addWords) { if (n > 0) setTimeout(function () { boot(n - 1); }, 50); return; }
    B().addWords(W);
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    fromLink(75); window.addEventListener('hashchange', function () { fromLink(10); });
    waiting().then(function (l) { if (l.length) refreshCard(); });
  }
  window.RMStory = { sure: living, next: function () { var x = next(); return x ? x.id : ''; }, open: open, openFor: openFor, openList: openList, profile: profile, cardHtml: cardHtml, refreshCard: refreshCard, adminRow: adminRow, recorder: recorder, micHelpHtml: micHelpHtml, canRecord: canRecord, link: storyUrl };
  boot(100);
})();
