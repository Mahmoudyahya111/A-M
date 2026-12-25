/* TELEGANT - the "Cost and price" tab in admin.html.
   Built from Mahmoud's book (براند ملابس لا يخسر, Mohamed El-Sheat):
   - chapter 17 (تشريح التكلفة): fabric + 5% waste, CMT, trims, inbound, then the running
     costs, the ad cost, the payment and cash-collection fees and the returns allowance -
     the book's "real cost", which is the number a shirt actually costs him.
   - chapter 18 (استراتيجيات التسعير): the multiplier on landed cost (x2 suicide, x3 the
     survival line, x4 the ideal), the 50% margin floor, charm prices ending in 9.

   What it does NOT do: it does not change a product's price. The ladder is a what-if, and
   nothing is written except the numbers he types on this tab (site_settings 'cost_sheet').

   TGCost.render() returns the tab HTML; TGCost.wire() attaches the listeners after
   admin.html inserts it into #v. */
window.TGCost = (function () {
  'use strict';

  var LK = 'tg_cost_lang', CK = 'cost_sheet', MK = 'tg_mat_state';

  function lang() { try { return localStorage.getItem(LK) === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; } }

  var D = {
    en: {
      title: 'Cost and price per piece',
      lead: 'What one shirt really costs, and what you keep at every price. Fabric plus 5% waste, making, trims, transport, then your running costs, ads, fees and returns - the book\u2019s "real cost" (chapter 17) - against the price you sell at, with the book\u2019s x3 floor and 50% margin floor (chapter 18).',
      shared_h: 'Your numbers, the same for every shirt',
      fixed: 'Running costs a month (EGP)', volume: 'Shirts you expect to sell a month',
      cac: 'Ad cost to get one sale (EGP)', pay_pct: 'Payment fee (%)', pay_fixed: 'Payment fee per order (EGP)',
      cod: 'Cash collection per order (EGP)', ret_pct: 'Returns (%)', ret_loss: 'What one return costs you (EGP)',
      d_shared: 'Your running costs spread over the shirts you expect to sell, the ad cost for one sale, the payment and cash fees, and what returns cost you. The book counts all of these inside the shirt\u2019s cost, not off the profit.',
      d_item: 'The cloth and the making of this one shirt. Fabric carries the book\u2019s 5% waste; the factory\u2019s price is the CMT the book puts first.',
      shared_lead: 'The book\u2019s own example: 2.75% + 3 EGP on a card, 5-10 EGP to collect cash, 10-15% of sales coming back at about 50 EGP each, and 80-150 EGP of ads for a shirt that sells at 500-800.',
      save: 'Save', saved: 'Saved', save_err: 'Could not save',
      pick_h: 'One shirt at a time',
      pick: 'Product', fab_h: 'Its fabric and making',
      gsm: 'Weight (gsm)', width: 'Roll width (cm)', cons: 'Metres per shirt', price_m: 'Fabric price per metre (EGP)',
      cmt: 'Making, the factory\u2019s price (EGP)', trims: 'Trims per shirt (EGP)', inbound: 'Transport into your store, per shirt (EGP)',
      use_fab: 'Use the numbers from the Fabrics tab',
      per_piece: 'Per shirt',
      fabric_cost: 'Fabric, with 5% waste', landed: 'Landed cost', overhead: 'Your running costs',
      ads: 'Ads', fees: 'Fees', returns: 'Returns allowance', real: 'Real cost', selling: 'Selling price',
      profit: 'You keep', margin: 'Margin', multiplier: 'Multiplier on landed cost',
      all_h: 'Every product at its current price',
      h_prod: 'Product', h_landed: 'Landed', h_real: 'Real cost', h_price: 'Price', h_profit: 'You keep', h_margin: 'Margin', h_mult: 'x',
      ladder_h: 'What you keep at each price',
      ladder_lead: 'Each line is a price for this shirt: the book\u2019s multiplier on its landed cost, rounded to a price ending in 9 (chapter 18). Nothing is changed in the store.',
      l_price: 'Price', l_profit: 'You keep', l_margin: 'Margin', l_units: 'Shirts to cover your monthly costs', l_note: 'Note',
      below_floor: 'under the 50% floor', above_floor: 'above the floor', no_fixed: 'set your monthly costs to see this',
      rec_h: 'The suggested price',
      rec_rule: 'The highest price in the book\u2019s ladder that still keeps you above the 50% floor - the most you keep on each shirt. The ladder below shows what a lower or higher price would keep you.',
      rec_floor_warn: 'Even the top of the ladder is under the 50% floor for this shirt. The cost is the problem here, not the price.',
      rec_cap: 'The ladder stops at x5 on landed cost; the book calls x4 the ideal, so a price above that is your call.',
      rec_pick_src: 'Book, chapter 18: the multipliers, the 50% floor and the prices ending in 9. The book never names one price to sell at - picking the highest price that stays above the floor is your own rule, not the book\u2019s.',
      v_low: 'x2 or less: the book calls this suicide for a brand that sells direct',
      v_mid: 'between x2 and x3: under the book\u2019s survival line',
      v_ok: 'x3 to x4: the book\u2019s workable band',
      v_ideal: 'x4 and above: the book\u2019s ideal',
      none: 'Nothing here yet.', retry: 'Try again', loading: 'Loading\u2026',
      no_cost: 'No fabric cost yet - fill the fabric and making boxes below.',
      egp: 'EGP', pcs: 'shirts',
      ch17: 'Book, chapter 17', ch18: 'Book, chapter 18'
    },
    ar: {
      title: 'تكلفة القطعة وسعرها',
      lead: 'التيشيرت بيكلفك كام فعلًا، وبتاخد كام عند كل سعر. القماش زائد 5% هالك، والمصنعية، والإكسسوار، والنقل، وبعدين مصاريفك الثابتة والإعلانات والرسوم والمرتجعات - "التكلفة الحقيقية" بتاعة الكتاب (فصل 17) - مقابل السعر اللي بتبيع بيه، مع حد x3 وحد هامش 50% (فصل 18).',
      shared_h: 'أرقامك، نفسها لكل تيشيرت',
      fixed: 'مصاريفك في الشهر (جنيه)', volume: 'تيشيرتات متوقع تبيعها في الشهر',
      cac: 'تكلفة الإعلان للبيعة الواحدة (جنيه)', pay_pct: 'نسبة رسوم الدفع (%)', pay_fixed: 'رسوم الدفع للطلب (جنيه)',
      cod: 'تحصيل الكاش للطلب (جنيه)', ret_pct: 'نسبة المرتجعات (%)', ret_loss: 'المرتجع الواحد يكلفك (جنيه)',
      d_shared: 'مصاريفك الثابتة موزعة على التيشيرتات اللي متوقع تبيعها، وتكلفة الإعلان للبيعة، ورسوم الدفع والتحصيل، والمرتجعات بتكلفك كام. الكتاب بيحسب كل ده جوه تكلفة القطعة، مش من الربح.',
      d_item: 'قماش التيشيرت ده ومصنعيته. القماش عليه 5% هالك زي الكتاب؛ وسعر المصنع هو المصنعية اللي الكتاب بيبدأ بيها.',
      shared_lead: 'مثال الكتاب نفسه: 2.75% + 3 جنيه على الفيزا، و5-10 جنيه تحصيل كاش، و10-15% من المبيعات بترجع بحوالي 50 جنيه للقطعة، و80-150 جنيه إعلانات لتيشيرت بيتباع بـ 500-800.',
      save: 'حفظ', saved: 'اتحفظ', save_err: 'مقدرتش أحفظ',
      pick_h: 'تيشيرت واحد في المرة',
      pick: 'المنتج', fab_h: 'قماشه ومصنعيته',
      gsm: 'الوزن (جرام/م²)', width: 'عرض الرول (سم)', cons: 'أمتار التيشيرت', price_m: 'سعر متر القماش (جنيه)',
      cmt: 'المصنعية، سعر المصنع (جنيه)', trims: 'الإكسسوار للتيشيرت (جنيه)', inbound: 'النقل لمخزنك للتيشيرت (جنيه)',
      use_fab: 'استخدم أرقام تاب الخامات',
      per_piece: 'للتيشيرت',
      fabric_cost: 'القماش مع 5% هالك', landed: 'التكلفة التصنيعية', overhead: 'نصيبه من مصاريفك',
      ads: 'الإعلانات', fees: 'الرسوم', returns: 'بدل المرتجعات', real: 'التكلفة الحقيقية', selling: 'سعر البيع',
      profit: 'اللي بتاخده', margin: 'الهامش', multiplier: 'المضاعف على التكلفة التصنيعية',
      all_h: 'كل منتج بسعره الحالي',
      h_prod: 'المنتج', h_landed: 'تصنيعية', h_real: 'حقيقية', h_price: 'السعر', h_profit: 'بتاخد', h_margin: 'هامش', h_mult: 'x',
      ladder_h: 'بتاخد كام عند كل سعر',
      ladder_lead: 'كل سطر سعر للتيشيرت ده: مضاعف الكتاب على تكلفته التصنيعية، مقرّب لسعر ينتهي بـ 9 (فصل 18). مفيش أي حاجة بتتغير في المتجر.',
      l_price: 'السعر', l_profit: 'بتاخد', l_margin: 'الهامش', l_units: 'تيشيرتات تغطي مصاريفك الشهرية', l_note: 'ملاحظة',
      below_floor: 'تحت حد 50%', above_floor: 'فوق الحد', no_fixed: 'اكتب مصاريفك الشهرية عشان يتحسب',
      rec_h: 'السعر المقترح',
      rec_rule: 'أعلى سعر في جدول الكتاب ولسه فوق حد 50% - يعني أكتر مكسب ليك في القطعة. الجدول اللي تحت بيوريك السعر الأقل أو الأعلى بيسيبلك كام.',
      rec_floor_warn: 'حتى آخر سعر في الجدول تحت حد 50% للتيشيرت ده. المشكلة في التكلفة مش في السعر.',
      rec_cap: 'الجدول بيقف عند x5 على التكلفة التصنيعية؛ والكتاب بيسمي x4 هو المثالي، فأي سعر أعلى من كده قرارك أنت.',
      rec_pick_src: 'الكتاب، فصل 18: المضاعفات وحد 50% والأسعار اللي بتنتهي بـ 9. الكتاب مش بيحدد سعر واحد تبيعه بيه - إنك تختار أعلى سعر لسه فوق الحد ده قاعدة بتاعتك أنت مش قاعدة الكتاب.',
      v_low: 'x2 أو أقل: الكتاب بيسميه انتحار لبراند بيبيع مباشر',
      v_mid: 'بين x2 وx3: تحت خط النجاة بتاع الكتاب',
      v_ok: 'من x3 لـ x4: المدى المعقول في الكتاب',
      v_ideal: 'x4 وأكتر: الوضع المثالي في الكتاب',
      none: 'لسه مفيش حاجة.', retry: 'جرّب تاني', loading: 'بيحمّل…',
      no_cost: 'لسه مفيش تكلفة قماش - اكتب القماش والمصنعية تحت.',
      egp: 'جنيه', pcs: 'تيشيرت',
      ch17: 'الكتاب، فصل 17', ch18: 'الكتاب، فصل 18'
    }
  };
  function t(k) { var d = D[lang()]; return (d && d[k] != null) ? d[k] : (D.en[k] != null ? D.en[k] : k); }

  /* defaults are the book's own example numbers where it gives one, and zero where the number
     is his to know - never a guessed cost */
  var DEF = { fixed: 0, volume: 0, cac: 0, payPct: 2.75, payFixed: 3, cod: 10, retPct: 12, retLoss: 50 };
  var S = { shared: null, items: {}, products: null, sel: null, err: null };

  function db() { return window.TG && window.TG.sb; }
  function num(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function fm(v, d) {
    var x = num(v);
    return x.toLocaleString('en-US', { minimumFractionDigits: d == null ? 0 : d, maximumFractionDigits: d == null ? 0 : d });
  }
  /* the product's name in the language the tab is in, when the store has both */
  function pname(p) { return (lang() === 'ar' && p && p.name_ar) ? p.name_ar : ((p && p.name_en) || ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function egp(v) { return t('egp') + ' ' + fm(v, 0); }

  function shared() {
    if (!S.shared) {
      S.shared = {};
      for (var k in DEF) S.shared[k] = DEF[k];
    }
    return S.shared;
  }

  function item(pid) {
    if (!S.items[pid]) S.items[pid] = fromFabrics();
    return S.items[pid];
  }

  /* the fabric numbers he already typed on the Fabrics tab, so the two tabs agree */
  function fromFabrics() {
    var o = { gsm: 180, width: 180, cons: 0.8, priceM: 0, cmt: 0, trims: 18, inbound: 0 };
    try {
      var raw = localStorage.getItem(MK); if (!raw) return o;
      var m = JSON.parse(raw); if (!m || typeof m !== 'object') return o;
      if (num(m.gsm) > 0) o.gsm = num(m.gsm);
      if (num(m.width) > 0) o.width = num(m.width);
      if (num(m.cons) > 0) o.cons = num(m.cons);
      var perMetre = num(m.gsm) * (num(m.width) / 100);        // grams in one metre
      if (num(m.price) > 0) o.priceM = m.unit === 'kg' ? (perMetre / 1000) * num(m.price) : num(m.price);
    } catch (e) { }
    return o;
  }

  function fabricCost(it) { return num(it.cons) * num(it.priceM) * 1.05; }   // the book's 5% waste

  /* the whole cost of one shirt at one price */
  function costAt(pid, price) {
    var it = item(pid), sh = shared();
    var fabric = fabricCost(it);
    var landed = fabric + num(it.cmt) + num(it.trims) + num(it.inbound);
    var overhead = num(sh.volume) > 0 ? num(sh.fixed) / num(sh.volume) : 0;
    var fees = price * num(sh.payPct) / 100 + num(sh.payFixed) + num(sh.cod);
    var returns = num(sh.retPct) / 100 * num(sh.retLoss);
    var real = landed + overhead + num(sh.cac) + fees + returns;
    var profit = price - real;
    return { it: it, fabric: fabric, landed: landed, overhead: overhead, ads: num(sh.cac), fees: fees,
      returns: returns, real: real, price: price, profit: profit, margin: price > 0 ? profit / price : 0,
      mult: landed > 0 ? price / landed : 0 };
  }

  function verdict(m) {
    if (m < 2) return t('v_low');
    if (m < 3) return t('v_mid');
    if (m < 4) return t('v_ok');
    return t('v_ideal');
  }

  /* the book's charm price: round to the price that ends in 9 */
  function charm(v) { var x = Math.max(0, v); return Math.floor(x / 10) * 10 + 9; }

  function ladder(pid) {
    var it = item(pid), landed = costAt(pid, 0).landed, out = [];
    [3, 3.5, 4, 4.5, 5].forEach(function (m) {
      var p = charm(landed * m);
      var c = costAt(pid, p);
      out.push({ m: m, price: p, profit: c.profit, margin: c.margin,
        units: (c.profit > 0 && num(shared().fixed) > 0) ? Math.ceil(num(shared().fixed) / c.profit) : null });
    });
    return out;
  }

  /* His rule, as he gave it: the price that keeps the most profit per shirt, staying above the
     book's 50% floor. Profit per shirt only goes up with the price, so that is the highest price
     in the book's ladder that still clears the floor; the volume figures are shown beside it and
     never decide the pick. Above x5 the book has nothing to say, and neither does this. */
  function recommend(pid) {
    var L = ladder(pid);
    if (!L.length) return null;
    var ok = L.filter(function (r) { return r.margin >= 0.5; });
    var pick = ok.length ? ok[ok.length - 1] : L[L.length - 1];
    return { price: pick.price, profit: pick.profit, margin: pick.margin, m: pick.m,
      units: pick.units, underFloor: ok.length === 0 };
  }

  async function load() {
    S.err = null;
    try {
      var p = await db().from('products').select('id,name_en,name_ar,price,archived').order('id');
      if (p.error) throw p.error;
      var c = await db().from('site_settings').select('value').eq('key', CK).maybeSingle();
      var v = (c.data && c.data.value) || {};
      S.products = (p.data || []).filter(function (x) { return !x.archived; });
      S.shared = null;
      if (v.shared && typeof v.shared === 'object') { var sh = shared(); for (var k in sh) if (v.shared[k] != null && isFinite(Number(v.shared[k]))) sh[k] = Number(v.shared[k]); }
      S.items = (v.items && typeof v.items === 'object' && !Array.isArray(v.items)) ? v.items : {};
      if (!S.sel && S.products.length) S.sel = String(S.products[0].id);
    } catch (e) {
      S.err = (e && e.message) || String(e);
    }
  }

  async function save() {
    try {
      var r = await db().from('site_settings').upsert({ key: CK, value: { shared: shared(), items: S.items } });
      if (r.error) throw r.error;
      return true;
    } catch (e) { alert(t('save_err') + ': ' + ((e && e.message) || e)); return false; }
  }

  /* ---------------- markup ---------------- */
  function css() {
    if (document.getElementById('costCss')) return;
    var st = document.createElement('style');
    st.id = 'costCss';
    st.textContent =
      '#cost .cost-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 6px}' +
      '#cost .cost-note{font-size:12px;opacity:.78;margin:6px 0 12px}' +
      '#cost .cost-src{font-size:11px;opacity:.6;margin:10px 0 0}' +
      '#cost .cost-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}' +
      '#cost .cost-form label{display:grid;grid-template-rows:1fr auto;align-items:end;gap:4px;font-size:12px;opacity:.85;height:100%}' +
      '#cost .cost-form input,#cost .cost-form select{margin:0;width:100%;height:34px;box-sizing:border-box}' +
      '#cost .cost-krow{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:12px}' +
      '#cost .cost-kpi{display:flex;flex-direction:column;justify-content:flex-end}' +
      '#cost .cost-kpi h3{font-size:12px;opacity:.75;margin:0 0 4px;font-family:system-ui,sans-serif;font-weight:600;min-height:2.6em}' +
      '#cost .cost-big{font:600 22px Georgia,serif;line-height:1.15}' +
      '#cost .cost-kpi small{font-size:11px;opacity:.7}' +
      '#cost .cost-line{display:grid;grid-template-columns:1fr auto;gap:8px;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px}' +
      '#cost .cost-line:last-of-type{border-bottom:0}' +
      '#cost .cost-line b{font-weight:600}' +
      '#cost .cost-good{color:#2e7d32}' +
      '#cost .cost-bad{color:#c0392b}' +
      '#cost .cost-lad td:nth-child(1),#cost .cost-lad td:nth-child(2){white-space:nowrap}' +
      '#cost .cost-lad th,#cost .cost-lad td{text-align:start;vertical-align:top}' +
      '#cost .cost-hint{font-size:12px;opacity:.7;line-height:1.35}' +
      '@media(max-width:560px){#cost .cost-krow{grid-template-columns:repeat(2,1fr)}#cost .cost-big{font-size:19px}#cost .cost-form{grid-template-columns:repeat(2,1fr)}}';
    document.head.appendChild(st);
  }

  function kpi(label, value, sub) {                                 // value null = the number is missing, so the hint takes the number's place at body size
    return '<div class="card cost-kpi"><h3>' + label + '</h3>' +
      (value == null ? '<div class="cost-hint">' + (sub || '') + '</div>'
        : '<div class="cost-big">' + value + '</div>' + (sub ? '<small>' + sub + '</small>' : '')) + '</div>';
  }

  function sharedCard() {
    var sh = shared();
    function f(k, label, step) {
      return '<label>' + label + '<input data-sh="' + k + '" type="number" min="0" step="' + (step || 1) + '" inputmode="decimal" value="' + sh[k] + '"></label>';
    }
    return '<div class="card"><h3>' + t('shared_h') + '</h3><p class="cost-note">' + t('shared_lead') + '</p>' +
      '<p class="cost-hint">' + t('d_shared') + '</p>' +
      '<div class="cost-form">' +
      f('fixed', t('fixed'), 100) + f('volume', t('volume')) + f('cac', t('cac')) +
      f('payPct', t('pay_pct'), 0.05) + f('payFixed', t('pay_fixed')) + f('cod', t('cod')) +
      f('retPct', t('ret_pct'), 0.5) + f('retLoss', t('ret_loss')) +
      '</div><p style="margin:12px 0 0"><button class="b p" data-cost="saveShared">' + t('save') + '</button> <span id="costMsg1" class="cost-note"></span></p>' +
      '<p class="cost-src">' + t('ch17') + '</p></div>';
  }

  function editorCard() {
    if (!S.products || !S.products.length) return '<div class="card">' + t('none') + '</div>';
    var it = item(S.sel);
    function f(k, label, step) {
      return '<label>' + label + '<input data-it="' + k + '" type="number" min="0" step="' + (step || 1) + '" inputmode="decimal" value="' + it[k] + '"></label>';
    }
    return '<div class="card"><h3>' + t('pick_h') + '</h3>' +
      '<div class="cost-form"><label>' + t('pick') + '<select id="costSel">' +
      S.products.map(function (p) { return '<option value="' + p.id + '"' + (String(p.id) === String(S.sel) ? ' selected' : '') + '>' + esc(pname(p)) + '</option>'; }).join('') +
      '</select></label></div>' +
      '<h3 style="margin:16px 0 8px">' + t('fab_h') + '</h3>' +
      '<p class="cost-hint">' + t('d_item') + '</p>' +
      '<div class="cost-form">' +
      f('gsm', t('gsm'), 5) + f('width', t('width')) + f('cons', t('cons'), 0.05) + f('priceM', t('price_m'), 5) +
      f('cmt', t('cmt'), 5) + f('trims', t('trims')) + f('inbound', t('inbound'), 1) +
      '</div>' +
      '<p style="margin:12px 0 0"><button class="b" data-cost="useFab">' + t('use_fab') + '</button> <button class="b p" data-cost="saveItem">' + t('save') + '</button> <span id="costMsg2" class="cost-note"></span></p></div>';
  }

  function detailCard() {
    if (!S.sel) return '';
    var p = null;
    S.products.forEach(function (x) { if (String(x.id) === String(S.sel)) p = x; });
    if (!p) return '';
    var c = costAt(S.sel, num(p.price));
    var h = '<div class="card"><h3>' + esc(pname(p)) + ' <small>· ' + t('per_piece') + '</small></h3>';
    if (c.landed <= 0) return h + '<p class="cost-note">' + t('no_cost') + '</p></div>';
    var rows = [
      [t('fabric_cost'), c.fabric], [t('cmt'), num(c.it.cmt)], [t('trims'), num(c.it.trims)], [t('inbound'), num(c.it.inbound)],
      [t('landed'), c.landed], [t('overhead'), c.overhead], [t('ads'), c.ads], [t('fees'), c.fees],
      [t('returns'), c.returns], [t('real'), c.real], [t('selling'), c.price], [t('profit'), c.profit]
    ];
    h += '<div class="cost-krow">' +
      kpi(t('landed'), egp(c.landed), 'x' + (c.landed > 0 ? (c.price / c.landed).toFixed(2) : '-')) +
      kpi(t('real'), egp(c.real)) +
      kpi(t('profit'), egp(c.profit), t('margin') + ' ' + (c.margin * 100).toFixed(0) + '%') +
      kpi(t('multiplier'), 'x' + (c.landed > 0 ? (c.price / c.landed).toFixed(2) : '-')) +
      '</div>';
    h += rows.map(function (r) { return '<div class="cost-line"><span>' + r[0] + '</span><b>' + egp(r[1]) + '</b></div>'; }).join('');
    h += '<p class="cost-note" style="margin:10px 0 0">' + verdict(c.mult) + '</p>';
    h += '<p class="cost-src">' + t('ch17') + '</p></div>';
    return h;
  }

  function allCard() {
    if (!S.products || !S.products.length) return '';
    var rows = S.products.map(function (p) {
      var c = costAt(p.id, num(p.price));
      /* Each cell carries its column name: the same markup is the table on a laptop and one card
         per product on a phone (the .tgc rule in admin.html runs only below 560px). */
      return '<tr><td data-label="' + esc(t('h_prod')) + '"><b>' + esc(pname(p)) + '</b></td><td data-label="' + esc(t('h_landed')) + '">' + fm(c.landed, 0) + '</td><td data-label="' + esc(t('h_real')) + '">' + fm(c.real, 0) + '</td><td data-label="' + esc(t('h_price')) + '">' + fm(c.price, 0) +
        '</td><td data-label="' + esc(t('h_profit')) + '">' + fm(c.profit, 0) + '</td><td data-label="' + esc(t('h_margin')) + '">' + (c.price > 0 ? (c.margin * 100).toFixed(0) + '%' : '-') +
        '</td><td data-label="' + esc(t('h_mult')) + '">' + (c.landed > 0 ? (c.price / c.landed).toFixed(1) : '-') + '</td></tr>';
    }).join('');
    return '<div class="card"><h3>' + t('all_h') + '</h3>' +
      '<table class="tight tgc"><tr><th>' + t('h_prod') + '</th><th>' + t('h_landed') + '</th><th>' + t('h_real') + '</th><th>' + t('h_price') +
      '</th><th>' + t('h_profit') + '</th><th>' + t('h_margin') + '</th><th>' + t('h_mult') + '</th></tr>' + rows + '</table>' +
      '<p class="cost-src">' + t('ch17') + '</p></div>';
  }

  function ladderCard() {
    if (!S.sel) return '';
    var c0 = costAt(S.sel, 0);
    if (c0.landed <= 0) return '';
    var L = ladder(S.sel), fixed = num(shared().fixed);
    var rows = L.map(function (r) {
      var floor = r.margin >= 0.5;
      return '<tr><td data-label="' + esc(t('l_price')) + '"><b>' + egp(r.price) + '</b><br><small>x' + r.m + '</small></td>' +
        '<td data-label="' + esc(t('l_profit')) + '">' + egp(r.profit) + '</td>' +
        '<td data-label="' + esc(t('l_margin')) + '" class="' + (floor ? 'cost-good' : 'cost-bad') + '">' + (r.margin * 100).toFixed(0) + '%</td>' +
        '<td data-label="' + esc(t('l_units')) + '">' + (r.units != null ? fm(r.units) : '\u2014') + '</td></tr>';
    }).join('');
    var rec = recommend(S.sel);
    return '<div class="card"><h3>' + t('rec_h') + '</h3>' +
      (rec ?
        '<div class="cost-krow">' +
        kpi(t('l_price'), egp(rec.price), 'x' + rec.m + ' \u00b7 ' + t('margin') + ' ' + (rec.margin * 100).toFixed(0) + '%') +
        kpi(t('profit'), egp(rec.profit), t('per_piece')) +
        kpi(t('l_units'), rec.units != null ? fm(rec.units) + ' ' + t('pcs') : null, t('no_fixed')) +
        '</div><p class="cost-note" style="margin:0">' + t('rec_rule') + '</p>' +
        (rec.underFloor ? '<p class="cost-note cost-bad" style="margin:6px 0 0">' + t('rec_floor_warn') + '</p>' : '') +
        '<p class="cost-src">' + t('rec_cap') + '</p>' +
        '<p class="cost-src">' + t('rec_pick_src') + '</p>'
        : '<p class="cost-note" style="margin:0">' + t('no_cost') + '</p>') +
      '</div>' +
      '<div class="card"><h3>' + t('ladder_h') + '</h3><p class="cost-note">' + t('ladder_lead') + '</p>' +
      '<table class="tight cost-lad tgc"><tr><th>' + t('l_price') + '</th><th>' + t('l_profit') + '</th><th>' + t('l_margin') +
      '</th><th>' + t('l_units') + '</th></tr>' + rows + '</table>' +
      (fixed > 0 ? '' : '<p class="cost-hint" style="margin:8px 0 0">' + t('no_fixed') + '</p>') +
      '<p class="cost-note" style="margin:10px 0 0"><span class="cost-good">' + t('above_floor') + '</span> / <span class="cost-bad">' + t('below_floor') + '</span></p>' +
      '<p class="cost-src">' + t('ch18') + '</p></div>';
  }

  function html() {
    var ar = lang() === 'ar';
    var h = '<div id="cost" dir="' + (ar ? 'rtl' : 'ltr') + '">';
    h += (window.TGBookPdf ? TGBookPdf.buttons('cost', ar ? 'ar' : 'en') : '');
    h += '<div class="cost-head"><h3 style="margin:0">' + t('title') + '</h3>' +
      '<select id="costLang" class="b" style="margin-inline-start:auto"><option value="en"' + (ar ? '' : ' selected') + '>English</option><option value="ar"' + (ar ? ' selected' : '') + '>العربية</option></select></div>';
    h += '<p class="cost-note">' + t('lead') + '</p>';
    if (S.err) return h + '<div class="card">' + esc(S.err) + '<br><button class="b" data-cost="retry">' + t('retry') + '</button></div></div>';
    if (!S.products) return h + '<div class="card">' + t('loading') + '</div></div>';
    h += sharedCard() + editorCard() +
      '<div id="costDetail">' + detailCard() + '</div>' +
      '<div id="costLadder">' + ladderCard() + '</div>' +
      '<div id="costAll">' + allCard() + '</div>';
    h += '</div>';
    return h;
  }

  function paint() {
    var root = document.getElementById('cost');
    if (!root) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = html();
    var fresh = tmp.firstChild;
    root.replaceWith(fresh);
    wire();
  }

  function readShared() {
    var sh = shared();
    var els = document.querySelectorAll('#cost [data-sh]');
    for (var i = 0; i < els.length; i++) {
      var k = els[i].getAttribute('data-sh');
      if (k && sh[k] != null) sh[k] = num(els[i].value);
    }
  }
  function readItem() {
    if (!S.sel) return;
    var it = item(S.sel), els = document.querySelectorAll('#cost [data-it]');
    for (var i = 0; i < els.length; i++) {
      var k = els[i].getAttribute('data-it');
      if (k && it[k] != null) it[k] = num(els[i].value);
    }
  }

  function wire() {
    var root = document.getElementById('cost');
    if (!root || root.dataset.wired) return;
    root.dataset.wired = '1';

    root.addEventListener('input', function (e) {
      var el = e.target; if (!el || !el.getAttribute) return;
      if (el.getAttribute('data-sh') != null) { readShared(); repaintNumbers(); return; }
      if (el.getAttribute('data-it') != null) { readItem(); repaintNumbers(); return; }
    });

    root.addEventListener('change', function (e) {
      var el = e.target; if (!el || !el.id) return;
      if (el.id === 'costLang') {
        try { localStorage.setItem(LK, el.value); } catch (err) { }
        paint(); return;
      }
      if (el.id === 'costSel') { S.sel = el.value; paint(); return; }
    });

    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-cost]');
      if (!el) return;
      e.preventDefault();
      var v = el.getAttribute('data-cost');
      if (v === 'retry') { S.products = null; load().then(paint); return; }
      if (v === 'useFab') { S.items[S.sel] = fromFabrics(); paint(); return; }
      if (v === 'saveShared') { readShared(); save().then(function (ok) { if (ok) msg('costMsg1'); }); return; }
      if (v === 'saveItem') { readItem(); save().then(function (ok) { if (ok) msg('costMsg2'); }); return; }
    });
  }

  /* typing updates the figures only - the boxes he is typing in are never rebuilt, so the
     caret stays where it is and a number can be typed at full speed */
  function repaintNumbers() {
    var d = document.getElementById('costDetail');
    if (d) d.innerHTML = detailCard();
    var l = document.getElementById('costLadder');
    if (l) l.innerHTML = ladderCard();
    var a = document.getElementById('costAll');
    if (a) a.innerHTML = allCard();
  }

  function msg(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = t('saved');
    setTimeout(function () { if (el) el.textContent = ''; }, 2500);
  }

  /* what the PDF needs: the shared costs and, for every product, the cost of one shirt and the ladder */
  async function pdfData() {
    if (!S.products) await load();
    var rows = (S.products || []).map(function (p) {
      var pid = String(p.id);
      return { name: pname(p) || ('#' + pid), c0: costAt(pid, 0), ladder: ladder(pid), rec: recommend(pid) };
    });
    return { shared: shared(), rows: rows, err: S.err };
  }

  return {
    render: async function () { css(); if (!S.products) await load(); return html(); },
    wire: wire, pdfData: pdfData
  };
})();
