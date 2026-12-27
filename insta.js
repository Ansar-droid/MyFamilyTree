/* RootMap · Post on Instagram · RM_INSTA · Dec 26
 * A memory, a birthday card or an invitation as a picture with @rootm_ap on it, and a ready caption that tags RootMap.
 * Instagram lets no website publish on a personal account: on a phone the picture is handed to the Instagram app, the caption is copied for pasting;
 * on a computer the picture is saved and instagram.com opens. The person always taps Share in Instagram.
 * Never puts a RootMap link in the post: Instagram is public and the family tree is not meant for strangers. Memories for a group or close family are refused.
 * window.RMInsta: logo(), open({ m: memory id }) / open({ canvas, name, text }) / open({ invite: 1 }). Works through window.RM_BRIDGE; without this file no button is shown.
 */
(function () {
  'use strict';
  var TAG = 'rootm_ap', HASH = '#RootMap #FamilyTree #FamilyMemories', W = 1080, H = 1350, X = null;
  var FONT = '"Noto Sans Malayalam","Noto Sans Devanagari","Noto Sans Kannada",system-ui,sans-serif';
  var B = function () { return window.RM_BRIDGE; };
  function $(s) { return document.querySelector(s); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function logo() { css(); return '<span class="ig-lg" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg></span>'; }
  function phone() { var u = navigator.userAgent; return /Android|iPhone|iPad|Mobile/i.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1); } // an iPad calls itself a Mac
  /** Can this browser hand a picture to another app? */
  function hands(f) { try { return phone() && !!navigator.share && !!navigator.canShare && navigator.canShare({ files: [f] }); } catch (e) { return false; } }

  /* ------------------------------ the picture ------------------------------ */
  function wrap(g, t, max) { var l = [], cur = ''; t.split(/\s+/).forEach(function (w) { var n = cur ? cur + ' ' + w : w; if (cur && g.measureText(n).width > max) { l.push(cur); cur = w; } else cur = n; }); if (cur) l.push(cur); return l; }
  function text(g, t, y0, y1, size, weight, max, lines) { // in the middle between y0 and y1, as large as it fits
    var l, z = size; do { g.font = weight + ' ' + z + 'px ' + FONT; l = wrap(g, t, max); z -= 4; } while ((l.length * z * 1.45 > y1 - y0 || l.length > lines) && z > 34);
    if (l.length > lines) { l = l.slice(0, lines); l[lines - 1] += ' …'; }
    var h = (z + 4) * 1.42, y = (y0 + y1) / 2 - (l.length - 1) * h / 2 + z * 0.35; l.forEach(function (q, i) { g.fillText(q, W / 2, y + i * h); });
  }
  function ground(g) { var gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#0b3d2e'); gr.addColorStop(1, '#17805a'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; }
  function foot(g) {
    g.fillStyle = 'rgba(6,34,26,.94)'; g.fillRect(0, H - 120, W, 120); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '800 44px system-ui,sans-serif'; g.fillText('🌳 RootMap', 48, H - 45);
    g.textAlign = 'right'; g.fillStyle = '#ffd84d'; g.font = '700 42px system-ui,sans-serif'; g.fillText('@' + TAG, W - 48, H - 45); g.textAlign = 'center';
  }
  function canvas() { var c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
  function photoPic(img) { // the whole photo, nobody is cut off; the space beside it is the same photo, soft and dark
    var c = canvas(), g = c.getContext('2d'), h = H - 120, s = document.createElement('canvas'); ground(g);
    s.width = 27; s.height = 31; var k = Math.max(27 / img.width, 31 / img.height); s.getContext('2d').drawImage(img, (27 - img.width * k) / 2, (31 - img.height * k) / 2, img.width * k, img.height * k);
    g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, W, h);
    k = Math.min(W / img.width, h / img.height); g.drawImage(img, (W - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k); foot(g); return c;
  }
  function wordsPic(t) { var c = canvas(), g = c.getContext('2d'); ground(g); g.fillStyle = 'rgba(255,216,77,.9)'; g.font = '800 260px Georgia,serif'; g.fillText('“', W / 2, 330); g.fillStyle = '#fff'; text(g, t, 330, H - 200, 76, 600, 900, 10); foot(g); return c; }
  function invitePic() {
    var c = canvas(), g = c.getContext('2d'); ground(g); g.font = '230px sans-serif'; g.fillText('🌳', W / 2, 330); g.fillStyle = '#fff';
    text(g, tr('Our family tree is on RootMap!'), 370, 650, 92, 800, 960, 3);
    ['🔍 ' + tr('Find your name'), '👨‍👩‍👧 ' + tr('See your family'), '📷 ' + tr('Add your photo')].forEach(function (q, i) { var y = 690 + i * 120; g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(110, y, 860, 100); g.fillStyle = '#fff'; text(g, q, y, y + 100, 50, 600, 820, 1); });
    g.fillStyle = '#ffd84d'; text(g, tr('Are you family? Message me for the link.'), 1070, 1210, 54, 700, 960, 2); foot(g); return c;
  }

  /* ------------------------------ the sheet ------------------------------ */
  function words(t) { return (t ? String(t).trim() + '\n\n' : '') + '🌳 @' + TAG + '\n' + HASH; }
  function open(o) {
    css(); var m = o.m ? B().S.memById[o.m] : null; if (o.m && (!m || (m.audience && m.audience !== 'all'))) { B().toast(tr('This memory is only for the family.'), true); return; }
    var x = X = { o: o, f: null, name: o.name || 'rootmap.jpg' };
    var cap = words(o.invite ? tr('Our family tree is on RootMap!') + ' ' + tr('Are you family? Message me for the link.') : m ? m.caption : o.text), can = hands(new File([new Uint8Array(1)], 'x.jpg', { type: 'image/jpeg' }));
    var step = function (n, t) { return '<li><i>' + n + '</i><span>' + esc(tr(t)) + '</span></li>'; };
    B().openSheet('<div class="ig no-tr" id="igBox"><h2>' + logo() + ' ' + esc(tr('Post on Instagram')) + '</h2><div class="ig-pic" id="igPic"><span class="muted">' + esc(tr('Making the picture…')) + '</span></div>' +
      '<label>' + esc(tr('Caption')) + '<textarea id="igCap" rows="6" maxlength="2000">' + esc(cap) + '</textarea></label>' +
      (o.invite ? '' : '<p class="warnbox">👀 ' + esc(tr('Everybody can see Instagram. Ask the people in the photo first, and the parents of children.')) + '</p>') +
      (can ? '<button type="button" class="btn ig-go" data-ig="go" disabled>' + esc(tr('Copy caption and open Instagram')) + '</button><ol>' + step(1, 'Choose Instagram in the list.') + step(2, 'Hold your finger on the caption box and tap Paste.') :
        '<div class="ig-b"><button type="button" class="btn ig-go" data-ig="save" disabled>⬇️ ' + esc(tr('Save the picture')) + '</button><button type="button" class="btn light" data-ig="copy">' + esc(tr('Copy caption')) + '</button></div><a class="btn light ig-web" href="https://www.instagram.com/" target="_blank" rel="noopener">' + esc(tr('Open Instagram')) + ' ›</a><ol>' + step(1, 'Save the picture and copy the caption.') + step(2, 'In Instagram, make a new post with this picture and paste the caption.')) +
      '<li><i>3</i><span>' + esc(tr('Tap "Tag people" and type:')) + ' <b>' + TAG + '</b></span></li></ol>' + (can ? '<button type="button" class="link" data-ig="save">⬇️ ' + esc(tr('Save the picture')) + '</button>' : '') + '</div>');
    $('#sheetContent').onclick = null;
    var done = function (c) {
      if (X !== x || !$('#igPic')) return; c.setAttribute('role', 'img'); c.setAttribute('aria-label', tr('Picture for Instagram')); $('#igPic').innerHTML = ''; $('#igPic').appendChild(c);
      c.toBlob(function (b) { x.f = new File([b], x.name, { type: 'image/jpeg' }); Array.prototype.forEach.call(document.querySelectorAll('#igBox [data-ig]'), function (e) { e.disabled = false; }); }, 'image/jpeg', 0.92);
    };
    if (o.canvas) { var c = canvas(); c.getContext('2d').drawImage(o.canvas, 0, 0, W, H); done(c); return; }
    if (o.invite) { done(invitePic()); return; }
    var plain = function () { done(wordsPic(String(m.caption || '').trim() || tr('A family memory'))); }, lost = function () { if (X === x && $('#igPic')) $('#igPic').innerHTML = '<span class="error">' + esc(tr('The photo could not be loaded. Please try again.')) + '</span>'; };
    if (!(m.photo_url || m.thumb_url)) { plain(); return; }
    B().api('shareImage', { kind: 'm', id: o.m }).then(function (r) { if (!r || !r.b64) { lost(); return; } var i = new Image(); i.onload = function () { done(photoPic(i)); }; i.onerror = lost; i.src = 'data:' + (r.mime || 'image/jpeg') + ';base64,' + r.b64; }).catch(lost);
  }
  function copy(ok) { var t = $('#igCap'), v = t.value; if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(v).then(function () { if (ok) B().toast(tr('Caption copied')); }, function () { t.focus(); t.select(); }); t.focus(); t.select(); try { document.execCommand('copy'); if (ok) B().toast(tr('Caption copied')); } catch (e) { /* the text is selected */ } }
  function save() { var a = document.createElement('a'); a.href = URL.createObjectURL(X.f); a.download = X.f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 9000); B().toast(tr('Picture saved')); }
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-ig],[data-ig-m],[data-ig-invite]'); if (!t) return; e.preventDefault(); e.stopPropagation();
    if (t.hasAttribute('data-ig-m')) { open({ m: t.getAttribute('data-ig-m') }); return; } if (t.hasAttribute('data-ig-invite')) { open({ invite: 1 }); return; }
    var k = t.getAttribute('data-ig'); if (k === 'copy') { copy(true); return; } if (!X || !X.f) return; if (k === 'save') { save(); return; }
    copy(true); navigator.share({ files: [X.f] }).catch(function (er) { if (er && er.name !== 'AbortError') save(); }); // only the picture: with a text some phones do not offer Instagram
  }, true);

  function css() {
    if ($('#igCss')) return; if (B() && B().addWords) B().addWords(WORDS);
    var s = document.createElement('style'); s.id = 'igCss';
    s.textContent = '.igf-h{display:flex;align-items:center;gap:10px;margin:0 40px 8px 0}.igf-h h2{margin:0;font-size:20px;line-height:1.2}.igf-h small{color:#51606f;font-size:14px}.igf-h svg,.igf-c svg{width:36px;height:36px;flex:none}.igf-f{position:relative;height:min(48vh,440px);min-height:220px;overflow:hidden auto;border:1px solid var(--line);border-radius:14px;background:#fff}.igf-f iframe{position:relative;display:block;width:100%;height:560px;border:0}.igf-f .spin{position:absolute;left:50%;top:90px;margin-left:-14px}.igf-f.on .spin{display:none}.igf p{margin:10px 0 8px;font-size:15.5px}.igf-go{display:flex;align-items:center;justify-content:center;min-height:52px;font-size:17px;width:100%;box-sizing:border-box;text-decoration:none;margin:0;background:#c13584;border-color:#c13584}.igf-d{border:1px solid var(--line);border-radius:14px;background:#fff;padding:12px;margin:8px 0;text-align:left}.igf-d .igf-h{margin:0 0 8px}.igf-d h2{font-size:17px}.igf-i{position:relative;container-type:inline-size;border-radius:10px;overflow:hidden;min-height:300px;background:#fafafa}.igf-i iframe{position:relative;height:470px;height:calc(210px + min(67cqw,362px))}.igf-i .spin{position:absolute;left:50%;top:120px;margin-left:-14px}.igf-i.on .spin{display:none}.igf-d .igf-go,.igf .igf-go{background:#c13584;border-color:#c13584}.igf-d>.btn{display:flex;align-items:center;justify-content:center;min-height:48px;margin:10px 0 0;width:100%;box-sizing:border-box;text-decoration:none}.igf-d{color:#1c2430}.rf:has(.igf-d){background:#fff;border:1px solid var(--line);color:#1c2430}.rf:has(.igf-d):before,.rf:has(.igf-d):after{display:none}.rf:has(.igf-d) .rf-x{color:#51606f;background:none}.rf .igf-d{border:0;padding:0;margin:0}.rf .igf-h{margin-right:36px}.igf-l{display:flex;justify-content:space-between;align-items:center;min-height:48px}.igf-l .link{min-height:46px}.igf-c{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;border:1px solid var(--line);border-radius:14px;background:#fff;font:inherit;color:inherit;text-align:left;padding:10px 14px;margin:8px 0;cursor:pointer}.igf-c span{flex:1;min-width:0}.igf-c b,.igf-c small{display:block}.igf-c small{color:#51606f;font-size:14px}.igf-c i{font-style:normal;font-size:22px;color:#c13584}.ig-lg{flex:none;display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9px;vertical-align:middle;background:radial-gradient(circle at 30% 107%,#fdf497 0,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285aeb 90%)}.ig-lg svg{width:19px;height:19px;fill:#fff}.ig h2{margin:0 36px 10px 0}.ig-pic{display:flex;align-items:center;justify-content:center;min-height:120px;margin-bottom:10px}.ig-pic canvas{display:block;width:min(100%,300px);height:auto;border-radius:12px}.ig textarea{width:100%;font-size:16px}' +
      '.ig .btn{display:flex;align-items:center;justify-content:center;width:100%;min-height:50px;margin:8px 0 0;text-align:center;line-height:1.25;text-decoration:none}.ig .ig-go{background:#b3186d;color:#fff;font-size:17px}.ig .ig-go:disabled{opacity:.55}.ig ol{list-style:none;margin:12px 0 0;padding:0}.ig li{display:flex;gap:10px;align-items:flex-start;padding:7px 0;font-size:15.5px;line-height:1.4}.ig li i{flex:none;width:26px;height:26px;border-radius:50%;background:#fbe3ef;color:#8a1254;font:700 15px/26px system-ui,sans-serif;text-align:center}.ig li b{user-select:all}.ig .link{min-height:44px}.ig-btn{display:flex!important;align-items:center;justify-content:center;gap:8px}';
    document.head.appendChild(s);
  }
  /* Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var WORDS = {
    'RootMap on Instagram': ['Instagram-ൽ RootMap', 'Instagram पर RootMap', 'Instagram ನಲ್ಲಿ RootMap'], 'Follow us': ['ഫോളോ ചെയ്യൂ', 'हमें फ़ॉलो करें', 'ನಮ್ಮನ್ನು ಫಾಲೋ ಮಾಡಿ'], 'Follow us for new pictures, tips and family stories.': ['പുതിയ ചിത്രങ്ങൾക്കും കുടുംബ കഥകൾക്കും ഞങ്ങളെ ഫോളോ ചെയ്യൂ.', 'नई तस्वीरों और परिवार की कहानियों के लिए हमें फ़ॉलो करें।', 'ಹೊಸ ಚಿತ್ರಗಳು ಮತ್ತು ಕುಟುಂಬದ ಕಥೆಗಳಿಗಾಗಿ ನಮ್ಮನ್ನು ಫಾಲೋ ಮಾಡಿ.'],
    'I already follow': ['ഞാൻ ഫോളോ ചെയ്യുന്നുണ്ട്', 'मैं पहले से फ़ॉलो करता/करती हूँ', 'ನಾನು ಈಗಾಗಲೇ ಫಾಲೋ ಮಾಡುತ್ತಿದ್ದೇನೆ'], 'Thank you for following!': ['ഫോളോ ചെയ്തതിന് നന്ദി!', 'फ़ॉलो करने के लिए धन्यवाद!', 'ಫಾಲೋ ಮಾಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ!'], 'See the newest pictures and follow us': ['പുതിയ ചിത്രങ്ങൾ കാണൂ, ഫോളോ ചെയ്യൂ', 'नई तस्वीरें देखें और फ़ॉलो करें', 'ಹೊಸ ಚಿತ್ರಗಳನ್ನು ನೋಡಿ, ಫಾಲೋ ಮಾಡಿ'], 'RootMap is on Instagram': ['RootMap Instagram-ൽ ഉണ്ട്', 'RootMap Instagram पर है', 'RootMap Instagram ನಲ್ಲಿದೆ'], 'See the posts': ['പോസ്റ്റുകൾ കാണൂ', 'पोस्ट देखें', 'ಪೋಸ್ಟ್ ನೋಡಿ'],
    'You can play your roots': ['നിങ്ങളുടെ വേരുകൾ കാണാം', 'आप अपनी जड़ें देख सकते हैं', 'ನಿಮ್ಮ ಬೇರುಗಳನ್ನು ನೋಡಬಹುದು'], 'You, your parents, grandparents and so on': ['നിങ്ങൾ, മാതാപിതാക്കൾ, മുത്തച്ഛന്മാർ', 'आप, माता-पिता, दादा-दादी और आगे', 'ನೀವು, ತಂದೆ-ತಾಯಿ, ಅಜ್ಜ-ಅಜ್ಜಿ'],
    'Post on Instagram': ['ഇൻസ്റ്റാഗ്രാമിൽ പോസ്റ്റ് ചെയ്യൂ', 'इंस्टाग्राम पर पोस्ट करें', 'ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್‌ನಲ್ಲಿ ಪೋಸ್ಟ್ ಮಾಡಿ'],
    'With the tag of RootMap': ['RootMap-നെ ടാഗ് ചെയ്ത്', 'RootMap के टैग के साथ', 'RootMap ಟ್ಯಾಗ್ ಜೊತೆಗೆ'],
    'Making the picture…': ['ചിത്രം തയ്യാറാക്കുന്നു…', 'तस्वीर बन रही है…', 'ಚಿತ್ರ ಸಿದ್ಧವಾಗುತ್ತಿದೆ…'],
    'Picture for Instagram': ['ഇൻസ്റ്റാഗ്രാമിനുള്ള ചിത്രം', 'इंस्टाग्राम के लिए तस्वीर', 'ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್‌ಗಾಗಿ ಚಿತ್ರ'],
    'Caption': ['അടിക്കുറിപ്പ്', 'कैप्शन', 'ಶೀರ್ಷಿಕೆ'],
    'Everybody can see Instagram. Ask the people in the photo first, and the parents of children.': ['ഇൻസ്റ്റാഗ്രാം എല്ലാവർക്കും കാണാം. ഫോട്ടോയിലുള്ളവരോടും കുട്ടികളുടെ മാതാപിതാക്കളോടും ആദ്യം ചോദിക്കൂ.', 'इंस्टाग्राम सब देख सकते हैं। पहले फ़ोटो वाले लोगों से और बच्चों के माता-पिता से पूछें।', 'ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್ ಅನ್ನು ಎಲ್ಲರೂ ನೋಡಬಹುದು. ಮೊದಲು ಫೋಟೋದಲ್ಲಿರುವವರನ್ನು ಮತ್ತು ಮಕ್ಕಳ ಪೋಷಕರನ್ನು ಕೇಳಿ.'],
    'Copy caption and open Instagram': ['അടിക്കുറിപ്പ് കോപ്പി ചെയ്ത് ഇൻസ്റ്റാഗ്രാം തുറക്കൂ', 'कैप्शन कॉपी करें और इंस्टाग्राम खोलें', 'ಶೀರ್ಷಿಕೆ ನಕಲಿಸಿ ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್ ತೆರೆಯಿರಿ'],
    'Choose Instagram in the list.': ['ലിസ്റ്റിൽ നിന്ന് ഇൻസ്റ്റാഗ്രാം തിരഞ്ഞെടുക്കൂ.', 'सूची में इंस्टाग्राम चुनें।', 'ಪಟ್ಟಿಯಲ್ಲಿ ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್ ಆಯ್ಕೆಮಾಡಿ.'],
    'Hold your finger on the caption box and tap Paste.': ['അടിക്കുറിപ്പ് എഴുതുന്ന സ്ഥലത്ത് അമർത്തിപ്പിടിച്ച് പേസ്റ്റ് ചെയ്യൂ.', 'कैप्शन की जगह पर उँगली दबाकर रखें और पेस्ट करें।', 'ಶೀರ್ಷಿಕೆ ಬರೆಯುವ ಜಾಗವನ್ನು ಒತ್ತಿ ಹಿಡಿದು ಪೇಸ್ಟ್ ಮಾಡಿ.'],
    'Tap "Tag people" and type:': ['ആളുകളെ ടാഗ് ചെയ്യാനുള്ള ഭാഗത്ത് തൊട്ട് ടൈപ്പ് ചെയ്യൂ:', 'लोगों को टैग करने वाला विकल्प छुएँ और लिखें:', 'ಜನರನ್ನು ಟ್ಯಾಗ್ ಮಾಡುವ ಆಯ್ಕೆಯನ್ನು ಒತ್ತಿ ಟೈಪ್ ಮಾಡಿ:'],
    'Save the picture': ['ചിത്രം സേവ് ചെയ്യൂ', 'तस्वीर सेव करें', 'ಚಿತ್ರ ಉಳಿಸಿ'], 'Copy caption': ['അടിക്കുറിപ്പ് കോപ്പി ചെയ്യൂ', 'कैप्शन कॉपी करें', 'ಶೀರ್ಷಿಕೆ ನಕಲಿಸಿ'], 'Open Instagram': ['ഇൻസ്റ്റാഗ്രാം തുറക്കൂ', 'इंस्टाग्राम खोलें', 'ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್ ತೆರೆಯಿರಿ'],
    'Save the picture and copy the caption.': ['ചിത്രം സേവ് ചെയ്ത് അടിക്കുറിപ്പ് കോപ്പി ചെയ്യൂ.', 'तस्वीर सेव करें और कैप्शन कॉपी करें।', 'ಚಿತ್ರ ಉಳಿಸಿ ಶೀರ್ಷಿಕೆ ನಕಲಿಸಿ.'],
    'In Instagram, make a new post with this picture and paste the caption.': ['ഇൻസ്റ്റാഗ്രാമിൽ ഈ ചിത്രം വെച്ച് പുതിയ പോസ്റ്റ് ഉണ്ടാക്കി അടിക്കുറിപ്പ് പേസ്റ്റ് ചെയ്യൂ.', 'इंस्टाग्राम में इस तस्वीर से नई पोस्ट बनाएँ और कैप्शन पेस्ट करें।', 'ಇನ್‌ಸ್ಟಾಗ್ರಾಮ್‌ನಲ್ಲಿ ಈ ಚಿತ್ರದಿಂದ ಹೊಸ ಪೋಸ್ಟ್ ಮಾಡಿ ಶೀರ್ಷಿಕೆ ಪೇಸ್ಟ್ ಮಾಡಿ.'],
    'Caption copied': ['അടിക്കുറിപ്പ് കോപ്പി ചെയ്തു', 'कैप्शन कॉपी हो गया', 'ಶೀರ್ಷಿಕೆ ನಕಲಾಗಿದೆ'], 'Picture saved': ['ചിത്രം സേവ് ചെയ്തു', 'तस्वीर सेव हो गई', 'ಚಿತ್ರ ಉಳಿಸಲಾಗಿದೆ'],
    'This memory is only for the family.': ['ഈ ഓർമ്മ കുടുംബത്തിന് മാത്രം.', 'यह याद सिर्फ़ परिवार के लिए है।', 'ಈ ನೆನಪು ಕುಟುಂಬಕ್ಕೆ ಮಾತ್ರ.'],
    'The photo could not be loaded. Please try again.': ['ഫോട്ടോ ലോഡ് ആയില്ല. വീണ്ടും ശ്രമിക്കൂ.', 'फ़ोटो लोड नहीं हुई। फिर कोशिश करें।', 'ಫೋಟೋ ಲೋಡ್ ಆಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'],
    'Our family tree is on RootMap!': ['നമ്മുടെ കുടുംബവൃക്ഷം RootMap-ൽ ഉണ്ട്!', 'हमारा परिवार वृक्ष RootMap पर है!', 'ನಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷ RootMap ನಲ್ಲಿದೆ!'],
    'Find your name': ['നിങ്ങളുടെ പേര് കണ്ടെത്തൂ', 'अपना नाम ढूँढें', 'ನಿಮ್ಮ ಹೆಸರು ಹುಡುಕಿ'], 'See your family': ['കുടുംബത്തെ കാണൂ', 'अपना परिवार देखें', 'ಕುಟುಂಬವನ್ನು ನೋಡಿ'], 'Add your photo': ['ഫോട്ടോ ചേർക്കൂ', 'अपनी फ़ोटो जोड़ें', 'ಫೋಟೋ ಸೇರಿಸಿ'],
    'Are you family? Message me for the link.': ['നമ്മുടെ കുടുംബമാണോ? ലിങ്കിന് എനിക്ക് മെസേജ് അയയ്ക്കൂ.', 'क्या आप हमारे परिवार से हैं? लिंक के लिए मुझे मैसेज करें।', 'ನೀವು ನಮ್ಮ ಕುಟುಂಬದವರೇ? ಲಿಂಕ್‌ಗಾಗಿ ನನಗೆ ಸಂದೇಶ ಕಳುಹಿಸಿ.']
  };
  /* ------------------------------ RM_IGFEED (Ansar, 27 Dec): the newest posts of RootMap in a pop-up card, and "Follow us" ------------------------------
   * The posts come from Instagram's own profile embed (instagram.com/<name>/embed/): the six newest, by itself, no key and no copying. The page must be public with "Embeds" switched on.
   * Instagram is contacted only when the card opens. A website cannot see who follows: a tap on Follow or "I already follow" ends the question on this phone. */
  var KF = 'rm_ig_f_v1', DAY = 864e5, page = 'https://www.instagram.com/' + TAG + '/', T0 = Date.now(), calm = 0;
  function mem() { try { return JSON.parse(localStorage.getItem(KF) || '{}') || {}; } catch (e) { return { ok: 1 }; } }
  function keep(o) { try { localStorage.setItem(KF, JSON.stringify(o)); } catch (e) { /* private mode */ } }
  function followed() { return !!mem().ok; }
  function feed() {
    css(); var m = mem(); m.n = (m.n || 0) + 1; m.at = Date.now(); keep(m); if (B().navAs) B().navAs('igfeed', feed);
    B().openSheet('<div class="no-tr igf"><div class="igf-h">' + logo() + '<div><h2>' + esc(tr('RootMap on Instagram')) + '</h2><small>@' + TAG + '</small></div></div><div class="igf-f"><div class="spin"></div><iframe src="' + page + 'embed/" title="' + esc(tr('RootMap on Instagram')) + '" scrolling="no" referrerpolicy="no-referrer"></iframe></div>' +
      '<p>' + esc(tr('Follow us for new pictures, tips and family stories.')) + '</p><a class="btn ok igf-go" href="' + page + '" target="_blank" rel="noopener" data-ig-ok>' + esc(tr('Follow us')) + ' ›</a><div class="igf-l">' + (followed() ? '<span>✓ ' + esc(tr('Thank you for following!')) + '</span>' : '<button type="button" class="link" data-ig-ok="1">✓ ' + esc(tr('I already follow')) + '</button>') + '<button type="button" class="link" data-close>' + esc(tr('Later')) + '</button></div></div>');
    var c = document.getElementById('sheetContent'); if (c) c.onclick = null; var f = document.querySelector('.igf iframe'); if (f) f.onload = function () { f.parentNode.classList.add('on'); };
  }
  /** RM_IGDIRECT: the card on Home and between the posts shows the newest posts itself. The frame loads only when somebody scrolls near it. */
  function box() {
    if (!B()) return ''; css(); var t = esc(tr('RootMap on Instagram'));
    return '<div class="igf-d no-tr"><div class="igf-h">' + logo() + '<div><h2>' + t + '</h2><small>@' + TAG + '</small></div></div><div class="igframe igf-i"><div class="spin"></div><iframe src="' + page + 'embed/" title="' + t + '" loading="lazy" scrolling="no" referrerpolicy="no-referrer"></iframe></div>' +
      '<a class="btn ' + (followed() ? 'light' : 'ok igf-go') + '" href="' + page + '" target="_blank" rel="noopener" data-ig-ok>' + esc(tr(followed() ? 'Open Instagram' : 'Follow us')) + ' ›</a></div>';
  }
  function homeHtml() { return box(); }
  document.addEventListener('load', function (e) { var p = e.target.parentNode; if (p && p.classList && p.classList.contains('igf-i')) p.classList.add('on'); }, true);
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-ig-feed],[data-ig-ok],[data-ig-roots],a[data-follow=ig]'); if (!t) return;
    if (t.hasAttribute('data-ig-ok') || t.hasAttribute('data-follow')) { var m = mem(); m.ok = 1; keep(m); if (t.getAttribute('data-ig-ok') === '1') { e.preventDefault(); B().closeSheet(); B().toast(tr('Thank you for following!')); } return; } // the link itself opens Instagram
    e.preventDefault(); if (t.hasAttribute('data-ig-roots')) { if (window.RMRootPlay) window.RMRootPlay.play(); } else feed();
  });
  /** By itself: on a quiet Home, 40 seconds after opening at the earliest; again after 3 days, from the third time on after 30 days. */
  setInterval(function () {
    var b = B(), m = mem(); if (!b || !b.ready() || document.hidden || Date.now() - T0 < 40000 || (window.RMCalm && !window.RMCalm.ok('insta')) /* RM_WED */ || m.ok || Date.now() - (m.at || 0) < (m.n > 2 ? 30 : 3) * DAY) return;
    var h = document.querySelector('.hm-home'), a = document.activeElement; if (!h || !h.getClientRects().length || b.playing() || (b.popBusy && b.popBusy()) || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || document.querySelector('.rp-ask, #rpAsk, .hm-intro, .crop-ov, #spBanner, .pf')) { calm = 0; return; }
    var x = document.querySelector('.rk-pop [data-rk-x]'); if (x || document.querySelector('.rk-pop')) { if (!x || Date.now() - T0 < 90000) { calm = 0; return; } } // the small guide cards come one after the other: after 90 seconds they make room and go on later (streaks.js)
    if (++calm >= 2) { calm = 0; if (x) x.click(); if (window.RMCalm) window.RMCalm.take('insta'); feed(); }
  }, 1500);

  window.RMInsta = { open: open, logo: logo, feed: feed, followed: followed, homeHtml: homeHtml, box: box };
})();
