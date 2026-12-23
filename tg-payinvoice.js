/* TELEGANT - the payroll invoice, as a document rather than a printout of a screen.
   He said the old one "does not look too professional and understandable". This builds a real
   invoice: a header with the store's own details, the employee block, a line table that adds up,
   the deductions as their own minus lines, a bold net with the amount in words, a totals block,
   a note he can add, a footer, A4 margins, and a proper mirror for Arabic. */
window.TGPayInvoice = (function () {
  'use strict';

  var ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  var AR_ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة',
    'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  var AR_TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  var AR_HUND = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

  function under100(n, ar) {
    if (n < 20) return ar ? AR_ONES[n] : ONES[n];
    var t = Math.floor(n / 10), o = n % 10;
    if (ar) return o ? AR_ONES[o] + ' و' + AR_TENS[t] : AR_TENS[t];
    return TENS[t] + (o ? '-' + ONES[o] : '');
  }
  function under1000(n, ar) {
    var h = Math.floor(n / 100), r = n % 100;
    if (!h) return under100(r, ar);
    var head = ar ? AR_HUND[h] : ONES[h] + ' hundred';
    return r ? head + (ar ? ' و' : ' and ') + under100(r, ar) : head;
  }
  function words(n) {
    n = Math.floor(Math.abs(Number(n) || 0));
    var parts = [], units = [[1e6, 'million'], [1e3, 'thousand']];
    for (var i = 0; i < units.length; i++) {
      var u = units[i][0], k = Math.floor(n / u);
      if (k) { parts.push(under1000(k, false) + ' ' + units[i][1]); n -= k * u; }
    }
    if (n) parts.push(under1000(n, false));
    return parts.join(' ') || 'zero';
  }
  function wordsAr(n) {
    n = Math.floor(Math.abs(Number(n) || 0));
    var parts = [], units = [[1e6, 'مليون'], [1e3, 'ألف']];
    for (var i = 0; i < units.length; i++) {
      var u = units[i][0], k = Math.floor(n / u);
      if (k) { var wu = units[i][1]; if (wu === 'ألف' && k >= 3 && k <= 10) wu = 'آلاف'; if (wu === 'مليون' && k >= 3 && k <= 10) wu = 'ملايين'; parts.push(under1000(k, true) + ' ' + wu); n -= k * u; }
    }
    if (n) parts.push(under1000(n, true));
    return parts.join(' و') || 'صفر';
  }
  function inWords(v, ar) {
    var n = Math.round((Number(v) || 0) * 100) / 100;
    var whole = Math.floor(n), piastres = Math.round((n - whole) * 100);
    var w = ar ? wordsAr(whole) : words(whole);
    var p = ar ? wordsAr(piastres) : words(piastres);
    if (ar) return w + ' جنيهاً مصرياً' + (piastres ? ' و' + p + ' قرشاً' : '') + ' فقط';
    return w + ' Egyptian pounds' + (piastres ? ' and ' + p + ' piastres' : '') + ' only';
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* The way he is paid prints as a label: Cash, Bank transfer, InstaPay, Wallet. */
  function methodName(m, wantAr) {
    var en = { cash: 'Cash', bank: 'Bank transfer', instapay: 'InstaPay', wallet: 'Wallet' };
    var ar = { cash: '\u0646\u0642\u062f\u0627\u064b', bank: '\u062a\u062d\u0648\u064a\u0644 \u0628\u0646\u0643\u064a', instapay: '\u0625\u0646\u0633\u062a\u0627\u0628\u0627\u064a', wallet: '\u0645\u062d\u0641\u0638\u0629' };
    var k = String(m || '').toLowerCase();
    return (wantAr ? ar[k] : en[k]) || (m ? String(m).charAt(0).toUpperCase() + String(m).slice(1) : '-');
  }

  function num(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  /* A figure that rounds to zero prints as 0.00, never -0.00: a minus in front of nothing reads
     as a fault on a worker's payslip. */
  function fm(v, d) {
    var n = num(v), dec = d == null ? 2 : d;
    if (Math.abs(n) < 0.5 * Math.pow(10, -dec)) n = 0;
    return n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  var T = {
    en: {
      invoice: 'PAYROLL INVOICE', to: 'Paid to', period: 'Period', issued: 'Issue date', no: 'Invoice number',
      desc: 'Description', qty: 'Qty', rate: 'Rate', amount: 'Amount', gross: 'Gross pay',
      net: 'NET PAY', notes: 'Notes', page: 'Page 1 of 1', inwords: 'In words', role: 'Role',
      method: 'Paid by', worked: 'From', left: 'Left', si: 'Social insurance (employee share)',
      tax: 'Payroll tax', adv: 'Advance taken', other: 'Other deduction', subtotal: 'Gross',
      totalded: 'Total deductions', totaladd: 'Total additions', egp: 'EGP', days: 'days', pieces: 'pieces', deliveries: 'deliveries', months: 'month'
    },
    ar: {
      invoice: 'فاتورة مرتب', to: 'تُدفع إلى', period: 'الفترة', issued: 'تاريخ الإصدار', no: 'رقم الفاتورة',
      desc: 'البيان', qty: 'العدد', rate: 'الفئة', amount: 'المبلغ', gross: 'إجمالي الأجر',
      net: 'الصافي المستحق', notes: 'ملاحظات', page: 'صفحة 1 من 1', inwords: 'بالكلمات', role: 'الدور',
      method: 'طريقة الدفع', worked: 'من', left: 'ترك العمل في', si: 'تأمينات اجتماعية (حصة العامل)',
      tax: 'ضريبة المرتبات', adv: 'سلفة مخصومة', other: 'خصم آخر', subtotal: 'الإجمالي',
      totalded: 'إجمالي الخصومات', totaladd: 'إجمالي الإضافات', egp: 'ج.م', days: 'يوم', pieces: 'قطعة', deliveries: 'توصيل', months: 'شهر',
      roles: { 'Pattern maker': 'صانع باترون', 'Manufacturing': 'تصنيع', 'Delivery': 'توصيل', 'Admin': 'إدارة', 'Chat support': 'دعم العملاء' },
      methods: { cash: 'نقداً', instapay: 'إنستاباي', bank: 'تحويل بنكي', wallet: 'محفظة' }
    }
  };

  /* The reason as it prints: his own words for a line he named, the standard name otherwise. */
  var REASON = {
    en: { bonus: 'Bonus', incentive: 'Incentive', overtime: 'Overtime', reimbursement: 'Reimbursement',
          advance: 'Advance repayment', absence: 'Absence', penalty: 'Penalty', damage: 'Damage' },
    ar: { bonus: 'مكافأة', incentive: 'حافز', overtime: 'ساعات إضافية', reimbursement: 'بدل مصاريف',
          advance: 'سداد سلفة', absence: 'غياب', penalty: 'جزاء', damage: 'تلف' }
  };
  function reasonLabel(i, ar) {
    if (i.code === 'custom') return (ar ? (i.label_ar || i.label_en) : i.label_en) || (ar ? 'بند' : 'Item');
    return REASON[ar ? 'ar' : 'en'][i.code] || i.code;
  }

  function build(d) {
    var ar = d.lang === 'ar', t = T[ar ? 'ar' : 'en'], l = d.line, run = d.run, shop = d.shop || {};
    var qtyLabel = l.basis === 'per_day' ? t.days : l.basis === 'per_piece' ? t.pieces :
      l.basis === 'per_delivery' ? t.deliveries : t.months;
    var qty = l.count == null ? 1 : num(l.count);
    /* Every bonus and every deduction is a row of its own with the reason he gave it, because the
       worker reading this has to know why money moved, not only how much. */
    var items = d.items || [];
    var adds = items.filter(function (i) { return i.kind === 'addition'; });
    var itemDeds = items.filter(function (i) { return i.kind === 'deduction'; });
    var totalAdd = adds.reduce(function (a, x) { return a + num(x.amount); }, 0);

    var ded = [];
    if (num(l.si_employee)) ded.push([t.si, num(l.si_employee)]);
    if (num(l.payroll_tax)) ded.push([t.tax, num(l.payroll_tax)]);
    if (num(l.advance)) ded.push([t.adv, num(l.advance)]);
    if (num(l.other_deduction)) ded.push([t.other + (l.note ? ' (' + esc(l.note) + ')' : ''), num(l.other_deduction)]);
    itemDeds.forEach(function (i) { ded.push([reasonLabel(i, ar), num(i.amount)]); });
    var totalDed = ded.reduce(function (a, x) { return a + x[1]; }, 0);
    var money = function (v) { return '<span class="num" dir="ltr">' + fm(v) + ' <span class="cur">' + t.egp + '</span></span>'; };
    /* The sign stays in front of the digits in both languages: it sits inside the same
       left-to-right island as the number, so the mirror cannot move it to the end. */
    /* A deduction of nothing prints as 0.00, with no minus in front of it. */
    var minus = function (v) { var z = Math.abs(num(v)) < 0.005; return '<span class="num" dir="ltr">' + (z ? '' : '\u2212') + fm(v) + ' <span class="cur">' + t.egp + '</span></span>'; };

    var rows = '<tr><td class="d">' + esc(d.basisLabel || '') + '</td>' +
      '<td class="q">' + fm(qty, 0) + ' <span class="muted">' + qtyLabel + '</span></td>' +
      '<td class="m">' + money(l.rate) + '</td>' +
      '<td class="m">' + money(l.gross) + '</td></tr>';
    adds.forEach(function (i) {
      rows += '<tr class="add"><td class="d">' + esc(reasonLabel(i, ar)) + '</td><td class="q">1</td>' +
        '<td class="m">' + money(i.amount) + '</td><td class="m">' + money(i.amount) + '</td></tr>';
    });
    ded.forEach(function (x) {
      rows += '<tr class="ded"><td class="d">' + x[0] + '</td><td class="q">1</td>' +
        '<td class="m">' + money(x[1]) + '</td><td class="m neg">' + minus(x[1]) + '</td></tr>';
    });

    return '<!doctype html><html lang="' + (ar ? 'ar' : 'en') + '" dir="' + (ar ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8">' +
      '<title>' + esc(d.file || 'invoice') + '</title><style>' + css(ar) + '</style></head><body><div class="sheet">' +
      '<div class="head"><div class="brand">' +
        (shop.logo ? '<img class="logo" src="' + esc(shop.logo) + '" alt="">' : '<div class="logomark">' + esc(shop.name || 'TELEGANT') + '</div>') +
        '<div class="shop">' + (shop.logo ? '<div class="shopname">' + esc(shop.name || '') + '</div>' : '') +
        (shop.address ? '<div>' + esc(shop.address) + '</div>' : '') +
        (shop.phone ? '<div dir="ltr" style="text-align:start">' + esc(shop.phone) + '</div>' : '') +
        (shop.email ? '<div dir="ltr" style="text-align:start">' + esc(shop.email) + '</div>' : '') +
        (shop.tax_no ? '<div>' + (ar ? 'رقم التسجيل الضريبي' : 'Tax registration') + ': ' + esc(shop.tax_no) + '</div>' : '') +
      '</div></div><div class="title"><h1>' + t.invoice + '</h1><table class="meta">' +
        '<tr><td>' + t.no + '</td><td class="v" dir="ltr">' + esc(l.invoice_no || '-') + '</td></tr>' +
        '<tr><td>' + t.issued + '</td><td class="v" dir="ltr">' + esc(d.issued || '') + '</td></tr>' +
        '<tr><td>' + t.period + '</td><td class="v" dir="ltr">' + esc(run.period || '') + '</td></tr>' +
      '</table></div></div>' +
      '<div class="to"><div class="lbl">' + t.to + '</div><div class="who">' + esc(ar ? (l.name_ar || l.name_en) : l.name_en) + '</div>' +
        '<table class="kv">' +
          (l.job_role ? '<tr><td>' + t.role + '</td><td>' + esc(ar ? (t.roles[l.job_role] || l.job_role) : l.job_role) + '</td></tr>' : '') +
          (d.startDate ? '<tr><td>' + t.worked + '</td><td dir="ltr" style="text-align:start">' + esc(d.startDate) + (d.endDate ? ' — ' + t.left + ' ' + esc(d.endDate) : '') + '</td></tr>' : '') +
          '<tr><td>' + t.method + '</td><td>' + esc(ar ? (t.methods[d.methodKey] || d.methodLabel || '') : (d.methodLabel || '')) + '</td></tr>' +
        '</table></div>' +
      '<table class="lines"><thead><tr><th class="d">' + t.desc + '</th><th class="q">' + t.qty + '</th>' +
        '<th class="m">' + t.rate + '</th><th class="m">' + t.amount + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="foot"><div class="words"><div class="lbl">' + t.inwords + '</div>' + esc(inWords(l.net, ar)) + '</div>' +
        '<table class="totals">' +
          '<tr><td>' + t.subtotal + '</td><td class="m">' + money(l.gross) + '</td></tr>' +
          (totalAdd ? '<tr><td>' + t.totaladd + '</td><td class="m">' + money(totalAdd) + '</td></tr>' : '') +
          '<tr><td>' + t.totalded + '</td><td class="m neg">' + minus(totalDed) + '</td></tr>' +
          '<tr class="net"><td>' + t.net + '</td><td class="m">' + money(l.net) + '</td></tr>' +
        '</table></div>' +
      (d.notes ? '<div class="notes"><div class="lbl">' + t.notes + '</div>' + esc(d.notes) + '</div>' : '') +
      '<div class="pagefoot"><span>' + esc((shop.phone || '') + (shop.email ? ' · ' + shop.email : '')) + '</span><span>' + t.page + '</span></div>' +
      '</div></body></html>';
  }

  function css(ar) {
    return '@page{size:A4;margin:18mm 16mm}*{box-sizing:border-box}' +
      /* The page box is the same on screen, on paper and in the PDF drawn from this page: an 18mm
         top margin and 16mm at the sides, so the header is never against the edge. */
      'body{margin:0;padding:18mm 16mm;background:#fff;color:#1b1a17;font:12.5px/1.5 "Segoe UI",system-ui,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '.sheet{width:auto;max-width:178mm;margin:0 auto}' +
      '@media print{body{padding:0}}' +
      '.head{display:flex;justify-content:space-between;gap:10mm;align-items:flex-start;padding-bottom:6mm;border-bottom:2px solid #b8892f}' +
      '.brand{display:flex;gap:4mm;align-items:flex-start}.logo{height:18mm;width:auto}' +
      '.logomark{font:700 18px Georgia,serif;letter-spacing:.12em;color:#b8892f}' +
      '.shop{font-size:11.5px;line-height:1.5;color:#3d3a34}' +
      '.shopname{font:700 15px Georgia,serif;color:#1b1a17;margin-bottom:1mm}' +
      '.title{text-align:end}.title h1{font:700 20px Georgia,serif;letter-spacing:.08em;margin:0 0 3mm;color:#1b1a17;text-transform:uppercase}' +
      '.meta{border-collapse:collapse;margin-inline-start:auto;font-size:11.5px}.meta td{padding:1mm 0}' +
      '.meta td:first-child{color:#6d675c;padding-inline-end:5mm;text-align:start}.meta .v{font-weight:700;text-align:end}' +
      '.to{margin:7mm 0 6mm;padding:4mm 5mm;background:#faf6ec;border:1px solid #e6dcc4;border-radius:3mm}' +
      '.lbl{font-size:10px;letter-spacing:.09em;text-transform:uppercase;color:#8a8272;margin-bottom:1.5mm}' +
      '.who{font:700 15px Georgia,serif;margin-bottom:2mm}' +
      '.kv{border-collapse:collapse;font-size:11.5px}.kv td{padding:.6mm 0}' +
      '.kv td:first-child{color:#6d675c;padding-inline-end:6mm}' +
      '.lines{width:100%;border-collapse:collapse;margin-bottom:6mm}' +
      '.lines th{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#6d675c;border-bottom:1px solid #cfc4a8;padding:2mm;text-align:start}' +
      '.lines td{padding:2.4mm 2mm;border-bottom:1px solid #eee6d4;vertical-align:top}' +
      '.lines .d{width:46%}.lines .q{width:16%;text-align:center}.lines .m{width:19%;text-align:end;white-space:nowrap}' +
      '.lines th.m{text-align:end}.lines th.q{text-align:center}' +
      '.lines .ded td{color:#4a463d;font-size:11.5px}' +
      '.num{font-variant-numeric:tabular-nums;font-feature-settings:"tnum" 1}' +
      '.cur{font-size:10px;color:#8a8272}.muted{font-size:10px;color:#8a8272}.neg{color:#a2522a}' +
      '.foot{display:flex;justify-content:space-between;gap:8mm;align-items:flex-start;margin-bottom:6mm}' +
      '.words{flex:1;font-size:11.5px;color:#3d3a34;line-height:1.6}' +
      '.totals{border-collapse:collapse;min-width:62mm;font-size:12px}' +
      '.totals td{padding:1.8mm 0;border-bottom:1px solid #eee6d4}' +
      '.totals td:first-child{color:#6d675c;padding-inline-end:6mm}.totals .m{text-align:end;white-space:nowrap}' +
      '.totals .net td{border-top:2px solid #b8892f;border-bottom:2px solid #b8892f;font-weight:700;font-size:14px;padding:2.6mm 0}' +
      '.notes{margin:0 0 6mm;padding:4mm 5mm;border:1px dashed #cfc4a8;border-radius:3mm;font-size:11.5px;color:#3d3a34}' +
      '.pagefoot{display:flex;justify-content:space-between;font-size:10px;color:#8a8272;border-top:1px solid #eee6d4;padding-top:3mm}' +
      (ar ? 'body{font-family:"Segoe UI",Tahoma,Arial,sans-serif}.title h1{letter-spacing:0}' : '');
  }

  /* The same document the Invoice button opens, handed back as text instead of a new tab: the
     payroll email embeds it, so the email and the printed invoice are built from one place. */
  function buildFor(runId, lineId, lang) {
    return htmlFor(runId, lineId, lang).then(function (o) { return o.html; });
  }

  function htmlFor(runId, lineId, lang) {
    var sb = window.TG && window.TG.sb;
    return Promise.all([
      sb.from('pay_runs').select('*').eq('id', runId).maybeSingle(),
      sb.from('pay_lines').select('*').eq('run_id', runId),
      sb.from('pay_people').select('*'),
      sb.from('site_settings').select('key,value').in('key', ['shop_info', 'store_info', 'telegant_info'])
    ]).then(function (res) {
      var run = res[0].data, lines = res[1].data || [], people = res[2].data || [], settings = res[3].data || [];
      var l = lines.filter(function (x) { return x.id === lineId; })[0];
      if (!run || !l) throw new Error('No invoice');
      var p = people.filter(function (x) { return x.id === l.person_id; })[0] || {};
      var shop = {};
      settings.forEach(function (s) {
        var v = s.value; if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) {} }
        if (v && typeof v === 'object') {
          shop.name = shop.name || v.name; shop.phone = shop.phone || v.phone; shop.email = shop.email || v.email;
          shop.address = shop.address || v.address; shop.logo = shop.logo || v.logo;
          shop.tax_no = shop.tax_no || v.tax_no || v.tax_number;
        }
      });
      return sb.from('pay_items').select('*').eq('line_id', l.id).then(function (ir) {
      var html = build({
        lang: lang || 'en', run: run, line: l, shop: shop, items: ir.data || [],
        issued: new Date().toISOString().slice(0, 10),
        startDate: p.start_date, endDate: p.end_date,
        methodLabel: methodName(l.paid_method || p.pay_method, lang === 'ar'), methodKey: l.paid_method || p.pay_method,
        basisLabel: ({ monthly: 'Monthly salary', per_piece: 'Piece work', per_delivery: 'Deliveries', per_day: 'Day rate' })[l.basis] || l.basis
      });
      return { html: html, run: run, line: l, person: p };
      });
    });
  }

  function open(runId, lineId, lang) {
    return htmlFor(runId, lineId, lang).then(function (o) {
      /* A blob page rather than document.write: writing into a fresh tab after an async fetch
         leaves it blank in some browsers, and a blank page is worse than no page. */
      var url = URL.createObjectURL(new Blob([o.html], { type: 'text/html' }));
      var w = window.open(url, '_blank');
      if (!w) throw new Error('Allow pop-ups to open the invoice');
      return o.html;
    });
  }

  return { build: build, open: open, buildFor: buildFor, inWords: inWords, css: css };
})();
