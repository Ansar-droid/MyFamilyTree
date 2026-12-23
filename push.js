/* RootMap · Phone reminders ("Your streak ends tonight") · Dec 23. Works with backend/Push.gs and push-sw.js.
 * Everything here is optional: without Push.gs, or on phones that cannot do it, the site works as before.
 * window.RMPush = { open, adminTools } · opened by anything with data-push-open */
(function () {
  'use strict';
  var KEY = 'rm_push_v1', ASK = 'rm_push_ask_v1', KICK = 'rm_push_kick_v1', MAX = 'rm_push_max', DAY = 864e5, T0 = Date.now();
  var ST = { key: '', off: '', busy: false, trying: 0 };
  function B() { return window.RM_BRIDGE; }
  function $(s) { return document.querySelector(s); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function esc(s) { return B().esc(s); }
  function get(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function api(a, o) { return B().socialApiSoft(a, o || {}); }

  /* ------------------------------ what can this phone do? ------------------------------ */
  var UA = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  function installed() { return navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
  /** 'ok' · 'ios' = must be added to the home screen first · 'inapp' = opened inside WhatsApp, Instagram… · 'blocked' · 'no' */
  function can() {
    if (/FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/.test(UA)) return 'inapp';
    var has = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    if (IOS && !installed()) return 'ios';
    if (!has) return 'no';
    return Notification.permission === 'denied' ? 'blocked' : 'ok';
  }
  function isOn() { return !!get(KEY).on && can() === 'ok' && Notification.permission === 'granted'; }

  /** The microphone is asked together with notifications, but only while this browser has not decided yet. iPhones forget the answer, so there it is asked when recording. */
  function micState() {
    if (IOS || !navigator.permissions || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    navigator.permissions.query({ name: 'microphone' }).then(function (p) { ST.mic = p.state === 'prompt'; p.onchange = function () { ST.mic = p.state === 'prompt'; }; }).catch(function () { /* this browser cannot tell */ });
  }
  /** Only the permission: the microphone is let go at once, nothing is recorded. */
  function askMic() {
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) { s.getTracks().forEach(function (t) { t.stop(); }); }).catch(function () { /* said no: the story and chat screens explain it later */ }).then(function () { ST.mic = false; });
  }
  function most() { return get(MAX).n || 2; }

  /* ------------------------------ on / off ------------------------------ */
  function info() {
    return api('pushInfo').then(function (d) { ST.off = d.on ? '' : 'off'; ST.key = d.key || ''; if (d.max) put(MAX, { n: d.max }); if (!d.on) throw new Error(tr('Phone reminders are switched off by the admin.')); return ST.key; }, function (e) {
      if (/Unknown action/.test(e.message)) { ST.off = 'old'; throw new Error(tr('Reminders need the new Apps Script (Push.gs). Ask the admin to update it.')); }
      throw e;
    });
  }
  function bytes(s) { var b = atob(s.replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function sameKey(sub, key) {
    var k = sub.options && sub.options.applicationServerKey; if (!k) return true;
    var a = new Uint8Array(k), b = bytes(key); return a.length === b.length && a.every(function (x, i) { return x === b[i]; });
  }
  /** Get this phone's address from the browser and give it to the script. */
  function connect() {
    return info().then(function (key) {
      return navigator.serviceWorker.register('push-sw.js?l=' + B().lang() + '&api=' + encodeURIComponent(B().apiUrl()), { scope: './' })
        .then(function () { return navigator.serviceWorker.ready; })
        .then(function (reg) {
          var sub = function () { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); };
          return reg.pushManager.getSubscription().then(function (s) { return !s ? sub() : sameKey(s, key) ? s : s.unsubscribe().then(sub); });
        });
    }).then(function (s) {
      return api('pushSave', { endpoint: s.endpoint, lang: B().lang() }).then(function () { put(KEY, { on: true, me: B().meId(), lang: B().lang(), day: today(), ep: s.endpoint }); });
    });
  }
  /** Called straight from a tap: phones only allow the question then. */
  function turnOn(withMic) {
    if (ST.busy) return;
    if (!B().meId()) { B().ensureMember(function () { open(); }, 'reminders'); return; }
    if (can() !== 'ok') { open(); return; }
    ST.busy = true;
    var asked = Notification.requestPermission(); hide(); B().busy(true, tr('Turning on…'));
    Promise.resolve(asked).then(function (p) { return withMic && ST.mic ? askMic().then(function () { return p; }) : p; }).then(function (p) {
      if (p !== 'granted') { snooze(); open(); return; }
      return connect().then(function () { B().toast(tr('Reminders are on ✓')); open(); });
    }).catch(function (e) { open(); var x = $('#rpErr'); if (x) x.textContent = /push service|AbortError|Registration failed/i.test(e.name + e.message) ? tr('This browser could not turn on reminders. Try again in Chrome.') : e.message; })
      .then(function () { ST.busy = false; B().busy(false); });
  }
  function turnOff() {
    var ep = get(KEY).ep; put(KEY, {}); snooze();
    if (ep) api('pushOff', { endpoint: ep }).catch(function () { /* the address stops working anyway */ });
    if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then(function (r) { return r && r.pushManager.getSubscription().then(function (s) { return s && s.unsubscribe(); }).then(function () { return r.unregister(); }); }).catch(function () { /* fine */ });
    B().toast(tr('Reminders are off')); open();
  }
  /** Keep the script up to date: once a day, after someone else logs in here, or a new language. Logged out = nothing arrives. */
  function sync() {
    var k = get(KEY); if (!k.on || ST.busy || !B() || !B().ready() || Date.now() - ST.trying < 60000) return;
    var me = B().meId();
    if (!me) { if (!k.out) { ST.trying = Date.now(); api('pushOff', { endpoint: k.ep }).then(function () { var n = get(KEY); n.out = 1; n.me = ''; put(KEY, n); }).catch(function () { /* next time */ }); } return; }
    if (!isOn() || (k.me === me && k.lang === B().lang() && k.day === today())) return;
    ST.trying = Date.now(); connect().catch(function () { /* next time */ });
  }

  /* ------------------------------ the gentle question ------------------------------ */
  function snooze() { var a = get(ASK); a.n = (a.n || 0) + 1; a.at = Date.now(); put(ASK, a); }
  function hide() { var d = $('#rpAsk'); if (d) d.remove(); }
  /** Soon after the log-in, not over anything else, 3 times at most, two weeks apart. */
  function mayAsk() {
    var a = get(ASK), w = can();
    if (!B() || !B().ready() || !B().meId() || document.hidden || isOn() || ST.off || (w !== 'ok' && w !== 'ios')) return false;
    if ((a.n || 0) >= 3 || (a.at && Date.now() - a.at < 14 * DAY)) return false;
    return !busyScreen();
  }
  function busyScreen(mine) {
    var f = document.activeElement, seen = function (s) { var e = $(s); return !!(e && !e.classList.contains('hidden') && e.getClientRects().length); };
    return !!(B().popBusy && B().popBusy()) || B().playing() || seen('#sheet') || seen('#chatPop') || seen('#loading') || !!$((mine ? '' : '.rk-pop, ') + '.jn-nudge.in, #spBanner, .crop-ov') || B().S.tab === 'admin' || !!(f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName));
  }
  function streak() { var m = get('rm_streak_v1').me; return m && m.id === B().meId() && m.s > 1 ? m.s : 0; }
  function askCard() {
    css(); hide();
    var n = streak(), ios = can() === 'ios', d = document.createElement('div'); d.id = 'rpAsk'; d.className = 'rk-pop rp-ask no-tr'; d.setAttribute('role', 'dialog');
    var row = function (ic, h, x) { return '<div class="rp-row"><span class="rp-ic">' + ic + '</span><div><b>' + esc(h) + '</b><small>' + esc(x) + '</small></div></div>'; };
    d.innerHTML = '<div class="rp-h">' + esc(n ? tf('Keep your {n}-day streak safe?', { n: n }) : tr('Hear your family news first?')) + '</div>' +
      row('🔔', tr('Notifications'), tr('New memories and new relatives, as soon as they happen. Also messages, birthdays and your streak.')) +
      (ST.mic && !ios ? row('🎤', tr('Microphone'), tr('For voice messages and stories. It listens only while you record.')) : '') +
      (ios ? '' : '<p class="rp-tip">👉 ' + esc(tr('Your phone will ask you next. Tap Allow.')) + '</p>') +
      '<div class="rp-btns"><button type="button" class="btn light" data-rp="later">' + esc(tr('Not now')) + '</button><button type="button" class="btn ok" data-rp="' + (ios ? 'show' : 'all') + '">' + esc(tr(ios ? 'Show me how' : 'Allow')) + '</button></div>';
    document.body.appendChild(d);
  }
  function maybeAsk(force) {
    if (force ? busyScreen() : Date.now() - T0 < 8000 || ST.asking || !mayAsk()) return;
    if (force) { askCard(); return; }
    ST.asking = true; // first be sure the script can really do it, then ask
    info().then(function () { if (mayAsk()) askCard(); }).catch(function () { ST.off = ST.off || 'later'; }).then(function () { ST.asking = false; });
  }

  /* ------------------------------ the reminders page ------------------------------ */
  function step(n, h) { return '<li><b class="rp-n no-tr">' + n + '</b><span>' + h + '</span></li>'; }
  function open() {
    css(); hide();
    var w = can(), on = isOn(), me = B().meId(), h = '<div id="rpSheet" class="no-tr"><h2 style="margin:0 36px 4px 0">⏰ ' + esc(tr('Phone reminders')) + '</h2>';
    if (w === 'inapp') h += '<p>' + esc(tr('You opened RootMap inside another app. Reminders work only in the real browser.')) + '</p><ol class="rp-steps">' + step(1, esc(tr('Tap ⋮ or ⋯ at the top of this screen'))) + step(2, esc(tr(IOS ? 'Choose "Open in Safari"' : 'Choose "Open in Chrome"'))) + step(3, esc(tr('Come back here: More, then Phone reminders'))) + '</ol>';
    else if (w === 'ios') h += '<p>' + esc(tr('On an iPhone, reminders work after you add RootMap to your home screen. It takes one minute.')) + '</p><ol class="rp-steps">' +
      step(1, esc(tr('Tap the Share button')) + ' <svg class="rp-share" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 10H5v11h14V10h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg> <small>' + esc(tr('If you do not see it, tap ⋯ first')) + '</small>') +
      step(2, esc(tr('Scroll down and tap "Add to Home Screen", then "Add"'))) + step(3, esc(tr('Open RootMap from the new icon and log in there once'))) + step(4, esc(tr('Tap More, then Phone reminders, and turn them on'))) + '</ol><p class="small muted">' + esc(tr('Needs iOS 16.4 or newer.')) + '</p>';
    else if (w === 'blocked') h += '<p>' + esc(tr('Notifications from RootMap are blocked on this phone. To allow them:')) + '</p><ol class="rp-steps">' + (IOS ? step(1, esc(tr('Open the iPhone Settings app'))) + step(2, esc(tr('Tap Notifications, then RootMap'))) + step(3, esc(tr('Switch on "Allow Notifications"')))
      : step(1, esc(tr('Tap the icon to the left of the web address'))) + step(2, esc(tr('Tap Permissions, then Notifications'))) + step(3, esc(tr('Choose Allow, then open this page again')))) + '</ol>';
    else if (w === 'no') h += '<p>' + esc(tr('This browser cannot show reminders. Open RootMap in Chrome, or update your browser.')) + '</p>';
    else h += '<button type="button" class="rp-sw' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" data-rp="' + (on ? 'off' : 'on') + '"><span><b>' + esc(tr(on ? 'Reminders are on' : 'Reminders are off')) + '</b><small>' + esc(tr(on ? 'Tap to turn off' : !me ? 'Log in first, then turn on' : 'Tap to turn on')) + '</small></span><i></i></button>';
    h += '<div class="error small" id="rpErr"></div><div class="rp-list"><b>' + esc(tr('We remind you only about')) + '</b><div>🔥 ' + esc(tr('Your streak, in the evening, if you have not come yet')) + '</div><div>💬 ' + esc(tr('A message you have not read')) + '</div><div>🎂 ' + esc(tr('A birthday in your close family')) + '</div><div>👋 ' + esc(tr('New relatives in the family')) + '</div><div>📸 ' + esc(tr('New family memories')) + '</div><div>📊 ' + esc(tr('New family polls')) + '</div><div>📢 ' + esc(tr('News from the admin')) + '</div></div>' +
      '<p class="small muted">🌙 ' + esc(tf('Streak, message and birthday reminders: {n} a day at most, never at night. Family news comes at once, at any hour. Your messages are never shown on the lock screen.', { n: most() })) + '</p>' + (on ? '<button type="button" class="btn light" data-rp="test">🔔 ' + esc(tr('Send me a test reminder')) + '</button>' : '') + '</div>';
    if (B().navAs) B().navAs('push', function () { open(); }); B().openSheet(h);
    if (w === 'ok' && !on) info().catch(function (e) { var x = $('#rpErr'); if (x && ST.off) x.textContent = e.message; });
  }
  function test(b) {
    b.disabled = true;
    api('pushTest', { endpoint: get(KEY).ep }).then(function (d) {
      if (!d.sent) throw new Error(tr('The reminder could not be sent. Turn reminders off and on again.'));
      B().toast(tr('Sent. It should arrive in a few seconds.'));
    }).catch(function (e) { var x = $('#rpErr'); if (x) x.textContent = tr(e.message); }).then(function () { b.disabled = false; });
  }

  /* ------------------------------ admin: Admin › Tools › Phone reminders ------------------------------ */
  function adminTools() {
    css();
    var a = document.getElementById('pwPanel'); if (!a) return;
    var box = document.getElementById('rpAdmin'), T = '<h3>⏰ <span>Phone reminders</span></h3>';
    if (!box) { box = document.createElement('div'); box.id = 'rpAdmin'; box.className = 'panel'; a.parentNode.insertBefore(box, a); }
    var fail = function (e) { box.innerHTML = T + '<div class="small muted">' + esc(/Unknown action/.test(e.message) ? tr('Reminders need the new Apps Script (Push.gs). Ask the admin to update it.') : e.message) + '</div>'; };
    var paint = function (d) {
      box.innerHTML = T + '<p class="small"><b class="no-tr">' + d.people + '</b> <span>relatives have reminders on</span>' + (d.failed ? ' · <b class="no-tr">' + d.failed + '</b> <span>last sends failed</span>' : '') + '</p>' +
        (d.timerOk ? '<p class="small">✅ <span>The hourly timer is running.</span></p>' : '<div class="rp-warn small"><b>One step left: the hourly timer</b><br><span>Without it, reminders go out only when a relative has RootMap open. In Apps Script: Triggers (clock icon on the left), Add Trigger, choose pushRun, Time-driven, Hour timer, Every hour, Save. This turns green after the first hour.</span></div>') +
        '<form id="rpAdF"><label class="rk-ad"><span>Send reminders</span><select name="on"><option value="YES">YES</option><option value="NO"' + (d.on ? '' : ' selected') + '>NO</option></select></label>' +
        '<label class="rk-ad"><span>Most reminders a day for one person</span><input type="number" inputmode="numeric" name="max" min="1" max="5" step="1" value="' + d.max + '"></label><div class="error small" id="rpAdE"></div><div class="actions"><button class="btn small ok" type="submit">Save</button></div></form>';
      $('#rpAdF').onsubmit = function (e) {
        e.preventDefault(); var f = e.target; B().busy(true, tr('Saving…'));
        B().api('pushAdminSave', { on: f.on.value, max: f.max.value }).then(function (n) { paint(n); B().toast(tr('Saved ✓')); }).catch(function (er) { $('#rpAdE').textContent = er.message; }).then(function () { B().busy(false); });
      };
    };
    box.innerHTML = T + '<div class="small muted">' + esc(tr('Loading…')) + '</div>';
    B().api('pushAdminGet', {}).then(paint).catch(fail);
  }

  /* ------------------------------ taps, links from a reminder, background ------------------------------ */
  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-push-open],[data-rp]'); if (!t) return;
    e.preventDefault(); e.stopPropagation();
    var k = t.getAttribute('data-rp');
    if (k === 'on') turnOn(); else if (k === 'all') turnOn(true); else if (k === 'off') turnOff(); else if (k === 'test') test(t); else if (k === 'later') { snooze(); hide(); } else { if (k === 'show') snooze(); open(); }
  }, true);
  function go(h) { // a tapped reminder, while the page is already open
    if (!/^#(streak|chats|p=|m=|poll=)/.test(h || '')) return;
    if (location.hash === h) history.replaceState(null, '', location.pathname + location.search);
    location.hash = h;
  }
  function chats(n) {
    if (!/^#chats\b/.test(location.hash)) return;
    if (!B() || !B().ready()) { if (n > 0) setTimeout(function () { chats(n - 1); }, 500); return; }
    history.replaceState(null, '', location.pathname + location.search); var b = $('#navChat'); if (b) b.click();
  }
  micState();
  window.addEventListener('hashchange', function () { chats(0); }); chats(120);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.rmGo) go(e.data.rmGo); });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); }); // no extra "install" bar from Chrome
  /** Any open page helps to send the family's reminders, at most once an hour (the hourly timer in Apps Script does it without us). */
  function kick() {
    var h = new Date(Date.now() + 19800000), hr = h.getUTCHours(), slot = h.toISOString().slice(0, 13);
    if (!B() || !B().ready() || document.hidden || ST.off === 'old' || hr < 8 || hr >= 21 || Date.now() - T0 < 20000 || get(KICK).s === slot) return;
    put(KICK, { s: slot }); api('pushKick').catch(function (e) { if (/Unknown action/.test(e.message)) ST.off = 'old'; });
  }
  setInterval(function () { try { if (B() && !ST.words) { ST.words = true; B().addWords(WORDS); } sync(); kick(); if (!$('#rpAsk')) maybeAsk(); else if (busyScreen(true)) hide(); /* something more important came up: ask another time */ } catch (e) { /* page still starting */ } }, 4000);

  function css() {
    if (document.getElementById('rpCss')) return;
    var st = document.createElement('style'); st.id = 'rpCss';
    st.textContent = '.rp-ask{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(var(--nav-h) + env(safe-area-inset-bottom) + 10px);z-index:44;width:min(440px,calc(100vw - 16px));display:block;background:#fff;border:2px solid var(--brand-2);border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:14px}' +
      '.rp-row{display:flex;gap:12px;align-items:center}.rp-row b{display:block;font-size:17px;line-height:1.3}.rp-row small{display:block;font-size:14px;color:var(--muted);line-height:1.35;margin-top:2px}.rp-ic{font-size:34px;flex:none}' +
      '.rp-h{font-size:19px;font-weight:700;line-height:1.3;margin-bottom:10px}.rp-ask .rp-row+.rp-row{margin-top:10px}.rp-tip{margin:10px 0 0;font-size:14px;color:var(--muted)}.rp-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.rp-btns .btn{flex:1 1 auto;min-height:46px;font-size:16px}' +
      '.rp-sw{width:100%;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:64px;padding:10px 14px;margin:10px 0;border:2px solid var(--line);border-radius:14px;background:#fff;font:inherit;color:inherit;text-align:left;cursor:pointer}.rp-sw b{display:block;font-size:17px}.rp-sw small{font-size:14px;color:var(--muted)}.rp-sw i{flex:none;width:54px;height:32px;border-radius:16px;background:#98a2b3;position:relative}.rp-sw i:after{content:"";position:absolute;left:3px;top:3px;width:26px;height:26px;border-radius:50%;background:#fff;transition:left .15s}.rp-sw.on{border-color:var(--ok)}.rp-sw.on i{background:var(--ok)}.rp-sw.on i:after{left:25px}' +
      '.rp-steps{list-style:none;margin:10px 0;padding:0}.rp-steps li{display:flex;gap:12px;align-items:flex-start;padding:9px 0;font-size:16px;line-height:1.4}.rp-steps small{display:block;color:var(--muted);font-size:14px}.rp-n{flex:none;width:30px;height:30px;border-radius:50%;background:var(--brand);color:#fff;display:grid;place-items:center;font-size:15px}.rp-share{width:22px;height:22px;vertical-align:-5px;color:#0a7aff}' +
      '.rp-list{background:var(--bg);border-radius:12px;padding:12px 14px;margin:8px 0;line-height:1.45}.rp-list div{margin-top:7px}.rp-warn{background:var(--warn-bg);border-radius:10px;padding:10px 12px;line-height:1.5;margin:8px 0}';
    document.head.appendChild(st);
  }

  // English: [Malayalam, Hindi, Kannada]
  var WORDS = {
    'Phone reminders': ['ഫോൺ ഓർമ്മപ്പെടുത്തൽ', 'फ़ोन रिमाइंडर', 'ಫೋನ್ ಜ್ಞಾಪನೆಗಳು'],
    'Reminders are on': ['ഓർമ്മപ്പെടുത്തൽ ഓണാണ്', 'रिमाइंडर चालू हैं', 'ಜ್ಞಾಪನೆಗಳು ಆನ್ ಆಗಿವೆ'],
    'Reminders are on ✓': ['ഓർമ്മപ്പെടുത്തൽ ഓണായി ✓', 'रिमाइंडर चालू हो गए ✓', 'ಜ್ಞಾಪನೆಗಳು ಆನ್ ಆದವು ✓'],
    'Reminders are off': ['ഓർമ്മപ്പെടുത്തൽ ഓഫാണ്', 'रिमाइंडर बंद हैं', 'ಜ್ಞಾಪನೆಗಳು ಆಫ್ ಆಗಿವೆ'],
    'Tap to turn on': ['ഓണാക്കാൻ തൊടൂ', 'चालू करने के लिए टैप करें', 'ಆನ್ ಮಾಡಲು ಒತ್ತಿ'],
    'Tap to turn off': ['ഓഫാക്കാൻ തൊടൂ', 'बंद करने के लिए टैप करें', 'ಆಫ್ ಮಾಡಲು ಒತ್ತಿ'],
    'Log in first, then turn on': ['ആദ്യം ലോഗിൻ ചെയ്യൂ, പിന്നെ ഓണാക്കൂ', 'पहले लॉग इन करें, फिर चालू करें', 'ಮೊದಲು ಲಾಗಿನ್ ಆಗಿ, ನಂತರ ಆನ್ ಮಾಡಿ'],
    'Turning on…': ['ഓണാക്കുന്നു…', 'चालू हो रहा है…', 'ಆನ್ ಆಗುತ್ತಿದೆ…'],
    'Keep your {n}-day streak safe?': ['{n} ദിവസത്തെ സ്ട്രീക്ക് കാത്തുസൂക്ഷിക്കണോ?', 'अपनी {n} दिन की स्ट्रीक बचाए रखें?', 'ನಿಮ್ಮ {n} ದಿನದ ಸ್ಟ್ರೀಕ್ ಉಳಿಸಿಕೊಳ್ಳಬೇಕೇ?'],
    'Not now': ['ഇപ്പോൾ വേണ്ട', 'अभी नहीं', 'ಈಗ ಬೇಡ'],
    'Allow': ['അനുവദിക്കൂ', 'अनुमति दें', 'ಅನುಮತಿಸಿ'],
    'Show me how': ['എങ്ങനെയെന്ന് കാണിക്കൂ', 'कैसे करें, दिखाएँ', 'ಹೇಗೆಂದು ತೋರಿಸಿ'],
    'Hear your family news first?': ['കുടുംബ വിശേഷങ്ങൾ ആദ്യം അറിയണോ?', 'परिवार की ख़बरें सबसे पहले पाएँ?', 'ಕುಟುಂಬದ ಸುದ್ದಿ ಮೊದಲು ತಿಳಿಯಬೇಕೇ?'],
    'Notifications': ['അറിയിപ്പുകൾ', 'सूचनाएँ', 'ಅಧಿಸೂಚನೆಗಳು'],
    'Microphone': ['മൈക്രോഫോൺ', 'माइक्रोफ़ोन', 'ಮೈಕ್ರೋಫೋನ್'],
    'New memories and new relatives, as soon as they happen. Also messages, birthdays and your streak.': ['പുതിയ ഓർമ്മകളും പുതിയ ബന്ധുക്കളും ഉടൻ അറിയാം. സന്ദേശങ്ങൾ, ജന്മദിനങ്ങൾ, സ്ട്രീക്ക് എന്നിവയും.', 'नई यादें और नए रिश्तेदार, तुरंत जानें। साथ में संदेश, जन्मदिन और आपकी स्ट्रीक।', 'ಹೊಸ ನೆನಪುಗಳು ಮತ್ತು ಹೊಸ ಸಂಬಂಧಿಕರು, ತಕ್ಷಣ ತಿಳಿಯಿರಿ. ಜೊತೆಗೆ ಸಂದೇಶಗಳು, ಹುಟ್ಟುಹಬ್ಬಗಳು ಮತ್ತು ನಿಮ್ಮ ಸ್ಟ್ರೀಕ್.'],
    'For voice messages and stories. It listens only while you record.': ['ശബ്ദ സന്ദേശങ്ങൾക്കും കഥകൾക്കും. റെക്കോർഡ് ചെയ്യുമ്പോൾ മാത്രം കേൾക്കും.', 'आवाज़ वाले संदेशों और कहानियों के लिए। सिर्फ़ रिकॉर्ड करते समय सुनता है।', 'ಧ್ವನಿ ಸಂದೇಶ ಮತ್ತು ಕಥೆಗಳಿಗಾಗಿ. ರೆಕಾರ್ಡ್ ಮಾಡುವಾಗ ಮಾತ್ರ ಕೇಳುತ್ತದೆ.'],
    'Your phone will ask you next. Tap Allow.': ['അടുത്തതായി ഫോൺ ചോദിക്കും. Allow തൊടൂ.', 'अब आपका फ़ोन पूछेगा। Allow पर टैप करें।', 'ಮುಂದೆ ನಿಮ್ಮ ಫೋನ್ ಕೇಳುತ್ತದೆ. Allow ಒತ್ತಿ.'],
    'New relatives in the family': ['കുടുംബത്തിലെ പുതിയ ബന്ധുക്കൾ', 'परिवार में नए रिश्तेदार', 'ಕುಟುಂಬದಲ್ಲಿ ಹೊಸ ಸಂಬಂಧಿಕರು'],
    'New family memories': ['പുതിയ കുടുംബ ഓർമ്മകൾ', 'परिवार की नई यादें', 'ಕುಟುಂಬದ ಹೊಸ ನೆನಪುಗಳು'],
    'New family polls': ['പുതിയ കുടുംബ വോട്ടെടുപ്പുകൾ', 'परिवार के नए पोल', 'ಹೊಸ ಕುಟುಂಬ ಮತದಾನಗಳು'],
    'News from the admin': ['അഡ്മിന്റെ അറിയിപ്പുകൾ', 'एडमिन की ख़बरें', 'ಅಡ್ಮಿನ್ ಸುದ್ದಿ'],
    'We remind you only about': ['ഇവ മാത്രം ഓർമ്മിപ്പിക്കും', 'हम सिर्फ़ इनकी याद दिलाते हैं', 'ಇವುಗಳನ್ನು ಮಾತ್ರ ನೆನಪಿಸುತ್ತೇವೆ'],
    'Your streak, in the evening, if you have not come yet': ['നിങ്ങളുടെ സ്ട്രീക്ക്: അന്ന് വന്നിട്ടില്ലെങ്കിൽ വൈകുന്നേരം', 'आपकी स्ट्रीक, शाम को, अगर आप उस दिन नहीं आए', 'ನಿಮ್ಮ ಸ್ಟ್ರೀಕ್: ಆ ದಿನ ಬಂದಿಲ್ಲದಿದ್ದರೆ ಸಂಜೆ'],
    'A message you have not read': ['വായിക്കാത്ത ഒരു സന്ദേശം', 'कोई संदेश जो आपने नहीं पढ़ा', 'ನೀವು ಓದದ ಸಂದೇಶ'],
    'A birthday in your close family': ['അടുത്ത കുടുംബത്തിലെ ജന്മദിനം', 'आपके क़रीबी परिवार में जन्मदिन', 'ನಿಮ್ಮ ಹತ್ತಿರದ ಕುಟುಂಬದ ಹುಟ್ಟುಹಬ್ಬ'],
    'Streak, message and birthday reminders: {n} a day at most, never at night. Family news comes at once, at any hour. Your messages are never shown on the lock screen.': ['സ്ട്രീക്ക്, സന്ദേശം, ജന്മദിന ഓർമ്മപ്പെടുത്തൽ: ദിവസം പരമാവധി {n}, രാത്രിയിൽ ഇല്ല. കുടുംബ വിശേഷങ്ങൾ ഏത് സമയത്തും ഉടൻ വരും. നിങ്ങളുടെ സന്ദേശങ്ങൾ ലോക്ക് സ്ക്രീനിൽ ഒരിക്കലും കാണിക്കില്ല.', 'स्ट्रीक, संदेश और जन्मदिन के रिमाइंडर: दिन में ज़्यादा से ज़्यादा {n}, रात में कभी नहीं। परिवार की ख़बरें तुरंत आती हैं, किसी भी समय। आपके संदेश लॉक स्क्रीन पर कभी नहीं दिखते।', 'ಸ್ಟ್ರೀಕ್, ಸಂದೇಶ ಮತ್ತು ಹುಟ್ಟುಹಬ್ಬದ ಜ್ಞಾಪನೆಗಳು: ದಿನಕ್ಕೆ ಹೆಚ್ಚೆಂದರೆ {n}, ರಾತ್ರಿ ಇಲ್ಲ. ಕುಟುಂಬದ ಸುದ್ದಿ ಯಾವ ಸಮಯದಲ್ಲಾದರೂ ತಕ್ಷಣ ಬರುತ್ತದೆ. ನಿಮ್ಮ ಸಂದೇಶಗಳನ್ನು ಲಾಕ್ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ಎಂದಿಗೂ ತೋರಿಸುವುದಿಲ್ಲ.'],
    'Send me a test reminder': ['ഒരു പരീക്ഷണ ഓർമ്മപ്പെടുത്തൽ അയക്കൂ', 'मुझे एक टेस्ट रिमाइंडर भेजें', 'ಪರೀಕ್ಷಾ ಜ್ಞಾಪನೆ ಕಳುಹಿಸಿ'],
    'Sent. It should arrive in a few seconds.': ['അയച്ചു. കുറച്ച് സെക്കൻഡിൽ എത്തും.', 'भेज दिया। कुछ सेकंड में आ जाना चाहिए।', 'ಕಳುಹಿಸಲಾಗಿದೆ. ಕೆಲವೇ ಸೆಕೆಂಡುಗಳಲ್ಲಿ ಬರುತ್ತದೆ.'],
    'The reminder could not be sent. Turn reminders off and on again.': ['ഓർമ്മപ്പെടുത്തൽ അയക്കാനായില്ല. ഓഫാക്കി വീണ്ടും ഓണാക്കൂ.', 'रिमाइंडर नहीं भेजा जा सका। बंद करके फिर चालू करें।', 'ಜ್ಞಾಪನೆ ಕಳುಹಿಸಲಾಗಲಿಲ್ಲ. ಆಫ್ ಮಾಡಿ ಮತ್ತೆ ಆನ್ ಮಾಡಿ.'],
    'Please wait a minute before the next test.': ['അടുത്ത പരീക്ഷണത്തിന് മുമ്പ് ഒരു മിനിറ്റ് കാത്തിരിക്കൂ.', 'अगले टेस्ट से पहले एक मिनट रुकें।', 'ಮುಂದಿನ ಪರೀಕ್ಷೆಗೆ ಮೊದಲು ಒಂದು ನಿಮಿಷ ಕಾಯಿರಿ.'],
    'Phone reminders are switched off by the admin.': ['അഡ്മിൻ ഓർമ്മപ്പെടുത്തലുകൾ ഓഫാക്കിയിരിക്കുന്നു.', 'एडमिन ने रिमाइंडर बंद किए हैं।', 'ನಿರ್ವಾಹಕರು ಜ್ಞಾಪನೆಗಳನ್ನು ಆಫ್ ಮಾಡಿದ್ದಾರೆ.'],
    'Reminders need the new Apps Script (Push.gs). Ask the admin to update it.': ['ഓർമ്മപ്പെടുത്തലിന് പുതിയ Apps Script (Push.gs) വേണം. അഡ്മിനോട് പറയൂ.', 'रिमाइंडर के लिए नई Apps Script (Push.gs) चाहिए। एडमिन से कहें।', 'ಜ್ಞಾಪನೆಗಳಿಗೆ ಹೊಸ Apps Script (Push.gs) ಬೇಕು. ನಿರ್ವಾಹಕರಿಗೆ ತಿಳಿಸಿ.'],
    'This browser could not turn on reminders. Try again in Chrome.': ['ഈ ബ്രൗസറിൽ ഓണാക്കാനായില്ല. Chrome-ൽ ശ്രമിക്കൂ.', 'यह ब्राउज़र रिमाइंडर चालू नहीं कर सका। Chrome में कोशिश करें।', 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಆನ್ ಮಾಡಲಾಗಲಿಲ್ಲ. Chrome ನಲ್ಲಿ ಪ್ರಯತ್ನಿಸಿ.'],
    'This browser cannot show reminders. Open RootMap in Chrome, or update your browser.': ['ഈ ബ്രൗസറിൽ ഓർമ്മപ്പെടുത്തൽ കാണിക്കാനാവില്ല. Chrome-ൽ തുറക്കൂ, അല്ലെങ്കിൽ ബ്രൗസർ പുതുക്കൂ.', 'यह ब्राउज़र रिमाइंडर नहीं दिखा सकता। Chrome में खोलें या ब्राउज़र अपडेट करें।', 'ಈ ಬ್ರೌಸರ್ ಜ್ಞಾಪನೆ ತೋರಿಸಲಾರದು. Chrome ನಲ್ಲಿ ತೆರೆಯಿರಿ ಅಥವಾ ಬ್ರೌಸರ್ ನವೀಕರಿಸಿ.'],
    'You opened RootMap inside another app. Reminders work only in the real browser.': ['നിങ്ങൾ മറ്റൊരു ആപ്പിനുള്ളിലാണ് RootMap തുറന്നത്. ഓർമ്മപ്പെടുത്തൽ യഥാർത്ഥ ബ്രൗസറിൽ മാത്രം.', 'आपने RootMap किसी दूसरे ऐप के अंदर खोला है। रिमाइंडर सिर्फ़ असली ब्राउज़र में चलते हैं।', 'ನೀವು RootMap ಅನ್ನು ಬೇರೆ ಆ್ಯಪ್ ಒಳಗೆ ತೆರೆದಿದ್ದೀರಿ. ಜ್ಞಾಪನೆಗಳು ನಿಜವಾದ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮಾತ್ರ.'],
    'Tap ⋮ or ⋯ at the top of this screen': ['മുകളിലെ ⋮ അല്ലെങ്കിൽ ⋯ തൊടൂ', 'ऊपर ⋮ या ⋯ पर टैप करें', 'ಮೇಲಿನ ⋮ ಅಥವಾ ⋯ ಒತ್ತಿ'],
    'Choose "Open in Safari"': ['"Open in Safari" തിരഞ്ഞെടുക്കൂ', '"Open in Safari" चुनें', '"Open in Safari" ಆಯ್ಕೆಮಾಡಿ'],
    'Choose "Open in Chrome"': ['"Open in Chrome" തിരഞ്ഞെടുക്കൂ', '"Open in Chrome" चुनें', '"Open in Chrome" ಆಯ್ಕೆಮಾಡಿ'],
    'Come back here: More, then Phone reminders': ['വീണ്ടും ഇവിടെ വരൂ: കൂടുതൽ, പിന്നെ ഫോൺ ഓർമ്മപ്പെടുത്തൽ', 'यहाँ वापस आएँ: और, फिर फ़ोन रिमाइंडर', 'ಇಲ್ಲಿಗೆ ಹಿಂತಿರುಗಿ: ಇನ್ನಷ್ಟು, ನಂತರ ಫೋನ್ ಜ್ಞಾಪನೆಗಳು'],
    'On an iPhone, reminders work after you add RootMap to your home screen. It takes one minute.': ['iPhone-ൽ RootMap ഹോം സ്ക്രീനിൽ ചേർത്താലേ ഓർമ്മപ്പെടുത്തൽ വരൂ. ഒരു മിനിറ്റ് മതി.', 'iPhone पर रिमाइंडर तब चलते हैं जब आप RootMap को होम स्क्रीन पर जोड़ें। एक मिनट लगेगा।', 'iPhone ನಲ್ಲಿ RootMap ಅನ್ನು ಹೋಮ್ ಸ್ಕ್ರೀನ್‌ಗೆ ಸೇರಿಸಿದ ನಂತರ ಜ್ಞಾಪನೆಗಳು ಬರುತ್ತವೆ. ಒಂದು ನಿಮಿಷ ಸಾಕು.'],
    'Tap the Share button': ['Share ബട്ടൺ തൊടൂ', 'Share बटन पर टैप करें', 'Share ಬಟನ್ ಒತ್ತಿ'],
    'If you do not see it, tap ⋯ first': ['കാണുന്നില്ലെങ്കിൽ ആദ്യം ⋯ തൊടൂ', 'न दिखे तो पहले ⋯ पर टैप करें', 'ಕಾಣದಿದ್ದರೆ ಮೊದಲು ⋯ ಒತ್ತಿ'],
    'Scroll down and tap "Add to Home Screen", then "Add"': ['താഴേക്ക് നീക്കി "Add to Home Screen" തൊടൂ, പിന്നെ "Add"', 'नीचे जाकर "Add to Home Screen" पर टैप करें, फिर "Add"', 'ಕೆಳಗೆ ಸರಿಸಿ "Add to Home Screen" ಒತ್ತಿ, ನಂತರ "Add"'],
    'Open RootMap from the new icon and log in there once': ['പുതിയ ഐക്കണിൽ നിന്ന് RootMap തുറന്ന് ഒരു തവണ ലോഗിൻ ചെയ്യൂ', 'नए आइकन से RootMap खोलें और वहाँ एक बार लॉग इन करें', 'ಹೊಸ ಐಕಾನ್‌ನಿಂದ RootMap ತೆರೆದು ಒಮ್ಮೆ ಲಾಗಿನ್ ಆಗಿ'],
    'Tap More, then Phone reminders, and turn them on': ['കൂടുതൽ, പിന്നെ ഫോൺ ഓർമ്മപ്പെടുത്തൽ തൊട്ട് ഓണാക്കൂ', 'और, फिर फ़ोन रिमाइंडर पर टैप करके चालू करें', 'ಇನ್ನಷ್ಟು, ನಂತರ ಫೋನ್ ಜ್ಞಾಪನೆಗಳು ಒತ್ತಿ ಆನ್ ಮಾಡಿ'],
    'Needs iOS 16.4 or newer.': ['iOS 16.4 അല്ലെങ്കിൽ പുതിയത് വേണം.', 'iOS 16.4 या नया चाहिए।', 'iOS 16.4 ಅಥವಾ ಹೊಸದು ಬೇಕು.'],
    'Notifications from RootMap are blocked on this phone. To allow them:': ['ഈ ഫോണിൽ RootMap അറിയിപ്പുകൾ തടഞ്ഞിരിക്കുന്നു. അനുവദിക്കാൻ:', 'इस फ़ोन पर RootMap की सूचनाएँ बंद हैं। चालू करने के लिए:', 'ಈ ಫೋನ್‌ನಲ್ಲಿ RootMap ಅಧಿಸೂಚನೆಗಳನ್ನು ತಡೆಯಲಾಗಿದೆ. ಅನುಮತಿಸಲು:'],
    'Tap the icon to the left of the web address': ['വെബ് വിലാസത്തിന്റെ ഇടതുവശത്തെ ഐക്കൺ തൊടൂ', 'वेब पते के बाईं ओर के आइकन पर टैप करें', 'ವೆಬ್ ವಿಳಾಸದ ಎಡಭಾಗದ ಐಕಾನ್ ಒತ್ತಿ'],
    'Tap Permissions, then Notifications': ['Permissions, പിന്നെ Notifications തൊടൂ', 'Permissions, फिर Notifications पर टैप करें', 'Permissions, ನಂತರ Notifications ಒತ್ತಿ'],
    'Choose Allow, then open this page again': ['Allow തിരഞ്ഞെടുത്ത് ഈ പേജ് വീണ്ടും തുറക്കൂ', 'Allow चुनें, फिर यह पेज दोबारा खोलें', 'Allow ಆಯ್ಕೆಮಾಡಿ, ನಂತರ ಈ ಪುಟ ಮತ್ತೆ ತೆರೆಯಿರಿ'],
    'Open the iPhone Settings app': ['iPhone Settings ആപ്പ് തുറക്കൂ', 'iPhone की Settings ऐप खोलें', 'iPhone Settings ಆ್ಯಪ್ ತೆರೆಯಿರಿ'],
    'Tap Notifications, then RootMap': ['Notifications, പിന്നെ RootMap തൊടൂ', 'Notifications, फिर RootMap पर टैप करें', 'Notifications, ನಂತರ RootMap ಒತ್ತಿ'],
    'Switch on "Allow Notifications"': ['"Allow Notifications" ഓണാക്കൂ', '"Allow Notifications" चालू करें', '"Allow Notifications" ಆನ್ ಮಾಡಿ']
  };

  window.RMPush = { open: open, adminTools: adminTools, _ask: maybeAsk, _can: can, _sync: sync, _kick: kick, _words: WORDS };
})();
