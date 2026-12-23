/* RootMap · Photos, videos, documents and voice messages in chats · Dec 23
 * 📎 in every private chat and family group. Photos and videos are made smaller on the phone; larger files travel in
 * 2 MB pieces with a real progress bar, keep going when the chat is closed, and can be tried again.
 * Files are private: they come only from the Apps Script (backend/ChatFiles.gs), which checks who is asking. No public links.
 * Loaded after index.html's main script; talks to it through window.RM_BRIDGE. Text messages never pass through here.
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE; };
  var PART = 2097150, MB = 1048576; // PART can be divided by 3, so every piece is clean base64
  var MAX = { photo: 6, video: 22, voice: 6, doc: 15 }, VOICE_MAX = 180, VIDEO_MAX = 62, PHOTOS_MAX = 10, KEEP_MB = 80;
  var DOC_EXT = 'pdf doc docx xls xlsx ppt pptx odt ods txt csv rtf jpg jpeg png webp gif heic mp3 m4a aac ogg opus wav amr'.split(' ');
  var ICON = { photo: '📷', video: '🎬', voice: '🎤', doc: '📄' }, WORD = { photo: 'Photo', video: 'Video', voice: 'Voice message' };
  var CUR = null;            // the chat on screen
  var Q = [], RUN = false;   // files on their way (the same objects as the chat's waiting bubbles)
  var TH = {}, FULL = {};    // id -> picture / file address on this phone
  var BLOB = {}, GET = {}, STATE = {};

  /* ------------------------------ small helpers ------------------------------ */
  function $(s, el) { return (el || document).querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function E(s) { return new Error(tr(s)); }
  function size(n) { return n >= MB ? (n / MB).toFixed(n >= 10 * MB ? 0 : 1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function clock(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function ext(n) { return (String(n || '').toLowerCase().match(/\.([a-z0-9]{2,5})$/) || [])[1] || ''; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function hide(o, k, v) { Object.defineProperty(o, k, { value: v, writable: true, configurable: true, enumerable: false }); } // never saved with the chat text
  function info(x) {
    if (!x.att) return null;
    if (typeof x.att === 'object') return x.att;
    try { return JSON.parse(x.att); } catch (e) { return null; }
  }
  function b64(blob) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(String(r.result).split(',')[1] || ''); }; r.onerror = function () { no(E('This file could not be read. Please choose it again.')); }; r.readAsDataURL(blob); }); }
  function unb64(s, mime) { var t = atob(s), a = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return new Blob([a], { type: mime }); }

  /* ------------------------------ kept on this phone (IndexedDB): opened files, and files not sent yet ------------------------------ */
  var DB = null;
  function db() {
    if (DB) return DB;
    return (DB = new Promise(function (ok) {
      try {
        var r = indexedDB.open('rm_chat_files', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('files'); r.result.createObjectStore('queue'); };
        r.onsuccess = function () { ok(r.result); }; r.onerror = r.onblocked = function () { ok(null); };
      } catch (e) { ok(null); }
    }));
  }
  function store(name, mode, fn) {
    return db().then(function (d) {
      if (!d) return undefined;
      return new Promise(function (ok) {
        try { var t = d.transaction(name, mode), q = fn(t.objectStore(name)); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { ok(undefined); }; }
        catch (e) { ok(undefined); }
      });
    });
  }
  function me() { var m = B().member(); return m ? m.id : ''; }
  function keep(id, what, blob) { store('files', 'readwrite', function (s) { return s.put({ blob: blob, size: blob.size, at: Date.now() }, me() + '|' + what + '|' + id); }); }
  function kept(id, what) { return store('files', 'readonly', function (s) { return s.get(me() + '|' + what + '|' + id); }).then(function (r) { return r && r.blob; }); }
  /** Oldest opened files go first when the phone holds more than 80 MB of them (they can be opened again any time). */
  function tidy() {
    var all = [];
    store('files', 'readonly', function (s) { s.openCursor().onsuccess = function (e) { var c = e.target.result; if (c) { all.push([c.key, c.value.size || 0, c.value.at || 0]); c.continue(); } }; }).then(function () {
      var sum = all.reduce(function (n, x) { return n + x[1]; }, 0); if (sum < KEEP_MB * MB) return;
      all.sort(function (a, b) { return a[2] - b[2]; });
      store('files', 'readwrite', function (s) { all.forEach(function (x) { if (sum > KEEP_MB * MB * 0.7) { s.delete(x[0]); sum -= x[1]; } }); });
    });
  }
  function forget() { // log out
    Q = []; TH = {}; FULL = {}; BLOB = {}; audioStop();
    ['files', 'queue'].forEach(function (n) { store(n, 'readwrite', function (s) { return s.clear(); }); });
  }

  /* ------------------------------ sending ------------------------------ */
  /** One picked item {kind, name, blob, thumb (blob), w, h, sec, caption} → a waiting bubble, sent in the background. */
  function enqueue(to, it) {
    var x = temp(me(), to, B().newId(), it, new Date().toISOString());
    Q.push(x);
    store('queue', 'readwrite', function (s) { return s.put({ cid: x.cid, me: x._up.me, to: to, it: it, at: x.at }, x.cid); });
    if (CUR && CUR.id === to && CUR.list.isConnected) CUR.push(x);
    run();
  }
  function temp(who, to, cid, it, at) {
    var x = { from: who, text: ICON[it.kind] + ' ' + (it.caption || (it.kind === 'doc' ? it.name : WORD[it.kind])), at: at, pending: true, cid: cid,
      att: { k: it.kind, n: it.name, s: it.blob.size, w: it.w, h: it.h, d: it.sec, c: it.caption || '' } };
    hide(x, 'local', { thumb: it.thumb ? URL.createObjectURL(it.thumb) : '' });
    hide(x, '_up', { me: who, to: to, it: it, parts: Math.max(1, Math.ceil(it.blob.size / PART)), done: {}, pct: 0 });
    return x;
  }
  function run() {
    if (RUN) return;
    var x = Q.filter(function (q) { return !q.failed && q._up.me === me(); })[0]; if (!x) return;
    RUN = true;
    upload(x).then(function (r) { finish(x, r); }, function (e) { fail(x, e); }).then(function () { RUN = false; run(); });
  }
  /** Tries again by itself while the signal is weak. */
  function call(action, args, n, x) {
    if (x && x._up.cancel) return Promise.reject(new Error('CANCELLED'));
    return B().socialApi(action, args).catch(function (e) {
      if (!e.retry || n >= 6) throw e;
      return wait([1000, 2000, 4000, 8000, 15000, 20000][n]).then(function () { return call(action, args, n + 1, x); });
    });
  }
  function upload(x) {
    var u = x._up, it = u.it, base = { to: u.to, cid: x.cid };
    var sendParts = function () {
      if (u.parts === 1) return Promise.resolve();
      var todo = []; for (var i = 0; i < u.parts; i++) if (!u.done[i]) todo.push(i);
      var next = function () {
        if (!todo.length) return Promise.resolve();
        var n = todo.shift();
        return b64(it.blob.slice(n * PART, (n + 1) * PART)).then(function (d) { return call('chatFilePart', Object.assign({ n: n, data: d }, base), 0, x); }).then(function () {
          u.done[n] = 1; u.pct = Math.round(Object.keys(u.done).length / u.parts * 95); progress(x); return next();
        });
      };
      return Promise.all([next(), next()]);
    };
    var last = function (tries) {
      return sendParts().then(function () { return Promise.all([it.thumb ? b64(it.thumb) : '', u.parts === 1 ? b64(it.blob) : '']); }).then(function (d) {
        if (u.cancel) throw new Error('CANCELLED');
        u.last = true; progress(x);
        return call('chatFileSend', Object.assign({ opId: 'cf-' + x.cid, kind: it.kind, name: it.name, caption: it.caption || '', w: it.w, h: it.h, sec: it.sec, parts: u.parts, thumb: d[0], data: d[1], again: u.again ? 1 : 0 }, base), 0, x);
      }).catch(function (e) {
        u.last = false;
        var m = /^PARTS_MISSING: ([\d,]+)/.exec(e.message); if (!m || tries > 2) throw e;
        m[1].split(',').forEach(function (n) { delete u.done[n]; }); return last(tries + 1);
      });
    };
    return last(0);
  }
  function drop(x) { Q = Q.filter(function (q) { return q !== x; }); store('queue', 'readwrite', function (s) { return s.delete(x.cid); }); }
  function finish(x, r) {
    var it = x._up.it; drop(x);
    x.pending = false; x.failed = false; x.id = r.id; x.at = r.created_at || x.at; x.att = r.att || x.att;
    var a = info(x);
    if (a && a.i) { BLOB[a.i] = it.blob; keep(a.i, 'full', it.blob); if (it.thumb) { TH[a.i] = x.local.thumb; keep(a.i, 'small', it.thumb); } }
    if (window.RMStreak) { try { window.RMStreak.onApi({ action: 'sendMessage', to: x._up.to }); } catch (e) { /* points only */ } }
    if (CUR && CUR.id === x._up.to && CUR.list.isConnected) CUR.changed(x, true);
  }
  function fail(x, e) {
    var here = CUR && CUR.id === x._up.to && CUR.list.isConnected;
    if (/^CANCELLED/.test(e.message)) { drop(x); if (here) CUR.drop(x); return; }
    if (/NOT_IN_GROUP|not in this group/.test(e.message)) { drop(x); B().toast(e.message.replace(/^NOT_IN_GROUP:\s*/, ''), true); if (here) CUR.out(); return; }
    x.pending = false; x.failed = true; x._up.net = !!e.retry;
    if (here) CUR.changed(x, false);
    B().toast(/Unknown action/.test(e.message) ? tr('Attachments need the new Apps Script. Ask the admin to update it.') : e.message, true);
  }
  function retry(x) { if (!x._up) return; x.failed = false; x.pending = true; x._up.again = true; if (CUR && CUR.id === x._up.to) CUR.changed(x, false); run(); }
  window.addEventListener('online', function () { Q.forEach(function (x) { if (x.failed && x._up.net) retry(x); }); });
  function canStop(x) { return !x._up.last && (x._up.parts > 1 || Q[0] !== x || x.failed); }
  function progress(x) {
    var el = $('[data-ca-up="' + x.cid + '"]'); if (!el) return;
    el.classList.toggle('go', !x._up.pct); $('i', el).style.width = x._up.pct + '%';
    $('b', el).textContent = x._up.pct ? x._up.pct + '%' : '';
    var c = $('[data-ca-stop]', el); if (c) c.style.visibility = canStop(x) ? '' : 'hidden';
  }
  function waiting(who, room) { return Q.filter(function (x) { return x._up.me === who && x._up.to === room; }); }
  /** Page was closed while sending: carry on at the next visit (up to 3 days). */
  function resume() {
    var m = me(); if (!m) return;
    store('queue', 'readonly', function (s) { return s.getAll(); }).then(function (l) {
      (l || []).sort(function (a, b) { return a.at < b.at ? -1 : 1; }).forEach(function (r) {
        if (r.me !== m || Q.some(function (q) { return q.cid === r.cid; })) return;
        if (Date.now() - Date.parse(r.at) > 3 * 864e5 || !r.it || !r.it.blob) { store('queue', 'readwrite', function (s) { return s.delete(r.cid); }); return; }
        var x = temp(r.me, r.to, r.cid, r.it, r.at); x._up.again = true; Q.push(x);
        if (CUR && CUR.id === r.to && CUR.list.isConnected) CUR.push(x);
      });
      run();
    });
  }

  /* ------------------------------ receiving ------------------------------ */
  /** The whole file: memory → this phone → the server, piece by piece. onStep(0..1) */
  function file(a, onStep) {
    if (BLOB[a.i]) return Promise.resolve(BLOB[a.i]);
    if (GET[a.i]) { if (onStep) GET[a.i].steps.push(onStep); return GET[a.i].p; }
    var g = GET[a.i] = { steps: onStep ? [onStep] : [] }, n = a.p || 1, got = [], have = 0, next = 0;
    var one = function () {
      if (next >= n) return Promise.resolve();
      var k = next++;
      return call('chatFileGet', { id: a.i, n: k }, 2).then(function (r) { got[k] = unb64(r.data, a.m); have++; g.steps.forEach(function (f) { f(have / n); }); return one(); });
    };
    g.p = kept(a.i, 'full').then(function (b) {
      if (b) return b;
      return Promise.all([one(), one()]).then(function () { var f = new Blob(got, { type: a.m }); keep(a.i, 'full', f); return f; });
    }).then(function (f) { delete GET[a.i]; BLOB[a.i] = f; return f; }, function (e) { delete GET[a.i]; e.message = e.message.replace(/^FILE_GONE:\s*/, ''); throw e; });
    return g.p;
  }
  function url(a) { return FULL[a.i] || (FULL[a.i] = URL.createObjectURL(new Blob([BLOB[a.i]], { type: a.m === 'video/quicktime' ? 'video/mp4' : a.m }))); } // the type always comes from the server's list
  var ASK = {}, askT = null, IO = null;
  function setThumb(id) { document.querySelectorAll('img[data-ca-th="' + id + '"]').forEach(function (i) { i.src = TH[id]; i.removeAttribute('data-ca-th'); }); }
  function askThumb(id) {
    if (TH[id]) { setThumb(id); return; } if (ASK[id]) return; ASK[id] = 1;
    kept(id, 'small').then(function (b) {
      if (b) { TH[id] = URL.createObjectURL(b); delete ASK[id]; setThumb(id); return; }
      ASK[id] = 2; clearTimeout(askT); askT = setTimeout(askServer, 40);
    });
  }
  function askServer() {
    var ids = Object.keys(ASK).filter(function (k) { return ASK[k] === 2; }).slice(-8); if (!ids.length) return;
    ids.forEach(function (i) { ASK[i] = 3; });
    call('chatFileThumbs', { ids: ids }, 3).then(function (r) {
      ids.forEach(function (i) { if (r && r[i]) { var b = unb64(r[i], 'image/jpeg'); TH[i] = URL.createObjectURL(b); keep(i, 'small', b); setThumb(i); } });
    }).catch(function () { /* the tile stays grey; opening it still works */ }).then(function () { ids.forEach(function (i) { delete ASK[i]; }); });
    askServer();
  }
  /** After the chat is drawn: load only the small pictures that are on screen. */
  function paint(list) {
    if (IO) IO.disconnect(); IO = null;
    var l = list.querySelectorAll('img[data-ca-th]'); if (!l.length) return;
    if (!window.IntersectionObserver) { [].slice.call(l, -12).forEach(function (i) { askThumb(i.getAttribute('data-ca-th')); }); return; }
    IO = new IntersectionObserver(function (es) { es.forEach(function (e) { var id = e.isIntersecting && e.target.getAttribute('data-ca-th'); if (id) askThumb(id); }); }, { root: list, rootMargin: '300px' });
    l.forEach(function (i) { IO.observe(i); });
  }

  /* ------------------------------ in the chat ------------------------------ */
  function button() { return '<button type="button" class="btn light ca-btn" data-ca-open-menu aria-label="Send a photo or file">📎</button>'; }
  function line(t) { var m = /^(📷|🎬|🎤) (Photo|Video|Voice message)$/.exec(String(t || '')); return m ? m[1] + ' ' + tr(m[2]) : t; }
  function bubble(x) {
    var a = info(x); if (!a) return '<div class="t no-tr">' + esc(x.text) + '</div>';
    var id = a.i || '', on = id ? ' data-ca-view="' + esc(id) + '"' : '', src = (x.local && x.local.thumb) || TH[id], h = '';
    if (id) STATE[id] = { a: a, from: x.from, at: x.at };
    if (a.k === 'photo' || a.k === 'video') {
      var r = a.w && a.h ? Math.max(0.65, Math.min(1.7, a.w / a.h)) : 1;
      h = '<button type="button" class="ca-pic"' + on + ' style="aspect-ratio:' + r.toFixed(3) + (r < 1 ? ';width:' + Math.round(230 * Math.max(r, 0.75)) + 'px' : '') + '" aria-label="' + (a.k === 'photo' ? 'Open photo' : 'Play video') + '">' +
        (src ? '<img src="' + esc(src) + '" alt="">' : id && a.t ? '<img alt="" data-ca-th="' + esc(id) + '">' : '<span class="ca-none">' + ICON[a.k] + '</span>') +
        (a.k === 'video' ? '<span class="ca-play">▶</span><span class="ca-len no-tr">' + (a.d ? clock(a.d) + ' · ' : '') + size(a.s) + '</span>' : '') + '</button>';
    } else if (a.k === 'voice') {
      var on2 = AU.id && AU.id === id;
      h = '<div class="ca-voice" data-ca-au="' + esc(id) + '"><button type="button" class="ca-vb" data-ca-voice="' + esc(id) + '" aria-label="Play voice message">' + (on2 && AU.on ? '❚❚' : '▶') + '</button><span class="ca-vl"><i style="width:' + (on2 ? AU.pct : 0) + '%"></i></span><span class="ca-vt no-tr">' + clock(a.d) + '</span></div>';
    } else {
      h = '<button type="button" class="ca-doc"' + on + '><span class="ca-ext no-tr">' + esc((ext(a.n) || 'file').toUpperCase()) + '</span><span class="ca-dn"><b class="no-tr">' + esc(a.n) + '</b><small class="no-tr">' + size(a.s) + '</small></span></button>';
    }
    if (x._up && (x.pending || x.failed)) {
      h += '<div class="ca-up' + (x.pending && !x._up.pct ? ' go' : '') + '" data-ca-up="' + esc(x.cid) + '"><span class="ca-bar"' + (x.failed ? ' hidden' : '') + '><i style="width:' + x._up.pct + '%"></i></span><b class="no-tr">' + (x.pending && x._up.pct ? x._up.pct + '%' : '') + '</b>' +
        '<button type="button" class="ca-x" data-ca-stop="' + esc(x.cid) + '" aria-label="Do not send"' + (canStop(x) ? '' : ' style="visibility:hidden"') + '>✕</button></div>';
    }
    return h + (a.c ? '<div class="t no-tr">' + esc(a.c) + '</div>' : '');
  }
  function attach(ctx) {
    CUR = ctx;
    var form = ctx.input.closest('form'), b = form && $('[data-ca-open-menu]', form);
    if (b) b.onclick = function () { menu(ctx); };
    ctx.list.addEventListener('click', function (e) {
      var v = e.target.closest('[data-ca-view]'); if (v) { view(v.getAttribute('data-ca-view')); return; }
      var p = e.target.closest('[data-ca-voice]'); if (p) { if (p.getAttribute('data-ca-voice')) voice(p.getAttribute('data-ca-voice')); return; }
      var s = e.target.closest('[data-ca-stop]');
      if (s) { var x = Q.filter(function (q) { return q.cid === s.getAttribute('data-ca-stop'); })[0]; if (!x || !canStop(x)) return; x._up.cancel = true; if (x.failed || Q[0] !== x || !RUN) { drop(x); ctx.drop(x); } }
    });
    ctx.input.addEventListener('paste', function (e) { // a copied picture, on a computer
      var f = [].filter.call((e.clipboardData && e.clipboardData.files) || [], function (x) { return /^image\//.test(x.type); }); if (!f.length) return;
      e.preventDefault(); photos(ctx, f);
    });
  }

  /* ------------------------------ choosing ------------------------------ */
  function overlay(cls, html) {
    var o = document.createElement('div'); o.className = 'ca-ov ' + cls; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.innerHTML = html;
    var key = function (e) { if (e.key === 'Escape') { e.stopPropagation(); o.close(); } };
    o.close = function () { document.removeEventListener('keydown', key, true); if (o.onclose) o.onclose(); o.remove(); };
    o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-ca-close]')) o.close(); });
    document.addEventListener('keydown', key, true); document.body.appendChild(o); return o;
  }
  function menu(ctx) {
    var t = function (k, i, w, inp) { return '<label class="ca-t"><i>' + i + '</i><span>' + w + '</span>' + (inp ? '<input type="file" data-ca-in="' + k + '" ' + inp + '>' : '<button type="button" data-ca-rec></button>') + '</label>'; };
    var o = overlay('ca-bottom', '<div class="ca-box"><div class="ca-hd"><b>Send a photo or file</b><button type="button" class="ca-x" data-ca-close aria-label="Close">✕</button></div><div class="ca-tiles">' +
      t('photo', '📷', 'Camera', 'accept="image/*" capture="environment"') + t('photo', '🖼️', 'Photos', 'accept="image/*" multiple') + t('video', '🎬', 'Video', 'accept="video/*"') +
      t('doc', '📄', 'Document', 'accept=".' + DOC_EXT.join(',.') + '"') + t('voice', '🎤', 'Voice message') + '</div><p class="small muted center">🔒 <span>' + (ctx.group ? 'Only the members of this group can open it.' : 'Only you two can open it.') + '</span></p></div>');
    o.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-ca-in'), f = [].slice.call(e.target.files || []); if (!k || !f.length) return;
      o.close(); if (k === 'photo') photos(ctx, f); else if (k === 'video') video(ctx, f[0]); else doc(ctx, f[0]);
    });
    $('[data-ca-rec]', o).onclick = function () { o.close(); record(ctx); };
  }
  /** Last look before sending: who gets it, what goes, a few words. */
  function preview(ctx, body) {
    var o = overlay('ca-full', '<div class="ca-box ca-pv"><div class="ca-hd"><b><span>Send to</span> <span class="no-tr">' + esc(ctx.name) + '</span></b><button type="button" class="ca-x" data-ca-close aria-label="Close">✕</button></div>' +
      (ctx.group ? '<div class="small muted">👥 ' + esc(tf('{n} people will see this', { n: ctx.count })) + '</div>' : '') + '<div class="ca-body">' + body + '</div>' +
      '<div class="ca-foot"><input type="text" class="ca-cap" maxlength="300" placeholder="Add a few words (optional)"><button type="button" class="btn ok ca-go" disabled>➤ <span>Send</span></button></div></div>');
    o.items = [];
    $('.ca-go', o).onclick = function () {
      var c = $('.ca-cap', o).value.trim(); if (!o.items.length) return;
      o.items.forEach(function (it, i) { it.caption = i ? '' : c; enqueue(ctx.id, it); }); o.sent = true; o.close();
    };
    o.ready = function () { $('.ca-go', o).disabled = !o.items.length; };
    return o;
  }
  var SPIN = '<div class="spin"></div><div class="center small" data-ca-step>Please wait…</div>';
  function draw(img, max, q) {
    var w = img.naturalWidth || img.videoWidth || img.width, h = img.naturalHeight || img.videoHeight || img.height, k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return new Promise(function (ok, no) { c.toBlob(function (b) { if (b) ok({ blob: b, w: c.width, h: c.height }); else no(new Error('image')); }, 'image/jpeg', q); });
  }
  function image(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('image')); }; i.src = src; }); }
  /** 1600 px is sharp on any phone and about 300 KB. Drawing it again also removes the hidden GPS place. */
  function shrink(f) {
    var u = URL.createObjectURL(f);
    return image(u).then(function (i) { return draw(i, 1600, 0.82).then(function (b) { return draw(i, 480, 0.6).then(function (s) { return { kind: 'photo', name: 'photo.jpg', blob: b.blob, w: b.w, h: b.h, thumb: s.blob }; }); }); })
      .finally(function () { URL.revokeObjectURL(u); });
  }
  function photos(ctx, files) {
    var many = files.length > PHOTOS_MAX, bad = 0; files = files.slice(0, PHOTOS_MAX);
    var o = preview(ctx, SPIN);
    var show = function () {
      $('.ca-body', o).innerHTML = '<div class="ca-grid n' + Math.min(3, o.items.length) + '">' + o.items.map(function (it, i) { return '<div><img src="' + it.see + '" alt="">' + (o.items.length > 1 ? '<button type="button" class="ca-x" data-ca-rm="' + i + '" aria-label="Remove">✕</button>' : '') + '</div>'; }).join('') + '</div>';
      o.ready();
    };
    files.reduce(function (p, f) { // one after another: a phone has little memory
      return p.then(function () { return o.isConnected && shrink(f).then(function (it) { hide(it, 'see', URL.createObjectURL(it.thumb)); o.items.push(it); }, function () { bad++; }); });
    }, Promise.resolve()).then(function () {
      if (!o.isConnected) return;
      if (bad) B().toast(tr('A photo could not be opened. Please choose a JPG or PNG photo.'), true);
      else if (many) B().toast(tf('Only {n} photos at a time.', { n: PHOTOS_MAX }));
      if (!o.items.length) { o.close(); return; }
      show();
    });
    o.addEventListener('click', function (e) { var r = e.target.closest('[data-ca-rm]'); if (r) { o.items.splice(+r.getAttribute('data-ca-rm'), 1); show(); } });
  }
  function seconds(f) { // how long the video is, before any work is done
    return new Promise(function (ok) { var v = document.createElement('video'), u = URL.createObjectURL(f), end = function (n) { URL.revokeObjectURL(u); ok(n); }; v.preload = 'metadata'; v.onloadedmetadata = function () { end(isFinite(v.duration) ? v.duration : 0); }; v.onerror = function () { end(0); }; setTimeout(function () { end(0); }, 6000); v.src = u; });
  }
  function video(ctx, f) {
    var o = preview(ctx, SPIN);
    seconds(f).then(function (s) {
      if (s > VIDEO_MAX) throw E('This video is longer than 1 minute. Trim it in your gallery (Edit > Trim) and choose it again.');
      return B().prepareVideo(f, function (txt, n) { var el = $('[data-ca-step]', o); if (el) el.textContent = tr(txt) + (n < 1 ? ' ' + Math.round(n * 100) + '%' : ''); });
    }).then(function (v) {
      return fetch(v.data).then(function (r) { return r.blob(); }).then(function (blob) {
        if (blob.size > MAX.video * MB) throw E('This video is too large. Please trim it shorter.');
        return image(v.poster).then(function (i) { return draw(i, 480, 0.6); }).then(function (s) {
          if (!o.isConnected) return;
          var e = { 'video/webm': 'webm', 'video/quicktime': 'mov', 'video/3gpp': '3gp' }[v.mime] || 'mp4';
          o.items = [{ kind: 'video', name: 'video.' + e, blob: blob, w: s.w, h: s.h, sec: v.sec, thumb: s.blob }];
          $('.ca-body', o).innerHTML = '<video src="' + v.url + '" controls playsinline></video><div class="center small muted no-tr">' + clock(v.sec) + ' · ' + size(blob.size) + '</div>'; o.ready();
        });
      });
    }).catch(function (e) { if (o.isConnected) { o.close(); B().toast(e.message, true); } });
  }
  function doc(ctx, f) {
    if (DOC_EXT.indexOf(ext(f.name)) === -1) { B().toast(tr('This type of file cannot be sent. You can send PDF, Word, Excel, PowerPoint, text, photo and sound files.'), true); return; }
    if (f.size > MAX.doc * MB) { B().toast(tf('This file is too large. The largest is {n} MB.', { n: MAX.doc }), true); return; }
    if (!f.size) { B().toast(tr('This file could not be read. Please choose it again.'), true); return; }
    var o = preview(ctx, '<div class="ca-doc big"><span class="ca-ext no-tr">' + esc(ext(f.name).toUpperCase()) + '</span><span class="ca-dn"><b class="no-tr">' + esc(f.name) + '</b><small class="no-tr">' + size(f.size) + '</small></span></div>');
    var nm = f.name; if (nm.length > 80) nm = nm.slice(0, 70) + '.' + ext(nm);
    o.items = [{ kind: 'doc', name: nm, blob: f }]; o.ready();
  }

  /* ------------------------------ voice messages ------------------------------ */
  /** The recorder of "Tell a story" when it is there, else a small one of our own. Same shape. */
  function recorder(opt) {
    if (window.RMStory && window.RMStory.recorder) return window.RMStory.recorder(opt);
    var rec, stream, chunks = [], t0, timer, done;
    var off = function () { clearInterval(timer); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); };
    var stop = function () { if (rec && rec.state !== 'inactive') rec.stop(); return done; };
    return {
      start: function () {
        if (!window.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('no recorder'));
        return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }).then(function (s) {
          stream = s; var mt = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].filter(function (t) { return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t); })[0]; // mp4 first: every iPhone can play it
          rec = new MediaRecorder(s, mt ? { mimeType: mt, audioBitsPerSecond: 32000 } : {});
          rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
          done = new Promise(function (ok) { rec.onstop = function () { off(); var m = (rec.mimeType || mt || 'audio/webm').split(';')[0]; ok({ blob: new Blob(chunks, { type: m }), seconds: (Date.now() - t0) / 1000, mime: m }); }; });
          rec.start(1000); t0 = Date.now();
          timer = setInterval(function () { var n = (Date.now() - t0) / 1000; opt.onTime(n); if (n >= opt.max) stop(); }, 250);
        }).catch(function (e) { off(); throw e; });
      },
      stop: stop, cancel: function () { off(); if (rec && rec.state !== 'inactive') { rec.onstop = null; rec.stop(); } }
    };
  }
  function record(ctx) {
    audioStop();
    var o = preview(ctx, ''), body = $('.ca-body', o), r = null, ended = false, see = '';
    $('.ca-cap', o).style.visibility = 'hidden';
    var stop = function () {
      if (ended || !r) return; ended = true;
      r.stop().then(function (v) {
        r = null; if (!o.isConnected) return;
        if (!v || !v.blob || !v.blob.size) { B().toast(tr('Nothing was recorded. Please try again.'), true); start(); return; }
        var e = /mp4|m4a|aac/.test(v.mime || v.blob.type) ? 'm4a' : /ogg/.test(v.mime || v.blob.type) ? 'ogg' : 'webm';
        see = URL.createObjectURL(v.blob);
        o.items = [{ kind: 'voice', name: 'voice.' + e, blob: v.blob, sec: Math.max(1, v.seconds) }]; o.ready();
        body.innerHTML = '<audio controls src="' + see + '"></audio><div class="center"><button type="button" class="btn light" data-ca-again>🔄 <span>Record again</span></button></div>';
      });
    };
    var start = function () {
      o.items = []; o.ready(); ended = false; body.innerHTML = SPIN;
      r = recorder({ max: VOICE_MAX, onLevel: function () {}, onTime: function (n) { var t = $('.ca-time', o); if (t) t.textContent = clock(n) + ' / ' + clock(VOICE_MAX); if (n >= VOICE_MAX) stop(); } });
      r.start().then(function () {
        if (!o.isConnected) { if (r) r.cancel(); return; }
        body.innerHTML = '<button type="button" class="ca-rec" data-ca-stoprec aria-label="Stop">■</button><div class="ca-time no-tr">0:00 / ' + clock(VOICE_MAX) + '</div><div class="center">Speaking… press ■ when you finish</div>';
      }).catch(function (e) {
        r = null; if (!o.isConnected) return;
        body.innerHTML = window.RMStory && window.RMStory.micHelpHtml ? window.RMStory.micHelpHtml(e) : '<div class="warnbox">🎤 <span>The microphone is blocked. Tap the lock 🔒 next to the website address, allow the microphone, and try again.</span></div><div class="center"><button type="button" class="btn light" data-ca-again>🔄 <span>Try again</span></button></div>';
      });
    };
    o.addEventListener('click', function (e) { if (e.target.closest('[data-ca-stoprec]')) stop(); if (e.target.closest('[data-ca-again]')) start(); });
    o.onclose = function () { if (r && !ended) r.cancel(); if (see) URL.revokeObjectURL(see); };
    start();
  }
  var AU = { el: null, id: '', on: false, pct: 0 };
  var HUSH = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  function auPaint() {
    document.querySelectorAll('[data-ca-au]').forEach(function (d) {
      var mine = AU.id && d.getAttribute('data-ca-au') === AU.id;
      $('.ca-vb', d).textContent = mine && AU.load ? '…' : mine && AU.on ? '❚❚' : '▶'; $('.ca-vl i', d).style.width = (mine ? AU.pct : 0) + '%';
    });
  }
  function audioStop() { if (AU.el) AU.el.pause(); AU.on = false; AU.id = ''; AU.pct = 0; AU.load = false; auPaint(); }
  function voice(id) {
    var a = STATE[id] && STATE[id].a; if (!a) return;
    if (!AU.el) {
      var el = AU.el = new Audio();
      el.ontimeupdate = function () { if (!AU.on) return; AU.pct = Math.min(100, el.currentTime / (a_sec() || el.duration || 1) * 100); auPaint(); };
      el.onended = function () { if (AU.on) { AU.on = false; AU.pct = 0; auPaint(); } };
    }
    if (AU.id === id && AU.load) return;
    if (AU.id === id && AU.on) { AU.on = false; AU.el.pause(); auPaint(); return; }
    if (AU.id === id && AU.pct > 0) { AU.on = true; AU.el.play(); auPaint(); return; }
    audioStop(); AU.id = id; AU.load = true; auPaint();
    if (!BLOB[id]) { AU.el.src = HUSH; var h = AU.el.play(); if (h && h.catch) h.catch(function () {}); } // iPhone: allows sound now, while the finger is on the button
    file(a).then(function () {
      if (AU.id !== id) return; AU.load = false; AU.el.src = url(a); AU.on = true; auPaint(); return AU.el.play();
    }).catch(function (e) {
      if (AU.id !== id) return; AU.load = false; AU.on = false; auPaint();
      if (e.name === 'NotAllowedError') return; // loaded now: the next tap plays it
      if (e.name === 'NotSupportedError') { audioStop(); view(id); return; } // this phone cannot play it here: offer Save / Share
      if (e.name !== 'AbortError') { audioStop(); B().toast(e.message, true); }
    });
  }
  function a_sec() { var s = STATE[AU.id]; return s && s.a.d; }

  /* ------------------------------ opening ------------------------------ */
  function view(id) {
    var s = STATE[id]; if (!s) return; audioStop();
    var a = s.a, p = B().S.byId[s.from], pic = a.k === 'photo' || a.k === 'video';
    var o = overlay('ca-dark', '<div class="ca-top"><div><b class="no-tr">' + esc(p ? p.name : '') + '</b><small class="no-tr">' + esc(B().fmtDate(s.at)) + '</small></div><button type="button" class="ca-x" data-ca-close aria-label="Close">✕</button></div>' +
      '<div class="ca-stage">' + (pic && TH[id] ? '<img class="soft" src="' + TH[id] + '" alt="">' : pic ? '' : '<div class="ca-doc big"><span class="ca-ext no-tr">' + esc((ext(a.n) || 'file').toUpperCase()) + '</span><span class="ca-dn"><b class="no-tr">' + esc(a.n) + '</b><small class="no-tr">' + size(a.s) + '</small></span></div>') +
      '<div class="ca-load"><span class="ca-bar go"><i></i></span><b class="no-tr"></b></div></div>' + (a.c ? '<div class="ca-words no-tr">' + esc(a.c) + '</div>' : '') + '<div class="ca-acts"></div>');
    var go = function () {
      file(a, function (n) { var l = $('.ca-load', o); if (l && a.p > 1) { $('.ca-bar', l).classList.remove('go'); $('i', l).style.width = n * 100 + '%'; $('b', l).textContent = Math.round(n * 100) + '%'; } }).then(function (blob) {
        if (!o.isConnected) return;
        var u = url(a), st = $('.ca-stage', o); $('.ca-load', o).remove();
        if (a.k === 'photo') { st.innerHTML = '<img src="' + u + '" alt="">'; st.onclick = function (e) { if (e.target.tagName === 'IMG') st.classList.toggle('zoom'); }; }
        if (a.k === 'video') { st.innerHTML = '<video src="' + u + '" controls autoplay playsinline></video>'; $('video', st).onerror = function () { st.innerHTML = '<div class="ca-words">This phone cannot play this video here. Save it and open it from your gallery.</div>'; }; }
        var f = null; try { f = new File([blob], a.n, { type: a.m }); } catch (e) { /* old phone */ }
        var share = f && navigator.canShare && navigator.canShare({ files: [f] });
        $('.ca-acts', o).innerHTML = (/^(application\/pdf|text\/plain|image\/(jpeg|png|webp|gif)|audio\/)/.test(a.m) && !pic ? '<a class="btn ok" target="_blank" rel="noopener" href="' + u + '">📖 <span>Open</span></a>' : '') +
          '<a class="btn light" href="' + u + '" download="' + esc(a.n) + '">⬇️ <span>Save</span></a>' + (share ? '<button type="button" class="btn light" data-ca-share>📤 <span>Share</span></button>' : '');
        if (share) $('[data-ca-share]', o).onclick = function () { navigator.share({ files: [f] }).catch(function () { /* closed */ }); };
      }).catch(function (e) {
        if (!o.isConnected) return;
        var l = $('.ca-load', o); if (l) { l.innerHTML = '<div class="ca-words">' + esc(e.message) + '</div><button type="button" class="btn light" data-ca-reload>🔄 <span>Try again</span></button>'; $('[data-ca-reload]', l).onclick = function () { l.innerHTML = '<span class="ca-bar go"><i></i></span><b class="no-tr"></b>'; go(); }; }
      });
    };
    go();
  }

  /* ------------------------------ looks ------------------------------ */
  function css() {
    var st = document.createElement('style'); st.textContent = [
      '.chatform .ca-btn{font-size:21px}.chatform textarea{min-width:0;flex:1}@media (max-width:360px){.chatform{gap:5px}.chatform .btn{width:44px;height:44px}}',
      '.ca-pic{display:block;position:relative;width:230px;max-width:100%;padding:0;border:0;border-radius:10px;overflow:hidden;background:#dfe5e9;cursor:pointer;margin:0 0 2px}.ca-pic img{width:100%;height:100%;object-fit:cover;display:block}.ca-pic img:not([src]){visibility:hidden}.ca-none{font-size:40px}',
      '.ca-play{position:absolute;inset:0;margin:auto;width:52px;height:52px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;font-size:22px;display:flex;align-items:center;justify-content:center;padding-left:4px}.ca-len{position:absolute;left:6px;bottom:6px;background:rgba(0,0,0,.6);color:#fff;font-size:12px;border-radius:8px;padding:1px 7px}',
      '.ca-voice{display:flex;align-items:center;gap:9px;width:220px;max-width:100%}.ca-vb{width:44px;height:44px;border-radius:50%;border:0;background:var(--ok);color:#fff;font-size:16px;flex:none;cursor:pointer}.ca-vl{flex:1;height:5px;border-radius:5px;background:rgba(0,0,0,.15);overflow:hidden}.ca-vl i{display:block;height:100%;background:var(--ok)}.ca-vt{font-size:13px}',
      '.ca-doc{display:flex;align-items:center;gap:10px;width:240px;max-width:100%;border:0;background:rgba(0,0,0,.05);border-radius:10px;padding:9px;font:inherit;color:inherit;text-align:left;cursor:pointer;white-space:normal}.ca-ext{flex:none;min-width:44px;height:44px;padding:0 4px;border-radius:8px;background:#c0392b;color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center}.ca-dn{min-width:0}.ca-dn b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font-size:14px;line-height:1.3}.ca-dn small{opacity:.7}.ca-doc.big{width:100%;background:#fff;color:#1c2733;cursor:default}',
      '.ca-up{display:flex;align-items:center;gap:7px;font-size:12px;margin-top:4px}.ca-bar{flex:1;height:5px;border-radius:5px;background:rgba(0,0,0,.15);overflow:hidden;min-width:60px}.ca-bar[hidden]{display:block;visibility:hidden}.ca-bar i{display:block;height:100%;background:var(--ok);transition:width .3s}.ca-up.go .ca-bar i,.ca-bar.go i{width:35%!important;animation:caGo 1.1s ease-in-out infinite alternate}@keyframes caGo{from{margin-left:0}to{margin-left:65%}}',
      '.ca-x{border:0;background:rgba(0,0,0,.1);color:inherit;width:36px;height:36px;border-radius:50%;font-size:15px;cursor:pointer;flex:none}.ca-up .ca-x{width:30px;height:30px;font-size:12px}',
      '.ca-ov{position:fixed;inset:0;z-index:46;background:rgba(0,0,0,.5);display:flex;justify-content:center;align-items:flex-end}.ca-box{background:#fff;color:var(--text);width:min(520px,100%);max-height:96vh;max-height:96dvh;border-radius:18px 18px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom));box-sizing:border-box}@media (min-width:760px){.ca-ov:not(.ca-dark){align-items:center}.ca-box{border-radius:18px}}',
      '.ca-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:18px;margin-bottom:8px}.ca-hd b{overflow-wrap:anywhere}.ca-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.ca-t{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:92px;border-radius:14px;background:#f1f6f3;font-weight:600;font-size:14px;text-align:center;cursor:pointer;margin:0;padding:8px 4px;overflow:hidden;color:var(--text)}.ca-t i{font-style:normal;font-size:32px;line-height:1.15}.ca-t input,.ca-t button{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:0;padding:0;margin:0}.ca-t:focus-within{outline:3px solid var(--brand)}',
      '.ca-pv{display:flex;flex-direction:column}.ca-body{flex:1;min-height:0;overflow:auto;margin:8px 0}.ca-body video{display:block;width:100%;max-height:50vh;background:#000;border-radius:12px}.ca-body audio{width:100%;margin:12px 0}.ca-foot{display:flex;gap:8px}.ca-foot .ca-cap{flex:1;min-width:0;margin:0}.ca-foot .btn{flex:none;min-height:48px}',
      '.ca-grid{display:grid;gap:6px;grid-template-columns:repeat(3,minmax(0,1fr))}.ca-grid.n1{grid-template-columns:1fr}.ca-grid.n2{grid-template-columns:1fr 1fr}.ca-grid div{position:relative}.ca-grid img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;display:block}.ca-grid.n1 img{aspect-ratio:auto;max-height:50vh;object-fit:contain;background:#f1f3f5}.ca-grid .ca-x{position:absolute;top:5px;right:5px;background:rgba(0,0,0,.6);color:#fff}',
      '.ca-rec{display:block;margin:14px auto 8px;width:92px;height:92px;border-radius:50%;border:0;background:#d93636;color:#fff;font-size:34px;cursor:pointer;animation:caRec 1.4s infinite}@keyframes caRec{50%{box-shadow:0 0 0 14px rgba(217,54,54,.18)}}.ca-time{text-align:center;font-size:20px;font-weight:700}',
      '.ca-dark{background:#0b0f13;flex-direction:column;align-items:stretch;justify-content:flex-start;color:#fff}.ca-top{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 14px 10px}.ca-top b,.ca-top small{display:block}.ca-top small{opacity:.7}.ca-dark .ca-x{background:rgba(255,255,255,.18);width:44px;height:44px;font-size:18px}',
      '.ca-stage{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;overflow:auto;padding:0 10px}.ca-stage img,.ca-stage video{max-width:100%;max-height:100%;object-fit:contain}.ca-stage img.soft{width:100%;height:100%;filter:blur(5px)}.ca-stage.zoom{display:block;padding:0}.ca-stage.zoom img{max-width:none;max-height:none;width:230%}.ca-stage .ca-doc{max-width:420px}',
      '.ca-load{position:absolute;left:50%;bottom:12%;transform:translateX(-50%);width:min(240px,70%);display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px}.ca-load .ca-bar{background:rgba(255,255,255,.3)}.ca-words{padding:10px 16px;text-align:center;max-height:22vh;overflow:auto}.ca-acts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;padding:10px 12px calc(14px + env(safe-area-inset-bottom));min-height:50px}.ca-acts .btn{text-decoration:none;display:inline-flex;align-items:center;gap:5px}',
      '@media (max-width:340px){.ca-t{font-size:12px;padding:8px 2px}.ca-t span{max-width:100%;overflow-wrap:anywhere}}',
      '@media (prefers-reduced-motion:reduce){.ca-rec{animation:none}}'
    ].join('\n'); document.head.appendChild(st);
  }

  window.RMChatFiles = { button: button, bubble: bubble, paint: paint, waiting: waiting, attach: attach, retry: retry, line: line, forget: forget, _q: function () { return Q; } };
  function boot(n) {
    if (!B() || !B().ready()) { if (n < 600) setTimeout(function () { boot(n + 1); }, 500); return; }
    setTimeout(function () { tidy(); resume(); }, 3000);
  }
  function start() { css(); if (B() && B().addWords) B().addWords(WORDS); boot(0); }

  /* ------------------------------ words in Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) ------------------------------ */
  var WORDS = {
    "Send a photo or file": ["ഫോട്ടോയോ ഫയലോ അയയ്ക്കൂ", "फ़ोटो या फ़ाइल भेजें", "ಫೋಟೋ ಅಥವಾ ಫೈಲ್ ಕಳುಹಿಸಿ"],
    "Camera": ["ക്യാമറ", "कैमरा", "ಕ್ಯಾಮೆರಾ"],
    "Photos": ["ഫോട്ടോകൾ", "फ़ोटो", "ಫೋಟೋಗಳು"],
    "Photo": ["ഫോട്ടോ", "फ़ोटो", "ಫೋಟೋ"],
    "Video": ["വീഡിയോ", "वीडियो", "ವೀಡಿಯೊ"],
    "Document": ["ഡോക്യുമെന്റ്", "दस्तावेज़", "ದಾಖಲೆ"],
    "Voice message": ["ശബ്ദ സന്ദേശം", "आवाज़ का संदेश", "ಧ್ವನಿ ಸಂದೇಶ"],
    "Only the members of this group can open it.": ["ഈ ഗ്രൂപ്പിലുള്ളവർക്ക് മാത്രമേ ഇത് തുറക്കാനാകൂ.", "इसे सिर्फ़ इस ग्रुप के सदस्य खोल सकते हैं।", "ಈ ಗುಂಪಿನ ಸದಸ್ಯರು ಮಾತ್ರ ಇದನ್ನು ತೆರೆಯಬಹುದು."],
    "Only you two can open it.": ["നിങ്ങൾ രണ്ടുപേർക്ക് മാത്രമേ ഇത് തുറക്കാനാകൂ.", "इसे सिर्फ़ आप दोनों खोल सकते हैं।", "ನೀವಿಬ್ಬರು ಮಾತ್ರ ಇದನ್ನು ತೆರೆಯಬಹುದು."],
    "Send to": ["ആർക്ക്:", "किसे:", "ಯಾರಿಗೆ:"],
    "Send": ["അയയ്ക്കൂ", "भेजें", "ಕಳುಹಿಸಿ"],
    "{n} people will see this": ["{n} പേർ ഇത് കാണും", "{n} लोग इसे देखेंगे", "{n} ಜನರು ಇದನ್ನು ನೋಡುತ್ತಾರೆ"],
    "Add a few words (optional)": ["കുറച്ച് വാക്കുകൾ ചേർക്കാം (വേണമെങ്കിൽ)", "कुछ शब्द लिखें (ज़रूरी नहीं)", "ಕೆಲವು ಮಾತು ಸೇರಿಸಿ (ಬೇಕಿದ್ದರೆ)"],
    "Please wait…": ["കാത്തിരിക്കൂ…", "कृपया रुकें…", "ದಯವಿಟ್ಟು ಕಾಯಿರಿ…"],
    "A photo could not be opened. Please choose a JPG or PNG photo.": ["ഒരു ഫോട്ടോ തുറക്കാനായില്ല. JPG അല്ലെങ്കിൽ PNG ഫോട്ടോ തിരഞ്ഞെടുക്കൂ.", "एक फ़ोटो नहीं खुली। JPG या PNG फ़ोटो चुनें।", "ಒಂದು ಫೋಟೋ ತೆರೆಯಲಿಲ್ಲ. JPG ಅಥವಾ PNG ಫೋಟೋ ಆರಿಸಿ."],
    "Only {n} photos at a time.": ["ഒരു തവണ {n} ഫോട്ടോകൾ മാത്രം.", "एक बार में सिर्फ़ {n} फ़ोटो।", "ಒಮ್ಮೆಗೆ {n} ಫೋಟೋಗಳು ಮಾತ್ರ."],
    "This video is longer than 1 minute. Trim it in your gallery (Edit > Trim) and choose it again.": ["ഈ വീഡിയോ 1 മിനിറ്റിൽ കൂടുതലാണ്. ഗാലറിയിൽ (Edit > Trim) ചെറുതാക്കി വീണ്ടും തിരഞ്ഞെടുക്കൂ.", "यह वीडियो 1 मिनट से लंबा है। गैलरी में (Edit > Trim) छोटा करके फिर चुनें।", "ಈ ವೀಡಿಯೊ 1 ನಿಮಿಷಕ್ಕಿಂತ ಉದ್ದವಾಗಿದೆ. ಗ್ಯಾಲರಿಯಲ್ಲಿ (Edit > Trim) ಚಿಕ್ಕದಾಗಿಸಿ ಮತ್ತೆ ಆರಿಸಿ."],
    "This video is too large. Please trim it shorter.": ["ഈ വീഡിയോ വളരെ വലുതാണ്. കുറച്ചുകൂടി ചെറുതാക്കൂ.", "यह वीडियो बहुत बड़ा है। इसे छोटा करें।", "ಈ ವೀಡಿಯೊ ತುಂಬಾ ದೊಡ್ಡದಾಗಿದೆ. ಇನ್ನೂ ಚಿಕ್ಕದಾಗಿಸಿ."],
    "This type of file cannot be sent. You can send PDF, Word, Excel, PowerPoint, text, photo and sound files.": ["ഇത്തരം ഫയൽ അയയ്ക്കാനാവില്ല. PDF, Word, Excel, PowerPoint, ടെക്സ്റ്റ്, ഫോട്ടോ, ശബ്ദ ഫയലുകൾ അയയ്ക്കാം.", "इस तरह की फ़ाइल नहीं भेज सकते। PDF, Word, Excel, PowerPoint, टेक्स्ट, फ़ोटो और आवाज़ की फ़ाइलें भेज सकते हैं।", "ಈ ರೀತಿಯ ಫೈಲ್ ಕಳುಹಿಸಲಾಗದು. PDF, Word, Excel, PowerPoint, ಪಠ್ಯ, ಫೋಟೋ ಮತ್ತು ಧ್ವನಿ ಫೈಲ್ ಕಳುಹಿಸಬಹುದು."],
    "This type of file cannot be sent.": ["ഇത്തരം ഫയൽ അയയ്ക്കാനാവില്ല.", "इस तरह की फ़ाइल नहीं भेज सकते।", "ಈ ರೀತಿಯ ಫೈಲ್ ಕಳುಹಿಸಲಾಗದು."],
    "This file is too large. The largest is {n} MB.": ["ഈ ഫയൽ വളരെ വലുതാണ്. {n} MB വരെ അയയ്ക്കാം.", "यह फ़ाइल बहुत बड़ी है। {n} MB तक भेज सकते हैं।", "ಈ ಫೈಲ್ ತುಂಬಾ ದೊಡ್ಡದು. {n} MB ವರೆಗೆ ಕಳುಹಿಸಬಹುದು."],
    "This file is too large.": ["ഈ ഫയൽ വളരെ വലുതാണ്.", "यह फ़ाइल बहुत बड़ी है।", "ಈ ಫೈಲ್ ತುಂಬಾ ದೊಡ್ಡದು."],
    "This file could not be read. Please choose it again.": ["ഈ ഫയൽ വായിക്കാനായില്ല. വീണ്ടും തിരഞ്ഞെടുക്കൂ.", "यह फ़ाइल नहीं पढ़ी जा सकी। फिर से चुनें।", "ಈ ಫೈಲ್ ಓದಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಆರಿಸಿ."],
    "This file is not there any more.": ["ഈ ഫയൽ ഇപ്പോൾ ഇല്ല.", "यह फ़ाइल अब नहीं है।", "ಈ ಫೈಲ್ ಈಗ ಇಲ್ಲ."],
    "That is a lot of files for one day. Please try again tomorrow.": ["ഇന്ന് ധാരാളം ഫയലുകൾ അയച്ചു. നാളെ വീണ്ടും ശ്രമിക്കൂ.", "आज बहुत फ़ाइलें भेज दीं। कल फिर कोशिश करें।", "ಇಂದು ತುಂಬಾ ಫೈಲ್ ಕಳುಹಿಸಿದ್ದೀರಿ. ನಾಳೆ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
    "Attachments are switched off by the admin.": ["ഫയൽ അയയ്ക്കുന്നത് അഡ്മിൻ ഓഫ് ചെയ്തിരിക്കുന്നു.", "फ़ाइल भेजना एडमिन ने बंद किया है।", "ಫೈಲ್ ಕಳುಹಿಸುವುದನ್ನು ಅಡ್ಮಿನ್ ನಿಲ್ಲಿಸಿದ್ದಾರೆ."],
    "Attachments need the new Apps Script. Ask the admin to update it.": ["ഫയൽ അയയ്ക്കാൻ പുതിയ Apps Script വേണം. അഡ്മിനോട് പറയൂ.", "फ़ाइल भेजने के लिए नया Apps Script चाहिए। एडमिन से कहें।", "ಫೈಲ್ ಕಳುಹಿಸಲು ಹೊಸ Apps Script ಬೇಕು. ಅಡ್ಮಿನ್‌ಗೆ ಹೇಳಿ."],
    "Speaking… press ■ when you finish": ["സംസാരിക്കൂ… തീരുമ്പോൾ ■ അമർത്തൂ", "बोलिए… पूरा होने पर ■ दबाएँ", "ಮಾತನಾಡಿ… ಮುಗಿದಾಗ ■ ಒತ್ತಿ"],
    "Record again": ["വീണ്ടും റെക്കോർഡ് ചെയ്യൂ", "फिर से रिकॉर्ड करें", "ಮತ್ತೆ ರೆಕಾರ್ಡ್ ಮಾಡಿ"],
    "Try again": ["വീണ്ടും ശ്രമിക്കൂ", "फिर कोशिश करें", "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ"],
    "Nothing was recorded. Please try again.": ["ഒന്നും റെക്കോർഡ് ആയില്ല. വീണ്ടും ശ്രമിക്കൂ.", "कुछ रिकॉर्ड नहीं हुआ। फिर कोशिश करें।", "ಏನೂ ರೆಕಾರ್ಡ್ ಆಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
    "The microphone is blocked. Tap the lock 🔒 next to the website address, allow the microphone, and try again.": ["മൈക്രോഫോൺ തടഞ്ഞിരിക്കുന്നു. വെബ്സൈറ്റ് വിലാസത്തിനടുത്തുള്ള 🔒 തൊട്ട് മൈക്രോഫോൺ അനുവദിച്ച് വീണ്ടും ശ്രമിക്കൂ.", "माइक बंद है। वेबसाइट के पते के पास 🔒 दबाएँ, माइक की अनुमति दें और फिर कोशिश करें।", "ಮೈಕ್ ತಡೆಯಲಾಗಿದೆ. ವೆಬ್‌ಸೈಟ್ ವಿಳಾಸದ ಬಳಿ 🔒 ಒತ್ತಿ, ಮೈಕ್ ಅನುಮತಿಸಿ, ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."],
    "This phone cannot play this video here. Save it and open it from your gallery.": ["ഈ ഫോണിൽ വീഡിയോ ഇവിടെ പ്ലേ ആകുന്നില്ല. സേവ് ചെയ്ത് ഗാലറിയിൽ നിന്ന് തുറക്കൂ.", "यह फ़ोन वीडियो यहाँ नहीं चला सकता। सेव करके गैलरी से खोलें।", "ಈ ಫೋನ್ ಇಲ್ಲಿ ವೀಡಿಯೊ ತೋರಿಸಲಾಗದು. ಉಳಿಸಿ ಗ್ಯಾಲರಿಯಿಂದ ತೆರೆಯಿರಿ."],
    "Open": ["തുറക്കൂ", "खोलें", "ತೆರೆಯಿರಿ"],
    "Save": ["സേവ് ചെയ്യൂ", "सेव करें", "ಉಳಿಸಿ"],
    "Share": ["പങ്കിടൂ", "शेयर करें", "ಹಂಚಿ"]
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
})();
