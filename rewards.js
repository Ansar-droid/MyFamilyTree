/* RootMap · Spin the wheel: "Add your family & try your luck" · Dec 21
 * Add a missing family member -> one spin. Every 10th spin (by a mobile that has not won yet) wins ₹5,
 * until the ₹200 budget is used. One reward per mobile. The winner types a UPI ID; the admin checks the new
 * member and pays (Admin › Tools › Lucky wheel rewards).
 * The SERVER picks the result; this wheel only shows it. Slices of type "show" are drawn but never land.
 * Loaded after index.html's main script; talks to it through window.RM_BRIDGE. Backend: backend/Rewards.gs.
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  var K = { cfg: 'rm_spin_cfg_v1', cred: 'rm_spin_cred_v1', hide: 'rm_spin_hide_v1', wins: 'rm_spin_wins_v1' };
  var SP = { cfg: null, old: false, own: false, booted: false, spinning: false, rot: 0 };
  var COLORS = ['#1f3a5f', '#f08c00', '#2b8a3e', '#c2255c', '#1c7ed6', '#7048e8', '#0f8b8d', '#e8590c'];
  var REL = {
    son: ['👦', 'Son'], daughter: ['👧', 'Daughter'], wife: ['👰', 'Wife'], husband: ['🤵', 'Husband'],
    father: ['👨', 'Father'], mother: ['👩', 'Mother'], brother: ['🧑', 'Brother'], sister: ['👩‍🦱', 'Sister']
  };

  /* ------------------------------ small helpers ------------------------------ */
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function S() { return B().S; }
  function isAdmin() { return B().isAdmin ? B().isAdmin() : !!(S().me && S().me.isAdmin); }
  function digits(v) { return String(v || '').replace(/\D/g, ''); }
  function pkey(v) { var d = digits(v); if (d.indexOf('00') === 0) d = d.slice(2); if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1); if (d.length === 10) d = '91' + d; return d.length >= 11 && d.length <= 15 ? d : ''; }
  function rupee(n) { return '₹' + (Number(n) || 0).toLocaleString('en-IN'); }
  function siteUrl() { return location.origin + location.pathname; }
  function myPhone() { var w = B().savedSubmitter ? B().savedSubmitter() : {}; return w.phone || ''; }
  function err(e) {
    var m = String(e && e.message || e);
    if (/Unknown action: spin/.test(m)) { SP.old = true; return tr('The lucky wheel needs the new Apps Script (Rewards.gs). Ask the admin to update it.'); }
    return m;
  }
  function headline() { return (SP.cfg && SP.cfg.headline) || '🎁 Waiting reward of ₹1000 for you!'; }
  function spinLink() { return location.origin + location.pathname.replace(/[^/]*$/, '') + 'spin.html'; }
  /** The whole flow in 4 steps (Ansar, Dec 21: "make it crystal clear"). on = the step the person is at now. */
  function stepsHtml(on, compact) {
    var amt = rupee((SP.cfg && SP.cfg.amount) || 5);
    var st = [['➕', 'Add a missing family member', 'Someone who is not in RootMap yet'], ['🍀', 'Spin the wheel', 'One spin for each new member'],
      ['💳', 'Won? Type your UPI ID', 'GPay, PhonePe, Paytm…'], ['✅', 'Admin checks and sends your reward to UPI', 'After the new member is approved']];
    return '<ol class="sp-steps' + (compact ? ' sp-compact' : '') + '">' + st.map(function (x, i) {
      return '<li class="' + (i + 1 === on ? 'on' : i + 1 < on ? 'done' : '') + '"><span class="sp-n">' + (i + 1 < on ? '✓' : i + 1) + '</span><span class="sp-ic">' + x[0] + '</span><span class="sp-tx"><b>' + esc(tr(x[1])) + '</b>' + (compact ? '' : '<small>' + esc(tr(x[2])) + '</small>') + '</span></li>';
    }).join('') + '</ol>';
  }
  function live() { return !!(SP.cfg && SP.cfg.on && !SP.old); }
  function budgetLeft() { return SP.cfg ? SP.cfg.left : 0; }

  /* ------------------------------ spins earned ("credits") ------------------------------ */
  function creds() { return lsGet(K.cred, []).filter(function (c) { return Date.now() - c.at < 7 * 864e5; }); }
  function addCred(c) { var l = creds().filter(function (x) { return x.rid !== c.rid; }); l.unshift(c); lsSet(K.cred, l.slice(0, 30)); }
  function dropCred(rid) { lsSet(K.cred, creds().filter(function (x) { return x.rid !== rid; })); }

  /** index.html calls this after every saved "submitRequest" (any add path: quick add, full form, helper chat, outbox). */
  function onApi(body, data) {
    var rq = body && body.request;
    if (!rq || rq.type !== 'add_person' || !data || !/^R[0-9a-f]{8}$/.test(String(data.id || '')) || isAdmin()) return;
    var sub = rq.submitter || {};
    if (!pkey(sub.phone)) return;
    addCred({ rid: data.id, phone: sub.phone, who: sub.name || '', added: (rq.person && rq.person.name) || '', at: Date.now() });
    paintHome();
    if (!SP.own && live() && budgetLeft() > 0) banner((rq.person && rq.person.name) || '');
  }
  /** Small bar at the bottom: does not cover the "add more details" questions that open after quick add. */
  function banner(name) {
    css();
    var old = $('#spBanner'); if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'spBanner'; d.className = 'sp-banner';
    d.innerHTML = '<span class="sp-bwheel">🍀</span><div><b>' + esc(tr('You unlocked a spin!')) + '</b><div class="small">' + esc(name ? name + ' · ' : '') + esc(tr('Try your luck')) + '</div></div>' +
      '<button type="button" class="btn ok small" data-spin-open>' + esc(tr('Spin now')) + '</button><button type="button" class="link" data-sp-bx aria-label="Close">✕</button>';
    document.body.appendChild(d);
    setTimeout(function () { if (d.isConnected) d.remove(); }, 20000);
  }

  /* ------------------------------ data ------------------------------ */
  function load() {
    return B().api('spinState', { phone: myPhone() }).then(function (d) { SP.old = false; SP.cfg = d; lsSet(K.cfg, d); markUsed(d); return d; });
  }
  function markUsed(d) { if (d && d.mine && d.mine.used) d.mine.used.forEach(function (rid) { dropCred(rid); }); if (d && d.mine) lsSet(K.wins, d.mine.wins || []); }

  /* ------------------------------ home card ------------------------------ */
  function homeHtml() {
    if (!B() || SP.old) return '';
    css();
    return '<div id="rmSpinHome">' + homeInner() + '</div>';
  }
  function homeInner() {
    if (!live() || isAdmin()) return '';
    var n = creds().length, wins = lsGet(K.wins, []), left = budgetLeft();
    var w = wins[0];
    if (w) {
      return '<div class="sp-hcard"><span class="big">🎉</span><div><b>' + esc(tr('You won')) + ' ' + rupee(w.amount) + '</b><div class="small muted">' +
        esc(w.status === 'paid' ? tr('Paid to your UPI. Thank you! Share it and invite the family to try their luck.') : w.upi ? tr('The admin will check and send it to your UPI.') : tr('Add your UPI ID so the admin can send it.')) + '</div>' +
        '<div class="sp-hbtns">' + (!w.upi && w.status !== 'paid' ? '<button type="button" class="btn ok small" data-sp-upi="' + esc(w.id) + '">💳 <span>Add UPI ID</span></button>' : '') +
        (w.status === 'paid' ? '<button type="button" class="btn ok small" data-sp-share="2">📤 <span>Tell the family</span></button>' : '') +
        '<button type="button" class="btn light small" data-sp-add>＋ <span>Add missing members</span></button></div></div></div>';
    }
    if (left <= 0 && !n) return '';
    if (lsGet(K.hide, 0) > Date.now() && !n) return '';
    return '<div class="sp-hcard"><span class="big sp-hspin">🍀</span><div style="flex:1;min-width:0"><b class="sp-head">' + esc(tr(headline())) + '</b>' +
      '<div class="small"><b>' + esc(tr('Want to know how?')) + '</b>' + (left > 0 ? ' <span class="sp-left">' + rupee(left) + ' ' + esc(tr('left')) + '</span>' : '') + '</div>' +
      stepsHtml(n ? 2 : 1, true) +
      '<div class="sp-hbtns">' + (n ? '<button type="button" class="btn ok small" data-spin-open>🍀 <span>Spin now</span>' + (n > 1 ? ' <b class="no-tr">×' + n + '</b>' : '') + '</button>' : '') +
      '<button type="button" class="btn ' + (n ? 'light' : 'ok') + ' small" data-sp-add>＋ <span>Add & spin</span></button></div></div>' +
      (n ? '' : '<button type="button" class="link" data-sp-hhide aria-label="Hide">✕</button>') + '</div>';
  }
  function paintHome() { var h = document.getElementById('rmSpinHome'); if (h) { h.innerHTML = homeInner(); try { B().translate(h); } catch (e) { /* ignore */ } } }

  /* ------------------------------ add a member (the key to a spin) ------------------------------ */
  function contactsOk() { return 'contacts' in navigator && 'ContactsManager' in window; }
  /** "34" -> born about 1992 · "1992" -> 1992. */
  function ageToYear(v) {
    var s = String(v || '').trim(), now = new Date().getFullYear();
    if (!s) return { year: '' };
    var n = parseInt(digits(s), 10);
    if (!/^\d{1,4}$/.test(s.replace(/\s|years?|yrs?|y/gi, ''))) return { bad: true };
    if (n >= 1900 && n <= now) return { year: String(n) };
    if (n >= 0 && n <= 120) return { year: String(now - n), age: true };
    return { bad: true };
  }
  function openAdd(pre) {
    if (!B() || !B().ready()) return;
    css();
    if (isAdmin()) { B().toast(tr('The lucky wheel is for relatives. You are the admin.')); }
    B().ensureMember(function () { formSheet(pre || {}); }, 'spin');
  }
  function formSheet(pre) {
    var me = B().meId(), mp = S().byId[me];
    if (!mp) { B().toast(tr('Pick your own name first.'), true); return; }
    var who = B().qaWho ? B().qaWho() : (B().savedSubmitter() || {});
    var st = { rel: pre.rel || '', other: '', otherPicked: false, dups: [], dupOk: false };
    var spouses = (S().unionsOf[me] || []).map(function (x) { return x.spouseId; }).filter(function (s) { return S().byId[s]; });
    var rels = ['son', 'daughter', mp.gender === 'female' ? 'husband' : 'wife', 'father', 'mother', 'brother', 'sister'];
    var html = '<div class="sp"><h2 style="margin:0 36px 4px 0">🍀 <span>Add your family & try your luck</span></h2>' +
      stepsHtml(1, true) +
      '<form id="spF" novalidate autocomplete="off">' +
      '<div class="qa-q small"><b>' + esc(tr('Who is this person to you?')) + '</b></div><div class="sp-rels">' +
      rels.map(function (r) { return '<button type="button" class="qa-choice sp-rel' + (st.rel === r ? ' on' : '') + '" data-sp-rel="' + r + '"><span class="qa-ico">' + REL[r][0] + '</span><span>' + esc(tr(REL[r][1])) + '</span></button>'; }).join('') + '</div>' +
      '<div id="spOther"></div><div id="spRelNote"></div>' +
      (contactsOk() ? '<button type="button" class="btn light sp-pick" data-sp-pick>📇 <span>Pick from my contacts</span></button>' : '') +
      '<label class="qa-lbl">' + esc(tr('Full name')) + '</label><input name="name" class="qa-big" placeholder="' + esc(tr('Type the name')) + '" autocapitalize="words">' +
      '<div id="spDup"></div>' +
      '<div class="grid2"><div><label>' + esc(tr('Their mobile')) + ' <span class="muted">(' + esc(tr('optional')) + ')</span></label><input name="phone" type="tel" inputmode="tel" placeholder="98xxxxxxxx"></div>' +
      '<div><label>' + esc(tr('Age or year of birth')) + '</label><input name="age" inputmode="numeric" placeholder="' + esc(tr('e.g. 34 or 1990')) + '"><div id="spAgeHint" class="small muted"></div></div></div>' +
      '<div class="qa-who"><div class="small"><b>' + esc(tr('About you')) + '</b> <span class="muted">(' + esc(tr('for the reward')) + ')</span></div><div class="grid2">' +
      '<div><label>' + esc(tr('Your name')) + ' *</label><input name="sub_name" autocomplete="name" value="' + esc(who.name && who.name !== 'Admin' ? who.name : mp.name) + '"></div>' +
      '<div><label>' + esc(tr('Your mobile')) + ' *</label><input name="sub_phone" type="tel" autocomplete="tel" value="' + esc(who.phone && who.phone !== '-' ? who.phone : '') + '"></div></div></div>' +
      '<div class="small muted sp-rules">' + esc(tr('One reward per mobile number. The admin checks every new member before sending a reward.')) + '</div>' +
      '<div id="spErr" class="error small"></div>' +
      '<button class="btn ok qa-main" type="submit">🍀 <span>Add & spin</span></button></form></div>';
    B().openSheet(html);
    var f = $('#spF');

    function paintOther() {
      var box = $('#spOther'), note = $('#spRelNote'); if (!box) return;
      box.innerHTML = ''; note.innerHTML = '';
      if ((st.rel === 'son' || st.rel === 'daughter') && spouses.length > 1) {
        box.innerHTML = '<div class="qa-q small"><span>' + esc(tr(mp.gender === 'female' ? 'Who is the father?' : 'Who is the mother?')) + '</span></div><div class="qa-quick">' +
          spouses.map(function (s) { return '<button type="button" class="qa-pchip' + (st.other === s ? ' on' : '') + '" data-sp-other="' + esc(s) + '">💍 <span class="no-tr">' + esc(S().byId[s].name) + '</span></button>'; }).join('') +
          '<button type="button" class="qa-pchip' + (st.otherPicked && !st.other ? ' on' : '') + '" data-sp-other="">' + esc(tr('Not known')) + '</button></div>';
      }
      var par = st.rel === 'father' ? mp.father_id : st.rel === 'mother' ? mp.mother_id : '';
      if (par && S().byId[par]) note.innerHTML = '<div class="warnbox small">' + esc(tr('Already in the tree:')) + ' <b class="no-tr">' + esc(S().byId[par].name) + '</b>. ' + esc(tr('Pick someone who is missing.')) + '</div>';
      if ((st.rel === 'brother' || st.rel === 'sister') && !mp.father_id && !mp.mother_id) note.innerHTML = '<div class="warnbox small">' + esc(tr('Add your father or mother first, so brothers and sisters can be linked.')) + '</div>';
    }
    var dupCheck = debounce(function () {
      if (!f.isConnected) return;
      var name = f.name.value.trim(); st.dupOk = false;
      if (name.length < 3 || !st.rel) { st.dups = []; paintDup(); return; }
      var c = candidate();
      B().api('checkDuplicates', { candidate: { name: name, gender: c.gender, father_id: c.father_id || '', mother_id: c.mother_id || '' }, excludeId: '' })
        .then(function (l) { st.dups = l || []; paintDup(); }).catch(function () { /* best effort */ });
    }, 600);
    function paintDup() {
      var box = $('#spDup'); if (!box) return;
      if (!st.dups.length) { box.innerHTML = ''; return; }
      if (st.dupOk) { box.innerHTML = '<div class="okbox small">' + esc(tr('OK, this will be sent as a new, different person.')) + '</div>'; return; }
      box.innerHTML = '<div class="warnbox"><b>' + esc(tr('This name may already be in the tree.')) + '</b>' + st.dups.map(function (d) {
        return '<div class="sp-dup"><span class="no-tr">' + esc(d.name) + (d.birth_year ? ' (' + esc(d.birth_year) + ')' : '') + '</span>' +
          (d.pending ? ' <span class="small muted">' + esc(tr('waiting for approval')) + '</span>' : ' <button type="button" class="link small" data-sp-see="' + esc(d.id) + '">' + esc(tr('See')) + '</button>') + '</div>';
      }).join('') + '<div class="small">' + esc(tr('Duplicates get no spin.')) + '</div><div class="actions"><button type="button" class="btn small light" data-sp-dupno>' + esc(tr('No, this is a different person')) + '</button></div></div>';
    }
    /** The new person, linked to the visitor by the chosen relation. */
    function candidate() {
      var r = st.rel, p = { gender: /^(son|father|brother|husband)$/.test(r) ? 'male' : 'female' };
      if (r === 'son' || r === 'daughter') {
        var other = spouses.length === 1 ? spouses[0] : st.other;
        if (mp.gender === 'female') { p.mother_id = me; if (other) p.father_id = other; } else { p.father_id = me; if (other) p.mother_id = other; }
      }
      if (r === 'brother' || r === 'sister') { if (mp.father_id) p.father_id = mp.father_id; if (mp.mother_id) p.mother_id = mp.mother_id; }
      return p;
    }
    f.name.addEventListener('input', dupCheck);
    f.age.addEventListener('input', function () {
      var a = ageToYear(f.age.value), h = $('#spAgeHint');
      h.textContent = a.bad ? tr('Type the age (34) or the year (1990).') : a.age ? tr('Born about') + ' ' + a.year : '';
    });
    $('#sheetContent').onclick = function (e) {
      var t;
      if ((t = e.target.closest('[data-sp-rel]'))) { st.rel = t.getAttribute('data-sp-rel'); $$('[data-sp-rel]').forEach(function (b) { b.classList.toggle('on', b === t); }); paintOther(); dupCheck(); return; }
      if ((t = e.target.closest('[data-sp-other]'))) { st.other = t.getAttribute('data-sp-other'); st.otherPicked = true; $$('[data-sp-other]').forEach(function (b) { b.classList.toggle('on', b === t); }); dupCheck(); return; }
      if (e.target.closest('[data-sp-dupno]')) { st.dupOk = true; paintDup(); return; }
      if ((t = e.target.closest('[data-sp-see]'))) { B().closeSheet(); B().openPerson(t.getAttribute('data-sp-see')); return; }
      if (e.target.closest('[data-sp-pick]')) {
        navigator.contacts.select(['name', 'tel'], { multiple: false }).then(function (l) {
          var c = l && l[0]; if (!c) return;
          if (c.name && c.name[0]) { f.name.value = String(c.name[0]).replace(/[^\p{L}\p{M} .'-]/gu, ' ').replace(/\s+/g, ' ').trim(); dupCheck(); }
          if (c.tel && c.tel[0]) f.phone.value = String(c.tel[0]).replace(/[^\d+ ]/g, '').trim();
          f.age.focus();
        }).catch(function () { /* the person closed the picker */ });
      }
    };
    f.onsubmit = function (e) {
      e.preventDefault();
      var E = $('#spErr'), say = function (m, el) { E.textContent = tr(m); if (el) el.focus(); };
      E.textContent = '';
      if (!st.rel) return say('Tap who this person is to you.');
      var c = candidate(), name = f.name.value.trim();
      if ((st.rel === 'son' || st.rel === 'daughter') && spouses.length > 1 && !st.otherPicked) return say(mp.gender === 'female' ? 'Tap the father above (or "Not known").' : 'Tap the mother above (or "Not known").');
      if ((st.rel === 'father' && mp.father_id) || (st.rel === 'mother' && mp.mother_id)) return say('Already in the tree. Pick someone who is missing.');
      if ((st.rel === 'brother' || st.rel === 'sister') && !c.father_id && !c.mother_id) return say('Add your father or mother first, so brothers and sisters can be linked.');
      if (name.length < 2 || /\d/.test(name) || !/\p{L}/u.test(name)) return say('Please type the full name (letters only).', f.name);
      if (st.dups.length && !st.dupOk) return say('This name may already be in the tree. Please answer the question above first.');
      var a = ageToYear(f.age.value);
      if (a.bad) return say('Type the age (34) or the year (1990).', f.age);
      var ph = f.phone.value.trim(), subName = f.sub_name.value.trim(), subPh = f.sub_phone.value.trim();
      if (ph && !pkey(ph)) return say('Their mobile number looks wrong. Type 10 digits or leave it empty.', f.phone);
      if (!subName) return say('Please type your name.', f.sub_name);
      if (!pkey(subPh)) return say('Please type your 10-digit mobile number (for the reward).', f.sub_phone);
      if (ph && pkey(ph) === pkey(subPh)) return say('Type their own mobile number, not yours (or leave it empty).', f.phone);
      var person = { name: name, gender: c.gender, is_living: 'YES', father_id: c.father_id || '', mother_id: c.mother_id || '' };
      if (a.year) person.birth_date = a.year;
      if (ph) person.phone = ph;
      var sub = { name: subName, phone: subPh, relation: REL[st.rel][1].toLowerCase() };
      var spouse = (st.rel === 'wife' || st.rel === 'husband') ? { id: me, status: 'married', start_date: '' } : null;
      B().saveWho({ name: subName, phone: subPh });
      B().busy(true, tr('Sending…'));
      SP.own = true;
      B().api('submitRequest', { request: { type: 'add_person', person: person, spouse: spouse, submitter: sub, photo_data: '' } }).then(function (res) {
        if (res.id) B().rememberId(res.id);
        if (st.rel !== 'father' && st.rel !== 'mother') return res;
        var link = {}; link[st.rel === 'father' ? 'father_id' : 'mother_id'] = res.autoApproved ? res.result_id : res.id;
        link[st.rel === 'father' ? 'father_type' : 'mother_type'] = 'biological';
        return B().api('submitRequest', { request: { type: 'edit_person', target_id: me, person: link, submitter: sub } }).then(function (r2) { if (r2.id) B().rememberId(r2.id); return res; });
      }).then(function (res) {
        SP.own = false;
        try { B().reload(); } catch (e2) { /* the tree refreshes on its own later */ }
        B().toast(tr('Sent! The admin will review it.'));
        if (res.autoApproved) { B().closeSheet(); return; } // the admin: no spin
        addCred({ rid: res.id, phone: subPh, who: subName, added: name, at: Date.now() });
        openWheel(res.id);
      }).catch(function (er) { SP.own = false; say(err(er)); }).finally(function () { B().busy(false); });
    };
    paintOther();
    setTimeout(function () { if (f.isConnected && !st.rel) { var b = $('.sp-rels'); if (b) b.scrollIntoView({ block: 'nearest' }); } }, 80);
  }
  function debounce(fn, ms) { var t; return function () { var a = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(null, a); }, ms); }; }

  /* ------------------------------ the wheel ------------------------------ */
  function slices() { return (SP.cfg && SP.cfg.slices && SP.cfg.slices.length ? SP.cfg.slices : [['₹5', 'win'], ['Better luck next time', 'lose'], ['₹5', 'win'], ['Better luck next time', 'lose']]); }
  function wheelSvg() {
    var l = slices(), n = l.length, seg = 360 / n, c = 150, r = 146, out = '';
    var pt = function (a, rr) { var rad = a * Math.PI / 180; return [(c + rr * Math.sin(rad)).toFixed(2), (c - rr * Math.cos(rad)).toFixed(2)]; };
    l.forEach(function (s, i) {
      var a0 = i * seg, a1 = (i + 1) * seg, p0 = pt(a0, r), p1 = pt(a1, r), mid = a0 + seg / 2;
      var fill = s[1] === 'show' ? (i % 2 ? '#e0a800' : '#c98a00') : COLORS[i % COLORS.length];
      out += '<path d="M' + c + ',' + c + ' L' + p0[0] + ',' + p0[1] + ' A' + r + ',' + r + ' 0 0,1 ' + p1[0] + ',' + p1[1] + ' Z" fill="' + fill + '" stroke="#fff" stroke-width="2"/>';
      var label = tr(s[0]), words = String(label).split(' '), lines = [], cur = '';
      words.forEach(function (w) { if ((cur + ' ' + w).trim().length > 11 && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); });
      if (cur) lines.push(cur); lines = lines.slice(0, 3);
      var big = /^₹\s?\d+$/.test(label), fs = big ? 22 : lines.length > 2 ? 10.5 : 12;
      out += '<g transform="rotate(' + mid.toFixed(2) + ' ' + c + ' ' + c + ')"><text x="' + c + '" y="' + (c - r * (big ? 0.7 : 0.72)) + '" text-anchor="middle" fill="#fff" font-weight="800" font-size="' + fs + '">' +
        lines.map(function (ln, k) { return '<tspan x="' + c + '" dy="' + (k ? fs * 1.1 : 0) + '">' + esc(ln) + '</tspan>'; }).join('') + '</text></g>';
    });
    return '<svg viewBox="0 0 300 300" class="sp-svg" aria-hidden="true"><circle cx="150" cy="150" r="149" fill="#fff"/>' + out +
      '<circle cx="150" cy="150" r="26" fill="#fff" stroke="#1f3a5f" stroke-width="4"/><text x="150" y="157" text-anchor="middle" font-size="20">🌳</text></svg>';
  }
  function openWheel(rid) {
    if (!B()) return;
    css();
    if (!SP.cfg) { load().then(function () { openWheel(rid); }).catch(function (e) { B().toast(err(e), true); }); return; }
    if (!live()) { B().toast(tr('The lucky wheel is switched off right now.')); return; }
    var l = creds(), c = l.filter(function (x) { return x.rid === rid; })[0] || l[0];
    var left = budgetLeft();
    var html = '<div class="sp sp-wheelbox"><h2 style="margin:0 36px 2px 0">🍀 <span>Try your luck</span></h2>' + stepsHtml(c ? 2 : 1, true) +
      (c ? '<p class="small muted"><span>Spin for adding</span> <b class="no-tr">' + esc(c.added || '') + '</b>' + (l.length > 1 ? ' · <span>spins left</span> <b class="no-tr">' + l.length + '</b>' : '') + '</p>'
         : '<p class="small muted">' + esc(tr('Add a missing family member to unlock your spin.')) + '</p>') +
      '<div class="sp-stage"><div class="sp-pointer"></div><div class="sp-rot" id="spRot" style="transform:rotate(' + SP.rot + 'deg)">' + wheelSvg() + '</div></div>' +
      (SP.cfg.funNote ? '<div class="small muted sp-rules">' + esc(funNote()) + '</div>' : '') +
      '<div class="small muted sp-rules">' + esc(tr('one reward per mobile')) + (left > 0 ? ' · ' + rupee(left) + ' ' + esc(tr('left')) : '') + '</div>' +
      '<div id="spOut"></div>' +
      (c ? '<button type="button" class="btn ok sp-go" id="spGo" data-sp-go="' + esc(c.rid) + '">🍀 <span>SPIN</span></button>'
         : '<button type="button" class="btn ok sp-go" data-sp-add>＋ <span>Add & spin</span></button>') + '</div>';
    B().openSheet(html);
  }
  function funNote() {
    var shows = slices().filter(function (s) { return s[1] === 'show'; }).map(function (s) { return s[0]; });
    return shows.length ? shows.join(', ') + ' ' + tr('are shown for fun. The prize is') + ' ' + rupee(SP.cfg.amount) + '.' : '';
  }
  function curAngle(el) {
    var m = getComputedStyle(el).transform;
    if (!m || m === 'none') return 0;
    var v = m.match(/matrix\(([^)]+)\)/); if (!v) return 0;
    var p = v[1].split(',').map(parseFloat);
    return (Math.atan2(p[1], p[0]) * 180 / Math.PI + 360) % 360;
  }
  function spin(rid) {
    if (SP.spinning) return;
    var c = creds().filter(function (x) { return x.rid === rid; })[0];
    if (!c) { B().toast(tr('This spin is already used. Add another missing member to spin again.')); openWheel(); return; }
    SP.spinning = true;
    var rot = $('#spRot'), go = $('#spGo'), out = $('#spOut');
    if (go) { go.disabled = true; go.innerHTML = '🍀 <span>' + esc(tr('Spinning…')) + '</span>'; }
    rot.style.transition = 'none'; rot.classList.add('sp-free');
    try { navigator.vibrate && navigator.vibrate(30); } catch (e0) { /* ignore */ }
    B().api('spinPlay', { requestId: rid, phone: c.phone }).then(function (d) {
      SP.cfg = d; lsSet(K.cfg, d);
      var a0 = curAngle(rot); rot.classList.remove('sp-free');
      rot.style.transform = 'rotate(' + a0 + 'deg)'; void rot.offsetWidth;
      var n = slices().length, seg = 360 / n, i = d.spin.slice;
      var jitter = (Math.random() - 0.5) * seg * 0.6;
      var target = (360 - ((i + 0.5) * seg + jitter) % 360 + 360) % 360;
      var end = a0 + 360 * 5 + ((target - a0 % 360) + 360) % 360;
      rot.style.transition = 'transform 4.6s cubic-bezier(.15,.75,.12,1)';
      rot.style.transform = 'rotate(' + end + 'deg)';
      SP.rot = end % 360;
      dropCred(rid);
      setTimeout(function () { SP.spinning = false; result(d, c); paintHome(); }, 4700);
    }).catch(function (e) {
      SP.spinning = false; rot.classList.remove('sp-free'); rot.style.transform = 'rotate(' + SP.rot + 'deg)';
      var m = err(e);
      if (/already spun|expired|duplicate|did not accept|Only the mobile/i.test(m)) dropCred(rid);
      if (out) out.innerHTML = '<div class="warnbox small">' + esc(m) + '</div><button type="button" class="btn light small" data-sp-add>＋ <span>Add another missing member</span></button>';
      if (go) go.remove();
      paintHome();
    });
  }
  /** kind: 0 = spun, 1 = won (money on the way), 2 = money received (Ansar, Dec 21: "I received an amount through RootMap…"). */
  function shareText(kind) {
    var b = B().brand(), amt = rupee((SP.cfg && SP.cfg.amount) || 5), link = siteUrl() + '#spin';
    link = spinLink(); // spin.html: WhatsApp shows the RootMap wheel picture, then it opens the wheel
    var how = '\n\nWant to know how?\n1️⃣ Add a missing family member\n2️⃣ Spin the ' + b + ' wheel\n3️⃣ Win a cash reward straight to your UPI\n\n👉 ' + link;
    if (kind === 2) return '🎉 I received a cash reward through ' + b + '! 🌳 Build our family tree and try your luck 🍀' + how;
    if (kind === 1) return '🎉 I just won a cash reward on ' + b + ' for adding our family members! 🍀' + how;
    return headline() + ' 🍀' + how;
  }
  function result(d, c) {
    var out = $('#spOut'), go = $('#spGo'); if (go) go.remove();
    if (!out) return;
    var more = creds().length, won = d.spin.result === 'win';
    if (won) {
      confetti();
      lsSet(K.wins, [{ id: d.spin.id, amount: d.spin.amount, status: 'won', upi: '' }].concat(lsGet(K.wins, [])));
      out.innerHTML = '<div class="sp-win"><div class="sp-big">🎉 ' + esc(tr('You received')) + ' ' + rupee(d.spin.amount) + '!</div>' +
        '<div class="small">' + esc(tr('Type your UPI ID. The admin will check the new member and send the money.')) + '</div>' +
        '<form id="spUpiF" class="sp-upi"><input name="upi" placeholder="name@okaxis" autocapitalize="off" autocomplete="off" spellcheck="false"><button class="btn ok" type="submit">' + esc(tr('Send')) + '</button></form><div id="spUpiErr" class="error small"></div>' +
        '<div class="small" style="margin-top:6px">' + esc(d.canWinAgain ? tr('To get more, please keep adding missing members.') : tr('Please keep adding missing members. Every new member makes our family tree stronger.')) + '</div></div>';
    } else {
      out.innerHTML = '<div class="sp-lose"><div class="sp-big">' + esc(tr('Better luck next time!')) + '</div><div class="small">' +
        esc(budgetLeft() > 0 ? tr('Add another missing member to spin again.') : tr('All rewards are given out now. Thank you for adding the family!')) + '</div></div>';
    }
    out.innerHTML += '<div class="sp-acts">' + (more ? '<button type="button" class="btn ok" data-spin-open>🍀 <span>Spin again</span> <b class="no-tr">×' + more + '</b></button>' : '') +
      '<button type="button" class="btn ' + (more ? 'light' : 'ok') + '" data-sp-add>＋ <span>Add another member</span></button>' +
      '<button type="button" class="btn light" data-sp-share="' + (won ? 1 : 0) + '">📤 <span>Share on WhatsApp</span></button></div>';
    try { B().translate(out); } catch (e) { /* ignore */ }
    if (won) wireUpi(d.spin.id, c.phone); // after the buttons are added (innerHTML += rebuilds the form)
    if (won) setTimeout(function () { var i = $('#spUpiF input'); if (i) i.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 300);
  }
  function wireUpi(spinId, phone) {
    var f = $('#spUpiF'); if (!f) return;
    f.onsubmit = function (e) {
      e.preventDefault();
      var v = f.upi.value.replace(/\s+/g, '').toLowerCase(), E = $('#spUpiErr');
      if (!/^[a-z0-9.\-_]{2,256}@[a-z][a-z0-9.]{1,64}$/.test(v)) { E.textContent = tr('That does not look like a UPI ID. It looks like name@okaxis or 98xxxxxxxx@ybl.'); return; }
      B().busy(true, tr('Sending…'));
      B().api('spinUpi', { spinId: spinId, phone: phone, upi: v }).then(function (r) {
        lsSet(K.wins, lsGet(K.wins, []).map(function (w) { if (w.id === spinId) w.upi = r.upi; return w; }));
        f.outerHTML = '<div class="okbox small">✓ ' + esc(tr('Saved:')) + ' <b class="no-tr">' + esc(r.upi) + '</b>. ' + esc(tr('The admin will send it soon.')) + '</div>';
        paintHome();
      }).catch(function (er) { E.textContent = err(er); }).finally(function () { B().busy(false); });
    };
  }
  function upiSheet(id) {
    var w = lsGet(K.wins, []).filter(function (x) { return x.id === id; })[0]; if (!w) return;
    css();
    B().openSheet('<div class="sp"><h2 style="margin:0 36px 4px 0">💳 <span>Your UPI ID</span></h2><p class="small muted">' + esc(tr('Type your UPI ID. The admin will check the new member and send the money.')) + '</p>' +
      '<form id="spUpiF" class="sp-upi"><input name="upi" placeholder="name@okaxis" autocapitalize="off" autocomplete="off" spellcheck="false"><button class="btn ok" type="submit">' + esc(tr('Send')) + '</button></form><div id="spUpiErr" class="error small"></div></div>');
    wireUpi(id, myPhone());
  }
  function confetti() {
    try { navigator.vibrate && navigator.vibrate([60, 40, 120]); } catch (e) { /* ignore */ }
    var box = document.createElement('div'); box.className = 'sp-conf';
    var e = ['🎉', '✨', '🪙', '🎊', '💛'];
    for (var i = 0; i < 28; i++) { var s = document.createElement('span'); s.textContent = e[i % e.length]; s.style.left = (Math.random() * 100) + '%'; s.style.animationDelay = (Math.random() * 0.6) + 's'; s.style.fontSize = (16 + Math.random() * 18) + 'px'; box.appendChild(s); }
    document.body.appendChild(box); setTimeout(function () { box.remove(); }, 3200);
  }

  /* ------------------------------ admin: Admin › Tools › Lucky wheel rewards ------------------------------ */
  var AD = { d: null, all: false };
  function adminTools() {
    css();
    var anchor = document.getElementById('pwHelpHost'); if (!anchor) return;
    var card = anchor.closest('.card') || anchor.parentNode;
    var box = document.getElementById('spAdmin');
    if (!box) { box = document.createElement('div'); box.id = 'spAdmin'; box.className = card.className || 'card'; card.parentNode.insertBefore(box, card); }
    box.innerHTML = '<h3>🍀 <span>Lucky wheel rewards</span></h3><div id="spAdBody" class="small muted">' + esc(tr('Loading…')) + '</div>';
    box.onclick = adminClick;
    B().api('spinAdminList', {}).then(function (d) { AD.d = d; paintAdmin(); }).catch(function (e) { $('#spAdBody').textContent = err(e); });
  }
  function paintAdmin() {
    var d = AD.d, host = $('#spAdBody'); if (!host || !d) return;
    var wins = d.list.filter(function (x) { return x.result === 'win'; });
    var due = wins.filter(function (x) { return x.status === 'won'; });
    var badge = function (s) { return s === 'approved' ? '<span class="sp-tag ok">✓ approved</span>' : s === 'rejected' ? '<span class="sp-tag bad">✗ rejected</span>' : s === 'missing' ? '<span class="sp-tag bad">request missing</span>' : '<span class="sp-tag">⏳ waiting</span>'; };
    var row = function (x) {
      var up = x.upi ? 'upi://pay?pa=' + encodeURIComponent(x.upi) + '&pn=' + encodeURIComponent(x.name || 'Family') + '&am=' + encodeURIComponent(x.amount) + '&cu=INR&tn=' + encodeURIComponent(B().brand() + ' reward') : '';
      var wa = pkey(x.phone) ? 'https://wa.me/' + pkey(x.phone) + '?text=' + encodeURIComponent('Hi ' + (x.name || '') + ', we sent ' + rupee(x.amount) + ' to your UPI ' + (x.upi || '') + ' for adding ' + x.added_name + ' to ' + B().brand() + '. Thank you! Please keep adding missing members: ' + siteUrl()) : '';
      return '<li class="sp-arow' + (x.status === 'won' ? ' due' : '') + '"><div><b class="no-tr">' + esc(x.name) + '</b> · <a class="no-tr" href="tel:' + esc(digits(x.phone)) + '">' + esc(x.phone) + '</a> · <b>' + rupee(x.amount) + '</b> ' +
        (x.status === 'paid' ? '<span class="sp-tag ok">💸 paid</span>' : x.status === 'rejected' ? '<span class="sp-tag bad">rejected</span>' : '<span class="sp-tag">to pay</span>') + '</div>' +
        '<div class="small"><span>Added</span>: ' + (x.result_id ? '<button type="button" class="link small no-tr" data-open="' + esc(x.result_id) + '">' + esc(x.added_name) + '</button>' : '<b class="no-tr">' + esc(x.added_name) + '</b>') + ' ' + badge(x.added_status) +
        ' · <span class="muted">#' + esc(x.seq) + ' · ' + esc(String(x.at).slice(0, 10)) + '</span></div>' +
        (x.dup_note ? '<div class="small sp-warn">⚠️ <span>Same name as</span> <span class="no-tr">' + esc(x.dup_note) + '</span></div>' : '') +
        '<div class="small">UPI: ' + (x.upi ? '<b class="no-tr">' + esc(x.upi) + '</b> <button type="button" class="link small" data-sp-copy="' + esc(x.upi) + '">Copy</button>' : '<span class="muted">' + esc(tr('not given yet')) + '</span>') + '</div>' +
        '<div class="sp-abtns">' + (x.status === 'won' && up ? '<a class="btn ok small" href="' + esc(up) + '">💳 <span>Pay</span> ' + rupee(x.amount) + '</a>' : '') +
        (x.status === 'won' ? '<button type="button" class="btn light small" data-sp-set="paid" data-id="' + esc(x.id) + '">✓ <span>Mark paid</span></button><button type="button" class="btn danger small" data-sp-set="rejected" data-id="' + esc(x.id) + '">✗ <span>Reject</span></button>'
          : '<button type="button" class="link small" data-sp-set="won" data-id="' + esc(x.id) + '">' + esc(tr('Undo')) + '</button>') +
        (x.status === 'paid' && wa ? '<a class="btn light small" target="_blank" rel="noopener" href="' + esc(wa) + '">💬 <span>Tell them</span></a>' : '') + '</div></li>';
    };
    var spins = d.list.slice(0, AD.all ? 300 : 15);
    host.className = 'small';
    host.innerHTML = '<div class="sp-astats"><div><b>' + rupee(d.budget - d.left) + '</b><span>of ' + rupee(d.budget) + ' given</span></div><div><b>' + rupee(d.paid) + '</b><span>paid</span></div>' +
      '<div><b>' + d.spins + '</b><span>spins</span></div><div><b>#' + d.nextWinAt + '</b><span>next win (now #' + d.lastSeq + ')</span></div></div>' +
      '<p class="muted">' + esc(tr('Pay only after you approve the new member (Admin › Queue). Rules and slices: Settings tab, SPIN_* rows.')) + (d.on ? '' : ' <b>SPIN = NO</b>') + '</p>' +
      '<b>' + esc(tr('Winners')) + (due.length ? ' · ' + due.length + ' ' + esc(tr('to pay')) : '') + '</b>' +
      (wins.length ? '<ul class="plist">' + wins.map(row).join('') + '</ul>' : '<p class="muted">' + esc(tr('No winners yet.')) + '</p>') +
      '<details' + (AD.all ? ' open' : '') + '><summary>' + esc(tr('All spins')) + '</summary><ul class="plist">' + spins.map(function (x) {
        return '<li class="small"><b class="no-tr">' + esc(x.name) + '</b> <span class="no-tr muted">' + esc(x.phone) + '</span> → <span class="no-tr">' + esc(x.added_name) + '</span> ' + badge(x.added_status) +
          ' · ' + (x.result === 'win' ? '🎉 ' + rupee(x.amount) : '—') + (x.seq ? ' · #' + esc(x.seq) : ' · ' + esc(tr('already won'))) + (x.dup_note ? ' ⚠️' : '') + '</li>';
      }).join('') + '</ul>' + (!AD.all && d.list.length > 15 ? '<button type="button" class="link small" data-sp-all>' + esc(tr('Show all')) + '</button>' : '') + '</details>';
  }
  function adminClick(e) {
    var t;
    if ((t = e.target.closest('[data-open]'))) { B().openPerson(t.getAttribute('data-open')); return; }
    if ((t = e.target.closest('[data-sp-copy]'))) { var v = t.getAttribute('data-sp-copy'); (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { B().toast(tr('Copied.')); }, function () { prompt('UPI', v); }); return; }
    if (e.target.closest('[data-sp-all]')) { AD.all = true; paintAdmin(); return; }
    if ((t = e.target.closest('[data-sp-set]'))) {
      var st = t.getAttribute('data-sp-set'), id = t.getAttribute('data-id');
      var x = AD.d.list.filter(function (y) { return y.id === id; })[0];
      if (st === 'paid' && x && x.added_status !== 'approved' && !confirm(tr('The new member is not approved yet. Mark as paid anyway?'))) return;
      if (st === 'rejected' && !confirm(tr('Reject this reward? The money goes back to the budget.'))) return;
      t.disabled = true;
      B().api('spinAdminSet', { id: id, status: st }).then(function () {
        AD.d.list.forEach(function (y) { if (y.id === id) { y.status = st; } });
        B().toast(tr('Saved ✓'));
        return B().api('spinAdminList', {}).then(function (d) { AD.d = d; paintAdmin(); });
      }).catch(function (er) { t.disabled = false; B().toast(err(er), true); });
    }
  }

  /* ------------------------------ styles ------------------------------ */
  function css() {
    if (document.getElementById('spCss')) return;
    var st = document.createElement('style'); st.id = 'spCss';
    st.textContent = [
      '.sp-hcard{position:relative;display:flex;gap:12px;align-items:flex-start;background:linear-gradient(135deg,#fff7e6,#fff);border:1px solid #f3d9a4;border-radius:14px;padding:12px 14px;margin:10px 0}',
      '.sp-hcard .big{font-size:34px;line-height:1}.sp-hspin{display:inline-block;animation:spWob 3s ease-in-out infinite}',
      '.sp-head{display:block;font-size:17px;padding-right:18px}',
      '.sp-steps{list-style:none;margin:8px 0;padding:0;display:flex;flex-direction:column;gap:6px;text-align:left}',
      '.sp-steps li{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid #e9ecef;border-radius:10px;padding:7px 9px;font-size:14px;line-height:1.25}',
      '.sp-steps li.on{border-color:#2b8a3e;background:#ebfbee;box-shadow:0 0 0 2px #b2f2bb}.sp-steps li.done{opacity:.6}',
      '.sp-steps .sp-n{flex:none;width:24px;height:24px;border-radius:50%;background:#1f3a5f;color:#fff;font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center}',
      '.sp-steps li.on .sp-n{background:#2b8a3e}.sp-steps .sp-ic{flex:none;font-size:18px}.sp-steps .sp-tx{display:flex;flex-direction:column}.sp-steps small{color:#666;font-size:12px}',
      '.sp-compact li{padding:5px 8px;font-size:13px}.sp-compact .sp-n{width:20px;height:20px;font-size:12px}.sp-compact .sp-ic{font-size:15px}',
      '.sp-hcard>.link{position:absolute;top:6px;right:8px}.sp-hbtns{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}',
      '.sp-left{display:inline-block;background:#2b8a3e;color:#fff;border-radius:999px;padding:0 8px;font-weight:700;font-size:12px}',
      '@keyframes spWob{0%,100%{transform:rotate(0)}50%{transform:rotate(25deg)}}',
      '.sp-rels{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:6px 0 10px}.sp .sp-rel{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:62px;padding:6px 2px;font-size:13px;min-width:0}.sp .sp-rel span{overflow:hidden;text-overflow:ellipsis;max-width:100%;white-space:nowrap}.sp .sp-rel .qa-ico{font-size:22px}',
      '@media (max-width:330px){.sp-rels{grid-template-columns:repeat(3,minmax(0,1fr))}}',
      '.sp-pick{width:100%;margin:4px 0 6px}.sp-rules{text-align:center;margin:6px 0}.sp-dup{margin:4px 0}',
      '.sp-wheelbox{text-align:center}.sp-stage{position:relative;width:min(78vw,320px,52dvh);margin:6px auto 4px;aspect-ratio:1}',
      '.sp-rot{width:100%;height:100%;border-radius:50%;box-shadow:0 6px 24px rgba(0,0,0,.18),0 0 0 6px #1f3a5f inset}',
      '.sp-svg{width:100%;height:100%;display:block}.sp-free{animation:spFree .5s linear infinite}',
      '@keyframes spFree{from{transform:rotate(0)}to{transform:rotate(360deg)}}',
      '.sp-pointer{position:absolute;left:50%;top:-6px;transform:translateX(-50%);width:0;height:0;border-left:16px solid transparent;border-right:16px solid transparent;border-top:30px solid #e03131;z-index:2;filter:drop-shadow(0 2px 2px rgba(0,0,0,.3))}',
      '.sp-go{width:100%;font-size:20px;font-weight:800;padding:14px;margin-top:8px;letter-spacing:1px}',
      '.sp-win,.sp-lose{border-radius:12px;padding:12px;margin:8px 0}.sp-win{background:#ebfbee;border:1px solid #b2f2bb}.sp-lose{background:#f1f3f5}',
      '.sp-big{font-size:22px;font-weight:800;margin-bottom:4px}.sp-upi{display:flex;gap:6px;margin-top:8px}.sp-upi input{flex:1;min-width:0}',
      '.sp-acts{display:flex;flex-direction:column;gap:8px;margin-top:8px}',
      '.sp-banner{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(76px + env(safe-area-inset-bottom));z-index:9999;display:flex;align-items:center;gap:10px;background:#1f3a5f;color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,.3);width:min(94vw,440px);animation:spUp .35s ease-out}',
      '.sp-banner .small{opacity:.85}.sp-banner .link{color:#fff}.sp-banner>div{flex:1}.sp-bwheel{font-size:30px;animation:spFree 2s linear infinite;display:inline-block}',
      '@keyframes spUp{from{transform:translate(-50%,40px);opacity:0}to{transform:translate(-50%,0);opacity:1}}',
      '.sp-conf{position:fixed;inset:0;pointer-events:none;z-index:10000;overflow:hidden}.sp-conf span{position:absolute;top:-40px;animation:spFall 2.6s ease-in forwards}',
      '@keyframes spFall{to{transform:translateY(110vh) rotate(540deg)}}',
      '.sp-astats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0}.sp-astats div{background:#f1f3f5;border-radius:10px;padding:6px;text-align:center}',
      '.sp-astats b{display:block;font-size:16px}.sp-astats span{font-size:11px;color:#666}@media (max-width:380px){.sp-astats{grid-template-columns:repeat(2,1fr)}}',
      '.sp-arow.due{border-left:4px solid #f08c00;padding-left:8px}.sp-abtns{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}',
      '.sp-tag{display:inline-block;font-size:11px;border-radius:999px;padding:0 7px;background:#fff3bf;color:#7a5b00}.sp-tag.ok{background:#d3f9d8;color:#2b8a3e}.sp-tag.bad{background:#ffe3e3;color:#c92a2a}',
      '.sp-warn{color:#c92a2a}',
      '@media (prefers-reduced-motion:reduce){.sp-hspin,.sp-bwheel{animation:none}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ------------------------------ wiring ------------------------------ */
  document.addEventListener('click', function (e) {
    if (!B() || !e.target || !e.target.closest) return;
    var t;
    if ((t = e.target.closest('[data-sp-go]'))) { e.preventDefault(); spin(t.getAttribute('data-sp-go')); return; }
    if ((t = e.target.closest('[data-spin-open]'))) { e.preventDefault(); e.stopPropagation(); var bn = $('#spBanner'); if (bn) bn.remove(); if (creds().length) openWheel(); else openAdd(); return; }
    if ((t = e.target.closest('[data-sp-add]'))) { e.preventDefault(); e.stopPropagation(); openAdd(); return; }
    if ((t = e.target.closest('[data-sp-upi]'))) { e.preventDefault(); e.stopPropagation(); upiSheet(t.getAttribute('data-sp-upi')); return; }
    if ((t = e.target.closest('[data-sp-share]'))) { e.preventDefault(); e.stopPropagation(); B().waShare(shareText(parseInt(t.getAttribute('data-sp-share'), 10) || 0)); return; }
    if ((t = e.target.closest('[data-sp-bx]'))) { e.preventDefault(); var b2 = $('#spBanner'); if (b2) b2.remove(); return; }
    if ((t = e.target.closest('[data-sp-hhide]'))) { e.preventDefault(); e.stopPropagation(); lsSet(K.hide, Date.now() + 14 * 864e5); paintHome(); }
  }, true);
  function fromHash() {
    if (!/[#&]spin\b/.test(location.hash)) return;
    history.replaceState(null, '', location.pathname + location.search);
    var wait = function (n) { // let the language / login screens go first
      var sh = document.getElementById('sheet');
      if (n > 0 && sh && !sh.classList.contains('hidden')) { setTimeout(function () { wait(n - 1); }, 700); return; }
      if (live()) { if (creds().length) openWheel(); else openAdd(); }
    };
    wait(40);
  }
  window.addEventListener('hashchange', function () { if (B() && B().ready()) fromHash(); });
  function boot(n) {
    if (!B() || !B().ready()) { if (n < 120) setTimeout(function () { boot(n + 1); }, 250); return; }
    if (SP.booted) return; SP.booted = true;
    if (B().addWords) B().addWords(WORDS);
    SP.cfg = lsGet(K.cfg, null);
    var had = JSON.stringify(SP.cfg || {});
    if (SP.cfg) paintHome();
    load().then(function (d) {
      if (JSON.stringify(d) === had) return;
      if (document.getElementById('rmSpinHome')) paintHome(); else if (B().rerenderHome) B().rerenderHome();
    }).catch(function (e) { err(e); }).then(fromHash);
  }
  window.RMSpin = { onApi: onApi, homeHtml: homeHtml, adminTools: adminTools, open: function () { if (creds().length) openWheel(); else openAdd(); }, add: openAdd, wheel: openWheel, ageToYear: ageToYear, refresh: function () { return load().then(paintHome); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(0); }); else boot(0);

  /* ------------------------------ words in Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) ------------------------------ */
  var WORDS = {
    'Try your luck': ['ഭാഗ്യം പരീക്ഷിക്കൂ', 'अपनी किस्मत आज़माएँ', 'ನಿಮ್ಮ ಅದೃಷ್ಟ ಪರೀಕ್ಷಿಸಿ'],
    'Add your family & try your luck': ['കുടുംബത്തെ ചേർക്കൂ, ഭാഗ്യം പരീക്ഷിക്കൂ', 'परिवार जोड़ें और किस्मत आज़माएँ', 'ಕುಟುಂಬವನ್ನು ಸೇರಿಸಿ, ಅದೃಷ್ಟ ಪರೀಕ್ಷಿಸಿ'],
    'Add a missing family member, then spin the wheel. Win up to': ['വിട്ടുപോയ ഒരു കുടുംബാംഗത്തെ ചേർത്ത് ചക്രം കറക്കൂ. നേടാം', 'छूटे हुए परिवार के सदस्य को जोड़ें, फिर पहिया घुमाएँ। जीतें', 'ಬಿಟ್ಟುಹೋದ ಕುಟುಂಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ, ಚಕ್ರ ತಿರುಗಿಸಿ. ಗೆಲ್ಲಿ'],
    'Add one missing family member. You get one spin for each new member.': ['വിട്ടുപോയ ഒരു കുടുംബാംഗത്തെ ചേർക്കൂ. ഓരോ പുതിയ അംഗത്തിനും ഒരു കറക്കം.', 'छूटे हुए एक सदस्य को जोड़ें। हर नए सदस्य पर एक बार घुमाने का मौका।', 'ಬಿಟ್ಟುಹೋದ ಒಬ್ಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ. ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರಿಗೆ ಒಂದು ಸುತ್ತು.'],
    'Who is this person to you?': ['ഇവർ നിങ്ങളുടെ ആരാണ്?', 'यह व्यक्ति आपके क्या लगते हैं?', 'ಇವರು ನಿಮಗೆ ಏನಾಗಬೇಕು?'],
    'Pick from my contacts': ['എന്റെ കോൺടാക്റ്റുകളിൽ നിന്ന് എടുക്കുക', 'मेरे कॉन्टैक्ट से चुनें', 'ನನ್ನ ಸಂಪರ್ಕಗಳಿಂದ ಆಯ್ಕೆ'],
    'Their mobile': ['അവരുടെ മൊബൈൽ', 'उनका मोबाइल', 'ಅವರ ಮೊಬೈಲ್'],
    'Your mobile': ['നിങ്ങളുടെ മൊബൈൽ', 'आपका मोबाइल', 'ನಿಮ್ಮ ಮೊಬೈಲ್'],
    'Age or year of birth': ['പ്രായം അല്ലെങ്കിൽ ജനന വർഷം', 'उम्र या जन्म वर्ष', 'ವಯಸ್ಸು ಅಥವಾ ಹುಟ್ಟಿದ ವರ್ಷ'],
    'Born about': ['ഏകദേശം ജനിച്ചത്', 'लगभग जन्म', 'ಸುಮಾರು ಹುಟ್ಟಿದ್ದು'],
    'for the reward': ['സമ്മാനത്തിനായി', 'इनाम के लिए', 'ಬಹುಮಾನಕ್ಕಾಗಿ'],
    'Add & spin': ['ചേർത്ത് കറക്കൂ', 'जोड़ें और घुमाएँ', 'ಸೇರಿಸಿ ಮತ್ತು ತಿರುಗಿಸಿ'],
    'Spin now': ['ഇപ്പോൾ കറക്കൂ', 'अभी घुमाएँ', 'ಈಗ ತಿರುಗಿಸಿ'],
    'SPIN': ['കറക്കൂ', 'घुमाएँ', 'ತಿರುಗಿಸಿ'],
    'Spinning…': ['കറങ്ങുന്നു…', 'घूम रहा है…', 'ತಿರುಗುತ್ತಿದೆ…'],
    'You unlocked a spin!': ['നിങ്ങൾക്ക് ഒരു കറക്കം കിട്ടി!', 'आपको एक स्पिन मिला!', 'ನಿಮಗೆ ಒಂದು ಸುತ್ತು ಸಿಕ್ಕಿತು!'],
    'Better luck next time': ['അടുത്ത തവണ ഭാഗ്യം', 'अगली बार किस्मत', 'ಮುಂದಿನ ಬಾರಿ ಅದೃಷ್ಟ'],
    'Better luck next time!': ['അടുത്ത തവണ ഭാഗ്യം ഉണ്ടാകട്ടെ!', 'अगली बार किस्मत साथ दे!', 'ಮುಂದಿನ ಬಾರಿ ಅದೃಷ್ಟ ಸಿಗಲಿ!'],
    'You received': ['നിങ്ങൾക്ക് ലഭിച്ചു', 'आपको मिले', 'ನಿಮಗೆ ಸಿಕ್ಕಿದೆ'],
    'You won': ['നിങ്ങൾ നേടി', 'आप जीते', 'ನೀವು ಗೆದ್ದಿದ್ದೀರಿ'],
    'left': ['ബാക്കി', 'बाकी', 'ಉಳಿದಿದೆ'],
    'Win up to': ['നേടാം', 'जीतें', 'ಗೆಲ್ಲಿ'],
    'one reward per mobile': ['ഒരു മൊബൈലിന് ഒരു സമ്മാനം', 'एक मोबाइल पर एक इनाम', 'ಒಂದು ಮೊಬೈಲ್‌ಗೆ ಒಂದು ಬಹುಮಾನ'],
    'Add another missing member to spin again.': ['വീണ്ടും കറക്കാൻ മറ്റൊരു അംഗത്തെ ചേർക്കൂ.', 'फिर से घुमाने के लिए एक और सदस्य जोड़ें।', 'ಮತ್ತೆ ತಿರುಗಿಸಲು ಇನ್ನೊಬ್ಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ.'],
    'Add another member': ['മറ്റൊരു അംഗത്തെ ചേർക്കൂ', 'एक और सदस्य जोड़ें', 'ಇನ್ನೊಬ್ಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ'],
    'Add missing members': ['വിട്ടുപോയവരെ ചേർക്കൂ', 'छूटे सदस्य जोड़ें', 'ಬಿಟ್ಟುಹೋದವರನ್ನು ಸೇರಿಸಿ'],
    'Spin again': ['വീണ്ടും കറക്കൂ', 'फिर घुमाएँ', 'ಮತ್ತೆ ತಿರುಗಿಸಿ'],
    'Won? Type your UPI ID': ['നേടിയോ? UPI ID നൽകൂ', 'जीते? अपना UPI ID लिखें', 'ಗೆದ್ದಿರಾ? UPI ID ಬರೆಯಿರಿ'],
    'Admin checks and sends your reward to UPI': ['അഡ്മിൻ പരിശോധിച്ച് സമ്മാനം UPI-ലേക്ക് അയയ്ക്കും', 'एडमिन जाँच कर इनाम UPI पर भेजेंगे', 'ಅಡ್ಮಿನ್ ಪರಿಶೀಲಿಸಿ ಬಹುಮಾನವನ್ನು UPI ಗೆ ಕಳುಹಿಸುತ್ತಾರೆ'],
    'Want to know how?': ['എങ്ങനെയെന്ന് അറിയണോ?', 'जानना चाहते हैं कैसे?', 'ಹೇಗೆಂದು ತಿಳಿಯಬೇಕೆ?'],
    '🎁 Waiting reward of ₹1000 for you!': ['🎁 ₹1000 സമ്മാനം നിങ്ങളെ കാത്തിരിക്കുന്നു!', '🎁 ₹1000 का इनाम आपका इंतज़ार कर रहा है!', '🎁 ₹1000 ಬಹುಮಾನ ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿದೆ!'],
    'Add a missing family member': ['വിട്ടുപോയ ഒരു കുടുംബാംഗത്തെ ചേർക്കൂ', 'छूटे हुए परिवार के सदस्य को जोड़ें', 'ಬಿಟ್ಟುಹೋದ ಕುಟುಂಬ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ'],
    'Someone who is not in RootMap yet': ['RootMap-ൽ ഇതുവരെ ഇല്ലാത്ത ഒരാൾ', 'जो अभी RootMap में नहीं हैं', 'ಇನ್ನೂ RootMap ನಲ್ಲಿ ಇಲ್ಲದವರು'],
    'Spin the wheel': ['ചക്രം കറക്കൂ', 'पहिया घुमाएँ', 'ಚಕ್ರ ತಿರುಗಿಸಿ'],
    'One spin for each new member': ['ഓരോ പുതിയ അംഗത്തിനും ഒരു കറക്കം', 'हर नए सदस्य पर एक स्पिन', 'ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರಿಗೆ ಒಂದು ಸುತ್ತು'],
    'After the new member is approved': ['പുതിയ അംഗത്തെ അംഗീകരിച്ച ശേഷം', 'नए सदस्य की मंज़ूरी के बाद', 'ಹೊಸ ಸದಸ್ಯರನ್ನು ಅನುಮೋದಿಸಿದ ನಂತರ'],
    'Tell the family': ['കുടുംബത്തോട് പറയൂ', 'परिवार को बताएँ', 'ಕುಟುಂಬಕ್ಕೆ ತಿಳಿಸಿ'],
    'Paid to your UPI. Thank you! Share it and invite the family to try their luck.': ['നിങ്ങളുടെ UPI-ലേക്ക് അയച്ചു. നന്ദി! പങ്കിട്ട് കുടുംബത്തെ ക്ഷണിക്കൂ.', 'आपके UPI में भेज दिया। धन्यवाद! शेयर करें और परिवार को बुलाएँ।', 'ನಿಮ್ಮ UPI ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ. ಧನ್ಯವಾದ! ಹಂಚಿ, ಕುಟುಂಬವನ್ನು ಆಹ್ವಾನಿಸಿ.'],
    'Share on WhatsApp': ['WhatsApp-ൽ പങ്കിടൂ', 'WhatsApp पर भेजें', 'WhatsApp ನಲ್ಲಿ ಹಂಚಿ'],
    'Type your UPI ID. The admin will check the new member and send the money.': ['നിങ്ങളുടെ UPI ID നൽകൂ. പുതിയ അംഗത്തെ പരിശോധിച്ച ശേഷം അഡ്മിൻ പണം അയയ്ക്കും.', 'अपना UPI ID लिखें। एडमिन नए सदस्य की जाँच करके पैसे भेजेंगे।', 'ನಿಮ್ಮ UPI ID ಬರೆಯಿರಿ. ಹೊಸ ಸದಸ್ಯರನ್ನು ಪರಿಶೀಲಿಸಿ ಅಡ್ಮಿನ್ ಹಣ ಕಳುಹಿಸುತ್ತಾರೆ.'],
    'To get more, please keep adding missing members.': ['കൂടുതൽ നേടാൻ വിട്ടുപോയ അംഗങ്ങളെ ചേർത്തുകൊണ്ടിരിക്കൂ.', 'और पाने के लिए छूटे सदस्य जोड़ते रहें।', 'ಇನ್ನಷ್ಟು ಪಡೆಯಲು ಬಿಟ್ಟುಹೋದ ಸದಸ್ಯರನ್ನು ಸೇರಿಸುತ್ತಿರಿ.'],
    'Please keep adding missing members. Every new member makes our family tree stronger.': ['വിട്ടുപോയ അംഗങ്ങളെ ചേർത്തുകൊണ്ടിരിക്കൂ. ഓരോ പുതിയ അംഗവും നമ്മുടെ കുടുംബവൃക്ഷത്തെ ശക്തമാക്കുന്നു.', 'छूटे सदस्य जोड़ते रहें। हर नया सदस्य हमारे परिवार के पेड़ को मज़बूत बनाता है।', 'ಬಿಟ್ಟುಹೋದ ಸದಸ್ಯರನ್ನು ಸೇರಿಸುತ್ತಿರಿ. ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರು ನಮ್ಮ ಕುಟುಂಬ ವೃಕ್ಷವನ್ನು ಬಲಪಡಿಸುತ್ತಾರೆ.'],
    'One reward per mobile number. The admin checks every new member before sending a reward.': ['ഒരു മൊബൈൽ നമ്പറിന് ഒരു സമ്മാനം. സമ്മാനം അയയ്ക്കുന്നതിന് മുമ്പ് അഡ്മിൻ ഓരോ പുതിയ അംഗത്തെയും പരിശോധിക്കും.', 'एक मोबाइल नंबर पर एक इनाम। इनाम भेजने से पहले एडमिन हर नए सदस्य की जाँच करते हैं।', 'ಒಂದು ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ ಒಂದು ಬಹುಮಾನ. ಬಹುಮಾನ ಕಳುಹಿಸುವ ಮೊದಲು ಅಡ್ಮಿನ್ ಪ್ರತಿ ಹೊಸ ಸದಸ್ಯರನ್ನು ಪರಿಶೀಲಿಸುತ್ತಾರೆ.'],
    'Duplicates get no spin.': ['ആവർത്തിച്ചവർക്ക് കറക്കമില്ല.', 'दोहराए गए सदस्य पर स्पिन नहीं।', 'ಪುನರಾವರ್ತಿತರಿಗೆ ಸುತ್ತು ಇಲ್ಲ.'],
    'Add a missing family member to unlock your spin.': ['കറക്കാൻ വിട്ടുപോയ ഒരു കുടുംബാംഗത്തെ ചേർക്കൂ.', 'स्पिन पाने के लिए छूटे हुए सदस्य को जोड़ें।', 'ಸುತ್ತು ಪಡೆಯಲು ಬಿಟ್ಟುಹೋದ ಸದಸ್ಯರನ್ನು ಸೇರಿಸಿ.'],
    'Add UPI ID': ['UPI ID ചേർക്കൂ', 'UPI ID जोड़ें', 'UPI ID ಸೇರಿಸಿ'],
    'Your UPI ID': ['നിങ്ങളുടെ UPI ID', 'आपका UPI ID', 'ನಿಮ್ಮ UPI ID'],
    'Spin for adding': ['ചേർത്തതിനുള്ള കറക്കം:', 'जोड़ने का स्पिन:', 'ಸೇರಿಸಿದ್ದಕ್ಕಾಗಿ ಸುತ್ತು:'],
    'spins left': ['ബാക്കി കറക്കങ്ങൾ', 'बाकी स्पिन', 'ಉಳಿದ ಸುತ್ತುಗಳು'],
    'Son': ['മകൻ', 'बेटा', 'ಮಗ'], 'Daughter': ['മകൾ', 'बेटी', 'ಮಗಳು'], 'Wife': ['ഭാര്യ', 'पत्नी', 'ಹೆಂಡತಿ'], 'Husband': ['ഭർത്താവ്', 'पति', 'ಗಂಡ'],
    'Father': ['പിതാവ്', 'पिता', 'ತಂದೆ'], 'Mother': ['മാതാവ്', 'माता', 'ತಾಯಿ'], 'Brother': ['സഹോദരൻ', 'भाई', 'ಸಹೋದರ'], 'Sister': ['സഹോദരി', 'बहन', 'ಸಹೋದರಿ']
  };
})();
