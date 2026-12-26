/* RootMap · Pictures that explain (RM_SHOW, 26 Dec, Ansar: "if there is a confusion in UI by text, add an image, people won't have time to read it")
 * window.RMShow = { art, steps, row, li, flow, hero, note, fold }. Only drawn people, no words inside a picture, so one drawing serves all four languages.
 *   art(name)                     one drawing (SVG string)
 *   steps([[name, text], ...])    small pictures in a line with arrows: what happens first, next, last
 *   row([[name, text], ...])      the same without arrows
 *   li(emoji, title, more, n)     one line of a list: picture and title; the long explanation opens with a tap
 *   flow()                        you send, the admin checks, it is in the tree
 * Every page asks "window.RMShow ? picture : the old text", so nothing is lost when this file does not load.
 * A new feature: draw it here (viewBox 0 0 120 90), give it at most four words. */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }

  /* ------------------------------ parts ------------------------------ */
  function el(d, f, x) { return '<path d="' + d + '" fill="' + (f || 'none') + '"' + (x || '') + '/>'; }
  function ci(x, y, r, f, e) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + f + '"' + (e || '') + '/>'; }
  function re(x, y, w, h, r, f, e) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + f + '"' + (e || '') + '/>'; }
  function ln(d, c, w, e) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round"' + (e || '') + '/>'; }
  function at(x, y, s, h) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + h + '</g>'; }
  var NAVY = '#1d3557', GR = '#1a7f4b', GO = '#f5b82e', RED = '#d6322f', SK = ['#e9bd95', '#d09a6c', '#a86f47'];
  /** One person, about 40 wide and 52 high, the middle of the face at 0,0. k: gp gm m w b g */
  function who(k, x, y, s, shirt) {
    var sk = SK[{ gp: 1, gm: 0, m: 1, w: 0, b: 1, g: 0 }[k]], c = shirt || { gp: '#f4f1ea', gm: '#8e6bb0', m: '#2f6fb0', w: '#c2557a', b: '#e08a2b', g: '#2a9d8f' }[k], h = '';
    h += el('M-20 36c0-14 8-20 20-20s20 6 20 20z', c, k === 'gp' ? ' stroke="#cfc7b6" stroke-width="1.5"' : '');
    if (k === 'w' || k === 'gm') h += el('M-15 2c0-12 6-18 15-18s15 6 15 18c0 9-2 14-5 18h-20c-3-4-5-9-5-18z', k === 'gm' ? '#efe9f5' : '#7b2d4e');
    if (k === 'g') h += ci(-13, 0, 5, '#3a2618') + ci(13, 0, 5, '#3a2618');
    h += ci(0, 1, 12, sk);
    if (k === 'm') h += el('M-12.5 0c-1-10 5-15 12.5-15s13.5 5 12.5 15c-2-6-5-8-12.5-8s-10.5 2-12.5 8z', '#2b211b') + el('M-6 6.500c2-2 10-2 12 0-2 1.5-10 1.5-12 0z', '#2b211b');
    if (k === 'b' || k === 'g') h += el('M-12.5-1c0-9 5-13 12.5-13s12.5 4 12.5 13c-3-5-6-7-12.5-7s-9.5 2-12.5 7z', '#3a2618');
    if (k === 'gp') h += el('M-11.5 4c0 9 5 14 11.5 14s11.5-5 11.5-14c-3 3-6 3-11.5 3s-8.5 0-11.5-3z', '#fff') + el('M-12-4c0-8 5-11 12-11s12 3 12 11z', '#fff', ' stroke="#cfc7b6" stroke-width="1.2"');
    h += ci(-4.5, 0, 1.5, '#2b211b') + ci(4.5, 0, 1.5, '#2b211b');
    if (k === 'gm') h += ln('M-8.5 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M.5 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0', '#6b5a7a', 1.2);
    h += k === 'gp' ? ln('M-3 8.500q3 2.5 6 0', '#a05a40', 1.5) : ln('M-3.5 ' + (k === 'm' ? 9 : 5.5) + 'q3.5 3 7 0', '#8a3b2a', 1.5);
    return at(x, y, s, h);
  }
  function dot(x, y, r, i) { return ci(x, y, r, ['#cfe0f5', '#f6d3de', '#d5eedd', '#fbe3b8'][i % 4]) + ci(x, y - r * .2, r * .36, NAVY) + el('M' + (x - r * .6) + ' ' + (y + r * .68) + 'a' + r * .62 + ' ' + r * .52 + ' 0 0 1 ' + r * 1.2 + ' 0z', NAVY); }
  function phone(x, y, s, h) { return at(x, y, s, re(-17, -32, 34, 64, 6, NAVY) + re(-14, -26, 28, 50, 2, '#fff') + ci(0, 28, 1.8, '#8fa3bd') + (h || '')); }
  function tick(x, y, s, c) { return at(x, y, s, ci(0, 0, 11, c || GR, ' stroke="#fff" stroke-width="2"') + ln('M-5 0l3.5 4L5.5-4', '#fff', 3)); }
  function cross(x, y, s) { return at(x, y, s, ci(0, 0, 11, RED, ' stroke="#fff" stroke-width="2"') + ln('M-4-4l8 8M4-4l-8 8', '#fff', 3)); }
  function ask(x, y, s) { return at(x, y, s, ci(0, 0, 12, '#fff3d6', ' stroke="#c58a2b" stroke-width="2.5" stroke-dasharray="4 3"') + ln('M-4-3.500c0-5 8-5 8 0 0 3-4 3-4 6', '#8a5a14', 2.6) + ci(0, 6.5, 1.7, '#8a5a14')); }
  function hand(x, y, s) { return at(x, y, s, '<g class="sh-tap">' + el('M-3 0c0-4 6-4 6 0v10l9 2.500c3 1 4 3 3.5 6l-1.5 9h-14l-8-10c-2-3 1-5 3-4l2 2z', SK[0], ' stroke="#8a5a3a" stroke-width="1.5" stroke-linejoin="round"') + '</g>'); }
  function lens(x, y, s) { return at(x, y, s, ln('M9 9l11 11', '#8a5a14', 6) + ci(0, 0, 13, 'rgba(255,255,255,.55)', ' stroke="' + NAVY + '" stroke-width="4"')); }
  function heart(x, y, s, c) { return at(x, y, s, el('M0 9C-14-1-8-10 0-4 8-10 14-1 0 9z', c || '#e0405e')); }
  function wa(x, y, s) { return at(x, y, s, el('M-14 14l3-8a14 14 0 1 1 5.5 5z', '#25c05e') + el('M-5-6c-2 6 5 13 11 11l1.5-3-4-2.5-2 1.500c-2-.8-3.5-2.3-4.3-4.300l1.5-2-2.2-4z', '#fff')); }
  function bub(x, y, w, h, f, flip) { var t = flip ? x + w - 9 : x + 9, k = flip ? 1 : -1; return re(x, y, w, h, Math.min(7, h / 2.6), f) + el('M' + (t - 4) + ' ' + (y + h - 1) + 'h8l' + (k * 5 - 1) + ' 7z', f); }
  function wav(x, y, c) { return '<g class="sh-wav">' + ln('M' + x + ' ' + (y - 6) + 'q4 6 0 12M' + (x + 6) + ' ' + (y - 10) + 'q7 10 0 20', c || RED, 3) + '</g>'; }
  function tree(h) { return el('M55 90c4-14 3-24 3-34h5c0 10-1 20 3 34z', '#8a5a2b') + ci(60, 34, 27, '#8cc79a') + ci(36, 45, 17, '#a4d4ae') + ci(84, 45, 17, '#a4d4ae') + (h || ''); }
  function photo(x, y, s, r, h) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + s + ')">' + re(-24, -20, 48, 42, 2, '#fff', ' stroke="#c9d2de" stroke-width="1.5"') + re(-20, -16, 40, 29, 1, '#cfe6f5') + '<g>' + (h || '') + '</g></g>'; }
  function mic(x, y, s) { return at(x, y, s, ci(0, 0, 20, RED, ' stroke="#f6b9b7" stroke-width="5"') + re(-5, -12, 10, 16, 5, '#fff') + ln('M-9 0c0 12 18 12 18 0M0 9v5', '#fff', 2.5)); }
  function cal(x, y, s, n) { return at(x, y, s, re(-15, -14, 30, 29, 4, '#fff', ' stroke="#b9c4d2" stroke-width="1.5"') + el('M-15-6v-4q0-4 4-4h22q4 0 4 4v4z', RED) + (n === 2 ? ci(-6, 4, 4, '#cfd8e3') + ci(6, 4, 4, GR) : '<g fill="#cfd8e3">' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<rect x="' + (-10 + (i % 3) * 7.5) + '" y="' + (i > 2 ? 6 : -2) + '" width="5" height="5" rx="1"/>'; }).join('') + '</g>' + re(-10, -2, 5, 5, 1, GR))); }
  function coin(x, y, s, rs) { return at(x, y, s, ci(0, 0, 12, rs ? '#2e9e5b' : GO, ' stroke="' + (rs ? '#1b6b3b' : '#c98a10') + '" stroke-width="2.5"') + (rs ? ln('M-4-6h8M-4-2h8M-4-6h2.500c5 0 5 7 0 7h-2l6 6', '#fff', 2) : el('M0-7l2 4.5 5 .5-3.7 3.3 1 4.900L0 3.700l-4.3 2.5 1-4.900L-7-2l5-.5z', '#fff'))); }
  function house(x, y, s, h) { return at(x, y, s, el('M-34 4L0-26 34 4z', '#b5482f') + re(-27, 3, 54, 34, 2, '#fdf3e1', ' stroke="#d9b98a" stroke-width="1.5"') + (h || '')); }
  function lines(x, y, n, w) { var h = ''; for (var i = 0; i < n; i++) h += re(x, y + i * 7, i % 2 ? w * .7 : w, 3, 1.5, '#c4cedb'); return h; }

  /* ------------------------------ the drawings ------------------------------ */
  var A = {
    family: function () { return tree(dot(60, 18, 10, 3) + ln('M60 29v8M36 46v-8h48v8', '#5b7d63', 2) + dot(36, 52, 10, 0) + dot(60, 48, 10, 1) + dot(84, 52, 10, 2)); },
    me: function () { return tree(dot(60, 18, 9, 3) + dot(34, 46, 9, 0) + dot(86, 46, 9, 1) + '<g class="sh-pul">' + ci(60, 48, 16, 'none', ' stroke="' + GO + '" stroke-width="4"') + '</g>' + who('b', 60, 47, .85)); },
    album: function () { return photo(38, 44, 1, -9, who('gp', -8, 0, .5) + who('gm', 9, 0, .5)) + photo(80, 48, 1, 8, who('m', -9, 0, .45) + who('w', 9, 0, .45) + who('g', 0, 5, .35)) + heart(60, 74, 1); },
    chat: function () { return who('w', 28, 52, .95) + who('gp', 92, 52, .95) + bub(28, 6, 36, 20, '#d5eedd') + heart(46, 16, .7) + bub(66, 14, 32, 18, '#cfe0f5', 1) + ci(75, 23, 2.2, NAVY) + ci(82, 23, 2.2, NAVY) + ci(89, 23, 2.2, NAVY); },
    home: function () { return house(60, 46, 1.15, who('m', -14, 22, .5) + who('w', 3, 22, .5) + who('g', 17, 26, .4)) + at(98, 66, 1, re(-11, -4, 22, 18, 3, GO) + ln('M-6-4v-5c0-8 12-8 12 0v5', '#8a5a14', 3) + ci(0, 4, 2.5, '#8a5a14')); },
    number: function () { return phone(56, 45, 1.25, re(-11, -22, 22, 8, 2, '#e8eef7') + re(-9, -19.5, 12, 3, 1, NAVY) + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return ci(-7.5 + (i % 3) * 7.5, -7 + Math.floor(i / 3) * 8.5, 2.7, '#9fb3cc'); }).join('')) + hand(78, 54, 1); },
    whatsapp: function () { return phone(38, 45, 1.25, '') + wa(38, 42, .95) + ln('M64 45h12m-5-5l5 5-5 5', GR, 3) + who('m', 98, 46, .9); },
    link: function () { return phone(52, 45, 1.25, bub(-12, -20, 24, 16, '#d9fdd3') + re(-8, -15, 16, 5, 2.5, '#2f6fb0')) + hand(62, 38, 1) + tick(94, 22, 1.15); },
    write: function () { return phone(50, 45, 1.25, who('g', 0, -11, .5) + lines(-10, 10, 2, 20)) + at(82, 48, 1, '<g transform="rotate(35)">' + re(-4, -24, 8, 32, 1, GO) + el('M-4 8h8L0 17z', '#f1d3b0') + re(-4, -28, 8, 5, 2, '#e0405e') + '</g>'); },
    send: function () { return phone(38, 46, 1.2, who('g', 0, -10, .5) + lines(-10, 10, 2, 20)) + ln('M62 62q8-4 12-12', '#9fb3cc', 2.5, ' stroke-dasharray="3 5"') + el('M70 38l38-18-14 38-8-14z', '#2f6fb0') + el('M86 44l22-24-14 38z', '#1d4e80'); },
    admin: function () { return who('m', 34, 48, 1.05, '#1a7f4b') + re(60, 16, 44, 56, 4, '#fff', ' stroke="#b9c4d2" stroke-width="2"') + dot(82, 31, 8, 1) + lines(68, 46, 3, 28) + lens(90, 50, .8) + tick(103, 18, .95); },
    intree: function () { return tree(dot(36, 46, 9, 0) + dot(84, 46, 9, 1) + '<g class="sh-pul">' + ci(60, 28, 16, '#fff6d8', ' stroke="' + GO + '" stroke-width="4"') + '</g>' + who('g', 60, 27, .72)) + tick(99, 18, 1.05); },
    elder: function () { return who('gp', 26, 50, 1.15) + who('b', 100, 58, .85) + bub(44, 4, 50, 38, '#fff6e0') + ln('M69 32v-7M57 25h24M57 25v-3M81 25v-3', '#8a5a14', 1.8) + dot(57, 16, 5.5, 0) + dot(81, 16, 5.5, 1) + dot(69, 35, 4.5, 2); },
    beside: function () { return re(8, 66, 104, 8, 4, '#8a5a2b') + re(14, 72, 5, 14, 1, '#6b4420') + re(101, 72, 5, 14, 1, '#6b4420') + who('gm', 42, 38, 1.05) + who('b', 80, 42, .95); },
    press: function () { return mic(54, 40, 1.45) + hand(66, 46, 1.2); },
    speak: function () { return who('gm', 40, 46, 1.3) + wav(66, 48) + wav(82, 48, '#e98785'); },
    voice: function () { return who('gp', 28, 48, 1.05) + wav(48, 50) + phone(86, 45, 1.25, bub(-12, -16, 24, 14, '#d9fdd3') + ln('M-7-9v1M-3-11v5M1-12v7M5-10v3', GR, 2)); },
    gift: function () { return who('w', 30, 48, 1.05) + '<g class="sh-pul">' + coin(76, 34, 1.3, 1) + '</g>' + el('M58 60c10-6 22-8 34-4l6 4-6 8-30 4z', SK[0], ' stroke="#8a5a3a" stroke-width="1.5"') + heart(100, 24, .9); },
    share: function () { return who('gp', 24, 40, .8) + who('w', 60, 34, .8) + who('g', 96, 42, .75) + re(12, 64, 96, 8, 4, '#8a5a2b') + ci(36, 60, 8, '#fff', ' stroke="#c9d2de" stroke-width="2"') + ci(36, 59, 4, GO) + ci(84, 60, 8, '#fff', ' stroke="#c9d2de" stroke-width="2"') + ci(84, 59, 4, '#8cc79a') + heart(60, 60, .7); },
    account: function () { return re(30, 10, 54, 70, 5, '#fff', ' stroke="#b9c4d2" stroke-width="2"') + re(45, 5, 24, 10, 3, NAVY) + [28, 45, 62].map(function (y, i) { return ci(42, y, 4.5, i === 1 ? GO : '#2e9e5b') + re(51, y - 2, 18, 4, 2, '#c4cedb') + ln('M73 ' + y + 'l2 2.5 4-5', GR, 2.2); }).join('') + at(96, 58, 1, el('M-14 0q14-15 28 0-14 15-28 0z', '#fff', ' stroke="' + NAVY + '" stroke-width="2.5"') + ci(0, 0, 5, NAVY)); },
    care: function () { return who('gm', 40, 48, 1.05) + at(86, 46, 1.1, re(-17, -11, 34, 26, 4, '#fff', ' stroke="#d6322f" stroke-width="3"') + ln('M-7-11v-5h14v5', RED, 3) + ln('M0-5v14M-7 2h14', RED, 5)) + heart(66, 18, .9); },
    game: function () { return who('b', 30, 48, 1) + who('gp', 92, 46, 1) + ask(60, 24, 1.1) + re(46, 50, 28, 7, 3.5, '#cfe0f5') + re(46, 61, 28, 7, 3.5, '#8cc79a'); },
    trophy: function () { return ln('M40 22c-14 0-12 22 6 22M80 22c14 0 12 22-6 22', '#c98a10', 4) + el('M40 14h40c0 26-6 36-20 36s-20-10-20-36z', GO) + re(56, 48, 8, 14, 1, '#c98a10') + re(44, 62, 32, 9, 2, '#8a5a2b') + el('M60 20l3 7 7 .7-5.3 4.8 1.5 7-6.2-3.7-6.2 3.7 1.5-7-5.3-4.8 7-.7z', '#fff'); },
    tale: function () { return who('gp', 34, 46, 1.15) + wav(56, 48) + mic(92, 46, .95); },
    grow: function () { return tree(dot(42, 44, 8, 0) + dot(78, 44, 8, 1) + ask(60, 24, .9)) + at(100, 70, 1, ci(0, 0, 11, GR) + ln('M-5 0h10M0-5v10', '#fff', 3)); },
    invite: function () { return who('w', 24, 48, 1) + ln('M46 44h16', '#9fb3cc', 3, ' stroke-dasharray="3 5"') + phone(84, 45, 1.25, who('b', 0, -8, .55) + re(-10, 12, 20, 7, 3.5, GR)) + tick(106, 18, .95); },
    profile: function () { return re(12, 12, 96, 66, 7, '#fff', ' stroke="#b9c4d2" stroke-width="2"') + re(19, 20, 36, 42, 4, '#cfe0f5') + who('m', 37, 40, .85) + [25, 40, 55].map(function (y) { return re(63, y - 2, 22, 5, 2.5, '#c4cedb') + tick(96, y, .55); }).join(''); },
    liked: function () { return photo(56, 48, 1.45, -4, who('gm', -9, 0, .5) + who('g', 9, 2, .45)) + heart(96, 24, 1.25) + heart(106, 50, .8) + heart(18, 22, .9); },
    wheel: function () { var c = ['#e0405e', GO, '#2f6fb0', '#2e9e5b', '#8e6bb0', '#e08a2b'], h = ''; for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3, b = a + Math.PI / 3; h += el('M60 47L' + (60 + 34 * Math.cos(a)).toFixed(1) + ' ' + (47 + 34 * Math.sin(a)).toFixed(1) + 'A34 34 0 0 1 ' + (60 + 34 * Math.cos(b)).toFixed(1) + ' ' + (47 + 34 * Math.sin(b)).toFixed(1) + 'z', c[i]); } return h + ci(60, 47, 34, 'none', ' stroke="#8a5a14" stroke-width="3"') + ci(60, 47, 7, '#fff') + el('M52 4h16l-8 14z', NAVY); },
    day: function () { return cal(34, 46, 1.5) + at(84, 46, 1, ci(0, 0, 15, GO) + ln('M0-24v5M0 19v5M-24 0h5M19 0h5M-17-17l4 4M13 13l4 4M17-17l-4 4M-13 13l-4 4', GO, 3.5)); },
    monday: function () { return cal(36, 46, 1.55) + at(86, 48, 1, re(-22, -16, 44, 34, 6, '#7b4fa3') + re(4, -5, 20, 13, 5, '#5c3680') + ci(12, 1.5, 3, GO)) + coin(86, 18, .8, 1); },
    noPublic: function () { return house(36, 44, .82, who('m', -10, 21, .42) + who('g', 10, 22, .42)) + tick(36, 78, .85) + at(90, 40, 1, ci(0, 0, 20, '#9cc7e8') + ln('M-20 0h40M0-20c-12 12-12 28 0 40M0-20c12 12 12 28 0 40', '#fff', 2.2)) + cross(90, 78, .85); },
    real: function () { return re(8, 14, 44, 48, 5, '#fff', ' stroke="#8fd0a3" stroke-width="3"') + who('w', 30, 36, .85) + tick(30, 74, .9) + re(68, 14, 44, 48, 5, '#fff', ' stroke="#f0aaa8" stroke-width="3"') + '<g opacity=".45">' + who('m', 82, 38, .65) + who('m', 98, 38, .65) + '</g>' + cross(90, 74, .9); },
    stairs: function () { return re(12, 64, 24, 18, 2, '#cfe0f5') + re(36, 50, 24, 32, 2, '#a9c8ec') + re(60, 36, 24, 46, 2, '#7ea9da') + re(84, 22, 24, 60, 2, GO) + who('b', 72, 16, .6) + tick(72, 60, .75); },
    talk: function () { return bub(12, 12, 56, 34, '#d5eedd') + ln('M24 23h30M24 33h20', GR, 3) + bub(54, 42, 54, 32, '#cfe0f5', 1) + ask(82, 57, .8); },
    flowers: function () { return who('g', 32, 48, 1.05) + ln('M80 78l-8-32M80 78v-38M80 78l9-32', '#3b8a55', 3) + [[71, 40, '#e0405e'], [80, 30, GO], [91, 40, '#8e6bb0']].map(function (f) { return [0, 1, 2, 3, 4].map(function (i) { return ci((f[0] + 6 * Math.cos(i * 1.257)).toFixed(1), (f[1] + 6 * Math.sin(i * 1.257)).toFixed(1), 4.2, f[2]); }).join('') + ci(f[0], f[1], 3, '#fff'); }).join('') + el('M70 66h20l-4 18h-12z', '#fbe3b8') + heart(56, 18, .8); },
    candle: function () { return photo(42, 46, 1.35, -4, who('gp', 0, 0, .7)) + re(88, 42, 14, 36, 2, '#fdf3e1', ' stroke="#d9b98a" stroke-width="1.5"') + el('M95 18c9 11 7 20 0 20s-9-9 0-20z', GO) + ci(95, 30, 16, 'rgba(245,184,46,.2)'); },
    plus: function () { return phone(50, 45, 1.25, dot(0, -10, 7, 0) + lines(-10, 4, 2, 20)) + at(80, 62, 1, ci(0, 0, 13, GR, ' stroke="#fff" stroke-width="2"') + ln('M-6 0h12M0-6v12', '#fff', 3.5)) + hand(86, 64, .8); },
    person: function () { return phone(52, 45, 1.25, who('w', 0, -9, .6) + re(-11, 11, 22, 6, 3, '#e8eef7')) + hand(62, 52, 1); },
    message: function () { return phone(38, 45, 1.25, bub(-12, -18, 18, 11, '#e8eef7') + bub(-4, 0, 17, 11, '#d9fdd3', 1)) + ln('M62 45h12m-5-5l5 5-5 5', GR, 3) + who('gp', 97, 46, .9); },
    addr: function () { return re(8, 26, 104, 34, 17, '#eef2f7', ' stroke="#b9c4d2" stroke-width="2"') + ln('M20 38h16M20 48h16', NAVY, 2.5) + ci(31, 38, 3.5, '#fff', ' stroke="' + NAVY + '" stroke-width="2.5"') + ci(25, 48, 3.5, '#fff', ' stroke="' + NAVY + '" stroke-width="2.5"') + re(52, 40, 46, 5, 2.5, '#b9c4d2') + '<g class="sh-pul">' + ci(28, 43, 15, 'none', ' stroke="' + RED + '" stroke-width="3.5"') + '</g>' + hand(32, 52, 1); },
    bell: function () { return phone(56, 45, 1.25, lines(-10, -20, 1, 20) + re(-13, -12, 26, 14, 2, '#fff3d6') + el('M-8-1c2-2 1-8 5-8s3 6 5 8z', GO, ' stroke="#c98a10" stroke-width="1"') + re(4, -6, 7, 3, 1, '#c4cedb') + lines(-10, 8, 2, 20)) + hand(70, 44, 1); },
    allow: function () { return phone(56, 45, 1.25, el('M-7-8c3-3 1-12 7-12s4 9 7 12z', GO, ' stroke="#c98a10" stroke-width="1.2"') + re(-10, 3, 20, 11, 5.5, GR) + ci(4.5, 8.5, 4, '#fff')) + tick(92, 20, 1.1); },
    dots: function () { return re(14, 18, 92, 26, 6, NAVY) + ln('M24 31h36', '#8fa3bd', 4) + ci(94, 25, 2.5, '#fff') + ci(94, 31, 2.5, '#fff') + ci(94, 37, 2.5, '#fff') + '<g class="sh-pul">' + ci(94, 31, 14, 'none', ' stroke="' + RED + '" stroke-width="3.5"') + '</g>' + hand(94, 44, 1); },
    browser: function () { return re(16, 14, 88, 60, 7, '#fff', ' stroke="#b9c4d2" stroke-width="2.5"') + re(16, 14, 88, 15, 7, '#e8eef7') + ci(25, 21.5, 2.5, RED) + ci(33, 21.5, 2.5, GO) + ci(41, 21.5, 2.5, GR) + ci(60, 52, 15, '#9cc7e8') + ln('M45 52h30M60 37c-9 9-9 21 0 30M60 37c9 9 9 21 0 30', '#fff', 2); },
    share_ios: function () { return phone(50, 45, 1.25, re(-8, -4, 16, 18, 2, 'none', ' stroke="#2f6fb0" stroke-width="2.5"') + re(-3, -8, 6, 8, 0, '#fff') + ln('M0 6v-20m-5 5l5-5 5 5', '#2f6fb0', 2.5)) + hand(60, 50, 1); },
    icon: function () { return phone(56, 45, 1.25, [0, 1, 2, 3, 5].map(function (i) { return re(-11 + (i % 3) * 8, -20 + Math.floor(i / 3) * 9, 6, 6, 1.5, '#cfd8e3'); }).join('') + re(-6, 0, 13, 13, 3, GR) + ci(.5, 5, 4, '#cdeed7') + re(-.5, 7, 2, 5, 0, '#8a5a2b')) + hand(66, 58, .95); }
  };
  function art(n, alt) {
    var p = window.RMPoints && { coin: 'coin', wallet: 'wallet', rupee: 'rupee' }[n], s = '';
    if (p) { try { s = window.RMPoints.art(p) || ''; } catch (e) { s = ''; } } // the same coin, wallet and rupee as in "My wallet"
    if (s) return '<span class="sh-p sh-e" aria-hidden="true">' + s + '</span>';
    return '<span class="sh-p"' + (alt ? ' role="img" aria-label="' + esc(tr(alt)) + '"' : ' aria-hidden="true"') + '><svg viewBox="0 0 120 90" focusable="false">' + (n === 'coin' ? coin(60, 45, 2.6) : n === 'rupee' ? coin(60, 45, 2.6, 1) : n === 'wallet' ? at(60, 47, 1.7, re(-22, -16, 44, 34, 6, '#7b4fa3') + re(4, -5, 20, 13, 5, '#5c3680') + ci(12, 1.5, 3, GO)) : (A[n] || A.family)()) + '</svg></span>';
  }

  /* ------------------------------ how a page uses them ------------------------------ */
  function line(l, arrows) {
    css(); return '<ol class="sh-s no-tr' + (arrows ? ' ar' : '') + '" style="--n:' + l.length + '">' + l.map(function (x) { return '<li>' + art(x[0]) + '<b>' + esc(tr(x[1])) + '</b></li>'; }).join('') + '</ol>';
  }
  function steps(l) { return line(l, true); }
  function row(l) { return line(l, false); }
  function flow() { return steps([['send', 'You send it'], ['admin', 'The admin checks'], ['intree', 'It is in the tree']]); }
  function hero(n, alt) { css(); return '<div class="sh-h no-tr">' + art(n, alt) + '</div>'; }
  /** One picture with one short sentence beside it. */
  function note(n, t) { css(); return '<div class="sh-n no-tr">' + art(n) + '<span>' + esc(tr(t)) + '</span></div>'; }
  function fold(t, h) { css(); return '<details class="sh-f no-tr"><summary>ⓘ ' + esc(tr(t)) + '</summary>' + h + '</details>'; }
  var E = { '👥': 'invite', '🌳': 'elder', '📋': 'profile', '❤️': 'liked', '📸': 'album', '🎡': 'wheel', '☀️': 'day', '👛': 'monday', '🏠': 'noPublic', '🚫': 'real', '💬': 'talk', '🔎': 'admin' };
  /** a and b are already translated by the page. */
  function li(e, a, b, n) {
    css(); return '<li class="sh-l"><details><summary>' + art(E[e] || 'family') + '<b>' + esc(a) + '</b>' + (n == null ? '' : '<strong>' + n + '</strong>') + '<u aria-hidden="true">›</u></summary><p>' + esc(b) + '</p></details></li>';
  }
  /** Four rows of ancestors above me, as in a real tree: a face = known, ? = to find, lock = the step below comes first. */
  function roots(l, me, av, names) {
    css(); return '<div class="sh-r">' + l.map(function (r, i) {
      var n = r.filter(function (x) { return x && x.p; }).length;
      return '<div class="r' + i + '" role="img" aria-label="' + esc(names[i]) + ' ' + n + '/' + r.length + '"><span>' + r.map(function (x) { return x && x.p ? '<i class="k">' + av(x.p) + '</i>' : x ? '<i class="q">?</i>' : '<i></i>'; }).join('') + '</span><b>' + n + '/' + r.length + '</b></div>';
    }).reverse().join('') + '<div class="me" aria-hidden="true"><span><i class="k">' + av(me) + '</i></span><b></b></div></div>';
  }

  function css() {
    if (B() && B().addWords && !css.w) { css.w = 1; B().addWords(WORDS); }
    if (document.getElementById('shCss')) return; var s = document.createElement('style'); s.id = 'shCss';
    s.textContent = '.sh-p{display:block}.sh-p svg{display:block;width:100%;height:auto;overflow:visible}.sh-e{display:flex;align-items:center;justify-content:center;aspect-ratio:4/3}.sh-e svg{height:78%;width:auto}' +
      '.sh-s{list-style:none;display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:8px;margin:10px 0;padding:0}.sh-s.ar{gap:20px}.sh-s li{position:relative;background:#f3f7fb;border-radius:12px;padding:8px 5px;text-align:center;min-width:0;margin:0}.sh-s b{display:block;margin-top:5px;font-size:14.5px;line-height:1.25;color:#1d3557;overflow-wrap:break-word;hyphens:auto}' +
      '.sh-s.ar li+li:before{content:"";position:absolute;left:-15px;top:calc(50% - 8px);border:8px solid transparent;border-left:10px solid #1a7f4b;border-right:0}' +
      '.sh-h{max-width:158px;margin:0 auto 6px}.sh-n{display:flex;align-items:center;gap:12px;margin:8px 0;font-size:15.5px;line-height:1.35;font-weight:600}.sh-n .sh-p{flex:none;width:84px}.sh-n>span:last-child{min-width:0;overflow-wrap:anywhere}' +
      '.sh-f{margin:8px 0}.sh-f summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:#1d4e80;font-weight:600;font-size:15px;list-style:none}.sh-f summary::-webkit-details-marker{display:none}.sh-f p{margin:0 0 8px;font-size:14.5px;line-height:1.45;color:#51606f}' +
      '.wk-ul li.sh-l{display:block;padding:0}.sh-l summary{display:flex;align-items:center;gap:12px;min-height:66px;padding:6px 0;cursor:pointer;list-style:none}.sh-l summary::-webkit-details-marker{display:none}.sh-l .sh-p{flex:none;width:74px}.sh-l b{flex:1;min-width:0;font-size:16px;line-height:1.3;overflow-wrap:break-word}.sh-l strong{font-size:18px}.sh-l u{text-decoration:none;font-size:22px;color:#7a8797;transform:rotate(90deg);transition:transform .2s}.sh-l details[open] u{transform:rotate(-90deg)}.sh-l p{margin:0 0 12px 86px;font-size:14.5px;line-height:1.45;color:#51606f}' +
      '.sh-r{margin:6px 0 4px}.sh-r>div{display:flex;align-items:center;gap:8px;margin-top:5px}.sh-r span{flex:1;display:flex;min-width:0}.sh-r>div>b{width:2.700em;text-align:right;font-size:14px}.sh-r span>i{flex:1 1 0;min-width:0;display:flex;align-items:center;justify-content:center;font-style:normal}.sh-r i>*,.sh-r .q:before,.sh-r i:empty:before{flex:none}' +
      '.sh-r i .rt-av,.sh-r .q,.sh-r i:empty:before{border-radius:50%;box-sizing:border-box}.sh-r .q{font-size:0;color:#7a4a00;font-weight:800}.sh-r .q:before{content:"?";display:flex;align-items:center;justify-content:center;border:2px dashed #c58a2b;background:#fff6e0;border-radius:50%;box-sizing:border-box}.sh-r i:empty:before{content:"";background:#eadfcb}' +
      '.sh-r .me .rt-av{width:46px;height:46px;border:3px solid #1a7f4b}.sh-r .r0 .rt-av,.sh-r .r0 .q:before{width:42px;height:42px;font-size:18px}.sh-r .r1 .rt-av,.sh-r .r1 .q:before{width:36px;height:36px;font-size:16px}.sh-r .r2 .rt-av,.sh-r .r2 .q:before{width:26px;height:26px;font-size:13px}.sh-r .r3 .rt-av,.sh-r .r3 .q:before{width:14px;height:14px;font-size:9px;border-width:1px}.sh-r .r1 i:empty:before{width:36px;height:36px}.sh-r .r2 i:empty:before{width:26px;height:26px}.sh-r .r3 i:empty:before{width:11px;height:11px}' +
      '.sh-pul{transform-box:fill-box;transform-origin:center;animation:shPul 1.800s ease-in-out infinite}.sh-tap{animation:shTap 1.800s ease-in-out infinite}.sh-wav{animation:shWav 1.400s ease-in-out infinite}@keyframes shPul{50%{transform:scale(1.12)}}@keyframes shTap{50%{transform:translateY(5px)}}@keyframes shWav{50%{opacity:.25}}@media(prefers-reduced-motion:reduce){.sh-pul,.sh-tap,.sh-wav{animation:none}}@media(max-width:350px){.sh-s b{font-size:13.500px}.sh-s.ar{gap:17px}.sh-l .sh-p{width:62px}.sh-l p{margin-left:0}}';
    document.head.appendChild(s);
  }

  /* English: [Malayalam, Hindi, Kannada] */
  var WORDS = {
    'You send it': ['നിങ്ങൾ അയയ്ക്കുന്നു', 'आप भेजते हैं', 'ನೀವು ಕಳುಹಿಸುತ್ತೀರಿ'],
    'The admin checks': ['അഡ്മിൻ നോക്കുന്നു', 'एडमिन जाँचते हैं', 'ಅಡ್ಮಿನ್ ನೋಡುತ್ತಾರೆ'],
    'It is in the tree': ['കുടുംബവൃക്ഷത്തിൽ വരും', 'वृक्ष में आ गया', 'ವೃಕ್ಷದಲ್ಲಿ ಬರುತ್ತದೆ'],
    'See our family': ['കുടുംബത്തെ കാണാം', 'अपना परिवार देखें', 'ನಮ್ಮ ಕುಟುಂಬ ನೋಡಿ'],
    'Old photos': ['പഴയ ഫോട്ടോകൾ', 'पुरानी तस्वीरें', 'ಹಳೆಯ ಫೋಟೋಗಳು'],
    'Talk together': ['തമ്മിൽ സംസാരിക്കാം', 'आपस में बात करें', 'ಮಾತನಾಡಿ'],
    'Find yourself': ['സ്വന്തം പേര് കണ്ടെത്താം', 'खुद को ढूँढें', 'ನಿಮ್ಮನ್ನು ಹುಡುಕಿ'],
    'Only our family. Free.': ['നമ്മുടെ കുടുംബത്തിന് മാത്രം. സൗജന്യം.', 'सिर्फ़ हमारा परिवार। मुफ़्त।', 'ನಮ್ಮ ಕುಟುಂಬಕ್ಕೆ ಮಾತ್ರ. ಉಚಿತ.'],
    'Type your number': ['നമ്പർ എഴുതൂ', 'अपना नंबर लिखें', 'ಸಂಖ್ಯೆ ಬರೆಯಿರಿ'],
    'Ask on WhatsApp now': ['WhatsApp-ൽ ചോദിക്കൂ', 'WhatsApp पर पूछें', 'WhatsApp ನಲ್ಲಿ ಕೇಳಿ'],
    'Tap the link you get': ['കിട്ടുന്ന ലിങ്കിൽ തൊടൂ', 'मिले लिंक को छुएँ', 'ಬರುವ ಲಿಂಕ್ ಒತ್ತಿ'],
    'You fill it in': ['നിങ്ങൾ എഴുതുന്നു', 'आप भरते हैं', 'ನೀವು ಬರೆಯುತ್ತೀರಿ'],
    'You get points': ['പോയിന്റ് കിട്ടും', 'आपको पॉइंट मिलते हैं', 'ಪಾಯಿಂಟ್ ಸಿಗುತ್ತದೆ'],
    'You do not know it? Ask on WhatsApp.': ['അറിയില്ലേ? WhatsApp-ൽ ചോദിക്കൂ.', 'नहीं पता? WhatsApp पर पूछें।', 'ಗೊತ್ತಿಲ್ಲವೇ? WhatsApp ನಲ್ಲಿ ಕೇಳಿ.'],
    'You give': ['നിങ്ങൾ നൽകുന്നു', 'आप देते हैं', 'ನೀವು ಕೊಡುತ್ತೀರಿ'],
    'The family enjoys': ['കുടുംബം സന്തോഷിക്കുന്നു', 'परिवार खुश होता है', 'ಕುಟುಂಬ ಸಂತೋಷಪಡುತ್ತದೆ'],
    'You see where it went': ['ചെലവ് ഇവിടെ കാണാം', 'खर्च यहाँ देखें', 'ಖರ್ಚು ಇಲ್ಲಿ ಕಾಣುತ್ತದೆ'],
    'It is a gift and is not given back. Only for 18 and above.': ['ഇത് സമ്മാനമാണ്, തിരികെ നൽകില്ല. 18 വയസ്സു മുതൽ മാത്രം.', 'यह तोहफ़ा है, वापस नहीं मिलता। सिर्फ़ 18 साल और ऊपर।', 'ಇದು ಉಡುಗೊರೆ, ಹಿಂತಿರುಗಿಸುವುದಿಲ್ಲ. 18 ವರ್ಷ ಮೇಲ್ಪಟ್ಟವರಿಗೆ ಮಾತ್ರ.'],
    'All the rules': ['എല്ലാ നിയമങ്ങളും', 'सारे नियम', 'ಎಲ್ಲಾ ನಿಯಮಗಳು'],
    'When and how often': ['എപ്പോൾ, എത്ര തവണ', 'कब और कितनी बार', 'ಯಾವಾಗ, ಎಷ್ಟು ಬಾರಿ'],
    'Only your highest step counts': ['ഏറ്റവും ഉയർന്ന പടി മാത്രം കണക്കാക്കും', 'सिर्फ़ आपकी सबसे ऊँची सीढ़ी गिनी जाती है', 'ನಿಮ್ಮ ಅತಿ ಎತ್ತರದ ಮೆಟ್ಟಿಲು ಮಾತ್ರ ಎಣಿಕೆ'],
    'Sit beside them': ['അടുത്തിരിക്കൂ', 'पास बैठें', 'ಪಕ್ಕ ಕುಳಿತುಕೊಳ್ಳಿ'],
    'Press the red button': ['ചുവന്ന ബട്ടൺ അമർത്തൂ', 'लाल बटन दबाएँ', 'ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ'],
    'They speak, any language': ['അവർ സംസാരിക്കട്ടെ, ഏത് ഭാഷയിലും', 'वे बोलें, किसी भी भाषा में', 'ಅವರು ಮಾತನಾಡಲಿ, ಯಾವ ಭಾಷೆಯಲ್ಲಾದರೂ'],
    'Speak, any language': ['സംസാരിക്കൂ, ഏത് ഭാഷയിലും', 'बोलें, किसी भी भाषा में', 'ಮಾತನಾಡಿ, ಯಾವ ಭಾಷೆಯಲ್ಲಾದರೂ'],
    'You send the question': ['നിങ്ങൾ ചോദ്യം അയയ്ക്കുന്നു', 'आप सवाल भेजते हैं', 'ನೀವು ಪ್ರಶ್ನೆ ಕಳುಹಿಸಿ'],
    'The elder sends a voice message': ['മുതിർന്നവർ വോയ്സ് അയയ്ക്കുന്നു', 'बड़े वॉइस मैसेज भेजते हैं', 'ಹಿರಿಯರು ವಾಯ್ಸ್ ಕಳುಹಿಸುತ್ತಾರೆ'],
    'You write the name here': ['നിങ്ങൾ പേര് ഇവിടെ എഴുതുന്നു', 'आप नाम यहाँ लिखते हैं', 'ನೀವು ಹೆಸರು ಇಲ್ಲಿ ಬರೆಯಿರಿ'],
    'An elder tells the old names of the family': ['മുതിർന്നയാൾ പഴയ പേരുകൾ പറയുന്നു', 'एक बुज़ुर्ग परिवार के पुराने नाम बताते हैं', 'ಹಿರಿಯರು ಕುಟುಂಬದ ಹಳೆಯ ಹೆಸರು ಹೇಳುತ್ತಾರೆ'],
    'Tap a ? to fill it': ['? തൊട്ട് പേര് ചേർക്കൂ', '? को छूकर नाम भरें', '? ಒತ್ತಿ ಹೆಸರು ಸೇರಿಸಿ'],
    'Open a relative': ['ഒരു ബന്ധുവിനെ തുറക്കൂ', 'किसी रिश्तेदार को खोलें', 'ಸಂಬಂಧಿಕರನ್ನು ತೆರೆಯಿರಿ'],
    'Tap 💬 and write': ['💬 തൊട്ട് എഴുതൂ', '💬 छूकर लिखें', '💬 ಒತ್ತಿ ಬರೆಯಿರಿ'],
    'Tap ＋ to add a family member.': ['കുടുംബാംഗത്തെ ചേർക്കാൻ ＋ തൊടൂ.', 'सदस्य जोड़ने के लिए ＋ छुएँ।', 'ಸದಸ್ಯರನ್ನು ಸೇರಿಸಲು ＋ ಒತ್ತಿ.'],
    '👨‍👩‍👧 Everyone in the family sees it': ['👨‍👩‍👧 കുടുംബത്തിലെ എല്ലാവരും കാണും', '👨‍👩‍👧 परिवार में सब देखेंगे', '👨‍👩‍👧 ಕುಟುಂಬದ ಎಲ್ಲರೂ ನೋಡುತ್ತಾರೆ']
  };
  window.RMShow = { art: art, steps: steps, row: row, li: li, flow: flow, hero: hero, note: note, fold: fold, roots: roots, names: Object.keys(A), _words: WORDS };
  if (B()) { // places that stand in the page from the start
    css(); var a = document.querySelector('#tab-mine [data-sh=flow]'), b = document.querySelector('[data-sh=post]');
    if (a) a.innerHTML = flow(); if (b) b.textContent = tr('👨‍👩‍👧 Everyone in the family sees it');
    if (B().ready()) B().rerenderHome();
  }
})();
