/* RootMap · phone reminders (Dec 23). Registered by push.js only on phones that turned reminders on.
 * It keeps NO copies of pages (no fetch handler on purpose), so a new version of the site always shows at once. */
var Q = new URL(self.location.href).searchParams, API = Q.get('api') || '', LANG = Q.get('l') || 'en';
var PLAIN = { en: 'There is something new in your family. Tap to open.', ml: 'കുടുംബത്തിൽ പുതിയ വിശേഷമുണ്ട്. തുറക്കാൻ തൊടൂ.', hi: 'परिवार में कुछ नया है। खोलने के लिए टैप करें।', kn: 'ಕುಟುಂಬದಲ್ಲಿ ಹೊಸ ವಿಷಯವಿದೆ. ತೆರೆಯಲು ಒತ್ತಿ.' };

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

/** The push has no words in it: ask the family's own script what to show. A slow signal gets a plain line instead. */
function ask() {
  return self.registration.pushManager.getSubscription().then(function (s) {
    if (!s || API.indexOf('https://script.google.com/') !== 0) return null;
    var get = fetch(API, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pushText', endpoint: s.endpoint }) })
      .then(function (r) { return r.json(); }).then(function (j) { return j && j.ok ? j.data : null; });
    return Promise.race([get, new Promise(function (ok) { setTimeout(ok, 12000); })]);
  }).catch(function () { return null; });
}
self.addEventListener('push', function (e) {
  e.waitUntil(ask().then(function (m) {
    m = m && m.title ? m : { title: 'RootMap', body: PLAIN[LANG] || PLAIN.en, url: './', tag: 'rm' };
    return self.registration.showNotification(m.title, { body: m.body, tag: m.tag, icon: 'icon-192.png', badge: 'icon-badge.png', lang: LANG, data: { url: m.url } });
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var home = self.registration.scope, to = new URL((e.notification.data || {}).url || './', home).href;
  if (to.indexOf(home) !== 0) to = home;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    var open = l.filter(function (c) { return c.url.indexOf(home) === 0; })[0];
    if (!open) return self.clients.openWindow(to);
    open.postMessage({ rmGo: new URL(to).hash });
    return open.focus();
  }));
});
