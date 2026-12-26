/* RootMap less typing (RM_LESS, 26 Dec, Ansar: "contact picker ... see what can be made easy and reduce the effort").
 * 1. "Pick from my contacts" beside the mobile number of a relative, and beside the name when somebody is added (name and number together).
 * 2. Many contacts at once (influencers and admin): RootMap matches the names, the person confirms, one tap saves all. Contacts that are not confirmed never leave the phone.
 * 3. Places as one-tap answers: those of the closest family first, then the most used ones; the same list while typing.
 * 4. Admin: "Approve together" for simple changes that only fill in what was empty.
 * The picker is a part of Chrome-type browsers on Android (navigator.contacts). Elsewhere (iPhone, computer) no button is shown and typing works as before. */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  function $(s, el) { return (el || document).querySelector(s); }
  function all(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function tf(s, o) { return tr(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : o[k]; }); }
  function P(id) { var S = B().S; return id && S.byId ? S.byId[id] : null; }
  function admin() { return !!(B().S.me && B().S.me.isAdmin); }
  function can() { return 'contacts' in navigator && 'ContactsManager' in window && window.top === window.self; }

  /* ------------------------------ the picker ------------------------------ */
  /** 098470 12345, +91 98470-12345 -> 9847012345; a number of another country keeps + and its code; '' = not a mobile number. */
  function clean(v) {
    v = String(v || ''); var d = v.replace(/\D/g, ''), far = /^\s*(\+|00)/.test(v); if (/^00/.test(d)) d = d.slice(2); if (/^91[6-9]\d{9}$/.test(d)) return d.slice(2);
    if (!far && d.length === 11 && d[0] === '0') d = d.slice(1); if (d.length < 10 || d.length > 15) return ''; return !far && d.length === 10 ? d : '+' + d;
  }
  function nice(n) { return n.length === 10 ? n.slice(0, 5) + ' ' + n.slice(5) : n; }
  function read(c) {
    var seen = {}, tel = (c.tel || []).map(clean).filter(function (n) { return n && !seen[n] && (seen[n] = 1); });
    return { name: String((c.name || [])[0] || '').replace(/[^\p{L}\p{M} .'-]/gu, ' ').replace(/\s+/g, ' ').trim(), tel: tel };
  }
  /** Opens the contact list of the phone (only after a tap). Gives [{name, tel: []}], or [] when it was closed. */
  function select(many) {
    return navigator.contacts.select(['name', 'tel'], { multiple: !!many }).then(function (l) { return (l || []).map(read); }, function (e) {
      if (e && e.name !== 'AbortError' && e.name !== 'InvalidStateError') B().toast(tr('The contacts could not be opened. Please type the number.'), true); return [];
    });
  }
  /** One contact; when it has several numbers the person taps the right one below the button. done(name, number). */
  function pick(btn, done) {
    var old = btn.nextElementSibling; if (old && old.classList.contains('ez-nums')) old.remove();
    select(false).then(function (l) {
      var c = l[0]; if (!c) return; if (c.tel.length < 2) { if (!c.tel.length) B().toast(tr('This contact has no mobile number.'), true); done(c.name, c.tel[0] || ''); return; }
      var d = document.createElement('div'); d.className = 'ez-nums no-tr'; d.innerHTML = '<span>' + esc(tf('Which number of {n}?', { n: c.name })) + '</span>' + c.tel.map(function (n) { return '<button type="button" class="qa-pchip" data-n="' + esc(n) + '">' + esc(nice(n)) + '</button>'; }).join('');
      d.onclick = function (e) { var b = e.target.closest('[data-n]'); if (!b) return; e.preventDefault(); d.remove(); done(c.name, b.getAttribute('data-n')); };
      btn.insertAdjacentElement('afterend', d);
    });
  }
  function button() { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn light ez-b no-tr'; b.innerHTML = '📇 ' + esc(tr('Pick from my contacts')); return b; }
  function fire(i) { ['input', 'change'].forEach(function (t) { i.dispatchEvent(new Event(t, { bubbles: true })); }); }

  /* ------------------------------ every form gets it by itself ------------------------------ */
  var PHONE = '#pf [name=phone], #pf [name=sub_phone], #tkFix [name=wp], #tkFix [name=phone], #qaIn[type=tel], .sheet-body [name=phone][data-ez-tel]';
  var OWN = [['#mPhone, #mpPhone, #rmPhone, #rsPhone', 'tel'], ['#mName, #mpName, #rmName, #rsName', 'name']];
  function scan() {
    if (!B() || !B().ready || !B().ready()) return; var box = $('#sheetContent'); if (!box) return; css();
    OWN.forEach(function (o) { all(o[0], box).forEach(function (i) { if (!i.getAttribute('autocomplete')) i.setAttribute('autocomplete', o[1]); }); }); // the phone itself offers the own name and number
    if (can()) {
      all(PHONE, box).forEach(function (i) {
        if (i._ez) return; i._ez = 1; var b = button(), at = i.closest('label') || i; at.insertAdjacentElement('afterend', b); if (at !== i && at.id) b.setAttribute('data-ez-for', at.id);
        b.onclick = function () { pick(b, function (n, t) { if (t) { i.value = t; fire(i); B().toast('✓ ' + (n ? n + ' · ' : '') + nice(t)); } }); };
      });
      var sib = $('#sbRows', box); if (sib && !sib._ez) { sib._ez = 1; brothers(sib); }
      var f = $('#qaf', box); if (f && !f._ez) { f._ez = 1; add(f); }
    }
    var sh = $('#rsPl', box); if (sh && !sh.hasAttribute('data-ez-place')) sh.setAttribute('data-ez-place', B().meId() || '');
    all('input[data-ez-place]', box).forEach(function (i) { if (!i._ezp) { i._ezp = 1; places(i); } });
  }
  /** "Add a person": one contact gives the name and the number. */
  function add(f) {
    var b = button(), h = document.createElement('input'), s = document.createElement('div'); h.type = 'hidden'; h.name = 'ez_tel'; s.className = 'ez-tel no-tr'; s.hidden = true;
    f.name.insertAdjacentElement('afterend', b); b.insertAdjacentElement('afterend', s); f.appendChild(h);
    b.onclick = function () {
      pick(b, function (n, t) {
        if (n) { f.name.value = n; fire(f.name); } h.value = t; s.hidden = !t;
        s.innerHTML = t ? '<span>📱 ' + esc(tf('{n} is added too. Only the admin sees it.', { n: nice(t) })) + '</span><button type="button" class="link" aria-label="' + esc(tr('Remove the number')) + '">✕</button>' : '';
        if (t) $('button', s).onclick = function () { h.value = ''; s.hidden = true; };
      });
    };
  }

  /** Brothers and sisters: several contacts fill the lines; the number goes along (index.html reads data-tel). */
  function brothers(host) {
    var b = button(); b.innerHTML = '📇 ' + esc(tr('Pick several from my contacts')); host.insertAdjacentElement('beforebegin', b);
    b.onclick = function () {
      select(true).then(function (l) {
        l.filter(function (c) { return c.name; }).forEach(function (c) {
          var free = all('[data-sib-row]', host).filter(function (r) { return !$('[data-sib-name]', r).value.trim(); })[0]; if (!free) { $('[data-sib-addrow]').click(); free = all('[data-sib-row]', host).pop(); }
          var i = $('[data-sib-name]', free), s = $('.ez-tl', free); i.value = c.name; fire(i); if (s) s.remove(); if (!c.tel[0]) return; free.setAttribute('data-tel', c.tel[0]);
          s = document.createElement('small'); s.className = 'ez-tl no-tr'; s.textContent = '📱 ' + nice(c.tel[0]); i.insertAdjacentElement('afterend', s);
        });
      });
    };
  }

  /* ------------------------------ places ------------------------------ */
  function key(s) { return B().norm(String(s || '')).replace(/\s+/g, ' ').trim(); }
  function used() {
    var S = B().S, n = S.data.people.length; if (S._ezPl && S._ezPl.n === n) return S._ezPl.l; var c = {};
    S.data.people.forEach(function (p) { var k = key(p.place); if (!k || k.length > 40) return; var x = c[k] = c[k] || { k: k, n: 0, w: {} }, v = p.place.trim(); x.n++; x.w[v] = (x.w[v] || 0) + 1; });
    var l = Object.keys(c).map(function (k) { var x = c[k]; x.t = Object.keys(x.w).sort(function (a, b) { return x.w[b] - x.w[a]; })[0]; return x; }).sort(function (a, b) { return b.n - a.n; }); S._ezPl = { n: n, l: l }; return l;
  }
  /** The person, husband / wife, parents, children, brothers and sisters. */
  function near(id) {
    var S = B().S, p = P(id), out = [p]; if (!p) return []; (S.unionsOf[id] || []).forEach(function (u) { out.push(P(u.spouseId)); }); out.push(P(p.father_id), P(p.mother_id));
    S.data.people.forEach(function (x) { if (x.father_id === id || x.mother_id === id) out.push(x); }); S.data.people.forEach(function (x) { if (x.id !== id && ((p.father_id && x.father_id === p.father_id) || (p.mother_id && x.mother_id === p.mother_id))) out.push(x); });
    return out.filter(Boolean);
  }
  function places(i) {
    var d = document.createElement('div'); d.className = 'qa-quick ez-p no-tr'; (i.closest('label') || i).insertAdjacentElement('afterend', d); var U = used(), first = [], seen = {};
    near(i.getAttribute('data-ez-place')).forEach(function (p) { var k = key(p.place), x = k && !seen[k] && U.filter(function (y) { return y.k === k; })[0]; if (x) { seen[k] = 1; first.push(x); } });
    var L = first.concat(U.filter(function (x) { return !seen[x.k]; }));
    var draw = function () {
      var q = key(i.value), l = !q ? L.slice(0, 4) : L.filter(function (x) { return x.k !== q && x.k.split(' ').some(function (w, n) { return x.k.split(' ').slice(n).join(' ').indexOf(q) === 0; }); }).slice(0, 4); if (q && L.some(function (x) { return x.k === q; })) l = [];
      d.hidden = !l.length; d.innerHTML = l.map(function (x) { return '<button type="button" class="qa-pchip" data-p="' + esc(x.t) + '">📍 ' + esc(x.t) + '</button>'; }).join('');
    };
    d.onclick = function (e) { var b = e.target.closest('[data-p]'); if (!b) return; e.preventDefault(); i.value = b.getAttribute('data-p'); fire(i); };
    i.addEventListener('input', draw); draw();
  }

  /* ------------------------------ many numbers at once ------------------------------ */
  var K = { l: [], np: null };
  var TITLE = /^(mr|mrs|ms|dr|haji|hajji|ikka|ikkaa|ikkakka|kaka|kakka|itha|ithatha|thatha|datha|uncle|aunty|auntie|aunt|mama|maama|mami|mamu|elapa|elappa|umma|uppa|vappa|vava|bro|sis|home|new|old|jio|airtel|vi|bsnl|office|work|whatsapp|wa|dubai|uae|saudi|qatar|oman|ksa)$/;
  function words(n) { return B().norm(n).split(/[^a-z0-9\u0900-\u0D7F]+/).filter(function (w) { return w.length > 1; }); }
  function ph(w) { return B().phon(w) || w; }
  /** How well a contact fits a relative: 0 = no, 3 and more = the same name. */
  function fit(c, p) {
    var a = words(c).filter(function (w) { return !TITLE.test(w); }), b = words(p.name + ' ' + (p.alt_name || '')); if (!a.length || !b.length) return 0; var hit = 0, exact = 0, used = {};
    a.forEach(function (w) { b.some(function (v, n) { if (used[n] || !(v === w || (ph(w).length > 2 && ph(v) === ph(w)))) return false; used[n] = 1; hit++; if (v === w) exact++; return true; }); });
    if (!hit || (hit < a.length && hit < 2)) return 0; var full = words(p.name).length;
    fit.exact = exact; return hit / a.length + hit / Math.max(full, hit) + Math.min(hit, 3) * 0.5;
  }
  function lives() { return B().S.data.people.filter(function (p) { return !B().isPh(p) && !B().isDeceased(p); }); }
  function match(c) {
    var l = lives().map(function (p) { fit.exact = 0; var s = fit(c.name, p); return { id: p.id, s: s, o: s + fit.exact * 0.6 }; }).filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.o - a.o; }), t = l[0], sure = t && t.s >= 3 && l.filter(function (x) { return x.s >= 3; }).length === 1;
    if (sure && !K.np[t.id]) { c.has = t.id; return; } // has a number or a login already
    c.sug = l.filter(function (x) { return K.np[x.id]; }).slice(0, 3).map(function (x) { return x.id; }); if (sure) c.to = t.id;
  }
  function who(p) { var q = P(p.father_id) || P(p.mother_id), S = B().S, u = (S.unionsOf[p.id] || [])[0], s = u && P(u.spouseId); return q ? tf('child of {n}', { n: q.name }) : s ? tf('married to {n}', { n: s.name }) : p.place || ''; }
  function load() { return B().socialApiSoft('spinGap', {}).then(function (r) { K.np = {}; (r.np || []).forEach(function (id) { K.np[id] = 1; }); return r.np || []; }); }
  /** Only for those to whom the script tells who has no number: influencers and the admin. */
  function numbersHtml() {
    if (!B() || !can() || !(admin() || (window.RMTasks && window.RMTasks.on()))) return ''; css();
    return '<div class="ez-card no-tr"><b>📇 ' + esc(tr('Add many numbers at once')) + '</b><p>' + esc(tr('Choose your relatives in your contacts. We find them in the tree, you check, and one tap saves them all.')) + '</p><button type="button" class="btn ok ez-w" data-ez="many">📇 ' + esc(tr('Choose from my contacts')) + '</button><small>🔒 ' + esc(tr('Only the numbers you confirm are sent, and only the admin sees them.')) + '</small></div>';
  }
  /** My tasks: f = the chosen kind (0 number, 3 place), null = all. */
  function bulkHtml(f) { if (!B()) return ''; css(); return (f == null || f === 0 ? numbersHtml() : '') + (f === 0 ? '' : rowsHtml(f)); }
  function many(more) {
    var np = load().catch(function () { return null; }); // the picker must open directly from the tap
    select(true).then(function (l) {
      l = l.filter(function (c) { return c.tel.length; }); if (!l.length) return; B().busy(true, tr('One moment…'));
      np.then(function (r) {
        B().busy(false); if (!r) { B().toast(tr('No internet. Please try again.'), true); return; } var had = {}; if (!more) K.l = []; K.l.forEach(function (c) { had[c.tel[0]] = 1; });
        l.forEach(function (c) { if (had[c.tel[0]]) return; match(c); c.n = c.tel[0]; if (c.to && K.l.some(function (y) { return y.to === c.to; })) c.to = ''; K.l.push(c); }); review();
      });
    });
  }
  function review() {
    css(); if (B().navAs) B().navAs('ezmany', review); var w = B().sender(), known = admin() || B().phoneOk(w.phone);
    B().openSheet('<div class="bd no-tr"><h2>📇 ' + esc(tr('Who is who?')) + '</h2><p>' + esc(tr('Tap the right relative for each contact. Leave out those who are not in the tree.')) + '</p><div id="ezL"></div>' +
      (known ? '' : '<label class="bd-ph">' + esc(tr('Your mobile number, once')) + '<input id="ezOwn" type="tel" inputmode="tel" autocomplete="tel" value="' + esc(w.phone || '') + '"></label>') +
      '<div class="error small" id="ezErr" role="alert"></div>' + (can() ? '<button type="button" class="btn light ez-w" data-ez="more">＋ ' + esc(tr('Choose more contacts')) + '</button>' : '') + '<button type="button" class="btn ok ez-w ez-go" data-ez="save"></button></div>');
    $('#sheetContent').onclick = null; $('#ezL').innerHTML = K.l.map(row).join(''); count();
    $('#ezL').oninput = function (e) { var r = e.target.closest('[data-c]'), c = r && K.l[+r.getAttribute('data-c')], q = e.target.value.trim(); if (!c || e.target.type !== 'search') return; c.find = q.length < 2 ? null : (B().findPeople(q) || []).map(function (x) { return x.id || x; }).filter(function (id) { return P(id) && !B().isDeceased(P(id)); }).slice(0, 4); $('.ez-s', r).innerHTML = chips(c); };
  }
  function row(c, i) {
    var h = P(c.has); return '<div class="ez-r" data-c="' + i + '"><div class="ez-h"><b>' + esc(c.name || '?') + '</b>' + (c.tel.length < 2 ? '<span>' + esc(nice(c.n)) + '</span>' : '<select aria-label="' + esc(tr('Mobile number') + ', ' + c.name) + '">' + c.tel.map(function (n) { return '<option value="' + esc(n) + '"' + (n === c.n ? ' selected' : '') + '>' + esc(nice(n)) + '</option>'; }).join('') + '</select>') + '</div>' +
      (h ? '<p class="ez-ok">✓ ' + esc(tf('{n} already has a number.', { n: h.name })) + '</p>' : '<div class="ez-s">' + chips(c) + '</div><input type="search" placeholder="' + esc(tr('Somebody else? Type the name in the tree')) + '" aria-label="' + esc(tr('Somebody else? Type the name in the tree') + ', ' + c.name) + '" autocomplete="off">') + '</div>';
  }
  function chips(c) {
    var l = (c.find || c.sug || []).slice(); if (c.to && l.indexOf(c.to) === -1) l.unshift(c.to);
    return l.map(function (id) { var p = P(id), no = !K.np[id]; return '<button type="button" class="ez-c" data-ez="to" data-id="' + esc(id) + '" aria-pressed="' + (c.to === id) + '"' + (no ? ' disabled' : '') + '><span class="ez-av">' + B().avatarInner(p) + '</span><span><b>' + esc(p.name) + '</b><small>' + esc(no ? tr('Has a number already, or is a child') : who(p)) + '</small></span><i>' + (c.to === id ? '✓' : '') + '</i></button>'; }).join('') || '<p class="muted">' + esc(tr(c.find ? 'Nobody found with this name.' : 'Not found by the name.')) + '</p>';
  }
  function count() { var n = K.l.filter(function (c) { return c.to; }).length, b = $('.ez-go'); if (b) { b.disabled = !n; b.textContent = '✓ ' + (n === 1 ? tr('Save 1 number') : tf('Save {n} numbers', { n: n })); } }
  function save() {
    var l = K.l.filter(function (c) { return c.to && K.np[c.to]; }), w = B().sender(), own = $('#ezOwn'), adm = admin(); if (!l.length) return;
    if (own) { w.phone = own.value.trim(); if (!B().phoneOk(w.phone)) { $('#ezErr').textContent = tr('Please type your mobile number above.'); own.focus(); return; } }
    if (!w.name) w.name = (P(B().meId()) || {}).name || 'Admin'; if (own) B().saveWho(w);
    l.forEach(function (c) {
      var p = P(c.to), v = { phone: c.n }; B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: c.to, person: v, submitter: { name: w.name, phone: w.phone, relation: '' } } }, { label: 'Mobile number of ' + p.name, opt: { t: 'edit', admin: adm, id: c.to, person: v } });
      delete K.np[c.to]; got(c.to, 0); PH[c.to] = 0;
    });
    K.l = []; if (window.RMWeek && window.RMWeek.stale && B().meId()) window.RMWeek.stale(); B().closeSheet(); B().toast(tf(adm ? '{n} numbers saved ✓' : 'Thank you! {n} numbers sent. The admin checks them.', { n: l.length })); B().rerenderHome();
  }

  /* ------------------------------ RM_LESS2 (26 Dec, 21:24 IST, Ansar: "in profile add a contact picker too ... what is missing like this"): the profile ------------------------------
   * On every profile of a living grown-up: is the number missing, it can be picked or typed right there. My own profile (and the admin everywhere) can also change it.
   * The script says only yes or no (spinGap); a number itself never comes to a phone that may not see it. */
  var PH = {}, BIG = 24;
  function born(p) { var m = String(p.birth_date || '').match(/\d{4}/); return m ? +m[0] : 0; }
  function kid(p) { return !!born(p) && new Date().getFullYear() - born(p) < 18; }
  function known() { return admin() || (!!B().meId() && B().phoneOk(B().sender().phone)); }
  function sender() { var w = B().sender(); return { name: w.name || (P(B().meId()) || {}).name || 'Admin', phone: w.phone, relation: '' }; }
  function edit(id, v, label, who) { B().queueSave('submitRequest', { request: { type: 'edit_person', target_id: id, person: v, submitter: who || sender() } }, { label: label + ' of ' + P(id).name, opt: { t: 'edit', admin: admin(), id: id, person: v } }); }
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function waits(id, f) { var t = get('rm_gap_sent_v1')[id + ':' + f]; return !!t && Date.now() - t < 14 * 864e5; }
  function got(id, f) { if (window.RMTasks && window.RMTasks.got) window.RMTasks.got(id, f); }
  function phoneRow(id, brief) { // brief: the family card on Home shows it only while the number is missing
    var p = B() && B().ready() && P(id), me = p && B().meId(); if (!p || !(me || admin()) || B().isPh(p) || B().isDeceased(p) || (kid(p) && id !== me)) return ''; css();
    setTimeout(function () { ask(id); }, 0); return '<div class="ez-ph no-tr" data-ez-ph="' + esc(id) + '"' + (brief ? ' data-brief' : '') + '>' + rowHtml(id, brief) + '</div>';
  }
  /** Is a number missing? Asked once for each person while the page is open. */
  function ask(id) {
    if (PH[id] != null || PH['?' + id]) return; if (P(id).phone) { PH[id] = 0; return paintRow(id); } PH['?' + id] = 1;
    B().socialApiSoft('spinGap', { p: id }).then(function (r) { PH[id] = r && r.ph ? 1 : 0; paintRow(id); }).catch(function () { /* no internet: no row */ }).then(function () { PH['?' + id] = 0; });
  }
  function paintRow(id) { all('[data-ez-ph]').forEach(function (d) { if (d.getAttribute('data-ez-ph') === id) d.innerHTML = rowHtml(id, d.hasAttribute('data-brief')); }); }
  function rowHtml(id, brief) {
    var me = B().meId(), own = id === me, miss = PH[id] === 1; if (PH[id] == null) return '';
    if (!admin() && waits(id, 0)) return '<p>⏳ ' + esc(tr('The mobile number was sent. It waits for the admin.')) + '</p>'; if (!miss && (brief || (!own && !admin()))) return '';
    var w = own && miss && B().phoneOk(B().sender().phone) ? clean(B().sender().phone) : '';
    return '<b>📱 ' + esc(tr(own ? 'My mobile number' : 'Mobile number')) + (miss ? ' <i>' + esc(tr('is missing')) + '</i>' : '') + '</b><div class="ez-two">' + (w ? '<button type="button" class="btn ok" data-ez="pnum" data-n="' + esc(w) + '">✓ ' + esc(tf('Use {n}', { n: nice(w) })) + '</button>' : '') +
      (can() ? '<button type="button" class="btn ' + (miss && !w ? 'ok' : 'light') + '" data-ez="pick">📇 ' + esc(tr('Pick from my contacts')) + '</button>' : '') + '<button type="button" class="btn light" data-ez="type">✏️ ' + esc(tr(miss ? 'Type it' : 'Change the number')) + '</button></div><small>🔒 ' + esc(tr('Only the admin sees the number.')) + '</small>';
  }
  function openRow(d, v, from) {
    var id = d.getAttribute('data-ez-ph'); if (!known() && id !== B().meId()) { if (window.RMTasks) window.RMTasks.fix(id); return; }
    d.innerHTML = '<label>📱 ' + esc(tf('Mobile number of {n}', { n: P(id).name })) + '<input type="tel" inputmode="tel" autocomplete="' + (id === B().meId() ? 'tel' : 'off') + '" value="' + esc(v || '') + '"></label>' + (from ? '<small>📇 ' + esc(from) + '</small>' : '') + '<div class="error small" role="alert"></div><div class="ez-two"><button type="button" class="btn ok" data-ez="psave">✓ ' + esc(tr('Save')) + '</button><button type="button" class="btn light" data-ez="pno">' + esc(tr('Cancel')) + '</button></div>';
    var i = $('input', d); if (!v) i.focus(); i.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); saveRow(d); } };
  }
  function saveRow(d) {
    var id = d.getAttribute('data-ez-ph'), v = clean($('input', d).value), w = sender(), own = id === B().meId(); if (!v || !B().phoneOk(v)) { $('.error', d).textContent = tr('Please check the mobile number.'); $('input', d).focus(); return; }
    if (own && !admin() && !B().phoneOk(w.phone)) { w.phone = v; B().saveWho(w); }
    edit(id, { phone: v }, 'Mobile number', w); PH[id] = 0; got(id, 0); paintRow(id); B().toast(tr(admin() ? 'Saved ✓' : 'Thank you! The admin checks it.')); if (window.RMWeek && window.RMWeek.stale && B().meId()) window.RMWeek.stale();
  }

  /* ------------------------------ several children on one screen ------------------------------ */
  function openKids(id, other) {
    var p = P(id), S = B().S, x = B().less; if (!p || !x) return; css(); var sp = (S.unionsOf[id] || []).map(function (u) { return u.spouseId; }).filter(P), st = { o: other && P(other) ? other : sp.length === 1 ? sp[0] : '', set: !!(other && P(other)) || sp.length < 2 }, n = 0;
    if (B().navAs) B().navAs('ezkids' + id, function () { openKids(id, other); });
    var have = x.kidsOf(id).filter(function (k) { return !B().isPh(P(k)); }).map(function (k) { return P(k).name; }).concat(Object.keys(S.pendingById || {}).map(function (k) { return S.pendingById[k]; }).filter(function (q) { return q.father_id === id || q.mother_id === id; }).map(function (q) { return q.name; }));
    var one = function (nm, tel) { n++; return '<div class="ez-k" data-k><div class="ez-k1"><input data-kn autocapitalize="words" autocomplete="off" enterkeyhint="next" maxlength="80" value="' + esc(nm || '') + '" placeholder="' + esc(tr('Name')) + '" aria-label="' + esc(tr('Name') + ' ' + n) + '"><button type="button" class="link" data-ez="kdel" aria-label="' + esc(tr('Remove')) + '">✕</button></div>' +
      '<div class="ez-k2"><button type="button" data-ez="kg" data-g="male" aria-pressed="false">👦 ' + esc(tr('Son')) + '</button><button type="button" data-ez="kg" data-g="female" aria-pressed="false">👧 ' + esc(tr('Daughter')) + '</button><input data-ky inputmode="numeric" maxlength="4" placeholder="' + esc(tr('Birth year')) + '" aria-label="' + esc(tr('Birth year') + ' ' + n) + '"></div>' + (tel ? '<small data-tel="' + esc(tel) + '">📱 ' + esc(nice(tel)) + '</small>' : '') + '<div class="error small" role="alert"></div></div>'; };
    B().openSheet('<div class="bd no-tr" id="ezKids"><h2>👶 ' + esc(tf('Children of {n}', { n: p.name })) + '</h2>' + (sp.length ? '<p><b>' + esc(tr(p.gender === 'female' ? 'Who is the father?' : 'Who is the mother?')) + '</b></p><div class="qa-quick">' + sp.concat(['']).map(function (s) { return '<button type="button" class="qa-pchip" data-ez="kpar" data-id="' + esc(s) + '" aria-pressed="' + (st.set && st.o === s) + '">' + (s ? '💍 ' + esc(P(s).name) : esc(tr('Not known'))) + '</button>'; }).join('') + '</div>' : '') +
      (have.length ? '<p class="okbox">✓ ' + esc(tr('Already in the family tree:')) + ' <b>' + esc(have.join(', ')) + '</b></p>' : '') + '<p class="muted">' + esc(tr('One line for each child. The birth year can stay empty.')) + '</p>' + (can() ? '<button type="button" class="btn light ez-w" data-ez="kpick">📇 ' + esc(tr('Pick several from my contacts')) + '</button>' : '') +
      '<div id="ezKl">' + one() + one() + '</div><button type="button" class="btn light ez-w" data-ez="kadd">＋ ' + esc(tr('One more child')) + '</button>' + x.whoHtml('ezW') + '<div class="error small" id="ezErr" role="alert"></div><button type="button" class="btn ok ez-w ez-go" data-ez="ksave">✓ ' + esc(tr('Save all')) + '</button></div>');
    var box = $('#ezKids'), rows = function () { return all('[data-k]', box); }, val = function (r, k) { return $('[data-' + k + ']', r).value.replace(/\s+/g, ' ').trim(); }, L = $('#ezKl'), add = function (nm, tel) { L.insertAdjacentHTML('beforeend', one(nm, tel)); return rows().pop(); };
    $('#sheetContent').onclick = null; setTimeout(function () { var i = $('[data-kn]', box); if (i && i.isConnected) i.focus(); }, 80);
    box.addEventListener('input', function (e) { var r = e.target.closest('[data-k]'); if (r && val(r, 'kn') && r === rows().pop() && rows().length < 14) add(); });
    box.addEventListener('keydown', function (e) { if (e.key !== 'Enter' || !e.target.matches('[data-kn]')) return; e.preventDefault(); var l = rows(), k = l.indexOf(e.target.closest('[data-k]')); if (l[k + 1]) $('[data-kn]', l[k + 1]).focus(); });
    box.addEventListener('click', function (e) {
      var t = e.target.closest('[data-ez]'), k = t && t.getAttribute('data-ez'), r = t && t.closest('[data-k]'); if (!t) return;
      if (k === 'kg') { $('.error', r).textContent = ''; all('[data-ez=kg]', r).forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); }); }
      else if (k === 'kpar') { st.o = t.getAttribute('data-id'); st.set = true; all('[data-ez=kpar]', box).forEach(function (b) { b.setAttribute('aria-pressed', String(b === t)); }); }
      else if (k === 'kdel') { if (rows().length > 1) r.remove(); else $('[data-kn]', r).value = ''; } else if (k === 'kadd') $('[data-kn]', add()).focus();
      else if (k === 'kpick') select(true).then(function (l) { l = l.filter(function (c) { return c.name; }); if (!l.length) return; rows().forEach(function (q) { if (!val(q, 'kn')) q.remove(); }); l.forEach(function (c) { add(c.name, c.tel[0]); }); });
      else if (k === 'ksave') {
        var E = $('#ezErr'), l = rows().filter(function (q) { return val(q, 'kn'); }), bad = null, Y = new Date().getFullYear(), py = born(p); E.textContent = ''; if (!l.length) { E.textContent = tr('Write at least one name.'); return; } if (!st.set) { E.textContent = tr(p.gender === 'female' ? 'Tap the father above (or "Not known").' : 'Tap the mother above (or "Not known").'); return; }
        l.forEach(function (q, i) {
          var nm = val(q, 'kn'), y = val(q, 'ky'), er = x.dvName(nm, { not: [p.name] }), g = $('[data-ez=kg][aria-pressed=true]', q);
          var others = l.slice(0, i).map(function (o) { return val(o, 'kn'); }), eq = function (h) { return key(h) === key(nm); }; if (!er && have.some(eq)) er = 'Already in the family tree.'; if (!er && others.some(eq)) er = 'Written twice.';
          if (!er && !g) er = 'Tap son or daughter.';
          if (!er && y && (!/^(1[89]|20)\d\d$/.test(y) || +y > Y || (py && +y < py + 12))) er = 'Please check the birth year.';
          if (!er && q._near !== nm && have.concat(others).some(function (h) { return x.same(h, nm); })) { er = 'This sounds like a name that is already here. Is it another child? Then tap Save again.'; q._near = nm; } /* Safa and Safiya are two people */
          $('.error', q).textContent = er ? tr(er) : ''; if (er) bad = bad || q;
        });
        if (bad) { bad.scrollIntoView({ block: 'center' }); return; } var w = x.whoRead('ezW'); if (w.err) { E.textContent = tr(w.err); return; } if (box.done) return; box.done = 1;
        l.forEach(function (q) {
          var nm = val(q, 'kn'), tel = $('[data-tel]', q), y = val(q, 'ky'), op = B().newId(), c = { name: nm, gender: $('[data-ez=kg][aria-pressed=true]', q).getAttribute('data-g'), is_living: tel ? 'YES' : 'UNKNOWN' }, a = p.gender === 'female' ? 'mother' : 'father', b = a === 'father' ? 'mother' : 'father';
          c[a + '_id'] = id; c[a + '_type'] = 'biological'; if (st.o) { c[b + '_id'] = st.o; c[b + '_type'] = 'biological'; } if (y) c.birth_date = y; if (tel && !(y && Y - y < 18)) c.phone = tel.getAttribute('data-tel');
          B().queueSave('submitRequest', { request: { type: 'add_person', person: c, spouse: null, submitter: w.who, photo_data: '' } }, { op: op, label: 'Add ' + nm, opt: { t: 'add', admin: admin(), person: Object.assign({}, c, { id: x.tempId(op) }) } });
        });
        B().openSheet('<div class="bd no-tr ez-done"><div>🎉</div><h2>' + esc(tf(l.length === 1 ? '1 child added' : '{n} children added', { n: l.length })) + '</h2><p>' + esc(tr(admin() ? 'Saved ✓' : 'The admin checks it, then everybody can see it.')) + '</p><button type="button" class="btn ok ez-w" data-nav="' + esc(id) + '">🌳 ' + esc(tr('See the family')) + '</button></div>'); $('#sheetContent').onclick = null;
      }
    });
  }

  /* ------------------------------ places and "alive?" for many ------------------------------ */
  function rank() { var r = {}, me = B().meId(); if (me) { r[me] = 0; B().connectedOf(me).forEach(function (x, i) { r[x.id] = i + 1; }); } return function (id) { return r[id] == null ? 9999 : r[id]; }; }
  function real() { return B().S.data.people.filter(function (p) { return !B().isPh(p) && !/^T~/.test(p.id); }); }
  /** Relatives without a place, together with the nearest relative whose place is known (husband / wife, parents, children, brothers and sisters). */
  function homes() {
    var g = {}, R = rank(); real().forEach(function (p) { if (key(p.place) || waits(p.id, 3)) return; var a = near(p.id).slice(1).filter(function (q) { return key(q.place); })[0]; if (a) (g[a.id] = g[a.id] || { a: a, l: [], r: 9999 }).l.push(p); });
    return Object.keys(g).map(function (k) { g[k].l.concat(g[k].a).forEach(function (p) { g[k].r = Math.min(g[k].r, R(p.id)); }); return g[k]; }).sort(function (a, b) { return a.r - b.r || b.l.length - a.l.length; });
  }
  function unsure() { var s = get('rm_ez_al_v1'), R = rank(), me = B().meId(); return real().filter(function (p) { return p.id !== me && p.is_living !== 'YES' && p.is_living !== 'NO' && !p.death_date && !(s[p.id] && Date.now() - s[p.id] < 14 * 864e5); }).sort(function (a, b) { return R(a.id) - R(b.id); }); }
  function face(p) { return '<span class="ez-av">' + B().avatarInner(p) + '</span><span><b>' + esc(p.name) + '</b><small>' + esc(who(p)) + '</small></span>'; }
  function openPlaces(more) {
    css(); if (B().navAs) B().navAs('ezplaces', function () { openPlaces(more); }); var G = homes(), m = more || 6;
    B().openSheet('<div class="bd no-tr" id="ezPl"><h2>📍 ' + esc(tr('Who lives there too?')) + '</h2><p>' + esc(tr('Tap everybody who lives, or lived, at the same place as the relative in green. Leave out those you are not sure about.')) + '</p>' + (G.length ? G.slice(0, m).map(function (g) {
      return '<div class="ez-r" data-g><p class="ez-ok">📍 <b>' + esc(g.a.place) + '</b> · ' + esc(g.a.name) + '</p>' + (g.l.length > 1 ? '<button type="button" class="btn light ez-w" data-ez="pall">✓ ' + esc(tf('All {n} live there', { n: g.l.length })) + '</button>' : '') + g.l.map(function (p) { return '<button type="button" class="ez-c" data-ez="ptog" data-id="' + esc(p.id) + '" data-p="' + esc(g.a.place) + '" aria-pressed="false">' + face(p) + '<i></i></button>'; }).join('') + '</div>'; }).join('') : '<div class="okbox">🎉 ' + esc(tr('Nothing is missing. Wonderful!')) + '</div>') +
      (G.length > m ? '<p class="muted">' + esc(tf('Save first, then {n} more families follow.', { n: G.length - m })) + '</p>' : '') + (G.length ? '<button type="button" class="btn ok ez-w ez-go" data-ez="psend" disabled>✓ ' + esc(tr('Save')) + '</button>' : '') + '</div>'); $('#sheetContent').onclick = null; tally();
  }
  function openAlive() {
    css(); if (B().navAs) B().navAs('ezalive', openAlive); var l = unsure();
    B().openSheet('<div class="bd no-tr" id="ezAl"><h2>🌿 ' + esc(tr('Alive or passed away?')) + '</h2><p>' + esc(tr('One tap for each relative you know about. Leave out the others.')) + '</p>' + (l.length ? l.slice(0, 15).map(function (p) { return '<div class="ez-r" data-id="' + esc(p.id) + '"><div class="ez-c ez-f">' + face(p) + '</div><div class="ez-k2"><button type="button" data-ez="al" data-v="YES" aria-pressed="false">' + esc(tr('Alive')) + '</button><button type="button" data-ez="al" data-v="NO" aria-pressed="false">' + esc(tr('Passed away')) + '</button></div></div>'; }).join('') : '<div class="okbox">🎉 ' + esc(tr('Nothing is missing. Wonderful!')) + '</div>') +
      (l.length > 15 ? '<p class="muted">' + esc(tf('Save first, then {n} more follow.', { n: l.length - 15 })) + '</p>' : '') + (l.length ? '<button type="button" class="btn ok ez-w ez-go" data-ez="alsend" disabled>✓ ' + esc(tr('Save')) + '</button>' : '') + '</div>'); $('#sheetContent').onclick = null;
  }
  function tally() { var n = all('#ezPl [data-ez=ptog][aria-pressed=true], #ezAl [data-ez=al][aria-pressed=true]').length, b = $('#ezPl .ez-go, #ezAl .ez-go'); if (b) { b.disabled = !n; b.textContent = '✓ ' + tr('Save') + (n ? ' (' + n + ')' : ''); } all('#ezPl [data-ez=ptog]').forEach(function (c) { $('i', c).textContent = c.getAttribute('aria-pressed') === 'true' ? '✓' : ''; }); }
  function sendMany(alive) {
    if (!known()) { B().ensureMember(function () { if (known()) sendMany(alive); else if (window.RMTasks) window.RMTasks.fix(B().meId()); }, 'Log in'); return; }
    var w = sender(), l = all(alive ? '#ezAl [data-ez=al][aria-pressed=true]' : '#ezPl [data-ez=ptog][aria-pressed=true]').map(function (b) { return alive ? [b.closest('[data-id]').getAttribute('data-id'), { is_living: b.getAttribute('data-v') }] : [b.getAttribute('data-id'), { place: b.getAttribute('data-p') }]; }); if (!l.length) return; var s = get('rm_ez_al_v1');
    l.forEach(function (x) { edit(x[0], x[1], alive ? 'Alive or not' : 'Place', w); if (alive) s[x[0]] = Date.now(); else got(x[0], 3); }); if (alive) try { localStorage.setItem('rm_ez_al_v1', JSON.stringify(s)); } catch (e) { /* storage full */ }
    if (window.RMWeek && window.RMWeek.stale && B().meId()) window.RMWeek.stale(); B().toast(tf(admin() ? '{n} saved ✓' : 'Thank you! {n} answers sent. The admin checks them.', { n: l.length })); var left = alive ? unsure().length : homes().length; if (left) (alive ? openAlive : openPlaces)(); else { B().closeSheet(); B().rerenderHome(); }
  }
  /** One page with everything that can be filled in for many at once. f = only one kind (My tasks). */
  function rowsHtml(f) {
    var L = [], add = function (k, i, t, s) { L.push('<button type="button" class="ez-hub" data-ez="' + k + '"><i>' + i + '</i><span><b>' + esc(t) + '</b><small>' + esc(s) + '</small></span><u>›</u></button>'); }, n;
    if ((f == null || f === 3) && (n = homes().reduce(function (a, g) { return a + g.l.length; }, 0))) add('places', '📍', tr('Places of a whole family'), tf('{n} relatives: tap who lives at the same place', { n: n }));
    if (f == null && (n = unsure().length)) add('alive', '🌿', tr('Alive or passed away?'), tf('{n} relatives: one tap each', { n: n }));
    if (f == null && window.RMTasks && B().meId() && B().less && B().less.kidsOf(B().meId()).length) add('bdays', '🎂', tr('Birthdays of my family'), tr('All on one screen'));
    if (f == null && B().meId() && P(B().meId()) && !kid(P(B().meId()))) add('mykids', '👶', tr('Add my children'), tr('Several on one screen'));
    return L.join('');
  }
  function openHub() { B().ensureMember(function () { css(); if (B().navAs) B().navAs('ezhub', openHub); B().openSheet('<div class="bd no-tr"><h2>⚡ ' + esc(tr('Fill in many at once')) + '</h2><p>' + esc(tr('A few taps help the whole family. No long forms.')) + '</p>' + (window.RMSmart ? window.RMSmart.hubHtml() : '') + numbersHtml() + rowsHtml() + '</div>'); $('#sheetContent').onclick = null; }, 'Log in'); }

  /* ------------------------------ admin (English): approve simple changes together ------------------------------ */
  var EASY = { phone: '📱', place: '📍', birth_date: '🎂', photo_url: '📷', family_name: '🏠', alt_name: '🔤', instagram: '📸', is_living: '🌿', father_id: '👨', mother_id: '👩', father_type: '', mother_type: '', spouse: '💍' }; // RM_SMART: links that only fill an empty place
  /** Only fills in what was empty, no warning, no conflict, nobody was asked about it. */
  function simple(r) { return r.type === 'edit_person' && !r.conflict && !r.warnings.length && !r.duplicates.length && !/^❓/.test(r.note || '') && r.diff.length > 0 && r.diff.every(function (d) { return EASY[d.field] != null && (!String(d.before || '').trim() || (d.field === 'is_living' && d.before === 'UNKNOWN')) && String(d.after || '').trim(); }); }
  function adminBar(list) {
    if (!B()) return ''; var l = (list || []).filter(simple); if (l.length < 2) return ''; css();
    return '<details class="ez-adm"><summary>⚡ <b>' + l.length + ' simple changes</b> <span>that only fill in what was empty. Check them in one list.</span></summary>' + l.map(function (r) {
      return '<label><input type="checkbox" checked value="' + esc(r.id) + '"><span><b class="no-tr">' + esc((P(r.target_id) || {}).name || r.summary.split(':')[0]) + '</b>' + r.diff.filter(function (d) { return EASY[d.field]; }).map(function (d) { return '<span class="no-tr">' + EASY[d.field] + ' ' + (d.field === 'photo_url' ? (/^https:\/\//i.test(d.after) ? '<img src="' + esc(d.after) + '" alt="New photo" referrerpolicy="no-referrer">' : 'photo') : esc(d.field === 'is_living' ? (d.after === 'NO' ? 'Passed away' : 'Alive') : d.after)) + '</span>'; }).join('') + '<small>from <span class="no-tr">' + esc(r.submitter_name) + '</span></small></span></label>'; }).join('') +
      '<button type="button" class="btn ok ez-w" data-ez="approve">✓ Approve the ticked ones</button></details>';
  }
  function approve(b) {
    var d = b.closest('.ez-adm'), ids = all('input:checked', d).map(function (i) { return i.value; }), n = 0; if (!ids.length) { B().toast('Tick at least one.', true); return; }
    ids.forEach(function (id) { var c = all('#admin-queue .req').filter(function (x) { return x.getAttribute('data-id') === id; })[0]; if (c) { B().adminDecide(c, 'approve'); n++; } }); var left = $('#admin-queue .ez-adm'); if (left) left.remove(); B().toast(n + ' approved ✓');
  }
  function adminTools() { css(); var b = $('#ezAdmin'); if (b) b.innerHTML = '<h3>📇 Fill in many at once</h3>' + (numbersHtml() || '<p>Your browser cannot open the contacts. Open RootMap in <b>Chrome on an Android phone</b>, then this page shows the button. iPhones and computers do not allow it.</p>') + '<div class="no-tr">' + rowsHtml() + '</div>'; }

  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-ez]'), ph = B() && e.target.closest && e.target.closest('.ez-ph'); if (!t) { if (ph) e.stopPropagation(); return; } if (/^k/.test(t.getAttribute('data-ez'))) return; /* the children page has its own taps */ var k = t.getAttribute('data-ez'); e.preventDefault(); e.stopPropagation();
    if (k === 'many') many(); else if (k === 'more') many(true); else if (k === 'save') save(); else if (k === 'approve') approve(t);
    else if (k === 'pick') pick(t, function (n, v) { if (v) openRow(ph, v, n); }); else if (k === 'type') openRow(ph, ''); else if (k === 'pnum') openRow(ph, t.getAttribute('data-n')); else if (k === 'psave') saveRow(ph); else if (k === 'pno') paintRow(ph.getAttribute('data-ez-ph'));
    else if (k === 'hub') openHub(); else if (k === 'places') openPlaces(); else if (k === 'alive') openAlive(); else if (k === 'bdays') window.RMTasks.kids(); else if (k === 'mykids') openKids(B().meId());
    else if (k === 'ptog') { t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true')); tally(); } else if (k === 'pall') { var cs = all('[data-ez=ptog]', t.closest('[data-g]')), off = cs.every(function (c) { return c.getAttribute('aria-pressed') === 'true'; }); cs.forEach(function (c) { c.setAttribute('aria-pressed', String(!off)); }); tally(); }
    else if (k === 'al') { var on = t.getAttribute('aria-pressed') !== 'true'; all('[data-ez=al]', t.parentNode).forEach(function (c) { c.setAttribute('aria-pressed', String(on && c === t)); }); tally(); } else if (k === 'psend') sendMany(false); else if (k === 'alsend') sendMany(true);
    else if (k === 'to') { var r = t.closest('[data-c]'), c = K.l[+r.getAttribute('data-c')], id = t.getAttribute('data-id'); c.to = c.to === id ? '' : id; K.l.forEach(function (x, i) { if (x !== c && c.to && x.to === c.to) { x.to = ''; var o = $('[data-c="' + i + '"] .ez-s'); if (o) o.innerHTML = chips(x); } }); $('.ez-s', r).innerHTML = chips(c); count(); }
  }, true);
  document.addEventListener('change', function (e) { var r = e.target.matches && e.target.matches('.ez-h select') && e.target.closest('[data-c]'); if (r) K.l[+r.getAttribute('data-c')].n = e.target.value; });

  function css() {
    if (B().addWords) B().addWords(WORDS); if (window.RMBday) window.RMBday.css(); if ($('#ezCss')) return; var s = document.createElement('style'); s.id = 'ezCss';
    s.textContent = '.ez-b{display:block;width:100%;min-height:46px;margin:8px 0 0}.ez-w{width:100%;min-height:48px;margin:8px 0 0}label[hidden]+.ez-b,.ez-tel[hidden],.ez-p[hidden]{display:none}.ez-nums{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.ez-nums span{width:100%;font-weight:600}.ez-tel{display:flex;align-items:center;gap:8px;background:#e6f7ee;border-radius:10px;padding:4px 4px 4px 12px;margin:8px 0;font-size:15px}.ez-tel span{flex:1;min-width:0;overflow-wrap:anywhere}.ez-tel .link{min-width:44px;min-height:44px}.ez-p{margin:8px 0 0}.ez-p .qa-pchip{min-height:44px;max-width:100%;overflow-wrap:anywhere}' +
      '.ez-card{border:1px solid #a9d9bd;background:#f3fbf6;border-radius:14px;padding:12px;margin:10px 0}.ez-card b{font-size:16.5px}.ez-card p{margin:4px 0 0;font-size:15px;line-height:1.4}.ez-card small{display:block;margin-top:8px;font-size:13.5px;color:#51606f}.ez-r{border:1px solid var(--line);border-radius:14px;background:#fff;padding:10px 12px;margin:10px 0}.ez-h{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 10px}.ez-h b{font-size:17px;overflow-wrap:anywhere;min-width:0}.ez-h span{color:#51606f}.ez-h select{width:auto;min-height:44px;font-size:16px;margin:0}.ez-r input{width:100%;min-height:46px;font-size:16px;margin:8px 0 0}.ez-r p{margin:6px 0 0}.ez-ok{color:#1b5e33}' +
      '.ez-c{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;text-align:left;border:1px solid var(--line);border-radius:12px;background:#fff;padding:6px 10px;margin-top:6px;font:inherit;color:inherit;cursor:pointer}.ez-c[aria-pressed=true]{border:2px solid #1b7f4b;background:#e6f7ee;padding:5px 9px}.ez-c:disabled{opacity:.65}.ez-c>span:nth-child(2){flex:1;min-width:0;overflow-wrap:anywhere}.ez-c small{display:block;color:#51606f;font-size:13.5px}.ez-c i{font-style:normal;font-weight:700;color:#1b7f4b;font-size:20px}.ez-av{width:38px;height:38px;border-radius:50%;overflow:hidden;flex:none;display:inline-flex;align-items:center;justify-content:center;background:#e8eef7;color:#1d3557;font-weight:700}.ez-av img{width:100%;height:100%;object-fit:cover}.ez-go{position:sticky;bottom:0;min-height:52px;font-size:17px}' +
      '.ez-adm{border:2px solid #1b7f4b;border-radius:14px;background:#f3fbf6;padding:10px 12px;margin:0 0 12px}.ez-adm summary{min-height:44px;cursor:pointer;line-height:1.5}.ez-adm label{display:flex;gap:12px;align-items:center;border-top:1px solid var(--line);padding:10px 0;margin:0;font-weight:400}.ez-adm label>input{width:24px;height:24px;margin:0;flex:none}.ez-adm label>span{min-width:0}.ez-adm label>span>*{display:block;overflow-wrap:anywhere}.ez-adm img{width:56px;height:56px;object-fit:cover;border-radius:8px;vertical-align:middle}.ez-adm small{color:#51606f}';
    s.textContent += '.ez-ph:empty{display:none}.ez-ph{border:1px solid var(--line);border-radius:12px;background:#f8fafc;padding:10px 12px;margin:10px 0;text-align:left}.ez-ph i{font-style:normal;font-weight:600;color:#9a4a00}.ez-ph p{margin:0}.ez-ph small{display:block;color:#51606f;font-size:13.5px;margin-top:6px}.ez-ph label{display:block;margin:0;overflow-wrap:anywhere}.ez-ph input{width:100%;min-height:48px;font-size:17px;margin-top:4px}.ez-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:8px;margin-top:8px}.ez-two .btn{min-height:46px;margin:0}.ez-ph .ez-nums{grid-column:1/-1;margin:0}' +
      '.ez-k{border:1px solid var(--line);border-radius:12px;padding:8px 10px;margin:8px 0;background:#fff}.ez-k1{display:flex;gap:4px}.ez-k1 input{flex:1;min-width:0;min-height:48px;font-size:17px;margin:0}.ez-k1 .link{min-width:44px}.ez-k2{display:grid;grid-template-columns:repeat(auto-fit,minmax(92px,1fr));gap:8px;margin-top:8px}.ez-k2 button,.ez-k2 input{min-height:46px;margin:0;border:1px solid var(--line);border-radius:12px;background:#fff;font:inherit;color:inherit;width:100%;min-width:0;padding:4px 8px}.ez-k2 input{font-size:16px}.ez-k2 [aria-pressed=true],#ezKids .qa-pchip[aria-pressed=true]{border:2px solid #1b7f4b;background:#e6f7ee;font-weight:700}.ez-k small,.ez-tl{display:block;color:#51606f;font-size:14px;margin-top:4px}#ezKids .qa-pchip{min-height:44px}' +
      '.ez-hub{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;text-align:left;border:1px solid var(--line);border-radius:14px;background:#fff;padding:10px 12px;margin:8px 0;font:inherit;color:inherit;cursor:pointer}.ez-hub i{font-style:normal;font-size:24px}.ez-hub span{flex:1;min-width:0;overflow-wrap:anywhere}.ez-hub small{display:block;color:#51606f;font-size:14px}.ez-hub u{text-decoration:none;font-size:22px}.ez-f{border:0;padding:0;margin:0;cursor:default}.ez-done{text-align:center}.ez-done>div{font-size:48px}.ez-go:disabled{opacity:1;background:#8a97a3}';
    document.head.appendChild(s);
  }
  window.RMEasy = { phoneRow: phoneRow, kids: openKids, places: openPlaces, alive: openAlive, hub: openHub, /* RM_LESS2 */ can: can, clean: clean, pick: pick, x: { near: near, key: key, waits: waits, unsure: unsure, rank: rank, known: known, sender: sender, edit: edit, got: got, css: css }, bulkHtml: bulkHtml, adminBar: adminBar, adminTools: adminTools, scan: scan };

  /* Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) */
  var WORDS = {
    'Pick from my contacts': ['എന്റെ കോൺടാക്ടിൽ നിന്ന് എടുക്കൂ', 'मेरे कॉन्टैक्ट से चुनें', 'ನನ್ನ ಸಂಪರ್ಕಗಳಿಂದ ಆರಿಸಿ'],
    'The contacts could not be opened. Please type the number.': ['കോൺടാക്ട് തുറക്കാൻ കഴിഞ്ഞില്ല. നമ്പർ ടൈപ്പ് ചെയ്യൂ.', 'कॉन्टैक्ट नहीं खुल सके। कृपया नंबर लिखें।', 'ಸಂಪರ್ಕಗಳನ್ನು ತೆರೆಯಲಾಗಲಿಲ್ಲ. ಸಂಖ್ಯೆಯನ್ನು ಟೈಪ್ ಮಾಡಿ.'],
    'This contact has no mobile number.': ['ഈ കോൺടാക്ടിൽ മൊബൈൽ നമ്പർ ഇല്ല.', 'इस कॉन्टैक्ट में मोबाइल नंबर नहीं है।', 'ಈ ಸಂಪರ್ಕದಲ್ಲಿ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಇಲ್ಲ.'],
    'Which number of {n}?': ['{n}: ഏത് നമ്പർ?', '{n} का कौन सा नंबर?', '{n}: ಯಾವ ಸಂಖ್ಯೆ?'],
    '{n} is added too. Only the admin sees it.': ['{n} കൂടി ചേർക്കും. അഡ്മിൻ മാത്രമേ കാണൂ.', '{n} भी जुड़ेगा। केवल एडमिन देखता है।', '{n} ಕೂಡ ಸೇರುತ್ತದೆ. ಅಡ್ಮಿನ್ ಮಾತ್ರ ನೋಡುತ್ತಾರೆ.'],
    'Remove the number': ['നമ്പർ മാറ്റൂ', 'नंबर हटाएँ', 'ಸಂಖ್ಯೆ ತೆಗೆಯಿರಿ'],
    'Add many numbers at once': ['ഒരുമിച്ച് പല നമ്പറുകൾ ചേർക്കൂ', 'एक साथ कई नंबर जोड़ें', 'ಒಟ್ಟಿಗೆ ಹಲವು ಸಂಖ್ಯೆ ಸೇರಿಸಿ'],
    'Choose your relatives in your contacts. We find them in the tree, you check, and one tap saves them all.': ['കോൺടാക്ടിൽ നിന്ന് ബന്ധുക്കളെ തിരഞ്ഞെടുക്കൂ. ഞങ്ങൾ അവരെ വംശവൃക്ഷത്തിൽ കണ്ടെത്തും, നിങ്ങൾ പരിശോധിക്കൂ, ഒറ്റ ടാപ്പിൽ എല്ലാം സേവ് ആകും.', 'अपने कॉन्टैक्ट में रिश्तेदार चुनें। हम उन्हें वंश वृक्ष में ढूँढते हैं, आप जाँचें, और एक टैप से सब सेव हो जाते हैं।', 'ನಿಮ್ಮ ಸಂಪರ್ಕಗಳಲ್ಲಿ ಸಂಬಂಧಿಕರನ್ನು ಆರಿಸಿ. ನಾವು ಅವರನ್ನು ವಂಶವೃಕ್ಷದಲ್ಲಿ ಹುಡುಕುತ್ತೇವೆ, ನೀವು ಪರಿಶೀಲಿಸಿ, ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಎಲ್ಲವೂ ಉಳಿಯುತ್ತವೆ.'],
    'Choose from my contacts': ['കോൺടാക്ടിൽ നിന്ന് തിരഞ്ഞെടുക്കൂ', 'मेरे कॉन्टैक्ट से चुनें', 'ಸಂಪರ್ಕಗಳಿಂದ ಆರಿಸಿ'],
    'Only the numbers you confirm are sent, and only the admin sees them.': ['നിങ്ങൾ ഉറപ്പിക്കുന്ന നമ്പറുകൾ മാത്രമേ അയക്കൂ. അഡ്മിൻ മാത്രമേ അവ കാണൂ.', 'केवल वे नंबर भेजे जाते हैं जिन्हें आप पक्का करते हैं, और केवल एडमिन उन्हें देखता है।', 'ನೀವು ಖಚಿತಪಡಿಸಿದ ಸಂಖ್ಯೆಗಳು ಮಾತ್ರ ಹೋಗುತ್ತವೆ, ಅಡ್ಮಿನ್ ಮಾತ್ರ ನೋಡುತ್ತಾರೆ.'],
    'No internet. Please try again.': ['ഇന്റർനെറ്റ് ഇല്ല. വീണ്ടും ശ്രമിക്കൂ.', 'इंटरनेट नहीं है। फिर कोशिश करें।', 'ಇಂಟರ್ನೆಟ್ ಇಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'],
    'One moment…': ['ഒരു നിമിഷം…', 'एक पल…', 'ಒಂದು ಕ್ಷಣ…'],
    'Who is who?': ['ആര് ആരാണ്?', 'कौन कौन है?', 'ಯಾರು ಯಾರು?'],
    'Tap the right relative for each contact. Leave out those who are not in the tree.': ['ഓരോ കോൺടാക്ടിനും ശരിയായ ബന്ധുവിനെ ടാപ്പ് ചെയ്യൂ. വൃക്ഷത്തിൽ ഇല്ലാത്തവരെ വിട്ടേക്കൂ.', 'हर कॉन्टैक्ट के लिए सही रिश्तेदार पर टैप करें। जो वृक्ष में नहीं हैं उन्हें छोड़ दें।', 'ಪ್ರತಿ ಸಂಪರ್ಕಕ್ಕೂ ಸರಿಯಾದ ಸಂಬಂಧಿಯನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ. ವೃಕ್ಷದಲ್ಲಿ ಇಲ್ಲದವರನ್ನು ಬಿಡಿ.'],
    'Choose more contacts': ['കൂടുതൽ കോൺടാക്ടുകൾ തിരഞ്ഞെടുക്കൂ', 'और कॉन्टैक्ट चुनें', 'ಇನ್ನಷ್ಟು ಸಂಪರ್ಕ ಆರಿಸಿ'],
    '{n} already has a number.': ['{n}: നമ്പർ നേരത്തേ ഉണ്ട്.', '{n} का नंबर पहले से है।', '{n}: ಸಂಖ್ಯೆ ಈಗಾಗಲೇ ಇದೆ.'],
    'Has a number already, or is a child': ['നമ്പർ നേരത്തേ ഉണ്ട്, അല്ലെങ്കിൽ കുട്ടിയാണ്', 'नंबर पहले से है, या बच्चा है', 'ಸಂಖ್ಯೆ ಈಗಾಗಲೇ ಇದೆ, ಅಥವಾ ಮಗು'],
    'Somebody else? Type the name in the tree': ['വേറെ ആരെങ്കിലുമാണോ? വൃക്ഷത്തിലെ പേര് എഴുതൂ', 'कोई और? वृक्ष वाला नाम लिखें', 'ಬೇರೆ ಯಾರಾದರೂ? ವೃಕ್ಷದಲ್ಲಿರುವ ಹೆಸರು ಬರೆಯಿರಿ'],
    'Nobody found with this name.': ['ഈ പേരിൽ ആരെയും കണ്ടില്ല.', 'इस नाम से कोई नहीं मिला।', 'ಈ ಹೆಸರಿನಲ್ಲಿ ಯಾರೂ ಸಿಗಲಿಲ್ಲ.'],
    'Not found by the name.': ['പേര് വെച്ച് കണ്ടെത്തിയില്ല.', 'नाम से नहीं मिला।', 'ಹೆಸರಿನಿಂದ ಸಿಗಲಿಲ್ಲ.'],
    'Save 1 number': ['1 നമ്പർ സേവ് ചെയ്യൂ', '1 नंबर सेव करें', '1 ಸಂಖ್ಯೆ ಉಳಿಸಿ'],
    'Save {n} numbers': ['{n} നമ്പറുകൾ സേവ് ചെയ്യൂ', '{n} नंबर सेव करें', '{n} ಸಂಖ್ಯೆಗಳನ್ನು ಉಳಿಸಿ'],
    'Thank you! {n} numbers sent. The admin checks them.': ['നന്ദി! {n} നമ്പറുകൾ അയച്ചു. അഡ്മിൻ പരിശോധിക്കും.', 'धन्यवाद! {n} नंबर भेजे गए। एडमिन जाँच करेगा।', 'ಧನ್ಯವಾದ! {n} ಸಂಖ್ಯೆಗಳನ್ನು ಕಳುಹಿಸಲಾಗಿದೆ. ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸುತ್ತಾರೆ.'],
    '{n} numbers saved ✓': ['{n} നമ്പറുകൾ സേവ് ചെയ്തു ✓', '{n} नंबर सेव हुए ✓', '{n} ಸಂಖ್ಯೆಗಳು ಉಳಿದಿವೆ ✓'],
    'married to {n}': ['{n} എന്നയാളുടെ ജീവിതപങ്കാളി', '{n} से विवाहित', '{n} ಅವರ ಸಂಗಾತಿ'],
    'child of {n}': ['{n} എന്നയാളുടെ മകൻ / മകൾ', '{n} की संतान', '{n} ಅವರ ಮಗ / ಮಗಳು'],
    'Your mobile number, once': ['നിങ്ങളുടെ മൊബൈൽ നമ്പർ, ഒരിക്കൽ മാത്രം', 'आपका मोबाइल नंबर, एक बार', 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ, ಒಮ್ಮೆ ಮಾತ್ರ'],
    'Please type your mobile number above.': ['മുകളിൽ നിങ്ങളുടെ മൊബൈൽ നമ്പർ എഴുതൂ.', 'कृपया ऊपर अपना मोबाइल नंबर लिखें।', 'ಮೇಲೆ ನಿಮ್ಮ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಬರೆಯಿರಿ.'],
    'The mobile number was sent. It waits for the admin.': ['മൊബൈൽ നമ്പർ അയച്ചു. അഡ്മിന്റെ അംഗീകാരം കാത്തിരിക്കുന്നു.', 'मोबाइल नंबर भेज दिया गया। एडमिन की मंज़ूरी बाकी है।', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಕಳುಹಿಸಲಾಗಿದೆ. ಅಡ್ಮಿನ್ ಅನುಮತಿ ಬಾಕಿ ಇದೆ.'],
    'My mobile number': ['എന്റെ മൊബൈൽ നമ്പർ', 'मेरा मोबाइल नंबर', 'ನನ್ನ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ'],
    'is missing': ['ഇല്ല', 'नहीं है', 'ಇಲ್ಲ'],
    'Use {n}': ['{n} മതി', '{n} लगाएँ', '{n} ಬಳಸಿ'],
    'Type it': ['ടൈപ്പ് ചെയ്യാം', 'खुद लिखें', 'ಟೈಪ್ ಮಾಡಿ'],
    'Change the number': ['നമ്പർ മാറ്റാം', 'नंबर बदलें', 'ಸಂಖ್ಯೆ ಬದಲಿಸಿ'],
    'Only the admin sees the number.': ['നമ്പർ അഡ്മിൻ മാത്രമേ കാണൂ.', 'नंबर केवल एडमिन देखता है।', 'ಸಂಖ್ಯೆಯನ್ನು ಅಡ್ಮಿನ್ ಮಾತ್ರ ನೋಡುತ್ತಾರೆ.'],
    'Mobile number of {n}': ['{n}: മൊബൈൽ നമ്പർ', '{n} का मोबाइल नंबर', '{n}: ಮೊಬೈಲ್ ಸಂಖ್ಯೆ'],
    'Save': ['സേവ് ചെയ്യൂ', 'सेव करें', 'ಉಳಿಸಿ'],
    'Cancel': ['വേണ്ട', 'रद्द करें', 'ರದ್ದುಮಾಡಿ'],
    'Remove': ['മാറ്റൂ', 'हटाएँ', 'ತೆಗೆಯಿರಿ'],
    'Please check the mobile number.': ['മൊബൈൽ നമ്പർ പരിശോധിക്കൂ.', 'कृपया मोबाइल नंबर जाँचें।', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.'],
    'Saved ✓': ['സേവ് ചെയ്തു ✓', 'सेव हो गया ✓', 'ಉಳಿಸಲಾಗಿದೆ ✓'],
    'Thank you! The admin checks it.': ['നന്ദി! അഡ്മിൻ പരിശോധിക്കും.', 'धन्यवाद! एडमिन जाँच करेगा।', 'ಧನ್ಯವಾದ! ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸುತ್ತಾರೆ.'],
    'Pick several from my contacts': ['കോൺടാക്ടിൽ നിന്ന് പലരെ എടുക്കൂ', 'कॉन्टैक्ट से कई लोग चुनें', 'ಸಂಪರ್ಕಗಳಿಂದ ಹಲವರನ್ನು ಆರಿಸಿ'],
    'Children of {n}': ['{n}: മക്കൾ', '{n} के बच्चे', '{n} ಅವರ ಮಕ್ಕಳು'],
    'Name': ['പേര്', 'नाम', 'ಹೆಸರು'],
    'Son': ['മകൻ', 'बेटा', 'ಮಗ'],
    'Daughter': ['മകൾ', 'बेटी', 'ಮಗಳು'],
    'Birth year': ['ജനിച്ച വർഷം', 'जन्म वर्ष', 'ಹುಟ್ಟಿದ ವರ್ಷ'],
    'Not known': ['അറിയില്ല', 'पता नहीं', 'ಗೊತ್ತಿಲ್ಲ'],
    'Who is the father?': ['പിതാവ് ആരാണ്?', 'पिता कौन हैं?', 'ತಂದೆ ಯಾರು?'],
    'Who is the mother?': ['മാതാവ് ആരാണ്?', 'माता कौन हैं?', 'ತಾಯಿ ಯಾರು?'],
    'Already in the family tree:': ['വംശവൃക്ഷത്തിൽ ഇതിനകം ഉള്ളവർ:', 'वंश वृक्ष में पहले से:', 'ವಂಶವೃಕ್ಷದಲ್ಲಿ ಈಗಾಗಲೇ ಇರುವವರು:'],
    'One line for each child. The birth year can stay empty.': ['ഓരോ കുട്ടിക്കും ഒരു വരി. ജനിച്ച വർഷം ഒഴിച്ചിടാം.', 'हर बच्चे के लिए एक पंक्ति। जन्म वर्ष खाली छोड़ सकते हैं।', 'ಪ್ರತಿ ಮಗುವಿಗೂ ಒಂದು ಸಾಲು. ಹುಟ್ಟಿದ ವರ್ಷ ಖಾಲಿ ಬಿಡಬಹುದು.'],
    'One more child': ['ഒരു കുട്ടി കൂടി', 'एक और बच्चा', 'ಇನ್ನೊಂದು ಮಗು'],
    'Save all': ['എല്ലാം സേവ് ചെയ്യൂ', 'सब सेव करें', 'ಎಲ್ಲವನ್ನೂ ಉಳಿಸಿ'],
    'Write at least one name.': ['ഒരു പേരെങ്കിലും എഴുതൂ.', 'कम से कम एक नाम लिखें।', 'ಕನಿಷ್ಠ ಒಂದು ಹೆಸರು ಬರೆಯಿರಿ.'],
    'Tap son or daughter.': ['മകൻ അല്ലെങ്കിൽ മകൾ ടാപ്പ് ചെയ്യൂ.', 'बेटा या बेटी पर टैप करें।', 'ಮಗ ಅಥವಾ ಮಗಳು ಟ್ಯಾಪ್ ಮಾಡಿ.'],
    'Please check the birth year.': ['ജനിച്ച വർഷം പരിശോധിക്കൂ.', 'कृपया जन्म वर्ष जाँचें।', 'ಹುಟ್ಟಿದ ವರ್ಷವನ್ನು ಪರಿಶೀಲಿಸಿ.'],
    'This sounds like a name that is already here. Is it another child? Then tap Save again.': ['ഇത് ഇവിടെയുള്ള ഒരു പേരിനോട് സാമ്യമുള്ളതാണ്. വേറെ കുട്ടിയാണോ? എങ്കിൽ വീണ്ടും സേവ് ടാപ്പ് ചെയ്യൂ.', 'यह नाम यहाँ मौजूद एक नाम जैसा लगता है। क्या यह दूसरा बच्चा है? तो फिर से सेव पर टैप करें।', 'ಇದು ಇಲ್ಲಿರುವ ಒಂದು ಹೆಸರಿನಂತೆ ಕೇಳಿಸುತ್ತದೆ. ಇದು ಬೇರೆ ಮಗುವೇ? ಹಾಗಾದರೆ ಮತ್ತೆ ಉಳಿಸಿ ಟ್ಯಾಪ್ ಮಾಡಿ.'],
    'This sounds like a name that is already here. Is it another person? Then tap Save again.': ['ഇത് ഇവിടെയുള്ള ഒരു പേരിനോട് സാമ്യമുള്ളതാണ്. വേറെ ആളാണോ? എങ്കിൽ വീണ്ടും സേവ് ടാപ്പ് ചെയ്യൂ.', 'यह नाम यहाँ मौजूद एक नाम जैसा लगता है। क्या यह कोई और है? तो फिर से सेव पर टैप करें।', 'ಇದು ಇಲ್ಲಿರುವ ಒಂದು ಹೆಸರಿನಂತೆ ಕೇಳಿಸುತ್ತದೆ. ಇದು ಬೇರೆ ವ್ಯಕ್ತಿಯೇ? ಹಾಗಾದರೆ ಮತ್ತೆ ಉಳಿಸಿ ಟ್ಯಾಪ್ ಮಾಡಿ.'],
    '1 child added': ['1 കുട്ടിയെ ചേർത്തു', '1 बच्चा जोड़ा गया', '1 ಮಗು ಸೇರಿಸಲಾಗಿದೆ'],
    '{n} children added': ['{n} കുട്ടികളെ ചേർത്തു', '{n} बच्चे जोड़े गए', '{n} ಮಕ್ಕಳನ್ನು ಸೇರಿಸಲಾಗಿದೆ'],
    'The admin checks it, then everybody can see it.': ['അഡ്മിൻ പരിശോധിച്ച ശേഷം എല്ലാവർക്കും കാണാം.', 'एडमिन जाँच करेगा, फिर सब देख सकेंगे।', 'ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸಿದ ನಂತರ ಎಲ್ಲರೂ ನೋಡಬಹುದು.'],
    'See the family': ['കുടുംബം കാണൂ', 'परिवार देखें', 'ಕುಟುಂಬ ನೋಡಿ'],
    'Who lives there too?': ['അവിടെ വേറെ ആരൊക്കെ താമസിക്കുന്നു?', 'वहाँ और कौन रहता है?', 'ಅಲ್ಲಿ ಇನ್ನೂ ಯಾರು ವಾಸಿಸುತ್ತಾರೆ?'],
    'Tap everybody who lives, or lived, at the same place as the relative in green. Leave out those you are not sure about.': ['പച്ച നിറത്തിലുള്ള ബന്ധുവിന്റെ അതേ സ്ഥലത്ത് താമസിക്കുന്ന, അല്ലെങ്കിൽ താമസിച്ചിരുന്ന എല്ലാവരെയും ടാപ്പ് ചെയ്യൂ. ഉറപ്പില്ലാത്തവരെ വിട്ടേക്കൂ.', 'हरे रंग वाले रिश्तेदार की जगह पर जो भी रहते हैं या रहते थे, उन पर टैप करें। जिनका पक्का पता नहीं, उन्हें छोड़ दें।', 'ಹಸಿರು ಬಣ್ಣದ ಸಂಬಂಧಿಯ ಅದೇ ಸ್ಥಳದಲ್ಲಿ ವಾಸಿಸುವ ಅಥವಾ ವಾಸಿಸಿದ್ದ ಎಲ್ಲರನ್ನೂ ಟ್ಯಾಪ್ ಮಾಡಿ. ಖಚಿತವಿಲ್ಲದವರನ್ನು ಬಿಡಿ.'],
    'All {n} live there': ['{n} പേരും അവിടെ', 'सभी {n} वहीं', 'ಎಲ್ಲಾ {n} ಜನ ಅಲ್ಲೇ'],
    'Save first, then {n} more families follow.': ['ആദ്യം സേവ് ചെയ്യൂ, പിന്നെ {n} കുടുംബങ്ങൾ കൂടി വരും.', 'पहले सेव करें, फिर {n} और परिवार आएँगे।', 'ಮೊದಲು ಉಳಿಸಿ, ನಂತರ ಇನ್ನೂ {n} ಕುಟುಂಬಗಳು ಬರುತ್ತವೆ.'],
    'Save first, then {n} more follow.': ['ആദ്യം സേവ് ചെയ്യൂ, പിന്നെ {n} പേർ കൂടി വരും.', 'पहले सेव करें, फिर {n} और आएँगे।', 'ಮೊದಲು ಉಳಿಸಿ, ನಂತರ ಇನ್ನೂ {n} ಜನ ಬರುತ್ತಾರೆ.'],
    'Nothing is missing. Wonderful!': ['ഒന്നും ബാക്കിയില്ല. വളരെ നല്ലത്!', 'कुछ भी बाकी नहीं। बहुत बढ़िया!', 'ಏನೂ ಬಾಕಿ ಇಲ್ಲ. ಅದ್ಭುತ!'],
    'Alive or passed away?': ['ജീവിച്ചിരിക്കുന്നോ, മരിച്ചോ?', 'जीवित हैं या गुज़र गए?', 'ಬದುಕಿದ್ದಾರೆಯೇ, ತೀರಿಕೊಂಡಿದ್ದಾರೆಯೇ?'],
    'One tap for each relative you know about. Leave out the others.': ['അറിയാവുന്ന ഓരോ ബന്ധുവിനും ഒരു ടാപ്പ്. മറ്റുള്ളവരെ വിട്ടേക്കൂ.', 'जिनके बारे में पता है, हर एक के लिए एक टैप। बाकी छोड़ दें।', 'ನಿಮಗೆ ಗೊತ್ತಿರುವ ಪ್ರತಿ ಸಂಬಂಧಿಗೆ ಒಂದು ಟ್ಯಾಪ್. ಉಳಿದವರನ್ನು ಬಿಡಿ.'],
    'Alive': ['ജീവിച്ചിരിക്കുന്നു', 'जीवित', 'ಬದುಕಿದ್ದಾರೆ'],
    'Passed away': ['മരിച്ചുപോയി', 'गुज़र गए', 'ತೀರಿಕೊಂಡಿದ್ದಾರೆ'],
    '{n} saved ✓': ['{n} സേവ് ചെയ്തു ✓', '{n} सेव हुए ✓', '{n} ಉಳಿದಿವೆ ✓'],
    'Thank you! {n} answers sent. The admin checks them.': ['നന്ദി! {n} ഉത്തരങ്ങൾ അയച്ചു. അഡ്മിൻ പരിശോധിക്കും.', 'धन्यवाद! {n} जवाब भेजे गए। एडमिन जाँच करेगा।', 'ಧನ್ಯವಾದ! {n} ಉತ್ತರಗಳನ್ನು ಕಳುಹಿಸಲಾಗಿದೆ. ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸುತ್ತಾರೆ.'],
    'Places of a whole family': ['ഒരു കുടുംബത്തിന്റെ മുഴുവൻ സ്ഥലം', 'पूरे परिवार की जगह', 'ಇಡೀ ಕುಟುಂಬದ ಸ್ಥಳ'],
    '{n} relatives: tap who lives at the same place': ['{n} ബന്ധുക്കൾ: ഒരേ സ്ഥലത്തുള്ളവരെ ടാപ്പ് ചെയ്യൂ', '{n} रिश्तेदार: एक ही जगह रहने वालों पर टैप करें', '{n} ಸಂಬಂಧಿಕರು: ಒಂದೇ ಸ್ಥಳದಲ್ಲಿರುವವರನ್ನು ಟ್ಯಾಪ್ ಮಾಡಿ'],
    '{n} relatives: one tap each': ['{n} ബന്ധുക്കൾ: ഓരോന്നിനും ഒരു ടാപ്പ്', '{n} रिश्तेदार: हर एक के लिए एक टैप', '{n} ಸಂಬಂಧಿಕರು: ತಲಾ ಒಂದು ಟ್ಯಾಪ್'],
    'Birthdays of my family': ['എന്റെ കുടുംബത്തിന്റെ ജന്മദിനങ്ങൾ', 'मेरे परिवार के जन्मदिन', 'ನನ್ನ ಕುಟುಂಬದ ಹುಟ್ಟುಹಬ್ಬಗಳು'],
    'All on one screen': ['എല്ലാം ഒറ്റ സ്ക്രീനിൽ', 'सब एक स्क्रीन पर', 'ಎಲ್ಲವೂ ಒಂದೇ ಪರದೆಯಲ್ಲಿ'],
    'Several on one screen': ['പലരെ ഒറ്റ സ്ക്രീനിൽ', 'कई एक स्क्रीन पर', 'ಹಲವರನ್ನು ಒಂದೇ ಪರದೆಯಲ್ಲಿ'],
    'Add my children': ['എന്റെ മക്കളെ ചേർക്കൂ', 'मेरे बच्चे जोड़ें', 'ನನ್ನ ಮಕ್ಕಳನ್ನು ಸೇರಿಸಿ'],
    'Fill in many at once': ['ഒരുമിച്ച് പലത് പൂരിപ്പിക്കൂ', 'एक साथ बहुत कुछ भरें', 'ಒಟ್ಟಿಗೆ ಹಲವನ್ನು ತುಂಬಿ'],
    'A few taps help the whole family. No long forms.': ['കുറച്ച് ടാപ്പുകൾ കുടുംബത്തിന് മുഴുവൻ സഹായം. നീണ്ട ഫോമുകൾ ഇല്ല.', 'कुछ टैप पूरे परिवार की मदद करते हैं। लंबे फ़ॉर्म नहीं।', 'ಕೆಲವು ಟ್ಯಾಪ್‌ಗಳು ಇಡೀ ಕುಟುಂಬಕ್ಕೆ ಸಹಾಯ. ಉದ್ದದ ಫಾರ್ಮ್ ಇಲ್ಲ.'],
    'Several children? All on one screen': ['പല മക്കളുണ്ടോ? എല്ലാവരും ഒറ്റ സ്ക്രീനിൽ', 'कई बच्चे? सब एक स्क्रीन पर', 'ಹಲವು ಮಕ್ಕಳೇ? ಎಲ್ಲರೂ ಒಂದೇ ಪರದೆಯಲ್ಲಿ'],
    'Mobile number': ['മൊബൈൽ നമ്പർ', 'मोबाइल नंबर', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ']
  };
  (function start(n) {
    var box = $('#sheetContent'); if (!B() || !box) { if (n) setTimeout(function () { start(n - 1); }, 100); return; }
    var t = 0; new MutationObserver(function () { if (!t) t = setTimeout(function () { t = 0; scan(); }, 30); }).observe(box, { childList: true, subtree: true }); scan();
  })(300);
})();
