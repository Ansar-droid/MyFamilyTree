/* RootMap · light music while the family tree plays · RM_MUSIC · Dec 26
 * Ansar (Dec 26, 23:04): "add a light music in the family tree when playing".
 * An own quiet tune (harp and soft strings), made by the phone itself from the notes below: no music file, no data, no rights of anybody else.
 * It gets softer while the voice speaks, stops with Pause, fades out after the last picture, and is silent when RootMap is in the background.
 * The button 🎵 in the player switches it off and on; the phone remembers it. index.html calls RMMusic.sync(). Without this file the player works as before.
 */
(function () {
  'use strict';
  var KEY = 'rm_music_v1', LOUD = 0.9, SOFT = 0.26, BEAT = 0.8, M = { ac: null, out: null, room: null, on: false, at: 0, bar: 0, iv: 0, stop: 0 };
  /* 16 bars of 3 beats in D major. Bass, chord, tune: [half beat in the bar, note]. Numbers are piano keys (60 = middle C). */
  var BARS = [
    [38, [57, 62, 66], [[0, 78], [4, 81]]], [45, [57, 61, 64], [[0, 76], [4, 73]]], [47, [59, 62, 66], [[0, 74], [2, 76], [4, 78]]], [43, [55, 59, 62], [[0, 74]]],
    [38, [57, 62, 66], [[0, 78], [4, 81]]], [43, [59, 62, 67], [[0, 83], [4, 81]]], [40, [55, 59, 64], [[0, 79], [2, 78], [4, 76]]], [45, [57, 61, 64], [[0, 76]]],
    [47, [59, 62, 66], [[0, 81], [4, 78]]], [43, [55, 59, 62], [[0, 79], [4, 74]]], [38, [57, 62, 66], [[0, 78], [2, 76], [4, 74]]], [45, [57, 61, 64], [[0, 76]]],
    [43, [55, 59, 62], [[0, 83], [4, 81]]], [45, [57, 61, 64], [[0, 79], [4, 76]]], [38, [57, 62, 66], [[0, 74]]], [38, [57, 62, 66], []]
  ];
  function hz(n) { return 440 * Math.pow(2, (n - 69) / 12); }
  function want() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function can() { return !!(window.AudioContext || window.webkitAudioContext); }

  /** The room: everything goes through a quiet echo. */
  function build(ac) {
    var out = ac.createGain(), dry = ac.createGain(), room = ac.createConvolver(), wet = ac.createGain(), n = Math.floor(ac.sampleRate * 1.8), b = ac.createBuffer(2, n, ac.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    room.buffer = b; wet.gain.value = 0.3; dry.connect(out); dry.connect(room); room.connect(wet); wet.connect(out); out.connect(ac.destination);
    return { out: out, dry: dry };
  }
  function harp(ac, to, n, t, v) {
    [[1, v, 1.9], [2, v * 0.22, 1.1], [3, v * 0.08, 0.6]].forEach(function (p) {
      var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz(n) * p[0]; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(p[1], t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + p[2]);
      o.connect(g); g.connect(to); o.start(t); o.stop(t + p[2] + 0.05);
    });
  }
  function strings(ac, to, n, t, len, v) {
    var g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.9); g.gain.setValueAtTime(v, t + len - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.9);
    [-4, 4].forEach(function (c) { var o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(n); o.detune.value = c; o.connect(f); o.start(t); o.stop(t + len + 1); });
    f.connect(g); g.connect(to);
  }
  function bar(ac, to, k, t) {
    var b = BARS[k % BARS.length], h = BEAT / 2, up = [b[0] + 12, b[1][0], b[1][1], b[1][2], b[1][1], b[1][0]];
    strings(ac, to, b[0] + 12, t, BEAT * 3, 0.05); b[1].forEach(function (n) { strings(ac, to, n, t, BEAT * 3, 0.024); });
    up.forEach(function (n, i) { harp(ac, to, n, t + i * h, i ? 0.07 : 0.1); });
    b[2].forEach(function (x) { harp(ac, to, x[1], t + x[0] * h, 0.15); });
  }

  function level(v, s) { var g = M.out.gain, t = M.ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, s); }
  function speaks() { try { return !!(window.speechSynthesis && window.speechSynthesis.speaking); } catch (e) { return false; } }
  function tick() {
    if (!M.on || M.ac.state !== 'running') return;
    if (M.at < M.ac.currentTime) M.at = M.ac.currentTime + 0.1;
    while (M.at < M.ac.currentTime + 2) { bar(M.ac, M.dry, M.bar++, M.at); M.at += BEAT * 3; }
    var s = speaks(); if (s !== M.sp && !M.fade) { M.sp = s; level(s ? SOFT : LOUD, s ? 0.15 : 0.6); }
  }
  function wake() { if (M.on && M.ac && !document.hidden && M.ac.state !== 'running') { try { var p = M.ac.resume(); if (p && p.catch) p.catch(function () { /* needs a tap */ }); } catch (e) { /* needs a tap */ } } }
  function start() {
    clearTimeout(M.stop); M.fade = false; if (!can() || !want()) return;
    try {
      if (!M.ac) { M.ac = new (window.AudioContext || window.webkitAudioContext)(); var r = build(M.ac); M.out = r.out; M.dry = r.dry; M.out.gain.value = 0.0001; }
      if (!M.on) { M.on = true; M.sp = null; M.iv = setInterval(tick, 300); } else { M.sp = null; }
      wake(); tick();
    } catch (e) { M.on = false; }
  }
  /** Softer and softer, then silent; after a stop the tune starts again from its first bar. */
  function end(sec, again) {
    if (!M.on || !M.ac) return; M.fade = true; level(0.0001, sec / 4); clearTimeout(M.stop);
    M.stop = setTimeout(function () { clearInterval(M.iv); M.on = false; M.fade = false; M.at = 0; if (again) M.bar = 0; try { M.ac.suspend(); } catch (e) { /* ignore */ } }, sec * 1000);
  }
  /** open: the player is on the screen; playing: it moves; last: it stands at the last picture */
  function sync(open, playing, last) {
    clearTimeout(M.wait); paint();
    if (open && playing) start(); else if (open && last) end(12, true); else if (!open) end(0.6, true);
    else M.wait = setTimeout(function () { if (!document.querySelector('#ftpAsk')) end(1, false); }, 250); // the player waits for a missing name: the music goes on
  }
  function label() { return want() ? '🎵' : '<s>🎵</s>'; }
  function button() { return can() ? '<button type="button" class="ftp-ic ftp-mus' + (want() ? ' on' : '') + '" data-rm-music aria-pressed="' + want() + '" aria-label="Music on or off">' + label() + '</button>' : ''; }
  function paint() { var b = document.querySelector('[data-rm-music]'); if (b) { b.classList.toggle('on', want()); b.setAttribute('aria-pressed', String(want())); b.innerHTML = label(); } }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-rm-music]'); if (!t) return; e.preventDefault(); e.stopPropagation();
    try { localStorage.setItem(KEY, want() ? '0' : '1'); } catch (x) { /* private mode */ } if (want()) start(); else end(0.4, false); paint();
  }, true);
  document.addEventListener('pointerdown', wake, true); document.addEventListener('click', wake, true); // a browser may ask for one tap before the first sound
  document.addEventListener('visibilitychange', function () { if (!M.ac) return; if (document.hidden) { try { M.ac.suspend(); } catch (e) { /* ignore */ } } else wake(); });
  window.RMMusic = { sync: sync, button: button, _: { build: build, bar: bar, len: BEAT * 3, M: M } };
})();
