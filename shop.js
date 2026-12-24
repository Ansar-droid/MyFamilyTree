/* RootMap · Family Business (shop) · Dec 21
 * Family members list their business (Juice shop, Battery shop, Grocery, Gifting...) and products.
 * Buyers browse by category, fill a cart and send the order to the owner on WhatsApp.
 * Every order is also logged in the Sheet (tab "Shop Orders") so the owner can confirm it and the buyer can follow it.
 * Loaded after index.html's main script; talks to it through window.RM_BRIDGE. Backend: backend/Shop.gs.
 */
(function () {
  'use strict';
  var B = function () { return window.RM_BRIDGE || null; };
  var K = { cache: 'rm_shop_cache_v1', cart: 'rm_shop_cart_v1', orders: 'rm_shop_orders_v1', buyer: 'rm_shop_buyer_v1', pend: 'rm_shop_pending_v1', hide: 'rm_shop_home_hide_v1' };
  // category: [emoji, label, colour, default unit, about placeholder]
  var CATS = {
    juice: ['🧃', 'Juice shop', '#f08c00', 'glass', 'Fresh juices, shakes, falooda…'],
    battery: ['🔋', 'Battery shop', '#0f8b8d', 'piece', 'Car, bike and inverter batteries, service…'],
    grocery: ['🛒', 'Grocery', '#2b8a3e', 'kg', 'Rice, spices, oil, daily needs…'],
    gifting: ['🎁', 'Gifting', '#d6336c', 'piece', 'Gift hampers, flowers, wedding gifts…'],
    bakery: ['🍰', 'Bakery & sweets', '#b5651d', 'kg', 'Cakes, snacks, homemade sweets…'],
    food: ['🍲', 'Food & catering', '#e8590c', 'plate', 'Biriyani, meals, party orders…'],
    clothing: ['👗', 'Clothing', '#7048e8', 'piece', 'Sarees, kids wear, tailoring…'],
    electronics: ['📱', 'Mobiles & electronics', '#1c7ed6', 'piece', 'Phones, accessories, repairs…'],
    beauty: ['💄', 'Beauty & salon', '#c2255c', 'service', 'Bridal makeup, mehendi, salon…'],
    services: ['🛠️', 'Services', '#495057', 'service', 'Plumbing, tuition, travel, repairs…'],
    farm: ['🌾', 'Farm produce', '#5c940d', 'kg', 'Coffee, pepper, honey, fruits…'],
    other: ['🏪', 'Other', '#1f3a5f', 'piece', 'What do you sell?']
  };
  var UNITS = {
    juice: ['glass', 'bottle', 'litre'], battery: ['piece', 'set'], grocery: ['kg', '500 g', 'packet', 'litre', 'dozen', 'piece'],
    gifting: ['piece', 'box', 'set'], bakery: ['kg', 'piece', 'box', 'dozen'], food: ['plate', 'kg', 'piece', 'box'], clothing: ['piece', 'set', 'metre'],
    electronics: ['piece'], beauty: ['service', 'piece'], services: ['service', 'hour', 'visit'], farm: ['kg', 'litre', 'packet'], other: ['piece', 'kg', 'service']
  };
  var STATES = { new: ['🆕', 'New', '#1c7ed6'], confirmed: ['✅', 'Confirmed', '#2b8a3e'], ready: ['📦', 'Ready', '#f08c00'], done: ['🎉', 'Delivered', '#495057'], cancelled: ['✖', 'Cancelled', '#c92a2a'] };
  var SH = { d: null, loading: null, cat: 'all', q: '', pq: '', old: false, started: false, booted: false };

  /* ------------------------------ small helpers ------------------------------ */
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(v) { return B().esc(v); }
  function tr(s) { return B().trText(s); }
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full */ } }
  function money(n) { n = Number(n) || 0; return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
  function cat(k) { return CATS[k] || CATS.other; }
  function catLabel(s) { return s.category === 'other' && s.category_other ? s.category_other : cat(s.category)[1]; }
  function isAdmin() { var S = B().S; return !!(S.me && S.me.isAdmin); }
  function me() { return B().meId() || ''; }
  function pname(id) { var p = B().S.byId[id]; return p ? p.name : ''; }
  function shops() { return SH.d && SH.d.shops ? SH.d.shops : []; }
  function shopById(id) { return shops().filter(function (s) { return s.id === id; })[0]; }
  function prodsOf(sid) { return (SH.d && SH.d.products || []).filter(function (p) { return p.shop_id === sid; }); }
  function prodById(id) { return (SH.d && SH.d.products || []).filter(function (p) { return p.id === id; })[0]; }
  function myShops() { var m = me(); return m ? shops().filter(function (s) { return s.owner_id === m && s.status !== 'removed'; }) : []; }
  function canManage(s) { return !!s && (isAdmin() || (me() && s.owner_id === me())); }
  function newOrders(sid) { return (SH.d && SH.d.new_orders && SH.d.new_orders[sid]) || 0; }
  function isPhone() { return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent); }
  function img(url, alt) { return url ? '<img src="' + esc(url) + '" alt="' + esc(alt || '') + '" loading="lazy" referrerpolicy="no-referrer">' : ''; }
  function bigUrl(u) { return String(u || '').replace(/sz=w\d+/, 'sz=w1200'); }
  function stockLeft(p) { return p.stock_qty === '' || p.stock_qty == null ? -1 : parseInt(p.stock_qty, 10) || 0; }
  function inStock(p) { return p.in_stock !== 'NO' && stockLeft(p) !== 0; }
  /** "your cousin", "your uncle"... from the family tree (only for a visitor who picked their name). */
  var REL = { at: 0, map: {} };
  function relOf(id) {
    var m = me(); if (!m || !id) return '';
    if (id === m) return 'You';
    if (REL.me !== m || Date.now() - REL.at > 60000) {
      REL.map = {}; REL.me = m; REL.at = Date.now();
      try { (B().connectedOf(m) || []).forEach(function (x) { REL.map[x.id] = x.rel; }); } catch (e) { /* tree not ready */ }
    }
    return REL.map[id] || '';
  }
  function err(e) {
    var m = String(e && e.message || e);
    if (/Unknown action: shop/.test(m)) { SH.old = true; return tr('Family Business needs the new Apps Script (Shop.gs). Ask the admin to update it.'); }
    return m;
  }

  /* ------------------------------ data ------------------------------ */
  function load(fresh) {
    if (SH.loading && !fresh) return SH.loading;
    var p = B().socialApiSoft('shopList', fresh ? { fresh: 1 } : {}).then(function (d) {
      SH.old = false; SH.d = d; lsSet(K.cache, d); return d;
    }).catch(function (e) { err(e); if (!SH.d) SH.d = { shops: [], products: [] }; throw e; });
    SH.loading = p.then(function () { SH.loading = null; }, function () { SH.loading = null; });
    return p;
  }
  function upsert(list, x) { var a = SH.d[list] = SH.d[list] || []; var i = a.map(function (y) { return y.id; }).indexOf(x.id); if (i === -1) a.push(x); else a[i] = x; lsSet(K.cache, SH.d); }

  /* ------------------------------ cart (kept on this phone, one cart per business) ------------------------------ */
  function carts() { return lsGet(K.cart, {}); }
  function cartOf(sid) { return carts()[sid] || {}; }
  function setQty(sid, pid, q) {
    var c = carts(), x = c[sid] = c[sid] || {};
    if (q > 0) x[pid] = q; else delete x[pid];
    if (!Object.keys(x).length) delete c[sid];
    lsSet(K.cart, c);
  }
  function cartLines(sid) {
    var c = cartOf(sid);
    return Object.keys(c).map(function (pid) { var p = prodById(pid); return p && p.status !== 'removed' ? { p: p, qty: c[pid], sum: (parseFloat(p.price) || 0) * c[pid] } : null; }).filter(Boolean);
  }
  function cartCount(sid) { return cartLines(sid).reduce(function (a, l) { return a + l.qty; }, 0); }
  function cartTotal(sid) { return cartLines(sid).reduce(function (a, l) { return a + l.sum; }, 0); }

  /* ------------------------------ styles ------------------------------ */
  function css() {
    if ($('#rsCss')) return;
    var st = document.createElement('style'); st.id = 'rsCss';
    st.textContent = [
      '.rs{min-height:62vh;min-height:62dvh}',
      '.rs-hero{margin:0 36px 8px 0}.rs-hero h2{margin:0;font-size:21px}.rs-hero p{margin:2px 0 0}',
      '.rs-q{margin:6px 0 8px;border-radius:999px;padding-left:38px;background:#fff url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2716%27 height=%2716%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23667085%27 stroke-width=%272.5%27%3E%3Ccircle cx=%2711%27 cy=%2711%27 r=%277%27/%3E%3Cpath d=%27m20 20-3.5-3.5%27/%3E%3C/svg%3E") 14px 50% no-repeat}',
      '.rs-cats{display:flex;gap:6px;overflow-x:auto;padding:2px 0 8px;scrollbar-width:none}.rs-cats::-webkit-scrollbar{display:none}',
      '.rs-cat{flex:0 0 auto;border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:7px 12px;font:inherit;font-size:14px;font-weight:600;color:var(--text);cursor:pointer;white-space:nowrap}',
      '.rs-cat.on{background:var(--brand);border-color:var(--brand);color:#fff}.rs-cat i{font-style:normal;opacity:.7;font-size:12px;margin-left:3px}',
      '.rs-acts{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 10px}.rs-acts .btn{flex:1 1 auto;min-height:42px;position:relative}',
      '.rs-acts .badge,.rs-tabs .badge{position:static;margin-left:4px;display:inline-block}',
      '.rs-card{display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:#fff;border:1px solid var(--line);border-radius:16px;padding:10px;margin:0 0 10px;font:inherit;color:var(--text);cursor:pointer;box-shadow:0 1px 2px rgba(16,24,40,.05);position:relative}',
      '.rs-card:active{transform:scale(.99)}.rs-card.off{opacity:.65}',
      '.rs-logo{flex:0 0 auto;width:64px;height:64px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:30px;color:#fff;overflow:hidden}',
      '.rs-logo img{width:100%;height:100%;object-fit:cover}',
      '.rs-cb{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.rs-cb b{font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.rs-tag{display:inline-block;align-self:flex-start;font-size:12px;font-weight:700;border-radius:999px;padding:1px 8px;background:#f1f3f5}',
      '.rs-sub{font-size:13px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.rs-badges{display:flex;gap:6px;flex-wrap:wrap;font-size:12px}.rs-badges span{background:#eef4fb;color:var(--brand);border-radius:8px;padding:1px 6px}',
      '.rs-cartn{position:absolute;top:8px;right:10px;background:var(--ok);color:#fff;border-radius:999px;font-size:12px;font-weight:700;padding:2px 8px}',
      '.rs-match{font-size:12px;color:var(--ok);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.rs-empty{text-align:center;padding:22px 10px;color:var(--muted)}.rs-empty .big{font-size:46px}',
      '.rs-banner{margin:-18px -16px 0;height:92px;border-radius:18px 18px 0 0;position:relative}',
      '@media (min-width:760px){.rs-banner{border-radius:16px 16px 0 0}}',
      '.rs-shead{display:flex;gap:12px;align-items:flex-end;margin-top:-40px;padding:0 4px;position:relative}',
      '.rs-shead .rs-logo{width:84px;height:84px;border:4px solid #fff;border-radius:20px;font-size:40px;box-shadow:0 2px 8px rgba(0,0,0,.12)}',
      '.rs-shead h2{margin:0 0 2px;font-size:20px;line-height:1.2}',
      '.rs-info{font-size:14px;margin:8px 0;display:flex;flex-direction:column;gap:3px}',
      '.rs-back{z-index:3;border:0;background:rgba(255,255,255,.92);border-radius:999px;padding:6px 12px;font:inherit;font-weight:600;cursor:pointer;position:absolute;left:10px;top:10px;color:var(--brand)}',
      '.rs-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:8px 0 6px}',
      '@media (min-width:520px){.rs-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}',
      '.rs-p{background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}',
      '.rs-pi{position:relative;aspect-ratio:1/1;background:#f6f7f9;display:flex;align-items:center;justify-content:center;font-size:40px;border:0;padding:0;cursor:pointer;width:100%}',
      '.rs-pi img{width:100%;height:100%;object-fit:cover}',
      '.rs-oos{position:absolute;inset:0;background:rgba(255,255,255,.72);display:flex;align-items:center;justify-content:center;font-weight:800;color:var(--bad);font-size:14px}',
      '.rs-off{position:absolute;left:6px;top:6px;background:#2b8a3e;color:#fff;font-size:11px;font-weight:800;border-radius:6px;padding:1px 6px}',
      '.rs-pb{padding:8px;display:flex;flex-direction:column;gap:3px;flex:1}',
      '.rs-pn{font-weight:700;font-size:14px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
      '.rs-pr{font-weight:800;font-size:15px}.rs-pr s{color:var(--muted);font-weight:400;font-size:12px;margin-left:4px}.rs-pr small{font-weight:400;color:var(--muted);font-size:12px}',
      '.rs-left{font-size:11px;color:var(--warn);font-weight:700}',
      '.rs-step{display:flex;align-items:center;justify-content:space-between;margin-top:auto;border-radius:10px;overflow:hidden;border:1.5px solid var(--ok);min-height:38px}',
      '.rs-step button{border:0;background:#fff;color:var(--ok);font:inherit;font-size:20px;font-weight:800;width:40px;height:36px;cursor:pointer}',
      '.rs-step b{flex:1;text-align:center;color:var(--ok)}',
      '.rs-add{width:100%;margin-top:auto;border:1.5px solid var(--ok);background:#fff;color:var(--ok);border-radius:10px;font:inherit;font-weight:800;min-height:38px;cursor:pointer}',
      '.rs-add[disabled]{border-color:var(--line);color:var(--muted);cursor:default}',
      '.rs-bar{position:sticky;bottom:-24px;margin:10px -16px -24px;padding:10px 16px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(rgba(255,255,255,0),#fff 30%)}',
      '.rs-bar button{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;border:0;background:var(--ok);color:#fff;border-radius:14px;padding:13px 16px;font:inherit;font-weight:800;font-size:16px;cursor:pointer;box-shadow:0 4px 14px rgba(26,127,75,.35)}',
      '.rs-line{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}',
      '.rs-line .rs-th{width:48px;height:48px;border-radius:10px;overflow:hidden;background:#f6f7f9;display:flex;align-items:center;justify-content:center;font-size:22px;flex:0 0 auto}',
      '.rs-line .rs-th img{width:100%;height:100%;object-fit:cover}.rs-line .rs-lb{flex:1;min-width:0}',
      '.rs-line .rs-step{width:112px;flex:0 0 auto;margin:0}',
      '.rs-tot{display:flex;justify-content:space-between;font-size:18px;font-weight:800;margin:12px 0 4px}',
      '.rs-modes{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '.rs-wa{background:#25d366 !important;color:#fff !important;font-weight:800}',
      '.rs-note{background:#f1f8f4;border-radius:10px;padding:8px 10px;font-size:13px;color:#245c3d;margin:8px 0}',
      '.rs-tabs{display:flex;gap:6px;margin:8px 0 10px;border-bottom:1px solid var(--line)}',
      '.rs-tabs button{flex:1;border:0;background:none;font:inherit;font-weight:700;padding:10px 4px;color:var(--muted);border-bottom:3px solid transparent;cursor:pointer}',
      '.rs-tabs button.on{color:var(--brand);border-bottom-color:var(--brand)}',
      '.rs-row{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}',
      '.rs-row .rs-th{width:52px;height:52px;border-radius:10px;overflow:hidden;background:#f6f7f9;display:flex;align-items:center;justify-content:center;font-size:24px;flex:0 0 auto}',
      '.rs-row .rs-th img{width:100%;height:100%;object-fit:cover}',
      '.rs-pe{flex:1;min-width:0;border:0;background:none;text-align:left;font:inherit;color:inherit;padding:0;cursor:pointer}',
      '.rs-sw{position:relative;width:46px;height:26px;border-radius:999px;background:#ced4da;border:0;cursor:pointer;flex:0 0 auto}',
      '.rs-sw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .15s}',
      '.rs-sw.on{background:var(--ok)}.rs-sw.on::after{left:23px}',
      '.rs-ord{border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin:0 0 10px;background:#fff}',
      '.rs-ord .rs-oh{display:flex;justify-content:space-between;gap:8px;align-items:center}',
      '.rs-pill{display:inline-block;font-size:12px;font-weight:800;border-radius:999px;padding:2px 9px;color:#fff}',
      '.rs-ord ul{margin:6px 0;padding-left:18px;font-size:14px}',
      '.rs-sts{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.rs-sts .pchip{padding:6px 10px}',
      '.rs-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
      '@media (min-width:520px){.rs-tiles{grid-template-columns:repeat(4,minmax(0,1fr))}}',
      '.rs-tile{border:1.5px solid var(--line);background:#fff;border-radius:14px;padding:10px 4px;font:inherit;font-size:12.5px;font-weight:700;color:var(--text);display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;min-height:74px;text-align:center}',
      '.rs-tile span{font-size:26px}.rs-tile.on{border-color:var(--ok);background:#e7f6ee;color:var(--ok)}',
      '.rs-step-h{display:flex;align-items:center;gap:8px;margin:16px 0 2px;font-weight:800;font-size:15px}',
      '.rs-step-h i{font-style:normal;width:24px;height:24px;border-radius:50%;background:var(--brand);color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px}',
      '.rs-ph{display:flex;gap:10px;align-items:center}.rs-ph .rs-logo,.rs-ph .rs-th{width:72px;height:72px;border-radius:14px;background:#f1f3f5;color:var(--muted)}',
      '.rs-units{margin-top:6px}',
      '.rs-home{margin:12px 0}.rs-hstrip{display:flex;gap:10px;overflow-x:auto;padding:2px 0 6px;scrollbar-width:none}.rs-hstrip::-webkit-scrollbar{display:none}',
      '.rs-ht{flex:0 0 auto;width:92px;border:0;background:none;font:inherit;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;color:var(--text);position:relative}',
      '.rs-ht .rs-logo{width:68px;height:68px;border-radius:18px;font-size:32px;box-shadow:0 1px 4px rgba(0,0,0,.12)}',
      '.rs-ht b{font-size:12.5px;line-height:1.2;max-width:92px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere;text-align:center}.rs-ht small{font-size:11px;color:var(--muted);white-space:nowrap}',
      '.rs-ht .rs-cartn{top:-4px;right:4px}',
      '.rs-hcard{display:flex;gap:10px;align-items:center;background:linear-gradient(135deg,#eafaf1,#fff);border:1px solid #b7e4c7;border-radius:14px;padding:10px 12px;margin:10px 0}',
      '.rs-hcard .big{font-size:30px}.rs-hcard div{flex:1}',
      '.rs-alert{display:flex;gap:8px;align-items:center;background:#e7f5ff;border:1px solid #a5d8ff;color:#1864ab;border-radius:12px;padding:8px 10px;margin:4px 0 8px;font-size:14px;font-weight:600;width:100%;font-family:inherit;text-align:left;cursor:pointer}',
      '.rs-zoom img{width:100%;border-radius:14px;background:#f6f7f9}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ------------------------------ pieces ------------------------------ */
  function logoHtml(s, cls) {
    var c = cat(s.category);
    return '<span class="rs-logo ' + (cls || '') + '" style="background:' + c[2] + '">' + (s.logo_url ? img(s.logo_url, s.name) : c[0]) + '</span>';
  }
  function modeBadges(s) {
    return (s.delivery === 'YES' ? '<span>🚚 <span>Delivery</span></span>' : '') + (s.pickup === 'YES' ? '<span>🏪 <span>Pickup</span></span>' : '');
  }
  function shopCard(s, match) {
    var c = cat(s.category), n = cartCount(s.id), owner = pname(s.owner_id), rel = relOf(s.owner_id), pc = prodsOf(s.id).length;
    return '<button type="button" class="rs-card' + (s.status !== 'active' ? ' off' : '') + '" data-rs-shop="' + esc(s.id) + '">' + logoHtml(s) +
      '<span class="rs-cb"><b class="no-tr">' + esc(s.name) + '</b>' +
      '<span class="rs-tag" style="color:' + c[2] + '">' + c[0] + ' <span>' + esc(catLabel(s)) + '</span></span>' +
      (owner ? '<span class="rs-sub"><span>by</span> <span class="no-tr">' + esc(owner) + '</span>' + (rel ? ' · <span>' + esc(tr(rel)) + '</span>' : '') + '</span>' : '') +
      (s.place ? '<span class="rs-sub no-tr">📍 ' + esc(s.place) + '</span>' : '') +
      (match ? '<span class="rs-match no-tr">🔎 ' + esc(match) + '</span>' : '') +
      '<span class="rs-badges">' + modeBadges(s) + (pc ? '<span><b class="no-tr">' + pc + '</b> <span>' + (pc === 1 ? 'product' : 'products') + '</span></span>' : '') +
      (s.status === 'paused' ? '<span>⏸ <span>Closed for now</span></span>' : '') + (s.status === 'hidden' ? '<span>🚫 <span>Hidden by admin</span></span>' : '') + '</span></span>' +
      (n ? '<span class="rs-cartn">🛒 ' + n + '</span>' : '') + '</button>';
  }
  function stepper(sid, p) {
    var q = cartOf(sid)[p.id] || 0, left = stockLeft(p);
    if (!inStock(p)) return '<button type="button" class="rs-add" disabled>Out of stock</button>';
    if (!q) return '<button type="button" class="rs-add" data-rs-plus="' + esc(p.id) + '">＋ <span>Add</span></button>';
    return '<div class="rs-step"><button type="button" data-rs-minus="' + esc(p.id) + '" aria-label="Less">−</button><b class="no-tr">' + q + '</b>' +
      '<button type="button" data-rs-plus="' + esc(p.id) + '" aria-label="More"' + (left > 0 && q >= left ? ' disabled style="opacity:.35"' : '') + '>＋</button></div>';
  }
  function priceHtml(p) {
    var pr = parseFloat(p.price) || 0, mrp = parseFloat(p.mrp) || 0;
    return '<div class="rs-pr no-tr">' + money(pr) + (p.unit ? ' <small>/ ' + esc(tr(p.unit)) + '</small>' : '') + (mrp > pr ? '<s>' + money(mrp) + '</s>' : '') + '</div>';
  }
  function prodTile(s, p) {
    var c = cat(s.category), pr = parseFloat(p.price) || 0, mrp = parseFloat(p.mrp) || 0, left = stockLeft(p);
    return '<div class="rs-p" data-rs-p="' + esc(p.id) + '"><button type="button" class="rs-pi" data-rs-zoom="' + esc(p.id) + '">' + (p.photo_url ? img(p.photo_url, p.name) : c[0]) +
      (mrp > pr ? '<span class="rs-off no-tr">' + Math.round((mrp - pr) * 100 / mrp) + '% OFF</span>' : '') +
      (!inStock(p) ? '<span class="rs-oos">Out of stock</span>' : '') + '</button>' +
      '<div class="rs-pb"><div class="rs-pn no-tr">' + esc(p.name) + '</div>' + priceHtml(p) +
      (left > 0 && left <= 5 ? '<div class="rs-left"><span>Only</span> <span class="no-tr">' + left + '</span> <span>left</span></div>' : '') +
      '<div data-rs-stepper="' + esc(p.id) + '">' + (s.status === 'active' ? stepper(s.id, p) : '') + '</div></div></div>';
  }
  function cartBar(sid) {
    var n = cartCount(sid);
    if (!n) return '';
    return '<button type="button" data-rs-cart="' + esc(sid) + '"><span>🛒 <b class="no-tr">' + n + '</b> <span>' + (n === 1 ? 'item' : 'items') + '</span> · <b class="no-tr">' + money(cartTotal(sid)) + '</b></span><span>View cart ›</span></button>';
  }
  function statusPill(st) { var x = STATES[st] || STATES.new; return '<span class="rs-pill" style="background:' + x[2] + '">' + x[0] + ' <span>' + x[1] + '</span></span>'; }
  function when(iso) {
    var d = new Date(iso); if (isNaN(d)) return '';
    var L = B().lang(), loc = L === 'ml' ? 'ml-IN' : L === 'hi' ? 'hi-IN' : L === 'kn' ? 'kn-IN' : 'en-IN';
    return d.toLocaleDateString(loc, { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' });
  }
  function shopUrl(sid) { var L = B().lang(); return location.origin + location.pathname + '#shop=' + encodeURIComponent(sid) + (L && L !== 'en' ? '&l=' + L : ''); }
  function waTo(num, text) {
    var url = 'https://wa.me/' + String(num || '').replace(/[^\d]/g, '') + (text ? '?text=' + encodeURIComponent(text) : '');
    var w = window.open(url, '_blank'); if (!w) location.href = url;
  }
  function sheet(html, onclick, key, again) {
    css(); if (key && B().navAs) B().navAs(key, again); // Back can open this screen again
    B().openSheet('<div class="rs">' + html + '</div>');
    if (onclick) $('#sheetContent').onclick = onclick;
  }

  /* ------------------------------ 1. all businesses ------------------------------ */
  function openHome(opts) {
    opts = opts || {};
    if (opts.cat) SH.cat = opts.cat;
    paintHome();
    if (!SH.d || opts.fresh !== false) load(!!opts.fresh).then(function () { if ($('#rsList')) paintHome(true); }).catch(function (e) { if ($('#rsList')) { if (!shops().length) $('#rsList').innerHTML = '<div class="warnbox">' + esc(err(e)) + '</div>'; } });
  }
  function paintHome(keepInput) {
    var focus = keepInput && document.activeElement && document.activeElement.id === 'rsQ';
    var list = shops().filter(function (s) { return s.status === 'active' || canManage(s); });
    var counts = {}; list.forEach(function (s) { counts[s.category] = (counts[s.category] || 0) + 1; });
    var mine = myShops(), nNew = mine.reduce(function (a, s) { return a + newOrders(s.id); }, 0), myOrd = lsGet(K.orders, []);
    var head = '<div class="rs-hero"><h2>🛍️ <span>Family Business</span></h2><p class="muted small">Buy from the family. Your order goes straight to them on WhatsApp.</p></div>' +
      '<input id="rsQ" class="rs-q" type="search" placeholder="Search shops or products…" value="' + esc(SH.q) + '" autocomplete="off">' +
      '<div class="rs-cats" id="rsCats">' + '<button type="button" class="rs-cat' + (SH.cat === 'all' ? ' on' : '') + '" data-rs-cat="all"><span>All</span><i class="no-tr">' + list.length + '</i></button>' +
      Object.keys(CATS).filter(function (k) { return counts[k]; }).map(function (k) { return '<button type="button" class="rs-cat' + (SH.cat === k ? ' on' : '') + '" data-rs-cat="' + k + '">' + CATS[k][0] + ' <span>' + esc(CATS[k][1]) + '</span><i class="no-tr">' + counts[k] + '</i></button>'; }).join('') + '</div>' +
      '<div class="rs-acts">' +
      (mine.length ? mine.map(function (s) { return '<button type="button" class="btn light" data-rs-manage="' + esc(s.id) + '">🏪 <span class="no-tr">' + esc(s.name) + '</span>' + (newOrders(s.id) ? '<b class="badge no-tr">' + newOrders(s.id) + '</b>' : '') + '</button>'; }).join('') : '') +
      '<button type="button" class="btn ' + (mine.length ? 'light' : 'ok') + '" data-rs-new>＋ <span>' + (mine.length ? 'Add another business' : 'List your business') + '</span></button>' +
      (myOrd.length ? '<button type="button" class="btn light" data-rs-myorders>🧾 <span>My orders</span></button>' : '') + '</div>' +
      (nNew ? '<button type="button" class="rs-alert" data-rs-manage="' + esc(mine.filter(function (s) { return newOrders(s.id); })[0].id) + '" data-rs-tab="orders">🔔 <span><b class="no-tr">' + nNew + '</b> <span>' + (nNew === 1 ? 'new order is waiting for you' : 'new orders are waiting for you') + '</span></span></button>' : '') +
      '<div id="rsList"></div>';
    if (!$('#rsList') || !keepInput) sheet(head, homeClick, 'shops', function () { openHome({ fresh: false }); }); else { $('.rs').innerHTML = head; }
    paintList();
    var q = $('#rsQ');
    q.oninput = debounce(function () { SH.q = q.value; paintList(); }, 150);
    if (focus) { q.focus(); try { q.setSelectionRange(q.value.length, q.value.length); } catch (e) { /* ignore */ } }
  }
  function paintList() {
    var host = $('#rsList'); if (!host) return;
    if (!SH.d) { host.innerHTML = '<div class="spin"></div>'; return; }
    if (SH.old) { host.innerHTML = '<div class="warnbox">' + esc(tr('Family Business needs the new Apps Script (Shop.gs). Ask the admin to update it.')) + '</div>'; return; }
    var q = B().norm(SH.q.trim()), out = [];
    shops().filter(function (s) { return (s.status === 'active' || canManage(s)) && (SH.cat === 'all' || s.category === SH.cat); }).forEach(function (s) {
      if (!q) { out.push([s, '']); return; }
      var hay = B().norm([s.name, s.about, s.place, catLabel(s), tr(catLabel(s)), pname(s.owner_id)].join(' '));
      var pm = prodsOf(s.id).filter(function (p) { return B().norm(p.name + ' ' + p.about).indexOf(q) !== -1; });
      if (hay.indexOf(q) !== -1 || pm.length) out.push([s, pm.slice(0, 3).map(function (p) { return p.name; }).join(', ')]);
    });
    // businesses with something in my cart first, then mine, then newest
    out.sort(function (a, b) { return (cartCount(b[0].id) ? 1 : 0) - (cartCount(a[0].id) ? 1 : 0) || (a[0].created_at < b[0].created_at ? 1 : -1); });
    if (!out.length) {
      host.innerHTML = q || SH.cat !== 'all'
        ? '<div class="rs-empty"><div class="big">🔎</div><p>Nothing found.</p><button type="button" class="btn light" data-rs-cat="all" data-rs-clear>Show all businesses</button></div>'
        : '<div class="rs-empty"><div class="big">🏪</div><p><b>No family businesses yet.</b></p><p class="small">Does someone in the family run a shop, sell from home or offer a service? List it free in 1 minute. Orders come on WhatsApp.</p></div>';
      return;
    }
    host.innerHTML = out.map(function (x) { return shopCard(x[0], x[1]); }).join('');
  }
  function homeClick(e) {
    var t;
    if ((t = e.target.closest('[data-rs-cat]'))) { SH.cat = t.getAttribute('data-rs-cat'); if (t.hasAttribute('data-rs-clear')) { SH.q = ''; } paintHome(); return; }
    if ((t = e.target.closest('[data-rs-shop]'))) { openShop(t.getAttribute('data-rs-shop')); return; }
    if ((t = e.target.closest('[data-rs-manage]'))) { openManage(t.getAttribute('data-rs-manage'), t.getAttribute('data-rs-tab') || ''); return; }
    if (e.target.closest('[data-rs-new]')) { openShopForm(null); return; }
    if (e.target.closest('[data-rs-myorders]')) { openMyOrders(); return; }
  }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }

  /* ------------------------------ 2. one business: products + cart ------------------------------ */
  function openShop(sid) {
    var s = shopById(sid);
    if (!s) {
      sheet('<div class="spin"></div><p class="center muted small">Opening the shop…</p>');
      load(true).then(function () { if (shopById(sid)) openShop(sid); else { B().closeSheet(); B().toast(tr('This business is not open any more.'), true); } })
        .catch(function (e) { B().toast(err(e), true); });
      return;
    }
    SH.pq = '';
    var c = cat(s.category), owner = pname(s.owner_id), rel = relOf(s.owner_id), ps = prodsOf(s.id);
    var html = '<div class="rs-banner" style="background:linear-gradient(135deg,' + c[2] + ',' + c[2] + 'aa)"><button type="button" class="rs-back" data-shop-open>‹ <span>All shops</span></button></div>' +
      '<div class="rs-shead">' + logoHtml(s) + '<div><h2 class="no-tr">' + esc(s.name) + '</h2><span class="rs-tag" style="color:' + c[2] + '">' + c[0] + ' <span>' + esc(catLabel(s)) + '</span></span></div></div>' +
      '<div class="rs-info">' +
      (owner ? '<div>👤 <span>Owner</span>: <button type="button" class="link no-tr" data-rs-person="' + esc(s.owner_id) + '">' + esc(owner) + '</button>' + (rel ? ' <span class="muted">(' + esc(tr(rel)) + ')</span>' : '') + '</div>' : '') +
      (s.about ? '<div class="no-tr">' + B().linkify(s.about) + '</div>' : '') +
      (s.place ? '<div>📍 <span class="no-tr">' + esc(s.place) + '</span> · <a href="' + esc(s.map_url || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.place)) + '" target="_blank" rel="noopener">Map</a></div>' : '') +
      (s.hours ? '<div>🕘 <span class="no-tr">' + esc(s.hours) + '</span></div>' : '') +
      '<div class="rs-badges" style="font-size:13px">' + modeBadges(s) + '</div>' +
      (s.delivery === 'YES' && s.delivery_note ? '<div class="small muted">🚚 <span class="no-tr">' + esc(s.delivery_note) + '</span></div>' : '') + '</div>' +
      (s.status === 'paused' ? '<div class="warnbox">⏸ <span>This shop is closed for now. You can still look around.</span></div>' : '') +
      (s.status === 'hidden' ? '<div class="warnbox">🚫 <span>The admin has hidden this business. Only the owner and the admin can see it.</span></div>' : '') +
      '<div class="acct-btns">' + '<button type="button" class="btn light wa" data-rs-chat>💬 <span>WhatsApp</span></button>' +
      '<button type="button" class="btn light" data-rs-share>📲 <span>Share shop</span></button>' +
      (canManage(s) ? '<button type="button" class="btn light" data-rs-manage="' + esc(s.id) + '" style="grid-column:1/-1">✎ <span>Manage my shop</span>' + (newOrders(s.id) ? ' <b class="badge no-tr" style="position:static">' + newOrders(s.id) + '</b>' : '') + '</button>' : '') + '</div>' +
      (ps.length > 8 ? '<input id="rsPQ" class="rs-q" type="search" placeholder="Search in this shop…" autocomplete="off">' : '') +
      '<div class="rs-grid" id="rsGrid"></div>' +
      '<div class="rs-bar" id="rsBar">' + cartBar(s.id) + '</div>';
    sheet(html, function (e) { shopClick(e, s); }, 'shop' + sid, function () { openShop(sid); });
    paintGrid(s);
    var pq = $('#rsPQ'); if (pq) pq.oninput = debounce(function () { SH.pq = pq.value; paintGrid(s); }, 150);
  }
  function paintGrid(s) {
    var g = $('#rsGrid'); if (!g) return;
    var q = B().norm(SH.pq.trim());
    var ps = prodsOf(s.id).filter(function (p) { return !q || B().norm(p.name + ' ' + p.about).indexOf(q) !== -1; });
    ps.sort(function (a, b) { return (inStock(b) ? 1 : 0) - (inStock(a) ? 1 : 0); }); // out of stock last
    g.innerHTML = ps.length ? ps.map(function (p) { return prodTile(s, p); }).join('')
      : '<div class="rs-empty" style="grid-column:1/-1"><div class="big">📦</div><p>' + (q ? 'Nothing found.' : 'No products yet.') + '</p>' +
        (!q ? '<p class="small">' + (canManage(s) ? 'Add your first product with ✎ Manage my shop.' : 'Chat with them on WhatsApp to ask what they have.') + '</p>' : '') + '</div>';
  }
  function bump(s, pid, d) {
    var p = prodById(pid); if (!p) return;
    var q = (cartOf(s.id)[pid] || 0) + d, left = stockLeft(p);
    if (left > 0 && q > left) { B().toast(tr('Only') + ' ' + left + ' ' + tr('left'), true); q = left; }
    setQty(s.id, pid, Math.max(0, Math.min(999, q)));
    if (d > 0 && navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { /* ignore */ } }
    $$('[data-rs-stepper="' + pid + '"]').forEach(function (h) { h.innerHTML = stepper(s.id, p); });
    var bar = $('#rsBar'); if (bar) bar.innerHTML = cartBar(s.id);
  }
  function shopClick(e, s) {
    var t;
    if ((t = e.target.closest('[data-rs-plus]'))) { bump(s, t.getAttribute('data-rs-plus'), 1); return; }
    if ((t = e.target.closest('[data-rs-minus]'))) { bump(s, t.getAttribute('data-rs-minus'), -1); return; }
    if ((t = e.target.closest('[data-rs-cart]'))) { openCart(s.id); return; }
    if ((t = e.target.closest('[data-rs-zoom]'))) { openProduct(s, t.getAttribute('data-rs-zoom')); return; }
    if ((t = e.target.closest('[data-rs-manage]'))) { openManage(s.id, ''); return; }
    if ((t = e.target.closest('[data-rs-person]'))) { B().openPerson(t.getAttribute('data-rs-person')); return; }
    if (e.target.closest('[data-rs-chat]')) { waTo(s.whatsapp, 'Hi! I saw ' + s.name + ' on ' + B().brand() + ' 🌳 '); return; }
    if (e.target.closest('[data-rs-share]')) {
      var ps = prodsOf(s.id).filter(inStock).slice(0, 5);
      B().waShare('🛍️ ' + s.name + ' (' + catLabel(s) + ')' + (pname(s.owner_id) ? ' by ' + pname(s.owner_id) : '') + (s.place ? '\n📍 ' + s.place : '') +
        (ps.length ? '\n\n' + ps.map(function (p) { return '• ' + p.name + ' ' + money(p.price) + (p.unit ? '/' + p.unit : ''); }).join('\n') : '') +
        '\n\n' + tr('Order from the family on WhatsApp') + ': ' + shopUrl(s.id));
    }
  }
  function openProduct(s, pid) {
    var p = prodById(pid); if (!p) return;
    var c = cat(s.category);
    sheet('<button type="button" class="link" data-rs-back>‹ <span class="no-tr">' + esc(s.name) + '</span></button>' +
      '<div class="rs-zoom" style="margin-top:8px">' + (p.photo_url ? img(bigUrl(p.photo_url), p.name) : '<div class="rs-empty"><div class="big">' + c[0] + '</div></div>') + '</div>' +
      '<h2 class="no-tr" style="margin:10px 0 2px">' + esc(p.name) + '</h2>' + priceHtml(p) +
      (p.about ? '<p class="no-tr">' + B().linkify(p.about) + '</p>' : '') +
      (!inStock(p) ? '<div class="warnbox">Out of stock</div>' : '') +
      '<div data-rs-stepper="' + esc(p.id) + '" style="margin:12px 0;max-width:260px">' + (s.status === 'active' ? stepper(s.id, p) : '') + '</div>' +
      '<div class="rs-bar" id="rsBar">' + cartBar(s.id) + '</div>', function (e) {
      if (e.target.closest('[data-rs-back]')) { openShop(s.id); return; }
      shopClick(e, s);
    });
  }

  /* ------------------------------ 3. cart + order on WhatsApp ------------------------------ */
  function buyerDefaults() {
    var b = lsGet(K.buyer, {}), sub = B().savedSubmitter() || {}, m = me();
    return { name: b.name || pname(m) || sub.name || '', phone: b.phone || sub.phone || '', address: b.address || '' };
  }
  function openCart(sid) {
    var s = shopById(sid); if (!s) { openHome(); return; }
    var lines = cartLines(sid), bd = buyerDefaults(), c = cat(s.category);
    if (!lines.length) { openShop(sid); return; }
    var both = s.delivery === 'YES' && s.pickup === 'YES', mode = lsGet(K.buyer, {}).mode;
    if (!both) mode = s.delivery === 'YES' ? 'delivery' : 'pickup'; else if (mode !== 'delivery' && mode !== 'pickup') mode = 'delivery';
    var html = '<button type="button" class="link" data-rs-back>‹ <span class="no-tr">' + esc(s.name) + '</span></button>' +
      '<h2 style="margin:6px 36px 4px 0">🛒 <span>Your cart</span></h2>' +
      '<div id="rsLines">' + lines.map(function (l) {
        return '<div class="rs-line" data-rs-line="' + esc(l.p.id) + '"><span class="rs-th">' + (l.p.photo_url ? img(l.p.photo_url, '') : c[0]) + '</span>' +
          '<div class="rs-lb"><div class="rs-pn no-tr">' + esc(l.p.name) + '</div><div class="small muted no-tr">' + money(l.p.price) + (l.p.unit ? ' / ' + esc(tr(l.p.unit)) : '') + ' × ' + l.qty + ' = <b>' + money(l.sum) + '</b></div></div>' +
          '<div data-rs-stepper="' + esc(l.p.id) + '">' + stepper(sid, l.p) + '</div></div>';
      }).join('') + '</div>' +
      '<div class="rs-tot"><span>Total</span><span class="no-tr" id="rsTot">' + money(cartTotal(sid)) + '</span></div>' +
      '<div class="small muted">Price and payment are confirmed by the shop on WhatsApp.</div>' +
      '<label>How do you want it?</label>' +
      (both ? '<div class="rs-modes"><button type="button" class="qa-choice' + (mode === 'delivery' ? ' on' : '') + '" data-rs-mode="delivery">🚚 <span>Home delivery</span></button>' +
        '<button type="button" class="qa-choice' + (mode === 'pickup' ? ' on' : '') + '" data-rs-mode="pickup">🏪 <span>I will pick it up</span></button></div>'
        : '<div class="rs-note">' + (mode === 'delivery' ? '🚚 <span>Home delivery</span>' : '🏪 <span>Pickup from the shop</span>' + (s.place ? ' · <span class="no-tr">' + esc(s.place) + '</span>' : '')) + '</div>') +
      (s.delivery === 'YES' && s.delivery_note ? '<div class="small muted" id="rsDelNote"' + (mode === 'delivery' ? '' : ' hidden') + '>🚚 <span class="no-tr">' + esc(s.delivery_note) + '</span></div>' : '') +
      '<div id="rsAddrBox"' + (mode === 'delivery' ? '' : ' hidden') + '><label>Delivery address *</label><textarea id="rsAddr" rows="2" maxlength="400" placeholder="House name, street, landmark, town">' + esc(bd.address) + '</textarea></div>' +
      '<label>Note for the shop (optional)</label><input id="rsNote" maxlength="300" placeholder="e.g. less sugar, deliver after 5 pm">' +
      '<div class="grid2"><div><label>Your name *</label><input id="rsName" maxlength="80" value="' + esc(bd.name) + '"></div>' +
      '<div><label>Your phone *</label><input id="rsPhone" type="tel" inputmode="tel" maxlength="16" value="' + esc(bd.phone) + '"></div></div>' +
      '<div id="rsErr" class="error small"></div>' +
      '<button type="button" class="btn qa-main rs-wa" id="rsSend">📲 <span>Send order on WhatsApp</span></button>' +
      '<p class="small muted center">Your order goes to <span class="no-tr">' + esc(pname(s.owner_id) || s.name) + '</span> on WhatsApp. Tap Send there.</p>';
    sheet(html, function (e) {
      var t;
      if (e.target.closest('[data-rs-back]')) { openShop(sid); return; }
      if ((t = e.target.closest('[data-rs-mode]'))) {
        mode = t.getAttribute('data-rs-mode');
        $$('[data-rs-mode]').forEach(function (x) { x.classList.toggle('on', x === t); });
        $('#rsAddrBox').hidden = mode !== 'delivery'; var dn = $('#rsDelNote'); if (dn) dn.hidden = mode !== 'delivery';
        return;
      }
      if ((t = e.target.closest('[data-rs-plus]')) || (t = e.target.closest('[data-rs-minus]'))) {
        var pid = t.getAttribute('data-rs-plus') || t.getAttribute('data-rs-minus');
        bump(s, pid, t.hasAttribute('data-rs-plus') ? 1 : -1);
        if (!cartCount(sid)) { openShop(sid); return; }
        var l = cartLines(sid).filter(function (x) { return x.p.id === pid; })[0], row = $('[data-rs-line="' + pid + '"]');
        if (!l && row) row.remove();
        else if (row) $('.small', row).innerHTML = money(l.p.price) + (l.p.unit ? ' / ' + esc(tr(l.p.unit)) : '') + ' × ' + l.qty + ' = <b>' + money(l.sum) + '</b>';
        $('#rsTot').textContent = money(cartTotal(sid));
        return;
      }
      if (e.target.closest('#rsSend')) sendOrder(s, mode);
    });
  }
  function orderId() { return 'O' + Date.now().toString(36).toUpperCase().slice(-6) + Math.random().toString(36).slice(2, 4).toUpperCase(); }
  function sendOrder(s, mode) {
    var name = $('#rsName').value.trim(), phone = $('#rsPhone').value.trim(), addr = $('#rsAddr') ? $('#rsAddr').value.trim() : '', note = $('#rsNote').value.trim();
    var digits = phone.replace(/[^\d]/g, '');
    var bad = !name ? 'Please write your name.' : digits.length < 10 ? 'Please write your phone number (10 digits), so the shop can call you.' : mode === 'delivery' && addr.length < 6 ? 'Please write the delivery address.' : '';
    if (bad) { $('#rsErr').textContent = tr(bad); return; }
    var lines = cartLines(s.id); if (!lines.length) return;
    var id = orderId(), total = cartTotal(s.id), m = B().member();
    lsSet(K.buyer, { name: name, phone: phone, address: addr || lsGet(K.buyer, {}).address || '', mode: mode });
    var msg = '🛍️ *New order* #' + id + '\n' + s.name + '\n\n' +
      lines.map(function (l, i) { return (i + 1) + '. ' + l.p.name + ' × ' + l.qty + (l.p.unit ? ' ' + l.p.unit : '') + ' = ' + money(l.sum); }).join('\n') +
      '\n\n*Total: ' + money(total) + '*\n' +
      (mode === 'delivery' ? '🚚 Home delivery\n📍 ' + addr : '🏪 I will pick it up') +
      (note ? '\n📝 ' + note : '') +
      '\n\n👤 ' + name + ' · ' + phone + (m && pname(m.id) ? '\n🌳 ' + (B().norm(pname(m.id)) === B().norm(name) ? 'Family member on ' + B().brand() : pname(m.id) + ' on ' + B().brand()) : '') +
      '\n\nSent from ' + B().brand() + ' Family Business';
    var order = { id: id, shop_id: s.id, items: lines.map(function (l) { return { id: l.p.id, qty: l.qty }; }), mode: mode, address: mode === 'delivery' ? addr : '', note: note, buyer_name: name, buyer_phone: phone };
    // 1. open WhatsApp at once (must happen inside the tap, or the phone blocks it)
    var url = 'https://wa.me/' + s.whatsapp + '?text=' + encodeURIComponent(msg);
    logOrder(order);
    var mine = lsGet(K.orders, []);
    mine.unshift({ id: id, shop_id: s.id, shop_name: s.name, total: total, at: new Date().toISOString(), n: lines.length, items: lines.map(function (l) { return l.p.name + ' × ' + l.qty; }), status: 'new' });
    lsSet(K.orders, mine.slice(0, 100));
    var w = window.open(url, '_blank');
    // 2. empty the cart and say what happens next
    var c = carts(); delete c[s.id]; lsSet(K.cart, c);
    openSent(s, { id: id, total: total, url: url });
    if (!w) setTimeout(function () { location.href = url; }, 50);
  }
  /** The order is written to the Sheet in the background. Unsent ones are kept on the phone and sent on the next open. */
  function logOrder(order) {
    var pend = lsGet(K.pend, []); pend.push(order); lsSet(K.pend, pend.slice(-30));
    var m = B().member(), body = JSON.stringify(Object.assign({ action: 'shopOrder', order: order }, m ? { me: m.id, secret: m.secret } : {}));
    try { if (navigator.sendBeacon) navigator.sendBeacon(B().apiUrl(), new Blob([body], { type: 'text/plain;charset=utf-8' })); } catch (e) { /* the retry below covers it */ }
    setTimeout(flushPending, 2500);
  }
  function flushPending() {
    var pend = lsGet(K.pend, []); if (!pend.length || SH.flushing) return;
    SH.flushing = true;
    var next = function () {
      var list = lsGet(K.pend, []); if (!list.length) { SH.flushing = false; return; }
      var o = list[0];
      B().socialApiSoft('shopOrder', { order: o }).then(function () { drop(o.id); next(); }, function (e) {
        if (!e.retry && !/Unknown action/.test(e.message)) { drop(o.id); next(); } else SH.flushing = false; // a real "no" (cart empty, shop gone) is not tried again
      });
    };
    var drop = function (id) { lsSet(K.pend, lsGet(K.pend, []).filter(function (x) { return x.id !== id; })); };
    next();
  }
  function openSent(s, o) {
    var upi = s.upi && isPhone() ? 'upi://pay?pa=' + encodeURIComponent(s.upi) + '&pn=' + encodeURIComponent(s.name) + '&am=' + (Math.round(o.total * 100) / 100) + '&cu=INR&tn=' + encodeURIComponent('Order ' + o.id) : '';
    sheet('<div class="rs-empty" style="padding-top:8px"><div class="big">✅</div><h2 style="color:var(--text);margin:4px 0">Order ready in WhatsApp</h2>' +
      '<p>Order <b class="no-tr">#' + esc(o.id) + '</b> · <b class="no-tr">' + money(o.total) + '</b></p>' +
      '<p class="small">Tap <b>Send</b> in WhatsApp. <span class="no-tr">' + esc(pname(s.owner_id) || s.name) + '</span> <span>will reply to confirm.</span></p></div>' +
      '<a class="btn qa-main rs-wa" style="display:block;text-align:center;text-decoration:none;line-height:30px" href="' + esc(o.url) + '" target="_blank" rel="noopener">📲 <span>WhatsApp did not open? Tap here</span></a>' +
      (upi ? '<a class="btn light qa-main" style="display:block;text-align:center;text-decoration:none;line-height:30px" href="' + esc(upi) + '">💳 <span>Pay</span> <span class="no-tr">' + money(o.total) + '</span> <span>by UPI</span></a><p class="small muted center">GPay, PhonePe, Paytm… Pay only after the shop confirms the price.</p><p class="small center" style="margin-top:4px"><span>If the app refuses, copy the UPI ID and pay to it in the app.</span><br><b class="no-tr">' + esc(s.upi) + '</b> <button type="button" class="btn light small" data-rs-upi>Copy</button></p>' : '') +
      '<div class="acct-btns" style="margin-top:12px"><button type="button" class="btn light" data-rs-myorders>🧾 <span>My orders</span></button><button type="button" class="btn light" data-shop-open>🛍️ <span>All shops</span></button></div>',
    function (e) {
      if (e.target.closest('[data-rs-myorders]')) openMyOrders();
      else if (e.target.closest('[data-rs-upi]')) (navigator.clipboard ? navigator.clipboard.writeText(s.upi) : Promise.reject()).then(function () { B().toast('Copied.'); }, function () { prompt('UPI', s.upi); });
    });
  }

  /* ------------------------------ 4. buyer: my orders ------------------------------ */
  function openMyOrders() {
    var mine = lsGet(K.orders, []);
    var paint = function () {
      sheet('<button type="button" class="link" data-shop-open>‹ <span>All shops</span></button><h2 style="margin:6px 36px 8px 0">🧾 <span>My orders</span></h2>' +
        (mine.length ? mine.map(function (o) {
          var s = shopById(o.shop_id);
          return '<div class="rs-ord"><div class="rs-oh"><b class="no-tr">' + esc(o.shop_name) + '</b>' + statusPill(o.status) + '</div>' +
            '<div class="small muted no-tr">#' + esc(o.id) + ' · ' + esc(when(o.at)) + ' · ' + money(o.total) + '</div>' +
            '<ul class="no-tr">' + (o.items || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
            '<div class="rs-sts">' + (s ? '<button type="button" class="pchip" data-rs-shop="' + esc(s.id) + '">🛍️ <span>Open shop</span></button><button type="button" class="pchip" data-rs-wa="' + esc(s.id) + '" data-rs-oid="' + esc(o.id) + '">💬 <span>Ask on WhatsApp</span></button>' : '') +
            (o.status === 'new' && B().member() ? '<button type="button" class="pchip" data-rs-cancel="' + esc(o.id) + '">✖ <span>Cancel</span></button>' : '') + '</div></div>';
        }).join('') : '<div class="rs-empty"><div class="big">🧾</div><p>No orders from this phone yet.</p></div>'),
      function (e) {
        var t;
        if ((t = e.target.closest('[data-rs-shop]'))) { openShop(t.getAttribute('data-rs-shop')); return; }
        if ((t = e.target.closest('[data-rs-wa]'))) { var s = shopById(t.getAttribute('data-rs-wa')); if (s) waTo(s.whatsapp, 'Hi! About my order #' + t.getAttribute('data-rs-oid') + ' 🙂'); return; }
        if ((t = e.target.closest('[data-rs-cancel]'))) {
          if (!B().confirmInline(t, tr('Tap again to cancel the order'))) return;
          var oid = t.getAttribute('data-rs-cancel');
          B().socialApiSoft('shopOrderStatus', { id: oid, status: 'cancelled' }).then(function (r) { mine.forEach(function (o) { if (o.id === oid) o.status = r.status; }); lsSet(K.orders, mine); paint(); B().toast(tr('Order cancelled. Please also tell the shop on WhatsApp.')); })
            .catch(function (er) { B().toast(err(er), true); });
        }
      });
    };
    paint();
    if (mine.length) B().socialApiSoft('shopMyOrders', { ids: mine.map(function (o) { return o.id; }) }).then(function (list) {
      var by = {}; (list || []).forEach(function (o) { by[o.id] = o; });
      mine.forEach(function (o) { if (by[o.id]) o.status = by[o.id].status; });
      lsSet(K.orders, mine); if ($('.rs-ord')) paint();
    }).catch(function () { /* offline: show what the phone knows */ });
  }

  /* ------------------------------ 5. owner: list a business (onboarding form) ------------------------------ */
  function photoPick(onData, max) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      B().shrinkImage(f, max || 900, 0.82).then(onData).catch(function () { B().toast(tr('The photo could not be read. Please choose a JPG or PNG image.'), true); });
    };
    inp.click();
  }
  function openShopForm(s) {
    var go = function () {
      s = s || {};
      var v = { category: s.category || '', delivery: s.id ? s.delivery === 'YES' : true, pickup: s.id ? s.pickup === 'YES' : true, logo: '', owner_id: s.owner_id || me() };
      var bd = buyerDefaults(), wa = s.whatsapp ? '+' + s.whatsapp : bd.phone;
      var step = function (n, t) { return '<div class="rs-step-h"><i class="no-tr">' + n + '</i><span>' + t + '</span></div>'; };
      var html = '<button type="button" class="link" data-rs-back>‹ <span>' + (s.id ? 'Back' : 'All shops') + '</span></button>' +
        '<h2 style="margin:6px 36px 2px 0">🏪 <span>' + (s.id ? 'Business details' : 'List your business') + '</span></h2>' +
        (s.id ? '' : '<p class="muted small" style="margin:0">Free. The family sees your products and orders on WhatsApp. Takes 1 minute.</p>') +
        step(1, 'What kind of business?') + '<div class="rs-tiles" id="rsCatT">' + Object.keys(CATS).map(function (k) { return '<button type="button" class="rs-tile' + (v.category === k ? ' on' : '') + '" data-rs-ct="' + k + '"><span>' + CATS[k][0] + '</span>' + esc(CATS[k][1]) + '</button>'; }).join('') + '</div>' +
        '<div id="rsCatOther"' + (v.category === 'other' ? '' : ' hidden') + '><input id="rsCO" maxlength="40" placeholder="What kind? e.g. Furniture, Pharmacy" value="' + esc(s.category_other || '') + '"></div>' +
        step(2, 'Name and what you sell') + '<input id="rsSN" class="qa-big" maxlength="80" placeholder="Business name, e.g. Fresh Juice Corner" value="' + esc(s.name || '') + '">' +
        '<textarea id="rsSA" rows="2" maxlength="600" style="margin-top:8px" placeholder="' + esc(cat(v.category || 'other')[4]) + '">' + esc(s.about || '') + '</textarea>' +
        (isAdmin() ? '<label>Owner (admin can choose anyone)</label><select id="rsOwner">' + B().S.data.people.slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === v.owner_id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>'
          : '<div class="small muted" style="margin-top:6px">👤 <span>Owner</span>: <b class="no-tr">' + esc(pname(v.owner_id)) + '</b></div>') +
        step(3, 'WhatsApp number for orders') + '<input id="rsWA" type="tel" inputmode="tel" maxlength="16" placeholder="10-digit mobile number" value="' + esc(wa) + '">' +
        '<div class="small muted">Orders come to this number. Everyone can see it on your shop.</div>' +
        step(4, 'How can people buy?') + '<div class="rs-modes"><button type="button" class="qa-choice' + (v.delivery ? ' on' : '') + '" data-rs-m="delivery">🚚 <span>Home delivery (order online)</span></button>' +
        '<button type="button" class="qa-choice' + (v.pickup ? ' on' : '') + '" data-rs-m="pickup">🏪 <span>Pickup / visit the shop</span></button></div>' +
        '<input id="rsDN" maxlength="160" style="margin-top:8px" placeholder="Delivery note, e.g. Free in Virajpet, ₹30 outside"' + (v.delivery ? '' : ' hidden') + ' value="' + esc(s.delivery_note || '') + '">' +
        step(5, 'Where and when (optional)') + '<input id="rsPl" maxlength="120" placeholder="Town / area, e.g. Main Road, Virajpet" value="' + esc(s.place || '') + '">' +
        '<input id="rsMap" maxlength="300" style="margin-top:8px" placeholder="Google Maps link (optional)" value="' + esc(s.map_url || '') + '">' +
        '<input id="rsHr" maxlength="80" style="margin-top:8px" placeholder="Open hours, e.g. 9 am – 9 pm, closed Friday" value="' + esc(s.hours || '') + '">' +
        step(6, 'Shop photo or logo (optional)') + '<div class="rs-ph"><span class="rs-logo" id="rsLogo">' + (s.logo_url ? img(s.logo_url, '') : '📷') + '</span><button type="button" class="btn light" data-rs-logo>📷 <span>' + (s.logo_url ? 'Change photo' : 'Add photo') + '</span></button></div>' +
        step(7, 'UPI ID for payment (optional)') + '<input id="rsUpi" maxlength="100" placeholder="e.g. 9876543210@ybl" value="' + esc(s.upi || '') + '" autocapitalize="off">' +
        '<div class="small muted">Buyers can then pay to this UPI ID with GPay / PhonePe.</div>' +
        '<div id="rsFErr" class="error small"></div>' +
        '<button type="button" class="btn ok qa-main" id="rsSave">✓ <span>' + (s.id ? 'Save' : 'List my business') + '</span></button>';
      sheet(html, function (e) {
        var t;
        if (e.target.closest('[data-rs-back]')) { if (s.id) openManage(s.id, 'details'); else openHome({ fresh: false }); return; }
        if ((t = e.target.closest('[data-rs-ct]'))) {
          v.category = t.getAttribute('data-rs-ct');
          $$('[data-rs-ct]').forEach(function (x) { x.classList.toggle('on', x === t); });
          $('#rsCatOther').hidden = v.category !== 'other'; $('#rsSA').placeholder = tr(cat(v.category)[4]);
          if (v.category === 'services' || v.category === 'beauty') { /* services: visit is usual */ }
          if (!$('#rsSN').value) $('#rsSN').focus();
          return;
        }
        if ((t = e.target.closest('[data-rs-m]'))) {
          var k = t.getAttribute('data-rs-m'); v[k] = !v[k];
          if (!v.delivery && !v.pickup) v[k === 'delivery' ? 'pickup' : 'delivery'] = true; // at least one way to buy
          $$('[data-rs-m]').forEach(function (x) { x.classList.toggle('on', !!v[x.getAttribute('data-rs-m')]); });
          $('#rsDN').hidden = !v.delivery;
          return;
        }
        if (e.target.closest('[data-rs-logo]')) { photoPick(function (d) { v.logo = d; $('#rsLogo').innerHTML = '<img src="' + d + '" alt="">'; }, 600); return; }
        if (e.target.closest('#rsSave')) {
          var x = { id: s.id || '', category: v.category, category_other: $('#rsCO').value.trim(), name: $('#rsSN').value.trim(), about: $('#rsSA').value.trim(),
            whatsapp: $('#rsWA').value.trim(), delivery: v.delivery ? 'YES' : 'NO', pickup: v.pickup ? 'YES' : 'NO', delivery_note: $('#rsDN').value.trim(),
            place: $('#rsPl').value.trim(), map_url: $('#rsMap').value.trim(), hours: $('#rsHr').value.trim(), upi: $('#rsUpi').value.trim() };
          if ($('#rsOwner')) x.owner_id = $('#rsOwner').value;
          var digits = x.whatsapp.replace(/[^\d]/g, '').replace(/^0+/, '');
          var bad = !x.category ? 'Please choose what kind of business it is.' : !x.name ? 'Please write the name of the business.' : digits.length < 10 ? 'Please write the WhatsApp number where orders should come (10 digits).' :
            x.map_url && !/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)\//i.test(x.map_url) ? 'The map link should be a Google Maps link (Share > Copy link in Google Maps).' :
            x.upi && !/^[\w.\-]{2,60}@[\w.\-]{2,40}$/.test(x.upi) ? 'The UPI ID looks wrong. It looks like name@bank (you can leave it empty).' : '';
          if (bad) { $('#rsFErr').textContent = tr(bad); return; }
          if (v.logo) x.logo_data = v.logo;
          B().busy(true, tr('Saving…'));
          B().socialApiSoft('shopSave', { shop: x }).then(function (r) {
            SH.d = SH.d || { shops: [], products: [] }; upsert('shops', r); paintHomeStrip();
            B().toast(tr(s.id ? 'Saved.' : 'Your business is listed! 🎉 Now add your products.'));
            if (s.id) openManage(r.id, 'details'); else openProductForm(r, null, true);
          }).catch(function (er) { $('#rsFErr').textContent = err(er); }).finally(function () { B().busy(false); });
        }
      });
      if (!s.id) setTimeout(function () { var el = $('.rs-tiles'); if (el && !v.category) el.scrollIntoView({ block: 'nearest' }); }, 60);
    };
    if (isAdmin() && !s) { go(); return; }
    B().ensureMember(function () { go(); }, 'Pick your own name once, so the family knows whose business this is.');
  }

  /* ------------------------------ 6. owner: manage (products · orders · details) ------------------------------ */
  function openManage(sid, tab) {
    var s = shopById(sid); if (!s) { openHome(); return; }
    if (!canManage(s)) { openShop(sid); return; }
    tab = tab || 'products';
    var n = newOrders(sid);
    var html = '<button type="button" class="link" data-rs-view>‹ <span>See my shop as buyers see it</span></button>' +
      '<div class="rs-ph" style="margin-top:8px">' + logoHtml(s) + '<div><h2 class="no-tr" style="margin:0">' + esc(s.name) + '</h2><span class="small muted">' + (s.status === 'active' ? '🟢 <span>Open</span>' : s.status === 'paused' ? '⏸ <span>Closed for now</span>' : '🚫 <span>Hidden by admin</span>') + '</span></div></div>' +
      '<div class="rs-tabs"><button type="button" data-rs-t="products" class="' + (tab === 'products' ? 'on' : '') + '">📦 <span>Products</span></button>' +
      '<button type="button" data-rs-t="orders" class="' + (tab === 'orders' ? 'on' : '') + '">🧾 <span>Orders</span>' + (n ? '<b class="badge no-tr">' + n + '</b>' : '') + '</button>' +
      '<button type="button" data-rs-t="details" class="' + (tab === 'details' ? 'on' : '') + '">⚙️ <span>Shop</span></button></div><div id="rsMan"></div>';
    sheet(html, function (e) { manageClick(e, s); }, 'manage' + sid, function () { openManage(sid, tab); });
    paintManage(s, tab);
  }
  function paintManage(s, tab) {
    var host = $('#rsMan'); if (!host) return;
    host.setAttribute('data-tab', tab);
    $$('[data-rs-t]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-rs-t') === tab); });
    var c = cat(s.category);
    if (tab === 'products') {
      var ps = prodsOf(s.id);
      host.innerHTML = '<button type="button" class="btn ok qa-main" style="margin-top:0" data-rs-padd>＋ <span>Add a product</span></button>' +
        (ps.length ? '<div class="small muted" style="margin:10px 0 0">Tap the switch when something runs out. Tap a product to change it.</div>' + ps.map(function (p) {
          return '<div class="rs-row"><span class="rs-th">' + (p.photo_url ? img(p.photo_url, '') : c[0]) + '</span>' +
            '<button type="button" class="rs-pe" data-rs-pedit="' + esc(p.id) + '"><div class="rs-pn no-tr">' + esc(p.name) + '</div>' + priceHtml(p) + '</button>' +
            '<div style="text-align:center"><button type="button" class="rs-sw' + (inStock(p) ? ' on' : '') + '" data-rs-stock="' + esc(p.id) + '" aria-label="In stock"></button><div class="small muted" style="font-size:11px">' + (inStock(p) ? 'In stock' : 'Out of stock') + '</div></div></div>';
        }).join('') : '<div class="rs-empty"><div class="big">📦</div><p>Add what you sell, with a photo and price. Buyers add them to the cart and order on WhatsApp.</p></div>');
    } else if (tab === 'orders') {
      host.innerHTML = '<div class="spin"></div>';
      B().socialApiSoft('shopOrders', { shop_id: s.id }).then(function (list) {
        if (($('#rsMan') || {}).getAttribute && $('#rsMan').getAttribute('data-tab') !== 'orders') return;
        SH.orders = list || [];
        if (SH.d && SH.d.new_orders) { SH.d.new_orders[s.id] = SH.orders.filter(function (o) { return o.status === 'new'; }).length; }
        paintOrders(s);
      }).catch(function (er) { host.innerHTML = '<div class="warnbox">' + esc(err(er)) + '</div>'; });
    } else {
      host.innerHTML = '<div class="acct-btns">' +
        '<button type="button" class="btn light" data-rs-edit>✎ <span>Edit details</span></button>' +
        '<button type="button" class="btn light wa" data-rs-share>📲 <span>Share shop</span></button>' +
        (s.status === 'hidden' ? (isAdmin() ? '<button type="button" class="btn light" data-rs-st="active">👁 <span>Show again</span></button>' : '') :
          '<button type="button" class="btn light" data-rs-st="' + (s.status === 'paused' ? 'active' : 'paused') + '">' + (s.status === 'paused' ? '🟢 <span>Open the shop</span>' : '⏸ <span>Close for now</span>') + '</button>') +
        (isAdmin() && s.status !== 'hidden' ? '<button type="button" class="btn light" data-rs-st="hidden">🚫 <span>Hide (admin)</span></button>' : '') +
        '<button type="button" class="btn light" data-rs-del>🗑 <span>Delete business</span></button></div>' +
        '<div class="rs-note">💡 <span>Share your shop link in family WhatsApp groups. Every order comes to</span> <b class="no-tr">+' + esc(s.whatsapp) + '</b> <span>and is saved in Orders here.</span></div>';
    }
  }
  function paintOrders(s) {
    var host = $('#rsMan'); if (!host) return;
    var list = SH.orders || [];
    host.innerHTML = list.length ? list.map(function (o) {
      var rel = relOf(o.buyer_id), bp = String(o.buyer_phone || '').replace(/[^\d]/g, ''); if (bp.length === 10) bp = '91' + bp;
      return '<div class="rs-ord" data-rs-o="' + esc(o.id) + '"><div class="rs-oh"><b class="no-tr">' + esc(o.buyer_name || '—') + '</b>' + statusPill(o.status) + '</div>' +
        '<div class="small muted"><span class="no-tr">#' + esc(o.id) + ' · ' + esc(when(o.created_at)) + '</span>' + (o.buyer_id && pname(o.buyer_id) ? ' · 🌳 <span class="no-tr">' + esc(pname(o.buyer_id)) + '</span>' + (rel ? ' (<span>' + esc(tr(rel)) + '</span>)' : '') : '') + '</div>' +
        '<ul class="no-tr">' + (o.items || []).map(function (x) { return '<li>' + esc(x.name) + ' × ' + x.qty + (x.unit ? ' ' + esc(x.unit) : '') + ' = ' + money(x.sum) + '</li>'; }).join('') + '</ul>' +
        '<div><b><span>Total</span>: <span class="no-tr">' + money(o.total) + '</span></b> · ' + (o.mode === 'delivery' ? '🚚 <span>Home delivery</span>' : '🏪 <span>Pickup</span>') + '</div>' +
        (o.address ? '<div class="small no-tr">📍 ' + esc(o.address) + '</div>' : '') + (o.note ? '<div class="small no-tr">📝 ' + esc(o.note) + '</div>' : '') +
        '<div class="rs-sts">' + ['confirmed', 'ready', 'done', 'cancelled'].filter(function (k) { return k !== o.status; }).map(function (k) { return '<button type="button" class="pchip" data-rs-os="' + k + '" data-rs-oid="' + esc(o.id) + '">' + STATES[k][0] + ' <span>' + STATES[k][1] + '</span></button>'; }).join('') +
        (bp ? '<button type="button" class="pchip" data-rs-owa="' + esc(o.id) + '">💬 <span>WhatsApp</span></button><a class="pchip" style="text-decoration:none" href="tel:+' + esc(bp) + '">📞 <span>Call</span></a>' : '') + '</div></div>';
    }).join('') : '<div class="rs-empty"><div class="big">🧾</div><p>No orders yet. Share your shop link in the family WhatsApp group.</p></div>';
  }
  function manageClick(e, s) {
    var t;
    if (e.target.closest('[data-rs-view]')) { openShop(s.id); return; }
    if ((t = e.target.closest('[data-rs-t]'))) { paintManage(s, t.getAttribute('data-rs-t')); return; }
    if (e.target.closest('[data-rs-padd]')) { openProductForm(s, null); return; }
    if ((t = e.target.closest('[data-rs-pedit]'))) { openProductForm(s, prodById(t.getAttribute('data-rs-pedit'))); return; }
    if ((t = e.target.closest('[data-rs-stock]'))) {
      var p = prodById(t.getAttribute('data-rs-stock')); if (!p) return;
      var on = !inStock(p), prev = { in_stock: p.in_stock, stock_qty: p.stock_qty };
      p.in_stock = on ? 'YES' : 'NO'; if (on && p.stock_qty === '0') p.stock_qty = '';
      paintManage(s, 'products');
      B().socialApiSoft('shopProductSave', { product: on ? { id: p.id, in_stock: 'YES', stock_qty: p.stock_qty } : { id: p.id, in_stock: 'NO' } }).then(function (r) { upsert('products', r); })
        .catch(function (er) { Object.assign(p, prev); paintManage(s, 'products'); B().toast(err(er), true); });
      return;
    }
    if ((t = e.target.closest('[data-rs-os]'))) {
      var st = t.getAttribute('data-rs-os'), oid = t.getAttribute('data-rs-oid');
      if (st === 'cancelled' && !B().confirmInline(t, tr('Tap again to cancel'))) return;
      var o = (SH.orders || []).filter(function (x) { return x.id === oid; })[0]; if (!o) return;
      var old = o.status; o.status = st; paintOrders(s);
      B().socialApiSoft('shopOrderStatus', { id: oid, status: st }).then(function () {
        var nn = (SH.orders || []).filter(function (x) { return x.status === 'new'; }).length;
        if (SH.d && SH.d.new_orders) SH.d.new_orders[s.id] = nn;
        var bd = $('[data-rs-t="orders"] .badge'); if (bd) { if (nn) bd.textContent = nn; else bd.remove(); }
        paintHomeStrip();
        B().toast(tr('Saved. Tell the buyer on WhatsApp with 💬.'));
      }).catch(function (er) { o.status = old; paintOrders(s); B().toast(err(er), true); });
      return;
    }
    if ((t = e.target.closest('[data-rs-owa]'))) {
      var od = (SH.orders || []).filter(function (x) { return x.id === t.getAttribute('data-rs-owa'); })[0]; if (!od) return;
      var bp = String(od.buyer_phone || '').replace(/[^\d]/g, ''); if (bp.length === 10) bp = '91' + bp;
      var line = { new: 'we got your order', confirmed: 'your order is confirmed ✅', ready: 'your order is ready 📦', done: 'your order is delivered 🎉 Thank you!', cancelled: 'sorry, we had to cancel your order' }[od.status];
      waTo(bp, 'Hi ' + (od.buyer_name || '') + ', ' + line + ' (#' + od.id + ', ' + money(od.total) + ')\n— ' + s.name);
      return;
    }
    if (e.target.closest('[data-rs-edit]')) { openShopForm(s); return; }
    if (e.target.closest('[data-rs-share]')) { shopClick({ target: { closest: function (q) { return q === '[data-rs-share]' ? {} : null; } } }, s); return; }
    if ((t = e.target.closest('[data-rs-st]')) || (t = e.target.closest('[data-rs-del]'))) {
      var nst = t.getAttribute('data-rs-st') || 'removed';
      if (nst === 'removed' && !B().confirmInline(t, tr('Tap again to delete the business'))) return;
      B().busy(true, tr('Saving…'));
      B().socialApiSoft('shopStatus', { id: s.id, status: nst }).then(function (r) {
        if (nst === 'removed') { SH.d.shops = shops().filter(function (x) { return x.id !== s.id; }); lsSet(K.cache, SH.d); paintHomeStrip(); B().toast(tr('Business deleted.')); openHome({ fresh: false }); return; }
        upsert('shops', r); paintHomeStrip(); openManage(s.id, 'details');
      }).catch(function (er) { B().toast(err(er), true); }).finally(function () { B().busy(false); });
    }
  }

  /* ------------------------------ 7. owner: add / edit a product ------------------------------ */
  function openProductForm(s, p, first) {
    p = p || {};
    var c = cat(s.category), units = UNITS[s.category] || UNITS.other, v = { photo: '', unit: p.id ? (p.unit || '') : c[3], stock: p.id ? inStock(p) : true, removePhoto: false };
    var html = '<button type="button" class="link" data-rs-back>‹ <span class="no-tr">' + esc(s.name) + '</span></button>' +
      '<h2 style="margin:6px 36px 2px 0">' + (p.id ? '✎ <span>Change product</span>' : '＋ <span>Add a product</span>') + '</h2>' +
      (first ? '<div class="rs-note">🎉 <span>Your business is listed. Add the first thing you sell.</span></div>' : '') +
      '<div class="rs-ph" style="margin-top:8px"><span class="rs-th" id="rsPPh" style="display:flex;align-items:center;justify-content:center;overflow:hidden;font-size:30px">' + (p.photo_url ? img(p.photo_url, '') : c[0]) + '</span>' +
      '<div><button type="button" class="btn light" data-rs-pph>📷 <span>' + (p.photo_url ? 'Change photo' : 'Add photo') + '</span></button><div class="small muted">A clear photo sells better.</div></div></div>' +
      '<label>Product name *</label><input id="rsPN" class="qa-big" maxlength="80" placeholder="e.g. ' + esc({ juice: 'Mango juice', battery: 'Amaron 12V bike battery', grocery: 'Basmati rice', gifting: 'Wedding gift hamper', bakery: 'Plum cake', food: 'Chicken biriyani' }[s.category] || 'Product name') + '" value="' + esc(p.name || '') + '">' +
      '<div class="grid2"><div><label>Price (₹) *</label><input id="rsPP" inputmode="decimal" maxlength="10" placeholder="e.g. 60" value="' + esc(p.price || '') + '"></div>' +
      '<div><label>Per</label><input id="rsPU" maxlength="30" placeholder="piece, kg, glass…" value="' + esc(v.unit) + '"></div></div>' +
      '<div class="chips rs-units" id="rsUnits">' + units.map(function (u) { return '<button type="button" class="pchip' + (u === v.unit ? ' on' : '') + '" data-rs-u="' + esc(u) + '">' + esc(u) + '</button>'; }).join('') + '</div>' +
      '<label>Original price (optional, to show a discount)</label><input id="rsPM" inputmode="decimal" maxlength="10" placeholder="e.g. 80" value="' + esc(p.mrp || '') + '">' +
      '<label>Short description (optional)</label><textarea id="rsPD" rows="2" maxlength="300" placeholder="Size, flavour, brand, warranty…">' + esc(p.about || '') + '</textarea>' +
      '<div class="rs-row" style="border:0"><button type="button" class="rs-sw' + (v.stock ? ' on' : '') + '" id="rsPS" aria-label="In stock"></button><span style="flex:1" id="rsPSl">' + (v.stock ? 'In stock' : 'Out of stock') + '</span></div>' +
      '<label>How many do you have? (optional)</label><input id="rsPQty" inputmode="numeric" maxlength="5" placeholder="Leave empty if you do not count" value="' + esc(p.stock_qty || '') + '">' +
      '<div id="rsPErr" class="error small"></div>' +
      '<div class="acct-btns" style="margin-top:12px"><button type="button" class="btn ok" data-rs-psave="1">✓ <span>Save</span></button>' +
      '<button type="button" class="btn light" data-rs-psave="2">✓ <span>Save & add another</span></button></div>' +
      (p.id ? '<button type="button" class="btn light" style="width:100%;margin-top:8px" data-rs-pdel>🗑 <span>Delete product</span></button>' : '');
    sheet(html, function (e) {
      var t;
      if (e.target.closest('[data-rs-back]')) { openManage(s.id, 'products'); return; }
      if ((t = e.target.closest('[data-rs-u]'))) { v.unit = t.getAttribute('data-rs-u'); $('#rsPU').value = v.unit; $$('[data-rs-u]').forEach(function (x) { x.classList.toggle('on', x === t); }); return; }
      if (e.target.closest('[data-rs-pph]')) { photoPick(function (d) { v.photo = d; $('#rsPPh').innerHTML = '<img src="' + d + '" alt="" style="width:100%;height:100%;object-fit:cover">'; }, 900); return; }
      if (e.target.closest('#rsPS')) { v.stock = !v.stock; $('#rsPS').classList.toggle('on', v.stock); $('#rsPSl').textContent = tr(v.stock ? 'In stock' : 'Out of stock'); return; }
      if ((t = e.target.closest('[data-rs-pdel]'))) {
        if (!B().confirmInline(t, tr('Tap again to delete'))) return;
        B().socialApiSoft('shopProductSave', { product: { id: p.id, remove: 1 } }).then(function () {
          SH.d.products = SH.d.products.filter(function (x) { return x.id !== p.id; }); lsSet(K.cache, SH.d); B().toast(tr('Deleted.')); openManage(s.id, 'products');
        }).catch(function (er) { B().toast(err(er), true); });
        return;
      }
      if ((t = e.target.closest('[data-rs-psave]'))) {
        var again = t.getAttribute('data-rs-psave') === '2';
        var x = { shop_id: s.id, name: $('#rsPN').value.trim(), price: $('#rsPP').value.trim(), unit: $('#rsPU').value.trim(), mrp: $('#rsPM').value.trim(), about: $('#rsPD').value.trim(), in_stock: v.stock ? 'YES' : 'NO', stock_qty: $('#rsPQty').value.trim() };
        if (p.id) x.id = p.id;
        var pr = parseFloat(String(x.price).replace(/[^\d.]/g, ''));
        if (!x.name) { $('#rsPErr').textContent = tr('Please write the product name.'); return; }
        if (!(pr > 0)) { $('#rsPErr').textContent = tr('Please write the price.'); return; }
        if (x.stock_qty && !/^\d+$/.test(x.stock_qty)) { $('#rsPErr').textContent = tr('Quantity should be a number.'); return; }
        if (v.photo) x.photo_data = v.photo;
        B().busy(true, tr('Saving…'));
        B().socialApiSoft('shopProductSave', { product: x }).then(function (r) {
          upsert('products', r); B().toast(tr(p.id ? 'Saved.' : 'Product added ✓'));
          if (again) openProductForm(s, null); else openManage(s.id, 'products');
        }).catch(function (er) { $('#rsPErr').textContent = err(er); }).finally(function () { B().busy(false); });
      }
    });
    if (!p.id) setTimeout(function () { var el = $('#rsPN'); if (el) el.focus(); }, 80);
  }

  /* ------------------------------ home page strip ------------------------------ */
  /** Called by index.html's home screen. Shows family businesses, or invites someone to list theirs. */
  function homeHtml() {
    if (!B() || SH.old) return '';
    css();
    return '<div id="rmShopHome">' + homeInner() + '</div>';
  }
  function homeInner() {
    if (!SH.d) return '';
    var list = shops().filter(function (s) { return s.status === 'active'; });
    var mine = myShops(), nNew = mine.reduce(function (a, s) { return a + newOrders(s.id); }, 0);
    if (!list.length) {
      if (!B().member() || lsGet(K.hide, 0) > Date.now()) return '';
      return '<div class="rs-hcard"><span class="big">🛍️</span><div><b>Family Business</b><div class="small muted">Does someone in the family run a shop or sell from home? List it free. Orders come on WhatsApp.</div>' +
        '<button type="button" class="btn ok small" style="margin-top:6px" data-shop-new>＋ <span>List a business</span></button></div><button type="button" class="link" data-rs-hhide aria-label="Hide">✕</button></div>';
    }
    list.sort(function (a, b) { return (cartCount(b.id) ? 1 : 0) - (cartCount(a.id) ? 1 : 0) || (a.created_at < b.created_at ? 1 : -1); });
    return '<div class="rs-home"><div class="mstrip-h"><b>🛍️ <span>Family businesses</span></b><button type="button" class="link small" data-shop-open>See all</button></div>' +
      (nNew ? '<button type="button" class="rs-alert" data-shop-manage="' + esc(mine.filter(function (s) { return newOrders(s.id); })[0].id) + '">🔔 <span><b class="no-tr">' + nNew + '</b> <span>' + (nNew === 1 ? 'new order is waiting for you' : 'new orders are waiting for you') + '</span></span></button>' : '') +
      '<div class="rs-hstrip">' + list.slice(0, 12).map(function (s) {
        var n = cartCount(s.id);
        return '<button type="button" class="rs-ht" data-shop-id="' + esc(s.id) + '">' + logoHtml(s) + '<b class="no-tr">' + esc(s.name) + '</b><small>' + esc(cat(s.category)[0]) + ' <span>' + esc(catLabel(s)) + '</span></small>' + (n ? '<span class="rs-cartn">🛒 ' + n + '</span>' : '') + '</button>';
      }).join('') + (list.length > 12 ? '<button type="button" class="rs-ht" data-shop-open><span class="rs-logo" style="background:#e9ecef;color:var(--brand)">＋<span class="no-tr" style="font-size:14px">' + (list.length - 12) + '</span></span><b>See all</b></button>' : '') + '</div></div>';
  }
  function paintHomeStrip() { var h = document.getElementById('rmShopHome'); if (h) { h.innerHTML = homeInner(); try { B().translate(h); } catch (e) { /* ignore */ } } }

  /* ------------------------------ wiring ------------------------------ */
  document.addEventListener('click', function (e) {
    if (!B() || !e.target || !e.target.closest) return;
    var t;
    if ((t = e.target.closest('[data-shop-open]'))) { e.preventDefault(); openHome({ fresh: false }); return; }
    if ((t = e.target.closest('[data-shop-id]'))) { e.preventDefault(); e.stopPropagation(); openShop(t.getAttribute('data-shop-id')); return; }
    if ((t = e.target.closest('[data-shop-new]'))) { e.preventDefault(); e.stopPropagation(); openShopForm(null); return; }
    if ((t = e.target.closest('[data-shop-manage]'))) { e.preventDefault(); e.stopPropagation(); openManage(t.getAttribute('data-shop-manage'), 'orders'); return; }
    if ((t = e.target.closest('[data-rs-hhide]'))) { e.preventDefault(); e.stopPropagation(); lsSet(K.hide, Date.now() + 30 * 864e5); paintHomeStrip(); }
  }, true);
  function shopHash() { var m = location.hash.match(/[#&]shop=(B[0-9a-f]{8})/); return m ? m[1] : ''; }
  function openFromHash() {
    var id = shopHash(); if (!id) return;
    history.replaceState(null, '', location.pathname + location.search);
    var wait = function (n) { // let the language / welcome screens go first
      var sh = document.getElementById('sheet');
      if (n > 0 && sh && !sh.classList.contains('hidden') && !$('.rs')) { setTimeout(function () { wait(n - 1); }, 700); return; }
      openShop(id);
    };
    wait(40);
  }
  window.addEventListener('hashchange', function () { if (B() && B().ready()) openFromHash(); });
  /** Start once the family data is on screen: shop list from this phone at once, fresh copy in the background. */
  function boot(n) {
    if (!B() || !B().ready()) { if (n < 120) setTimeout(function () { boot(n + 1); }, 250); return; }
    if (SH.booted) return; SH.booted = true;
    if (B().addWords) B().addWords(WORDS);
    SH.d = lsGet(K.cache, null);
    var had = JSON.stringify(SH.d || {});
    if (SH.d) paintHomeStrip();
    load(false).then(function (d) { if (JSON.stringify(d) !== had) { if (document.getElementById('rmShopHome')) paintHomeStrip(); else if (B().rerenderHome) B().rerenderHome(); } }).catch(function () { /* old Apps Script or offline */ });
    flushPending();
    openFromHash();
  }
  window.RMShop = { open: openHome, openShop: openShop, list: openShopForm, manage: openManage, myOrders: openMyOrders, homeHtml: homeHtml, refresh: function () { return load(true).then(paintHomeStrip); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { boot(0); }); else boot(0);

  /* ------------------------------ words in Malayalam, Hindi, Kannada (written by Claude, not checked by a native speaker) ------------------------------ */
  var WORDS = {
    'Family Business': ['കുടുംബ ബിസിനസ്', 'पारिवारिक व्यापार', 'ಕುಟುಂಬದ ವ್ಯಾಪಾರ'],
    'Family businesses': ['കുടുംബ ബിസിനസുകൾ', 'पारिवारिक व्यापार', 'ಕುಟುಂಬದ ವ್ಯಾಪಾರಗಳು'],
    'Shops': ['കടകൾ', 'दुकानें', 'ಅಂಗಡಿಗಳು'],
    'Buy from the family. Your order goes straight to them on WhatsApp.': ['കുടുംബത്തിൽ നിന്ന് വാങ്ങൂ. ഓർഡർ നേരെ അവരുടെ WhatsApp-ലേക്ക് പോകും.', 'परिवार से खरीदें। आपका ऑर्डर सीधे उनके WhatsApp पर जाएगा।', 'ಕುಟುಂಬದಿಂದಲೇ ಖರೀದಿಸಿ. ನಿಮ್ಮ ಆರ್ಡರ್ ನೇರವಾಗಿ ಅವರ WhatsApp ಗೆ ಹೋಗುತ್ತದೆ.'],
    'Search shops or products…': ['കടകളോ സാധനങ്ങളോ തിരയുക…', 'दुकान या सामान खोजें…', 'ಅಂಗಡಿ ಅಥವಾ ವಸ್ತು ಹುಡುಕಿ…'],
    'Search in this shop…': ['ഈ കടയിൽ തിരയുക…', 'इस दुकान में खोजें…', 'ಈ ಅಂಗಡಿಯಲ್ಲಿ ಹುಡುಕಿ…'],
    'All': ['എല്ലാം', 'सभी', 'ಎಲ್ಲಾ'],
    'Juice shop': ['ജ്യൂസ് കട', 'जूस की दुकान', 'ಜ್ಯೂಸ್ ಅಂಗಡಿ'],
    'Battery shop': ['ബാറ്ററി കട', 'बैटरी की दुकान', 'ಬ್ಯಾಟರಿ ಅಂಗಡಿ'],
    'Grocery': ['പലചരക്ക്', 'किराना', 'ದಿನಸಿ'],
    'Gifting': ['ഗിഫ്റ്റ്', 'उपहार', 'ಉಡುಗೊರೆ'],
    'Bakery & sweets': ['ബേക്കറി & മധുരം', 'बेकरी और मिठाई', 'ಬೇಕರಿ & ಸಿಹಿ'],
    'Food & catering': ['ഭക്ഷണം & കാറ്ററിംഗ്', 'खाना और कैटरिंग', 'ಆಹಾರ & ಕ್ಯಾಟರಿಂಗ್'],
    'Clothing': ['വസ്ത്രങ്ങൾ', 'कपड़े', 'ಬಟ್ಟೆ'],
    'Mobiles & electronics': ['മൊബൈൽ & ഇലക്ട്രോണിക്സ്', 'मोबाइल और इलेक्ट्रॉनिक्स', 'ಮೊಬೈಲ್ & ಎಲೆಕ್ಟ್ರಾನಿಕ್ಸ್'],
    'Beauty & salon': ['ബ്യൂട്ടി & സലൂൺ', 'ब्यूटी और सैलून', 'ಬ್ಯೂಟಿ & ಸಲೂನ್'],
    'Services': ['സേവനങ്ങൾ', 'सेवाएँ', 'ಸೇವೆಗಳು'],
    'Farm produce': ['കൃഷി ഉൽപ്പന്നങ്ങൾ', 'खेती की उपज', 'ಕೃಷಿ ಉತ್ಪನ್ನ'],
    'Other': ['മറ്റുള്ളവ', 'अन्य', 'ಇತರೆ'],
    'List your business': ['നിങ്ങളുടെ ബിസിനസ് ചേർക്കുക', 'अपना व्यापार जोड़ें', 'ನಿಮ್ಮ ವ್ಯಾಪಾರ ಸೇರಿಸಿ'],
    'List a business': ['ഒരു ബിസിനസ് ചേർക്കുക', 'व्यापार जोड़ें', 'ವ್ಯಾಪಾರ ಸೇರಿಸಿ'],
    'List my business': ['എന്റെ ബിസിനസ് ചേർക്കുക', 'मेरा व्यापार जोड़ें', 'ನನ್ನ ವ್ಯಾಪಾರ ಸೇರಿಸಿ'],
    'Add another business': ['മറ്റൊരു ബിസിനസ് ചേർക്കുക', 'एक और व्यापार जोड़ें', 'ಇನ್ನೊಂದು ವ್ಯಾಪಾರ ಸೇರಿಸಿ'],
    'My orders': ['എന്റെ ഓർഡറുകൾ', 'मेरे ऑर्डर', 'ನನ್ನ ಆರ್ಡರ್‌ಗಳು'],
    'by': ['ഉടമ', 'द्वारा', 'ಮಾಲೀಕರು'],
    'Delivery': ['ഡെലിവറി', 'डिलीवरी', 'ಡೆಲಿವರಿ'],
    'Pickup': ['പിക്കപ്പ്', 'पिकअप', 'ಪಿಕಪ್'],
    'product': ['സാധനം', 'सामान', 'ವಸ್ತು'],
    'products': ['സാധനങ്ങൾ', 'सामान', 'ವಸ್ತುಗಳು'],
    'Closed for now': ['ഇപ്പോൾ അടച്ചിരിക്കുന്നു', 'अभी बंद है', 'ಈಗ ಮುಚ್ಚಿದೆ'],
    'Hidden by admin': ['അഡ്മിൻ മറച്ചു', 'एडमिन ने छिपाया', 'ಅಡ್ಮಿನ್ ಮರೆಮಾಡಿದ್ದಾರೆ'],
    'Out of stock': ['സ്റ്റോക്കില്ല', 'स्टॉक खत्म', 'ಸ್ಟಾಕ್ ಇಲ್ಲ'],
    'In stock': ['സ്റ്റോക്കുണ്ട്', 'स्टॉक में है', 'ಸ್ಟಾಕ್ ಇದೆ'],
    'Add': ['ചേർക്കുക', 'जोड़ें', 'ಸೇರಿಸಿ'],
    'Only': ['ഇനി', 'केवल', 'ಕೇವಲ'],
    'left': ['എണ്ണം ബാക്കി', 'बचे', 'ಉಳಿದಿವೆ'],
    'item': ['സാധനം', 'सामान', 'ವಸ್ತು'],
    'items': ['സാധനങ്ങൾ', 'सामान', 'ವಸ್ತುಗಳು'],
    'View cart ›': ['കാർട്ട് കാണുക ›', 'कार्ट देखें ›', 'ಕಾರ್ಟ್ ನೋಡಿ ›'],
    'All shops': ['എല്ലാ കടകളും', 'सभी दुकानें', 'ಎಲ್ಲಾ ಅಂಗಡಿಗಳು'],
    'Owner': ['ഉടമ', 'मालिक', 'ಮಾಲೀಕರು'],
    'Map': ['മാപ്പ്', 'नक्शा', 'ನಕ್ಷೆ'],
    'Share shop': ['കട ഷെയർ ചെയ്യുക', 'दुकान शेयर करें', 'ಅಂಗಡಿ ಹಂಚಿಕೊಳ್ಳಿ'],
    'Manage my shop': ['എന്റെ കട നോക്കുക', 'मेरी दुकान संभालें', 'ನನ್ನ ಅಂಗಡಿ ನಿರ್ವಹಿಸಿ'],
    'This shop is closed for now. You can still look around.': ['ഈ കട ഇപ്പോൾ അടച്ചിരിക്കുന്നു. നോക്കാം.', 'यह दुकान अभी बंद है। आप देख सकते हैं।', 'ಈ ಅಂಗಡಿ ಈಗ ಮುಚ್ಚಿದೆ. ನೋಡಬಹುದು.'],
    'No products yet.': ['ഇതുവരെ സാധനങ്ങളില്ല.', 'अभी कोई सामान नहीं।', 'ಇನ್ನೂ ವಸ್ತುಗಳಿಲ್ಲ.'],
    'Nothing found.': ['ഒന്നും കണ്ടില്ല.', 'कुछ नहीं मिला।', 'ಏನೂ ಸಿಗಲಿಲ್ಲ.'],
    'Show all businesses': ['എല്ലാ ബിസിനസുകളും കാണിക്കുക', 'सभी व्यापार दिखाएँ', 'ಎಲ್ಲಾ ವ್ಯಾಪಾರ ತೋರಿಸಿ'],
    'Your cart': ['നിങ്ങളുടെ കാർട്ട്', 'आपका कार्ट', 'ನಿಮ್ಮ ಕಾರ್ಟ್'],
    'Total': ['ആകെ', 'कुल', 'ಒಟ್ಟು'],
    'Price and payment are confirmed by the shop on WhatsApp.': ['വിലയും പണമടയ്ക്കലും കട WhatsApp-ൽ ഉറപ്പിക്കും.', 'कीमत और भुगतान दुकान WhatsApp पर पक्का करेगी।', 'ಬೆಲೆ ಮತ್ತು ಪಾವತಿಯನ್ನು ಅಂಗಡಿ WhatsApp ನಲ್ಲಿ ಖಚಿತಪಡಿಸುತ್ತದೆ.'],
    'How do you want it?': ['എങ്ങനെ വേണം?', 'आपको कैसे चाहिए?', 'ನಿಮಗೆ ಹೇಗೆ ಬೇಕು?'],
    'Home delivery': ['വീട്ടിൽ എത്തിക്കണം', 'घर पर डिलीवरी', 'ಮನೆಗೆ ಡೆಲಿವರಿ'],
    'I will pick it up': ['ഞാൻ വന്ന് എടുക്കാം', 'मैं खुद ले जाऊँगा', 'ನಾನೇ ಬಂದು ತೆಗೆದುಕೊಳ್ಳುತ್ತೇನೆ'],
    'Pickup from the shop': ['കടയിൽ നിന്ന് എടുക്കാം', 'दुकान से पिकअप', 'ಅಂಗಡಿಯಿಂದ ಪಿಕಪ್'],
    'Delivery address *': ['ഡെലിവറി വിലാസം *', 'डिलीवरी पता *', 'ಡೆಲಿವರಿ ವಿಳಾಸ *'],
    'House name, street, landmark, town': ['വീട്ടുപേര്, റോഡ്, അടയാളം, സ്ഥലം', 'मकान, गली, निशानी, शहर', 'ಮನೆ ಹೆಸರು, ರಸ್ತೆ, ಗುರುತು, ಊರು'],
    'Note for the shop (optional)': ['കടയ്ക്കുള്ള കുറിപ്പ് (വേണമെങ്കിൽ)', 'दुकान के लिए नोट (वैकल्पिक)', 'ಅಂಗಡಿಗೆ ಸೂಚನೆ (ಐಚ್ಛಿಕ)'],
    'Your name *': ['നിങ്ങളുടെ പേര് *', 'आपका नाम *', 'ನಿಮ್ಮ ಹೆಸರು *'],
    'Your phone *': ['നിങ്ങളുടെ ഫോൺ *', 'आपका फ़ोन *', 'ನಿಮ್ಮ ಫೋನ್ *'],
    'Send order on WhatsApp': ['WhatsApp-ൽ ഓർഡർ അയയ്ക്കുക', 'WhatsApp पर ऑर्डर भेजें', 'WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಕಳುಹಿಸಿ'],
    'Order ready in WhatsApp': ['ഓർഡർ WhatsApp-ൽ തയ്യാർ', 'ऑर्डर WhatsApp में तैयार', 'ಆರ್ಡರ್ WhatsApp ನಲ್ಲಿ ಸಿದ್ಧ'],
    'WhatsApp did not open? Tap here': ['WhatsApp തുറന്നില്ലേ? ഇവിടെ തൊടുക', 'WhatsApp नहीं खुला? यहाँ टैप करें', 'WhatsApp ತೆರೆಯಲಿಲ್ಲವೇ? ಇಲ್ಲಿ ಒತ್ತಿ'],
    'will reply to confirm.': ['മറുപടി തന്ന് ഉറപ്പിക്കും.', 'जवाब देकर पक्का करेंगे।', 'ಉತ್ತರಿಸಿ ಖಚಿತಪಡಿಸುತ್ತಾರೆ.'],
    'Pay': ['അടയ്ക്കുക', 'भुगतान करें', 'ಪಾವತಿಸಿ'],
    'If the app refuses, copy the UPI ID and pay to it in the app.': ['ആപ്പ് സ്വീകരിച്ചില്ലെങ്കിൽ UPI ID കോപ്പി ചെയ്ത് ആപ്പിൽ പണമടയ്ക്കൂ.', 'ऐप मना करे तो UPI ID कॉपी करके ऐप में भुगतान करें।', 'ಆ್ಯಪ್ ನಿರಾಕರಿಸಿದರೆ UPI ID ಕಾಪಿ ಮಾಡಿ ಆ್ಯಪ್‌ನಲ್ಲಿ ಪಾವತಿಸಿ.'],
    'Free. The family sees your products and orders on WhatsApp. Takes 1 minute.': ['സൗജന്യം. കുടുംബം നിങ്ങളുടെ സാധനങ്ങൾ കാണും, WhatsApp വഴി ഓർഡർ ചെയ്യും. 1 മിനിറ്റ് മതി.', 'मुफ़्त। परिवार आपका सामान देखता है और WhatsApp पर ऑर्डर करता है। 1 मिनट लगता है।', 'ಉಚಿತ. ಕುಟುಂಬ ನಿಮ್ಮ ವಸ್ತುಗಳನ್ನು ನೋಡಿ WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡುತ್ತದೆ. 1 ನಿಮಿಷ ಸಾಕು.'],
    'Orders come to this number. Everyone can see it on your shop.': ['ഓർഡറുകൾ ഈ നമ്പറിലേക്ക് വരും. നിങ്ങളുടെ കടയിൽ എല്ലാവർക്കും ഇത് കാണാം.', 'ऑर्डर इस नंबर पर आते हैं। आपकी दुकान पर यह सबको दिखता है।', 'ಆರ್ಡರ್‌ಗಳು ಈ ನಂಬರ್‌ಗೆ ಬರುತ್ತವೆ. ನಿಮ್ಮ ಅಂಗಡಿಯಲ್ಲಿ ಇದು ಎಲ್ಲರಿಗೂ ಕಾಣುತ್ತದೆ.'],
    'Buyers can then pay to this UPI ID with GPay / PhonePe.': ['വാങ്ങുന്നവർക്ക് GPay / PhonePe വഴി ഈ UPI ID-ലേക്ക് പണമടയ്ക്കാം.', 'खरीदार GPay / PhonePe से इस UPI ID पर भुगतान कर सकते हैं।', 'ಖರೀದಿದಾರರು GPay / PhonePe ಮೂಲಕ ಈ UPI ID ಗೆ ಪಾವತಿಸಬಹುದು.'],
    'by UPI': ['UPI വഴി', 'UPI से', 'UPI ಮೂಲಕ'],
    'Open shop': ['കട തുറക്കുക', 'दुकान खोलें', 'ಅಂಗಡಿ ತೆರೆಯಿರಿ'],
    'Ask on WhatsApp': ['WhatsApp-ൽ ചോദിക്കുക', 'WhatsApp पर पूछें', 'WhatsApp ನಲ್ಲಿ ಕೇಳಿ'],
    'Cancel': ['റദ്ദാക്കുക', 'रद्द करें', 'ರದ್ದುಮಾಡಿ'],
    'No orders from this phone yet.': ['ഈ ഫോണിൽ നിന്ന് ഇതുവരെ ഓർഡറില്ല.', 'इस फ़ोन से अभी कोई ऑर्डर नहीं।', 'ಈ ಫೋನ್‌ನಿಂದ ಇನ್ನೂ ಆರ್ಡರ್ ಇಲ್ಲ.'],
    'New': ['പുതിയത്', 'नया', 'ಹೊಸದು'],
    'Confirmed': ['ഉറപ്പിച്ചു', 'पक्का', 'ಖಚಿತ'],
    'Ready': ['തയ്യാർ', 'तैयार', 'ಸಿದ್ಧ'],
    'Delivered': ['എത്തിച്ചു', 'पहुँचा दिया', 'ತಲುಪಿಸಲಾಗಿದೆ'],
    'Cancelled': ['റദ്ദാക്കി', 'रद्द', 'ರದ್ದು'],
    'What kind of business?': ['ഏത് തരം ബിസിനസ്?', 'किस तरह का व्यापार?', 'ಯಾವ ರೀತಿಯ ವ್ಯಾಪಾರ?'],
    'Name and what you sell': ['പേരും എന്ത് വിൽക്കുന്നു എന്നും', 'नाम और आप क्या बेचते हैं', 'ಹೆಸರು ಮತ್ತು ಏನು ಮಾರುತ್ತೀರಿ'],
    'WhatsApp number for orders': ['ഓർഡറുകൾക്കുള്ള WhatsApp നമ്പർ', 'ऑर्डर के लिए WhatsApp नंबर', 'ಆರ್ಡರ್‌ಗಾಗಿ WhatsApp ಸಂಖ್ಯೆ'],
    'How can people buy?': ['ആളുകൾക്ക് എങ്ങനെ വാങ്ങാം?', 'लोग कैसे खरीद सकते हैं?', 'ಜನರು ಹೇಗೆ ಖರೀದಿಸಬಹುದು?'],
    'Home delivery (order online)': ['വീട്ടിൽ എത്തിക്കൽ (ഓൺലൈൻ ഓർഡർ)', 'घर पर डिलीवरी (ऑनलाइन ऑर्डर)', 'ಮನೆಗೆ ಡೆಲಿವರಿ (ಆನ್‌ಲೈನ್ ಆರ್ಡರ್)'],
    'Pickup / visit the shop': ['പിക്കപ്പ് / കടയിൽ വരാം', 'पिकअप / दुकान पर आएँ', 'ಪಿಕಪ್ / ಅಂಗಡಿಗೆ ಬನ್ನಿ'],
    'Where and when (optional)': ['എവിടെ, എപ്പോൾ (വേണമെങ്കിൽ)', 'कहाँ और कब (वैकल्पिक)', 'ಎಲ್ಲಿ ಮತ್ತು ಯಾವಾಗ (ಐಚ್ಛಿಕ)'],
    'Shop photo or logo (optional)': ['കടയുടെ ഫോട്ടോ / ലോഗോ (വേണമെങ്കിൽ)', 'दुकान की फ़ोटो या लोगो (वैकल्पिक)', 'ಅಂಗಡಿ ಫೋಟೋ ಅಥವಾ ಲೋಗೋ (ಐಚ್ಛಿಕ)'],
    'UPI ID for payment (optional)': ['പണമടയ്ക്കാൻ UPI ID (വേണമെങ്കിൽ)', 'भुगतान के लिए UPI ID (वैकल्पिक)', 'ಪಾವತಿಗೆ UPI ID (ಐಚ್ಛಿಕ)'],
    'Add photo': ['ഫോട്ടോ ചേർക്കുക', 'फ़ोटो जोड़ें', 'ಫೋಟೋ ಸೇರಿಸಿ'],
    'Change photo': ['ഫോട്ടോ മാറ്റുക', 'फ़ोटो बदलें', 'ಫೋಟೋ ಬದಲಿಸಿ'],
    'Save': ['സേവ് ചെയ്യുക', 'सेव करें', 'ಉಳಿಸಿ'],
    'Saved.': ['സേവ് ചെയ്തു.', 'सेव हो गया।', 'ಉಳಿಸಲಾಗಿದೆ.'],
    'Products': ['സാധനങ്ങൾ', 'सामान', 'ವಸ್ತುಗಳು'],
    'Orders': ['ഓർഡറുകൾ', 'ऑर्डर', 'ಆರ್ಡರ್‌ಗಳು'],
    'Shop': ['കട', 'दुकान', 'ಅಂಗಡಿ'],
    'Open': ['തുറന്നിരിക്കുന്നു', 'खुला', 'ತೆರೆದಿದೆ'],
    'Add a product': ['ഒരു സാധനം ചേർക്കുക', 'सामान जोड़ें', 'ವಸ್ತು ಸೇರಿಸಿ'],
    'Change product': ['സാധനം മാറ്റുക', 'सामान बदलें', 'ವಸ್ತು ಬದಲಿಸಿ'],
    'Product name *': ['സാധനത്തിന്റെ പേര് *', 'सामान का नाम *', 'ವಸ್ತುವಿನ ಹೆಸರು *'],
    'Price (₹) *': ['വില (₹) *', 'कीमत (₹) *', 'ಬೆಲೆ (₹) *'],
    'Per': ['ഓരോ', 'प्रति', 'ಪ್ರತಿ'],
    'Save & add another': ['സേവ് ചെയ്ത് അടുത്തത് ചേർക്കുക', 'सेव करें और एक और जोड़ें', 'ಉಳಿಸಿ ಇನ್ನೊಂದು ಸೇರಿಸಿ'],
    'Delete product': ['സാധനം കളയുക', 'सामान हटाएँ', 'ವಸ್ತು ಅಳಿಸಿ'],
    'Edit details': ['വിവരങ്ങൾ മാറ്റുക', 'विवरण बदलें', 'ವಿವರ ಬದಲಿಸಿ'],
    'Close for now': ['ഇപ്പോൾ അടയ്ക്കുക', 'अभी बंद करें', 'ಈಗ ಮುಚ್ಚಿ'],
    'Open the shop': ['കട തുറക്കുക', 'दुकान खोलें', 'ಅಂಗಡಿ ತೆರೆಯಿರಿ'],
    'Delete business': ['ബിസിനസ് കളയുക', 'व्यापार हटाएँ', 'ವ್ಯಾಪಾರ ಅಳಿಸಿ'],
    'See my shop as buyers see it': ['വാങ്ങുന്നവർ കാണുന്നപോലെ എന്റെ കട കാണുക', 'मेरी दुकान खरीदार की तरह देखें', 'ಖರೀದಿದಾರರಂತೆ ನನ್ನ ಅಂಗಡಿ ನೋಡಿ'],
    'new order is waiting for you': ['പുതിയ ഓർഡർ കാത്തിരിക്കുന്നു', 'नया ऑर्डर आपका इंतज़ार कर रहा है', 'ಹೊಸ ಆರ್ಡರ್ ಕಾಯುತ್ತಿದೆ'],
    'new orders are waiting for you': ['പുതിയ ഓർഡറുകൾ കാത്തിരിക്കുന്നു', 'नए ऑर्डर आपका इंतज़ार कर रहे हैं', 'ಹೊಸ ಆರ್ಡರ್‌ಗಳು ಕಾಯುತ್ತಿವೆ'],
    'See all': ['എല്ലാം കാണുക', 'सब देखें', 'ಎಲ್ಲಾ ನೋಡಿ'],
    'Your business is listed! 🎉 Now add your products.': ['നിങ്ങളുടെ ബിസിനസ് ചേർത്തു! 🎉 ഇനി സാധനങ്ങൾ ചേർക്കൂ.', 'आपका व्यापार जुड़ गया! 🎉 अब सामान जोड़ें।', 'ನಿಮ್ಮ ವ್ಯಾಪಾರ ಸೇರಿತು! 🎉 ಈಗ ವಸ್ತುಗಳನ್ನು ಸೇರಿಸಿ.'],
    'Product added ✓': ['സാധനം ചേർത്തു ✓', 'सामान जुड़ गया ✓', 'ವಸ್ತು ಸೇರಿತು ✓'],
    'Saving…': ['സേവ് ചെയ്യുന്നു…', 'सेव हो रहा है…', 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…'],
    'Please write your name.': ['ദയവായി പേര് എഴുതുക.', 'कृपया अपना नाम लिखें।', 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಹೆಸರು ಬರೆಯಿರಿ.'],
    'Please write the delivery address.': ['ദയവായി ഡെലിവറി വിലാസം എഴുതുക.', 'कृपया डिलीवरी पता लिखें।', 'ದಯವಿಟ್ಟು ಡೆಲಿವರಿ ವಿಳಾಸ ಬರೆಯಿರಿ.'],
    'Please write your phone number (10 digits), so the shop can call you.': ['കടക്കാർക്ക് വിളിക്കാൻ ഫോൺ നമ്പർ (10 അക്കം) എഴുതുക.', 'कृपया फ़ोन नंबर (10 अंक) लिखें, ताकि दुकान आपको कॉल कर सके।', 'ಅಂಗಡಿಯವರು ಕರೆ ಮಾಡಲು ಫೋನ್ ಸಂಖ್ಯೆ (10 ಅಂಕಿ) ಬರೆಯಿರಿ.'],
    'Please choose what kind of business it is.': ['ഏത് തരം ബിസിനസ് ആണെന്ന് തിരഞ്ഞെടുക്കുക.', 'कृपया चुनें कि व्यापार किस तरह का है।', 'ಯಾವ ರೀತಿಯ ವ್ಯಾಪಾರ ಎಂದು ಆಯ್ಕೆಮಾಡಿ.'],
    'Please write the name of the business.': ['ബിസിനസിന്റെ പേര് എഴുതുക.', 'कृपया व्यापार का नाम लिखें।', 'ವ್ಯಾಪಾರದ ಹೆಸರು ಬರೆಯಿರಿ.'],
    'Please write the WhatsApp number where orders should come (10 digits).': ['ഓർഡർ വരേണ്ട WhatsApp നമ്പർ (10 അക്കം) എഴുതുക.', 'कृपया वह WhatsApp नंबर (10 अंक) लिखें जिस पर ऑर्डर आएँ।', 'ಆರ್ಡರ್ ಬರಬೇಕಾದ WhatsApp ಸಂಖ್ಯೆ (10 ಅಂಕಿ) ಬರೆಯಿರಿ.'],
    'Please write the product name.': ['സാധനത്തിന്റെ പേര് എഴുതുക.', 'कृपया सामान का नाम लिखें।', 'ವಸ್ತುವಿನ ಹೆಸರು ಬರೆಯಿರಿ.'],
    'Please write the price.': ['വില എഴുതുക.', 'कृपया कीमत लिखें।', 'ಬೆಲೆ ಬರೆಯಿರಿ.'],
    'Family Business needs the new Apps Script (Shop.gs). Ask the admin to update it.': ['കുടുംബ ബിസിനസിന് പുതിയ Apps Script (Shop.gs) വേണം. അഡ്മിനോട് പറയുക.', 'पारिवारिक व्यापार के लिए नया Apps Script (Shop.gs) चाहिए। एडमिन से कहें।', 'ಕುಟುಂಬದ ವ್ಯಾಪಾರಕ್ಕೆ ಹೊಸ Apps Script (Shop.gs) ಬೇಕು. ಅಡ್ಮಿನ್‌ಗೆ ತಿಳಿಸಿ.'],
    'No family businesses yet.': ['ഇതുവരെ കുടുംബ ബിസിനസുകളില്ല.', 'अभी कोई पारिवारिक व्यापार नहीं।', 'ಇನ್ನೂ ಕುಟುಂಬದ ವ್ಯಾಪಾರಗಳಿಲ್ಲ.'],
    'Does someone in the family run a shop or sell from home? List it free. Orders come on WhatsApp.': ['കുടുംബത്തിൽ ആർക്കെങ്കിലും കടയോ വീട്ടിൽ നിന്നുള്ള കച്ചവടമോ ഉണ്ടോ? സൗജന്യമായി ചേർക്കൂ. ഓർഡറുകൾ WhatsApp-ൽ വരും.', 'क्या परिवार में कोई दुकान चलाता है या घर से बेचता है? मुफ़्त में जोड़ें। ऑर्डर WhatsApp पर आएँगे।', 'ಕುಟುಂಬದಲ್ಲಿ ಯಾರಾದರೂ ಅಂಗಡಿ ನಡೆಸುತ್ತಾರೆಯೇ ಅಥವಾ ಮನೆಯಿಂದ ಮಾರುತ್ತಾರೆಯೇ? ಉಚಿತವಾಗಿ ಸೇರಿಸಿ. ಆರ್ಡರ್‌ಗಳು WhatsApp ನಲ್ಲಿ ಬರುತ್ತವೆ.'],
    'Tap again to cancel the order': ['ഓർഡർ റദ്ദാക്കാൻ വീണ്ടും തൊടുക', 'ऑर्डर रद्द करने के लिए फिर टैप करें', 'ಆರ್ಡರ್ ರದ್ದುಮಾಡಲು ಮತ್ತೆ ಒತ್ತಿ'],
    'Order from the family on WhatsApp': ['കുടുംബത്തിൽ നിന്ന് WhatsApp-ൽ ഓർഡർ ചെയ്യൂ', 'परिवार से WhatsApp पर ऑर्डर करें', 'ಕುಟುಂಬದಿಂದ WhatsApp ನಲ್ಲಿ ಆರ್ಡರ್ ಮಾಡಿ'],
    'Your cousin': ['നിങ്ങളുടെ കസിൻ', 'आपके चचेरे भाई/बहन', 'ನಿಮ್ಮ ಸೋದರಸಂಬಂಧಿ'],
    'You': ['നിങ്ങൾ', 'आप', 'ನೀವು']
  };
})();
