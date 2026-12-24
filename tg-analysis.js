/* TELEGANT - Data analysis: the dashboard that says how the whole shop is doing.
   Sales, what each shirt earns, who buys, discounts, the InstaPay fee we cover, delivery speed,
   what to make next, refunds and cancellations, and what marketing actually brought in.

   English only, by his request (24 Dec 2026). Nothing in here is translated: the page root
   carries data-tgx-keep, admin.html leaves this page out of the shared Arabic pass, and the
   explainer lines below are written here in English only.

   Rules this file follows, because a dashboard that is quietly wrong is worse than none:
   - Real records only. No sample rows and no invented figures. Every empty state names what
     would fill it.
   - A figure that cannot be worked out says why on the row, never a zero that reads as a fact.
   - One range at the top drives the whole page; the comparison is the period of the same
     length just before it.
   - The money definitions are the same ones Accounting uses (delivered orders, the total the
     customer paid, purchases and expenses from the ledger, refunds paid), so the two pages
     cannot tell him two different stories. Only the day boundary differs: this page groups by
     the Cairo day, Accounting groups by the date in the database clock (UTC).
   - Nothing from a CDN. The chart is drawn with plain elements and the only shared code is the
     admin's own explainer. */
window.TGAn = (function () {
  'use strict';

  var R = { f: '', t: '', preset: '30' };   /* the one range this page reads */
  var BUSY = false;

  /* ---------- small helpers ---------- */
  function pad(n) { return ('0' + n).slice(-2); }
  function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(k, n) { var d = new Date(k + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); }
  function todayKey() { return isoOf(new Date()); }
  function spanDays(f, t) { return Math.round((new Date(t + 'T12:00:00') - new Date(f + 'T12:00:00')) / 864e5) + 1; }
  function dayOf(ts) {
    if (!ts) return '';
    try { return new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); } catch (e) { return String(ts).slice(0, 10); }
  }
  function prettyDay(k) {
    if (!k) return '-';
    var d = new Date(k + 'T12:00:00');
    if (isNaN(d)) return k;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function prettyShort(k) {
    if (!k) return '-';
    var d = new Date(k + 'T12:00:00');
    if (isNaN(d)) return k;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function money(v) { return fm2(v); }
  function egp(v) { return fm2(v) + ' EGP'; }
  function pct(v) { return v == null || !isFinite(v) ? '-' : (v * 100).toFixed(v === 0 ? 0 : 1) + '%'; }
  function med(a) {
    if (!a || !a.length) return null;
    var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1;
    return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  }
  function avg(a) { return a && a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
  function n1(n, word) { return fm(n) + ' ' + word + (Number(n) === 1 ? '' : 's'); }
  function items(o) { return Array.isArray(o.items) ? o.items : []; }
  function unitCount(o) { return items(o).reduce(function (s, x) { return s + num(x.qty || 1); }, 0); }
  function itemValue(o) { return items(o).reduce(function (s, x) { return s + num(x.qty || 1) * num(x.price); }, 0); }
  function buyerKey(o) { return o.user_id || (o.email ? 'e:' + String(o.email).toLowerCase() : '') || (o.phone ? 'p:' + o.phone : '') || 'order:' + o.id; }
  function buyerName(o) { return o.customer_name || o.email || o.phone || 'No name'; }
  function sizeLabel(s) { s = String(s || '').toLowerCase(); return s ? s.toUpperCase() : '-'; }
  /* a page of the shop itself, not a staff screen or a test page: those must not inflate visits */
  function isShopPage(p) {
    var x = String(p || '').replace(/\.html$/i, '').toLowerCase();
    if (!x) return false;
    if (/^(admin|admin-test|staff|staff-test|staff-signout-test|chat-admin|holdcart|survey-chat)/.test(x)) return false;
    if (/^shop_\d+/.test(x)) return false;
    return true;
  }
  function dur(sec) {
    if (sec == null || !isFinite(sec)) return '-';
    sec = Math.round(sec);
    if (sec < 60) return sec + 's';
    if (sec < 3600) return Math.round(sec / 60) + ' min';
    if (sec < 86400) { var h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60); return h + 'h' + (m ? ' ' + m + 'm' : ''); }
    var d = Math.floor(sec / 86400), hh = Math.round((sec % 86400) / 3600);
    return d + 'd' + (hh ? ' ' + hh + 'h' : '');
  }

  /* ---------- the page's own style: TELEGANT tokens only ---------- */
  function css() {
    if (document.getElementById('tgaCss')) return;
    var s = document.createElement('style');
    s.id = 'tgaCss';
    s.textContent = [
      '.tga{min-width:0}',
      '.tga .tga-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:12px;margin:0 0 6px}',
      '.tga .tga-k{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;min-width:0;overflow-wrap:anywhere}',
      '.tga .tga-k>small.tga-lab{display:block;font-size:11.5px;letter-spacing:.02em;opacity:.72;text-transform:none}',
      '.tga .tga-k>b{display:block;font:600 22px/1.15 Georgia,serif;margin:6px 0 2px;overflow-wrap:anywhere}',
      '.tga .tga-chg{display:inline-block;font-size:12px;font-weight:600;margin:2px 0 0}',
      '.tga .tga-basis{display:block;font-size:11.5px;line-height:1.4;opacity:.72;margin:6px 0 0}',
      '.tga .tga-up{color:#1e7d46}.tga .tga-dn{color:#b3261e}.tga .tga-flat{opacity:.7}',
      'html[data-theme=dark] .tga .tga-up,html[data-tg-theme=dark] .tga .tga-up{color:#63d18d}',
      'html[data-theme=dark] .tga .tga-dn,html[data-tg-theme=dark] .tga .tga-dn{color:#ff8f85}',
      '.tga .tga-sec{margin:0 0 18px}',
      '.tga .tga-sec>h3{margin:0 0 4px;font:600 16px Georgia,serif}',
      '.tga .tga-lede{margin:0 0 10px;font-size:12.5px;line-height:1.5;opacity:.8;max-width:92ch}',
      '.tga .tga-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px;margin:0 0 12px;min-width:0}',
      '.tga table{width:100%;min-width:0;border-collapse:collapse}',
      '.tga th,.tga td{padding:7px 6px;font-size:12.5px;vertical-align:top;overflow-wrap:anywhere}',
      '.tga th{font-weight:600;opacity:.85;white-space:normal}',
      '.tga td.n,.tga th.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}',
      '.tga .tga-bars{display:flex;align-items:flex-end;justify-content:space-between;gap:1px;height:120px;margin:6px 0 4px;border-bottom:1px solid var(--line);overflow:hidden}',
      '.tga .tga-bar{flex:1 1 0;min-width:0;max-width:56px;background:var(--gold);opacity:.85;border-radius:2px 2px 0 0;min-height:1px}',
      '.tga .tga-bar.zero{opacity:.22}',
      '.tga .tga-axis{display:flex;justify-content:space-between;font-size:11px;opacity:.7;gap:8px}',
      '.tga .tga-empty{border:1px dashed var(--line);border-radius:12px;padding:12px 14px;margin:0 0 12px;font-size:12.5px;line-height:1.5;opacity:.9}',
      '.tga .tga-note{font-size:11.5px;line-height:1.5;opacity:.75;margin:8px 0 0}',
      '.tga .tga-presets{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}',
      '.tga .tga-presets button{padding:6px 10px;border:1px solid var(--line);background:none;border-radius:8px;cursor:pointer;font-size:12.5px}',
      '.tga .tga-presets button.on{background:var(--gold);color:#16110a;border-color:var(--gold)}',
      '.tga .tga-flag{color:#b3261e;font-weight:600}',
      'html[data-theme=dark] .tga .tga-flag,html[data-tg-theme=dark] .tga .tga-flag{color:#ff8f85}',
      '.tga .tga-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;min-width:0}',
      '.tga .tga-phone{display:none}',
      '.tga .tga-prow{border-top:1px solid var(--line);padding:10px 0 2px;font-size:12.5px;line-height:1.55}',
      '.tga .tga-prow:first-child{border-top:0;padding-top:2px}',
      '.tga .tga-prow b{display:block;font-size:13px}',
      '.tga .tga-prow span{opacity:.85}',
      '@media(max-width:600px){.tga .tga-wide{display:none}.tga .tga-phone{display:block}}',
      '@media(max-width:520px){.tga .tga-k>b{font-size:20px}.tga th,.tga td{padding:6px 4px;font-size:12px}}'
    ].join('');
    document.head.appendChild(s);
  }

  /* ---------- what the page loads ---------- */
  var ORDER_COLS = 'id,order_number,user_id,customer_name,email,phone,payment_method,items,total,subtotal,delivery_fee,' +
    'discount_code,discount_amount,instapay_fee_discount,status,created_at,delivered_at,cancelled_at,cancelled_by,cancel_reason,' +
    'refund_status,refund_amount,refund_reason,refunded_at,deleted_at,express';

  async function page(table, cols, from, orderCol) {
    var out = [], i = 0;
    for (;;) {
      var q = sb.from(table).select(cols || '*');
      if (from) q = q.gte('created_at', from);
      var r = await q.order(orderCol || 'id').range(i, i + 999);
      if (r.error) throw new Error(r.error.message);
      var d = r.data || [];
      out = out.concat(d);
      if (d.length < 1000) return out;
      i += 1000;
    }
  }

  async function load() {
    var prevF = R.f ? addDays(R.f, -spanDays(R.f, R.t)) : '';
    var since = prevF ? prevF + 'T00:00:00+02:00' : '';
    var res = await Promise.all([
      page('orders', ORDER_COLS),
      page('order_events'),
      page('products', 'id,name_en,name_ar,price,sale_price,stock,archived,slug'),
      page('product_sizes', 'product_id,size,stock', '', 'product_id'),
      page('ledger', 'id,entry_date,kind,category,description,supplier,amount'),
      page('discount_codes', 'id,code,kind,value,active,expires_on,max_uses,created_at'),
      page('page_events', 'session_id,visitor_id,page,event_type,channel,utm_source,utm_campaign,created_at', since)
    ]);
    var costs = {};
    try {
      var cs = await sb.from('site_settings').select('value').eq('key', 'erp_costs').maybeSingle();
      costs = (cs && cs.data && cs.data.value) || {};
    } catch (e) { costs = {}; }
    return {
      orders: res[0] || [], events: res[1] || [], products: res[2] || [], sizes: res[3] || [],
      ledger: res[4] || [], codes: res[5] || [], traffic: res[6] || [], costs: costs
    };
  }

  /* ---------- the working ---------- */
  function analyse(d) {
    var f = R.f, t = R.t, days = spanDays(f, t);
    var prevT = addDays(f, -1), prevF = addDays(prevT, -(days - 1));
    var inR = function (k, a, b) { return k && k >= a && k <= b; };

    var allOrders = d.orders || [];
    var live = allOrders.filter(function (o) { return !o.deleted_at; });
    var deleted = allOrders.filter(function (o) { return !!o.deleted_at; });

    function slice(a, b) {
      var placed = live.filter(function (o) { return inR(dayOf(o.created_at), a, b); });
      var del = live.filter(function (o) { return o.status === 'delivered' && inR(dayOf(o.delivered_at || o.created_at), a, b); });
      var canc = live.filter(function (o) { return o.status === 'cancelled' && inR(dayOf(o.cancelled_at || o.created_at), a, b); });
      var refunds = live.filter(function (o) { return o.refund_status === 'refunded' && o.refunded_at && inR(dayOf(o.refunded_at), a, b); });
      var led = (d.ledger || []).filter(function (l) { return inR(String(l.entry_date || '').slice(0, 10), a, b); });
      var rev = del.reduce(function (s, o) { return s + num(o.total); }, 0);
      var purchases = led.filter(function (l) { return l.kind === 'purchase'; }).reduce(function (s, l) { return s + num(l.amount); }, 0);
      var expenses = led.filter(function (l) { return l.kind === 'expense'; }).reduce(function (s, l) { return s + num(l.amount); }, 0);
      var other = led.filter(function (l) { return l.kind === 'other_income'; }).reduce(function (s, l) { return s + num(l.amount); }, 0);
      var refunded = refunds.reduce(function (s, o) { return s + num(o.refund_amount); }, 0);
      var net = rev - purchases - expenses + other - refunded;
      var fee = del.reduce(function (s, o) { return s + num(o.instapay_fee_discount); }, 0);
      var units = del.reduce(function (s, o) { return s + unitCount(o); }, 0);
      return {
        f: a, t: b, placed: placed, del: del, canc: canc, refunds: refunds, led: led,
        rev: rev, purchases: purchases, expenses: expenses, other: other, refunded: refunded, net: net,
        fee: fee, feeOrders: del.filter(function (o) { return num(o.instapay_fee_discount) > 0; }).length,
        units: units, aov: del.length ? rev / del.length : null,
        nm: rev ? net / rev : null, gm: rev ? (rev - purchases) / rev : null,
        cancValue: canc.reduce(function (s, o) { return s + num(o.total); }, 0)
      };
    }

    var B = slice(f, t), P = slice(prevF, prevT);
    /* All time has no period before it, so the change beside each figure says there is nothing
       to compare with instead of measuring against an empty year. */
    var C = R.preset === 'all'
      ? { rev: null, net: null, aov: null, nm: null, n: null, sessions: null, visitors: null, views: null, conv: null }
      : { rev: P.rev, net: P.net, aov: P.aov, nm: P.nm, n: P.del.length, sessions: null, visitors: null, views: null, conv: null };

    /* traffic, from the store's own page counter, staff and test pages left out */
    var traffic = (d.traffic || []).filter(function (e) { return isShopPage(e.page); });
    function trafficOf(a, b) {
      var rows = traffic.filter(function (e) { return inR(dayOf(e.created_at), a, b); });
      var sess = {}, vis = {}, views = 0, engaged = 0;
      rows.forEach(function (e) {
        if (e.session_id) sess[e.session_id] = 1;
        if (e.visitor_id) vis[e.visitor_id] = 1;
        if (e.event_type === 'view') views++;
        if (e.event_type === 'engaged') engaged++;
      });
      return { sessions: Object.keys(sess).length, visitors: Object.keys(vis).length, views: views, engaged: engaged, rows: rows };
    }
    var T = trafficOf(f, t), TP = trafficOf(prevF, prevT);
    C.sessions = R.preset === 'all' ? null : TP.sessions;
    C.visitors = R.preset === 'all' ? null : TP.visitors;
    C.views = R.preset === 'all' ? null : TP.views;
    C.conv = R.preset === 'all' ? null : (TP.sessions ? P.placed.length / TP.sessions : null);

    /* per product: units, revenue at item price, unit cost, the fee it carried, margin */
    var costs = d.costs || {};
    var prodByName = {};
    (d.products || []).forEach(function (p) { if (p.name_en) prodByName[p.name_en] = p; });
    var pmap = {};
    B.del.forEach(function (o) {
      var iv = itemValue(o), fee = num(o.instapay_fee_discount);
      items(o).forEach(function (x) {
        var k = x.name || x.color || 'Unknown item';
        var p = pmap[k] = pmap[k] || { name: k, units: 0, rev: 0, fee: 0, orders: 0, sizes: {} };
        var line = num(x.qty || 1) * num(x.price);
        p.units += num(x.qty || 1);
        p.rev += line;
        p.orders += 1;
        if (iv > 0 && fee > 0) p.fee += fee * (line / iv);
        var sz = sizeLabel(x.size);
        p.sizes[sz] = (p.sizes[sz] || 0) + num(x.qty || 1);
      });
    });
    var products = Object.keys(pmap).map(function (k) {
      var p = pmap[k], pr = prodByName[k] || null;
      var c = pr ? costs[String(pr.id)] : null;
      var unitCost = c && num(c.c) > 0 ? num(c.c) : null;
      var cost = unitCost == null ? null : unitCost * p.units;
      var margin = cost == null ? null : p.rev - cost - p.fee;
      return {
        name: k, units: p.units, rev: p.rev, fee: p.fee, orders: p.orders, sizes: p.sizes,
        product: pr, unitCost: unitCost, cost: cost, margin: margin,
        marginPct: margin == null || !p.rev ? null : margin / p.rev,
        share: B.rev ? p.rev / B.rev : null,
        stock: pr ? num(pr.stock) : null
      };
    }).sort(function (a, b) { return b.rev - a.rev; });

    /* who buys */
    var firstOrder = {}, orderDates = {};
    live.forEach(function (o) {
      var k = buyerKey(o), dk = dayOf(o.created_at);
      if (!firstOrder[k] || dk < firstOrder[k]) firstOrder[k] = dk;
      (orderDates[k] = orderDates[k] || []).push(dk);
    });
    var buyers = {}, buyerRows = [];
    B.del.forEach(function (o) {
      var k = buyerKey(o);
      var b = buyers[k] = buyers[k] || { key: k, name: buyerName(o), orders: 0, spend: 0, first: firstOrder[k] || '' };
      b.orders += 1; b.spend += num(o.total);
      if (b.name === 'No name' && buyerName(o) !== 'No name') b.name = buyerName(o);
    });
    buyerRows = Object.keys(buyers).map(function (k) { return buyers[k]; }).sort(function (a, b) { return b.spend - a.spend; });
    var newBuyers = buyerRows.filter(function (b) { return inR(b.first, f, t); }).length;
    var returning = buyerRows.length - newBuyers;
    var repeatBuyers = buyerRows.filter(function (b) { return (orderDates[b.key] || []).length > 1; }).length;
    var gaps = [];
    Object.keys(orderDates).forEach(function (k) {
      var ds = orderDates[k].slice().sort();
      if (ds.length < 2) return;
      gaps.push((new Date(ds[1] + 'T12:00:00') - new Date(ds[0] + 'T12:00:00')) / 864e5);
    });

    /* discounts */
    var discOrders = B.placed.filter(function (o) { return o.discount_code && String(o.discount_code).trim(); });
    var discGiven = discOrders.reduce(function (s, o) { return s + num(o.discount_amount); }, 0);
    var discWorth = discOrders.reduce(function (s, o) { return s + num(o.total); }, 0);
    var discByCode = {};
    discOrders.forEach(function (o) {
      var k = String(o.discount_code).trim();
      var x = discByCode[k] = discByCode[k] || { code: k, orders: 0, given: 0, worth: 0 };
      x.orders += 1; x.given += num(o.discount_amount); x.worth += num(o.total);
    });

    /* the InstaPay fee, month by month */
    var months = {};
    B.del.forEach(function (o) {
      var m = String(dayOf(o.delivered_at || o.created_at)).slice(0, 7);
      var x = months[m] = months[m] || { m: m, orders: 0, fee: 0, rev: 0 };
      x.orders += 1; x.fee += num(o.instapay_fee_discount); x.rev += num(o.total);
    });

    /* the flow, from the status steps on each order */
    var byOrder = {};
    (d.events || []).forEach(function (e) { (byOrder[e.order_id] = byOrder[e.order_id] || []).push(e); });
    function stamps(o) {
      var ev = (byOrder[o.id] || []).slice().sort(function (a, b) { return new Date(a.created_at) - new Date(b.created_at); });
      var at = { 'new': +new Date(o.created_at) };
      ev.forEach(function (e) { if (at[e.status] == null) at[e.status] = +new Date(e.created_at); });
      return at;
    }
    var STEPS = [
      ['Making: placed to ready for pickup', 'new', 'ready for pickup'],
      ['Waiting for the courier: ready to picked up', 'ready for pickup', 'picked up'],
      ['On the road: picked up to delivered', 'picked up', 'delivered'],
      ['The whole order: placed to delivered', 'new', 'delivered']
    ];
    var flow = STEPS.map(function (s) {
      var vals = [];
      B.del.forEach(function (o) {
        var at = stamps(o);
        if (at[s[1]] != null && at[s[2]] != null) vals.push((at[s[2]] - at[s[1]]) / 1000);
      });
      return { label: s[0], n: vals.length, median: med(vals), slowest: vals.length ? Math.max.apply(null, vals) : null, fastest: vals.length ? Math.min.apply(null, vals) : null };
    });

    /* stock and sales rate, per product and size */
    var stockBy = {};
    (d.sizes || []).forEach(function (s) {
      var k = String(s.product_id);
      (stockBy[k] = stockBy[k] || {})[String(s.size || '').toLowerCase()] = num(s.stock);
    });
    var cover = [];
    (d.products || []).filter(function (p) { return !p.archived; }).forEach(function (p) {
      var sizes = stockBy[String(p.id)] || {};
      var soldBySize = {};
      products.forEach(function (r) { if (r.product && r.product.id === p.id) soldBySize = r.sizes; });
      var keys = Object.keys(sizes);
      if (!keys.length) keys = ['-'];
      keys.forEach(function (sz) {
        var stock = sizes[sz] == null ? null : sizes[sz];
        var u = soldBySize[sizeLabel(sz)] || 0;
        var perDay = days > 0 ? u / days : 0;
        var coverDays = stock != null && perDay > 0 ? stock / perDay : null;
        cover.push({ product: p.name_en, size: sizeLabel(sz), stock: stock, sold: u, perDay: perDay, cover: coverDays });
      });
    });
    cover.sort(function (a, b) {
      var ca = a.cover == null ? 1e9 : a.cover, cb = b.cover == null ? 1e9 : b.cover;
      if (ca !== cb) return ca - cb;
      return (a.stock == null ? 1e9 : a.stock) - (b.stock == null ? 1e9 : b.stock);
    });

    /* money out, by what it was spent on */
    var catMap = {};
    B.led.forEach(function (l) {
      if (l.kind === 'other_income') return;
      var k = (l.category || 'Uncategorised') + '|' + l.kind;
      var x = catMap[k] = catMap[k] || { cat: l.category || 'Uncategorised', kind: l.kind === 'purchase' ? 'Materials' : 'Expense', amount: 0, n: 0 };
      x.amount += num(l.amount); x.n += 1;
    });

    /* marketing, from the store's own counter */
    var sessChannel = {};
    T.rows.forEach(function (e) {
      if (!e.session_id) return;
      var prev = sessChannel[e.session_id];
      var at = +new Date(e.created_at);
      if (!prev || at < prev.at) sessChannel[e.session_id] = { at: at, ch: e.channel || 'not recorded' };
    });
    var chMap = {};
    Object.keys(sessChannel).forEach(function (k) {
      var c = sessChannel[k].ch;
      chMap[c] = (chMap[c] || 0) + 1;
    });
    var pageMap = {};
    T.rows.forEach(function (e) {
      var k = e.page || '-';
      var x = pageMap[k] = pageMap[k] || { page: k, views: 0, visitors: {} };
      if (e.event_type === 'view') x.views++;
      if (e.visitor_id) x.visitors[e.visitor_id] = 1;
    });
    var campMap = {};
    T.rows.forEach(function (e) {
      if (!e.utm_campaign && !e.utm_source) return;
      var k = (e.utm_campaign || '(no campaign name)') + '|' + (e.utm_source || '-');
      var x = campMap[k] = campMap[k] || { campaign: e.utm_campaign || '(no campaign name)', source: e.utm_source || '-', sessions: {}, views: 0 };
      if (e.session_id) x.sessions[e.session_id] = 1;
      if (e.event_type === 'view') x.views++;
    });

    return {
      B: B, P: P, C: C, days: days, prevF: prevF, prevT: prevT,
      T: T, TP: TP, products: products, buyers: buyerRows, newBuyers: newBuyers, returning: returning,
      repeatBuyers: repeatBuyers, secondGap: med(gaps), gapCount: gaps.length,
      discOrders: discOrders, discGiven: discGiven, discWorth: discWorth, discByCode: Object.keys(discByCode).map(function (k) { return discByCode[k]; }),
      months: Object.keys(months).sort().map(function (k) { return months[k]; }),
      flow: flow, cover: cover, cats: Object.keys(catMap).map(function (k) { return catMap[k]; }).sort(function (a, b) { return b.amount - a.amount; }),
      channels: Object.keys(chMap).map(function (k) { return { ch: k, sessions: chMap[k] }; }).sort(function (a, b) { return b.sessions - a.sessions; }),
      pages: Object.keys(pageMap).map(function (k) { var x = pageMap[k]; return { page: x.page, views: x.views, visitors: Object.keys(x.visitors).length }; }).sort(function (a, b) { return b.views - a.views; }),
      campaigns: Object.keys(campMap).map(function (k) { var x = campMap[k]; return { campaign: x.campaign, source: x.source, sessions: Object.keys(x.sessions).length, views: x.views }; }).sort(function (a, b) { return b.views - a.views; }),
      deleted: deleted.length,
      conv: T.sessions ? B.placed.length / T.sessions : null,
      convP: TP.sessions ? P.placed.length / TP.sessions : null
    };
  }

  /* ---------- drawing ---------- */
  function table(cols, rows) {
    return '<div class="tga-card" style="padding:0;overflow-x:auto"><table><thead><tr>' +
      cols.map(function (c) { return '<th' + (c.n ? ' class="n"' : '') + '>' + esc(c.t) + '</th>'; }).join('') +
      '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + r.map(function (c, i) {
          return '<td' + (cols[i] && cols[i].n ? ' class="n"' : '') + '>' + c + '</td>';
        }).join('') + '</tr>';
      }).join('') +
      '</tbody></table></div>';
  }
  function col(t, n) { return { t: t, n: !!n }; }
  function empty(msg) { return '<div class="tga-empty">' + msg + '</div>'; }
  /* data-folded tells the admin's shared explainer that this line is already as short as it is
     meant to be. Without it the explainer wraps every long paragraph in a "What that means"
     fold, and on a wide screen the line already fits, so the control does nothing when pressed. */
  function note(msg) { return '<p class="tga-note" data-folded="1">' + msg + '</p>'; }

  /* A change against the previous period, in the shape the reference used: an arrow and a
     figure beside the headline number. Up is green and down is red, except on a measure where
     up is the bad direction (cancellations, refunds, waiting time); those pass invert. */
  function chip(cur, prev, invert) {
    if (cur == null || prev == null) return '';
    var g = prev === 0 ? (cur === 0 ? 0 : null) : (cur - prev) / Math.abs(prev);
    if (g === null) return '<span class="tga-chg ' + (invert ? 'tga-dn' : 'tga-up') + '">' + (invert ? '▲' : '▲') + ' new, the period before was zero</span>';
    if (g === 0) return '<span class="tga-chg tga-flat">no change on the period before</span>';
    var up = g > 0, good = invert ? !up : up;
    return '<span class="tga-chg ' + (good ? 'tga-up' : 'tga-dn') + '">' + (up ? '▲' : '▼') + ' ' + Math.abs(g * 100).toFixed(Math.abs(g) < 0.1 ? 1 : 0) + '% vs the period before</span>';
  }
  function chipPP(cur, prev, invert) {
    if (cur == null || prev == null) return '';
    var d = (cur - prev) * 100;
    if (!isFinite(d)) return '';
    if (Math.abs(d) < 0.05) return '<span class="tga-chg tga-flat">no change on the period before</span>';
    var up = d > 0, good = invert ? !up : up;
    return '<span class="tga-chg ' + (good ? 'tga-up' : 'tga-dn') + '">' + (up ? '▲' : '▼') + ' ' + Math.abs(d).toFixed(1) + ' points vs the period before</span>';
  }
  function kcard(label, value, chipHtml, basis) {
    return '<div class="tga-k"><small class="tga-lab">' + esc(label) + '</small><b>' + value + '</b>' + (chipHtml || '') +
      (basis ? '<small class="tga-basis">' + basis + '</small>' : '') + '</div>';
  }
  function sec(title, lede, body) {
    return '<section class="tga-sec"><h3>' + esc(title) + '</h3><p class="tga-lede" data-folded="1">' + lede + '</p>' + body + '</section>';
  }
  function span() { return prettyDay(R.f) + ' to ' + prettyDay(R.t); }

  function rangeCard(a) {
    var pre = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['month', 'This month'], ['all', 'All time']];
    return '<div class="tga-card">' +
      '<h3>The period these numbers cover</h3>' +
      '<p class="tga-lede" data-folded="1">Every figure on this page reads these two dates' +
        (R.preset === 'all' ? ', and there is no period before all time, so no card carries a change.' :
          ', and the change beside each headline figure is measured against the period of the same length straight before them (' + prettyDay(a.prevF) + ' to ' + prettyDay(a.prevT) + ').') + '</p>' +
      '<div class="tga-presets">' + pre.map(function (p) {
        return '<button type="button" data-tga-pre="' + p[0] + '"' + (R.preset === p[0] ? ' class="on"' : '') + '>' + p[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="row" style="gap:10px;align-items:flex-end">' +
      '<label>From ' + TGDate.html({ id: 'tgaF', value: R.f }) + '</label>' +
      '<label>To ' + TGDate.html({ id: 'tgaT', value: R.t }) + '</label>' +
      '<button class="b p" type="button" id="tgaShow">Show</button>' +
      '</div>' +
      note('Showing ' + span() + ', ' + a.days + ' day' + (a.days === 1 ? '' : 's') + '. A day here is the Cairo day, so an order counts on the day it happened where you are. ' +
        'This page is in English only, as you asked; the rest of the admin still switches to Arabic with the language box at the top.') +
      '</div>';
  }

  function kpis(a) {
    var B = a.B, P = a.C;
    var noDel = B.del.length === 0;
    return '<div class="tga-kpis">' +
      kcard('Revenue', noDel ? 'No orders delivered' : egp(B.rev), noDel ? '' : chip(B.rev, P.rev),
        noDel ? 'nothing was delivered in this range' : n1(B.del.length, 'order') + ' delivered, at the total the customer paid') +
      kcard('Orders delivered', fm(B.del.length), chip(B.del.length, P.n),
        n1(B.placed.length, 'order') + ' placed in this range, ' + B.canc.length + ' cancelled') +
      kcard('Net profit', noDel ? 'No orders delivered' : egp(B.net), noDel ? '' : chip(B.net, P.net),
        noDel ? 'nothing came in, so there is nothing to take costs off' : 'revenue, less materials, expenses and refunds') +
      kcard('Average order value', noDel ? '-' : egp(B.aov), noDel ? '' : chip(B.aov, P.aov),
        noDel ? 'needs at least one delivered order' : 'revenue divided by the orders delivered') +
      kcard('Net margin', noDel ? '-' : pct(B.nm), noDel ? '' : chipPP(B.nm, P.nm),
        noDel ? 'needs at least one delivered order' : 'what is left of each 100 EGP, after everything') +
      kcard('Orders per 100 visits', a.conv == null ? 'No visits recorded' : (a.conv * 100).toFixed(1), a.conv == null ? '' : chipPP(a.conv, P.conv),
        a.conv == null ? 'the store recorded no visits in this range' : n1(B.placed.length, 'order') + ' placed, ' + n1(a.T.sessions, 'visit') + ' recorded by the store itself') +
      '</div>';
  }

  /* 1. what sold, and when */
  function secSales(a) {
    var B = a.B, byDay = a.days <= 45, byMonth = a.days > 400;
    var buckets = [], i;
    if (byDay) {
      for (i = 0; i < a.days; i++) { buckets.push({ k: addDays(R.f, i), label: prettyShort(addDays(R.f, i)), rev: 0, n: 0, fee: 0, out: 0 }); }
    } else if (byMonth) {
      var d = new Date(R.f + 'T12:00:00');
      d.setDate(1);
      while (isoOf(d) <= R.t) {
        var mk = isoOf(d).slice(0, 7);
        var end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
        buckets.push({ k: mk, e: isoOf(end), label: d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }), rev: 0, n: 0, fee: 0, out: 0 });
        d.setMonth(d.getMonth() + 1);
      }
    } else {
      var step = 7;
      for (i = 0; i < a.days; i += step) {
        var s = addDays(R.f, i), e = addDays(R.f, Math.min(i + step - 1, a.days - 1));
        buckets.push({ k: s, e: e, label: prettyShort(s), rev: 0, n: 0, fee: 0, out: 0 });
      }
    }
    var idx = {};
    buckets.forEach(function (b) { idx[b.k] = b; });
    function bucketOf(k) {
      if (byDay) return idx[k] || null;
      if (byMonth) return idx[String(k).slice(0, 7)] || null;
      var best = null;
      buckets.forEach(function (b) { if (k >= b.k && k <= b.e) best = b; });
      return best;
    }
    B.del.forEach(function (o) {
      var b = bucketOf(dayOf(o.delivered_at || o.created_at));
      if (!b) return;
      b.rev += num(o.total); b.n += 1; b.fee += num(o.instapay_fee_discount);
    });
    B.led.forEach(function (l) {
      if (l.kind === 'other_income') return;
      var b = bucketOf(String(l.entry_date || '').slice(0, 10));
      if (b) b.out += num(l.amount);
    });
    var max = Math.max.apply(null, buckets.map(function (b) { return b.rev; }).concat([0]));
    var best = buckets.slice().sort(function (x, y) { return y.rev - x.rev; })[0];
    var any = max > 0;
    var unit = byDay ? 'day' : byMonth ? 'month' : 'week';
    var bars = any ? '<div class="tga-bars" role="img" aria-label="Revenue per ' + unit + '">' +
      buckets.map(function (b) {
        var h = max ? Math.max(2, Math.round(b.rev / max * 100)) : 2;
        return '<div class="tga-bar' + (b.rev ? '' : ' zero') + '" style="height:' + h + '%" title="' + esc(b.label + ': ' + egp(b.rev)) + '"></div>';
      }).join('') + '</div>' +
      '<div class="tga-axis"><span>' + esc(buckets[0].label) + '</span><span>' + esc(buckets[buckets.length - 1].label) + '</span></div>' : '';
    var rows = buckets.filter(function (b) { return b.rev || b.n || b.out; }).map(function (b) {
      return [esc(b.label + (b.e ? ' to ' + prettyShort(b.e) : '')), fm(b.n), money(b.rev), b.fee ? money(b.fee) : '-', b.out ? money(b.out) : '-'];
    });
    var body = '';
    if (!any) {
      body += empty('Nothing was delivered between ' + prettyDay(R.f) + ' and ' + prettyDay(R.t) + ', so there is no sales line to draw. ' +
        'This fills as soon as an order is marked delivered. ' + (a.lastDelivery ? 'Your last delivery was on ' + prettyDay(a.lastDelivery) + '.' : ''));
    } else {
      body += '<div class="tga-card">' + bars +
        note('Bars are revenue on delivered orders, by ' + unit + '. The best ' + unit + ' in this range was ' + esc(best.label) + ' with ' + egp(best.rev) + '. The table below has the exact figures, including the InstaPay fee you covered and the money that went out.') +
        '</div>';
    }
    if (rows.length) {
      body += table([col(byDay ? 'Day' : byMonth ? 'Month' : 'Week'), col('Orders', 1), col('Revenue', 1), col('InstaPay fee', 1), col('Money out', 1)], rows);
    } else if (any) {
      body += empty('No day in this range had a delivery or a payment recorded.');
    }
    if (B.led.length) {
      body += note('Money out is the purchases and expenses you recorded in Accounting with a date inside this range. It is not split across the days it belongs to, so a week that bought fabric carries the whole purchase.');
    }
    return sec('What sold, and when', 'Revenue and orders over the period, and the change against the period of the same length before it.', body);
  }

  /* 2. what each shirt earns */
  function secProducts(a) {
    var B = a.B;
    var rows = a.products.map(function (p) {
      var cost = p.unitCost == null ? '<span class="tga-flag">not set</span>' : money(p.unitCost);
      var margin = p.margin == null ? '<span class="tga-flag">cannot work it out</span>' : money(p.margin);
      var mpct = p.marginPct == null ? '-' : pct(p.marginPct);
      return [esc(p.name), fm(p.units), money(p.rev), cost, p.fee ? money(p.fee) : '-', margin, mpct, p.stock == null ? '-' : fm(p.stock)];
    });
    var missing = a.products.filter(function (p) { return p.unitCost == null; });
    var body = '';
    if (!a.products.length) {
      body += empty('No product sold between ' + prettyDay(R.f) + ' and ' + prettyDay(R.t) + '. This table fills from the items on delivered orders, so it needs one delivered order to say anything.');
    } else {
      body += '<div class="tga-wide">' + table([col('Product'), col('Units', 1), col('Revenue', 1), col('Unit cost', 1), col('InstaPay fee', 1), col('Margin', 1), col('Margin %', 1), col('In stock', 1)], rows) + '</div>';
      body += '<div class="tga-phone"><div class="tga-card">' + a.products.map(function (p) {
        return '<div class="tga-prow"><b>' + esc(p.name) + '</b>' +
          '<span>' + n1(p.units, 'shirt') + ' · ' + money(p.rev) + ' EGP' + (p.stock == null ? '' : ' · ' + fm(p.stock) + ' in stock') + '</span><br>' +
          '<span>Unit cost: ' + (p.unitCost == null ? '<span class="tga-flag">not set</span>' : money(p.unitCost)) +
          ' · Margin: ' + (p.margin == null ? '<span class="tga-flag">cannot work it out</span>' : money(p.margin) + ' EGP (' + pct(p.marginPct) + ')') +
          (p.fee ? ' · InstaPay fee ' + money(p.fee) + ' EGP' : '') + '</span></div>';
      }).join('') + '</div></div>';
      if (missing.length) {
        body += note('<span class="tga-flag">' + missing.length + ' of ' + a.products.length + ' product' + (a.products.length === 1 ? '' : 's') + ' ' + (missing.length === 1 ? 'has' : 'have') + ' no unit cost set</span>, so the margin on ' + (missing.length === 1 ? 'that row says' : 'those rows say') + ' so instead of showing a number that would be wrong. ' +
          'Put what one shirt costs you in ERP, Costs and margin, and the margin fills in here on the next load.');
      }
      body += note('Revenue on these rows is what the items were priced at on the order. The InstaPay fee is split across the items by what each was worth, because the store covers it on the whole order. ' +
        'Code discounts and shipping are counted once at the top of the page, not again here, so these rows do not add up to the net profit and are not meant to.');
    }
    /* the money that went out, and what one delivered order costs to serve */
    var cpo = B.del.length ? (B.purchases + B.expenses) / B.del.length : null;
    var costRow = '<div class="tga-kpis" style="margin:12px 0 0">' +
      kcard('Materials bought', egp(B.purchases), '', 'purchases recorded in Accounting with a date in this range') +
      kcard('Other expenses', egp(B.expenses), '', 'expenses recorded in Accounting with a date in this range') +
      kcard('Cost per delivered order', cpo == null ? '-' : egp(cpo), '', cpo == null ? 'needs a delivered order in the range' : 'materials and expenses divided by the orders delivered') +
      kcard('Refunds paid', egp(B.refunded), '', B.refunds.length + ' refund' + (B.refunds.length === 1 ? '' : 's') + ' recorded in this range') +
      '</div>';
    if (a.cats.length) {
      costRow += table([col('Spent on'), col('Type'), col('Entries', 1), col('Amount', 1)],
        a.cats.map(function (c) { return [esc(c.cat), esc(c.kind), fm(c.n), money(c.amount)]; }));
    } else {
      costRow += empty('No purchase or expense was recorded with a date in this range. Materials and running costs come from Accounting, so this stays empty until you record one there.');
    }
    return sec('What each shirt earns', 'Units, what they brought in, and what is left after the shirt cost you and after the InstaPay fee the store covers.', body + costRow);
  }

  /* 3. who buys */
  function secCustomers(a) {
    var rows = a.buyers.slice(0, 12).map(function (b) {
      return [esc(b.name), fm(b.orders), money(b.spend), b.first ? prettyDay(b.first) : '-'];
    });
    var body = '';
    if (!a.buyers.length) {
      body += empty('Nobody bought between ' + prettyDay(R.f) + ' and ' + prettyDay(R.t) + ', so there is nobody to count. New, returning and repeat are worked out from delivered orders, so this fills with the first delivery.');
      return sec('Who buys', 'New faces against people who came back, and how long they take to order a second time.', body);
    }
    var repeatPct = a.buyers.length ? a.repeatBuyers / a.buyers.length : null;
    body += '<div class="tga-kpis">' +
      kcard('New customers', fm(a.newBuyers), '', 'their first order ever falls inside this range') +
      kcard('Returning customers', fm(a.returning), '', 'they had ordered before this range started') +
      kcard('Repeat rate', repeatPct == null ? '-' : pct(repeatPct), '', a.repeatBuyers + ' of ' + a.buyers.length + ' buyers have ordered more than once, ever') +
      kcard('Days to a second order', a.secondGap == null ? '-' : a.secondGap.toFixed(1), '', a.gapCount ? 'median of ' + a.gapCount + ' customer' + (a.gapCount === 1 ? '' : 's') + ' who ordered twice' : 'nobody has ordered twice yet') +
      '</div>';
    body += table([col('Customer'), col('Orders', 1), col('Spend', 1), col('First order', 1)], rows);
    body += note('Spend is the total of their delivered orders in this range, not everything they ever spent. Names come from the order, so a guest who typed a different name each time counts as a different person.');
    return sec('Who buys', 'New faces against people who came back, and how long they take to order a second time.', body);
  }

  /* 4. what discounts cost */
  function secDiscounts(a) {
    var B = a.B;
    var body = '';
    if (!a.discOrders.length) {
      body += empty('No order placed between ' + prettyDay(R.f) + ' and ' + prettyDay(R.t) + ' used a discount code, so nothing was given away. ' +
        'This fills from orders that carry a code at checkout.');
    } else {
      body += '<div class="tga-kpis">' +
        kcard('Given away', egp(a.discGiven), '', 'added up from the discount on each order placed in this range') +
        kcard('Orders with a code', fm(a.discOrders.length), '', 'out of ' + fm(B.placed.length) + ' orders placed') +
        kcard('Those orders were worth', egp(a.discWorth), '', 'the total the customer paid, after the discount') +
        kcard('Share of orders', B.placed.length ? pct(a.discOrders.length / B.placed.length) : '-', '', 'how much of the month went through a code') +
        '</div>';
      body += table([col('Code'), col('Orders', 1), col('Given away', 1), col('Orders worth', 1)],
        a.discByCode.sort(function (x, y) { return y.given - x.given; }).map(function (c) {
          return [esc(c.code), fm(c.orders), money(c.given), money(c.worth)];
        }));
      body += note('Cancelled orders are left out of these figures: the money never arrived, so the discount never cost you anything.');
    }
    return sec('What discounts cost', 'How much was given away, on how many orders, and what those orders were worth.', body);
  }

  /* 5. the InstaPay fee */
  function secInstapay(a) {
    var body = '';
    if (!a.months.length) {
      body += empty('No InstaPay order was delivered in this range. The store covers 0.1% of an InstaPay order, capped at 20 EGP, so this section is empty until one arrives.');
    } else {
      body += table([col('Month'), col('Orders', 1), col('Fee covered', 1), col('Revenue', 1), col('Share of revenue', 1)],
        a.months.map(function (m) {
          return [esc(m.m), fm(m.orders), money(m.fee), money(m.rev), m.rev ? pct(m.fee / m.rev) : '-'];
        }));
      body += note('The fee is already off the revenue: an InstaPay order is charged at the total after the fee was taken off. It is a payment cost, not a promotion, so it is kept apart from discount codes. ' +
        'Cash-on-delivery orders carry none.');
    }
    return sec('What the InstaPay fee adds up to', 'The store covers the customer\u2019s InstaPay transfer fee, so it is a real cost every month. This is what it came to.', body);
  }

  /* 6. where the flow slows */
  function secFlow(a) {
    var rows = a.flow.map(function (s) {
      return [esc(s.label), fm(s.n), s.median == null ? '-' : dur(s.median), s.slowest == null ? '-' : dur(s.slowest), s.fastest == null ? '-' : dur(s.fastest)];
    });
    var body = '';
    if (!a.B.del.length) {
      body += empty('No order was delivered in this range, so there is no step to time.');
    } else if (!a.flow.some(function (s) { return s.n; })) {
      body += empty('The orders delivered in this range carry no status steps, so nothing can be timed. The timings come from the steps on each order as it moves through making and delivery.');
    } else {
      body += table([col('Step'), col('Orders timed', 1), col('Median', 1), col('Slowest', 1), col('Fastest', 1)], rows);
      body += note('Read from the status steps recorded on each order, taking the first time each step was reached. The median is the middle order, so one slow day does not move it. ' +
        'While you press the steps yourself these show your own pace, not the team\u2019s.');
    }
    return sec('Where the flow slows', 'How long each part of an order takes, from the status steps on the order itself.', body);
  }

  /* 7. what to make next */
  function secStock(a) {
    var risky = a.cover.filter(function (c) {
      if (c.stock === 0) return true;
      if (c.cover != null && c.cover < 21) return true;
      return false;
    }).slice(0, 20);
    var body = '';
    if (!risky.length) {
      body += empty('Nothing is running out at this pace. Every size has more than three weeks of cover at the rate it sold in this range, or it has not sold at all.');
    } else {
      body += table([col('Product'), col('Size'), col('In stock', 1), col('Sold in range', 1), col('Days of cover', 1), col('What to do')],
        risky.map(function (c) {
          var act = c.stock === 0 ? (c.sold ? '<span class="tga-flag">Sold out, and it was selling</span>' : 'Sold out, no sales in range') :
            (c.cover == null ? 'No sales in range' : '<span class="tga-flag">Make more</span>');
          return [esc(c.product), esc(c.size), c.stock == null ? '-' : fm(c.stock), fm(c.sold), c.cover == null ? '-' : c.cover.toFixed(1), act];
        }));
      body += note('Days of cover is the stock on hand divided by how many of that size sold per day in this range. Under 21 days is called out here. ' +
        'A size with no sales in the range has no rate, so it shows no cover rather than a made-up one.');
    }
    return sec('What to make next', 'Which size of which shirt is running out at the rate it is selling, from stock on hand and the sales rate.', body);
  }

  /* 8. what went wrong */
  function secBad(a) {
    var B = a.B, rows = [];
    B.canc.forEach(function (o) {
      rows.push({ when: dayOf(o.cancelled_at || o.created_at), kind: 'Cancelled', num: o.order_number, amount: num(o.total), who: o.cancelled_by || '-', why: o.cancel_reason || 'no reason was written' });
    });
    B.refunds.forEach(function (o) {
      rows.push({ when: dayOf(o.refunded_at), kind: 'Refunded', num: o.order_number, amount: num(o.refund_amount), who: '-', why: o.refund_reason || 'no reason was written' });
    });
    rows.sort(function (x, y) { return String(y.when).localeCompare(String(x.when)); });
    var body = '<div class="tga-kpis">' +
      kcard('Cancelled orders', fm(B.canc.length), '', B.placed.length ? 'out of ' + fm(B.placed.length) + ' placed in this range' : 'nothing was placed in this range') +
      kcard('Value cancelled', egp(B.cancValue), '', 'what those orders were worth before they were cancelled') +
      kcard('Refunds paid', egp(B.refunded), '', B.refunds.length + ' order' + (B.refunds.length === 1 ? '' : 's') + ' refunded in this range') +
      kcard('Refunded orders', fm(B.refunds.length), '', 'counted on the day the refund was recorded') +
      '</div>';
    if (!rows.length) {
      body += empty('Nothing was cancelled and nothing was refunded between ' + prettyDay(R.f) + ' and ' + prettyDay(R.t) + '.');
    } else {
      body += table([col('Order'), col('When'), col('What'), col('Amount', 1), col('By'), col('Reason')],
        rows.slice(0, 40).map(function (r) {
          return [esc(r.num), esc(r.when), esc(r.kind), money(r.amount), esc(r.who), esc(r.why)];
        }));
      if (rows.length > 40) body += note('Showing the 40 most recent of ' + rows.length + '.');
      body += note('The reason is exactly what was typed on the order, and whether the shirt came back is written there too when it did. ' +
        'A refund that was recorded as a test is still a real entry in the books until it is reversed, so it counts here.');
    }
    return sec('What went wrong', 'Cancellations and refunds in the period, with the reason where one was written down.', body);
  }

  /* 9. marketing */
  async function secMarketing(a) {
    var T = a.T, TP = a.TP;
    var body = '<div class="tga-kpis">' +
      kcard('Visits', fm(T.sessions), chip(T.sessions, a.C.sessions), 'sessions the store itself recorded in this range') +
      kcard('Visitors', fm(T.visitors), chip(T.visitors, a.C.visitors), 'different browsers or phones, counted by a number kept on the device') +
      kcard('Pages opened', fm(T.views), chip(T.views, a.C.views), 'page views on the shop\u2019s own pages') +
      kcard('Stayed or scrolled', T.views ? pct(T.engaged / T.views) : '-', '', T.engaged ? fm(T.engaged) + ' of ' + fm(T.views) + ' views stayed 15 seconds or scrolled' : 'no view was recorded as engaged in this range') +
      '</div>';
    if (!T.sessions) {
      body += empty('The store recorded no visits between ' + prettyDay(R.f) + ' and ' + prettyDay(R.t) + '. Visits are counted by the shop pages themselves, so this fills as soon as somebody opens one.');
    } else {
      body += table([col('Page'), col('Views', 1), col('Visitors', 1)],
        a.pages.slice(0, 12).map(function (p) { return [esc(p.page), fm(p.views), fm(p.visitors)]; }));
      body += table([col('Where the visit came from'), col('Visits', 1)],
        a.channels.map(function (c) { return [esc(c.ch === 'direct' ? 'Typed the address or a saved link' : c.ch === 'referral' ? 'A link on another site' : c.ch === 'not recorded' ? 'Not recorded' : c.ch), fm(c.sessions)]; }));
      body += a.campaigns.length
        ? table([col('Campaign'), col('Source'), col('Visits', 1), col('Views', 1)],
          a.campaigns.map(function (c) { return [esc(c.campaign), esc(c.source), fm(c.sessions), fm(c.views)]; }))
        : empty('No visit arrived with a campaign tag in this range. A link with <b>?utm_campaign=</b> in it shows up here with its name, so you can see which post or ad brought the person.');
      body += note('These are the store\u2019s own numbers, not Meta\u2019s. They leave out the admin, the staff screens and the test pages, and they count your own visits too, because nothing here can tell your phone from a customer\u2019s. ' +
        'The same counter feeds the Analytics tab; this page reads it for the chosen dates instead of showing a second version of the same figures.');
    }
    /* the live figures and the Meta side are the Analytics tab's own, reused rather than rebuilt */
    try {
      body += '<div class="tga-card">' + await liveBlock() + '</div>';
    } catch (e) { body += note('Live visitors could not be read: ' + esc(e.message || e)); }
    try {
      body += '<div class="tga-card">' + await metaAds() + '</div>';
    } catch (e) { body += note('The Meta figures could not be read: ' + esc(e.message || e)); }
    body += '<div class="tga-card"><h3>What this page cannot see about advertising</h3>' +
      '<p class="tga-lede" data-folded="1">Meta spend, clicks, reach and cost per result need two things that do not exist yet: your Pixel ID saved in Marketing, and a connection to your ads account. ' +
      'Neither is there, so this page shows what the shop sees for itself and does not estimate the rest.</p>' +
      note('To fill it: save the Pixel ID in Marketing and send me the ads account details. Until then a campaign link with a tag still tells you how many people it brought, which is the part the shop can see on its own.') +
      '</div>';
    return sec('Marketing: what brought people here', 'Visits, the pages they opened, and where they came from. This is the shop\u2019s own count, and it says plainly what it cannot see.', body);
  }

  /* where every number comes from */
  function sources() {
    var rows = [
      ['Revenue', 'orders marked delivered, with a delivery date inside the range', 'the total the customer paid, added up'],
      ['Orders delivered, average order value', 'the same delivered orders', 'counted once each; revenue divided by the count'],
      ['Orders placed, cancellations', 'every order created inside the range, deleted ones left out', 'counted on the day it was placed'],
      ['Materials, expenses, net profit', 'delivered orders, the ledger entries dated in the range, and the refunds recorded in it', 'revenue, less materials, less expenses, plus other income, less refunds'],
      ['Units and product rows', 'the items on each delivered order', 'quantity times the price on that order'],
      ['Unit cost and margin', 'ERP, Costs and margin', 'what you typed as the cost of one shirt, times the units, and the fee share taken off'],
      ['InstaPay fee', 'the fee saved on each order', '0.1% of the order, capped at 20 EGP, added up by month'],
      ['Discounts', 'the code and the amount saved on each order', 'added up per code, cancelled orders left out'],
      ['Delivery timings', 'the status steps recorded on each order', 'the first time each step was reached, then the median'],
      ['Stock and days of cover', 'products and their sizes, and the units sold in the range', 'stock divided by the units sold per day'],
      ['Visits, pages, campaigns', 'the store\u2019s own page counter, which the Analytics tab also reads', 'one session per visit; admin, staff and test pages left out'],
      ['Refunds and returns', 'orders with a refund recorded in the range', 'the refund amount, with the reason as it was typed']
    ];
    return sec('Where every number comes from', 'One line per figure: the records it reads, and how it is worked out. Nothing on this page is estimated.',
      table([col('Figure'), col('Read from'), col('Worked out as')], rows.map(function (r) { return [esc(r[0]), esc(r[1]), esc(r[2])]; })));
  }

  /* ---------- the page ---------- */
  function preset(key) {
    var t = todayKey(), f;
    if (key === '7') f = addDays(t, -6);
    else if (key === '90') f = addDays(t, -89);
    else if (key === 'month') { f = t.slice(0, 8) + '01'; }
    else if (key === 'all') {
      R.f = '2020-01-01'; R.t = t; R.preset = 'all'; return;
    } else { f = addDays(t, -29); key = '30'; }
    R.f = f; R.t = t; R.preset = key;
  }

  async function render() {
    css();
    if (!R.f || !R.t) preset('30');
    var d, a;
    try {
      d = await load();
      a = analyse(d);
    } catch (e) {
      return '<div class="tga" data-tgx-keep><div class="tga-card"><h3>This page could not read the records</h3><p class="tga-lede" data-folded="1">' +
        esc(e.message || e) + '</p><p class="tga-note">Nothing was changed. Reload the page; if it keeps saying this, the database refused the read and the reason above is the message it gave.</p></div></div>';
    }
    /* the last delivery ever, so an empty range can point at when there was one */
    var last = '';
    (d.orders || []).forEach(function (o) {
      if (o.deleted_at || o.status !== 'delivered') return;
      var k = dayOf(o.delivered_at || o.created_at);
      if (k > last) last = k;
    });
    a.lastDelivery = last;
    var html = '<div class="tga" data-tgx-keep id="tga">' +
      rangeCard(a) + kpis(a) + secSales(a) + secProducts(a) + secCustomers(a) +
      secDiscounts(a) + secInstapay(a) + secFlow(a) + secStock(a) + secBad(a);
    try { html += await secMarketing(a); } catch (e) { html += sec('Marketing: what brought people here', 'Visits and where they came from.', empty('The marketing figures could not be read: ' + esc(e.message || e))); }
    html += sources() + '</div>';
    return html;
  }

  /* the explainer lines for this page's columns: one short line per header, on the admin's own
     mark. English only, so both halves of every pair are the English sentence. */
  var L = {}, D = {};
  function ex(label, text) { L[label] = [label, label]; D[label] = [text, text]; }
  ex('Revenue', 'The total the customer paid on orders delivered inside the chosen dates, after any code discount and after the InstaPay fee was taken off.');
  ex('InstaPay fee', 'The transfer fee the store covered on those orders. It is already off the revenue, so it is not taken off a second time.');
  ex('Money out', 'Purchases and expenses you recorded in Accounting with a date inside this range.');
  ex('Unit cost', 'What one shirt costs you, typed in ERP under Costs and margin. Where it is empty the margin cannot be worked out and says so.');
  ex('Margin', 'What the items brought in, less the shirt cost and less the InstaPay fee share. Code discounts and shipping are counted at the top of the page, not here.');
  ex('Margin %', 'Margin divided by what the items brought in on those orders.');
  ex('In stock', 'Stock on hand for that product across all its sizes, from the products list.');
  ex('Days of cover', 'Stock on hand divided by how many of that size sold per day in this range. Under 21 days is called out as running out.');
  ex('Sold in range', 'How many of that size were on delivered orders inside the chosen dates.');
  ex('Orders timed', 'How many delivered orders in this range carried both of the status steps the line is timing.');
  ex('Median', 'The middle order when they are lined up fastest to slowest, so one unusual order does not move it.');
  ex('Fee covered', 'The InstaPay transfer fee the store paid on the orders in that month.');
  ex('Given away', 'The money taken off by a discount code, added up over the orders placed in this range.');
  ex('Orders with a code', 'How many orders placed in this range used a discount code at checkout.');
  ex('Orders worth', 'The total the customer paid on the orders that used a code, after the discount.');
  ex('Visitors', 'Different devices that opened the shop in this range. The same phone counted once.');
  ex('Views', 'Pages opened, counted every time one is opened.');
  ex('Where the visit came from', 'Taken from the first page the visitor opened: a typed address or saved link, a link on another site, or a tagged campaign link.');
  ex('What to do', 'The plain instruction: make more of this size, or it is sold out and was selling.');
  ex('Reason', 'Exactly what was typed on the order when it was cancelled or refunded, including whether the shirt came back.');

  function wire() {
    var root = document.getElementById('tga');
    if (!root) return;
    root.querySelectorAll('[data-tga-pre]').forEach(function (b) {
      b.onclick = function () { preset(b.getAttribute('data-tga-pre')); go(); };
    });
    var btnShow = document.getElementById('tgaShow');
    if (btnShow) btnShow.onclick = function () {
      var f = (document.getElementById('tgaF') || {}).value, t = (document.getElementById('tgaT') || {}).value;
      if (!f || !t) return;
      if (f > t) { var x = f; f = t; t = x; }
      R.f = f; R.t = t; R.preset = '';
      go();
    };
    function go() {
      if (BUSY) return;
      BUSY = true;
      var v = document.getElementById('v');
      var tab = v && v.dataset.tab;
      if (typeof window.show === 'function' && tab) { window.show(tab); setTimeout(function () { BUSY = false; }, 400); }
      else BUSY = false;
    }
    if (window.TGExplain && TGExplain.apply) {
      try { TGExplain.apply(root, L, D, null, false, TGExplain.LONG, {}); } catch (e) { }
    }
  }

  return { render: render, wire: wire, range: R, preset: preset };
})();
