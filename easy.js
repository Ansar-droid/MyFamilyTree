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
  var PHONE = '#pf [name=phone], #tkFix [name=phone], #qaIn[type=tel], .sheet-body [name=phone][data-ez-tel]';
  var OWN = [['#mPhone, #mpPhone, #rmPhone, #rsPhone', 'tel'], ['#mName, #mpName, #rmName, #rsName', 'name']];
  function scan() {
    if (!B() || !B().ready || !B().ready()) return; var box = $('#sheetContent'); if (!box) return; css();
    OWN.forEach(function (o) { all(o[0], box).forEach(function (i) { if (!i.getAttribute('autocomplete')) i.setAttribute('autocomplete', o[1]); }); }); // the phone itself offers the own name and number
    if (can()) {
      all(PHONE, box).forEach(function (i) {
        if (i._ez) return; i._ez = 1; var b = button(), at = i.closest('label') || i; at.insertAdjacentElement('afterend', b); if (at !== i && at.id) b.setAttribute('data-ez-for', at.id);
        b.onclick = function () { pick(b, function (n, t) { if (t) { i.value = t; fire(i); B().toast('✓ ' + (n ? n + ' · ' : '') + nice(t)); } }); };
      });
      var f = $('#qaf', box); if (f && !f._ez) { f._ez = 1; add(f); }
    }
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
  function bulkHtml() {
    if (!B() || !can() || !(admin() || (window.RMTasks && window.RMTasks.on()))) return ''; css();
    return '<div class="ez-card no-tr"><b>📇 ' + esc(tr('Add many numbers at once')) + '</b><p>' + esc(tr('Choose your relatives in your contacts. We find them in the tree, you check, and one tap saves them all.')) + '</p><button type="button" class="btn ok ez-w" data-ez="many">📇 ' + esc(tr('Choose from my contacts')) + '</button><small>🔒 ' + esc(tr('Only the numbers you confirm are sent, and only the admin sees them.')) + '</small></div>';
  }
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
      delete K.np[c.to]; if (window.RMTasks && window.RMTasks.gotPhone) window.RMTasks.gotPhone(c.to);
    });
    K.l = []; if (window.RMWeek && window.RMWeek.stale && B().meId()) window.RMWeek.stale(); B().closeSheet(); B().toast(tf(adm ? '{n} numbers saved ✓' : 'Thank you! {n} numbers sent. The admin checks them.', { n: l.length })); B().rerenderHome();
  }

  /* ------------------------------ admin (English): approve simple changes together ------------------------------ */
  var EASY = { phone: '📱', place: '📍', birth_date: '🎂', photo_url: '📷', family_name: '🏠', alt_name: '🔤', instagram: '📸' };
  /** Only fills in what was empty, no warning, no conflict, nobody was asked about it. */
  function simple(r) { return r.type === 'edit_person' && !r.conflict && !r.warnings.length && !r.duplicates.length && !/^❓/.test(r.note || '') && r.diff.length > 0 && r.diff.every(function (d) { return EASY[d.field] && !String(d.before || '').trim() && String(d.after || '').trim(); }); }
  function adminBar(list) {
    if (!B()) return ''; var l = (list || []).filter(simple); if (l.length < 2) return ''; css();
    return '<details class="ez-adm"><summary>⚡ <b>' + l.length + ' simple changes</b> <span>that only fill in what was empty. Check them in one list.</span></summary>' + l.map(function (r) {
      return '<label><input type="checkbox" checked value="' + esc(r.id) + '"><span><b class="no-tr">' + esc((P(r.target_id) || {}).name || r.summary.split(':')[0]) + '</b>' + r.diff.map(function (d) { return '<span class="no-tr">' + EASY[d.field] + ' ' + (d.field === 'photo_url' ? (/^https:\/\//i.test(d.after) ? '<img src="' + esc(d.after) + '" alt="New photo" referrerpolicy="no-referrer">' : 'photo') : esc(d.after)) + '</span>'; }).join('') + '<small>from <span class="no-tr">' + esc(r.submitter_name) + '</span></small></span></label>'; }).join('') +
      '<button type="button" class="btn ok ez-w" data-ez="approve">✓ Approve the ticked ones</button></details>';
  }
  function approve(b) {
    var d = b.closest('.ez-adm'), ids = all('input:checked', d).map(function (i) { return i.value; }), n = 0; if (!ids.length) { B().toast('Tick at least one.', true); return; }
    ids.forEach(function (id) { var c = all('#admin-queue .req').filter(function (x) { return x.getAttribute('data-id') === id; })[0]; if (c) { B().adminDecide(c, 'approve'); n++; } }); var left = $('#admin-queue .ez-adm'); if (left) left.remove(); B().toast(n + ' approved ✓');
  }
  function adminTools() { css(); var b = $('#ezAdmin'); if (b) b.innerHTML = '<h3>📇 Mobile numbers from my contacts</h3>' + (bulkHtml() || '<p>Your browser cannot open the contacts. Open RootMap in <b>Chrome on an Android phone</b>, then this page shows the button. iPhones and computers do not allow it.</p>'); }

  document.addEventListener('click', function (e) {
    var t = B() && e.target.closest && e.target.closest('[data-ez]'); if (!t) return; var k = t.getAttribute('data-ez'); e.preventDefault(); e.stopPropagation();
    if (k === 'many') many(); else if (k === 'more') many(true); else if (k === 'save') save(); else if (k === 'approve') approve(t);
    else if (k === 'to') { var r = t.closest('[data-c]'), c = K.l[+r.getAttribute('data-c')], id = t.getAttribute('data-id'); c.to = c.to === id ? '' : id; K.l.forEach(function (x, i) { if (x !== c && c.to && x.to === c.to) { x.to = ''; var o = $('[data-c="' + i + '"] .ez-s'); if (o) o.innerHTML = chips(x); } }); $('.ez-s', r).innerHTML = chips(c); count(); }
  }, true);
  document.addEventListener('change', function (e) { var r = e.target.matches && e.target.matches('.ez-h select') && e.target.closest('[data-c]'); if (r) K.l[+r.getAttribute('data-c')].n = e.target.value; });

  function css() {
    if (B().addWords) B().addWords(WORDS); if (window.RMBday) window.RMBday.css(); if ($('#ezCss')) return; var s = document.createElement('style'); s.id = 'ezCss';
    s.textContent = '.ez-b{display:block;width:100%;min-height:46px;margin:8px 0 0}.ez-w{width:100%;min-height:48px;margin:8px 0 0}label[hidden]+.ez-b,.ez-tel[hidden],.ez-p[hidden]{display:none}.ez-nums{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}.ez-nums span{width:100%;font-weight:600}.ez-tel{display:flex;align-items:center;gap:8px;background:#e6f7ee;border-radius:10px;padding:4px 4px 4px 12px;margin:8px 0;font-size:15px}.ez-tel span{flex:1;min-width:0;overflow-wrap:anywhere}.ez-tel .link{min-width:44px;min-height:44px}.ez-p{margin:8px 0 0}.ez-p .qa-pchip{min-height:44px;max-width:100%;overflow-wrap:anywhere}' +
      '.ez-card{border:1px solid #a9d9bd;background:#f3fbf6;border-radius:14px;padding:12px;margin:10px 0}.ez-card b{font-size:16.5px}.ez-card p{margin:4px 0 0;font-size:15px;line-height:1.4}.ez-card small{display:block;margin-top:8px;font-size:13.5px;color:#51606f}.ez-r{border:1px solid var(--line);border-radius:14px;background:#fff;padding:10px 12px;margin:10px 0}.ez-h{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 10px}.ez-h b{font-size:17px;overflow-wrap:anywhere;min-width:0}.ez-h span{color:#51606f}.ez-h select{width:auto;min-height:44px;font-size:16px;margin:0}.ez-r input{width:100%;min-height:46px;font-size:16px;margin:8px 0 0}.ez-r p{margin:6px 0 0}.ez-ok{color:#1b5e33}' +
      '.ez-c{display:flex;align-items:center;gap:10px;width:100%;min-height:52px;text-align:left;border:1px solid var(--line);border-radius:12px;background:#fff;padding:6px 10px;margin-top:6px;font:inherit;color:inherit;cursor:pointer}.ez-c[aria-pressed=true]{border:2px solid #1b7f4b;background:#e6f7ee;padding:5px 9px}.ez-c:disabled{opacity:.65}.ez-c>span:nth-child(2){flex:1;min-width:0;overflow-wrap:anywhere}.ez-c small{display:block;color:#51606f;font-size:13.5px}.ez-c i{font-style:normal;font-weight:700;color:#1b7f4b;font-size:20px}.ez-av{width:38px;height:38px;border-radius:50%;overflow:hidden;flex:none;display:inline-flex;align-items:center;justify-content:center;background:#e8eef7;color:#1d3557;font-weight:700}.ez-av img{width:100%;height:100%;object-fit:cover}.ez-go{position:sticky;bottom:0;min-height:52px;font-size:17px}' +
      '.ez-adm{border:2px solid #1b7f4b;border-radius:14px;background:#f3fbf6;padding:10px 12px;margin:0 0 12px}.ez-adm summary{min-height:44px;cursor:pointer;line-height:1.5}.ez-adm label{display:flex;gap:12px;align-items:center;border-top:1px solid var(--line);padding:10px 0;margin:0;font-weight:400}.ez-adm label>input{width:24px;height:24px;margin:0;flex:none}.ez-adm label>span{min-width:0}.ez-adm label>span>*{display:block;overflow-wrap:anywhere}.ez-adm img{width:56px;height:56px;object-fit:cover;border-radius:8px;vertical-align:middle}.ez-adm small{color:#51606f}';
    document.head.appendChild(s);
  }
  window.RMEasy = { can: can, clean: clean, pick: pick, bulkHtml: bulkHtml, adminBar: adminBar, adminTools: adminTools, scan: scan };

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
    'Mobile number': ['മൊബൈൽ നമ്പർ', 'मोबाइल नंबर', 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ']
  };
  (function start(n) {
    var box = $('#sheetContent'); if (!B() || !box) { if (n) setTimeout(function () { start(n - 1); }, 100); return; }
    var t = 0; new MutationObserver(function () { if (!t) t = setTimeout(function () { t = 0; scan(); }, 30); }).observe(box, { childList: true, subtree: true }); scan();
  })(300);
})();
