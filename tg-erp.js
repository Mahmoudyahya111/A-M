/* TELEGANT - ERP tab for admin.html.
   One place to run the store from: overview, stock, buying and suppliers, cost and margin per
   product, what to make next, and fulfilment. Every number is computed from the store's own
   tables (orders, products, ledger, categories) - no sample data, no parallel system.

   Writes are small and additive:
   - product_sizes             (the stock of each size; products.stock is the total the database keeps)
   - site_settings 'erp_costs' (per-product unit cost + supplier, one JSON key)
   - ledger                    (recording a supplier purchase, the same table Accounting uses)

   TGERP.render() returns the tab HTML; TGERP.wire() attaches the listeners after admin.html
   inserts it into #v. */
window.TGERP = (function () {
  'use strict';

  var LK = 'tg_erp_lang', CK = 'erp_costs', TARGET_DAYS = 45, LOW_COVER = 14, HEAVY_COVER = 120;
  /* 1 while the store is not registered for VAT, 1 + the rate from the registration date. The cost
     he types includes VAT, and a registered store reclaims it, so the real cost of a shirt is the
     net figure. Set from the same setting the books use, never typed twice. */
  var VATF = 1, VATREG = false;
  var ST = ['new', 'obtaining material', 'cutting', 'assembling', 'adding product photo', 'ready for pickup',
    'on the way to manufacturer', 'picked up', 'on the way to customer', 'arrived at customer', 'delivered'];
  var S = { raw: null, a: null, sub: 'overview', err: null };

  function db() { return window.TG && window.TG.sb; }

  /* ---------------- language ---------------- */
  var D = {
    en: {
      tab_overview: 'Overview', tab_stock: 'Stock', tab_buy: 'Buying', tab_margin: 'Costs & margin',
      tab_make: 'What to make', tab_flow: 'Fulfilment',
      period: 'Last 30 days', none: 'Nothing here.', save: 'Save', saved: 'Saved', retry: 'Try again',
      product: 'Product', orders: 'Orders', units: 'Units', value: 'Value', date: 'Date', supplier: 'Supplier',
      category: 'Category', description: 'Description', amount: 'Amount', price: 'Price', cost: 'Unit cost',
      margin: 'Margin', share: 'Share', status: 'Status', days: 'days', today: 'today',
      k_revenue: 'Revenue (delivered, 30 days)', k_units: 'Units sold (30 days)', k_aov: 'Average order value',
      none30: 'No orders were delivered in the last 30 days, so the 30-day sales figures here are zero because nothing sold in that window, not because they failed to load.',
      k_open: 'Orders in progress', k_collect: 'Cash to collect', k_stockval: 'Stock value at cost',
      k_stockunits: 'Units in stock', k_gm: 'Gross margin, real (90 days)',
      margin_vs_profit: 'Margin here is the price minus the unit cost of one piece, not the profit of a period. Accounting answers the other question - money in and out over two dates - so the two numbers beside each other are not the same measure.',
      attention: 'Needs attention', a_late: 'Orders past their delivery date',
      a_await: 'Orders awaiting payment confirmation', a_out: 'Products out of stock that sold recently',
      a_low: 'Products with under 14 days of cover', a_nocost: 'Products with no unit cost set',
      a_nosupp: 'Purchases recorded without a supplier', all_good: 'Nothing needs attention right now.',
      top_sellers: 'Best sellers (30 days)',
      h_product: 'Product', h_units: 'Units', h_revenue: 'Revenue', h_stock: 'Stock', h_sold30: 'Sold 30 days',
      h_sold90: 'Sold 90 days', h_perday: 'Per day', h_cover: 'Days of cover', h_status: 'Status',
      h_orders: 'Orders', h_value: 'Value', h_amount: 'Amount', n_products: 'Products',
      h_stockval: 'Stock value (cost)', h_size: 'Size', h_share: 'Share', size_mix: 'Size mix (90 days)',
      st_out: 'Out', st_low: 'Low', st_ok: 'OK', st_heavy: 'Overstocked',
      stock_note: 'Stock is counted per size, one number for each size of each product; the product total is the six added up. Days of cover = stock divided by the average daily sales of the last 90 days.',
      h_sizes: 'Stock by size', h_total: 'Total', out_sizes: 'Out:', size_sheet: 'Stock by size', k_open_btn: 'Open', k_close_btn: 'Close',
      k_purch30: 'Purchases (30 days)', k_purch90: 'Purchases (90 days)', k_suppliers: 'Suppliers',
      k_costunit: 'Material cost per unit sold (90 days)', sup_table: 'Suppliers',
      sup_name: 'Supplier', sup_count: 'Purchases', sup_amount: 'Amount', sup_last: 'Last purchase',
      sup_share: 'Share of spend', recent: 'Recent purchases', add_purchase: 'Record a purchase',
      exp_table: 'Expenses by category (90 days)', h_kind: 'Type',
      k_costs_set: 'Products with a cost set', k_avg_margin: 'Average margin', k_best: 'Best margin',
      k_worst: 'Lowest margin', h_price: 'Price', h_unitcost: 'Unit cost', h_margin: 'Margin',
      h_marginpct: 'Margin %', h_supplier: 'Supplier', no_cost: 'not set',
      margin_note: 'Unit cost is what the supplier charges for one shirt, net of VAT when the store is registered. Margin is the price minus that cost. Leave it empty and the product is listed as having no cost.',
      real_check: 'Cross-check against the books (90 days)', real_rev: 'Revenue (delivered)',
      real_mat: 'Material purchases', real_gm: 'Gross margin', real_cpu: 'Cost per unit sold',
      real_ip: 'InstaPay fees covered', real_sales: 'Sales before those fees',
      book_stock: 'Stock value in the books', book_diff: 'Difference against the shelf',
      book_note: 'Read from the books, not typed here: the stock account in Money > Books. The difference is stock the books have not seen yet - usually a purchase not recorded, or a product with no unit cost.',
      k_ipfee: 'InstaPay fees covered (30 days)', of_revenue: 'of revenue',
      ip_note: 'InstaPay orders have the transfer fee covered: 0.1% of the order, capped at 20 EGP. It is a payment cost, not a promotion. Revenue here is the money that actually arrived, so the fee is already out of it and is not subtracted again.',
      real_note: 'Straight from orders and the ledger, so these are true even for products with no cost set.',
      make_note: 'Rule: make enough to cover 45 days of sales at the last 90 days pace, less what is in stock.',
      h_topsize: 'Top size', h_reco: 'Recommendation', h_suggest: 'Units to make', h_soldweek: 'Per week',
      reco_more: 'Make more', reco_hold: 'Hold', reco_stop: 'Not selling', reco_ok: 'Enough',
      h_oldest: 'Oldest (days)', overdue: 'Late orders', h_customer: 'Customer', h_due: 'Deliver by',
      h_late: 'Days late', awaiting: 'Awaiting payment confirmation', h_ref: 'Transfer reference',
      k_avgdays: 'Average days to deliver (90 days)', k_delivered: 'Delivered (30 days)',
      k_cancelled: 'Cancelled (30 days)', k_refunddue: 'Refunds due',
      err_title: 'Could not load the data', err_note: 'This tab reads the store database. If this keeps failing, the database may be paused or unreachable.',
      exp_title: 'ERP Report', loading: 'Loading...'
    },
    ar: {
      tab_overview: 'نظرة عامة', tab_stock: 'المخزون', tab_buy: 'المشتريات', tab_margin: 'التكلفة والهامش',
      tab_make: 'ماذا ننتج', tab_flow: 'التنفيذ',
      period: 'آخر 30 يوماً', none: 'لا يوجد.', save: 'حفظ', saved: 'تم الحفظ', retry: 'حاول مرة أخرى',
      product: 'المنتج', orders: 'الطلبات', units: 'الوحدات', value: 'القيمة', date: 'التاريخ', supplier: 'المورد',
      category: 'الفئة', description: 'الوصف', amount: 'المبلغ', price: 'السعر', cost: 'تكلفة الوحدة',
      margin: 'الهامش', share: 'الحصة', status: 'الحالة', days: 'يوم', today: 'اليوم',
      k_revenue: 'الإيرادات (مُسلَّمة، 30 يوماً)', k_units: 'الوحدات المباعة (30 يوماً)', k_aov: 'متوسط قيمة الطلب',
      none30: 'مفيش طلبات اتسلّمت في آخر 30 يوم، فأرقام البيع لآخر 30 يوم صفر لأن مفيش بيع في الفترة دي، مش لأن الأرقام ما وصلتش.',
      k_open: 'طلبات قيد التنفيذ', k_collect: 'نقد للتحصيل', k_stockval: 'قيمة المخزون بالتكلفة',
      k_stockunits: 'وحدات بالمخزون', k_gm: 'هامش الربح الإجمالي الفعلي (90 يوماً)',
      margin_vs_profit: 'الهامش هنا هو سعر البيع ناقص تكلفة القطعة الواحدة، مش ربح فترة. الحسابات بتجاوب على السؤال التاني - فلوس داخلة وخارجة بين تاريخين - فالرقمين اللي جنب بعض مش نفس المقياس.',
      attention: 'يحتاج انتباهك', a_late: 'طلبات تجاوزت تاريخ التسليم',
      a_await: 'طلبات بانتظار تأكيد الدفع', a_out: 'منتجات نفدت وبِيعت مؤخراً',
      a_low: 'منتجات تغطيتها أقل من 14 يوماً', a_nocost: 'منتجات بلا تكلفة وحدة',
      a_nosupp: 'مشتريات بدون مورد', all_good: 'لا شيء يحتاج انتباهك الآن.',
      top_sellers: 'الأكثر مبيعاً (30 يوماً)',
      h_product: 'المنتج', h_units: 'الوحدات', h_revenue: 'الإيرادات', h_stock: 'المخزون', h_sold30: 'مبيع 30 يوماً',
      h_sold90: 'مبيع 90 يوماً', h_perday: 'يومياً', h_cover: 'أيام التغطية', h_status: 'الحالة',
      h_orders: 'الطلبات', h_value: 'القيمة', h_amount: 'المبلغ', n_products: 'المنتجات',
      h_stockval: 'قيمة المخزون (بالتكلفة)', h_size: 'المقاس', h_share: 'الحصة', size_mix: 'توزيع المقاسات (90 يوماً)',
      st_out: 'نفد', st_low: 'منخفض', st_ok: 'جيد', st_heavy: 'مخزون زائد',
      stock_note: 'المخزون محسوب لكل مقاس: رقم لكل مقاس من مقاسات كل منتج، وإجمالي المنتج هو مجموع الستة. أيام التغطية = المخزون مقسوماً على متوسط المبيعات اليومية لآخر 90 يوماً.',
      h_sizes: 'المخزون بالمقاس', h_total: 'الإجمالي', out_sizes: 'نفد:', size_sheet: 'المخزون بالمقاس', k_open_btn: 'افتح', k_close_btn: 'إغلاق',
      k_purch30: 'المشتريات (30 يوماً)', k_purch90: 'المشتريات (90 يوماً)', k_suppliers: 'الموردون',
      k_costunit: 'تكلفة المواد لكل وحدة مباعة (90 يوماً)', sup_table: 'الموردون',
      sup_name: 'المورد', sup_count: 'عدد المشتريات', sup_amount: 'المبلغ', sup_last: 'آخر شراء',
      sup_share: 'حصة الإنفاق', recent: 'أحدث المشتريات', add_purchase: 'تسجيل مشترى',
      exp_table: 'المصروفات حسب الفئة (90 يوماً)', h_kind: 'النوع',
      k_costs_set: 'منتجات لها تكلفة', k_avg_margin: 'متوسط الهامش', k_best: 'أفضل هامش',
      k_worst: 'أقل هامش', h_price: 'السعر', h_unitcost: 'تكلفة الوحدة', h_margin: 'الهامش',
      h_marginpct: 'نسبة الهامش', h_supplier: 'المورد', no_cost: 'غير محددة',
      margin_note: 'تكلفة الوحدة هي ما يحسبه المورد للقميص الواحد. الهامش = السعر ناقص التكلفة. اتركها فارغة ليظهر المنتج بلا تكلفة.',
      real_check: 'مطابقة مع الدفاتر (90 يوماً)', real_rev: 'الإيرادات (مُسلَّمة)',
      real_mat: 'مشتريات المواد', real_gm: 'هامش الربح الإجمالي', real_cpu: 'التكلفة لكل وحدة مباعة',
      real_ip: 'رسوم إنستاباي التي تحملناها', real_sales: 'المبيعات قبل هذه الرسوم',
      book_stock: 'قيمة المخزون في الدفاتر', book_diff: 'الفرق عن الرف',
      book_note: 'مقروءة من الدفاتر لا مكتوبة هنا: حساب المخزون في المال ← الدفاتر. والفرق هو مخزون لم تراه الدفاتر بعد، وغالباً شراء لم يُسجَّل أو منتج بلا تكلفة.',
      k_ipfee: 'رسوم إنستاباي التي تحملناها (30 يوماً)', of_revenue: 'من الإيرادات',
      ip_note: 'طلبات إنستاباي نتحمل عنها رسوم التحويل: ٠٫١٪ من الطلب بحد أقصى ٢٠ جنيهاً. هي تكلفة تحصيل وليست خصماً تجارياً. الإيرادات هنا هي المبلغ الذي وصل فعلاً، فالرسوم مخصومة منها بالفعل ولا تُخصم مرة أخرى.',
      real_note: 'مأخوذة مباشرة من الطلبات والدفاتر، فهي صحيحة حتى للمنتجات التي بلا تكلفة محددة.',
      make_note: 'القاعدة: أنتج ما يغطي 45 يوماً من المبيعات بوتيرة آخر 90 يوماً، ناقص المخزون.',
      h_topsize: 'المقاس الأكثر مبيعاً', h_reco: 'التوصية', h_suggest: 'وحدات للتصنيع', h_soldweek: 'أسبوعياً',
      reco_more: 'زد الإنتاج', reco_hold: 'أوقف مؤقتاً', reco_stop: 'لا يُباع', reco_ok: 'كافٍ',
      h_oldest: 'الأقدم (أيام)', overdue: 'طلبات متأخرة', h_customer: 'العميل', h_due: 'التسليم بحلول',
      h_late: 'أيام التأخير', awaiting: 'بانتظار تأكيد الدفع', h_ref: 'مرجع التحويل',
      k_avgdays: 'متوسط أيام التسليم (90 يوماً)', k_delivered: 'مُسلَّم (30 يوماً)',
      k_cancelled: 'ملغى (30 يوماً)', k_refunddue: 'مبالغ مستردة مستحقة',
      err_title: 'تعذر تحميل البيانات', err_note: 'هذه الصفحة تقرأ قاعدة بيانات المتجر. إذا استمر الخطأ فقد تكون قاعدة البيانات متوقفة أو غير متاحة.',
      exp_title: 'تقرير الإدارة', loading: 'جارٍ التحميل'
    }
  };
  function lang() { try { var v = localStorage.getItem(LK); if (v === 'ar' || v === 'en') return v; return localStorage.getItem('tg_adm_lang') === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; } }
  function t(k) { var d = D[lang()]; return (d && d[k] != null) ? d[k] : (D.en[k] != null ? D.en[k] : k); }
  function cur() { return lang() === 'ar' ? 'ج.م' : 'EGP'; }

  /* ---------------- helpers ---------------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fm(n) { return Number(n || 0).toLocaleString('en-EG', { maximumFractionDigits: 0 }); }
  function money(n) { return n == null || !isFinite(n) ? '-' : fm(n) + ' ' + cur(); }
  /* keeps the piasters: the InstaPay fee is a fraction of a pound per order */
  function money2(n) { if (n == null || !isFinite(n)) return '-'; var v = Math.round(n * 100) / 100; return v.toLocaleString('en-EG', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }) + ' ' + cur(); }
  function pct(x) { return x == null || !isFinite(x) ? '-' : (x * 100).toFixed(1) + '%'; }
  function n1(x) { return x == null || !isFinite(x) ? '-' : (Math.round(x * 10) / 10).toString(); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return iso(d); }
  function dayDiff(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }
  function nk(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  var SZ = ['s', 'm', 'l', 'xl', 'xxl', 'xxxl'];            // the sizes every product is stocked in
  function szLabel(k) { return k.toUpperCase(); }
  function itemsOf(o) { return Array.isArray(o.items) ? o.items : []; }
  function when(o) { return String(o.delivered_at || o.created_at || '').slice(0, 10); }
  function sumBy(a, k) { return (a || []).reduce(function (s, r) { return s + Number(r[k] || 0); }, 0); }
  function effPrice(p) {
    var sp = Number(p.sale_price), pr = Number(p.price) || 0, today = iso(new Date());
    if (sp > 0 && (!p.offer_ends_at || String(p.offer_ends_at) >= today)) return sp;
    return pr;
  }
  function costOf(p, costs) {
    var c = costs && costs[String(p.id)]; var v = c && Number(c.c);
    if (!(v > 0)) return null;
    /* net of VAT when the store is registered: that is the real cost of the shirt */
    return VATF > 1 ? Math.round(v / VATF * 100) / 100 : v;
  }

  /* ---------------- data ---------------- */
  async function all(tbl) {
    var out = [], i = 0;
    for (;;) {
      var r = await db().from(tbl).select('*').order('id').range(i, i + 999);
      if (r.error) throw r.error;
      var d = r.data || [];
      out = out.concat(d);
      if (d.length < 1000) return out;
      i += 1000;
    }
  }
  /* one row per product and size: {product_id: {s: 3, m: 0, ...}} */
  async function sizeRows() {
    var r = await db().from('product_sizes').select('product_id,size,stock');
    if (r.error) throw r.error;
    var by = {};
    (r.data || []).forEach(function (x) { (by[x.product_id] = by[x.product_id] || {})[x.size] = Number(x.stock) || 0; });
    return by;
  }
  async function load() {
    S.err = null;
    try {
      var r = await Promise.all([all('orders'), all('products'), all('ledger'), all('categories'), sizeRows()]);
      var cs = await db().from('site_settings').select('value').eq('key', CK).maybeSingle();
      try {
        var bc = await db().from('site_settings').select('value').eq('key', 'books_cfg').maybeSingle();
        var b = (bc && bc.data && bc.data.value) || {};
        var from = b.vat_from || '';
        VATREG = !!from && String(from) <= new Date().toISOString().slice(0, 10);
        VATF = VATREG ? (1 + (Number(b.vat_rate) || 14) / 100) : 1;
      } catch (e) { VATF = 1; VATREG = false; }
      /* a deleted order is not part of any ERP figure: revenue, stock, what to make, fulfilment */
      S.raw = { orders: (r[0] || []).filter(function (o) { return !o.deleted_at; }), products: r[1], ledger: r[2], cats: r[3], sizes: r[4] || {}, costs: (cs.data && cs.data.value) || {} };
      S.a = analyse(S.raw);
    } catch (e) {
      S.raw = null; S.a = null; S.err = (e && e.message) || String(e);
    }
  }

  /* ---------------- analysis ---------------- */
  function analyse(raw) {
    var today = iso(new Date()), d30 = daysAgo(29), d90 = daysAgo(89);
    var orders = raw.orders || [], products = raw.products || [], led = raw.ledger || [], costs = raw.costs || {};
    var live = products.filter(function (p) { return !p.archived; });
    var inR = function (k, from) { return k >= from && k <= today; };
    var deliv = orders.filter(function (o) { return o.status === 'delivered'; });
    var del30 = deliv.filter(function (o) { return inR(when(o), d30); });
    var del90 = deliv.filter(function (o) { return inR(when(o), d90); });
    var open = orders.filter(function (o) { return o.status !== 'delivered' && o.status !== 'cancelled'; });

    function agg(list) {
      var m = {};
      list.forEach(function (o) {
        itemsOf(o).forEach(function (x) {
          var k = nk(x.name || x.color) || 'item', q = Number(x.qty) || 1, pr = Number(x.price) || 0;
          var a = m[k] = m[k] || { name: x.name || x.color || '-', u: 0, r: 0, sizes: {}, colors: {} };
          a.u += q; a.r += q * pr;
          if (x.size) a.sizes[x.size] = (a.sizes[x.size] || 0) + q;
          if (x.color) a.colors[x.color] = (a.colors[x.color] || 0) + q;
        });
      });
      return m;
    }
    var s30 = agg(del30), s90 = agg(del90);

    var byName = {};
    products.forEach(function (p) {
      if (p.name_en) byName[nk(p.name_en)] = p;
      if (p.name_ar) byName[nk(p.name_ar)] = p;
    });

    var rows = live.map(function (p) {
      var k = nk(p.name_en), a30 = s30[k] || { u: 0, r: 0, sizes: {} }, a90 = s90[k] || { u: 0, r: 0, sizes: {} };
      var stock = Number(p.stock) || 0, vel = a90.u / 90, cover = vel > 0 ? stock / vel : null;
      var price = effPrice(p), cost = costOf(p, costs);
      var top = Object.keys(a90.sizes).sort(function (x, y) { return a90.sizes[y] - a90.sizes[x]; })[0] || '';
      var st = stock <= 0 ? 'out' : (cover == null ? (stock <= 3 ? 'low' : 'ok') : (cover < LOW_COVER ? 'low' : (cover > HEAVY_COVER ? 'heavy' : 'ok')));
      var need = vel > 0 ? Math.max(0, Math.ceil(vel * TARGET_DAYS - stock)) : 0;
      var reco = a90.u === 0 ? (stock > 0 ? 'stop' : 'stop') : (cover != null && cover < 21 ? 'more' : (cover != null && cover > HEAVY_COVER ? 'hold' : 'ok'));
      return {
        p: p, id: p.id, name: p.name_en || p.name_ar || ('#' + p.id), stock: stock, u30: a30.u, u90: a90.u,
        sizes: (raw.sizes && raw.sizes[p.id]) || null,
        sizeOut: (raw.sizes && raw.sizes[p.id]) ? SZ.filter(function (k) { return ((raw.sizes[p.id][k] || 0) <= 0); }) : [],
        r30: a30.r, r90: a90.r, vel: vel, cover: cover, price: price, cost: cost, top: top, st: st, need: need, reco: reco,
        cat: p.category_id, costVal: cost != null ? cost * stock : null
      };
    });

    /* items sold that match no product row (renamed or deleted product) */
    var orphan = Object.keys(s90).filter(function (k) { return !byName[k]; })
      .map(function (k) { return { name: s90[k].name, u: s90[k].u, r: s90[k].r }; })
      .sort(function (a, b) { return b.u - a.u; });

    /* stock by category */
    var catName = {};
    (raw.cats || []).forEach(function (c) { catName[String(c.id)] = c.name_en || c.name_ar || ('#' + c.id); });
    var byCat = {};
    rows.forEach(function (r) {
      var k = catName[String(r.cat)] || '—';
      var c = byCat[k] = byCat[k] || { name: k, n: 0, u: 0, v: 0, missing: 0 };
      c.n++; c.u += r.stock;
      if (r.costVal == null) c.missing++; else c.v += r.costVal;
    });
    var catRows = Object.keys(byCat).map(function (k) { return byCat[k]; }).sort(function (x, y) { return y.u - x.u; });

    var sizes = {};
    Object.keys(s90).forEach(function (k) { Object.keys(s90[k].sizes).forEach(function (sz) { sizes[sz] = (sizes[sz] || 0) + s90[k].sizes[sz]; }); });
    var sizeRows = Object.keys(sizes).sort(function (a, b) { return sizes[b] - sizes[a]; });
    var sizeTotal = sizeRows.reduce(function (s, k) { return s + sizes[k]; }, 0);

    /* purchasing */
    var pur = led.filter(function (l) { return l.kind === 'purchase'; });
    var pur30 = pur.filter(function (l) { return inR(String(l.entry_date).slice(0, 10), d30); });
    var pur90 = pur.filter(function (l) { return inR(String(l.entry_date).slice(0, 10), d90); });
    var exp90 = led.filter(function (l) { return l.kind === 'expense' && inR(String(l.entry_date).slice(0, 10), d90); });
    var sup = {};
    pur.forEach(function (l) {
      var k = (l.supplier || '').trim() || '—';
      var s = sup[k] = sup[k] || { name: k, n: 0, a: 0, last: '' };
      s.n++; s.a += Number(l.amount) || 0;
      var d = String(l.entry_date || '').slice(0, 10);
      if (d > s.last) s.last = d;
    });
    var supRows = Object.keys(sup).map(function (k) { return sup[k]; }).sort(function (a, b) { return b.a - a.a; });
    var supTotal = supRows.reduce(function (s, r) { return s + r.a; }, 0);
    var expCat = {};
    exp90.forEach(function (l) { var k = (l.category || '—'); expCat[k] = (expCat[k] || 0) + (Number(l.amount) || 0); });

    /* fulfilment */
    var pipe = {};
    open.forEach(function (o) {
      var k = o.status || 'new';
      var p = pipe[k] = pipe[k] || { k: k, n: 0, u: 0, v: 0, oldest: null };
      p.n++; p.u += itemsOf(o).reduce(function (s, x) { return s + (Number(x.qty) || 1); }, 0);
      p.v += Number(o.total) || 0;
      var d = String(o.created_at || '').slice(0, 10), age = d ? dayDiff(d, today) : 0;
      if (p.oldest == null || age > p.oldest) p.oldest = age;
    });
    var pipeRows = ST.filter(function (s) { return pipe[s]; }).map(function (s) { return pipe[s]; })
      .concat(Object.keys(pipe).filter(function (k) { return ST.indexOf(k) < 0; }).map(function (k) { return pipe[k]; }));
    var late = open.filter(function (o) { return o.delivery_date && String(o.delivery_date).slice(0, 10) < today; })
      .sort(function (a, b) { return String(a.delivery_date).localeCompare(String(b.delivery_date)); });
    var awaiting = open.filter(function (o) { return o.payment_status === 'awaiting'; });

    var dd = del90.filter(function (o) { return o.delivered_at; })
      .map(function (o) { return (new Date(o.delivered_at) - new Date(o.created_at)) / 864e5; });
    var cancelled30 = orders.filter(function (o) { return o.status === 'cancelled' && o.cancelled_at && inR(String(o.cancelled_at).slice(0, 10), d30); });
    var refundDue = orders.filter(function (o) { return o.refund_status === 'due'; });

    var rev30 = sumBy(del30, 'total'), rev90 = sumBy(del90, 'total'), u30 = del30.reduce(function (s, o) { return s + itemsOf(o).reduce(function (x, i) { return x + (Number(i.qty) || 1); }, 0); }, 0);
    /* the InstaPay transfer fee the store covered. A payment cost, kept apart from discount codes.
       rev30 / rev90 are money actually received, so the fee is already out of them: report it, never subtract it twice. */
    var ipf30 = sumBy(del30, 'instapay_fee_discount'), ipf90 = sumBy(del90, 'instapay_fee_discount');
    var mat90 = sumBy(pur90, 'amount');
    var stockUnits = rows.reduce(function (s, r) { return s + r.stock; }, 0);
    var withCost = rows.filter(function (r) { return r.cost != null; });
    var stockCost = withCost.length ? withCost.reduce(function (s, r) { return s + (r.costVal || 0); }, 0) : null;
    var margins = withCost.map(function (r) { return r.price > 0 ? (r.price - r.cost) / r.price : null; }).filter(function (x) { return x != null; });
    var avgMargin = margins.length ? margins.reduce(function (a, b) { return a + b; }, 0) / margins.length : null;
    var best = withCost.slice().sort(function (a, b) { return (b.price - b.cost) / (b.price || 1) - (a.price - a.cost) / (a.price || 1); })[0] || null;
    var worst = withCost.slice().sort(function (a, b) { return (a.price - a.cost) / (a.price || 1) - (b.price - b.cost) / (b.price || 1); })[0] || null;

    return {
      today: today, d30: d30, d90: d90, rows: rows, orphan: orphan, sizeRows: sizeRows, sizes: sizes, sizeTotal: sizeTotal, catRows: catRows,
      del30: del30.length, del90: del90.length, u30: u30, rev30: rev30, rev90: rev90, aov30: del30.length ? rev30 / del30.length : null,
      ipf30: ipf30, ipf90: ipf90, sales30: rev30 + ipf30, sales90: rev90 + ipf90,
      openCount: open.length, openValue: sumBy(open, 'total'),
      collect: open.filter(function (o) { return o.payment_status !== 'received'; }).reduce(function (s, o) { return s + Number(o.total || 0); }, 0),
      stockUnits: stockUnits, stockCost: stockCost, missingCost: rows.length - withCost.length,
      gm90: rev90 > 0 ? (rev90 - mat90) / rev90 : null, cpu90: u30 ? mat90 / u30 : null, mat90: mat90,
      pur30: sumBy(pur30, 'amount'), pur90: mat90, supRows: supRows, supTotal: supTotal, expCat: expCat,
      purList: pur.slice().sort(function (a, b) { return String(b.entry_date).localeCompare(String(a.entry_date)); }).slice(0, 50),
      noSupp: pur.filter(function (l) { return !String(l.supplier || '').trim(); }).length,
      pipeRows: pipeRows, late: late, awaiting: awaiting,
      avgDays: dd.length ? dd.reduce(function (a, b) { return a + b; }, 0) / dd.length : null,
      cancelled30: cancelled30.length, refundDue: refundDue.length,
      avgMargin: avgMargin, best: best, worst: worst, withCost: withCost.length
    };
  }

  /* ---------------- html helpers ---------------- */
  function card(inner) { return '<div class="card">' + inner + '</div>'; }
  function tbl(head, rows) {
    var h = '<tr>' + head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>';
    var b = rows.length ? rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('')
      : '<tr><td colspan="' + head.length + '">' + t('none') + '</td></tr>';
    return '<div class="card"><table>' + h + b + '</table></div>';
  }
  /* The same table with every cell carrying its column name, for the one table that becomes cards
     on a phone (the stock list). Each cell keeps its words in data-label and the card also draws
     them as real elements, so the Arabic pass reaches them. */
  function ktbl(head, rows) {
    var h = '<tr>' + head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>';
    var b = rows.length ? rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td data-label="' + esc(head[i] || '') + '">' + c + '</td>'; }).join('') + '</tr>'; }).join('')
      : '<tr><td colspan="' + head.length + '">' + t('none') + '</td></tr>';
    return '<div class="card"><table class="ktbl">' + h + b + '</table></div>';
  }
  function kpi(label, value, note) {
    return '<div class="card erp-kpi"><small>' + label + '</small><h3 style="margin:4px 0 0">' + value + '</h3>' +
      (note ? '<small>' + note + '</small>' : '') + '</div>';
  }
  function krow() { return '<div class="row erp-krow">' + Array.prototype.join.call(arguments, '') + '</div>'; }
  function note(s) { return '<p class="erp-note">' + s + '</p>'; }
  function stTag(st) {
    var c = st === 'out' ? '#c0392b' : st === 'low' ? '#c98a1b' : st === 'heavy' ? '#8e6bd0' : '#2e8b57';
    return '<span class="tag" style="border-color:' + c + ';color:' + c + '">' + t('st_' + st) + '</span>';
  }
  function recoTag(r) {
    var c = r === 'more' ? '#2e8b57' : r === 'hold' ? '#c98a1b' : r === 'stop' ? '#c0392b' : '#7a7a7a';
    return '<span class="tag" style="border-color:' + c + ';color:' + c + '">' + t('reco_' + r) + '</span>';
  }

  /* ---------------- sections ---------------- */
  function secOverview(a) {
    var att = [];
    if (a.late.length) att.push([t('a_late'), a.late.length, money(a.late.reduce(function (s, o) { return s + Number(o.total || 0); }, 0))]);
    if (a.awaiting.length) att.push([t('a_await'), a.awaiting.length, money(a.awaiting.reduce(function (s, o) { return s + Number(o.total || 0); }, 0))]);
    var outSold = a.rows.filter(function (r) { return r.st === 'out' && r.u30 > 0; });
    if (outSold.length) att.push([t('a_out'), outSold.length, esc(outSold.map(function (r) { return r.name; }).join(', '))]);
    var lowCover = a.rows.filter(function (r) { return r.st === 'low' && r.cover != null; });
    if (lowCover.length) att.push([t('a_low'), lowCover.length, esc(lowCover.map(function (r) { return r.name; }).join(', '))]);
    if (a.missingCost) att.push([t('a_nocost'), a.missingCost, '<a href="#" data-erp="sub:margin">' + t('tab_margin') + '</a>']);
    if (a.noSupp) att.push([t('a_nosupp'), a.noSupp, '']);

    var top = a.rows.slice().filter(function (r) { return r.u30 > 0; }).sort(function (x, y) { return y.u30 - x.u30; }).slice(0, 6);

    return (a.del30 ? '' : note(t('none30'))) + krow(
      kpi(t('k_revenue'), money(a.rev30), a.del30 + ' ' + t('orders').toLowerCase()),
      kpi(t('k_units'), fm(a.u30)),
      kpi(t('k_aov'), money(a.aov30)),
      kpi(t('k_open'), fm(a.openCount), money(a.openValue))
    ) + krow(
      kpi(t('k_collect'), money(a.collect)),
      kpi(t('k_stockval'), a.stockCost == null ? '-' : money(a.stockCost), a.missingCost ? a.missingCost + ' ' + t('no_cost') : ''),
      kpi(t('k_stockunits'), fm(a.stockUnits)),
      kpi(t('k_gm'), pct(a.gm90), t('real_mat') + ': ' + money(a.mat90))
    ) + krow(
      kpi(t('k_ipfee'), money2(a.ipf30), t('real_sales') + ': ' + money2(a.sales30)),
      kpi(t('real_ip') + ' (90)', money2(a.ipf90), a.rev90 ? pct(a.ipf90 / a.rev90) + ' ' + t('of_revenue') : '')
    ) + '<p style="font-size:12px;opacity:.78;margin:2px 0 14px">' + t('margin_vs_profit') + '</p>' + card('<h3>' + t('attention') + '</h3>' +
      (att.length ? '<table style="min-width:0">' + att.map(function (r) {
        return '<tr><td style="border:0;padding:6px 8px 6px 0;width:auto">' + r[0] + '</td><td style="border:0;padding:6px 8px;width:1%;white-space:nowrap"><b>' + r[1] + '</b></td><td style="border:0;padding:6px 0;font-size:12px;opacity:.8">' + r[2] + '</td></tr>';
      }).join('') + '</table>' : '<p>' + t('all_good') + '</p>')) +
      /* One card per product on a phone: each cell carries its column name, and the shared rule in
         admin.html draws the rows as cards below 560px. Above it this is the table it always was. */
      card('<h3>' + t('top_sellers') + '</h3><table class="tgc"><tr><th>' + t('h_product') + '</th><th>' + t('h_units') + '</th><th>' + t('h_revenue') + '</th></tr>' +
        (top.length ? top.map(function (r) { return '<tr><td data-label="' + esc(t('h_product')) + '">' + esc(r.name) + '</td><td data-label="' + esc(t('h_units')) + '">' + r.u30 + '</td><td data-label="' + esc(t('h_revenue')) + '">' + money(r.r30) + '</td></tr>'; }).join('') : '<tr><td colspan="3">' + t('none') + '</td></tr>') + '</table>');
  }

  /* six numbers, one per size, and the total worked out from them - the same shape the product
     editor writes, so a correction made here and one made there can never disagree */
  function sizeCell(r) {
    var cells = SZ.map(function (k) {
      var v = r.sizes && r.sizes[k] != null ? r.sizes[k] : '';
      return '<label style="text-align:center;font-size:10px;opacity:.8">' + szLabel(k) +
        '<br><input data-sz="' + r.id + '" data-szk="' + k + '" type="number" min="0" inputmode="numeric" value="' + esc(v) + '" style="width:40px;text-align:center;padding:4px 2px">' +
        '</label>';
    }).join('');
    return '<div style="display:grid;grid-template-columns:repeat(3,auto);gap:2px 8px;width:max-content">' + cells + '</div>' +
      '<div style="font-size:11px;opacity:.8;margin-top:4px;white-space:nowrap">' + t('h_total') + ' <b data-sztotal="' + r.id + '">' + fm(r.stock) + '</b> ' +
      '<button class="b" data-erp="sizes:' + r.id + '">' + t('save') + '</button></div>';
  }
  function secStock(a) {
    var rows = a.rows.slice().sort(function (x, y) { return (x.cover == null ? 99999 : x.cover) - (y.cover == null ? 99999 : y.cover); }).map(function (r) {
      var out = r.sizeOut && r.sizeOut.length && r.sizeOut.length < SZ.length
        ? '<div style="font-size:11px;opacity:.75;margin-top:2px">' + t('out_sizes') + ' ' + r.sizeOut.map(szLabel).join(' ') + '</div>' : '';
      /* On a phone this row is a card in the same frame as the order cards: the product on one
         line with its stock status at the far end of it, then how many pieces are in the shop and
         how many days that covers, then Open. Behind Open: the six size boxes with their total and
         Save, what sold in 30 and 90 days, the daily rate, the stock value and the sizes that ran
         out - the detail he works from when he decides what to make. Above 560px every wrapper is
         display:contents and the Open button does not exist. */
      return ['<span class="k-name"><b>' + esc(r.name) + '</b></span>' + (out ? '<span class="k-d">' + out + '</span>' : '') +
          '<span class="k-acts"><button class="b k-open" type="button" data-erp="kopen:' + r.id + '" aria-expanded="false">' + t('k_open_btn') + '</button></span>',
        '<span class="k-units"><span class="k-n">' + fm(r.stock) + '</span><span class="k-l">' + t('h_stock') + '</span></span><span class="k-d">' + sizeCell(r) + '</span>',
        '<span class="k-d"><span class="k-l">' + t('h_sold30') + '</span><span class="k-v">' + r.u30 + '</span></span>',
        '<span class="k-d"><span class="k-l">' + t('h_sold90') + '</span><span class="k-v">' + r.u90 + '</span></span>',
        '<span class="k-d"><span class="k-l">' + t('h_perday') + '</span><span class="k-v">' + n1(r.vel) + '</span></span>',
        '<span class="k-cover"><span class="k-n">' + (r.cover == null ? '-' : fm(r.cover)) + '</span><span class="k-l">' + t('h_cover') + '</span></span>',
        '<span class="k-pill">' + stTag(r.st) + '</span>',
        '<span class="k-d"><span class="k-l">' + t('h_stockval') + '</span><span class="k-v">' + (r.costVal == null ? '-' : money(r.costVal)) + '</span></span>'];
    });
    var sizeRows = a.sizeRows.map(function (s) { return [esc(s), a.sizes[s], pct(a.sizeTotal ? a.sizes[s] / a.sizeTotal : null)]; });
    var catRows = a.catRows.map(function (c) { return [esc(c.name), c.n, fm(c.u), (c.v ? money(c.v) : '-') + (c.missing ? ' <small>(' + c.missing + ' ' + t('no_cost') + ')</small>' : '')]; });
    var orphan = a.orphan.map(function (o) { return [esc(o.name), o.u, money(o.r)]; });
    return ktbl([t('h_product'), t('h_stock'), t('h_sold30'), t('h_sold90'), t('h_perday'), t('h_cover'), t('h_status'), t('h_stockval')], rows) +
      tbl([t('h_size'), t('h_units'), t('h_share')], sizeRows) +
      tbl([t('category'), t('n_products'), t('h_units'), t('h_stockval')], catRows) +
      (orphan.length ? tbl([t('h_product'), t('h_units'), t('h_revenue')], orphan) : '') +
      note(t('stock_note'));
  }

  function secBuy(a) {
    var supRows = a.supRows.map(function (s) {
      return [esc(s.name), s.n, money(s.a), esc(s.last), pct(a.supTotal ? s.a / a.supTotal : null)];
    });
    var rec = a.purList.map(function (l) {
      return [esc(String(l.entry_date || '').slice(0, 10)), esc(l.supplier || '—'), esc(l.category || '—'), esc(l.description || ''), money(l.amount)];
    });
    var exps = Object.keys(a.expCat).map(function (k) { return { k: k, v: a.expCat[k] }; })
      .sort(function (x, y) { return y.v - x.v; }).map(function (e) { return [esc(e.k), money(e.v)]; });
    var today = iso(new Date());
    return krow(
      kpi(t('k_purch30'), money(a.pur30)),
      kpi(t('k_purch90'), money(a.pur90)),
      kpi(t('k_suppliers'), a.supRows.length),
      kpi(t('k_costunit'), money(a.cpu90))
    ) + card('<h3>' + t('add_purchase') + '</h3><div class="row">' +
      TGDate.html({id:'erpDate',value:today}) +
      '<input id="erpSup" placeholder="' + t('supplier') + '">' +
      '<input id="erpCat" placeholder="' + t('category') + '">' +
      '<input id="erpDesc" placeholder="' + t('description') + '">' +
      '<input id="erpAmt" type="number" min="0" placeholder="' + t('amount') + '">' +
      '<button class="b p" data-erp="purchase">' + t('save') + '</button></div></div>') +
      card('<h3>' + t('sup_table') + '</h3><table><tr><th>' + t('sup_name') + '</th><th>' + t('sup_count') + '</th><th>' + t('sup_amount') + '</th><th>' + t('sup_last') + '</th><th>' + t('sup_share') + '</th></tr>' +
        (supRows.length ? supRows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="5">' + t('none') + '</td></tr>') + '</table>') +
      tbl([t('date'), t('supplier'), t('category'), t('description'), t('amount')], rec) +
      tbl([t('category'), t('amount')], exps);
  }

  function secMargin(a) {
    var rows = a.rows.slice().sort(function (x, y) { return (y.price - (y.cost || 0)) - (x.price - (x.cost || 0)); }).map(function (r) {
      var m = r.cost == null ? null : r.price - r.cost, mp = r.cost == null || !r.price ? null : m / r.price;
      return ['<b>' + esc(r.name) + '</b>',
        money(r.price),
        '<input data-cost-in="' + r.id + '" type="number" min="0" value="' + (r.cost == null ? '' : r.cost) + '" placeholder="' + t('no_cost') + '" style="width:90px">',
        '<input data-cost-sup="' + r.id + '" value="' + esc((S.raw.costs[String(r.id)] || {}).s || '') + '" placeholder="' + t('supplier') + '" style="width:110px"> <button class="b" data-erp="cost:' + r.id + '">' + t('save') + '</button>',
        m == null ? '-' : money(m), mp == null ? '-' : pct(mp)];
    });
    return krow(
      kpi(t('k_costs_set'), a.withCost + ' / ' + a.rows.length),
      kpi(t('k_avg_margin'), pct(a.avgMargin)),
      kpi(t('k_best'), a.best ? esc(a.best.name) + ' · ' + pct((a.best.price - a.best.cost) / (a.best.price || 1)) : '-'),
      kpi(t('k_worst'), a.worst ? esc(a.worst.name) + ' · ' + pct((a.worst.price - a.worst.cost) / (a.worst.price || 1)) : '-')
    ) + tbl([t('h_product'), t('h_price'), t('h_unitcost'), t('h_supplier'), t('h_margin'), t('h_marginpct')], rows) +
      note(t('margin_note')) +
      card('<h3>' + t('real_check') + '</h3><table style="min-width:0">' +
        '<tr><td style="border:0">' + t('real_rev') + '</td><td style="border:0"><b>' + money(a.rev90) + '</b></td></tr>' +
        '<tr><td style="border:0">' + t('real_mat') + '</td><td style="border:0"><b>' + money(a.mat90) + '</b></td></tr>' +
        '<tr><td style="border:0">' + t('real_gm') + '</td><td style="border:0"><b>' + pct(a.gm90) + '</b></td></tr>' +
        '<tr><td style="border:0">' + t('real_cpu') + '</td><td style="border:0"><b>' + money(a.cpu90) + '</b></td></tr>' +
        '<tr><td style="border:0">' + t('real_ip') + '</td><td style="border:0"><b>' + money2(a.ipf90) + '</b></td></tr>' +
        '<tr><td style="border:0">' + t('real_sales') + '</td><td style="border:0"><b>' + money2(a.sales90) + '</b></td></tr>' +
        '<tr><td style="border:0">' + t('book_stock') + '</td><td style="border:0" id="erpBookStock">-</td></tr>' +
        '<tr><td style="border:0">' + t('book_diff') + '</td><td style="border:0" id="erpBookDiff">-</td></tr></table>' + note(t('real_note')) + note(t('ip_note')) + note(t('book_note')));
  }

  function secMake(a) {
    var rows = a.rows.slice().sort(function (x, y) { return y.vel - x.vel; }).map(function (r) {
      return ['<b>' + esc(r.name) + '</b>', r.u30, n1(r.vel * 7), fm(r.stock), r.cover == null ? '-' : fm(r.cover),
        esc(r.top || '-'), recoTag(r.reco), r.need ? '<b>' + fm(r.need) + '</b>' : '-'];
    });
    return tbl([t('h_product'), t('h_sold30'), t('h_soldweek'), t('h_stock'), t('h_cover'), t('h_topsize'), t('h_reco'), t('h_suggest')], rows) +
      note(t('make_note'));
  }

  function secFlow(a) {
    var pipe = a.pipeRows.map(function (p) { return [esc(p.k), p.n, p.u, money(p.v), p.oldest == null ? '-' : p.oldest]; });    var late = a.late.map(function (o) {
      var lateDays = dayDiff(String(o.delivery_date).slice(0, 10), a.today);
      return ['<b>' + esc(o.order_number || o.id) + '</b>', esc(o.customer_name || ''), esc(String(o.delivery_date).slice(0, 10)),
        '<b style="color:#c0392b">' + lateDays + '</b>', esc(o.status || ''), money(o.total)];
    });
    var aw = a.awaiting.map(function (o) { return ['<b>' + esc(o.order_number || o.id) + '</b>', esc(o.customer_name || ''), money(o.total), esc(o.payment_ref || '-')]; });
    return krow(
      kpi(t('k_avgdays'), a.avgDays == null ? '-' : n1(a.avgDays)),
      kpi(t('k_delivered'), fm(a.del30)),
      kpi(t('k_cancelled'), fm(a.cancelled30)),
      kpi(t('k_refunddue'), fm(a.refundDue))
    ) + tbl([t('status'), t('h_orders'), t('h_units'), t('h_value'), t('h_oldest')], pipe) +
      card('<h3>' + t('overdue') + '</h3><table><tr><th>' + t('h_orders') + '</th><th>' + t('h_customer') + '</th><th>' + t('h_due') + '</th><th>' + t('h_late') + '</th><th>' + t('h_status') + '</th><th>' + t('h_value') + '</th></tr>' +
        (late.length ? late.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="6">' + t('none') + '</td></tr>') + '</table>') +
      tbl([t('h_orders'), t('h_customer'), t('h_amount'), t('h_ref')], aw);
  }

  function body() {
    if (S.err) {
      return card('<h3>' + t('err_title') + '</h3><p style="color:#c0392b">' + esc(S.err) + '</p><p class="erp-note">' + t('err_note') + '</p>' +
        '<button class="b p" data-erp="retry">' + t('retry') + '</button>');
    }
    var a = S.a;
    if (!a) return card(t('loading'));
    if (S.sub === 'stock') return secStock(a);
    if (S.sub === 'buy') return secBuy(a);
    if (S.sub === 'margin') return secMargin(a);
    if (S.sub === 'make') return secMake(a);
    if (S.sub === 'flow') return secFlow(a);
    return secOverview(a);
  }

  var SUBS = ['overview', 'stock', 'buy', 'margin', 'make', 'flow'];
  function html() {
    var sub = SUBS.map(function (s) {
      return '<button data-erp="sub:' + s + '" class="' + (S.sub === s ? 'on' : '') + '">' + t('tab_' + s) + '</button>';
    }).join('');
    return '<div id="erp" dir="' + (lang() === 'ar' ? 'rtl' : 'ltr') + '">' +
      '<div class="erp-tabs">' + sub +
      '<select id="erpLang" class="b" style="margin-inline-start:auto"><option value="en"' + (lang() === 'en' ? ' selected' : '') + '>English</option><option value="ar"' + (lang() === 'ar' ? ' selected' : '') + '>العربية</option></select>' +
      '<button class="b" data-erp="pdf">PDF</button><button class="b" data-erp="xlsx">Excel</button></div>' +
      '<div id="erpbody">' + body() + '</div></div>';
  }

  function paint() {
    setTimeout(booksStock, 0);
    var el = document.getElementById('erpbody');
    if (el) el.innerHTML = body();
    var tabs = document.querySelectorAll('#erp .erp-tabs button');
    for (var i = 0; i < tabs.length; i++) {
      var s = (tabs[i].getAttribute('data-erp') || '').split(':')[1];
      tabs[i].className = s === S.sub ? 'on' : '';
    }
    var r = document.getElementById('erp');
    if (r) r.dir = lang() === 'ar' ? 'rtl' : 'ltr';
  }

  function css() {
    if (document.getElementById('erpCss')) return;
    var st = document.createElement('style');
    st.id = 'erpCss';
    st.textContent =
      '#erp .erp-tabs{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 12px}' +
      '#erp .erp-tabs button{padding:7px 12px;border:1px solid var(--line);background:none;border-radius:8px;cursor:pointer;color:var(--ink);font:inherit}' +
      '#erp .erp-tabs button.on{background:var(--gold);color:#16110a;border-color:var(--gold)}' +
      '#erp .erp-krow{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:12px;align-items:stretch}' +
      '#erp .erp-kpi{margin:0}' +
      '#erp .erp-note{font-size:12px;opacity:.75;margin:8px 0 14px}' +
      '#erp[dir=rtl] table th,#erp[dir=rtl] table td{text-align:right}' +
      '@media(max-width:640px){#erp .erp-krow{grid-template-columns:repeat(2,1fr)}#erp .erp-kpi h3{font-size:15px}}';
    document.head.appendChild(st);
  }

  /* ---------------- writes ---------------- */
  /* save the six size numbers for one product. products.stock is the total and the database keeps
     it equal to the sum of these rows, so nothing else has to be written here. */
  async function saveSizes(id) {
    var rows = SZ.map(function (k) {
      var el = document.querySelector('#erp [data-sz="' + id + '"][data-szk="' + k + '"]');
      return { product_id: Number(id), size: k, stock: Math.max(0, Math.round(Number(el && el.value) || 0)) };
    });
    var r = await db().from('product_sizes').upsert(rows, { onConflict: 'product_id,size' });
    if (r.error) return alert(r.error.message);
    await load(); paint();
  }
  async function saveCost(id) {
    var c = document.querySelector('#erp [data-cost-in="' + id + '"]');
    var s = document.querySelector('#erp [data-cost-sup="' + id + '"]');
    if (!c) return;
    var map = {};
    var cur0 = (S.raw && S.raw.costs && typeof S.raw.costs === 'object' && !Array.isArray(S.raw.costs)) ? S.raw.costs : {};
    Object.keys(cur0).forEach(function (k) { map[k] = cur0[k]; });
    var v = Number(c.value);
    if (v > 0) map[String(id)] = { c: v, s: (s && s.value || '').trim() };
    else delete map[String(id)];
    var r = await db().from('site_settings').upsert({ key: CK, value: map });
    if (r.error) return alert(r.error.message);
    await load(); paint();
  }
  async function addPurchase() {
    var g = function (id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; };
    var amt = Number(g('erpAmt'));
    if (!(amt > 0)) return alert(t('amount'));
    var row = {
      entry_date: g('erpDate') || iso(new Date()), kind: 'purchase',
      category: g('erpCat') || null, supplier: g('erpSup') || null,
      description: g('erpDesc') || null, amount: amt
    };
    var r = await db().from('ledger').insert(row);
    if (r.error) return alert(r.error.message);
    await load(); paint();
  }

  /* ---------------- exports ---------------- */
  function exportSpec() {
    var a = S.a, ar = lang() === 'ar';
    var secs = [];
    secs.push({
      title: t('tab_stock'), head: [t('h_product'), t('h_stock'), t('h_sold30'), t('h_sold90'), t('h_perday'), t('h_cover'), t('h_status'), t('h_stockval')],
      fmt: ['text', 'int', 'int', 'int', 'dec1', 'int', 'text', 'money'], widths: [30, 10, 12, 12, 10, 12, 12, 14],
      rows: a.rows.map(function (r) { return [r.name, r.stock, r.u30, r.u90, r.vel, r.cover, t('st_' + r.st), r.costVal]; })
    });
    secs.push({
      title: t('size_sheet'), head: [t('h_product')].concat(SZ.map(szLabel)).concat([t('h_total')]),
      fmt: ['text'].concat(SZ.map(function () { return 'int'; })).concat(['int']),
      widths: [30].concat(SZ.map(function () { return 8; })).concat([10]),
      rows: a.rows.map(function (r) {
        return [r.name].concat(SZ.map(function (k) { return (r.sizes && r.sizes[k] != null) ? r.sizes[k] : null; })).concat([r.stock]);
      })
    });
    secs.push({
      title: t('sup_table'), head: [t('sup_name'), t('sup_count'), t('sup_amount'), t('sup_last'), t('sup_share')],
      fmt: ['text', 'int', 'money', 'text', 'pct'], widths: [30, 12, 16, 14, 12],
      rows: a.supRows.map(function (s) { return [s.name, s.n, s.a, s.last, a.supTotal ? s.a / a.supTotal : 0]; })
    });
    secs.push({
      title: t('tab_margin'), head: [t('h_product'), t('h_price'), t('h_unitcost'), t('h_margin'), t('h_marginpct')],
      fmt: ['text', 'money', 'money', 'money', 'pct'], widths: [30, 14, 14, 14, 12],
      rows: a.rows.map(function (r) {
        var m = r.cost == null ? null : r.price - r.cost;
        return [r.name, r.price, r.cost == null ? t('no_cost') : r.cost, m, (m == null || !r.price) ? null : m / r.price];
      })
    });
    secs.push({
      title: t('tab_make'), head: [t('h_product'), t('h_soldweek'), t('h_stock'), t('h_cover'), t('h_topsize'), t('h_reco'), t('h_suggest')],
      fmt: ['text', 'dec1', 'int', 'int', 'text', 'text', 'int'], widths: [30, 12, 10, 12, 12, 16, 12],
      rows: a.rows.slice().sort(function (x, y) { return y.vel - x.vel; }).map(function (r) {
        return [r.name, r.vel * 7, r.stock, r.cover, r.top, t('reco_' + r.reco), r.need];
      })
    });
    secs.push({
      title: t('tab_flow'), head: [t('status'), t('h_orders'), t('h_units'), t('h_value'), t('h_oldest')],
      fmt: ['text', 'int', 'int', 'money', 'int'], widths: [30, 12, 12, 16, 14],
      rows: a.pipeRows.map(function (p) { return [p.k, p.n, p.u, p.v, p.oldest]; })
    });
    return {
      file: 'telegant-erp-' + a.today, title: t('exp_title'), subtitle: a.d30 + ' – ' + a.today, lang: ar ? 'ar' : 'en',
      kpis: [
        [t('k_revenue'), money(a.rev30), a.del30 + ''],
        [t('k_units'), fm(a.u30), ''],
        [t('k_aov'), money(a.aov30), ''],
        [t('k_open'), fm(a.openCount), money(a.openValue)],
        [t('k_collect'), money(a.collect), ''],
        [t('k_stockval'), a.stockCost == null ? t('no_cost') : money(a.stockCost), ''],
        [t('k_gm'), pct(a.gm90), t('real_mat') + ': ' + money(a.mat90)],
        [t('k_costunit'), money(a.cpu90), ''],
        [t('k_ipfee'), money2(a.ipf30), t('real_sales') + ': ' + money2(a.sales30)],
        [t('real_ip'), money2(a.ipf90), a.rev90 ? pct(a.ipf90 / a.rev90) + ' / 90 ' + t('days') : '']
      ],
      sections: secs
    };
  }
  async function runExport(kind) {
    if (!window.TGReport) return alert('Report module not loaded');
    try { await window.TGReport[kind](exportSpec()); } catch (e) { alert((e && e.message) || e); }
  }

  /* ---------------- events ---------------- */
  /* The stock figure the books hold, so the ERP shows the same number rather than its own.
     Empty when the books have not been set up yet; the shelf figure above still stands. */
  function booksStock() {
    var el = document.getElementById('erpBookStock'), df = document.getElementById('erpBookDiff');
    if (!el) return;
    var db = window.TG && window.TG.sb;
    if (!db) return;
    var to = new Date().toISOString().slice(0, 10);
    db.rpc('book_trial_balance', { p_from: '2000-01-01', p_to: to }).then(function (r) {
      if (r.error || !r.data) return;
      var row = (r.data || []).filter(function (x) { return x.code === '1100'; })[0];
      if (!row) return;
      el.innerHTML = '<b>' + money(Number(row.balance)) + '</b>';
      var shelf = S.a && S.a.stockCost != null ? Number(S.a.stockCost) : null;
      if (df && shelf != null) {
        var d = Number(row.balance) - shelf;
        df.innerHTML = '<b' + (Math.abs(d) > 0.5 ? ' style="color:#e74c3c"' : '') + '>' + money(d) + '</b>';
      }
    }).catch(function () {});
  }

  function wire() {
    var root = document.getElementById('erp');
    if (!root || root.dataset.wired) return;
    root.dataset.wired = '1';
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-erp]');
      if (!el) return;
      e.preventDefault();
      var v = el.getAttribute('data-erp');
      if (v.indexOf('sub:') === 0) { S.sub = v.slice(4); paint(); return; }
      if (v === 'retry') { load().then(paint); return; }
      if (v === 'pdf') { runExport('pdf'); return; }
      if (v === 'xlsx') { runExport('xlsx'); return; }
      if (v === 'purchase') { addPurchase(); return; }
      if (v.indexOf('kopen:') === 0) { var kt = el.closest('tr'); if (!kt) return; var kopen = kt.classList.toggle('open'); el.textContent = kopen ? t('k_close_btn') : t('k_open_btn'); el.setAttribute('aria-expanded', kopen ? 'true' : 'false'); return; }
      if (v.indexOf('sizes:') === 0) { saveSizes(v.slice(6)); return; }
      if (v.indexOf('cost:') === 0) { saveCost(v.slice(5)); return; }
    });
    /* the total under the six boxes follows what he types, before he presses Save */
    root.addEventListener('input', function (e) {
      var el = e.target; if (!el || !el.getAttribute || el.getAttribute('data-szk') == null) return;
      var id = el.getAttribute('data-sz'), tot = 0;
      SZ.forEach(function (k) { var x = document.querySelector('#erp [data-sz="' + id + '"][data-szk="' + k + '"]'); tot += Math.max(0, Math.round(Number(x && x.value) || 0)); });
      var out = document.querySelector('#erp [data-sztotal="' + id + '"]'); if (out) out.textContent = fm(tot);
    });
    root.addEventListener('change', function (e) {
      if (e.target.id !== 'erpLang') return;
      try { localStorage.setItem(LK, e.target.value); } catch (err) { }
      var r = document.getElementById('erp');
      if (r) { r.outerHTML = html(); }
      wire();
    });
  }

  /* ---------------- entry points ---------------- */
  async function render() {
    css();
    if (!S.raw) await load();
    return html();
  }

  return { render: render, wire: wire, reload: function () { return load().then(paint); } };
})();
