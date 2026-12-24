/* RootMap · Pictures for events and polls · Dec 24. Used by index.html (events) and polls.js.
 * One light picture is saved per event or poll (longest side 1280). For an event the person also chooses which part shows on the
 * card (2:1); only that choice is saved, so the whole invitation card can still be opened, and the part can be changed later.
 * window.RMPic = { field, show, thumb, big, art, keep } · data-pix-full="<file id>" opens the whole picture.
 * Without this file events and polls work as before, without pictures. */
(function () {
  'use strict';
  var RATIO = 2, LOCAL = {}, wordsIn = false; // LOCAL: pictures just sent from this phone (Drive needs a moment to make its small copies)
  function B() { return window.RM_BRIDGE; }
  function esc(s) { return B().esc(s); }
  function tr(s) { if (!wordsIn) { wordsIn = true; B().addWords(WORDS); } return B().trText(s); }
  function ok(id) { return /^[\w-]{5,120}$/.test(String(id || '')); }
  function url(id, w) { return LOCAL[id] || 'https://drive.google.com/thumbnail?id=' + id + '&sz=w' + w; }

  /* ------------------------------ showing ------------------------------ */
  /** "c:x:y:w:h" in 1/10000 of the picture. */
  function parse(c) { var m = /^c:(\d{1,5}):(\d{1,5}):(\d{1,5}):(\d{1,5})$/.exec(c || ''); if (!m) return null; var r = { x: m[1] / 1e4, y: m[2] / 1e4, w: m[3] / 1e4, h: m[4] / 1e4 }; return r.w >= 0.05 && r.h >= 0.02 ? r : null; }
  function text(r) { return 'c:' + [r.x, r.y, r.w, r.h].map(function (v) { return Math.round(Math.max(0, Math.min(1, v)) * 1e4); }).join(':'); }
  function place(r) { return 'width:' + (100 / r.w).toFixed(2) + '%;left:' + (-r.x / r.w * 100).toFixed(2) + '%;top:' + (-r.y / r.h * 100).toFixed(2) + '%'; }
  function img(src, style, cls) { return '<img class="' + (cls || '') + '" data-pix src="' + esc(src) + '" alt="" decoding="async" loading="lazy" referrerpolicy="no-referrer" draggable="false"' + (style ? ' style="' + style + '"' : '') + '>'; }
  function frame(src, crop) { var r = parse(crop); return '<span class="pix-w">' + (r ? img(src, place(r), 'pix-c') : img(src, '', 'pix-f')) + '</span>'; }
  /** The chosen part, 2:1. full = a tap opens the whole picture. */
  function show(id, crop, full) {
    if (!ok(id)) return ''; css(); var r = parse(crop), w = full ? 1000 : 640; if (r && r.w < 0.6) w = full ? 1280 : 1000;
    return full ? '<button type="button" class="pix-open" data-pix-full="' + esc(id) + '">' + frame(url(id, w), crop) + '<span class="pix-see">🔍 ' + esc(tr('See the whole picture')) + '</span></button>' : frame(url(id, w), crop);
  }
  function thumb(id) { if (!ok(id)) return ''; css(); return '<button type="button" class="pix-th" data-pix-full="' + esc(id) + '" aria-label="' + esc(tr('See the whole picture')) + '">' + img(url(id, 240)) + '</button>'; }
  function big(id) { if (!ok(id)) return ''; css(); return '<button type="button" class="pix-big" data-pix-full="' + esc(id) + '" aria-label="' + esc(tr('See the whole picture')) + '">' + img(url(id, 1000)) + '</button>'; }

  /** No picture: a small drawing that fits the name of the event. [emoji, two soft colours] */
  var ART = [
    [/wedding|marriage|nikah|nikkah|kalyan|shaadi|shadi|vivah|maduve|reception|വിവാഹ|കല്യാണ|നിക്കാഹ|शादी|विवाह|निकाह|ಮದುವೆ|ವಿವಾಹ|ನಿಕಾಹ್/i, '💍', '#fde7ef,#fbd0df'],
    [/birth ?day|b'?day|പിറന്നാൾ|ജന്മദിന|जन्मदिन|ಹುಟ್ಟುಹಬ್ಬ|ಜನ್ಮದಿನ/i, '🎂', '#fff0dc,#ffdcb8'],
    [/\beid\b|perunnal|ramadan|ramzan|iftar|ifthar|പെരുന്നാൾ|ഈദ്|നോമ്പ്|ഇഫ്താർ|ईद|रमज़ान|इफ़्तार|ಈದ್|ರಂಜಾನ್|ಇಫ್ತಾರ್/i, '🌙', '#e3f4ea,#c4e6d3'],
    [/house ?warming|new (house|home)|gr[ai]ha|ഗൃഹപ്രവേശ|പുതിയ വീട്|गृह ?प्रवेश|ಗೃಹ ?ಪ್ರವೇಶ/i, '🏡', '#e3f4ea,#cfe9c9'],
    [/prayer|\bdua\b|quran|swalat|moulid|pooja|\bpuja\b|പ്രാർത്ഥന|പ്രാർഥന|ദുആ|സ്വലാത്ത്|ഖുർആൻ|മൗലിദ്|प्रार्थना|दुआ|पूजा|ಪ್ರಾರ್ಥನೆ|ದುಆ|ಪೂಜೆ/i, '🤲', '#e6effb,#cfe0f6'],
    [/baby|aqiqah?|naming|കുഞ്ഞ്|അഖീഖ|शिशु|अक़ीक़ा|ಮಗು/i, '👶', '#e6f3fd,#cfe6f8'],
    [/\btrip\b|\btour\b|travel|picnic|beach|journey|യാത്ര|ടൂർ|यात्रा|सैर|ಪ್ರವಾಸ/i, '🚌', '#e0f3f6,#c3e6ec'],
    [/lunch|dinner|breakfast|food|feast|biriyani|biryani|ഭക്ഷണ|സദ്യ|ഊണ്|ബിരിയാണി|दावत|खाना|भोजन|ಊಟ|ಭೋಜನ/i, '🍽️', '#fff0dc,#ffe0bd'],
    [/football|cricket|match|sports|\bgames?\b|കളി|ക്രിക്കറ്റ്|ഫുട്ബോൾ|खेल|ಆಟ/i, '🏏', '#e6f6e3,#cdebc6'],
    [/meet|gather|together|reunion|get-?together|സംഗമ|കൂടിച്ചേ|ഒത്തുചേ|मिलन|ಸಮ್ಮಿಲನ|ಕೂಟ/i, '👨‍👩‍👧‍👦', '#ece8fb,#d9d1f5']];
  function art(title) { tr('Picture'); for (var i = 0; i < ART.length; i++) if (ART[i][0].test(title || '')) return { e: ART[i][1], c: ART[i][2] }; return { e: '🎉', c: '#e8f0fb,#d2e1f6' }; }

  /* ------------------------------ choosing ------------------------------ */
  /** Puts the picture part of a form into el. o = { id, crop, wide }. Returns { value() → {data, crop, remove} , has() }. */
  function field(el, o) {
    css();
    var v = { id: ok(o.id) ? o.id : '', crop: o.crop || '', data: '', removed: false }, busy = 0;
    var src = function () { return v.data || (v.id && !v.removed ? url(v.id, 1000) : ''); };
    function paint(msg) {
      var s = src(), b = function (k, t) { return '<button type="button" class="btn light small" data-pixk="' + k + '">' + esc(tr(t)) + '</button>'; };
      el.innerHTML = '<div class="pix-field no-tr">' + (s ? '<div class="pix-has' + (o.wide ? ' wide' : '') + '"><div class="pix-prev">' + (o.wide ? frame(s, v.crop) : img(s)) + '</div><div class="pix-btns">' + (o.wide ? b('crop', '✂️ Move or zoom') : '') + b('pick', '🔄 Change') + b('del', '✕ Remove') + '</div></div>'
        : '<button type="button" class="pix-add" data-pixk="pick"><span class="pix-ico">🖼️</span><span><b>' + esc(tr('Add a picture')) + '</b><small>' + esc(tr(o.hint || 'If you like')) + '</small></span></button>') +
        '<input type="file" accept="image/*" hidden><div class="error small" role="alert">' + esc(msg ? tr(msg) : '') + '</div></div>';
    }
    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-pixk]'); if (!t) return; var k = t.getAttribute('data-pixk');
      if (k === 'pick') el.querySelector('input[type=file]').click();
      else if (k === 'del') { v.data = ''; v.crop = ''; v.removed = !!v.id; paint(); el.querySelector('[data-pixk]').focus(); }
      else crop(src(), v.crop).then(function (c) { if (c) { v.crop = c; paint(); } });
    });
    el.addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return; var n = ++busy;
      B().shrinkImage(f, 1280, 0.8).then(function (d) {
        if (n !== busy) return; if (!o.wide) { v.data = d; v.removed = false; paint(); return; }
        return crop(d, '').then(function (c) { if (!c) { paint(); return; } v.data = d; v.crop = c; v.removed = false; paint(); });
      }).catch(function () { paint('The photo could not be read. Please choose a JPG or PNG image.'); });
    });
    paint();
    return { value: function () { return { data: v.data, crop: src() ? v.crop : '', remove: v.removed && !v.data ? 1 : 0 }; } };
  }

  /** Move and zoom under a 2:1 window. Works for pictures already in Drive too, because only the position is saved. → "c:…" or null */
  function crop(src, cur) {
    return new Promise(function (done) {
      css(); var im = new Image(); im.referrerPolicy = 'no-referrer'; im.onerror = function () { B().toast(tr('The photo could not be read. Please choose a JPG or PNG image.'), true); done(null); };
      im.onload = function () {
        var A = im.naturalWidth / im.naturalHeight, W0 = Math.min(1, RATIO / A), r = parse(cur), z, cx, cy; // W0 = widest part that still fills the window
        var hOf = function (w) { return w * A / RATIO; };
        if (r) { z = W0 / r.w; cx = r.x + r.w / 2; cy = r.y + r.h / 2; } else { z = 1; cx = 0.5; cy = A < RATIO ? hOf(W0) / 2 + (1 - hOf(W0)) * 0.3 : 0.5; } // people and names are mostly in the upper part
        var ov = document.createElement('div'); ov.className = 'crop-ov pix-ov no-tr';
        ov.innerHTML = '<div class="crop-box" role="dialog" aria-modal="true" aria-label="' + esc(tr('Choose what shows on the card')) + '"><h3>' + esc(tr('Choose what shows on the card')) + '</h3><p class="crop-tip">' + esc(tr('Drag the picture to move it. A tap on the event still opens the whole picture.')) + '</p>' +
          '<div class="pix-stage" tabindex="0"><span class="pix-w">' + img(src, '', 'pix-c') + '</span></div>' +
          '<div class="crop-zoom"><button type="button" class="pix-z" data-z="-1" aria-label="' + esc(tr('Smaller')) + '">－</button><input type="range" min="1" max="4" step="0.01" aria-label="' + esc(tr('Zoom')) + '"><button type="button" class="pix-z" data-z="1" aria-label="' + esc(tr('Bigger')) + '">＋</button></div>' +
          '<div class="crop-acts"><button type="button" class="btn light crop-cancel">' + esc(tr('Cancel')) + '</button><button type="button" class="btn ok pix-ok">✓ ' + esc(tr('Use this picture')) + '</button></div></div>';
        document.body.appendChild(ov);
        var st = ov.querySelector('.pix-stage'), el = st.querySelector('img'), rg = ov.querySelector('input'), back = document.activeElement, pts = {}, last = null;
        function rect() { var w = W0 / z, h = hOf(w); cx = Math.max(w / 2, Math.min(1 - w / 2, cx)); cy = Math.max(h / 2, Math.min(1 - h / 2, cy)); return { x: cx - w / 2, y: cy - h / 2, w: w, h: h }; }
        function draw() { el.style.cssText = place(rect()); rg.value = z; }
        function zoom(n) { z = Math.max(1, Math.min(4, n)); draw(); }
        function move(dx, dy) { var c = rect(); cx -= dx / st.clientWidth * c.w; cy -= dy / st.clientHeight * c.h; draw(); }
        function end(v) { window.removeEventListener('keydown', key, true); ov.remove(); if (back && back.isConnected) back.focus(); done(v); }
        function key(e) {
          if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); end(null); return; }
          var d = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key]; if (d && document.activeElement === st) { e.preventDefault(); move(d[0], d[1]); }
        }
        window.addEventListener('keydown', key, true); ov.close = function () { end(null); };
        var gap = function () { var k = Object.keys(pts); return k.length > 1 ? Math.hypot(pts[k[0]].x - pts[k[1]].x, pts[k[0]].y - pts[k[1]].y) : 0; };
        st.addEventListener('pointerdown', function (e) { try { st.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } pts[e.pointerId] = { x: e.clientX, y: e.clientY }; last = gap(); e.preventDefault(); st.focus({ preventScroll: true }); });
        st.addEventListener('pointermove', function (e) {
          var p = pts[e.pointerId]; if (!p) return; var dx = e.clientX - p.x, dy = e.clientY - p.y; pts[e.pointerId] = { x: e.clientX, y: e.clientY };
          var g = gap(); if (g) { if (last) zoom(z * g / last); last = g; dx /= 2; dy /= 2; } move(dx, dy);
        });
        ['pointerup', 'pointercancel'].forEach(function (k) { st.addEventListener(k, function (e) { delete pts[e.pointerId]; last = gap(); }); });
        st.addEventListener('wheel', function (e) { e.preventDefault(); zoom(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
        rg.oninput = function () { zoom(+rg.value); };
        ov.addEventListener('click', function (e) { var b = e.target.closest('[data-z]'); if (b) zoom(z + b.getAttribute('data-z') * 0.25); else if (e.target.closest('.crop-cancel')) end(null); else if (e.target.closest('.pix-ok')) end(text(rect())); });
        draw(); ov.querySelector('.pix-ok').focus({ preventScroll: true });
      };
      im.src = src;
    });
  }

  /** The whole picture. A tap makes it bigger, so the small letters of an invitation can be read. */
  function full(id) {
    if (!ok(id)) return; css();
    var ov = document.createElement('div'), back = document.activeElement; ov.className = 'crop-ov pix-full no-tr'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', tr('Picture'));
    ov.innerHTML = '<div class="pix-pan">' + img(url(id, 1280)) + '</div><button type="button" class="pix-x" aria-label="' + esc(tr('Close')) + '">✕</button><div class="pix-tip">' + esc(tr('Tap the picture to make it bigger')) + '</div>';
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); ov.close(); } }
    ov.close = function () { window.removeEventListener('keydown', key, true); ov.remove(); if (back && back.isConnected) back.focus({ preventScroll: true }); };
    ov.addEventListener('click', function (e) {
      var i = e.target.closest('img'), p = ov.querySelector('.pix-pan'); if (!i) { ov.close(); return; }
      var b = i.getBoundingClientRect(), fx = (e.clientX - b.left) / b.width, fy = (e.clientY - b.top) / b.height, on = ov.classList.toggle('zoomed');
      if (on) { p.scrollLeft = fx * i.offsetWidth - p.clientWidth / 2; p.scrollTop = fy * i.offsetHeight - p.clientHeight / 2; }
    });
    window.addEventListener('keydown', key, true); document.body.appendChild(ov); ov.querySelector('.pix-x').focus();
  }
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-pix-full]'); if (!t) return; e.preventDefault(); e.stopPropagation(); full(t.getAttribute('data-pix-full'));
  }, true);
  /** Drive needs a few seconds after an upload: try again, then leave the picture out instead of showing a broken one. */
  document.addEventListener('error', function (e) {
    var i = e.target; if (!i || !i.hasAttribute || !i.hasAttribute('data-pix') || /^data:/.test(i.src)) return;
    var n = +(i.getAttribute('data-n') || 0), u = i.src.replace(/&t=\d+$/, ''); i.setAttribute('data-n', n + 1);
    if (n < 3) setTimeout(function () { if (i.isConnected) i.src = u + '&t=' + Date.now(); }, 2500 * (n + 1));
    else { var w = i.closest('.pix-hide, .pix-th, .pix-big, .pix-open'); if (w) w.style.display = 'none'; }
  }, true);

  function css() {
    if (document.getElementById('pixCss')) return;
    var s = document.createElement('style'); s.id = 'pixCss';
    s.textContent = '.pix-w{display:block;position:relative;width:100%;aspect-ratio:2/1;overflow:hidden;background:#e9eef5}.pix-w img{max-width:none!important}.pix-c{position:absolute;height:auto;display:block}.pix-f{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}' +
      '.pix-open,.pix-big,.pix-th{border:0;padding:0;background:#e9eef5;cursor:pointer;font:inherit;overflow:hidden}.pix-open{position:relative;display:block;width:100%;border-radius:14px;margin:4px 0 10px}.pix-see{display:block;padding:9px 12px;font-size:15px;font-weight:600;color:var(--brand);background:#eef2f7}' +
      '.pix-th{flex:none;width:60px;height:60px;border-radius:12px}.pix-th img{display:block;width:100%;height:100%;object-fit:cover;object-position:center 30%}.pix-big{display:block;width:100%;border-radius:14px;margin:6px 0 10px}.pix-big img{display:block;width:100%;max-height:38vh;object-fit:contain}' +
      '.pix-add{display:flex;align-items:center;gap:12px;width:100%;min-height:56px;margin-top:12px;padding:8px 14px;border:1.5px dashed #9db0c6;border-radius:12px;background:#f7fafd;font:inherit;color:inherit;text-align:left;cursor:pointer}.pix-add b,.pix-add small{display:block}.pix-add b{font-size:16px;color:var(--brand)}.pix-add small{font-size:13.5px;color:var(--muted)}.pix-ico{font-size:26px}' +
      '.pix-has{margin-top:12px}.pix-prev{border-radius:12px;overflow:hidden}.pix-has:not(.wide){display:flex;align-items:center;gap:12px}.pix-has:not(.wide) .pix-prev{flex:none;width:84px;height:84px}.pix-has:not(.wide) img{width:100%;height:100%;object-fit:cover;object-position:center 30%}.pix-btns{display:flex;flex-wrap:wrap;gap:8px}.wide .pix-btns{margin-top:8px}.pix-btns .btn{min-height:44px;margin:0}.wide .pix-btns .btn{flex:1 1 auto;padding:8px 6px}' +
      '.pix-stage{border-radius:12px;overflow:hidden;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none}.pix-stage img{pointer-events:none}.pix-ov .crop-box{width:min(520px,100%)}.pix-ov .crop-tip{font-size:14.5px}.pix-z{flex:none;width:44px;height:44px;border:0;border-radius:50%;background:#eef2f7;color:var(--brand);font-size:20px;font-weight:700;cursor:pointer}.pix-ov .crop-acts .btn{min-height:48px;flex:1 1 auto}' +
      '.pix-full{padding:0!important;background:rgba(8,12,20,.94)!important}.pix-pan{width:100%;height:100%;overflow:auto;display:flex}.pix-pan img{margin:auto;max-width:100%;max-height:100%;object-fit:contain;cursor:zoom-in}.zoomed .pix-pan img{max-width:none;max-height:none;width:240%;cursor:zoom-out}@media(min-width:760px){.zoomed .pix-pan img{width:150%}}' +
      '.pix-x{position:absolute;top:calc(10px + env(safe-area-inset-top));right:12px;width:48px;height:48px;border:0;border-radius:50%;background:#fff;color:#1c2430;font-size:20px;font-weight:700;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.4)}.pix-tip{position:absolute;left:0;right:0;bottom:calc(14px + env(safe-area-inset-bottom));text-align:center;color:#fff;font-size:15px;pointer-events:none;text-shadow:0 1px 4px #000}.zoomed .pix-tip{display:none}';
    document.head.appendChild(s);
  }

  // English: [Malayalam, Hindi, Kannada]
  var WORDS = {
    '📅 Upcoming events': ['📅 വരുന്ന പരിപാടികൾ', '📅 आने वाले कार्यक्रम', '📅 ಮುಂಬರುವ ಕಾರ್ಯಕ್ರಮಗಳು'],
    'Add a picture': ['ചിത്രം ചേർക്കൂ', 'तस्वीर जोड़ें', 'ಚಿತ್ರ ಸೇರಿಸಿ'], 'If you like': ['വേണമെങ്കിൽ', 'अगर चाहें', 'ಬೇಕಿದ್ದರೆ'], 'Picture': ['ചിത്രം', 'तस्वीर', 'ಚಿತ್ರ'],
    'Invitation card or a photo, if you like': ['ക്ഷണക്കത്തോ ഫോട്ടോയോ, വേണമെങ്കിൽ', 'निमंत्रण पत्र या फ़ोटो, अगर चाहें', 'ಆಹ್ವಾನ ಪತ್ರಿಕೆ ಅಥವಾ ಫೋಟೋ, ಬೇಕಿದ್ದರೆ'],
    '✂️ Move or zoom': ['✂️ നീക്കൂ / വലുതാക്കൂ', '✂️ खिसकाएँ या ज़ूम करें', '✂️ ಸರಿಸಿ / ದೊಡ್ಡದಾಗಿಸಿ'], '🔄 Change': ['🔄 മാറ്റൂ', '🔄 बदलें', '🔄 ಬದಲಿಸಿ'], '✕ Remove': ['✕ നീക്കം ചെയ്യൂ', '✕ हटाएँ', '✕ ತೆಗೆಯಿರಿ'],
    'Choose what shows on the card': ['കാർഡിൽ കാണേണ്ട ഭാഗം തിരഞ്ഞെടുക്കൂ', 'कार्ड पर क्या दिखे, चुनें', 'ಕಾರ್ಡ್‌ನಲ್ಲಿ ಕಾಣುವ ಭಾಗ ಆರಿಸಿ'],
    'Drag the picture to move it. A tap on the event still opens the whole picture.': ['ചിത്രം വിരൽ കൊണ്ട് നീക്കൂ. പരിപാടി തുറന്നാൽ മുഴുവൻ ചിത്രവും കാണാം.', 'तस्वीर को उँगली से खिसकाएँ। कार्यक्रम खोलने पर पूरी तस्वीर दिखेगी।', 'ಚಿತ್ರವನ್ನು ಬೆರಳಿನಿಂದ ಸರಿಸಿ. ಕಾರ್ಯಕ್ರಮ ತೆರೆದರೆ ಪೂರ್ತಿ ಚಿತ್ರ ಕಾಣುತ್ತದೆ.'],
    'Smaller': ['ചെറുതാക്കൂ', 'छोटा', 'ಚಿಕ್ಕದು'], 'Bigger': ['വലുതാക്കൂ', 'बड़ा', 'ದೊಡ್ಡದು'], 'Zoom': ['സൂം', 'ज़ूम', 'ಜೂಮ್'], 'Cancel': ['റദ്ദാക്കുക', 'रद्द करें', 'ರದ್ದುಮಾಡಿ'], 'Close': ['അടയ്ക്കുക', 'बंद करें', 'ಮುಚ್ಚಿ'],
    'Use this picture': ['ഈ ചിത്രം മതി', 'यही तस्वीर लगाएँ', 'ಈ ಚಿತ್ರ ಬಳಸಿ'], 'See the whole picture': ['മുഴുവൻ ചിത്രം കാണൂ', 'पूरी तस्वीर देखें', 'ಪೂರ್ತಿ ಚಿತ್ರ ನೋಡಿ'], 'Tap the picture to make it bigger': ['വലുതാക്കാൻ ചിത്രത്തിൽ തൊടൂ', 'बड़ा करने के लिए तस्वीर पर टैप करें', 'ದೊಡ್ಡದಾಗಿಸಲು ಚಿತ್ರ ಮುಟ್ಟಿ'],
    'The photo could not be read. Please choose a JPG or PNG image.': ['ഫോട്ടോ തുറക്കാനായില്ല. ഒരു JPG അല്ലെങ്കിൽ PNG ചിത്രം തിരഞ്ഞെടുക്കൂ.', 'फ़ोटो नहीं खुली। कृपया JPG या PNG तस्वीर चुनें।', 'ಫೋಟೋ ತೆರೆಯಲಿಲ್ಲ. JPG ಅಥವಾ PNG ಚಿತ್ರ ಆರಿಸಿ.'],
    'Saved, but without the picture. The admin has to update the Apps Script first.': ['സേവ് ചെയ്തു, പക്ഷേ ചിത്രം ഇല്ല. അഡ്മിൻ ആദ്യം Apps Script പുതുക്കണം.', 'सेव हो गया, पर तस्वीर के बिना। पहले एडमिन को Apps Script अपडेट करना होगा।', 'ಉಳಿಸಲಾಗಿದೆ, ಆದರೆ ಚಿತ್ರವಿಲ್ಲ. ಮೊದಲು ಅಡ್ಮಿನ್ Apps Script ನವೀಕರಿಸಬೇಕು.']
  };
  /** After saving: r = the answer. Shows this phone's own copy at once; says so when the old script dropped the picture. */
  function keep(id, data) { if (!data) return; if (ok(id)) LOCAL[id] = data; else setTimeout(function () { B().toast(tr('Saved, but without the picture. The admin has to update the Apps Script first.'), true); }, 300); }
  window.RMPic = { field: field, show: show, thumb: thumb, big: big, art: art, keep: keep, ok: ok, tr: tr };
})();
