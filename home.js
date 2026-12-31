/* RootMap · New Home + opening animation · Dec 23
 * Home order (RM_HOME3, Dec 24 evening): the family album, one card with my streak and the top 10, the admin's prize, dates, who earned money, then Play my family tree, Your family (show / hide),
 * a moving strip of quick buttons, then a feed with one feature per card. "Hide points" folds everything about points and money into one line, on this phone. Right after login, and on the first open of the day, a short animation shows what is new.
 * Loaded after index.html's main script; talks to it through window.RM_BRIDGE. If this file is missing, index.html shows the old Home.
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE; };
  var K = { tip: 'rm_home_tip_v1', fam: 'rm_home_fam_v1', still: 'rm_home_still_v1', seen: 'rm_home_seen_v1', hush: 'rm_home_hush_v1', quiet: 'rm_quiet_v1' };
  var H = { tab: 'you', on: null, want: 0, pos: 0, holdTo: 0, hover: false, raf: 0, last: 0 };
  var CAME_FOR = /[#&?]\w/.test(location.hash); // opened from a link to a person, a game, a memory…: go straight there, no animation

  /* ------------------------------ small helpers ------------------------------ */
  function $(s, el) { return (el || document).querySelector(s); }
  function S() { return B().S; }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function P(id) { return S().byId && S().byId[id]; }
  function first(id) { var p = P(id); return p ? p.name.split(/\s+/)[0] : ''; }
  function india() { return new Date(Date.now() + 19800000).toISOString().slice(0, 10); }
  function dayNo() { return Math.floor((Date.now() + 19800000) / 864e5); }
  function av(id, cls) { var p = P(id); return '<span class="hm-av ' + (cls || '') + '">' + (p ? B().avatarInner(p) : '?') + '</span>'; }
  function vis(s) { var e = $(s); return !!(e && !e.classList.contains('hidden') && e.getClientRects().length); }
  function calmMotion() { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function near() { var me = B().meId(); return me ? B().connectedOf(me) : []; }

  /* ------------------------------ Home ------------------------------ */
  /** index.html's welcomeHtml() asks for this. One broken card never takes the others down. */
  function html() {
    css();
    if (S().navTrail.length > 1) return '<div class="welcome">' + strip(false) + '</div>'; // moving around the tree: only the buttons
    var part = function (f) { try { return f() || ''; } catch (e) { console.warn('home card: ' + e.message); return ''; } };
    var b = B();
    var W = function (k, f) { return function () { return window[k] && window[k][f] ? window[k][f]() : ''; }; }, me = B().meId(), earn = sees();
    /* RM_TABS (Ansar, 27 Dec: "better design and organising a better UI which helps the portal and user"): Home was 22 cards in one row, about 9 screens. The same cards, in four groups.
     * A new card goes into one of these lists. An empty group has no button. The rewards are a group of their own only for those who see rewards. */
    var G = {
      you: [W('RMRecap', 'card'), /* RM_RECAP: the first card (Ansar, 31 Dec) */ W('RMWed', 'guestHtml'), W('RMWed', 'albumsHtml'), /* RM_WED */ W('RMBday', 'wishHtml'), /* RM_BDNEXT: always there */ W('RMWeek', 'whoHtml'), b.broadcastHtml, W('RMRoots', 'homeHtml'), W('RMPoll', 'topHtml'), dates, W('RMSmart', 'homeHtml'), album],
      fam: [W('RMFamWa', 'homeHtml'), family, missing, online, remember],
      win: [W('RMDaily', 'homeHtml'), quiet() && earn ? quietLine : board, quiet() ? none : prizeCard, function () { return !(quiet() && earn) && window.RMWeek ? window.RMWeek.homeHtml() : ''; },
        function () { return !quiet() && window.RMTasks ? window.RMTasks.homeHtml() : ''; }, function () { return !quiet() && window.RMSpin && window.RMSpin.earnedHtml ? window.RMSpin.earnedHtml() : ''; }, function () { return !quiet() && window.RMSpin ? window.RMSpin.homeHtml() : ''; }],
      fun: [b.ftpPlayCardHtml, story, function () { return strip(true); }, whatsNew, game, playOther, W('RMPoll', 'homeHtml'), W('RMInsta', 'homeHtml'), function () { return window.RMPush && window.RMPush.goldHtml ? window.RMPush.goldHtml() : ''; }, W('RMShop', 'homeHtml'), b.pulseHtml]
    }, h = {}, end = [channel, W('RMSponsor', 'homeHtml')];
    if (!earn) { G.you = G.you.concat(G.win); G.win = []; } G.you = G.you.concat(end);
    Object.keys(G).forEach(function (k) { h[k] = G[k].map(part).join(''); });
    var l = TABS.filter(function (x) { return h[x[0]].replace(/<div id="[^"]*"><\/div>/g, '').trim(); }); if (!l.some(function (x) { return x[0] === H.tab; })) H.tab = 'you';
    return '<div class="welcome hm-home' + (me && S().mainId === me ? ' hm-own' : '') + '" data-ht="' + H.tab + '">' + (l.length > 1 ? '<div class="hm-tabs no-tr" role="group" aria-label="' + esc(tr('Home')) + '">' + l.map(function (x) { return '<button type="button" data-ht-go="' + x[0] + '" aria-pressed="' + (x[0] === H.tab) + '"><i>' + x[1] + '</i><span>' + esc(tr(x[2])) + '</span></button>'; }).join('') + '</div>' : '') +
      l.map(function (x) { return '<div class="hm-p" data-p="' + x[0] + '">' + h[x[0]] + '</div>'; }).join('') + '</div>';
  }
  var TABS = [['you', '🏠', 'For you'], ['fam', '👪', 'My family'], ['win', '⭐', 'Rewards'], ['fun', '🎈', 'Play & more']];
  /** Show one group. keep = do not move the page. */
  function tab(k, keep) {
    H.tab = k; var e = $('.hm-home'); if (!e) return; if (!$('.hm-p[data-p=' + k + ']', e)) k = H.tab = 'you'; e.setAttribute('data-ht', k); Array.prototype.forEach.call(e.querySelectorAll('[data-ht-go]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-ht-go') === k)); });
    var f = $('#FamilyNav'); if (f && !keep) f.scrollTop = 0; if (B().navSync) B().navSync();
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-ht-go]'); if (t) { e.preventDefault(); e.stopPropagation(); tab(t.getAttribute('data-ht-go')); return; }
    if (e.target.closest && e.target.closest('button[data-tab=tree]') && S().tab === 'tree') tab('you'); // Home tapped while on Home: back to the start
  }, true);

  /** RM_HOME3: relatives who do not play for points hide them on this phone. Their points still count. */
  function quiet() { return !!lsGet(K.quiet, 0); }
  function none() { return ''; }
  /** RM_CHANNEL: the social media card with the real logos (shapes from simple-icons, CC0). WhatsApp channel, Facebook and Instagram are for everybody.
   *  The WhatsApp group shows other members' phone numbers: its link never stands in this file, it comes from Rewards.gs with a relative's own login (RMWeek).
   *  ✕ hides the card for a month; the buttons in More stay. */
  var LOGO = {
    wa: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
    fb: 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
    ig: 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077'
  };
  var FOLLOW = {
    wg: ['wa', '', 'WhatsApp', 'Group', 'WhatsApp group'],
    wa: ['wa', 'https://whatsapp.com/channel/0029VbEWzn7CxoAqKutPlK0C', 'WhatsApp', 'Channel', 'WhatsApp channel'],
    fb: ['fb', 'https://www.facebook.com/profile.php?id=61597747845527', 'Facebook', 'Page', 'Facebook'],
    ig: ['ig', 'https://www.instagram.com/rootm_ap', 'Instagram', 'Page', 'Instagram']
  }, KCH = 'rm_social_v1';
  function logo(k) { return '<span class="hm-lg ' + k + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + LOGO[k] + '"/></svg></span>'; }
  function followUrl(k) {
    if (k !== 'wg') return FOLLOW[k][1];
    var d = window.RMWeek && window.RMWeek.plan(), m = d && d.me, l = m && m.id === B().meId() ? m.wa : '';
    return /^https:\/\/chat\.whatsapp\.com\/[\w-]+$/.test(l || '') ? l : '';
  }
  function followKeys() { return Object.keys(FOLLOW).filter(followUrl); }
  function channel() { return lsGet(KCH, 0) > Date.now() ? '' : '<div class="hm-ch no-tr">' + followCard('<button type="button" data-follow="x" aria-label="' + esc(tr('Hide')) + '">✕</button>') + '</div>'; }
  /** RM_SOCIAL_FEED: the inside of the card; streaks.js puts the same card between the posts and names. */
  function followCard(x) {
    var l = followKeys(); css();
    return '<div class="hm-chh"><span><b>' + esc(tr('Get frequent updates')) + '</b><small>' + esc(tr('Click a logo to join or follow us')) + '</small></span>' + (x || '') + '</div><div class="hm-chg' + (l.length % 2 ? ' odd' : '') + '">' +
      l.map(function (k) { var f = FOLLOW[k]; return '<a href="' + esc(followUrl(k)) + '" target="_blank" rel="noopener" data-follow="' + k + '"' + (k === 'wg' ? ' data-wa-go' : '') + '>' + logo(f[0]) + '<span><b>' + f[2] + '</b><small>' + esc(tr(f[3])) + '</small></span></a>'; }).join('') + '</div>' +
      (l.indexOf('wg') !== -1 ? '<small class="hm-chn">' + esc(tr('Everybody in the group can see your phone number.')) + '</small>' : '');
  }
  /** The card pops up when it comes into view: on Home once, in the lists each time a new one is there. Not for people who switched movement off. */
  var popped = false;
  function popIn() {
    if (calmMotion()) return;
    Array.prototype.forEach.call(document.querySelectorAll('.hm-ch:not(.did),.rf-soc:not(.did)'), function (e) {
      var r = e.getBoundingClientRect(), home = e.classList.contains('hm-ch'); if (!r.height || r.top > innerHeight - 90 || r.bottom < 60) return;
      e.classList.add('did'); if (home && popped) return; if (home) popped = true; e.classList.add('hm-pop');
    });
  }
  window.addEventListener('scroll', popIn, { passive: true, capture: true });
  /** The same links as buttons in More; tile() belongs to index.html. */
  function followTiles(tile) { return followKeys().map(function (k) { return tile('data-follow="' + k + '"', logo(FOLLOW[k][0]), FOLLOW[k][4]); }).join(''); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-follow]'); if (!t || t.tagName === 'A') return; var k = t.getAttribute('data-follow'), c = $('.hm-ch');
    e.preventDefault(); e.stopPropagation();
    if (k !== 'x') { window.open(followUrl(k), '_blank', 'noopener'); return; }
    lsSet(KCH, Date.now() + 30 * 864e5); if (c) c.remove(); B().toast(tr('Hidden. You find it again in More.'));
  }, true);
  /** RM_ONLY: only a logged-in influencer sees rewards, points and streaks (weekly.js decides). */
  function sees() { return !!(window.RMWeek && window.RMWeek.sees && window.RMWeek.sees()); }
  function quietLine() { return '<button type="button" class="hm-quiet" data-hm="quiet"><span>🏆 <span>Points and prizes are hidden</span></span><b>Show</b></button>'; }
  function board() { return window.RMStreak ? window.RMStreak.homeBoard() : ''; }
  function prizeCard() { return window.RMStreak && window.RMStreak.homePrize ? window.RMStreak.homePrize() : ''; }
  /** RM_FAMPIC: the family on the "Your family" card. Our own drawing (no real people, nothing to load): grandparents, parents and children before their house. */
  function famPic() {
    var m = '#33241b', face = function (y) { return '<path d="M-5-1q1.500-1.600 3 0M2-1q1.500-1.600 3 0" stroke="' + m + '" stroke-width="1.200" fill="none" stroke-linecap="round"/><path d="M-3 ' + y + 'q3 2.400 6 0" stroke="#b05a48" stroke-width="1.200" fill="none" stroke-linecap="round"/>'; };
    var man = function (x, y, s, skin, top, cap, beard) {
      return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-18 62V26Q-18 13 0 13 18 13 18 26V62Z" fill="' + top + '"/><path d="M0 14V34" stroke="rgba(0,0,0,.18)" stroke-width="1.200"/><path d="M-4 8H4V15Q0 18-4 15Z" fill="' + skin + '"/><circle r="11" fill="' + skin + '"/>' +
        (beard ? '<path d="M-11 0Q-11 15 0 16 11 15 11 0 6 5 0 4-6 5-11 0Z" fill="' + beard + '"/>' : '') + '<path d="M-11.500-1Q-12-9-9-10H9Q12-9 11.500-1 9-6 0-6-9-6-11.500-1Z" fill="' + (beard === '#fff' ? '#eee' : m) + '"/>' + (cap ? '<path d="M-10.500-6Q-10.500-15 0-15 10.500-15 10.500-6 0-10-10.500-6Z" fill="#fff" stroke="#d8cdb6" stroke-width=".7"/>' : '') + face(beard ? 6 : 4.500) + '</g>'; };
    var woman = function (x, y, s, skin, dress, scarf) {
      return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-19 62Q-20 16 0 14 20 16 19 62Z" fill="' + dress + '"/><path d="M0-15Q-15-15-14.500 2-15 12-20 21-12 33 0 33 12 33 20 21 15 12 14.500 2 15-15 0-15Z" fill="' + scarf + '"/><ellipse cy="0" rx="8.800" ry="10" fill="' + skin + '"/>' + face(4.500) + '</g>'; };
    var palm = function (x, y, s) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M0 0Q5-26 2-52" stroke="#9a7650" stroke-width="4" fill="none"/><path d="M2-52Q-12-66-26-52-12-58 2-52-14-54-20-40-8-50 2-52 14-68 30-52 14-58 2-52 18-54 24-40 12-50 2-52Q0-68 10-74 6-62 2-52Z" fill="#5fa36a"/></g>'; };
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#eaf5ff"/><stop offset="1" stop-color="#fff3df"/></linearGradient></defs><rect x="-400" y="-200" width="1200" height="400" fill="url(#g)"/><circle cx="312" cy="26" r="13" fill="#ffe08a"/>' +
      '<path d="M-400 92Q-100 60 60 84T360 78 800 92V140H-400Z" fill="#cfe6c3"/>' + palm(34, 98, 1) + palm(330, 98, 1.100) + '<path d="M118 100V56H242V100Z" fill="#fbeed8"/><path d="M104 60 138 32H222L256 60Z" fill="#c9674a"/><path d="M104 60H256" stroke="#a34e35" stroke-width="3"/><path d="M130 66H146V84H130ZM214 66H230V84H214Z" fill="#8fb8cf"/>' +
      '<path d="M-400 104Q180 92 800 104V140H-400Z" fill="#a9d09a"/>' +
      man(98, 74, 1, '#e8bd95', '#fdfcf7', 1, '#fff') + woman(134, 77, .97, '#e8bd95', '#6d5a8c', '#efe7f5') + man(182, 68, 1.060, '#dcab80', '#2f6f8f', 0, m) + woman(222, 73, 1, '#f0c9a4', '#a83f5b', '#f3a6b5') +
      man(160, 93, .74, '#e8bd95', '#f0a33a', 1, '') + woman(203, 95, .7, '#f0c9a4', '#2f8f83', '#ffd98a') + man(254, 90, .8, '#e8bd95', '#4f7f4a', 0, '') + '</svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(svg).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29') + '")';
  }

  /** "Your family" with Hide / Show, remembered on this phone. */
  function family() {
    var me = B().meId(); if (!me) return B().myFamilyHtml();
    var joined = S().mfJoinedAt && Date.now() - S().mfJoinedAt < 120000;
    if (lsGet(K.fam, 0) || joined) {
      return '<div class="hm-fam"><button type="button" class="hm-tog" data-hm="fam" aria-expanded="true"><span>Hide</span> <i>⌃</i></button>' + B().myFamilyHtml() + '</div>';
    }
    var l = near(), need = [{ id: me }].concat(l).filter(function (x) { return B().mfMissing(x.id) > 0; }).length;
    return '<button type="button" class="hm-famlite" data-hm="fam" aria-expanded="false"><span class="hm-g"><b>👨‍👩‍👧 <span>Your family</span></b><small><span class="no-tr">' + l.length + '</span> <span>connected</span> · <span class="no-tr">' + need + '</span> <span>need info</span></small></span>' +
      '<span class="hm-stack">' + l.filter(function (x) { return !B().isPh(P(x.id)); }).slice(0, 4).map(function (x) { return av(x.id, 's'); }).join('') + '</span><span class="hm-tog"><span>Show</span> <i>⌄</i></span></button>';
  }

  /** Eldest, Me, Play, Ask, Events, Shops, Invite. On Home it glides from right to left; a touch stops it. */
  function strip(moving) {
    var me = B().meId();
    var set = function (copy) {
      var a = copy ? ' tabindex="-1"' : '';
      return '<div class="hm-set"' + (copy ? ' aria-hidden="true"' : '') + '>' +
        (moving ? '' : '<button type="button" class="qbtn" data-hm="home">🏠 <span>Home</span></button>') +
        '<button type="button" class="qbtn" data-hm-go data-nav-act="home"' + a + '>👴 <span>Eldest</span></button>' +
        (me ? '<button type="button" class="qbtn" data-hm-go data-nav="' + esc(me) + '"' + a + '>🙋 <span>Me</span></button>' : '<button type="button" class="qbtn" data-nav-act="whoami"' + a + '>🙋 <span>Who am I?</span></button>') +
        '<button type="button" class="qbtn qchat" data-nav-act="play"' + a + '>▶ <span>Play family tree</span></button>' +
        '<button type="button" class="qbtn" data-nav-act="chat"' + a + '>🤖 <span>Ask</span></button>' +
        '<button type="button" class="qbtn" data-ev-all' + a + '>📅 <span>Events</span></button>' +
        (window.RMPoll ? '<button type="button" class="qbtn" data-poll="all"' + a + '>📊 <span>Polls</span></button>' : '') + // RM_POLL_STRIP
        (window.RMShop ? '<button type="button" class="qbtn" data-shop-open' + a + '>🛍️ <span>Shops</span></button>' : '') +
        '<button type="button" class="qbtn wa" data-nav-act="invite"' + a + '>📲 <span>Invite</span></button></div>';
    };
    if (!moving) return '<div class="hm-row"><div class="hm-strip">' + set(false) + '</div></div>';
    var still = lsGet(K.still, 0) || calmMotion();
    return '<div class="hm-row"><div class="hm-strip" id="hmStrip">' + set(false) + (still ? '' : set(true)) + '</div>' +
      (calmMotion() ? '' : '<button type="button" class="hm-pause" data-hm="still" aria-label="' + esc(tr(still ? 'Move the buttons' : 'Stop the moving buttons')) + '">' + (still ? '▶' : '❚❚') + '</button>') + '</div>';
  }

  /* ------------------------------ the feed ------------------------------ */
  function card(cls, ico, title, text, btns) {
    return '<div class="hm-card ' + cls + '">' + ico + '<div class="hm-g"><b class="no-tr">' + esc(title) + '</b>' + (text ? '<small class="no-tr">' + esc(text) + '</small>' : '') + '<div class="hm-btns">' + btns + '</div></div></div>';
  }
  function whatsNew() { return '<button type="button" class="hm-new" data-hm="intro">✨ <span>What is new in the family<small>' + (sees() ? '🎁 Rewards and recognition' : '🌱 New people and memories') + '</small></span> <i>▶</i></button>'; }

  /* ------------------------------ RM_HOME3: the family album ------------------------------
   * The newest memories as printed photos under a string of lights. One is in front, the next one slides in by itself; swipe or tap to go on, tap the front one to open it. */
  var A = { id: '', hold: 0, next: Date.now() + 5000, swiped: 0, x: null, shown: false };
  function memList() { var b = window.RMBday; return (S().memories || []).filter(function (m) { return !(b && b.isWish && b.isWish(m) && !(m.thumb_url || m.photo_url)); }).slice(0, 10); } // RM_WISH: written wishes stand on the profile, they do not push the photos out
  function ago(iso) {
    var t = new Date(iso).getTime(); if (!t) return '';
    var m = Math.max(0, (Date.now() - t) / 60000), u = m < 60 ? ['minute', m] : m < 1440 ? ['hour', m / 60] : m < 43200 ? ['day', m / 1440] : m < 525600 ? ['month', m / 43200] : ['year', m / 525600];
    try { return new Intl.RelativeTimeFormat(B().lang(), { numeric: 'auto' }).format(-Math.floor(u[1]), u[0]); } catch (e) { return ''; }
  }
  /** Where a photo lies when number c is in front: front, right, left, or waiting behind. */
  function spot(i, c, n) { var d = (i - c + n) % n; return d === 0 ? 'p0' : d === 1 ? 'pr' : d === n - 1 ? 'pl' : d === 2 ? 'pb' : 'px'; }
  function lights() {
    var o = ''; for (var s = 0; s < 3; s++) [0.18, 0.5, 0.82].forEach(function (t, k) { o += '<i style="left:' + ((s + t) * 33.333).toFixed(1) + '%;top:' + (3 + 17 * Math.sin(Math.PI * t)).toFixed(0) + 'px;animation-delay:-' + ((s * 3 + k) * 0.7 % 2.8).toFixed(1) + 's"></i>'; });
    return '<div class="hm-lights" aria-hidden="true"><svg viewBox="0 0 300 24" preserveAspectRatio="none"><path d="M0 2Q50 40 100 2 150 40 200 2 250 40 300 2" vector-effect="non-scaling-stroke"/></svg>' + o + '</div>';
  }
  function album() {
    var l = memList(), n = l.length, c = 0, stop = lsGet(K.still, 0) || calmMotion();
    l.forEach(function (m, i) { if (m.id === A.id) c = i; }); A.id = n ? l[c].id : '';
    var add = '<button type="button" class="hm-alb-add" data-hm="mem">＋ <span>Share a memory</span></button>', head = '<div class="hm-alb-h"><b>📸 <span>Family memories</span></b>' + (n ? '<button type="button" data-nav-act="memories">See all</button>' : '') + '</div>';
    if (!n) return '<section class="hm-alb" id="hmAlb">' + lights() + head + '<div class="hm-pile none"><button type="button" class="hm-pol p0" data-hm="mem"><span class="hm-pp">📷</span><span class="hm-pc"><b class="no-tr">' + esc(tr('Hang the first photo here')) + '</b></span></button></div><div class="hm-alb-f">' + add + '</div></section>';
    var fresh = Date.now() - 2 * 864e5, first1 = !A.shown; A.shown = true;
    return '<section class="hm-alb' + (first1 && !stop ? ' in' : '') + (stop ? ' still' : '') + '" id="hmAlb">' + lights() + head + '<div class="hm-pile">' + l.map(function (m, i) {
      var who = (m.tagged_ids || []).filter(P)[0] || (P(m.about_id) ? m.about_id : ''), cap = String(m.caption || '').replace(/\s+/g, ' ').trim(), pic = m.thumb_url || m.photo_url, s = spot(i, c, n);
      var by = m.uploader_name ? String(m.uploader_name).split(/\s+/)[0] : '', t = (pic && cap) || (who ? P(who).name : '') || (pic ? '' : by), inner = B().memTileInner(m);
      if (s === 'px') inner = inner.replace('<img src=', '<img data-src='); // loads when its turn comes
      return '<button type="button" class="hm-pol ' + s + '" data-hm-pol="' + esc(m.id) + '"' + (s === 'p0' ? '' : ' tabindex="-1" aria-hidden="true"') + ' style="--t:' + [-1.6, 1.4, -0.8, 2, -2.2][i % 5] + 'deg"><span class="hm-pp">' + inner + (Date.parse(m.created_at) > fresh ? '<em class="no-tr">' + esc(tr('New')) + '</em>' : '') + '</span><span class="hm-pc no-tr">' + (t ? '<b>' + esc(t) + '</b>' : '') + '<small>' + esc([by, ago(m.created_at)].filter(Boolean).join(' · ')) + '</small></span></button>';
    }).join('') + '</div><div class="hm-dots" aria-hidden="true">' + (n > 1 ? l.map(function (m, i) { return '<i class="' + (i === c ? 'on' : '') + '"></i>'; }).join('') : '') + '</div>' +
      '<div class="hm-alb-f">' + add + '<span class="hm-alb-l no-tr">' + likes(l[c]) + '</span>' + (n > 1 && !calmMotion() ? '<button type="button" class="hm-alb-b" data-hm="still" aria-label="' + esc(tr(stop ? 'Move the photos' : 'Stop the moving photos')) + '">' + (stop ? '▶' : '❚❚') + '</button>' : '') + '</div></section>';
  }
  /** The likes and the comments of the photo in front. A tap on the thumb likes it right here (index.html handles data-like). */
  function likes(m) {
    var on = false; try { on = !!JSON.parse(localStorage.getItem('ft_likes_v1') || '{}')[m.id]; } catch (e) { /* ignore */ }
    return '<button type="button" class="hm-alb-b' + (on ? ' liked' : '') + '" data-like="' + esc(m.id) + '" aria-label="' + esc(tr('Like')) + '">' + B().memKit.icon('like') + ' <span>' + (m.likes || 0) + '</span></button>' + (m.comment_count ? '<button type="button" class="hm-alb-b" data-mem-open="' + esc(m.id) + '" aria-label="' + esc(tr('Comments')) + '">💬 ' + m.comment_count + '</button>' : '');
  }
  function toMem(id) {
    var box = $('#hmAlb'); if (!box) return;
    var l = memList(), n = l.length, c = -1; l.forEach(function (m, i) { if (m.id === id) c = i; }); if (c < 0) return;
    var cards = box.querySelectorAll('.hm-pol'); if (cards.length !== n) { B().rerenderHome(); return; }
    A.id = id; A.next = Date.now() + 4800; box.classList.remove('in');
    Array.prototype.forEach.call(cards, function (e, i) {
      var s = spot(i, c, n), im = s !== 'px' && e.querySelector('img[data-src]'); if (im) { im.src = im.getAttribute('data-src'); im.removeAttribute('data-src'); }
      e.className = 'hm-pol ' + s; if (s === 'p0') { e.removeAttribute('tabindex'); e.removeAttribute('aria-hidden'); } else { e.tabIndex = -1; e.setAttribute('aria-hidden', 'true'); }
    });
    Array.prototype.forEach.call(box.querySelectorAll('.hm-dots i'), function (e, i) { e.className = i === c ? 'on' : ''; });
    $('.hm-alb-l', box).innerHTML = likes(l[c]);
  }
  function stepMem(d) { var l = memList(), n = l.length, c = 0; if (n < 2) return; l.forEach(function (m, i) { if (m.id === A.id) c = i; }); toMem(l[(c + d + n) % n].id); }
  document.addEventListener('pointerdown', function (e) { var p = e.target.closest && e.target.closest('#hmAlb'); if (!p) return; A.hold = Date.now() + 8000; A.x = e.target.closest('.hm-pile') ? e.clientX : null; }, { passive: true });
  document.addEventListener('pointerup', function (e) { if (A.x == null) return; var d = e.clientX - A.x; A.x = null; if (Math.abs(d) > 32) { A.swiped = Date.now(); stepMem(d < 0 ? 1 : -1); } }, { passive: true });
  document.addEventListener('pointercancel', function () { A.x = null; }, { passive: true });
  document.addEventListener('focusin', function (e) { if (e.target.closest && e.target.closest('#hmAlb') && e.target.matches(':focus-visible')) A.hold = Date.now() + 8000; });
  setInterval(function () { // goes on only while the photos can be seen
    if (!B() || Date.now() < A.next || Date.now() < A.hold || document.hidden || H.on || lsGet(K.still, 0) || calmMotion() || vis('#sheet')) return;
    var p = $('#hmAlb .hm-pile'); if (!p) return; var r = p.getBoundingClientRect();
    if (r.width && r.top > -r.height / 2 && r.bottom < window.innerHeight + r.height / 2) stepMem(1);
  }, 400);

  /** Birthdays, anniversaries and family events of the next days. */
  function dates() {
    var BD = window.RMBday, ev = B().upcomingEvents().filter(function (x) { return !BD || x.kind !== 'birthday'; }), out = B().eventsHomeHtml() + (BD ? BD.askHtml() : ''); // RM_BDAY
    if (ev.length) out += '<div class="events">' + ev.map(function (x) {
      var who = x.ids.map(function (i) { return '<button type="button" class="link" data-nav="' + esc(i) + '">' + esc(P(i).name) + '</button>'; }).join(' & ');
      return '<div class="event' + (x.e.n === 0 ? ' today' : '') + '"><span>' + (x.kind === 'birthday' ? '🎂' : '💍') + '</span> <span class="no-tr">' + who + '</span> · <span>' + (x.kind === 'birthday' ? 'Birthday' : 'Wedding anniversary') + '</span> <span class="muted no-tr">(' + esc(B().dayLabel(x.e)) + (x.e.years > 0 ? ', ' + x.e.years : '') + ')</span></div>';
    }).join('') + '</div>';
    return out;
  }
  function missing() { return B().helpCardHtml(); }

  /** "A is online. Want to chat?" Close family first. */
  function online() {
    var me = B().meId(), on = (S().act.online || []).filter(function (x) { return x !== me && P(x) && !B().isDeceased(P(x)); });
    if (!me || !on.length) return '';
    var rank = {}; near().forEach(function (x, i) { rank[x.id] = i + 1; });
    on.sort(function (a, b) { return (rank[a] || 9999) - (rank[b] || 9999); });
    var a = on[0];
    return card('on', av(a, 'live'), tf('{n} is online now', { n: first(a) }), tr('Want to chat?'),
      '<button type="button" class="btn ok small" data-hm-chat="' + esc(a) + '">💬 <span>Chat</span></button>' +
      on.slice(1, 4).map(function (x) { return '<button type="button" class="hm-mini no-tr" data-hm-chat="' + esc(x) + '">' + av(x, 's live') + esc(first(x)) + '</button>'; }).join(''));
  }

  /** One relative who passed away: a quiet card. Their remembrance day first, then a different person each day. Not in the first 40 days. */
  function remember() {
    if (lsGet(K.hush, 0) > Date.now()) return '';
    var rel = {}, t = india(), ok = function (id) {
      if (!B().mcOn(id)) return false;
      var d = Date.parse(P(id).death_date || ''); return !(String(P(id).death_date || '').length >= 7 && Date.now() - d < 40 * 864e5);
    };
    near().forEach(function (x) { rel[x.id] = x.rel; });
    var all = S().data.people.map(function (p) { return p.id; }).filter(ok); if (!all.length) return '';
    var day = all.filter(function (id) { var d = String(P(id).death_date || ''); return d.length === 10 && d.slice(5) === t.slice(5); });
    var mine = all.filter(function (id) { return rel[id]; }), pool = mine.length ? mine : all;
    var id = day.filter(function (x) { return rel[x]; })[0] || day[0] || pool[dayNo() % pool.length], p = P(id);
    return '<div class="hm-card rem"><button type="button" class="hm-x" data-hm="hush" aria-label="' + esc(tr('Hide this for a month')) + '">✕</button>' + av(id) + '<div class="hm-g"><small class="hm-kick">🕯️ <span>' + esc(tr(day.indexOf(id) !== -1 ? 'Remembering today' : 'In loving memory')) + '</span></small>' +
      '<b class="no-tr">' + esc(p.name) + '</b><small class="no-tr">' + esc([rel[id] ? tr(rel[id]) : '', B().lifeText(p)].filter(String).join(' · ')) + '</small><p>' + esc(tr('Do you miss them? Sit for a while with their memories.')) + '</p>' +
      '<div class="hm-btns"><button type="button" class="btn small" data-hm-rem="' + esc(id) + '"><span>Talk with their memories</span></button><button type="button" class="btn small light" data-hm-write="' + esc(id) + '"><span>Write a memory</span></button></div></div></div>';
  }
  function story() { return window.RMStory && window.RMStory.cardHtml ? window.RMStory.cardHtml() : B().stCardHtml(); }

  function game() {
    var G = window.RMGame; if (!G || !G.open) return '';
    var c = G.cardInfo ? G.cardInfo() : null;
    if (G.cardInfo && !c) return '';
    c = c || { title: tr('Play a game with your family'), text: tr('Invite someone and start to play.'), button: tr('Play') };
    return card('game', '<span class="hm-ico">🎲' + (c.badge ? '<em class="no-tr">' + esc(c.badge) + '</em>' : '') + '</span>', c.title, c.text, '<button type="button" class="btn ok small no-tr" data-hm="game">' + esc(c.button || tr('Play')) + '</button>');
  }

  /** The family tree of another relative, a different one each day. */
  function playOther() {
    var me = B().meId(), l = near().filter(function (x) { var p = P(x.id); return !B().isPh(p) && !B().isDeceased(p) && (P(p.father_id) || P(p.mother_id) || (S().childrenOf[x.id] || []).length); });
    var ids = l.length ? l.map(function (x) { return x.id; }) : S().data.people.filter(function (p) { return p.id !== me && !B().isPh(p) && !B().isDeceased(p) && (S().childrenOf[p.id] || []).length; }).map(function (p) { return p.id; });
    if (!ids.length) return '';
    var id = ids[dayNo() % ids.length];
    return card('tree', av(id), tf('Play the family tree of {n}', { n: first(id) }), tr('See how the family is connected, one by one.'),
      '<button type="button" class="btn small" data-hm-play="' + esc(id) + '">▶ <span>Play</span></button><button type="button" class="btn small light" data-ftp-other><span>Choose someone else</span></button>');
  }

  /* ------------------------------ taps ------------------------------ */
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t.closest || !B()) return;
    var x = t.closest('[data-hm]');
    if (x) {
      var k = x.getAttribute('data-hm');
      if (k === 'fam') { lsSet(K.fam, $('.hm-fam') ? 0 : 1); if (!lsGet(K.fam, 0)) S().mfJoinedAt = 0; B().rerenderHome(); }
      else if (k === 'still') { lsSet(K.still, lsGet(K.still, 0) ? 0 : 1); H.pos = 0; A.next = Date.now() + 2500; B().rerenderHome(); }
      else if (k === 'quiet') { lsSet(K.quiet, quiet() ? 0 : 1); B().rerenderHome(); try { B().renderMeChip(); } catch (er) { /* ignore */ } var qz = $('.hm-quiet') || $('#rkBoard'); if (qz) qz.scrollIntoView({ block: 'center' }); B().toast(tr(quiet() ? 'Points are hidden on this phone. They still count.' : 'Points and prizes are shown again.')); }
      else if (k === 'intro') play();
      else if (k === 'mem') B().openMemoryForm();
      else if (k === 'game') window.RMGame.open();
      else if (k === 'hush') { lsSet(K.hush, Date.now() + 30 * 864e5); B().rerenderHome(); }
      else if (k === 'home') { S().navTrail = []; S().mainId = B().meId() || B().defaultRoot(); B().rerenderHome(); var f = $('#FamilyNav'); if (f) f.scrollTop = 0; }
      return;
    }
    if ((x = t.closest('[data-hm-pol]'))) { if (Date.now() - A.swiped < 450) return; var pid = x.getAttribute('data-hm-pol'); if (pid === A.id) B().showMemory(pid); else { A.hold = Date.now() + 8000; toMem(pid); } return; }
    if ((x = t.closest('[data-hm-chat]'))) { B().openChatWith(x.getAttribute('data-hm-chat')); return; }
    if ((x = t.closest('[data-hm-rem]'))) { var id = x.getAttribute('data-hm-rem'); B().ensureMember(function () { B().openMemorialChat(id); }, 'Pick your own name once, so they can greet you.'); return; }
    if ((x = t.closest('[data-hm-write]'))) { B().openMemoryForm({ about: x.getAttribute('data-hm-write'), kind: 'memory' }); return; }
    if ((x = t.closest('[data-hm-play]'))) { B().openFamilyPlayer(x.getAttribute('data-hm-play')); return; }
    // Eldest / Me: the person now sits below the feed, so go there
    if (t.closest('[data-hm-go]') && $('.net-box.hidden')) { S().netOpen = true; B().rerenderHome(); } // RM_AUDIT
    if (t.closest('[data-hm-go]')) setTimeout(function () { if ($('.hm-own')) tab('fam', true); var n = $('.hm-home') && $('#FamilyNav .nfocus'); if (n) n.scrollIntoView({ block: 'start', behavior: calmMotion() ? 'auto' : 'smooth' }); }, 60);
  });

  /* ------------------------------ the moving strip ------------------------------ */
  function hold(ms) { H.holdTo = Math.max(H.holdTo, Date.now() + ms); }
  ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'focusin'].forEach(function (n) { document.addEventListener(n, function (e) { if (e.target.closest && e.target.closest('#hmStrip')) hold(5000); }, { capture: true, passive: true }); });
  document.addEventListener('pointerover', function (e) { H.hover = e.pointerType === 'mouse' && !!(e.target.closest && e.target.closest('#hmStrip')); }, { passive: true });
  function canMove() {
    var s = $('#hmStrip'); if (!s || s.children.length < 2 || H.on || document.hidden || vis('#sheet')) return null;
    var r = s.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < window.innerHeight ? s : null;
  }
  function glide(now) {
    H.raf = 0; var s = $('#hmStrip'); if (!s || s.children.length < 2 || !H.go) return;
    var w = s.children[1].offsetLeft - s.children[0].offsetLeft, dt = Math.min(60, now - (H.last || now)); H.last = now;
    if (H.el !== s) { H.el = s; s.scrollLeft = H.pos; } // Home was drawn again: carry on from the same place
    if (Date.now() < H.holdTo || H.hover) { H.pos = s.scrollLeft; if (H.pos >= w) { H.pos -= w; s.scrollLeft = H.pos; } }
    else { H.pos += dt * 0.026; if (H.pos >= w) H.pos -= w; s.scrollLeft = H.pos; }
    H.raf = requestAnimationFrame(glide);
  }
  setInterval(function () { // works only while the strip can be seen, so it costs nothing elsewhere
    if (!B()) return;
    H.go = canMove();
    if (H.go && !H.raf) { H.last = 0; H.raf = requestAnimationFrame(glide); }
  }, 400);

  /* ------------------------------ the slow zoom on photos in Memories ------------------------------ */
  /** Photos that come into view zoom in and out slowly, once, and then rest (RM_ZOOM). Videos stay still. */
  var seenIO = window.IntersectionObserver ? new IntersectionObserver(function (l) {
    l.forEach(function (e) { e.target.classList.toggle('hm-kb', e.isIntersecting && !lsGet(K.still, 0)); });
  }, { threshold: 0.4 }) : null;
  setInterval(function () {
    if (!B() || document.hidden) return;
    if (seenIO && !calmMotion()) { css(); Array.prototype.forEach.call(document.querySelectorAll('#memFeed .mem-photo>img'), function (i, n) { if (i._kb) return; i._kb = 1; i.style.setProperty('--kb', 'hmKb' + (n % 3 + 1)); seenIO.observe(i); }); }
  }, 500);

  /* ------------------------------ opening animation ------------------------------ */
  /** Everything recent: since this person last saw the animation; if nothing, the last 7 days (30 the first time). */
  function news(since) {
    var look = function (t) {
      var iso = new Date(t).toISOString(), isNew = function (x) { return x && x.created_at && String(x.created_at) > iso; };
      var ppl = S().data.people.filter(function (p) { return isNew(p) && !B().isPh(p); }).sort(function (a, b) { return (B().isDeceased(a) ? 1 : 0) - (B().isDeceased(b) ? 1 : 0) || (a.created_at < b.created_at ? 1 : -1); });
      var fam = (S().famList || []).filter(function (g) { return g.ids.length && g.ids.every(function (i) { return isNew(P(i)); }); });
      var mem = (S().memories || []).filter(isNew);
      return ppl.length || mem.length ? { ppl: ppl, fam: fam, mem: mem } : null;
    };
    var n = since ? look(since) : null; if (n) { n.when = 'Since your last visit'; return n; }
    n = look(Date.now() - (since ? 7 : 30) * 864e5); if (n) n.when = since ? 'This week' : 'This month';
    return n;
  }
  function toppers() {
    if (!sees()) return null; // RM_ONLY
    var d = lsGet('rm_streak_v1', null), ok = function (l) { return (l || []).filter(function (x) { return P(x[0]) && !B().isDeceased(P(x[0])); }).slice(0, 3); };
    if (window.RMStreak && d && d.on) {
      var w = ok(d.week), l = w.length ? w : ok(d.all);
      if (l.length) return { h: w.length ? "This week's toppers" : 'Family toppers', l: l.map(function (x) { return { id: x[0], n: first(x[0]), s: Number(x[1]).toLocaleString('en-IN') + ' ' + tr('points') }; }) };
    }
    var c = ((S().data && S().data.topContributors) || []).slice(0, 3);
    return c.length ? { h: 'Top helpers', l: c.map(function (x) { return { id: '', n: String(x.name).split(/\s+/)[0], s: String(x.count) }; }) } : null;
  }
  function sceneHello() {
    var me = B().meId();
    return '<svg class="hm-svg" viewBox="0 0 200 170" aria-hidden="true"><g class="r"><path pathLength="1" d="M100 128C96 146 78 148 58 158"/><path pathLength="1" d="M100 128C104 146 122 148 142 158"/><path pathLength="1" d="M100 128V164"/></g>' +
      '<g class="b"><path pathLength="1" d="M100 130V62"/><path pathLength="1" d="M100 100C84 92 66 90 52 72"/><path pathLength="1" d="M100 92C116 84 134 84 148 66"/><path pathLength="1" d="M100 66C92 52 82 46 74 32"/><path pathLength="1" d="M100 66C108 52 118 46 126 30"/></g>' +
      '<g class="n"><circle cx="52" cy="70" r="11"/><circle cx="148" cy="64" r="11"/><circle cx="74" cy="30" r="11"/><circle cx="126" cy="28" r="11"/><circle cx="100" cy="60" r="13" class="me"/></g></svg>' +
      '<div class="hm-brand no-tr">' + esc(B().brand()) + '</div><h2 class="no-tr">' + esc(me ? tf('Welcome, {n}', { n: first(me) }) : tr('Welcome to the family')) + '</h2>';
  }
  function sceneNew(n) {
    var chip = function (i, c, one, many) { return c ? '<span class="hm-chip">' + i + ' <b class="no-tr">' + c + '</b> <span>' + esc(tr(c === 1 ? one : many)) + '</span></span>' : ''; };
    return '<small class="hm-when">' + esc(tr(n.when)) + '</small><h2>🌱 <span>' + esc(tr('New in the family')) + '</span></h2>' +
      (n.ppl.length ? '<div class="hm-faces">' + n.ppl.slice(0, 6).map(function (p, i) { return '<span style="--i:' + i + '">' + av(p.id) + '<small class="no-tr">' + esc(first(p.id)) + '</small></span>'; }).join('') + '</div>' : '') +
      '<div class="hm-chips">' + chip('👥', n.ppl.length, 'new person', 'new people') + chip('🏡', n.fam.length, 'new family', 'new families') + chip('📸', n.mem.length, 'new memory', 'new memories') + '</div>' +
      (n.fam.length ? '<p class="no-tr">' + esc(n.fam.slice(0, 3).map(function (g) { return g.name; }).join(' · ') + (n.fam.length > 3 ? ' +' + (n.fam.length - 3) : '')) + '</p>' : '');
  }
  function sceneTop(t) {
    var o = t.l.length > 1 ? [1, 0, 2] : [0];
    return '<h2>🏆 <span>' + esc(tr(t.h)) + '</span></h2><div class="hm-pod no-tr">' + o.map(function (i) {
      var x = t.l[i]; if (!x) return '';
      return '<div class="p' + (i + 1) + '"><span class="hm-lift">' + (x.id ? av(x.id) : '<span class="hm-av">' + esc(x.n.charAt(0)) + '</span>') + '<b>' + esc(x.n) + '</b><small>' + esc(x.s) + '</small></span><span class="hm-bar"><i>' + ['🥇', '🥈', '🥉'][i] + '</i></span></div>';
    }).join('') + '</div>';
  }
  /** Rewards (Ansar, Dec 23): real money that relatives got: wheel, stories, topper of the week. The amounts are what they really won. */
  function won() {
    var lk = window.RMSpin && window.RMSpin.luck && window.RMSpin.luck(); if (!lk) return [];
    var l = (lk.recent || []).map(function (x) { return { id: P(x.id) ? x.id : '', n: P(x.id) ? first(x.id) : x.n, a: x.a, at: String(x.at || ''), i: '🍀' }; })
      .concat((lk.stories || []).filter(function (x) { return P(x.id); }).map(function (x) { return { id: x.id, n: first(x.id), a: x.a, at: String(x.at || ''), i: x.k === 'top' ? '👑' : '🎙️' }; }));
    return l.sort(function (a, b) { return a.at < b.at ? 1 : -1; }).slice(0, 6);
  }
  function sceneWon(l) {
    return '<h2>🎁 <span>' + esc(tr('Rewards in our family')) + '</span></h2><div class="hm-faces no-tr">' + l.map(function (x, i) {
      return '<span style="--i:' + i + '"><span class="hm-won">' + (x.id ? av(x.id) : '<span class="hm-av">' + esc(String(x.n).charAt(0)) + '</span>') + '<i>' + x.i + '</i></span><small>' + esc(x.n) + '</small><b>₹' + Number(x.a).toLocaleString('en-IN') + '</b></span>';
    }).join('') + '</div><p>' + esc(tr('Congratulations! You can be the next one.')) + '</p>';
  }
  /** Recognition: who did what for the family, and what I did myself. */
  function thanks() {
    var d = lsGet('rm_streak_v1', null), me = B().meId(), out = [], nf = function (n) { return Number(n).toLocaleString('en-IN'); }; if (!d || !d.on || !sees()) return out;
    var best = function (l, min) { return (l || []).filter(function (x) { return P(x[0]) && !B().isDeceased(P(x[0])) && x[1] >= min; })[0]; };
    var a = best(d.adders, 2), z = best(d.streaks, 3), lk = window.RMSpin && window.RMSpin.luck && window.RMSpin.luck(), st = ((lk && lk.stories) || []).filter(function (x) { return x.k !== 'top' && P(x.id); })[0];
    if (a) out.push([a[0], '🌳', tr('Added the most family'), tf('{n} members added', { n: nf(a[1]) })]);
    if (st) out.push([st.id, '🎙️', tr('Saved a family story'), P(st.by) && st.by !== st.id ? tf('With {n}', { n: first(st.by) }) : '']);
    if (z) out.push([z[0], '🔥', tr('Longest streak'), tf('{n} days in a row', { n: nf(z[1]) })]);
    if (me && d.me && d.me.id === me && d.me.t > 0) out.push([me, '⭐', tr('You'), nf(d.me.t) + ' ' + tr('points') + (d.me.rw ? ' · ' + tf('Number {n} this week', { n: d.me.rw }) : '')]);
    return out;
  }
  function sceneThanks(l) {
    return '<h2>👏 <span>' + esc(tr('Thank you for building our family')) + '</span></h2><div class="hm-thx no-tr">' + l.map(function (x, i) {
      return '<div style="--i:' + i + '">' + av(x[0]) + '<span><small>' + x[1] + ' ' + esc(x[2]) + '</small><b>' + esc(first(x[0])) + '</b>' + (x[3] ? '<small>' + esc(x[3]) + '</small>' : '') + '</span></div>'; }).join('') + '</div>';
  }
  /** "Do you know?": another feature each time; the list is in streaks.js. */
  function tip() {
    var l = window.RMStreak && window.RMStreak.tips ? window.RMStreak.tips() : []; if (!l.length) return null;
    var n = lsGet(K.tip, 0); lsSet(K.tip, (n + 1) % 5040); return l[n % l.length];
  }
  function sceneTip(x) {
    return '<h2>💡 <span>' + esc(tr('Do you know?')) + '</span></h2><div class="hm-tip no-tr"><i>' + x.ic + '</i><b>' + esc(x.q) + '</b><p>' + esc(x.s) + '</p><button type="button" class="hm-do" data-hm-do ' + x.a + '>' + esc(x.btn) + '</button></div>';
  }
  /** Plays the scenes one after another (RM_INTRO_TAPS). Tap right = next, tap left = the one before, hold = pause, Skip = straight to Home. */
  /** brief = only the greeting (first open of the day, after a login); the small guide cards of streaks.js follow at once and offer the rest. */
  function play(brief) {
    if (H.on || !B() || !B().ready()) return false;
    css(); H.want = 0;
    var me = B().meId() || '-', seen = lsGet(K.seen, {}), before = seen[me] || {}, t0 = Date.now(), prev = before.day === india() && before.p ? before.p : before.t;
    var d = document.createElement('div'), i = -1, timer = 0, list = null, back = document.activeElement, due = 0, left = 0, held = 0, wasHeld = 0;
    d.className = 'hm-intro'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', tr('What is new in the family'));
    d.innerHTML = '<div class="hm-prog"></div><button type="button" class="hm-skip">' + esc(tr('Skip')) + ' ›</button><div class="hm-scene" aria-live="polite"></div><div class="hm-tap small">' + esc(tr('Left: back · Right: next · Hold: pause')) + '</div>';
    document.body.appendChild(d); H.on = d;
    function build() { // decided after the fresh list has arrived, so the newest people are in it
      list = []; var n = null, t = null;
      try { n = news(prev); } catch (e) { console.warn(e); } try { t = toppers(); } catch (e2) { console.warn(e2); }
      if (n) list.push([sceneNew(n), 3800]); if (t) list.push([sceneTop(t), 3800]);
      try { var w = won(), th = thanks(), tp = tip(); if (w.length) list.push([sceneWon(w), 4500]); if (th.length) list.push([sceneThanks(th), 5000]); if (tp) list.push([sceneTip(tp), 8000]); } catch (e3) { console.warn(e3); }
      seen = lsGet(K.seen, {}); seen[me] = { t: t0, day: india(), p: prev }; lsSet(K.seen, seen);
      $('.hm-prog', d).innerHTML = [0].concat(list).map(function () { return '<i></i>'; }).join('');
      $('.hm-prog', d).firstChild.className = 'done';
    }
    function draw(h, ms) {
      var s = $('.hm-scene', d); s.innerHTML = '<div>' + h + '</div>';
      wait(ms);
    }
    function wait(ms) { clearTimeout(timer); due = Date.now() + ms; if (held) left = ms; else timer = setTimeout(next, ms); }
    function hold() { if (held || H.on !== d) return; held = Date.now(); left = Math.max(300, due - held); clearTimeout(timer); d.classList.add('hold'); }
    function release() { if (!held) return; wasHeld = Date.now() - held >= 300 ? Date.now() : 0; held = 0; d.classList.remove('hold'); if (H.on === d) wait(left); }
    /** Shows scene i; the greeting is number -1. Bars before it are full, bars after it are empty. */
    function show() {
      var ms = i < 0 ? 2000 : list[i][1];
      Array.prototype.forEach.call($('.hm-prog', d).children, function (b, n) { b.className = n <= i ? 'done' : ''; if (n === i + 1) { void b.offsetWidth; b.style.setProperty('--ms', ms + 'ms'); b.className = 'now'; } });
      draw(i < 0 ? sceneHello() : list[i][0], ms);
    }
    function prevScene() { if (!list) return; i = Math.max(-1, i - 1); show(); }
    function next() {
      if (H.on !== d) return;
      if (!list && brief) { end(); return; }
      if (!list) { // the greeting covers the loading time, 5 seconds at most
        if (!S().loadedOnce && Date.now() - t0 < 5000) { wait(250); return; }
        build();
      }
      i++; if (i >= list.length) { end(); return; }
      show();
    }
    function end() {
      if (H.on !== d) return;
      clearTimeout(timer); document.removeEventListener('keydown', key, true); ['pointerup', 'pointercancel'].forEach(function (n) { document.removeEventListener(n, release, true); }); H.on = null;
      if (!list) { seen = lsGet(K.seen, {}); seen[me] = { t: t0, day: india(), p: prev }; lsSet(K.seen, seen); }
      d.classList.add('out'); setTimeout(function () { d.remove(); }, 380);
      var f = $('#FamilyNav'), m = $('#myFam');
      if (f) { f.classList.add('hm-reveal'); setTimeout(function () { f.classList.remove('hm-reveal'); }, 1100); }
      if (m) { m.classList.remove('anim'); void m.offsetWidth; m.classList.add('anim'); }
      try { if (back && back.isConnected) back.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); end(); } else if (e.key === 'Tab') { e.preventDefault(); $('.hm-skip', d).focus(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prevScene(); } else if (e.key === 'ArrowRight') { e.preventDefault(); next(); } }
    document.addEventListener('keydown', key, true);
    ['pointerup', 'pointercancel'].forEach(function (n) { document.addEventListener(n, release, true); });
    d.addEventListener('pointerdown', function (e) { wasHeld = 0; if (e.isPrimary !== false && !e.button && !e.target.closest('.hm-skip')) hold(); });
    d.addEventListener('contextmenu', function (e) { e.preventDefault(); }); // a long press must not open the phone's own menu
    d.addEventListener('click', function (e) { e.stopPropagation(); if (wasHeld && Date.now() - wasHeld < 400) { wasHeld = 0; return; } var go = e.target.closest('[data-hm-do]');
      if (go) { end(); var b = go.cloneNode(false); b.removeAttribute('class'); b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); return; } // the page's own handlers open it
      if (e.target.closest('.hm-skip')) end(); else if (list && e.clientX < window.innerWidth * 0.35) prevScene(); else if (list || Date.now() - t0 > 600) next(); });
    $('.hm-skip', d).focus({ preventScroll: true });
    if (brief) $('.hm-tap', d).textContent = '';
    draw(sceneHello(), brief ? 1500 : 2000);
    return true;
  }
  /** Someone just logged in on this phone: play as soon as the login screens are closed. */
  function loggedIn() { if (!CAME_FOR) H.want = Date.now() + 120000; }
  function tick() {
    if (!H.want) return;
    if (Date.now() > H.want) { H.want = 0; return; }
    if (!B().ready() || !B().member() || S().tab !== 'tree' || document.hidden || vis('#sheet') || vis('#loading') || vis('#chatPop') || H.film()) return;
    play(!!(window.RMStreak && window.RMStreak.guides && window.RMStreak.guides()));
  }
  /** What is new since the last visit, for the guide card: { ppl, mem } or null. */
  function fresh() { var b = lsGet(K.seen, {})[B().meId() || '-'] || {}, n = b.p ? news(b.p) : null; return n && n.when === 'Since your last visit' ? { ppl: n.ppl.length, mem: n.mem.length } : null; }
  function boot() {
    var b = B(); if (!b) return;
    H.film = b.playing || function () { return false; };
    b.playing = function () { return !!H.on || H.want > Date.now() || H.film(); }; // topper cards wait until the animation is over
    var m = b.member();
    if (m && !CAME_FOR && (lsGet(K.seen, {})[m.id] || {}).day !== india()) { H.want = Date.now() + 120000; tick(); }
    setInterval(tick, 400);
  }
  window.RMHome = { tab: tab, deep: function () { return H.tab !== 'you' && !!$('.hm-home'); }, followTiles: followTiles, followCard: followCard, html: html, play: play, fresh: fresh, loggedIn: loggedIn, busy: function () { return !!H.on || H.want > Date.now(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(); }); else setTimeout(boot, 0);

  /* ------------------------------ look ------------------------------ */
  function css() {
    if ($('#hmCss')) return;
    var s = document.createElement('style'); s.id = 'hmCss';
    s.textContent = [
      '@keyframes hmPop{0%{transform:scale(.6);opacity:0}65%{transform:scale(1.05);opacity:1}100%{transform:none}}.hm-pop{animation:hmPop .55s ease-out}.rf.rf-soc{background:var(--card,#fff);color:var(--text);border:2px solid #25d366;text-align:left}.rf.rf-soc:before,.rf.rf-soc:after{display:none}.rf.rf-soc .rf-x{color:var(--muted)}.rf-soc .hm-chh{padding-right:30px}.rf-soc>div{flex:1}.rf-soc .hm-chh b{font-size:17px}.rf-soc b{display:block;font-size:15px;line-height:1.25}.rf-soc small{display:block;font-size:13.5px;line-height:1.35;color:var(--muted)}.hm-ch{margin:0 0 10px;padding:4px 12px 12px;border:1px solid var(--line);border-radius:14px;background:var(--card,#fff);color:var(--text)}.hm-chh{display:flex;align-items:center;justify-content:space-between}.hm-chh span{min-width:0;padding-top:6px}.hm-ch b{display:block;font-size:15px;line-height:1.25}.hm-chh b{font-size:17px}.hm-ch small{display:block;font-size:13.5px;line-height:1.35;color:var(--muted)}.hm-chh button{flex:0 0 44px;min-height:44px;margin-right:-10px;border:0;background:none;color:var(--muted);font-size:16px;cursor:pointer}.hm-chg{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}.hm-chg.odd a:first-child{grid-column:1/-1}.hm-chg a{display:flex;align-items:center;gap:8px;min-width:0;min-height:56px;padding:6px 8px;border:1px solid var(--line);border-radius:12px;color:inherit;text-decoration:none}.hm-chg a>span:last-child{min-width:0}.hm-chn{margin-top:8px}html.big-text .hm-chg{grid-template-columns:1fr}.hm-lg{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:11px}.hm-lg svg{width:24px;height:24px;fill:#fff}.hm-lg.wa{background:#25d366}.hm-lg.ig{background:radial-gradient(circle at 30% 107%,#fdf497 0,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285aeb 90%)}.hm-lg.fb{background:#fff}.hm-lg.fb svg{width:38px;height:38px;fill:#0866ff}.more-t .hm-lg{width:28px;height:28px;border-radius:8px}.more-t .hm-lg svg{width:18px;height:18px}.more-t .hm-lg.fb svg{width:28px;height:28px}@media (max-width:345px){.hm-chg a{gap:6px;padding:6px}.hm-chg b{font-size:14px}.hm-chg .hm-lg{width:32px;height:32px}.hm-chg .hm-lg svg{width:21px;height:21px}.hm-chg .hm-lg.fb svg{width:32px;height:32px}}',
      '.hm-tabs{position:sticky;top:0;z-index:6;display:flex;gap:4px;padding:6px 4px;margin:0 -2px 6px;background:var(--bg,#f4f6f9);box-shadow:0 -12px 0 var(--bg,#f4f6f9);border-radius:0 0 14px 14px}.hm-tabs button{flex:1 1 0;min-width:0;min-height:52px;border:0;border-radius:12px;background:#fff;color:#33445a;font:inherit;font-size:13.5px;font-weight:600;line-height:1.15;padding:4px 2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer;box-shadow:0 1px 2px rgba(20,40,70,.12)}.hm-tabs i{font-style:normal;font-size:19px;line-height:1}.hm-tabs span{max-width:100%;overflow-wrap:anywhere}.hm-tabs [aria-pressed=true]{background:#1f3a5f;color:#fff}.hm-tabs button:focus-visible{outline:3px solid #1b7f4b;outline-offset:1px}.hm-home .hm-p{display:none}' + TABS.map(function (x) { return '.hm-home[data-ht=' + x[0] + ']>.hm-p[data-p=' + x[0] + ']'; }).join(',') + '{display:block}.hm-own:not([data-ht=fam])~*{display:none}',
      '.hm-home .hc-acts{flex-wrap:wrap}',
      '.hm-g{flex:1 1 auto;min-width:0}',
      '.hm-av{flex:0 0 auto;width:52px;height:52px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:#e4ecf6;color:var(--brand);font-weight:700;font-size:20px;position:relative}',
      '.hm-av img{width:100%;height:100%;object-fit:cover;border-radius:50%}.hm-av.s{width:28px;height:28px;font-size:13px}',
      '.hm-av.live::after{content:"";position:absolute;right:1px;bottom:1px;width:12px;height:12px;border-radius:50%;background:#1fa855;border:2px solid #fff}.hm-av.s.live::after{width:8px;height:8px}',
      '.hm-fam .mf,.hm-p>.mf-join{border-color:#cfe0c8;background:linear-gradient(#eef7ea,#fff 60%);overflow:hidden}.hm-fam .mf::before,.hm-p>.mf-join::before{content:"";display:block;height:clamp(118px,30vw,190px);margin:-12px -10px 8px;background:' + famPic() + ' center bottom/cover no-repeat}',
      '.hm-fam{position:relative}.hm-fam .mf-hd{padding-right:0}',
      '.hm-tog{display:inline-flex;align-items:center;gap:5px;min-height:38px;padding:0 13px;border:1px solid #c9d8ea;border-radius:999px;background:#fff;color:var(--brand);font:inherit;font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap}.hm-tog i{font-style:normal}',
      '.hm-fam>.hm-tog{position:absolute;top:8px;right:10px;z-index:1}',
      '.hm-famlite{display:flex;align-items:flex-start;gap:10px;width:100%;min-height:clamp(172px,42vw,230px);margin:10px 0;padding:10px 10px 10px 14px;border:1px solid #cfe0c8;border-radius:16px;background:linear-gradient(rgba(255,255,255,.94),rgba(255,255,255,.85) 58px,rgba(255,255,255,0) 82px),' + famPic() + ' center bottom/100% auto no-repeat,#eaf5ff;font:inherit;text-align:left;color:inherit;cursor:pointer}.hm-famlite b{font-size:16px;color:var(--brand)}.hm-famlite small{display:block;color:var(--muted)}',
      '.hm-stack{display:flex}.hm-stack .hm-av{margin-left:-8px;border:2px solid #fff}@media(max-width:379px){.hm-stack{display:none}}',
      '.hm-row{display:flex;align-items:center;gap:6px;margin:10px 0}',
      '.hm-strip{flex:1 1 auto;min-width:0;display:flex;overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain;-webkit-mask-image:linear-gradient(90deg,transparent,#000 14px,#000 calc(100% - 26px),transparent);mask-image:linear-gradient(90deg,transparent,#000 14px,#000 calc(100% - 26px),transparent)}.hm-strip::-webkit-scrollbar{display:none}',
      '.hm-set{flex:0 0 auto;min-width:100%;display:flex;gap:8px;justify-content:space-between;padding:2px 8px 2px 0;box-sizing:border-box}.hm-set:first-child{padding-left:8px}.hm-set .qbtn{flex:0 0 auto;min-height:44px;font-size:15px;padding:7px 15px}',
      '.hm-pause{flex:0 0 auto;width:38px;height:38px;border-radius:50%;border:1px solid var(--line);background:#fff;color:var(--muted);font-size:12.5px;cursor:pointer}',
      '.hm-fold{margin:10px 0}.hm-fold>summary{display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;min-height:52px;padding:8px 14px;border:1px solid var(--line);border-radius:14px;background:#fff;font-weight:700;cursor:pointer;list-style:none}.hm-fold>summary::-webkit-details-marker{display:none}.hm-fold>summary::after{content:"⌄";margin-left:auto;font-size:22px;color:var(--muted)}.hm-fold[open]>summary::after{transform:rotate(180deg)}.hm-fold small{font-weight:400;color:var(--muted);font-size:13px}',
      '.hm-new{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;margin:0 0 4px;padding:8px 14px;border:0;border-radius:12px;background:#fff6dd;color:#6b4a00;font:inherit;font-weight:600;text-align:left;cursor:pointer}.hm-new span{flex:1}.hm-new small{display:block;font-weight:500;font-size:13px}.hm-new i{font-style:normal}',
      '.hm-alb{position:relative;margin:2px 0 10px;padding:34px 0 12px;border-radius:20px;overflow:hidden;color:#fff;background:radial-gradient(120% 70% at 50% 45%,rgba(255,196,110,.30),rgba(255,196,110,0) 70%),linear-gradient(165deg,#1b2f52,#23504f 62%,#2c6353)}',
      '.hm-lights{position:absolute;left:0;right:0;top:0;height:30px;pointer-events:none}.hm-lights svg{position:absolute;left:0;top:0;width:100%;height:24px}.hm-lights path{fill:none;stroke:rgba(255,255,255,.45);stroke-width:1.5}.hm-lights i{position:absolute;width:9px;height:11px;margin-left:-4px;border-radius:50% 50% 55% 55%;background:#ffe08a;box-shadow:0 0 10px 3px rgba(255,205,96,.75);animation:hmTwk 2.8s ease-in-out infinite}@keyframes hmTwk{0%,100%{opacity:1}50%{opacity:.45}}',
      '.hm-alb-h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 6px 0 14px}.hm-alb-h>b{font-size:18px}.hm-alb-h button{border:0;background:none;color:#ffe9b8;font:inherit;font-size:15px;font-weight:600;min-height:44px;padding:0 10px;cursor:pointer}',
      '.hm-pile{position:relative;height:270px;touch-action:pan-y;-webkit-user-select:none;user-select:none}.hm-pol{position:absolute;left:50%;top:6px;width:206px;margin-left:-103px;box-sizing:border-box;padding:8px 8px 7px;border:0;border-radius:5px;background:#fffdf7;color:#2b2620;font:inherit;text-align:center;box-shadow:0 10px 24px rgba(0,0,0,.35);cursor:pointer;transition:transform .8s cubic-bezier(.25,.8,.3,1),opacity .6s;will-change:transform}',
      '.hm-pp{position:relative;display:flex;align-items:center;justify-content:center;height:188px;overflow:hidden;border-radius:2px;background:#e9e4d8;font-size:54px}.hm-pp img{width:100%;height:100%;object-fit:cover;object-position:50% 30%;pointer-events:none;-webkit-user-drag:none}.hm-pp .qt{font-size:17px;line-height:1.4;padding:14px}.hm-pp .tile-ig{width:30px;height:30px;color:#fff;font-size:15px}.hm-pp em{position:absolute;left:6px;top:6px;padding:2px 9px;border-radius:20px;background:#c2410c;color:#fff;font-style:normal;font-size:12.5px;font-weight:700}',
      '.hm-pc{display:block;min-height:40px;padding-top:6px;line-height:1.3}.hm-pc b,.hm-pc small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hm-pc b{font-size:15px}.hm-pc small{font-size:13px;color:#6a5f50}',
      '.hm-pol.p0{z-index:4;transform:rotate(var(--t))}.hm-pol.pr{z-index:3;transform:translateX(56%) translateY(8px) rotate(8deg) scale(.82)}.hm-pol.pl{z-index:2;transform:translateX(-56%) translateY(8px) rotate(-8deg) scale(.82)}.hm-pol.pb{z-index:1;opacity:0;transform:translateX(70%) translateY(10px) rotate(12deg) scale(.7)}.hm-pol.px{z-index:0;opacity:0;visibility:hidden;transform:scale(.7)}.hm-pol.pr .hm-pp,.hm-pol.pl .hm-pp{filter:brightness(.82)}.hm-pol.pr,.hm-pol.pl{transition-delay:.04s}',
      '.hm-alb:not(.still) .p0 .hm-pp img{animation:hmLife 6s ease-in-out both}@keyframes hmLife{from{transform:scale(1)}to{transform:scale(1.12)}}.hm-alb.in .hm-pol.p0,.hm-alb.in .hm-pol.pr,.hm-alb.in .hm-pol.pl{animation:hmDrop .7s backwards cubic-bezier(.2,.9,.3,1.15)}.hm-alb.in .hm-pol.p0{animation-delay:.25s}@keyframes hmDrop{from{opacity:0;transform:translateY(-120px) rotate(-14deg)}}',
      '.hm-dots{display:flex;justify-content:center;gap:6px;height:6px;margin:4px 0 8px}.hm-dots i{width:6px;height:6px;border-radius:3px;background:rgba(255,255,255,.38);transition:width .4s,background .4s}.hm-dots i.on{width:20px;background:#ffd43b}',
      '.hm-alb-f{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:0 12px}.hm-alb-l{display:flex;gap:8px}.hm-alb-b{min-width:44px;min-height:44px;padding:0 11px;border:1px solid rgba(255,255,255,.4);border-radius:22px;background:rgba(0,0,0,.18);color:#fff;font:inherit;font-size:15px;cursor:pointer}.hm-alb-b.liked{background:#ffe9b8;color:#3b2a00;font-weight:700}.hm-alb-add{flex:1 1 auto;min-height:44px;padding:4px 14px;border:0;border-radius:22px;background:#ffd43b;color:#33270a;font:inherit;font-size:15.5px;font-weight:700;cursor:pointer}',
      '.hm-quiet{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:48px;margin:8px 0;padding:6px 14px;border:1px dashed #c4ccd6;border-radius:14px;background:none;color:#4b5563;font:inherit;font-size:15px;text-align:left;cursor:pointer}.hm-quiet b{color:var(--brand)}',
      '@media (min-width:700px){.hm-pile{height:330px}.hm-pol{width:270px;margin-left:-135px}.hm-pp{height:246px}.hm-alb-f{max-width:520px;margin:0 auto}}@media (prefers-reduced-motion:reduce){.hm-lights i,.hm-alb .hm-pp img,.hm-alb.in .hm-pol{animation:none!important}.hm-pol{transition:none}}',
      '.mem-photo{overflow:hidden}.hm-kb{animation:var(--kb,hmKb1) 9s ease-in-out 2 alternate}@keyframes hmKb1{to{transform:scale(1.14) translate(-3%,-2.500%)}}@keyframes hmKb2{to{transform:scale(1.14) translate(3%,2%)}}@keyframes hmKb3{from{transform:scale(1.13)}to{transform:none}}@media(prefers-reduced-motion:reduce){.hm-kb{animation:none}}',
      '.hm-card{position:relative;display:flex;gap:12px;align-items:flex-start;margin:10px 0;padding:14px;border:1px solid var(--line);border-radius:16px;background:var(--card)}.hm-card b{font-size:17px;line-height:1.25;overflow-wrap:anywhere}.hm-card small{display:block;color:var(--muted);font-size:14px;margin-top:2px}.hm-card p{margin:6px 0 0;font-size:15px}',
      '.hm-btns{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px}.hm-btns .btn{min-height:42px}.hm-mini{display:inline-flex;align-items:center;gap:6px;min-height:42px;padding:0 12px 0 6px;border:1px solid var(--line);border-radius:999px;background:#fff;font:inherit;font-size:14px;cursor:pointer;color:inherit}',
      '.hm-ico{position:relative;flex:0 0 auto;width:52px;height:52px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:30px;background:#fff}.hm-ico em{position:absolute;top:-6px;right:-6px;min-width:20px;height:20px;border-radius:10px;background:#d93636;color:#fff;font:700 12px/20px inherit;font-style:normal;text-align:center}',
      '.hm-card.tree{padding:10px 14px}.hm-card.tree small{display:none}.hm-card.tree .hm-btns{margin-top:6px}.hm-card.tree .hm-btns,.hm-card.rem .hm-btns{gap:6px}.hm-card.tree .hm-btns .btn,.hm-card.rem .hm-btns .btn{padding-left:10px;padding-right:10px;font-size:14px}',
      '.hm-card.on{background:#effaf3;border-color:#c5e8d2}.hm-card.game{background:#fff4e6;border-color:#f6d9b0}.hm-card.tree{background:#eef5ff;border-color:#d6e4f5}',
      '.hm-card.rem{margin:22px 0;background:#f6f3ee;border-color:#e2dacd;padding-right:44px}.hm-card.rem .hm-av{width:60px;height:60px;filter:grayscale(.35)}.hm-card.rem .hm-kick{color:#7a6850;margin:0 0 2px}.hm-card.rem .btn:not(.light){background:#5d5140;border-color:#5d5140;color:#fff}',
      '.hm-x{position:absolute;top:4px;right:4px;width:40px;height:40px;border:0;background:none;color:#8b7d68;font-size:15px;cursor:pointer}',
      '.hm-reveal .hm-p>*{animation:hmUp .45s both cubic-bezier(.2,.7,.3,1)}.hm-reveal .hm-p>*:nth-child(2){animation-delay:.08s}.hm-reveal .hm-p>*:nth-child(3){animation-delay:.16s}.hm-reveal .hm-p>*:nth-child(n+4){animation-delay:.24s}',
      '@keyframes hmUp{from{opacity:0;transform:translateY(22px)}}@keyframes hmPop{from{opacity:0;transform:scale(.3)}}@keyframes hmDraw{from{stroke-dashoffset:1;opacity:0}15%{opacity:1}to{stroke-dashoffset:0}}@keyframes hmIn{from{opacity:0}}@keyframes hmFill{from{transform:scaleX(0)}to{transform:scaleX(1)}}@keyframes hmRise{from{transform:scaleY(0)}}',
      '.hm-intro{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:manipulation}.hm-intro img{pointer-events:none;-webkit-user-drag:none}.hm-intro.hold .hm-prog i::after{animation-play-state:paused!important}.hm-intro.hold .hm-prog::after{content:"⏸";position:absolute;left:50%;top:16px;transform:translateX(-50%);font-size:22px;line-height:1}',
      '.hm-intro{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#1f3a5f,#245a55 70%,#2f6d5a);color:#fff;text-align:center;cursor:pointer;animation:hmIn .2s both;transition:opacity .35s,transform .35s;padding:70px 16px 60px;box-sizing:border-box;overflow:auto}.hm-intro.out{opacity:0;transform:scale(1.06);pointer-events:none}',
      '.hm-scene{width:100%;max-width:520px}.hm-scene>div>*{animation:hmUp .5s both}.hm-scene h2{margin:6px 0 14px;font-size:28px;line-height:1.25;color:#fff}.hm-scene p{margin:12px 0 0;font-size:18px}',
      '.hm-prog{position:absolute;top:calc(env(safe-area-inset-top) + 12px);left:16px;right:16px;display:flex;gap:6px}.hm-prog i{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.3);overflow:hidden}.hm-prog i::after{content:"";display:block;height:100%;background:#fff;transform-origin:left;transform:scaleX(0)}.hm-prog i.done::after{transform:none}.hm-prog i.now::after{animation:hmFill var(--ms) linear both}',
      '.hm-skip{position:absolute;top:calc(env(safe-area-inset-top) + 24px);right:12px;min-height:44px;padding:0 18px;border:1px solid rgba(255,255,255,.6);border-radius:22px;background:rgba(0,0,0,.2);color:#fff;font:inherit;font-weight:600;font-size:16px;cursor:pointer}.hm-tap{position:absolute;bottom:calc(env(safe-area-inset-bottom) + 20px);left:0;right:0;color:rgba(255,255,255,.85)}',
      '.hm-svg{width:min(62vw,250px);display:block;margin:0 auto 8px}.hm-svg path{fill:none;stroke:#e9d8a6;stroke-width:4;stroke-linecap:round;stroke-dasharray:1;animation:hmDraw .8s both ease-out}.hm-svg .r path{stroke:#b9a57a;stroke-width:3}.hm-svg .b path{animation-delay:.4s}.hm-svg circle{fill:#8fd3a8;transform-box:fill-box;transform-origin:center;animation:hmPop .4s both 1s cubic-bezier(.3,1.5,.5,1)}.hm-svg circle:nth-child(2n){animation-delay:1.15s}.hm-svg .me{fill:#ffd166}',
      '.hm-brand{font-size:17px;font-weight:600;color:#e9d8a6}.hm-when{font-size:16px;color:#e9d8a6;display:block}',
      '.hm-faces{display:grid;grid-template-columns:repeat(3,1fr);gap:14px 8px;justify-items:center;max-width:340px;margin:0 auto}.hm-faces>span{animation:hmPop .45s both cubic-bezier(.3,1.5,.5,1);animation-delay:calc(var(--i)*.14s + .2s);max-width:100px}.hm-faces small{display:block;margin-top:4px;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hm-intro .hm-av{width:72px;height:72px;font-size:28px;border:3px solid rgba(255,255,255,.85);box-sizing:border-box}',
      '.hm-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:18px}.hm-chip{padding:8px 14px;border-radius:20px;background:rgba(255,255,255,.16);font-size:16px}',
      '.hm-pod{display:flex;justify-content:center;align-items:flex-end;gap:10px}.hm-pod>div{flex:1 1 0;max-width:130px;min-width:0}.hm-lift{display:block;animation:hmUp .5s both .6s}.hm-pod b{display:block;font-size:18px;overflow:hidden;text-overflow:ellipsis}.hm-pod small{display:block;font-size:15px;margin-bottom:8px}.hm-bar{display:flex;justify-content:center;padding-top:8px;box-sizing:border-box;border-radius:12px 12px 0 0;background:rgba(255,255,255,.2);transform-origin:bottom;animation:hmRise .6s both .2s cubic-bezier(.2,.8,.3,1)}.hm-bar i{font-style:normal;font-size:32px}.hm-pod .p1 .hm-bar{height:130px;background:rgba(255,209,102,.45)}.hm-pod .p2 .hm-bar{height:92px}.hm-pod .p3 .hm-bar{height:64px}',
      '.hm-won{position:relative;display:inline-block}.hm-won>i{position:absolute;right:-6px;bottom:-2px;font-style:normal;font-size:20px;background:#fff;border-radius:50%;width:28px;height:28px;line-height:28px}.hm-faces b{display:block;font-size:20px;color:#ffd43b}',
      '.hm-thx{display:flex;flex-direction:column;gap:10px;max-width:350px;margin:0 auto}.hm-thx>div{display:flex;align-items:center;gap:12px;text-align:left;padding:10px 14px;border-radius:16px;background:rgba(255,255,255,.14);animation:hmUp .45s both;animation-delay:calc(var(--i)*.18s)}.hm-thx span span,.hm-thx>div>span:last-child{min-width:0;overflow-wrap:anywhere}.hm-thx b{display:block;font-size:20px;line-height:1.2}.hm-thx small{display:block;font-size:14px}',
      '.hm-tip{max-width:350px;margin:0 auto}.hm-tip>i{display:block;font-style:normal;font-size:64px;line-height:1.1;margin-bottom:10px}.hm-tip>b{display:block;font-size:24px;line-height:1.3}.hm-tip p{font-size:17px;margin:10px 0 18px}.hm-do{min-height:54px;padding:0 34px;border:0;border-radius:27px;background:#ffd43b;color:#1f3a5f;font:inherit;font-size:19px;font-weight:700;cursor:pointer}',
      '@media(max-height:560px){.hm-svg{width:120px}.hm-intro .hm-av{width:52px;height:52px}.hm-pod .p1 .hm-bar{height:80px}.hm-pod .p2 .hm-bar{height:60px}.hm-pod .p3 .hm-bar{height:48px}.hm-faces{grid-template-columns:repeat(auto-fit,minmax(56px,1fr));max-width:none}}',
      '@media(prefers-reduced-motion:reduce){.hm-intro *,.hm-reveal *{animation-name:hmIn!important;animation-delay:0s!important}.hm-svg path{animation:none!important}.hm-prog i.now::after{animation-name:hmFill!important}.hm-intro.out{transform:none}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ------------------------------ words in Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) ------------------------------ */
  var WORDS = {
    'For you': ['നിങ്ങൾക്ക്', 'आपके लिए', 'ನಿಮಗಾಗಿ'], 'My family': ['എന്റെ കുടുംബം', 'मेरा परिवार', 'ನನ್ನ ಕುಟುಂಬ'], 'Rewards': ['സമ്മാനങ്ങൾ', 'इनाम', 'ಬಹುಮಾನ'], 'Play & more': ['കളിയും മറ്റും', 'खेल और बाकी', 'ಆಟ, ಇನ್ನಷ್ಟು'],
    'More on Home': ['കൂടുതൽ കാണുക', 'और देखें', 'ಇನ್ನಷ್ಟು ನೋಡಿ'], 'Family game, business, progress': ['കുടുംബ കളി, ബിസിനസ്, പുരോഗതി', 'पारिवारिक खेल, व्यवसाय, प्रगति', 'ಕುಟುಂಬ ಆಟ, ವ್ಯವಹಾರ, ಪ್ರಗತಿ'],
    'Your relation': ['നിങ്ങളുടെ ബന്ധം', 'आपका रिश्ता', 'ನಿಮ್ಮ ಸಂಬಂಧ'],
    'Added by': ['ചേർത്തത്', 'जोड़ने वाले', 'ಸೇರಿಸಿದವರು'],
    'Not connected to the family yet': ['കുടുംബവുമായി ഇതുവരെ ബന്ധിപ്പിച്ചിട്ടില്ല', 'अभी परिवार से जोड़ा नहीं गया', 'ಇನ್ನೂ ಕುಟುಂಬಕ್ಕೆ ಜೋಡಿಸಿಲ್ಲ'],
    'father of': ['പിതാവ്:', 'के पिता:', 'ತಂದೆ:'], 'mother of': ['മാതാവ്:', 'की माता:', 'ತಾಯಿ:'], 'parent of': ['രക്ഷിതാവ്:', 'के माता-पिता:', 'ಪೋಷಕರು:'],
    'Hide': ['മറയ്ക്കൂ', 'छिपाएँ', 'ಮರೆಮಾಡಿ'],
    'Show': ['കാണിക്കൂ', 'दिखाएँ', 'ತೋರಿಸಿ'],
    'Home': ['ഹോം', 'होम', 'ಮುಖಪುಟ'],
    'Move the buttons': ['ബട്ടണുകൾ നീക്കുക', 'बटन चलाएँ', 'ಬಟನ್‌ಗಳನ್ನು ಚಲಿಸಿ'],
    'Stop the moving buttons': ['ബട്ടണുകൾ നിർത്തുക', 'चलते बटन रोकें', 'ಚಲಿಸುವ ಬಟನ್‌ಗಳನ್ನು ನಿಲ್ಲಿಸಿ'],
    'Get frequent updates': ['പുതിയ വിവരങ്ങൾ അപ്പപ്പോൾ അറിയൂ', 'लगातार जानकारी पाएँ', 'ಆಗಾಗ ಮಾಹಿತಿ ಪಡೆಯಿರಿ'],
    'Click a logo to join or follow us': ['ചേരാനോ ഫോളോ ചെയ്യാനോ ലോഗോയിൽ തൊടൂ', 'जुड़ने या फ़ॉलो करने के लिए लोगो छुएँ', 'ಸೇರಲು ಅಥವಾ ಫಾಲೋ ಮಾಡಲು ಲೋಗೋ ಒತ್ತಿ'],
    'Group': ['ഗ്രൂപ്പ്', 'ग्रुप', 'ಗುಂಪು'],
    'Channel': ['ചാനൽ', 'चैनल', 'ಚಾನೆಲ್'],
    'Page': ['പേജ്', 'पेज', 'ಪುಟ'],
    'WhatsApp group': ['WhatsApp ഗ്രൂപ്പ്', 'WhatsApp ग्रुप', 'WhatsApp ಗುಂಪು'],
    'WhatsApp channel': ['WhatsApp ചാനൽ', 'WhatsApp चैनल', 'WhatsApp ಚಾನೆಲ್'],
    'Hide': ['മറയ്ക്കുക', 'छिपाएँ', 'ಮರೆಮಾಡಿ'],
    'Hidden. You find it again in More.': ['മറച്ചു. "കൂടുതൽ" എന്നതിൽ വീണ്ടും കാണാം.', 'छिपा दिया। "और" में फिर मिलेगा।', 'ಮರೆಮಾಡಲಾಗಿದೆ. "ಇನ್ನಷ್ಟು" ನಲ್ಲಿ ಮತ್ತೆ ಸಿಗುತ್ತದೆ.'],
    '🌱 New people and memories': ['🌱 പുതിയ ആളുകളും ഓർമ്മകളും', '🌱 नए लोग और यादें', '🌱 ಹೊಸ ಜನರು ಮತ್ತು ನೆನಪುಗಳು'],
    '🎁 Rewards and recognition': ['🎁 സമ്മാനങ്ങളും അംഗീകാരവും', '🎁 इनाम और सम्मान', '🎁 ಬಹುಮಾನ ಮತ್ತು ಗೌರವ'],
    'Rewards in our family': ['നമ്മുടെ കുടുംബത്തിലെ സമ്മാനങ്ങൾ', 'हमारे परिवार के इनाम', 'ನಮ್ಮ ಕುಟುಂಬದ ಬಹುಮಾನಗಳು'],
    'Congratulations! You can be the next one.': ['അഭിനന്ദനങ്ങൾ! അടുത്തത് നിങ്ങളാകാം.', 'बधाई हो! अगली बारी आपकी हो सकती है।', 'ಅಭಿನಂದನೆಗಳು! ಮುಂದಿನವರು ನೀವಾಗಬಹುದು.'],
    'Thank you for building our family': ['കുടുംബത്തെ ഒന്നിപ്പിച്ചതിന് നന്ദി', 'हमारे परिवार को जोड़ने के लिए धन्यवाद', 'ನಮ್ಮ ಕುಟುಂಬವನ್ನು ಕಟ್ಟಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ'],
    'Saved a family story': ['ഒരു കുടുംബ കഥ സൂക്ഷിച്ചു', 'एक पारिवारिक कहानी सहेजी', 'ಒಂದು ಕುಟುಂಬದ ಕಥೆ ಉಳಿಸಿದರು'],
    'With {n}': ['{n}-നൊപ്പം', '{n} के साथ', '{n} ಅವರೊಂದಿಗೆ'],
    'You': ['നിങ്ങൾ', 'आप', 'ನೀವು'],
    'Number {n} this week': ['ഈ ആഴ്ച {n}-ാം സ്ഥാനം', 'इस हफ़्ते नंबर {n}', 'ಈ ವಾರ {n}ನೇ ಸ್ಥಾನ'],
    'What is new in the family': ['കുടുംബത്തിലെ പുതിയ വിശേഷങ്ങൾ', 'परिवार में नया क्या है', 'ಕುಟುಂಬದಲ್ಲಿ ಹೊಸದೇನು'],
    'New': ['പുതിയത്', 'नया', 'ಹೊಸದು'],
    'Like': ['ഇഷ്ടം', 'पसंद', 'ಇಷ್ಟ'],
    'Comments': ['കമന്റുകൾ', 'टिप्पणियाँ', 'ಕಾಮೆಂಟ್‌ಗಳು'],
    'Show': ['കാണിക്കൂ', 'दिखाएँ', 'ತೋರಿಸಿ'],
    'Hang the first photo here': ['ആദ്യത്തെ ഫോട്ടോ ഇവിടെ തൂക്കൂ', 'पहली तस्वीर यहाँ लगाएँ', 'ಮೊದಲ ಫೋಟೋ ಇಲ್ಲಿ ಹಾಕಿ'],
    'Move the photos': ['ഫോട്ടോകൾ നീക്കൂ', 'तस्वीरें चलाएँ', 'ಫೋಟೋಗಳನ್ನು ಚಲಿಸಿ'],
    'Stop the moving photos': ['ഫോട്ടോകൾ നിർത്തൂ', 'तस्वीरें रोकें', 'ಫೋಟೋಗಳನ್ನು ನಿಲ್ಲಿಸಿ'],
    'Points and prizes are hidden': ['പോയിന്റും സമ്മാനങ്ങളും മറച്ചിരിക്കുന്നു', 'अंक और इनाम छिपे हैं', 'ಅಂಕ ಮತ್ತು ಬಹುಮಾನ ಮರೆಮಾಡಲಾಗಿದೆ'],
    'Points are hidden on this phone. They still count.': ['ഈ ഫോണിൽ പോയിന്റ് മറച്ചു. പോയിന്റ് തുടർന്നും കൂടും.', 'इस फ़ोन पर अंक छिपा दिए गए। वे जुड़ते रहेंगे।', 'ಈ ಫೋನಿನಲ್ಲಿ ಅಂಕ ಮರೆಮಾಡಲಾಗಿದೆ. ಅಂಕಗಳು ಸೇರುತ್ತಲೇ ಇರುತ್ತವೆ.'],
    'Points and prizes are shown again.': ['പോയിന്റും സമ്മാനങ്ങളും വീണ്ടും കാണിക്കുന്നു.', 'अंक और इनाम फिर दिख रहे हैं।', 'ಅಂಕ ಮತ್ತು ಬಹುಮಾನ ಮತ್ತೆ ತೋರಿಸಲಾಗಿದೆ.'],
    'Family memories': ['കുടുംബ ഓർമ്മകൾ', 'परिवार की यादें', 'ಕುಟುಂಬದ ನೆನಪುಗಳು'],
    'Share a memory': ['ഒരു ഓർമ്മ പങ്കുവെക്കൂ', 'एक याद साझा करें', 'ಒಂದು ನೆನಪು ಹಂಚಿಕೊಳ್ಳಿ'],
    '{n} is online now': ['{n} ഇപ്പോൾ ഓൺലൈനിലുണ്ട്', '{n} अभी ऑनलाइन हैं', '{n} ಈಗ ಆನ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದಾರೆ'],
    'Want to chat?': ['സംസാരിക്കണോ?', 'बात करना चाहेंगे?', 'ಮಾತನಾಡಬೇಕೇ?'],
    'Chat': ['ചാറ്റ്', 'चैट', 'ಚಾಟ್'],
    'Remembering today': ['ഇന്ന് ഓർക്കുന്നു', 'आज याद करते हुए', 'ಇಂದು ಸ್ಮರಿಸುತ್ತಾ'],
    'In loving memory': ['സ്നേഹത്തോടെ ഓർക്കുന്നു', 'प्यार भरी यादों में', 'ಪ್ರೀತಿಯ ನೆನಪಿನಲ್ಲಿ'],
    'Do you miss them? Sit for a while with their memories.': ['അവരെ മിസ്സ് ചെയ്യുന്നുണ്ടോ? അവരുടെ ഓർമ്മകൾക്കൊപ്പം അൽപനേരം ഇരിക്കാം.', 'उनकी याद आती है? थोड़ी देर उनकी यादों के साथ बैठिए।', 'ಅವರ ನೆನಪಾಗುತ್ತಿದೆಯೇ? ಸ್ವಲ್ಪ ಹೊತ್ತು ಅವರ ನೆನಪುಗಳೊಂದಿಗೆ ಕುಳಿತುಕೊಳ್ಳಿ.'],
    'Talk with their memories': ['അവരുടെ ഓർമ്മകളോട് സംസാരിക്കൂ', 'उनकी यादों से बात करें', 'ಅವರ ನೆನಪುಗಳೊಂದಿಗೆ ಮಾತನಾಡಿ'],
    'Write a memory': ['ഒരു ഓർമ്മ എഴുതൂ', 'एक याद लिखें', 'ಒಂದು ನೆನಪು ಬರೆಯಿರಿ'],
    'Hide this for a month': ['ഒരു മാസത്തേക്ക് മറയ്ക്കുക', 'एक महीने के लिए छिपाएँ', 'ಒಂದು ತಿಂಗಳು ಮರೆಮಾಡಿ'],
    'Play a game with your family': ['കുടുംബത്തോടൊപ്പം ഒരു കളി കളിക്കൂ', 'परिवार के साथ खेल खेलें', 'ಕುಟುಂಬದೊಂದಿಗೆ ಆಟ ಆಡಿ'],
    'Invite someone and start to play.': ['ഒരാളെ ക്ഷണിച്ച് കളി തുടങ്ങൂ.', 'किसी को बुलाएँ और खेल शुरू करें।', 'ಯಾರನ್ನಾದರೂ ಆಹ್ವಾನಿಸಿ ಆಟ ಶುರುಮಾಡಿ.'],
    'Play': ['പ്ലേ', 'चलाएँ', 'ಪ್ಲೇ'],
    'Play the family tree of {n}': ['{n}-ന്റെ കുടുംബവൃക്ഷം കാണൂ', '{n} का परिवार वृक्ष देखें', '{n} ಅವರ ವಂಶವೃಕ್ಷ ನೋಡಿ'],
    'See how the family is connected, one by one.': ['കുടുംബബന്ധങ്ങൾ ഓരോന്നായി കാണൂ.', 'देखें परिवार कैसे जुड़ा है, एक-एक करके।', 'ಕುಟುಂಬ ಹೇಗೆ ಜೋಡಿಕೊಂಡಿದೆ ಎಂದು ಒಂದೊಂದಾಗಿ ನೋಡಿ.'],
    'Choose someone else': ['മറ്റൊരാളെ തിരഞ്ഞെടുക്കൂ', 'किसी और को चुनें', 'ಬೇರೆಯವರನ್ನು ಆರಿಸಿ'],
    'Welcome, {n}': ['സ്വാഗതം, {n}', 'स्वागत है, {n}', 'ಸ್ವಾಗತ, {n}'],
    'Welcome to the family': ['കുടുംബത്തിലേക്ക് സ്വാഗതം', 'परिवार में स्वागत है', 'ಕುಟುಂಬಕ್ಕೆ ಸ್ವಾಗತ'],
    'New in the family': ['കുടുംബത്തിൽ പുതിയത്', 'परिवार में नया', 'ಕುಟುಂಬದಲ್ಲಿ ಹೊಸದು'],
    'Since your last visit': ['കഴിഞ്ഞ സന്ദർശനത്തിന് ശേഷം', 'आपकी पिछली विज़िट के बाद', 'ನಿಮ್ಮ ಕಳೆದ ಭೇಟಿಯ ನಂತರ'],
    'This week': ['ഈ ആഴ്ച', 'इस हफ़्ते', 'ಈ ವಾರ'],
    'This month': ['ഈ മാസം', 'इस महीने', 'ಈ ತಿಂಗಳು'],
    'new person': ['പുതിയ ആൾ', 'नया व्यक्ति', 'ಹೊಸ ವ್ಯಕ್ತಿ'],
    'new people': ['പുതിയ ആളുകൾ', 'नए लोग', 'ಹೊಸ ಜನರು'],
    'new family': ['പുതിയ കുടുംബം', 'नया परिवार', 'ಹೊಸ ಕುಟುಂಬ'],
    'new families': ['പുതിയ കുടുംബങ്ങൾ', 'नए परिवार', 'ಹೊಸ ಕುಟುಂಬಗಳು'],
    'new memory': ['പുതിയ ഓർമ്മ', 'नई याद', 'ಹೊಸ ನೆನಪು'],
    'new memories': ['പുതിയ ഓർമ്മകൾ', 'नई यादें', 'ಹೊಸ ನೆನಪುಗಳು'],
    "This week's toppers": ['ഈ ആഴ്ചയിലെ മുൻനിരക്കാർ', 'इस हफ़्ते के टॉपर', 'ಈ ವಾರದ ಟಾಪರ್‌ಗಳು'],
    'Family toppers': ['കുടുംബത്തിലെ മുൻനിരക്കാർ', 'परिवार के टॉपर', 'ಕುಟುಂಬದ ಟಾಪರ್‌ಗಳು'],
    'Top helpers': ['കൂടുതൽ സഹായിച്ചവർ', 'सबसे ज़्यादा मदद करने वाले', 'ಹೆಚ್ಚು ಸಹಾಯ ಮಾಡಿದವರು'],
    'Skip': ['ഒഴിവാക്കൂ', 'छोड़ें', 'ಬಿಟ್ಟುಬಿಡಿ'],
    'Tap for next': ['അടുത്തതിന് തൊടൂ', 'आगे के लिए छुएँ', 'ಮುಂದಿನದಕ್ಕೆ ತಟ್ಟಿ'],
    'Left: back · Right: next · Hold: pause': ['ഇടത്: മുമ്പത്തേത് · വലത്: അടുത്തത് · അമർത്തിപ്പിടിച്ചാൽ നിർത്താം', 'बाएँ: पिछला · दाएँ: अगला · दबाकर रखें: रोकें', 'ಎಡ: ಹಿಂದಿನದು · ಬಲ: ಮುಂದಿನದು · ಒತ್ತಿ ಹಿಡಿದರೆ ನಿಲ್ಲುತ್ತದೆ'],
    'Pick your own name once, so they can greet you.': ['നിങ്ങളുടെ പേര് ഒരിക്കൽ തിരഞ്ഞെടുക്കൂ.', 'एक बार अपना नाम चुनें।', 'ಒಮ್ಮೆ ನಿಮ್ಮ ಹೆಸರನ್ನು ಆರಿಸಿ.']
  };
  if (B()) B().addWords(WORDS);
})();
