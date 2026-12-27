/* RM_RECAP (27 Dec, Ansar: "Recap 2026, you and your family, a video like Google Photos, choice of 4 music, in RootMap memories, login is a must").
 * The video is drawn on this phone from the photos that are already in RootMap. Nothing is uploaded unless the person posts or shares it.
 * The four tunes are our own, made from the notes below: no music file, no rights of anybody else. Each tune has its own colours. */
(function () {
  'use strict';
  var YEAR = 2026, UNTIL = Date.parse('2027-02-01'), W = 720, H = 1280, MAX = 56, KH = 'rm_recap_hide_v1', KM = 'rm_recap_mood_v1';
  var B = function () { return window.RM_BRIDGE; }, S = function () { return B().S; }, P = function (id) { return S().byId && S().byId[id]; }, $ = function (q, r) { return (r || document).querySelector(q); };
  var esc = function (s) { return B().esc(s); }, tr = function (s) { return B().trText(s); }, tf = function (s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); };
  var ls = function (k, d) { try { return JSON.parse(localStorage.getItem(k) || '') || d; } catch (e) { return d; } }, put = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full */ } };
  var hasPic = function (p) { return !!p && /^https:\/\//i.test(p.photo_url || ''); }, first = function (p) { var s = String(p.name || '').trim().split(/\s+/)[0]; return s.charAt(0).toUpperCase() + s.slice(1); };
  var on = function () { return Date.now() < UNTIL; };

  /* ------------------------------ colours ------------------------------ */
  var MOODS = [
    { k: 'warm', ico: '🏡', t: 'Warm home', d: 'Harp and strings', bg: ['#fff3e0', '#f3bf86'], ink: '#4a2415', acc: '#c14f36', acc2: '#2f6f62', card: '#fffaf2' },
    { k: 'happy', ico: '🌞', t: 'Happy days', d: 'Guitar and claps', bg: ['#fff7cf', '#ffcb45'], ink: '#123848', acc: '#f25c4b', acc2: '#0f938b', card: '#ffffff' },
    { k: 'party', ico: '🪔', t: 'Celebration', d: 'Drums and oud', bg: ['#7a1540', '#2b0616'], ink: '#ffeccb', acc: '#ffb62e', acc2: '#ef5a8c', card: '#fff6e4' },
    { k: 'night', ico: '🌙', t: 'Quiet evening', d: 'Soft piano', bg: ['#152a5c', '#40296b'], ink: '#f3eeff', acc: '#ffd48a', acc2: '#8fb8ff', card: '#f7f4ff' }
  ];

  /* ------------------------------ the music ------------------------------ */
  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  var BEAT = { warm: 0.8, happy: 60 / 112, party: 60 / 104, night: 60 / 74 };
  /* chords: [bass, notes]; tune: [beat, note, length]. Numbers are piano keys (60 = middle C). */
  var TUNES = {
    warm: { bar: 3, ch: [[38, [57, 62, 66]], [45, [57, 61, 64]], [47, [59, 62, 66]], [43, [55, 59, 62]], [38, [57, 62, 66]], [43, [59, 62, 67]], [40, [55, 59, 64]], [45, [57, 61, 64]]],
      tu: [[[0, 78], [2, 81]], [[0, 76], [2, 73]], [[0, 74], [1, 76], [2, 78]], [[0, 74]], [[0, 78], [2, 81]], [[0, 83], [2, 81]], [[0, 79], [1, 78], [2, 76]], [[0, 76]]] },
    happy: { bar: 4, ch: [[43, [55, 59, 62, 67]], [38, [54, 57, 62, 66]], [40, [55, 59, 64, 67]], [36, [55, 60, 64, 67]], [43, [55, 59, 62, 67]], [38, [54, 57, 62, 66]], [36, [55, 60, 64, 67]], [38, [54, 57, 62, 66]]],
      tu: [[[0, 79], [1, 83], [1.5, 81], [2, 79], [3, 74]], [[0, 78], [1, 81], [2, 78], [3, 74]], [[0, 76], [1, 79], [1.5, 78], [2, 76], [3, 71]], [[0, 72], [1, 76], [2, 79]], [[0, 83], [.5, 83], [1, 81], [2, 79], [3, 81]], [[0, 78], [1.5, 79], [2, 81]], [[0, 84], [1, 83], [2, 81], [3, 79]], [[0, 81], [1, 78], [2, 74]]] },
    party: { bar: 4, ch: [[38, [50, 57, 62]], [38, [50, 57, 62]], [43, [55, 58, 62]], [38, [50, 57, 62]], [36, [55, 60, 64]], [39, [55, 58, 63]], [36, [55, 60, 64]], [38, [50, 57, 62]]],
      tu: [[[0, 74], [.5, 75], [1, 78], [2, 79], [2.5, 78], [3, 75]], [[0, 74], [1, 69], [1.5, 72], [2, 74]], [[0, 79], [.5, 81], [1, 82], [2, 81], [2.5, 79], [3, 78]], [[0, 75], [.5, 78], [1, 74], [2, 74]], [[0, 76], [.5, 79], [1, 84], [2, 82], [3, 79]], [[0, 79], [1, 78], [1.5, 79], [2, 75], [3, 74]], [[0, 72], [.5, 74], [1, 76], [2, 79], [3, 76]], [[0, 75], [.5, 78], [1, 75], [1.5, 74], [2, 74]]] },
    night: { bar: 4, ch: [[41, [57, 60, 64, 67]], [40, [55, 59, 62, 67]], [38, [53, 57, 60, 65]], [36, [55, 59, 64, 67]], [41, [57, 60, 64, 67]], [43, [53, 57, 59, 65]], [36, [55, 59, 64, 67]], [45, [55, 60, 64, 67]]],
      tu: [[[.5, 76], [1.5, 79], [2.5, 81]], [[0, 79], [2, 74]], [[.5, 77], [1.5, 76], [2, 72]], [[0, 74], [1.5, 76], [3, 71]], [[.5, 81], [1, 79], [2.5, 76]], [[0, 77], [1, 74], [2, 71]], [[0, 72], [1.5, 76], [2, 79]], [[0, 76]]] }
  };
  /** The tune as sound, about a second of work: every note is made once and then only added where it is played. Made once for each mood; the video fades it out at its own end. */
  function compose(k, sec) {
    var R = 32000, N = Math.ceil(sec * R), mix = new Float32Array(N), m = TUNES[k], q = BEAT[k], made = {}, PI2 = Math.PI * 2, i;
    var note = function (key, d, f) { if (!made[key]) { var a = made[key] = new Float32Array(Math.ceil(d * R)), e = Math.min(a.length, 0.02 * R); f(a); for (var z = 0; z < e; z++) a[a.length - 1 - z] *= z / e; } return made[key]; };
    var put1 = function (a, t, v) { var p = Math.round(t * R), n = Math.min(a.length, N - p); for (var z = 0; z < n; z++) mix[p + z] += a[z] * v; };
    var sine = function (a, f, v, at, d) { var w = PI2 * f / R, c = 2 * Math.cos(w), y1 = 0, y2 = -Math.sin(w), y, g = 1, dg = Math.exp(-6.5 / (d * R)), n = a.length, at0 = at * R; for (var z = 0; z < n; z++) { y = c * y1 - y2; y2 = y1; y1 = y; a[z] += y2 * v * g * (z < at0 ? z / at0 : 1); g *= dg; } };
    /** A plucked string (Karplus and Strong): a short noise goes round and gets softer. */
    var pluck = function (a, f, hold, soft) { var D = R / f - 0.5, n = Math.floor(D), fr = D - n, r = new Float32Array(n + 2), p = 0, L = n + 2, z, x = 0, s1 = 0, seed = 7; for (z = 0; z < L; z++) { seed = (seed * 16807) % 2147483647; x += soft * ((seed / 1073741823.5 - 1) - x); r[z] = x; } var len = a.length; for (z = 0; z < len; z++) { var i0 = p - n + L, i1 = i0 - 1, v = r[i0 % L] * (1 - fr) + r[i1 % L] * fr, o = (v + s1) * 0.5 * hold; s1 = v; r[p] = o; a[z] = v; p = (p + 1) % L; } };
    var noise = function (a, f, d, high) { var w = PI2 * f / R, c = Math.cos(w), al = Math.sin(w) / 1.8, a0 = 1 + al, b0 = high ? (1 + c) / 2 / a0 : al / a0, b1 = high ? -(1 + c) / a0 : 0, b2 = high ? b0 : -b0, a1 = -2 * c / a0, a2 = (1 - al) / a0, x1 = 0, x2 = 0, y1 = 0, y2 = 0, seed = 11; for (var z = 0; z < a.length; z++) { seed = (seed * 16807) % 2147483647; var x = seed / 1073741823.5 - 1, y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; a[z] = y * Math.exp(-6.5 * z / (d * R)); } };
    var harp = function (n, t, v) { put1(note('h' + n, 1.7, function (a) { sine(a, hz(n), 1, 0.008, 1.7); sine(a, hz(n) * 2, 0.22, 0.008, 0.9); sine(a, hz(n) * 3, 0.08, 0.005, 0.5); }), t, v); };
    var guitar = function (n, t, v) { put1(note('g' + n, 1, function (a) { pluck(a, hz(n), 0.992, 0.45); }), t, v * 4.2); };
    var oud = function (n, t, v) { var a = note('o' + n, 0.9, function (b) { pluck(b, hz(n - 12), 0.988, 0.3); }); put1(a, t, v * 5.5); put1(a, t + 0.09, v * 2); put1(note('p' + n, 0.6, function (b) { pluck(b, hz(n), 0.985, 0.35); }), t, v * 2.4); };
    var piano = function (n, t, v, d) { put1(note('k' + n + d, d, function (a) { [1, 0.32, 0.12, 0.05].forEach(function (x, h) { sine(a, hz(n) * (h + 1), x, 0.006, d / (h + 1)); }); }), t, v); };
    var pad = function (n, t, d, v) { put1(note('s' + n, d + 0.7, function (a) { [-5, 5].forEach(function (c) { var f = hz(n) * Math.pow(2, c / 1200); sine(a, f, 1, 0.01, 1e4); sine(a, f * 2, 0.1, 0.01, 1e4); sine(a, f * 3, 0.09, 0.01, 1e4); }); for (var z = 0, l = a.length; z < l; z++) { var x = z / R; a[z] *= x < 0.5 ? x / 0.5 : x > d ? Math.max(0, 1 - (x - d) / 0.7) : 1; } }), t, v); };
    var bass = function (n, t, d, v) { put1(note('b' + n + d, d, function (a) { sine(a, hz(n), 1.6, 0.01, d); sine(a, hz(n) * 2, 0.45, 0.01, d * 0.7); sine(a, hz(n) * 3, 0.2, 0.01, d * 0.5); }), t, v); };
    var hit = function (t, f0, f1, v, d) { put1(note('d' + f0 + d, d, function (a) { var ph = 0; for (var z = 0; z < a.length; z++) { ph += PI2 * f0 * Math.pow(f1 / f0, Math.min(1, z / (d * 0.6 * R))) / R; a[z] = Math.sin(ph) * Math.exp(-6 * z / (d * R)); } }), t, v); };
    var tss = function (t, f, v, d, high) { put1(note('n' + f + d, d, function (a) { noise(a, f, d, high); }), t, v); };
    var clap = function (t, v) { [0, 0.012, 0.026].forEach(function (d) { tss(t + d, 1500, v, 0.09); }); };
    var L = m.bar * q, n = Math.ceil(sec / L);
    for (var b = 0; b < n; b++) {
      var t0 = b * L, c = m.ch[b % 8], tu = m.tu[b % 8], full = b >= 2, soft = b % 16 >= 8 ? 1 : 0; if (t0 > sec - 0.3) break;
      if (k === 'warm') {
        pad(c[0] + 12, t0, L, 0.05); c[1].forEach(function (x) { pad(x, t0, L, 0.026); });
        [c[0] + 12, c[1][0], c[1][1], c[1][2], c[1][1], c[1][0]].forEach(function (x, j) { harp(x, t0 + j * q / 2, j ? 0.08 : 0.12); });
        tu.forEach(function (x) { harp(x[1], t0 + x[0] * q, 0.17); if (soft) harp(x[1] - 12, t0 + x[0] * q, 0.07); });
      } else if (k === 'happy') {
        [0, 1, 1.5, 2.5, 3, 3.5].forEach(function (x, j) { c[1].forEach(function (y, z) { guitar(y, t0 + x * q + (j % 2 ? 3 - z : z) * 0.011, j ? 0.05 : 0.07); }); });
        bass(c[0], t0, q * 1.3, 0.16); bass(c[0] + 7, t0 + 2 * q, q, 0.12);
        if (full) { hit(t0, 130, 48, 0.42, 0.22); hit(t0 + 2 * q, 130, 48, 0.36, 0.22); clap(t0 + q, 0.13); clap(t0 + 3 * q, 0.13); for (var s = 0; s < 8; s++) tss(t0 + s * q / 2, 7500, s % 2 ? 0.05 : 0.03, 0.05, true); }
        tu.forEach(function (x) { var t = t0 + x[0] * q; put1(note('w' + x[1], 0.6, function (a) { sine(a, hz(x[1]), 1, 0.03, 0.6); }), t, 0.15); put1(note('w' + (x[1] + 12), 0.6, function (a) { sine(a, hz(x[1] + 12), 1, 0.03, 0.6); }), t, soft ? 0.06 : 0.025); });
      } else if (k === 'party') {
        bass(c[0], t0, q * 1.5, 0.15); bass(c[0], t0 + 2 * q, q * 1.2, 0.12); c[1].forEach(function (x) { pad(x, t0, L, 0.016); });
        [0, 2].forEach(function (x) { hit(t0 + x * q, 175, 72, 0.5, 0.3); }); // the big sound of the duff, then the light ones
        [0.5, 1.5, 3].concat(full ? [2.75, 3.5, 3.75] : []).forEach(function (x) { tss(t0 + x * q, 2300, 0.17, 0.07); hit(t0 + x * q, 420, 300, 0.09, 0.06); });
        if (full) { for (var z = 0; z < 8; z++) tss(t0 + z * q / 2, 8800, z % 2 ? 0.055 : 0.03, 0.07, true); clap(t0 + q, 0.08); clap(t0 + 3 * q, 0.1); }
        tu.forEach(function (x) { oud(x[1], t0 + x[0] * q, 0.13); if (soft) oud(x[1] + 12, t0 + x[0] * q, 0.035); });
      } else {
        c[1].forEach(function (x, j) { piano(x, t0 + j * 0.03, 0.055, 2.4); piano(x, t0 + 2.5 * q + j * 0.02, 0.03, 1.2); }); bass(c[0], t0, q * 2.4, 0.13); pad(c[1][1], t0, L, 0.014); pad(c[1][3], t0, L, 0.012);
        if (full) { hit(t0, 100, 45, 0.3, 0.2); hit(t0 + 2.5 * q, 100, 45, 0.2, 0.2); tss(t0 + q, 1900, 0.06, 0.13); tss(t0 + 3 * q, 1900, 0.06, 0.13); for (var y = 0; y < 8; y++) tss(t0 + (y / 2 + (y % 2 ? 0.08 : 0)) * q, 6500, 0.018, 0.04, true); }
        tu.forEach(function (x) { piano(x[1], t0 + x[0] * q, 0.12, 1.5); });
      }
    }
    // a little room: an echo that gets darker, a bit different left and right
    var out = [0, 1].map(function (ch) { var o = new Float32Array(N), D = Math.round((k === 'night' ? q * 0.75 : 0.21) * R * (ch ? 1.13 : 1)), e = new Float32Array(D), lp = 0, wet = k === 'party' ? 0.2 : 0.32, p = 0; for (i = 0; i < N; i++) { lp += 0.35 * (e[p] - lp); e[p] = mix[i] + lp * 0.36; p = p + 1 === D ? 0 : p + 1; o[i] = Math.tanh((mix[i] + lp * wet) * VOL[k]) * 0.9; } return o; });
    return new Promise(function (ok) { var b = new AudioBuffer({ length: N, numberOfChannels: 2, sampleRate: R }); b.copyToChannel(out[0], 0); b.copyToChannel(out[1], 1); ok(b); });
  }
  var VOL = { warm: 1.35, happy: 1.3, party: 1.25, night: 2.1 };

  /* ------------------------------ who and what is in the video ------------------------------ */
  function people() {
    var me = B().meId(), st = S(), d = st.data, ok = function (id) { return P(id) && !B().isPh(P(id)); }, u = function (l) { return l.filter(function (x, i) { return x && ok(x) && l.indexOf(x) === i; }); }, pic1 = function (a, b) { return hasPic(P(b)) - hasPic(P(a)); };
    var p = P(me), sp = u((st.unionsOf[me] || []).filter(function (x) { return !/divorc|separat/i.test(x.union.status || ''); }).map(function (x) { return x.spouseId; })).slice(0, 3), kids = u(st.childrenOf[me] || []), gk = u([].concat.apply([], kids.map(function (k) { return st.childrenOf[k] || []; }))).sort(pic1);
    var par = u([p.father_id, p.mother_id]), sib = u([].concat.apply([], par.map(function (x) { return st.childrenOf[x] || []; })).filter(function (x) { return x !== me; })).sort(pic1);
    var near = {}; [me].concat(sp, kids, gk, par, sib).forEach(function (x) { near[x] = 1; });
    var hits = function (m) { var l = [m.uploader_id, m.about_id].concat(m.tagged_ids || []), n = 0; l.forEach(function (x) { if (near[x]) n++; if (x === me) n += 2; }); return n; };
    var mem = (d.memories || []).filter(function (m) { return (m.photo_url || m.thumb_url) && !m.link_url && !m.video_id /* also no older recap inside a recap */ && !/^T~/.test(m.id) && hits(m); }).sort(function (a, b) { return hits(b) - hits(a) || (a.created_at < b.created_at ? 1 : -1); }).slice(0, 7);
    var more = d.people.filter(function (x) { return !near[x.id] && hasPic(x) && ok(x.id); }).slice(0, 6).map(function (x) { return x.id; });
    return { me: me, sp: sp, kids: kids.slice(0, 9), nk: kids.length, gk: gk.slice(0, 9), ng: gk.length, par: par, sib: sib.slice(0, 8), ns: sib.length, mem: mem, more: more, all: d.people.filter(function (x) { return !B().isPh(x); }).length };
  }
  var REP = {}; // photos changed for the video (Ansar, 27 Dec: "ask the user to replace the existing pic"): key -> image
  var PIC = {}; // key -> image, null = could not be loaded
  function img(u) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = u; }); }
  function grab(k) {
    if (PIC[k] !== undefined) return Promise.resolve(); var a = k.split(':');
    var one = function (n) { return B().api('shareImage', { kind: a[0], id: a[1] }).then(function (r) { return r && r.b64 ? img('data:' + (r.mime || 'image/jpeg') + ';base64,' + r.b64) : null; }).catch(function () { return n ? one(n - 1) : null; }); };
    return one(1).then(function (i) { PIC[k] = i; });
  }
  function keys(L) { var l = ['p:' + L.me].concat([].concat(L.sp, L.kids, L.par, L.sib, L.gk).map(function (x) { return 'p:' + x; }), L.mem.map(function (m) { return 'm:' + m.id; }), L.more.map(function (x) { return 'p:' + x; })); return l.filter(function (k, i) { return l.indexOf(k) === i && (k[0] === 'm' || hasPic(P(k.slice(2)))); }); }
  /** Everybody and every memory that has a place in the video, with or without a photo, in the order of the video. */
  function all(L) { var l = [L.me].concat(L.sp, L.kids, L.gk, L.par, L.sib).map(function (x) { return 'p:' + x; }).concat(L.mem.map(function (m) { return 'm:' + m.id; })), k = keys(L); return l.concat(k).filter(function (x, i, a) { return a.indexOf(x) === i; }); }
  function gather(L, step) {
    var l = keys(L), n = 0, i = 0, w = function () { if (i >= l.length) return Promise.resolve(); return grab(l[i++]).then(function () { step(++n / l.length); return w(); }); };
    return Promise.all([w(), w(), w(), w(), w()]);
  }

  /* ------------------------------ drawing ------------------------------ */
  var X, C, Mo; // context, content, mood
  var cl = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; }, out3 = function (v) { v = cl(v); return 1 - Math.pow(1 - v, 3); }, back = function (v) { v = cl(v); var c = 1.7; return 1 + (c + 1) * Math.pow(v - 1, 3) + c * Math.pow(v - 1, 2); }, io = function (v) { v = cl(v); return v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2; };
  var rnd = function (n) { var x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  var FONT = 'Georgia,"Noto Serif","Noto Serif Malayalam","Noto Sans Malayalam","Noto Serif Devanagari","Noto Serif Kannada",serif';
  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); X.beginPath(); X.moveTo(x + r, y); X.arcTo(x + w, y, x + w, y + h, r); X.arcTo(x + w, y + h, x, y + h, r); X.arcTo(x, y + h, x, y, r); X.arcTo(x, y, x + w, y, r); X.closePath(); }
  function cover(i, x, y, w, h, z, fx, fy) { z = z || 1; var k = Math.max(w / i.width, h / i.height) * z, iw = w / k, ih = h / k; X.drawImage(i, (i.width - iw) * (fx == null ? 0.5 : fx), (i.height - ih) * (fy == null ? 0.35 : fy), iw, ih, x, y, w, h); }
  /** A person: the photo, or the first letter on a soft colour. Shape is what rr() drew. */
  function face(id, x, y, w, h, r, z) {
    var i = pic('p:' + id), p = P(id); X.save(); rr(x, y, w, h, r); X.clip();
    if (i) cover(i, x, y, w, h, z || 1); else {
      var g = X.createLinearGradient(x, y, x + w, y + h), c = p.gender === 'female' ? ['#f3b6c2', '#c96b86'] : ['#a9c9e8', '#4f7fae']; g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); X.fillStyle = g; X.fillRect(x, y, w, h);
      X.fillStyle = 'rgba(255,255,255,.95)'; X.font = '700 ' + Math.min(w, h) * 0.46 + 'px ' + FONT; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(first(p).charAt(0).toUpperCase(), x + w / 2, y + h / 2 + 4);
    }
    X.restore();
  }
  function pic(k) { return C.hide[k] ? null : REP[k] || PIC[k] || null; }
  function card(x, y, w, h, r, c) { X.fillStyle = 'rgba(0,0,0,.16)'; rr(x + 4, y + 12, w, h, r); X.fill(); X.fillStyle = c || Mo.card; rr(x, y, w, h, r); X.fill(); }
  function fit(s, size, max, b) { do { X.font = (b || 700) + ' ' + size + 'px ' + FONT; size -= 2; } while (X.measureText(s).width > max && size > 22); }
  /** Lines come up one after the other. */
  function say(s, y, size, t, o) {
    o = o || {}; var a = out3(t / 0.6); if (a <= 0 || !s) return; X.save(); X.globalAlpha *= a; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; X.fillStyle = o.c || Mo.ink; var max = o.w || W - 90, wd = String(s).split(' '), l = [''];
    X.font = (o.b || 700) + ' ' + size + 'px ' + FONT; if (X.measureText(s).width > max && wd.length > 2 && !o.one) { wd.forEach(function (x) { var q = (l[l.length - 1] + ' ' + x).trim(); if (X.measureText(q).width > max && l[l.length - 1] && l.length < 3) l.push(x); else l[l.length - 1] = q; }); } else l = [String(s)];
    if (o.up) y -= (l.length - 1) * size * 1.15; l.forEach(function (x, i) { fit(x, size, max, o.b); X.fillText(x, o.x || W / 2, y + i * size * 1.15 + (1 - a) * 34); }); X.restore();
  }
  function heart(x, y, s, c) { X.save(); X.translate(x, y); X.scale(s, s); X.fillStyle = c; X.beginPath(); X.moveTo(0, 30); X.bezierCurveTo(-60, -10, -34, -56, 0, -26); X.bezierCurveTo(34, -56, 60, -10, 0, 30); X.fill(); X.restore(); }
  /** The ground of every scene: soft light, and small things that move: leaves, paper, garlands with sparks, stars. */
  function ground(T) {
    var g = X.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, Mo.bg[0]); g.addColorStop(1, Mo.bg[1]); X.fillStyle = g; X.fillRect(0, 0, W, H); var i, x, y, s, k = Mo.k;
    X.globalAlpha = k === 'party' || k === 'night' ? 0.16 : 0.3; [[0.2, 0.18, 300], [0.9, 0.55, 380], [0.15, 0.9, 340]].forEach(function (b, j) { x = b[0] * W + Math.sin(T * 0.3 + j * 2) * 50; y = b[1] * H + Math.cos(T * 0.25 + j) * 50; var q = X.createRadialGradient(x, y, 0, x, y, b[2]); q.addColorStop(0, j === 1 ? Mo.acc2 : k === 'warm' || k === 'happy' ? '#fff' : Mo.acc); q.addColorStop(1, 'rgba(255,255,255,0)'); X.fillStyle = q; X.fillRect(x - b[2], y - b[2], b[2] * 2, b[2] * 2); }); X.globalAlpha = 1;
    if (k === 'night') {
      for (i = 0; i < 60; i++) { X.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(T * (0.6 + rnd(i)) + i)); X.fillStyle = '#fff'; s = 1.2 + rnd(i + 90) * 2.2; X.beginPath(); X.arc(rnd(i) * W, rnd(i + 40) * H, s, 0, 7); X.fill(); } X.globalAlpha = 1;
      X.fillStyle = Mo.acc; X.beginPath(); X.arc(W - 92, 104, 40, 0, 7); X.fill(); X.fillStyle = '#1a2b5e'; X.beginPath(); X.arc(W - 110, 94, 36, 0, 7); X.fill();
    } else if (k === 'party') {
      for (i = 0; i < 26; i++) { s = (T * (30 + rnd(i) * 40) + rnd(i + 7) * H) % H; X.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(T * 2 + i)); X.fillStyle = Mo.acc; X.beginPath(); X.arc(rnd(i + 3) * W, H - s, 2 + rnd(i) * 3, 0, 7); X.fill(); } X.globalAlpha = 1;
      for (var q = 0; q < 3; q++) for (i = 0; i <= 11; i++) { x = (q + i / 11) * W / 3; y = 6 + Math.sin(Math.PI * i / 11) * 62 + Math.sin(T * 1.4 + q) * 4; X.fillStyle = i % 2 ? '#ffb11f' : '#ff7a1a'; X.beginPath(); X.arc(x, y, 14, 0, 7); X.fill(); X.fillStyle = 'rgba(255,255,255,.28)'; X.beginPath(); X.arc(x - 3, y - 4, 5, 0, 7); X.fill(); }
    } else for (i = 0; i < 16; i++) {
      y = (T * (24 + rnd(i) * 34) + rnd(i + 5) * (H + 80)) % (H + 80) - 40; x = rnd(i + 20) * W + Math.sin(T * 0.8 + i) * 30; X.save(); X.translate(x, y); X.rotate(T * (rnd(i) - 0.5) * 2 + i); X.globalAlpha = 0.5; X.fillStyle = k === 'happy' ? [Mo.acc, Mo.acc2, '#fff', '#7a5cd6'][i % 4] : [Mo.acc, Mo.acc2, '#d9903d'][i % 3];
      if (k === 'happy') X.fillRect(-8, -5, 16, 10); else { X.beginPath(); X.moveTo(0, -15); X.quadraticCurveTo(12, 0, 0, 15); X.quadraticCurveTo(-12, 0, 0, -15); X.fill(); } X.restore();
    }
  }
  /** 2026 cut out of the family's photos. */
  function digits() {
    var key = Mo.k + C.ver; if (C.dig && C.dig.key === key) return C.dig; var c = document.createElement('canvas'), keep = X, l = C.pics.slice(0, 24); c.width = W; c.height = 780; X = c.getContext('2d'); X.fillStyle = Mo.acc; X.fillRect(0, 0, W, 780);
    var n = l.length < 5 ? 3 : l.length < 12 ? 4 : 5, s = W / n; for (var y = 0, j = 0; y * s < 780; y++) for (var x = 0; x < n; x++, j++) if (l.length) cover(l[(j * 7 + y) % l.length], x * s, y * s, s, s); else { X.fillStyle = j % 2 ? Mo.acc : Mo.acc2; X.fillRect(x * s, y * s, s, s); }
    var k = document.createElement('canvas'), pic0 = X; k.width = W; k.height = 780; X = k.getContext('2d'); X.textAlign = 'center'; X.textBaseline = 'alphabetic'; X.font = '900 455px Arial,"Roboto",sans-serif'; X.fillText('20', W / 2, 366, W - 40); X.fillText('26', W / 2, 746, W - 40); pic0.globalCompositeOperation = 'destination-in'; pic0.drawImage(k, 0, 0); X = pic0; X.globalCompositeOperation = 'source-over'; X.textAlign = 'center'; X.font = '900 455px Arial,"Roboto",sans-serif'; X.strokeStyle = '#fff'; X.lineWidth = 9; X.lineJoin = 'round'; X.strokeText('20', W / 2, 366, W - 40); X.strokeText('26', W / 2, 746, W - 40); X = keep; c.key = key; C.dig = c; return c;
  }
  var LATE = function (id) { return B().isDeceased(P(id)); };
  function names(l, n) { var a = l.map(function (x) { return first(P(x)); }); if (n > a.length || a.length > 4) return ''; return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' & ' + a[a.length - 1]; }

  function sOpen(t, d) {
    var c = digits(), z = 1.12 - 0.12 * out3(t / 2.4), a = out3(t / 0.8); say(first(P(C.L.me)), 172, 92, t - 0.5, { one: 1 }); say(tr('and family'), 236, 46, t - 0.8, { b: 400, c: Mo.acc });
    X.save(); X.globalAlpha = a; X.translate(W / 2, 640); X.rotate(Math.sin(t * 0.7) * 0.012); X.scale(z, z); X.globalAlpha = a * 0.22; X.drawImage(c, -W / 2 + 7, -372); X.globalAlpha = a; X.drawImage(c, -W / 2, -390); X.restore();
    say(tr('Our year, our people'), 1130, 52, t - 1.4, { b: 400, one: 1 }); X.fillStyle = Mo.acc; var w = 220 * io((t - 1.7) / 0.9); X.fillRect(W / 2 - w / 2, 1166, w, 6);
  }
  function sYou(t, d) {
    var a = back(t / 0.7), w = 540, h = 720, x = (W - w) / 2, y = 170; X.save(); X.translate(W / 2, y + h / 2); X.scale(0.7 + 0.3 * a, 0.7 + 0.3 * a); X.rotate((1 - cl(t / 0.7)) * -0.08 - 0.02); X.translate(-W / 2, -y - h / 2); X.strokeStyle = Mo.acc; X.lineWidth = 6; rr(x - 26, y - 26, w + 52, h + 52, 290); X.setLineDash([26, 18]); X.lineDashOffset = -t * 40; X.stroke(); X.setLineDash([]); card(x - 10, y - 10, w + 20, h + 20, 280); face(C.L.me, x, y, w, h, 270, 1 + 0.08 * t / d); X.restore();
    say(tr('It starts with you'), 1030, 44, t - 0.5, { b: 400, c: Mo.acc }); say(first(P(C.L.me)), 1120, 84, t - 0.75, { one: 1 });
  }
  function sSpouse(t, d) {
    var l = C.L.sp, late = l.length === 1 && LATE(l[0]), a = back(t / 0.8), one = l.length === 1; say(tr(late ? 'Always in our hearts' : 'Side by side'), 172, 62, t - 0.3);
    if (one) {
      [[C.L.me, -1], [l[0], 1]].forEach(function (z) { X.save(); X.translate(W / 2 + z[1] * (158 + (1 - a) * 420), 580); X.rotate(z[1] * (0.05 + 0.01 * Math.sin(t * 1.3))); card(-164, -240, 328, 480, 28); face(z[0], -148, -224, 296, 400, 18, 1.02 + 0.06 * t / d); X.fillStyle = '#3a2a22'; X.textAlign = 'center'; fit(first(P(z[0])), 40, 290); X.fillText(first(P(z[0])), 0, 218); X.restore(); });
      var b = back((t - 0.8) / 0.5); if (t > 0.8) heart(W / 2, 880, 1.75 * b * (1 + 0.07 * Math.pow(Math.max(0, Math.sin(t * Math.PI / BEAT[Mo.k])), 6)), Mo.acc);
    } else l.concat([C.L.me]).forEach(function (id, i) { var n = l.length + 1, x = W / 2 + (i % 2 ? 1 : -1) * 165, y = 430 + (i >> 1) * 370; if (n === 3 && i === 2) x = W / 2; var q = back((t - i * 0.2) / 0.6); if (t < i * 0.2) return; X.save(); X.translate(x, y); X.scale(q, q); card(-140, -160, 280, 330, 24); face(id, -126, -146, 252, 252, 16); X.fillStyle = '#3a2a22'; X.textAlign = 'center'; fit(first(P(id)), 34, 250); X.fillText(first(P(id)), 0, 150); X.restore(); });
    say(one ? tf('{a} & {b}', { a: first(P(C.L.me)), b: first(P(l[0])) }) : names(l, l.length), 1090, 56, t - 0.9);
  }
  /** Photos fall on the table one by one, on the beat. */
  function polaroids(l, n, h1, h2, t, d) {
    var k = l.length, col = k === 1 ? 1 : k <= 4 ? 2 : 3, row = Math.ceil(k / col), w = col === 1 ? 480 : col === 2 ? 296 : 204, h = w * 1.2, gy = Math.min(h + 26, 860 / row), y0 = 630 - (row - 1) * gy / 2, st = Math.min(BEAT[Mo.k], 2.4 / k);
    l.forEach(function (id, i) { var a = cl((t - 0.35 - i * st) / 0.45); if (!a) return; var r = Math.floor(i / col), c = i % col, m = r === row - 1 ? k - r * col : col, x = W / 2 + (c - (m - 1) / 2) * (w + 16), y = y0 + r * gy, q = out3(a); X.save(); X.globalAlpha = cl(a * 3); X.translate(x, y - (1 - q) * 240); X.rotate((rnd(i + k) - 0.5) * 0.16 + (1 - q) * 0.5 + Math.sin(t * 0.9 + i) * 0.008); X.scale(1.5 - 0.5 * q, 1.5 - 0.5 * q); card(-w / 2, -h / 2, w, h, 10); face(id, -w / 2 + 12, -h / 2 + 12, w - 24, w - 24, 4, 1.02 + 0.05 * t / d); X.fillStyle = '#3a2a22'; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; fit(first(P(id)), w * 0.13 + 6, w - 20); X.fillText(first(P(id)), 0, h / 2 - w * 0.055); X.restore(); });
    say(h1, 158, 64, t - 0.1); say(h2, 1176, 46, t - 0.35 - k * st, { b: 400, up: 1 });
  }
  function sKids(t, d) { var n = C.L.nk; polaroids(C.L.kids, n, n === 1 ? first(P(C.L.kids[0])) : tf('{n} children', { n: n }), tr(n === 1 ? 'Our pride, every single day' : 'One heart, shared with all of them'), t, d); }
  function sGrand(t, d) { var n = C.L.ng; polaroids(C.L.gk, n, n === 1 ? tr('Our grandchild') : tf('{n} grandchildren', { n: n }), tr('The best noise in the house'), t, d); }
  /** Framed on the wall, still swinging a little. */
  function sParents(t, d) {
    var l = C.L.par, n = l.length, late = l.filter(LATE).length; say(tr('Where you come from'), 172, 60, t - 0.2);
    l.forEach(function (id, i) { var w = n === 1 ? 430 : 300, h = w * 1.28, x = n === 1 ? W / 2 : W / 2 + (i ? 168 : -168), a = back((t - 0.2 - i * 0.3) / 0.7), y = 270 - (1 - a) * 520, sw = Math.exp(-t * 0.9) * Math.sin(t * 4 + i) * 0.13 + Math.sin(t * 0.8 + i * 2) * 0.008; X.save(); X.translate(x, y); X.rotate(sw); X.strokeStyle = Mo.ink; X.globalAlpha = 0.6; X.lineWidth = 3; X.beginPath(); X.moveTo(-w * 0.3, 84); X.lineTo(0, 0); X.lineTo(w * 0.3, 84); X.stroke(); X.globalAlpha = 1; X.fillStyle = Mo.ink; X.beginPath(); X.arc(0, 0, 8, 0, 7); X.fill(); card(-w / 2, 84, w, h, 8, '#8a5a33'); X.fillStyle = '#c99a5b'; rr(-w / 2 + 8, 92, w - 16, h - 16, 6); X.fill(); X.fillStyle = '#fffaf0'; rr(-w / 2 + 18, 102, w - 36, h - 36, 4); X.fill(); face(id, -w / 2 + 34, 118, w - 68, h - 68, 3, 1.02 + 0.05 * t / d);
      X.fillStyle = Mo.ink; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; fit(first(P(id)), 44, w); X.fillText(first(P(id)), 0, 84 + h + 62); if (LATE(id)) { X.fillStyle = '#fff'; X.globalAlpha = 0.9; for (var f = 0; f < 5; f++) { var an = f * 1.257 + t * 0.1; X.beginPath(); X.ellipse(w / 2 - 14 + Math.cos(an) * 15, 84 + h - 14 + Math.sin(an) * 15, 13, 9, an, 0, 7); X.fill(); } X.fillStyle = '#f3b61f'; X.globalAlpha = 1; X.beginPath(); X.arc(w / 2 - 14, 84 + h - 14, 8, 0, 7); X.fill(); } X.restore(); });
    say(tr(late === n ? 'Always in our hearts' : 'Their love is in every one of us'), 1110, 48, t - 1.1, { b: 400 });
  }
  /** A strip of film. */
  function sSib(t, d) {
    var l = C.L.sib, n = C.L.ns, w = 380, gap = 22, fw = w + gap, fh = 560, y = 330, run = l.length > 1 ? fw * (l.length - 1) * io((t - 0.6) / (d - 1.3)) : 0, x0 = W / 2 - w / 2 - run + (1 - out3(t / 0.7)) * 500; say(tr('Always there for each other'), 178, 64, t - 0.1, { one: 1 });
    X.save(); X.translate(W / 2, y + fh / 2); X.rotate(-0.035); X.translate(-W / 2, -y - fh / 2); X.fillStyle = '#17130f'; X.fillRect(-60, y, W + 120, fh); X.fillStyle = Mo.card; for (var i = -2; i < 20; i++) { var hx = i * 52 - (run % 52); X.globalAlpha = 0.9; rr(hx, y + 16, 28, 34, 6); X.fill(); rr(hx, y + fh - 50, 28, 34, 6); X.fill(); } X.globalAlpha = 1;
    l.forEach(function (id, j) { var x = x0 + j * fw; if (x > W + 80 || x < -w - 80) return; face(id, x, y + 68, w, fh - 136, 10, 1.03); X.fillStyle = 'rgba(0,0,0,.5)'; X.fillRect(x, y + fh - 136, w, 68); X.fillStyle = '#fff'; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; fit(first(P(id)), 40, w - 20); X.fillText(first(P(id)), x + w / 2, y + fh - 88); }); X.restore();
    say(n === 1 ? tf('{a} & {b}', { a: first(P(C.L.me)), b: first(P(l[0])) }) : tf('{n} brothers and sisters', { n: n }), 1060, 54, t - 0.6);
  }
  /** Soft background: the photo made tiny and big again. Works on every phone. */
  function blur(im) { if (!im._b) { var c = document.createElement('canvas'), keep = X, z = document.createElement('canvas'); c.width = 9; c.height = 16; X = c.getContext('2d'); cover(im, 0, 0, 9, 16, 1.1); z.width = 90; z.height = 160; X = z.getContext('2d'); X.imageSmoothingQuality = 'high'; X.drawImage(c, 0, 0, 90, 160); X = keep; im._b = z; } return im._b; }
  function sMem(t, d) {
    var l = C.mem, k = l.length, s = d / k, i = Math.min(k - 1, Math.floor(t / s)); [i - 1, i].forEach(function (j) { if (j < 0) return; var u = t - j * s, a = j === i ? cl(u / 0.45) : 1; if (j < i && t - i * s > 0.45) return; var im = l[j], z = j % 2 ? 1.14 - 0.12 * u / s : 1.02 + 0.12 * u / s; X.save(); X.globalAlpha = i ? a : 1;
      var tall = im.height / im.width; if (tall > 1.25) cover(im, 0, 0, W, H, z, 0.5, 0.4); else { X.drawImage(blur(im), 0, 0, W, H); X.fillStyle = 'rgba(0,0,0,.35)'; X.fillRect(0, 0, W, H); var w = W - 48, h = Math.min(980, w * Math.max(0.72, tall)); card(24 - 8, H / 2 - h / 2 - 8, w + 16, h + 16, 18, '#fff'); X.save(); rr(24, H / 2 - h / 2, w, h, 12); X.clip(); cover(im, 24, H / 2 - h / 2, w, h, z, 0.5, 0.4); X.restore(); } X.restore(); });
    var g = X.createLinearGradient(0, H - 380, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.72)'); X.fillStyle = g; X.fillRect(0, H - 380, W, 380); say(tr('Moments we shared'), H - 120, 62, t - 0.3, { c: '#fff' });
  }
  /** The tree grows; the faces come like fruit, all others like leaves. */
  function sTree(t, d) {
    var g = io(t / 1.8), cx = W / 2, by = 1010; if (!C.tree) { C.tree = { b: [], l: [] }; (function br(x, y, a, len, dep, t0) { var x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; C.tree.b.push([x, y, x2, y2, dep, t0]); if (!dep) { C.tree.l.push([x2, y2]); return; } var k = C.tree.b.length; [-1, 1].forEach(function (s) { br(x2, y2, a + s * (0.36 + rnd(k + s) * 0.22), len * (0.74 + rnd(k * 3 + s) * 0.1), dep - 1, t0 + 0.16); }); })(cx, by, -Math.PI / 2, 190, 5, 0); }
    X.lineCap = 'round'; X.strokeStyle = Mo.k === 'party' || Mo.k === 'night' ? '#d9a566' : '#6b4226'; C.tree.b.forEach(function (b) { var q = cl((g - b[5]) / 0.2); if (!q) return; X.lineWidth = 4 + b[4] * 5.5; X.beginPath(); X.moveTo(b[0], b[1]); X.lineTo(b[0] + (b[2] - b[0]) * q, b[1] + (b[3] - b[1]) * q); X.stroke(); });
    var n = Math.min(260, C.L.all), col = [Mo.acc2, '#5aa05a', '#8cc152', Mo.acc]; for (var i = 0; i < n; i++) { var q = back((t - 1 - i / n * 1.6) / 0.4); if (t < 1 + i / n * 1.6) break; var e = C.tree.l[i % C.tree.l.length], an = rnd(i) * 6.28, r = 20 + rnd(i + 9) * 56; X.globalAlpha = 0.85; X.fillStyle = col[i % 4]; X.beginPath(); X.ellipse(e[0] + Math.cos(an) * r + Math.sin(t + i) * 2, e[1] + Math.sin(an) * r, 11 * q, 7 * q, an, 0, 7); X.fill(); } X.globalAlpha = 1;
    var f = C.faces.slice(0, 15); f.forEach(function (k, j) { var a = back((t - 1.9 - j * 0.1) / 0.45); if (t < 1.9 + j * 0.1) return; var me = !j, an = j * 2.4, r = me ? 0 : 88 + 62 * Math.sqrt(j), x = cx + Math.cos(an) * r * 0.86, y = 520 + Math.sin(an) * r * 0.78, s = (me ? 160 : 96) * a; X.fillStyle = '#fff'; X.beginPath(); X.arc(x, y, s / 2 + 5, 0, 7); X.fill(); face(k, x - s / 2, y - s / 2, s, s, s / 2); });
    say(tf('{n} people', { n: Math.round(C.L.all * io((t - 0.4) / 2.2)) }), 1118, 78, t - 0.3, { one: 1 }); say(tr('One family. And you are part of it.'), 1184, 42, t - 1.5, { b: 400 });
  }
  function sEnd(t, d) {
    var i; for (i = 0; i < 46; i++) { var v = t - 0.25; if (v < 0) break; var an = rnd(i) * 6.28, sp = 220 + rnd(i + 5) * 420, x = W / 2 + Math.cos(an) * sp * (1 - Math.exp(-v * 1.6)), y = 430 + Math.sin(an) * sp * (1 - Math.exp(-v * 1.6)) + v * v * 26; X.globalAlpha = cl(1.3 - v / d); X.fillStyle = [Mo.acc, Mo.acc2, '#fff', '#ffd34d'][i % 4]; X.save(); X.translate(x, y); X.rotate(v * 3 + i); X.fillRect(-9, -5, 18, 10); X.restore(); } X.globalAlpha = 1;
    say(tr('Goodbye 2026'), 350, 54, t - 0.1, { b: 400 }); say(tr('Hello 2027!'), 480, 100, t - 0.5, { one: 1, c: Mo.acc });
    var l = [C.L.me].concat(C.L.sp, C.L.kids).slice(0, 5), s = 124; l.forEach(function (id, j) { var a = back((t - 0.8 - j * 0.12) / 0.5); if (t < 0.8 + j * 0.12) return; x = W / 2 + (j - (l.length - 1) / 2) * 118; X.fillStyle = '#fff'; X.beginPath(); X.arc(x, 670, s / 2 * a + 5, 0, 7); X.fill(); face(id, x - s * a / 2, 670 - s * a / 2, s * a, s * a, s); });
    say(tr('With love from our family'), 830, 44, t - 1.2, { b: 400 }); var a2 = out3((t - 1.6) / 0.6); if (a2 > 0) { X.globalAlpha = a2; card(90, 960, W - 180, 170, 30); X.globalAlpha = 1; say('🌳 RootMap', 1034, 58, t - 1.6, { c: '#1f3a5f', w: W - 220, one: 1 }); say(tr('See your own family recap'), 1092, 34, t - 1.8, { c: '#1f3a5f', b: 400, w: W - 220, one: 1 }); }
  }

  /** The scenes this person has. Every length is a whole number of beats, so the picture changes with the music. */
  function build(mood) {
    Mo = MOODS.filter(function (m) { return m.k === mood; })[0] || MOODS[0]; var L = people(), hide = ls(KH, {}), add = (C && C.add) || []; C = { L: L, hide: hide, add: add, ver: Math.random() };
    C.mem = add.map(function (a) { return a.im; }).concat(L.mem.map(function (m) { return pic('m:' + m.id); })).filter(Boolean).slice(0, 7); C.pics = all(L).map(pic).filter(Boolean); C.faces = [L.me].concat(L.sp, L.kids, L.par, L.sib, L.gk, L.more); C.faces = C.faces.filter(function (x, i) { return C.faces.indexOf(x) === i && (!i || pic('p:' + x)); });
    var q = BEAT[Mo.k], l = [[sOpen, 4.6], [sYou, 4]], sc = []; if (L.sp.length) l.push([sSpouse, 4.6]); if (L.kids.length) l.push([sKids, 4.2 + Math.min(2, L.kids.length * 0.25)]); if (L.gk.length) l.push([sGrand, 5]); if (L.par.length) l.push([sParents, 4.8]); if (L.sib.length) l.push([sSib, 3.6 + Math.min(4, L.sib.length * 0.7)]); if (C.mem.length) l.push([sMem, Math.max(3.2, C.mem.length * 1.7)]); l.push([sTree, 6], [sEnd, 5]);
    var sum = l.reduce(function (a, x) { return a + x[1]; }, 0), long = MAX - 1.5; if (sum > long) l.forEach(function (x) { x[1] *= long / sum; }); // a video in Memories is at most one minute
    var t = 0; l.forEach(function (x) { var d = Math.round(x[1] / q) * q; sc.push({ f: x[0], a: t, d: d }); t += d; }); C.sc = sc; C.len = t; return C;
  }
  function frame(g, T) {
    X = g; T = Math.max(0, Math.min(C.len - 0.001, T)); var i = 0; while (i < C.sc.length - 1 && T >= C.sc[i + 1].a) i++; var s = C.sc[i], t = T - s.a, TR = 0.5, one = function (z, u) { X.save(); X.globalAlpha = 1; ground(T); z.f(u, z.d); X.restore(); };
    if (i && t < TR) { var p = C.sc[i - 1], e = io(t / TR); one(p, p.d); X.save(); X.beginPath(); if (i % 3 === 0) X.arc(W / 2, H * 0.45, e * 860, 0, 7); else if (i % 3 === 1) X.rect(0, H * (1 - e), W, H); else { var o = -300 + e * (W + 620); X.moveTo(-10, 0); X.lineTo(o, 0); X.lineTo(o - 300, H); X.lineTo(-10, H); } X.clip(); one(s, t); X.restore(); } else one(s, t);
  }

  /* ------------------------------ the player ------------------------------ */
  var V = null, SND = {};
  function mood() { var k = ls(KM, ''); return MOODS.some(function (m) { return m.k === k; }) ? k : 'warm'; }
  function why() { return 'Log in once. Your recap is made from the photos of your own family.'; }
  function open() {
    css(); var m = B().member(); if (!m || !P(m.id)) { B().ensureMember(function () { setTimeout(open, 500); }, why()); return; }
    if (V) shut(); B().closeSheet(); var o = document.createElement('div'); o.className = 'rc-ov no-tr'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.tabIndex = -1; o.close = back1; V = { el: o, st: 'load', mood: mood(), t: 0 }; if (window.RMPerf && window.RMPerf.page) window.RMPerf.page('recap');
    o.innerHTML = '<div class="rc-box"><canvas width="' + W + '" height="' + H + '"></canvas><div class="rc-bars"></div><button type="button" class="rc-x" data-rc="x" aria-label="' + esc(tr('Close')) + '">✕</button><div class="rc-ui"></div></div>'; document.body.appendChild(o); o.focus(); o.addEventListener('click', tap); V.c = $('canvas', o); V.g = V.c.getContext('2d'); if (B().navSync) B().navSync();
    var v = V; ui(); build(v.mood); gather(C.L, function (p) { if (V === v) { v.p = p; var b = $('.rc-p i', v.el); if (b) b.style.width = Math.round(p * 100) + '%'; } }).then(function () { if (V !== v) return; build(v.mood); sound(v.mood); v.st = 'photos'; v.ask = 1; ui(); still(2.6); if (B().navSync) B().navSync(); });
  }
  function shut() { if (!V) return; stop(); if (V.rec) { V.rec.off = 1; try { V.rec.r.stop(); } catch (e) { /* ended */ } } V.el.remove(); if (V.ac) try { V.ac.close(); } catch (e) { /* closed */ } V = null; if (B().navSync) B().navSync(); }
  function back1() { if (!V) return; if (V.pick) { V.pick = null; redraw(); if (B().navSync) B().navSync(); return; } if (V.st === 'photos' || V.st === 'invite') { V.st = V.blob ? 'done' : 'menu'; V.ask = 0; V.pick = null; ui(); if (B().navSync) B().navSync(); return; } if (V.st === 'rec' && !V.sure) { V.sure = 1; B().toast(tr('The video is not ready yet. Tap again to stop.'), true); if (B().navSync) B().navSync(); return; } shut(); }
  function still(t) { V.t = t; frame(V.g, t); }
  function sound(k) { // each tune is made once
    if (!SND[k]) SND[k] = new Promise(function (ok) { setTimeout(function () { ok(compose(k, MAX + 1)); }, 30); }).catch(function () { return null; }); return SND[k];
  }
  function ctx() { if (!V.ac) { var A = window.AudioContext || window.webkitAudioContext; if (A) try { V.ac = new A(); } catch (e) { /* no sound */ } } if (V.ac && V.ac.state === 'suspended') V.ac.resume().catch(function () { /* needs a tap */ }); return V.ac; }
  function stop() { if (!V) return; cancelAnimationFrame(V.raf); clearInterval(V.iv); if (V.src) { try { V.src.onended = null; V.src.stop(); } catch (e) { /* ended */ } V.src = null; } }
  function clock() { return V.ac && V.src ? V.ac.currentTime - V.z : (performance.now() - V.z2) / 1000; }
  function play(from, done, dest) {
    var v = V; stop(); ctx(); v.going = 1; return sound(v.mood).then(function (b) {
      if (V !== v || !v.going) return; stop(); if (b && v.ac) { v.src = v.ac.createBufferSource(); v.src.buffer = b; var g = v.ac.createGain(), n0 = v.ac.currentTime, left = C.len - from; g.gain.setValueAtTime(0.0001, n0); g.gain.linearRampToValueAtTime(1, n0 + 0.2); g.gain.setValueAtTime(1, n0 + Math.max(0.3, left - 2.8)); g.gain.linearRampToValueAtTime(0.0001, n0 + left); v.src.connect(g); g.connect(v.ac.destination); if (dest) g.connect(dest); v.src.start(0, from); v.z = v.ac.currentTime - from; } v.z2 = performance.now() - from * 1000;
      var tick = function () { if (V !== v) return; var t = Math.max(from, clock()); if (t >= C.len) { stop(); still(C.len - 0.02); bars(1); done(); return; } v.t = t; frame(v.g, t); bars(); v.raf = requestAnimationFrame(tick); }; tick();
    });
  }
  function bars(end) { var h = $('.rc-bars', V.el); if (h.childNodes.length !== C.sc.length) h.innerHTML = C.sc.map(function () { return '<i><b></b></i>'; }).join(''); C.sc.forEach(function (s, i) { h.childNodes[i].firstChild.style.width = (end ? 1 : cl((V.t - s.a) / s.d)) * 100 + '%'; }); }
  function start(from) { V.st = 'play'; ui(); play(from || 0, function () { V.st = V.blob ? 'done' : 'end'; ui(); }); }
  function pause() { V.going = 0; stop(); V.st = 'pause'; ui(); }
  function skip(n) { var i = 0; while (i < C.sc.length - 1 && V.t >= C.sc[i + 1].a) i++; var s = C.sc[i]; i = n < 0 && V.t - s.a > 1.2 ? i : Math.max(0, Math.min(C.sc.length - 1, i + n)); start(C.sc[i].a); }
  var btn = function (k, t, c) { return '<button type="button" class="btn ' + (c || 'light') + '" data-rc="' + k + '">' + t + '</button>'; };
  function moods() { return '<div class="rc-m" role="group" aria-label="' + esc(tr('Music')) + '">' + MOODS.map(function (m) { return '<button type="button" data-rc-m="' + m.k + '" aria-pressed="' + (m.k === V.mood) + '" style="--a:' + m.bg[0] + ';--b:' + m.bg[1] + ';--i:' + m.ink + '"><span>' + m.ico + '</span><b>' + esc(tr(m.t)) + '</b><small>' + esc(tr(m.d)) + '</small></button>'; }).join('') + '</div>'; }
  function canRec() { return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream); }
  function ui() {
    var u = $('.rc-ui', V.el), s = V.st, h = ''; V.el.setAttribute('data-st', s); $('.rc-bars', V.el).hidden = !/play|pause|rec/.test(s);
    if (s === 'load') h = '<div class="rc-c"><span class="rc-big">🎬</span><h2>' + esc(tr('Making your family recap')) + '</h2><p>' + esc(tr('Collecting the photos…')) + '</p><div class="rc-p"><i></i></div></div>';
    else if (s === 'menu' || s === 'end') h = '<div class="rc-s"><h2>' + esc(s === 'end' ? tr('Did you like it?') : tf('{n}, this is your 2026', { n: first(P(C.L.me)) })) + '</h2><p>' + esc(tr('Choose your music')) + ' 🎵</p>' + moods() + (s === 'end' ? (canRec() ? btn('rec', '💬 ' + esc(tr('Share as a video')), 'ok') : '') + '<div class="rc-2">' + btn('play', '🔁 ' + esc(tr('Again'))) + btn('invite', '👪 ' + esc(tr('Invite'))) + '</div>' : btn('play', '▶ ' + esc(tr('Play')), 'ok')) + (C.pics.length < 5 ? btn('photos', '📷 ' + esc(tr('Add your own photos'))) : btn('photos', '🖼️ ' + esc(tr('Replace photos')), 'link')) + '</div>';
    else if (s === 'play') h = '<button type="button" class="rc-z l" data-rc="prev" aria-label="' + esc(tr('Previous')) + '"></button><button type="button" class="rc-z m" data-rc="pause" aria-label="' + esc(tr('Pause')) + '"></button><button type="button" class="rc-z r" data-rc="next" aria-label="' + esc(tr('Next')) + '"></button>';
    else if (s === 'pause') h = '<div class="rc-s">' + moods() + '<div class="rc-2">' + btn('go', '▶ ' + esc(tr('Continue')), 'ok') + btn('play', '⏮ ' + esc(tr('From the start'))) + '</div>' + (canRec() ? btn('rec', '💬 ' + esc(tr('Share as a video'))) : '') + '</div>';
    else if (s === 'rec') h = '<div class="rc-n">🔴 ' + esc(tr('Your video is being made. Keep this page open.')) + '</div>';
    else if (s === 'done') h = '<div class="rc-s"><h2>✓ ' + esc(tr('Your video is ready')) + '</h2>' + (V.file ? btn('send', '💬 ' + esc(tr('Send on WhatsApp')), 'ok') : '') + '<div class="rc-2">' + btn('save', '⬇ ' + esc(tr('Save'))) + (V.posted ? '<span class="rc-ok">✓ ' + esc(tr('In Memories')) + '</span>' : btn('post', '📸 ' + esc(tr('Post in Memories')))) + '</div><div class="rc-2">' + btn('invite', '👪 ' + esc(tr('Invite'))) + btn('menu', '🎵 ' + esc(tr('Other music'))) + '</div><small>' + esc(tr('In Memories, everyone on RootMap can see it.')) + '</small></div>';
    else if (s === 'photos') h = photosHtml();
    else if (s === 'invite') { var near = B().connectedOf(C.L.me).filter(function (x) { var p = P(x.id), y = parseInt(p.birth_date, 10); return !B().isPh(p) && !LATE(x.id) && (S().data.members || []).indexOf(x.id) === -1 && !(y > YEAR - 15); }).slice(0, 12); h = '<div class="rc-f"><h2>' + esc(tr('They have a recap too')) + '</h2><p>' + esc(tr('Send the link. It opens on their own family.')) + '</p>' + (near.length ? near.map(function (x) { return '<div class="rc-i"><span class="rc-a">' + B().avatarInner(P(x.id)) + '</span><span><b>' + esc(P(x.id).name) + '</b><small>' + esc(tr(x.rel || '')) + '</small></span><button type="button" class="btn ok" data-rc-w="' + esc(x.id) + '">💬 ' + esc(tr('Send')) + '</button></div>'; }).join('') : '<p>🎉 ' + esc(tr('All your close relatives have joined.')) + '</p>') + btn('all', '💬 ' + esc(tr('Send to a family group'))) + btn('back', esc(tr('Back')), 'link') + '</div>'; }
    u.innerHTML = h; Array.prototype.forEach.call(u.querySelectorAll('input[type=file]'), function (f) { f.onchange = f.hasAttribute('data-rc-own') ? own : replace; });
  }
  /** "Are these the right photos?": every photo of the video, each with its own Replace button. */
  function photosHtml() {
    var L = C.L, some = L.sp.concat(L.kids, L.gk, L.par, L.sib), tile = function (k) {
      var p = k[0] === 'p' && P(k.slice(2)), i = REP[k] || PIC[k], off = !!C.hide[k];
      return '<div class="rc-ti' + (off ? ' off' : '') + '"><div class="rc-im">' + (i ? '<img src="' + i.src + '" alt="">' : '<span>' + esc(p ? first(p).charAt(0) : '?') + '</span>') + (p ? '<b>' + esc(first(p)) + '</b>' : '') + (i ? '<button type="button" class="rc-ck" data-rc-h="' + esc(k) + '" aria-pressed="' + !off + '" aria-label="' + esc(tr('Show in the video')) + '"><em>' + (off ? '' : '✓') + '</em></button>' : '') + '</div>' +
        '<label class="rc-re' + (i ? '' : ' no') + '">' + (i ? '🔄 ' + esc(tr('Replace')) : '📷 ' + esc(tr('Add photo'))) + '<input type="file" accept="image/*" data-rc-rep="' + esc(k) + '"></label></div>';
    }, l = all(L).filter(function (k) { return k[0] === 'm' ? REP[k] || PIC[k] : k.slice(2) === L.me || some.indexOf(k.slice(2)) !== -1; });
    var sec = function (t, a, x) { return a.length || x ? '<h3>' + esc(tr(t)) + '</h3><div class="rc-g">' + a.map(tile).join('') + (x || '') + '</div>' : ''; };
    var mine = C.add.map(function (a, i) { return '<div class="rc-ti"><div class="rc-im"><img src="' + a.im.src + '" alt=""><button type="button" class="rc-ck" data-rc-d="' + i + '" aria-label="' + esc(tr('Remove')) + '"><em>✕</em></button></div></div>'; }).join('') + '<label class="rc-add">＋<small>' + esc(tr('From my phone')) + '</small><input type="file" accept="image/*" multiple data-rc-own></label>';
    return '<div class="rc-f"><h2>' + esc(tr('Are these the right photos?')) + '</h2><p>' + esc(tr('Replace a photo with a better one, or tap ✓ to leave it out.')) + '</p>' + sec('You and your family', l.filter(function (k) { return k[0] === 'p'; })) + sec('Moments we shared', l.filter(function (k) { return k[0] === 'm'; }), mine) +
      '<div class="rc-go">' + btn('back', V.ask ? '🎬 ' + esc(tr('Photos are good, make my video')) : '✓ ' + esc(tr('Done')), 'ok') + '</div></div>' +
      (V.pick ? '<div class="rc-pk"><div class="rc-s" role="dialog" aria-label="' + esc(tr('Where should this photo be used?')) + '"><img src="' + V.pick.d + '" alt=""><h2>' + esc(tr('Where should this photo be used?')) + '</h2>' + btn('only', '🎬 ' + esc(tr('Only in my video')), 'ok') + btn('also', '🌳 ' + esc(tr('In my video and in RootMap'))) + '<small>' + esc(tr(S().me && S().me.isAdmin ? 'In RootMap it becomes the profile photo.' : 'In RootMap it becomes the profile photo after the admin has checked it.')) + '</small></div></div>' : '');
  }
  function redraw() { var f = $('.rc-f', V.el), y = f ? f.scrollTop : 0; ui(); f = $('.rc-f', V.el); if (f) f.scrollTop = y; }
  function replace() {
    var v = V, k = this.getAttribute('data-rc-rep'), f = this.files && this.files[0]; if (!f) return;
    B().shrinkImage(f, 1280, 0.88).then(function (u) { return k[0] === 'p' ? B().cropPhoto(u) : u; }).then(function (d) {
      if (!d || V !== v || v.st !== 'photos') return; return img(d).then(function (i) { if (!i || V !== v) throw 0; if (k[0] === 'p') { v.pick = { k: k, d: d, i: i }; redraw(); if (B().navSync) B().navSync(); } else use(k, i); });
    }).catch(function () { B().toast(tr('This photo could not be read. Please try another one.'), true); });
    this.value = '';
  }
  function use(k, i) { REP[k] = i; delete C.hide[k]; put(KH, C.hide); V.pick = null; fresh(); redraw(); if (B().navSync) B().navSync(); }
  /** "In RootMap too": the same way as a photo sent from the profile, so the admin checks it as always. */
  function send(k, d) {
    var id = k.slice(2), p = P(id), w = B().sender(), adm = !!(S().me && S().me.isAdmin), own1 = id === C.L.me;
    B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: id, person: {}, photo_data: d, submitter: { name: w.name || P(C.L.me).name, phone: w.phone || '-', relation: own1 ? 'self' : '' } } }, { label: 'Photo of ' + p.name, opt: { t: 'edit', admin: adm, id: id, person: {}, photo: d } });
    B().toast(tr('Thank you! The photo is on its way.'));
  }
  function own() {
    var l = Array.prototype.slice.call(this.files || [], 0, 7); l.reduce(function (p, f) { return p.then(function () { return B().shrinkImage(f, 1280, 0.86).then(img).then(function (i) { if (i) C.add.push({ im: i }); }, function () { B().toast(tr('This photo could not be read. Please try another one.'), true); }); }); }, Promise.resolve()).then(function () { if (!V) return; fresh(); redraw(); });
  }
  function fresh() { build(V.mood); V.blob = V.file = null; V.posted = 0; still(Math.min(2.6, C.len)); }
  /** The video plays once from start to end while it is written into a file. */
  function record() {
    var v = V, types = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], type = types.filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0], parts = [], st, r, dest; stop(); ctx(); v.sure = 0;
    try { st = v.c.captureStream(30); if (v.ac) { dest = v.ac.createMediaStreamDestination(); dest.stream.getAudioTracks().forEach(function (t) { st.addTrack(t); }); } r = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 1300000 /* RM_VIDEO: was 2000000, phones made 17 MB of it */, audioBitsPerSecond: 128000 }); } catch (e) { B().toast(tr('This phone cannot make the video. You can still play it here.'), true); return; }
    v.rec = { r: r }; v.st = 'rec'; ui(); r.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
    r.onstop = function () { var x = v.rec; v.rec = null; if (V !== v || !x || x.off) return; var t = type.split(';')[0]; v.blob = new Blob(parts, { type: t }); var n = 'RootMap-recap-2026.' + (t === 'video/mp4' ? 'mp4' : 'webm'); try { v.file = new File([v.blob], n, { type: t }); if (!(navigator.canShare && navigator.canShare({ files: [v.file] }))) v.file = null; } catch (e) { v.file = null; } v.name = n; v.st = 'done'; ui(); if (window.RMPerf && window.RMPerf.page) window.RMPerf.page('recapvideo'); };
    sound(v.mood).then(function () { if (V !== v || !v.rec) return; frame(v.g, 0); r.start(1000); play(0, function () { setTimeout(function () { if (r.state !== 'inactive') r.stop(); }, 250); }, dest); });
  }
  document.addEventListener('visibilitychange', function () { if (!V || !document.hidden) return; if (V.st === 'rec') { V.rec.off = 1; try { V.rec.r.stop(); } catch (e) { /* ended */ } V.rec = null; V.going = 0; stop(); V.st = 'end'; ui(); B().toast(tr('The video stopped because the page was closed. Please try again.'), true); } else if (V.st === 'play') pause(); });
  function save() { var a = document.createElement('a'); a.href = URL.createObjectURL(V.blob); a.download = V.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); B().toast(tr('Saved on your phone.')); }
  function text() { return '🎬 ' + tr('Our family recap 2026') + '\n' + tr('Yours is ready too. Open it here:') + '\n' + B().siteUrl('').replace(/#.*/, '') + '#recap=1'; }
  function post() {
    var v = V, m = B().member(), p = P(m.id), op = B().newId(), st = S(); B().toast(tr('Preparing video…'));
    var c = document.createElement('canvas'), poster; c.width = W; c.height = H; frame(c.getContext('2d'), 2.6); poster = c.toDataURL('image/jpeg', 0.82);
    new Promise(function (ok, no) { if (v.blob.size > 22 * 1048576) { no(new Error(tr('This video is too large to upload. Please trim it shorter, or share it as an Instagram reel.'))); return; } var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = no; r.readAsDataURL(v.blob); }).then(function (data) {
      var mem = { uploader_id: m.id, uploader_name: p.name, caption: '🎬 ' + tr('Our family recap 2026'), tagged_ids: C.L.sp.concat(C.L.kids).slice(0, 12), memory_date: String(YEAR), place: '', kind: 'memory', about_id: '', link_url: '' }, live = (st.me && st.me.isAdmin) || !st.data.memoriesNeedApproval;
      data = data.replace(/^data:[^,]*,/, 'data:' + v.blob.type.split(';')[0] + ';base64,');
      B().queueSave('submitMemory', { memory: mem, photo_data: poster, video_data: data }, { op: op, label: 'Memory', opt: live ? { t: 'mem', memory: Object.assign({}, mem, { id: 'T~' + op, created_at: new Date().toISOString(), thumb_url: poster, photo_url: poster, _video_src: URL.createObjectURL(v.blob), likes: 0, comment_count: 0, _local: 1, audience: '', audience_label: '' }) } : null }).then(function (r) { if (r && r.id && B().vidKeep) B().vidKeep(r.id, v.blob); }, function () { /* shown by the pill */ });
      v.posted = 1; if (V === v) ui(); B().toast(tr(live ? 'Your recap goes to Memories. It can take a minute.' : 'Sent! It will appear in Memories once the admin approves it.'));
    }).catch(function (e) { B().toast((e && e.message) || tr('Please try again.'), true); });
  }
  function tap(e) {
    var t = e.target.closest('[data-rc],[data-rc-m],[data-rc-h],[data-rc-d],[data-rc-w]'), k; if (!t || !V) return; e.stopPropagation(); ctx();
    if ((k = t.getAttribute('data-rc-m'))) { var was = V.st, fr = C.len ? V.t / C.len : 0; V.mood = k; put(KM, k); fresh(); V.blob = null; if (was === 'pause') start(Math.min(fr, 0.9) * C.len); else { V.st = 'menu'; ui(); hear(k); } return; }
    if ((k = t.getAttribute('data-rc-h'))) { if (C.hide[k]) delete C.hide[k]; else C.hide[k] = 1; put(KH, C.hide); fresh(); redraw(); return; }
    if ((k = t.getAttribute('data-rc-d'))) { C.add.splice(+k, 1); fresh(); redraw(); return; }
    if ((k = t.getAttribute('data-rc-w'))) { B().waShare('🎬 ' + tf('{n}, your family recap 2026 is ready!', { n: first(P(k)) }) + '\n' + tr('Tap and see your family in a video:') + '\n' + B().siteUrl(k) + '&me=1&recap=1'); t.textContent = '✓'; return; }
    k = t.getAttribute('data-rc'); quiet();
    if (k === 'x') { V.sure = V.st === 'rec' ? V.sure : 1; if (V.st === 'rec') back1(); else shut(); } else if (k === 'play') start(0); else if (k === 'go') start(V.t); else if (k === 'pause') pause(); else if (k === 'prev') skip(-1); else if (k === 'next') skip(1); else if (k === 'rec') record();
    else if (k === 'only' || k === 'also') { var pk = V.pick; if (pk) { if (k === 'also') send(pk.k, pk.d); use(pk.k, pk.i); } }
    else if (k === 'photos' || k === 'invite') { V.st = k; ui(); if (B().navSync) B().navSync(); } else if (k === 'menu') { V.st = 'menu'; ui(); still(2.6); } else if (k === 'back') back1(); else if (k === 'save') save(); else if (k === 'post') post(); else if (k === 'all') B().waShare(text());
    else if (k === 'send') navigator.share({ files: [V.file], text: B().famLinks(text()) }).catch(function (er) { if (er && er.name !== 'AbortError') save(); });
  }
  /** Six seconds of a tune when it is chosen. */
  function hear(k) { var v = V; quiet(); sound(k).then(function (b) { if (V !== v || v.mood !== k || v.st !== 'menu' || !b || !v.ac) return; quiet(); var s = v.ac.createBufferSource(), g = v.ac.createGain(), t = v.ac.currentTime; s.buffer = b; s.connect(g); g.connect(v.ac.destination); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + 0.3); g.gain.setValueAtTime(1, t + 7); g.gain.linearRampToValueAtTime(0.0001, t + 8); s.start(0, BEAT[k] * TUNES[k].bar * 2, 8.2); v.pre = s; }); }
  function quiet() { if (V && V.pre) { try { V.pre.stop(); } catch (e) { /* ended */ } V.pre = null; } }

  /* ------------------------------ where people find it ------------------------------ */
  function cardHtml() {
    if (!on() || !S().data) return ''; css(); var m = B().member(), p = m && P(m.id), l = []; if (p) { l = B().connectedOf(m.id).map(function (x) { return P(x.id); }).filter(hasPic); if (hasPic(p)) l.unshift(p); } else l = S().data.people.filter(hasPic); l = l.slice(0, 5);
    return '<button type="button" class="rc-card no-tr" data-recap-open><span class="rc-ph">' + l.map(function (x, i) { return '<img src="' + esc(x.photo_url) + '" alt="" loading="lazy" referrerpolicy="no-referrer" style="--r:' + ((i % 2 ? 1 : -1) * (4 + i * 2)) + 'deg">'; }).join('') + '<i>▶</i></span><span class="rc-t"><b>🎬 ' + esc(p ? tf('{n}, your 2026 recap is ready', { n: first(p) }) : tr('Your family recap 2026')) + '</b><small>' + esc(tr(p ? 'A video of you and your family, with music' : 'Log in and see your own family in a video')) + '</small></span></button>';
  }
  document.addEventListener('click', function (e) { var t = B() && e.target.closest && e.target.closest('[data-recap-open]'); if (!t) return; e.preventDefault(); e.stopPropagation(); open(); }, true);
  /** #recap=1: straight to the recap; who is not logged in finds their name first. #p=ID&me=1&recap=1: "Is this you?" comes first, then the recap. */
  function fromHash() {
    var h = location.hash, own = /[#&]p=/.test(h); if (!/[#&]recap=1\b/.test(h)) return false; if (own) { wait(); return false; }
    window.RM_RECAP_LINK = true; when(function () { return !$('#loading:not(.hidden)'); }, 30, function () { history.replaceState(null, '', location.pathname + location.search); open(); }); return true;
  }
  function when(ok, sec, go) { var end = Date.now() + sec * 1000, iv = setInterval(function () { if (B() && B().ready() && ok()) { clearInterval(iv); go(); } else if (Date.now() > end) clearInterval(iv); }, 300); }
  function wait() { when(function () { var m = B().member(); return m && P(m.id) && $('#loading.hidden'); }, 1200, function () { setTimeout(function () { if ($('#sheet #wdPh')) B().closeSheet(); if (!V) open(); }, 1200); }); }

  var WORDS = {
    'and family': ['കുടുംബവും', 'और परिवार', 'ಮತ್ತು ಕುಟುಂಬ'], 'Our year, our people': ['നമ്മുടെ വർഷം, നമ്മുടെ ആളുകൾ', 'हमारा साल, हमारे लोग', 'ನಮ್ಮ ವರ್ಷ, ನಮ್ಮ ಜನ'], 'It starts with you': ['തുടക്കം നിങ്ങളിൽ നിന്ന്', 'शुरुआत आपसे', 'ಆರಂಭ ನಿಮ್ಮಿಂದ'],
    'Side by side': ['എന്നും ഒരുമിച്ച്', 'हमेशा साथ-साथ', 'ಸದಾ ಜೊತೆಯಾಗಿ'], 'Always in our hearts': ['എന്നും നമ്മുടെ ഹൃദയത്തിൽ', 'हमेशा हमारे दिल में', 'ಸದಾ ನಮ್ಮ ಹೃದಯದಲ್ಲಿ'], '{n} children': ['{n} മക്കൾ', '{n} बच्चे', '{n} ಮಕ್ಕಳು'],
    'Our pride, every single day': ['എന്നും ഞങ്ങളുടെ അഭിമാനം', 'हर दिन हमारा गर्व', 'ಪ್ರತಿದಿನ ನಮ್ಮ ಹೆಮ್ಮೆ'], 'One heart, shared with all of them': ['ഒരു ഹൃദയം, എല്ലാവർക്കുമായി', 'एक दिल, सबके लिए', 'ಒಂದೇ ಹೃದಯ, ಎಲ್ಲರಿಗಾಗಿ'], 'Our grandchild': ['ഞങ്ങളുടെ പേരക്കുട്ടി', 'हमारा नाती-पोता', 'ನಮ್ಮ ಮೊಮ್ಮಗು'], '{n} grandchildren': ['{n} പേരക്കുട്ടികൾ', '{n} नाती-पोते', '{n} ಮೊಮ್ಮಕ್ಕಳು'], 'The best noise in the house': ['വീട്ടിലെ ഏറ്റവും നല്ല ബഹളം', 'घर की सबसे प्यारी रौनक', 'ಮನೆಯ ಅತ್ಯಂತ ಸುಂದರ ಗದ್ದಲ'],
    'Where you come from': ['നിങ്ങളുടെ വേരുകൾ', 'आपकी जड़ें', 'ನಿಮ್ಮ ಬೇರುಗಳು'], 'Their love is in every one of us': ['അവരുടെ സ്നേഹം നമ്മളിലെല്ലാമുണ്ട്', 'उनका प्यार हम सब में है', 'ಅವರ ಪ್ರೀತಿ ನಮ್ಮೆಲ್ಲರಲ್ಲಿದೆ'], 'Always there for each other': ['എന്നും പരസ്പരം തുണയായി', 'हमेशा एक-दूसरे के साथ', 'ಸದಾ ಒಬ್ಬರಿಗೊಬ್ಬರು ಜೊತೆಯಾಗಿ'], '{n} brothers and sisters': ['{n} സഹോദരങ്ങൾ', '{n} भाई-बहन', '{n} ಸಹೋದರ ಸಹೋದರಿಯರು'],
    'Moments we shared': ['നമ്മൾ പങ്കിട്ട നിമിഷങ്ങൾ', 'साथ बिताए पल', 'ನಾವು ಹಂಚಿಕೊಂಡ ಕ್ಷಣಗಳು'], '{n} people': ['{n} പേർ', '{n} लोग', '{n} ಜನ'], 'One family. And you are part of it.': ['ഒരു കുടുംബം. നിങ്ങളും അതിലുണ്ട്.', 'एक परिवार। और आप इसका हिस्सा हैं।', 'ಒಂದು ಕುಟುಂಬ. ನೀವೂ ಅದರ ಭಾಗ.'],
    'Goodbye 2026': ['വിട 2026', 'अलविदा 2026', 'ವಿದಾಯ 2026'], 'Hello 2027!': ['സ്വാഗതം 2027!', 'स्वागत 2027!', 'ಸ್ವಾಗತ 2027!'], 'With love from our family': ['ഞങ്ങളുടെ കുടുംബത്തിന്റെ സ്നേഹത്തോടെ', 'हमारे परिवार की ओर से प्यार', 'ನಮ್ಮ ಕುಟುಂಬದಿಂದ ಪ್ರೀತಿಯಿಂದ'], 'See your own family recap': ['നിങ്ങളുടെ കുടുംബ വീഡിയോ കാണൂ', 'अपने परिवार का वीडियो देखें', 'ನಿಮ್ಮ ಕುಟುಂಬದ ವೀಡಿಯೊ ನೋಡಿ'],
    'Add your own photos': ['സ്വന്തം ഫോട്ടോകൾ ചേർക്കൂ', 'अपनी फ़ोटो जोड़ें', 'ನಿಮ್ಮ ಫೋಟೋಗಳನ್ನು ಸೇರಿಸಿ'], 'Warm home': ['സ്നേഹവീട്', 'प्यारा घर', 'ಬೆಚ್ಚನೆಯ ಮನೆ'], 'Harp and strings': ['ഹാർപ്പും വയലിനും', 'हार्प और वायलिन', 'ಹಾರ್ಪ್ ಮತ್ತು ವಯಲಿನ್'], 'Happy days': ['സന്തോഷദിനങ്ങൾ', 'ख़ुशी के दिन', 'ಸಂತೋಷದ ದಿನಗಳು'], 'Guitar and claps': ['ഗിറ്റാറും കൈയടിയും', 'गिटार और ताली', 'ಗಿಟಾರ್ ಮತ್ತು ಚಪ್ಪಾಳೆ'], 'Celebration': ['ആഘോഷം', 'जश्न', 'ಸಂಭ್ರಮ'], 'Drums and oud': ['ദഫും ഊദും', 'दफ़ और ऊद', 'ದಫ್ ಮತ್ತು ಊದ್'], 'Quiet evening': ['ശാന്തമായ സന്ധ്യ', 'शांत शाम', 'ಶಾಂತ ಸಂಜೆ'], 'Soft piano': ['മൃദുവായ പിയാനോ', 'मधुर पियानो', 'ಮೃದು ಪಿಯಾನೋ'],
    'Making your family recap': ['നിങ്ങളുടെ കുടുംബ വീഡിയോ ഒരുക്കുന്നു', 'आपका परिवार वीडियो बन रहा है', 'ನಿಮ್ಮ ಕುಟುಂಬದ ವೀಡಿಯೊ ಸಿದ್ಧವಾಗುತ್ತಿದೆ'], 'Collecting the photos…': ['ഫോട്ടോകൾ എടുക്കുന്നു…', 'फ़ोटो इकट्ठी हो रही हैं…', 'ಫೋಟೋಗಳನ್ನು ಸಂಗ್ರಹಿಸುತ್ತಿದೆ…'], '{n}, this is your 2026': ['{n}, ഇതാ നിങ്ങളുടെ 2026', '{n}, यह है आपका 2026', '{n}, ಇದು ನಿಮ್ಮ 2026'], 'Did you like it?': ['ഇഷ്ടപ്പെട്ടോ?', 'पसंद आया?', 'ಇಷ್ಟವಾಯಿತೇ?'], 'Choose your music': ['സംഗീതം തിരഞ്ഞെടുക്കൂ', 'अपना संगीत चुनें', 'ಸಂಗೀತ ಆಯ್ಕೆಮಾಡಿ'],
    'Share as a video': ['വീഡിയോ ആയി അയക്കൂ', 'वीडियो भेजें', 'ವೀಡಿಯೊ ಕಳುಹಿಸಿ'], 'Again': ['വീണ്ടും', 'फिर से', 'ಮತ್ತೆ'], 'Invite': ['ക്ഷണിക്കൂ', 'बुलाएँ', 'ಆಹ್ವಾನಿಸಿ'], 'Choose the photos': ['ഫോട്ടോകൾ തിരഞ്ഞെടുക്കൂ', 'फ़ोटो चुनें', 'ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ'], 'Continue': ['തുടരുക', 'जारी रखें', 'ಮುಂದುವರಿಸಿ'], 'From the start': ['ആദ്യം മുതൽ', 'शुरू से', 'ಮೊದಲಿನಿಂದ'],
    'Your video is being made. Keep this page open.': ['വീഡിയോ തയ്യാറാകുന്നു. ഈ പേജ് അടയ്ക്കരുത്.', 'वीडियो बन रहा है। यह पेज खुला रखें।', 'ವೀಡಿಯೊ ಸಿದ್ಧವಾಗುತ್ತಿದೆ. ಈ ಪುಟ ತೆರೆದಿಡಿ.'], 'Your video is ready': ['വീഡിയോ തയ്യാർ', 'वीडियो तैयार है', 'ವೀಡಿಯೊ ಸಿದ್ಧ'], 'Send on WhatsApp': ['WhatsApp-ൽ അയക്കൂ', 'WhatsApp पर भेजें', 'WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ'], 'Post in Memories': ['ഓർമ്മകളിൽ ഇടൂ', 'यादों में डालें', 'ನೆನಪುಗಳಲ್ಲಿ ಹಾಕಿ'], 'In Memories': ['ഓർമ്മകളിലുണ്ട്', 'यादों में है', 'ನೆನಪುಗಳಲ್ಲಿದೆ'], 'Other music': ['വേറെ സംഗീതം', 'दूसरा संगीत', 'ಬೇರೆ ಸಂಗೀತ'], 'In Memories, everyone on RootMap can see it.': ['ഓർമ്മകളിൽ ഇട്ടാൽ RootMap-ൽ എല്ലാവർക്കും കാണാം.', 'यादों में डालने पर RootMap पर सब देख सकते हैं।', 'ನೆನಪುಗಳಲ್ಲಿ ಹಾಕಿದರೆ RootMap ನಲ್ಲಿ ಎಲ್ಲರೂ ನೋಡಬಹುದು.'],
    'Your 2026 with your family, in a video': ['കുടുംബത്തോടൊപ്പം നിങ്ങളുടെ 2026, ഒരു വീഡിയോയിൽ', 'परिवार के साथ आपका 2026, एक वीडियो में', 'ಕುಟುಂಬದೊಂದಿಗೆ ನಿಮ್ಮ 2026, ಒಂದು ವೀಡಿಯೊದಲ್ಲಿ'], 'Made from your family photos, with music': ['കുടുംബ ഫോട്ടോകളും സംഗീതവും ചേർത്ത്', 'परिवार की फ़ोटो और संगीत के साथ', 'ಕುಟುಂಬದ ಫೋಟೋ ಮತ್ತು ಸಂಗೀತದೊಂದಿಗೆ'],
    'Are these the right photos?': ['ഈ ഫോട്ടോകൾ ശരിയാണോ?', 'क्या ये फ़ोटो सही हैं?', 'ಈ ಫೋಟೋಗಳು ಸರಿಯೇ?'], 'Replace a photo with a better one, or tap ✓ to leave it out.': ['നല്ല ഫോട്ടോ മാറ്റി ഇടൂ. വേണ്ടെങ്കിൽ ✓ അമർത്തൂ.', 'बेहतर फ़ोटो लगाएँ, या हटाने के लिए ✓ दबाएँ।', 'ಉತ್ತಮ ಫೋಟೋ ಹಾಕಿ, ಬೇಡವಾದರೆ ✓ ಒತ್ತಿ.'], 'Replace': ['മാറ്റൂ', 'बदलें', 'ಬದಲಿಸಿ'], 'Add photo': ['ഫോട്ടോ ചേർക്കൂ', 'फ़ोटो जोड़ें', 'ಫೋಟೋ ಸೇರಿಸಿ'], 'Replace photos': ['ഫോട്ടോകൾ മാറ്റൂ', 'फ़ोटो बदलें', 'ಫೋಟೋಗಳನ್ನು ಬದಲಿಸಿ'], 'You and your family': ['നിങ്ങളും കുടുംബവും', 'आप और आपका परिवार', 'ನೀವು ಮತ್ತು ನಿಮ್ಮ ಕುಟುಂಬ'], 'Show in the video': ['വീഡിയോയിൽ കാണിക്കുക', 'वीडियो में दिखाएँ', 'ವೀಡಿಯೊದಲ್ಲಿ ತೋರಿಸಿ'],
    'Photos are good, make my video': ['ഫോട്ടോകൾ ശരി, വീഡിയോ ഉണ്ടാക്കൂ', 'फ़ोटो ठीक हैं, वीडियो बनाएँ', 'ಫೋಟೋ ಸರಿ, ವೀಡಿಯೊ ಮಾಡಿ'], 'Where should this photo be used?': ['ഈ ഫോട്ടോ എവിടെ ഉപയോഗിക്കണം?', 'यह फ़ोटो कहाँ लगानी है?', 'ಈ ಫೋಟೋ ಎಲ್ಲಿ ಬಳಸಬೇಕು?'], 'Only in my video': ['എന്റെ വീഡിയോയിൽ മാത്രം', 'सिर्फ़ मेरे वीडियो में', 'ನನ್ನ ವೀಡಿಯೊದಲ್ಲಿ ಮಾತ್ರ'], 'In my video and in RootMap': ['വീഡിയോയിലും RootMap-ലും', 'वीडियो और RootMap दोनों में', 'ವೀಡಿಯೊ ಮತ್ತು RootMap ಎರಡರಲ್ಲೂ'], 'In RootMap it becomes the profile photo.': ['RootMap-ൽ ഇത് പ്രൊഫൈൽ ഫോട്ടോ ആകും.', 'RootMap में यह प्रोफ़ाइल फ़ोटो बनेगी।', 'RootMap ನಲ್ಲಿ ಇದು ಪ್ರೊಫೈಲ್ ಫೋಟೋ ಆಗುತ್ತದೆ.'], 'In RootMap it becomes the profile photo after the admin has checked it.': ['അഡ്മിൻ നോക്കിയ ശേഷം RootMap-ൽ ഇത് പ്രൊഫൈൽ ഫോട്ടോ ആകും.', 'एडमिन के देखने के बाद RootMap में यह प्रोफ़ाइल फ़ोटो बनेगी।', 'ಅಡ್ಮಿನ್ ನೋಡಿದ ನಂತರ RootMap ನಲ್ಲಿ ಇದು ಪ್ರೊಫೈಲ್ ಫೋಟೋ ಆಗುತ್ತದೆ.'], 'From my phone': ['എന്റെ ഫോണിൽ നിന്ന്', 'मेरे फ़ोन से', 'ನನ್ನ ಫೋನಿನಿಂದ'], 'They have a recap too': ['അവർക്കും വീഡിയോ ഉണ്ട്', 'उनका वीडियो भी है', 'ಅವರಿಗೂ ವೀಡಿಯೊ ಇದೆ'], 'Send the link. It opens on their own family.': ['ലിങ്ക് അയക്കൂ. അത് അവരുടെ സ്വന്തം കുടുംബത്തിൽ തുറക്കും.', 'लिंक भेजें। यह उनके अपने परिवार पर खुलता है।', 'ಲಿಂಕ್ ಕಳುಹಿಸಿ. ಅದು ಅವರ ಕುಟುಂಬದಲ್ಲಿ ತೆರೆಯುತ್ತದೆ.'], 'All your close relatives have joined.': ['അടുത്ത ബന്ധുക്കൾ എല്ലാവരും ചേർന്നു.', 'सभी क़रीबी रिश्तेदार जुड़ चुके हैं।', 'ಹತ್ತಿರದ ಸಂಬಂಧಿಕರೆಲ್ಲ ಸೇರಿದ್ದಾರೆ.'], 'Send to a family group': ['ഫാമിലി ഗ്രൂപ്പിലേക്ക് അയക്കൂ', 'फ़ैमिली ग्रुप में भेजें', 'ಕುಟುಂಬದ ಗುಂಪಿಗೆ ಕಳುಹಿಸಿ'],
    'The video is not ready yet. Tap again to stop.': ['വീഡിയോ തയ്യാറായിട്ടില്ല. നിർത്താൻ വീണ്ടും അമർത്തൂ.', 'वीडियो अभी तैयार नहीं। रोकने के लिए फिर दबाएँ।', 'ವೀಡಿಯೊ ಇನ್ನೂ ಸಿದ್ಧವಾಗಿಲ್ಲ. ನಿಲ್ಲಿಸಲು ಮತ್ತೆ ಒತ್ತಿ.'], 'The video stopped because the page was closed. Please try again.': ['പേജ് അടച്ചതിനാൽ വീഡിയോ നിന്നു. വീണ്ടും ശ്രമിക്കൂ.', 'पेज बंद होने से वीडियो रुक गया। फिर कोशिश करें।', 'ಪುಟ ಮುಚ್ಚಿದ್ದರಿಂದ ವೀಡಿಯೊ ನಿಂತಿತು. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'], 'This phone cannot make the video. You can still play it here.': ['ഈ ഫോണിൽ വീഡിയോ ഉണ്ടാക്കാൻ പറ്റില്ല. ഇവിടെ കാണാം.', 'यह फ़ोन वीडियो नहीं बना सकता। यहाँ देख सकते हैं।', 'ಈ ಫೋನ್ ವೀಡಿಯೊ ಮಾಡಲಾರದು. ಇಲ್ಲಿ ನೋಡಬಹುದು.'],
    'Saved on your phone.': ['ഫോണിൽ സേവ് ചെയ്തു.', 'फ़ोन में सेव हो गया।', 'ಫೋನಿನಲ್ಲಿ ಉಳಿಸಲಾಗಿದೆ.'], 'Our family recap 2026': ['ഞങ്ങളുടെ കുടുംബം 2026', 'हमारा परिवार 2026', 'ನಮ್ಮ ಕುಟುಂಬ 2026'], 'Yours is ready too. Open it here:': ['നിങ്ങളുടേതും തയ്യാർ. ഇവിടെ തുറക്കൂ:', 'आपका भी तैयार है। यहाँ खोलें:', 'ನಿಮ್ಮದೂ ಸಿದ್ಧವಾಗಿದೆ. ಇಲ್ಲಿ ತೆರೆಯಿರಿ:'], 'Your recap goes to Memories. It can take a minute.': ['വീഡിയോ ഓർമ്മകളിലേക്ക് പോകുന്നു. ഒരു മിനിറ്റ് എടുത്തേക്കാം.', 'वीडियो यादों में जा रहा है। एक मिनट लग सकता है।', 'ವೀಡಿಯೊ ನೆನಪುಗಳಿಗೆ ಹೋಗುತ್ತಿದೆ. ಒಂದು ನಿಮಿಷ ಬೇಕಾಗಬಹುದು.'],
    '{n}, your family recap 2026 is ready!': ['{n}, നിങ്ങളുടെ കുടുംബത്തിന്റെ 2026 വീഡിയോ തയ്യാർ!', '{n}, आपके परिवार का 2026 वीडियो तैयार है!', '{n}, ನಿಮ್ಮ ಕುಟುಂಬದ 2026 ವೀಡಿಯೊ ಸಿದ್ಧ!'], 'Tap and see your family in a video:': ['അമർത്തി നിങ്ങളുടെ കുടുംബത്തെ വീഡിയോയിൽ കാണൂ:', 'दबाएँ और अपने परिवार को वीडियो में देखें:', 'ಒತ್ತಿ, ನಿಮ್ಮ ಕುಟುಂಬವನ್ನು ವೀಡಿಯೊದಲ್ಲಿ ನೋಡಿ:'],
    '{n}, your 2026 recap is ready': ['{n}, നിങ്ങളുടെ 2026 വീഡിയോ തയ്യാർ', '{n}, आपका 2026 वीडियो तैयार है', '{n}, ನಿಮ್ಮ 2026 ವೀಡಿಯೊ ಸಿದ್ಧ'], 'Your family recap 2026': ['നിങ്ങളുടെ കുടുംബം 2026', 'आपका परिवार 2026', 'ನಿಮ್ಮ ಕುಟುಂಬ 2026'], 'A video of you and your family, with music': ['നിങ്ങളുടെയും കുടുംബത്തിന്റെയും വീഡിയോ, സംഗീതത്തോടെ', 'आप और आपके परिवार का वीडियो, संगीत के साथ', 'ನೀವು ಮತ್ತು ನಿಮ್ಮ ಕುಟುಂಬದ ವೀಡಿಯೊ, ಸಂಗೀತದೊಂದಿಗೆ'], 'Log in and see your own family in a video': ['ലോഗിൻ ചെയ്ത് നിങ്ങളുടെ കുടുംബത്തെ വീഡിയോയിൽ കാണൂ', 'लॉग इन करें और अपने परिवार को वीडियो में देखें', 'ಲಾಗಿನ್ ಆಗಿ ನಿಮ್ಮ ಕುಟುಂಬವನ್ನು ವೀಡಿಯೊದಲ್ಲಿ ನೋಡಿ'], 'Log in once. Your recap is made from the photos of your own family.': ['ഒരിക്കൽ ലോഗിൻ ചെയ്യൂ. നിങ്ങളുടെ കുടുംബ ഫോട്ടോകളിൽ നിന്നാണ് വീഡിയോ.', 'एक बार लॉग इन करें। वीडियो आपके परिवार की फ़ोटो से बनता है।', 'ಒಮ್ಮೆ ಲಾಗಿನ್ ಆಗಿ. ವೀಡಿಯೊ ನಿಮ್ಮ ಕುಟುಂಬದ ಫೋಟೋಗಳಿಂದ ಆಗುತ್ತದೆ.'], 'Recap': ['റീക്യാപ്പ്', 'रीकैप', 'ರೀಕ್ಯಾಪ್'], 'Recap 2026': ['റീക്യാപ്പ് 2026', 'रीकैप 2026', 'ರೀಕ್ಯಾಪ್ 2026']
  };
  function css() {
    if ($('#rcCss')) return; if (B().addWords) B().addWords(WORDS); var s = document.createElement('style'); s.id = 'rcCss';
    s.textContent = 'body:has(>.rc-ov) #chatPop,body:has(>.rc-ov) .rk-pop{display:none!important}.rc-ov{position:fixed;inset:0;z-index:45;background:#0d0b10;color:#fff;outline:0;display:flex;align-items:center;justify-content:center;touch-action:manipulation}.rc-box{position:relative;height:100%;width:100%;max-width:56.25vh;max-width:56.25dvh;overflow:hidden}.rc-box canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}' +
      '.rc-bars{position:absolute;left:10px;right:64px;top:max(14px,env(safe-area-inset-top));display:flex;gap:4px;z-index:2}.rc-bars[hidden]{display:none}.rc-bars i{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.4);overflow:hidden;box-shadow:0 0 2px rgba(0,0,0,.5)}.rc-bars b{display:block;height:100%;width:0;background:#fff}' +
      '.rc-x{position:absolute;right:8px;top:max(6px,env(safe-area-inset-top));z-index:4;width:46px;height:46px;border-radius:50%;border:0;background:rgba(0,0,0,.45);color:#fff;font-size:20px}.rc-z{position:absolute;top:60px;bottom:0;background:none;border:0;opacity:0}.rc-z.l{left:0;width:28%}.rc-z.m{left:28%;width:44%}.rc-z.r{right:0;width:28%}' +
      '.rc-s,.rc-f{position:absolute;left:0;right:0;bottom:0;padding:16px 14px max(14px,env(safe-area-inset-bottom));background:#fff;color:#1c2733;border-radius:22px 22px 0 0;text-align:center;display:flex;flex-direction:column;gap:8px}.rc-f{top:0;border-radius:0;overflow:auto;padding-top:58px;justify-content:flex-start}.rc-ov h2{margin:0;font-size:21px}.rc-ov p{margin:0;font-size:15.5px}.rc-ov small{font-size:12.5px}.rc-ov .btn{min-height:50px;font-size:17px;display:flex;align-items:center;justify-content:center;width:100%}.rc-ov .btn.link{background:none;min-height:44px;font-size:16px;color:#1f3a5f}.rc-2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.rc-2 .btn{font-size:15.5px;padding:4px 6px}.rc-ok{align-self:center;color:#1b7f4b;font-weight:700}' +
      '.rc-m{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}.rc-m button{border:3px solid transparent;border-radius:14px;padding:8px 2px;min-height:86px;background:linear-gradient(160deg,var(--a),var(--b));color:var(--i);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:0}.rc-m button[aria-pressed=true]{border-color:#1b7f4b;box-shadow:0 0 0 2px #fff inset}.rc-m span{font-size:22px}.rc-m b{font-size:13px;line-height:1.15}.rc-m small{font-size:12.5px;line-height:1.1;opacity:.9}' +
      '.rc-c{position:absolute;inset:0;background:linear-gradient(160deg,#7a1540,#1a2b5e);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center}.rc-big{font-size:64px;animation:rcb 1.2s ease-in-out infinite alternate}@keyframes rcb{to{transform:scale(1.12) rotate(4deg)}}.rc-p{width:70%;height:10px;border-radius:6px;background:rgba(255,255,255,.25);overflow:hidden}.rc-p i{display:block;height:100%;width:4%;background:#ffb62e;transition:width .3s}.rc-n{position:absolute;left:14px;right:14px;bottom:max(16px,env(safe-area-inset-bottom));background:rgba(0,0,0,.72);border-radius:14px;padding:12px;text-align:center;font-size:15px}' +
      '.rc-g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.rc-f h3{margin:6px 0 0;font-size:16px;text-align:left}.rc-ti{border-radius:12px;overflow:hidden;background:#eef2f7;min-width:0}.rc-im{position:relative;aspect-ratio:1;background:#c9d6e6}.rc-im img{width:100%;height:100%;object-fit:cover;object-position:50% 25%;display:block}.rc-im>span{display:flex;height:100%;align-items:center;justify-content:center;font-size:40px;font-weight:700;color:#fff;background:#8aa3c0;text-transform:uppercase}.rc-im>b{position:absolute;left:0;right:0;bottom:0;padding:12px 6px 4px;font-size:13.5px;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.75));overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rc-ti.off img{opacity:.25}' +
      '.rc-ck{position:absolute;right:0;top:0;width:46px;height:46px;border:0;background:none;padding:0}.rc-ck em{position:absolute;right:5px;top:5px;width:28px;height:28px;border-radius:50%;background:#1b7f4b;color:#fff;font-style:normal;font-size:15px;display:flex;align-items:center;justify-content:center;border:2px solid #fff}.rc-ti.off .rc-ck em{background:#8b97a4}.rc-re{position:relative;display:flex;align-items:center;justify-content:center;min-height:44px;padding:2px 4px;font-size:14px;font-weight:700;color:#1f3a5f;cursor:pointer;line-height:1.15}.rc-re.no{background:#1b7f4b;color:#fff}.rc-f input[type=file]{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:0;cursor:pointer}.rc-re:focus-within,.rc-add:focus-within{outline:3px solid #ffb62e;outline-offset:-3px}.rc-add{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:110px;font-size:30px;color:#1f3a5f;border:2px dashed #9fb2c8;border-radius:12px}' +
      '.rc-go{position:sticky;bottom:calc(-1*max(14px,env(safe-area-inset-bottom)));margin:0 -14px;padding:10px 14px max(12px,env(safe-area-inset-bottom));background:#fff;box-shadow:0 -4px 12px rgba(0,0,0,.12);z-index:1}.rc-go .btn{font-size:16.5px}.rc-pk{position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.6)}.rc-pk img{width:110px;height:110px;object-fit:cover;border-radius:14px;align-self:center}' +
      '.rc-i{display:flex;align-items:center;gap:10px;text-align:left}.rc-i>span:nth-child(2){flex:1;min-width:0}.rc-i b,.rc-i small{display:block}.rc-i .btn{width:auto;padding:0 14px}.rc-a{width:48px;height:48px;border-radius:50%;overflow:hidden;background:#dbe5f1;color:#1f3a5f;display:flex;align-items:center;justify-content:center;font-weight:700;flex:none}.rc-a img{width:100%;height:100%;object-fit:cover}' +
      '.rc-card{display:flex;align-items:center;gap:12px;width:100%;border:0;border-radius:16px;margin:0 0 12px;padding:12px;min-height:104px;text-align:left;color:#ffeccb;background:linear-gradient(120deg,#7a1540,#40296b 60%,#152a5c);box-shadow:0 2px 8px rgba(0,0,0,.18)}.rc-ph{position:relative;width:128px;height:84px;flex:none}.rc-ph img{position:absolute;left:50%;top:50%;width:62px;height:62px;margin:-31px;object-fit:cover;border:3px solid #fff;border-radius:6px;transform:rotate(var(--r)) translateX(calc(var(--r) * 0))}.rc-ph img:nth-of-type(1){left:28%}.rc-ph img:nth-of-type(2){left:72%}.rc-ph img:nth-of-type(3){left:36%;top:58%}.rc-ph img:nth-of-type(4){left:64%;top:44%}.rc-ph i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border-radius:50%;background:#ffb62e;color:#3a0a1e;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:20px;padding-left:3px}.rc-t b{display:block;font-size:17px;line-height:1.25}.rc-t small{display:block;font-size:14px;margin-top:4px;color:#fff}#memFeed>.rc-card{margin:8px;width:calc(100% - 16px)}' +
      '@media (max-height:620px){.rc-m button{min-height:66px}.rc-m small{display:none}.rc-s{gap:6px;padding-top:10px}}';
    document.head.appendChild(s);
  }
  window.RMRecap = { open: open, on: on, card: cardHtml, fromHash: fromHash, isOpen: function () { return !!V; }, deep: function () { return V && (V.st === 'photos' || V.st === 'invite') ? V.pick ? 2 : 1 : 0; }, _t: { build: build, frame: frame, compose: compose, C: function () { return C; }, V: function () { return V; }, PIC: PIC, gather: gather } };
  document.addEventListener('DOMContentLoaded', function () { css(); fromHash(); });
})();
