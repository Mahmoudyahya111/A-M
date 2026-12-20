/* TELEGANT - one PDF for each Book section, in English and Arabic.
   Every page is built from the numbers already on the tab (the same figures you see on screen),
   through TGReport.pdf, so it looks like the rest of the store's documents: logo, gold headings,
   a footer with the page number, and the Arabic font when the language is Arabic.
   Nothing is invented: where a box is empty the PDF says so instead of printing a blank row.

   TGBookPdf.buttons('fabrics') returns the two buttons to drop on a tab.
   TGBookPdf.go('fabrics','ar') builds it. */
window.TGBookPdf = (function () {
  'use strict';

  function L(lang, en, ar) { return lang === 'ar' ? ar : en; }
  function n(v, d) { var x = Number(v); if (!isFinite(x)) x = 0; return x.toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d == null ? 1 : d }); }
  function empty(lang) { return L(lang, 'not entered yet', 'مش متسجل لسه'); }
  function val(v, lang, d, suffix) {
    if (v === null || v === undefined || v === '' || (typeof v === 'number' && !isFinite(v))) return empty(lang);
    if (typeof v === 'number' && v === 0 && !suffix) return empty(lang);
    return n(v, d) + (suffix ? ' ' + suffix : '');
  }
  function egp(v, lang, d) { return n(v, d == null ? 0 : d) + ' ' + L(lang, 'EGP', 'ج.م'); }
  function money(v, lang) { return Number(v) > 0 ? egp(v, lang, 0) : empty(lang); }
  function pct(v) { return (Number(v) * 100).toFixed(0) + '%'; }
  function dd(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : (iso || '-'); }

  /* the two buttons, the same shape on every Book tab */
  function buttons(kind, lang, quiet, label) {
    var note = L(lang, 'Save, print or send this page: PDF or Excel, with the TELEGANT logo', 'احفظ أو اطبع أو ابعت الصفحة دي: PDF أو إكسل، وعليها لوجو TELEGANT');
    if (!document.getElementById('bkExpCss')) { var st = document.createElement('style'); st.id = 'bkExpCss';
      st.textContent = '@media(max-width:560px){.bkexp{display:grid!important;grid-template-columns:1fr 1fr;gap:8px}.bkexp>button{width:100%;box-sizing:border-box;white-space:normal}}';
      document.head.appendChild(st); }
    var headTxt = (label ? '<b>' + label + '</b> ' : '') + (quiet ? '' : '<span class="note" style="margin:0">' + note + '</span>');
    return '<div style="margin:10px 0">' +
      (headTxt ? '<div style="margin:0 0 6px;display:flex;flex-wrap:wrap;gap:6px;align-items:baseline">' + headTxt + '</div>' : '') +
      '<div class="row bkexp" style="align-items:center;gap:8px;flex-wrap:wrap">' +
      '<button class="b" data-bookpdf="' + kind + '|en">PDF English</button>' +
      '<button class="b" data-bookpdf="' + kind + '|ar">PDF \u0639\u0631\u0628\u064a</button>' +
      '<button class="b" data-bookxlsx="' + kind + '|en">Excel English</button>' +
      '<button class="b" data-bookxlsx="' + kind + '|ar">Excel \u0639\u0631\u0628\u064a</button></div></div>';
  }

  function head(lang, en, ar, extra) { return L(lang, en, ar) + (extra ? ' \u00b7 ' + extra : ''); }

  /* ---------------- fabrics (chapters 5, 6, 13, 15, 17) ---------------- */
  function fabrics(lang) {
    var M = window.TGMaterials;
    if (!M || !M.pdfData) throw new Error(L(lang, 'The Fabrics tab is not loaded.', 'تاب الفابريك مش محمّل.'));
    var d = M.pdfData(), S = d.S, c = d.c, f = d.fab;
    var eg = L(lang, 'EGP', 'ج.م');
    var kpis = [
      [L(lang, 'Grams per shirt', 'جرامات القميص'), n(c.gShirt, 0) + ' g', L(lang, 'gsm x width x metres', 'الوزن x العرض x الأمتار')],
      [L(lang, 'Shirts from one kilo', 'قمصان من الكيلو'), c.teesKg > 0 ? n(c.teesKg, 2) : empty(lang), L(lang, '1000 / grams per shirt', '1000 ÷ جرامات القميص')],
      [L(lang, 'Metres per shirt', 'أمتار القميص'), n(c.cons, 2) + ' m', L(lang, 'the book: 0.70 - 0.90 m', 'الكتاب: 0.70 - 0.90 م')],
      [L(lang, 'Fabric cost per shirt', 'تكلفة القماش للقميص'), money(c.costShirt, lang), L(lang, 'with the book\'s 5% waste', 'مع 5% هالك حسب الكتاب')],
      [L(lang, 'Fabric for the order', 'قماش الطلبية'), n(c.ordM, 1) + ' m', L(lang, 'including 5% waste', 'بالإضافة لـ 5% هالك')],
      [L(lang, 'That much fabric weighs', 'وزن القماش ده'), n(c.ordKg, 1) + ' kg', ''],
      [L(lang, 'Fabric cost for the order', 'تكلفة القماش للطلبية'), money(c.ordCost, lang), ''],
      [L(lang, 'Metres you pay for', 'أمتار هتدفعها'), n(c.effM, 1) + ' m', L(lang, 'at marker efficiency ' + n(c.eff, 0) + '%', 'بكفاءة ماركر ' + n(c.eff, 0) + '%')]
    ];

    var entered = [
      [L(lang, 'Fabric', 'القماش'), L(lang, f.en, f.ar)],
      [L(lang, 'Weight (gsm)', 'الوزن (جرام)'), S.gsm ? n(S.gsm, 0) : empty(lang)],
      [L(lang, 'Roll width (cm)', 'عرض الرول (سم)'), S.width ? n(S.width, 0) : empty(lang)],
      [L(lang, 'Consumption per shirt (m)', 'استهلاك القميص (م)'), S.cons ? n(S.cons, 2) : empty(lang)],
      [L(lang, 'Price', 'السعر'), Number(S.price) > 0 ? n(S.price, 2) + ' ' + eg + ' / ' + (S.unit === 'kg' ? L(lang, 'kilo', 'كيلو') : L(lang, 'metre', 'متر')) : empty(lang)],
      [L(lang, 'Pieces in the order', 'قطع الطلبية'), S.qty ? n(S.qty, 0) : empty(lang)],
      [L(lang, 'Marker efficiency (%)', 'كفاءة الماركر (%)'), S.eff ? n(S.eff, 0) : empty(lang)]
    ];

    var check = (d.warns && d.warns.length)
      ? d.warns.map(function (w) { return [L(lang, 'Check', 'راجع'), w]; })
      : [[L(lang, 'Inside the book\'s numbers for a tee.', 'داخل أرقام الكتاب للتيشيرت.'), '']];

    var sec = [
      { title: L(lang, 'What you entered', 'اللي انت دخّلته'), head: [L(lang, 'Item', 'البند'), L(lang, 'Value', 'القيمة')], rows: entered },
      { title: L(lang, 'What the book says about this quote', 'الكتاب بيقول إيه على العرض ده'), head: [L(lang, 'Result', 'النتيجة'), L(lang, 'Why', 'السبب')], rows: check },
      { title: L(lang, 'The sentence to send the supplier', 'الجملة اللي تبعتها للمورد'), head: [L(lang, 'Text', 'النص')], rows: [[d.sentence]] },
      { title: L(lang, 'How these numbers are worked out', 'الأرقام دي بتتحسب إزاي'), head: [L(lang, 'Rule', 'القاعدة')],
        rows: [[L(lang, 'Grams per shirt = gsm x width in metres x metres used. Shirts per kilo = 1000 / that. Fabric cost per shirt = metres x price per metre, plus the book\'s 5% waste.',
          'جرامات القميص = الوزن x العرض بالمتر x الأمتار المستخدمة. القمصان من الكيلو = 1000 ÷ الناتج. تكلفة القماش للقميص = الأمتار x سعر المتر + 5% هالك حسب الكتاب.')]] },
      { title: L(lang, 'The weight map (chapter 6)', 'خريطة الأوزان (فصل 6)'), head: [L(lang, 'gsm', 'الوزن'), L(lang, 'What it is', 'إيه هو'), L(lang, 'Note', 'ملاحظة')],
        rows: d.WEIGHTS.map(function (w) { return [w.w, L(lang, w.en, w.ar), L(lang, w.n.en, w.n.ar)]; }) },
      { title: L(lang, 'Yarn count (chapter 5)', 'نمرة الخيط (فصل 5)'), head: [L(lang, 'Count', 'النمرة'), L(lang, 'What it means', 'معناها')],
        rows: d.YARNS.map(function (y) { return [y.y, L(lang, y.en, y.ar)]; }) },
      { title: L(lang, 'Spinning type (chapter 5)', 'نوع الغزل (فصل 5)'), head: [L(lang, 'Spinning', 'الغزل'), L(lang, 'What it means', 'معناه')],
        rows: d.SPINS.map(function (s) { return [s.s, L(lang, s.en, s.ar)]; }) },
      { title: L(lang, 'The fabrics (chapters 5 and 6)', 'الأقمشة (فصل 5 و6)'), head: [L(lang, 'Fabric', 'القماش'), L(lang, 'Source', 'المصدر'), L(lang, 'Composition', 'التركيب'), L(lang, 'Yarn', 'الخيط'), L(lang, 'Weight band', 'نطاق الوزن'), L(lang, 'What it is for', 'بيستخدم في إيه'), L(lang, 'The test', 'الاختبار')],
        rows: d.FAB.map(function (x) { return [L(lang, x.en, x.ar), L(lang, 'Book, chapters 5 and 6', 'الكتاب، فصل 5 و6'), L(lang, x.comp.en, x.comp.ar), typeof x.yarn === 'string' ? x.yarn : L(lang, x.yarn.en, x.yarn.ar), (x.band && x.band[1]) ? x.band[0] + ' - ' + x.band[1] : '-', L(lang, x.use.en, x.use.ar), L(lang, x.test.en, x.test.ar)]; })
          .concat((d.MINE || []).map(function (x) { return [L(lang, x.en, x.ar), L(lang, 'Yours', 'إضافتك'), L(lang, x.comp.en, x.comp.ar), '-', x.gsm ? x.gsm + ' gsm' : '-', x.width ? L(lang, x.width + ' cm wide', x.width + ' سم عرض') : '-', x.supplier || '']; })) },
      (d.MINE && d.MINE.length ? { title: L(lang, 'Materials you added', 'مواد ضفتها بنفسك'), head: [L(lang, 'Material', 'المادة'), L(lang, 'Yarn and weight', 'الخيط والوزن'), L(lang, 'Width', 'العرض'), L(lang, 'Shrinkage', 'الانكماش'), L(lang, 'Price per kilo', 'سعر الكيلو'), L(lang, 'Shirts from one kilo', 'قمصان من الكيلو'), L(lang, 'Direction', 'الاتجاه'), L(lang, 'Smallest order', 'أقل كمية'), L(lang, 'Lead time', 'مدة التوريد'), L(lang, 'Supplier', 'المورد'), L(lang, 'Defects and notes', 'العيوب والملاحظات')],
        rows: d.MINE.map(function (x) { return [L(lang, x.en, x.ar) + (x.retired ? ' (' + L(lang, 'retired', 'موقوفة') + ')' : '') + (L(lang, x.comp.en, x.comp.ar) ? ' - ' + L(lang, x.comp.en, x.comp.ar) : ''),
          (x.yarnTxt ? x.yarnTxt + ' \u00b7 ' : '') + (x.gsm ? x.gsm + ' gsm' : '-'),
          x.width ? x.width + ' cm' : '-', x.shrink ? x.shrink + '%' : '-', x.priceKg ? egp(x.priceKg, lang) : '-', x.shirtsKg ? n(x.shirtsKg, 2) : '-',
          (x.nap === true ? L(lang, 'has a direction', 'له اتجاه') : x.nap === false ? L(lang, 'no direction', 'مفيش اتجاه') : '-'),
          x.moq ? n(x.moq, 0) : '-', x.lead ? n(x.lead, 0) + ' ' + L(lang, 'days', 'يوم') : '-',
          x.supplier || '-', [x.defect, x.note].filter(Boolean).join(' \u00b7 ') || '-']; }) } : null),
      { title: L(lang, 'Check the roll when it arrives (chapters 6 and 13)', 'افحص الرول لما يوصل (فصل 6 و13)'), head: [L(lang, 'Check', 'الفحص'), L(lang, 'How to do it', 'إزاي تعمله')],
        rows: (d.ROLL || []).map(function (x) { return [L(lang, x.h.en, x.h.ar), L(lang, x.en, x.ar)]; }) },
      { title: L(lang, 'What to ask the fabric supplier (chapters 10 and 13)', 'تسأل مورد القماش إيه (فصل 10 و13)'), head: [L(lang, 'The question', 'السؤال'), L(lang, 'Why it matters', 'بيفرق في إيه')],
        rows: (d.ASK || []).map(function (x) { return [L(lang, x.q.en, x.q.ar), L(lang, x.en, x.ar)]; }) },
      { title: L(lang, 'Blends (chapter 5)', 'الخلطات (فصل 5)'), head: [L(lang, 'Blend', 'الخلطة'), L(lang, 'What it means', 'معناها')],
        rows: d.BLENDS.map(function (b) { return [L(lang, b.b.en, b.b.ar), L(lang, b.en, b.ar)]; }) },
      { title: L(lang, 'Dyeing and finishing (chapter 6)', 'الصباغة والتجهيز (فصل 6)'), head: [L(lang, 'Finishing', 'التجهيز'), L(lang, 'What to ask for', 'تطلب إيه')],
        rows: d.FINS.map(function (x) { return [L(lang, x.f.en, x.f.ar), L(lang, x.en, x.ar)]; }) },
      { title: L(lang, 'The four tests you do yourself (chapters 6 and 15)', 'الأربع اختبارات اللي تعملها بنفسك (فصل 6 و15)'), head: [L(lang, 'Test', 'الاختبار'), L(lang, 'How', 'إزاي')],
        rows: d.TESTS.map(function (x) { return [L(lang, x.h.en, x.h.ar), L(lang, x.en, x.ar)]; }) },
      { title: L(lang, 'Trims worth insisting on (chapter 7)', 'الإكسسوارات اللي تتمسك بيها (فصل 7)'), head: [L(lang, 'Trim', 'الإكسسوار'), L(lang, 'What to write', 'تكتب إيه')],
        rows: d.TRIMS.map(function (x) { return [L(lang, x.tr.en, x.tr.ar), L(lang, x.d.en, x.d.ar)]; }) }
    ];

    sec = sec.filter(function (x) { return !!x; });
    return {
      title: L(lang, 'Fabrics and what a kilo really gives', 'الأقمشة والكيلو بيدي كام قميص'),
      subtitle: head(lang, 'Book chapters 5, 6, 7, 13, 15 and 17', 'فصول الكتاب 5، 6، 7، 13، 15، 17'),
      file: L(lang, 'telegant-fabrics-en', 'telegant-fabrics-ar'),
      kpis: kpis, sections: sec
    };
  }

  /* ---------------- cost and price (chapters 17 and 18) ---------------- */
  async function cost(lang) {
    var C = window.TGCost;
    if (!C || !C.pdfData) throw new Error(L(lang, 'The Cost tab is not loaded.', 'تاب التكلفة مش محمّل.'));
    var d = await C.pdfData();
    if (d.err) throw new Error(d.err);
    var sh = d.shared || {};
    var entered = [
      [L(lang, 'Monthly running costs (fixed)', 'المصاريف الشهرية الثابتة'), money(sh.fixed, lang)],
      [L(lang, 'Shirts you sell in a month (volume)', 'قمصان تبيعها في الشهر'), sh.volume ? n(sh.volume, 0) : empty(lang)],
      [L(lang, 'Ad cost per order', 'تكلفة الإعلان لكل طلب'), money(sh.cac, lang)],
      [L(lang, 'Payment fee (%)', 'نسبة رسوم الدفع (%)'), sh.payPct ? n(sh.payPct, 2) + '%' : empty(lang)],
      [L(lang, 'Fixed payment fee per order', 'رسم دفع ثابت لكل طلب'), money(sh.payFixed, lang)],
      [L(lang, 'Cash on delivery fee', 'رسم الدفع عند الاستلام'), money(sh.cod, lang)],
      [L(lang, 'Returns (%)', 'نسبة المرتجعات (%)'), sh.retPct ? n(sh.retPct, 1) + '%' : empty(lang)],
      [L(lang, 'What a return costs you', 'تكلفة المرتجع'), money(sh.retLoss, lang)]
    ];
    var sec = [{ title: L(lang, 'The costs you entered', 'التكاليف اللي دخّلتها'), head: [L(lang, 'Item', 'البند'), L(lang, 'Value', 'القيمة')], rows: entered }];

    if (!d.rows.length) {
      sec.push({ title: L(lang, 'Products', 'المنتجات'), head: [L(lang, 'Result', 'النتيجة')],
        rows: [[L(lang, 'No product is set up yet, so there is no price to work out. Add a product in the shop, then export again.', 'مفيش منتج متسجل لسه، فمفيش سعر يتحسب. ضيف منتج في المتجر وبعدين اطبع تاني.')]] });
    }

    d.rows.forEach(function (r) {
      var c0 = r.c0;
      sec.push({
        title: r.name + ' \u00b7 ' + L(lang, 'what one shirt costs', 'تكلفة القميص الواحد'),
        head: [L(lang, 'Line', 'البند'), L(lang, 'Per shirt', 'للقميص')],
        rows: [
          [L(lang, 'Fabric, with the book\'s 5% waste', 'القماش، مع 5% هالك حسب الكتاب'), money(c0.fabric, lang)],
          [L(lang, 'Making at the factory', 'المصنعية عند المصنع'), money(c0.it.cmt, lang)],
          [L(lang, 'Trims (labels, thread, packing)', 'الإكسسوارات (تيكت، خيط، تغليف)'), money(c0.it.trims, lang)],
          [L(lang, 'Inbound shipping per shirt', 'الشحن الوارد للقميص'), money(c0.it.inbound, lang)],
          [L(lang, 'Landed cost', 'التكلفة الواصلة'), money(c0.landed, lang)],
          [L(lang, 'Your share of the monthly costs', 'نصيب القميص من المصاريف الشهرية'), money(c0.overhead, lang)],
          [L(lang, 'Ad cost per order', 'تكلفة الإعلان لكل طلب'), money(c0.ads, lang)],
          [L(lang, 'Payment fees', 'رسوم الدفع'), money(c0.fees, lang)],
          [L(lang, 'Returns', 'المرتجعات'), money(c0.returns, lang)],
          [L(lang, 'Real cost of one shirt', 'التكلفة الحقيقية للقميص'), money(c0.real, lang)]
        ]
      });
      if (r.rec) {
        sec.push({
          title: r.name + ' \u00b7 ' + L(lang, 'the price ladder (chapter 18)', 'سلم السعر (فصل 18)'),
          head: [L(lang, 'Multiplier on landed cost', 'المضاعف على التكلفة الواصلة'), L(lang, 'Price', 'السعر'), L(lang, 'Profit per shirt', 'الربح للقميص'), L(lang, 'Margin', 'هامش الربح'), L(lang, 'Shirts to cover the month', 'قمصان تغطي الشهر')],
          rows: r.ladder.map(function (x) {
            return [x.m + 'x' + (x.price === r.rec.price ? '  \u2605' : ''), egp(x.price, lang), egp(x.profit, lang), pct(x.margin), x.units ? n(x.units, 0) : empty(lang)];
          }).concat([[
            L(lang, 'Picked', 'الاختيار'), egp(r.rec.price, lang), egp(r.rec.profit, lang), pct(r.rec.margin),
            r.rec.underFloor ? L(lang, 'Below the book\'s 50% floor at every step', 'تحت حد الـ 50% في كل الدرجات') : L(lang, 'Highest profit per shirt above the 50% floor', 'أعلى ربح للقميص وفوق حد الـ 50%')
          ]])
        });
      } else {
        sec.push({ title: r.name, head: [L(lang, 'Result', 'النتيجة')],
          rows: [[L(lang, 'No fabric or making price entered for this product yet, so no price can be worked out.', 'مفيش سعر قماش أو مصنعية متسجلين للمنتج ده، فمفيش سعر يتحسب.')]] });
      }
    });

    return {
      title: L(lang, 'Cost and price per shirt', 'تكلفة وسعر القميص'),
      subtitle: head(lang, 'Book chapters 17 and 18', 'فصلي الكتاب 17 و18'),
      file: L(lang, 'telegant-cost-en', 'telegant-cost-ar'),
      kpis: [
        [L(lang, 'Products priced', 'منتجات مسعّرة'), n(d.rows.length, 0), ''],
        [L(lang, 'Monthly fixed costs', 'المصاريف الشهرية'), money(sh.fixed, lang), ''],
        [L(lang, 'The book\'s floor', 'حد الكتاب'), '50%', L(lang, 'margin below this is refused', 'الهامش تحت كده مرفوض')]
      ],
      sections: sec
    };
  }

  /* ---------------- factory and receiving (chapters 11, 14) ---------------- */
  async function factory(lang) {
    var F = window.TGFactory;
    if (!F || !F.pdfData) throw new Error(L(lang, 'The Factory tab is not loaded.', 'تاب المصنع مش محمّل.'));
    var d = await F.pdfData(), B = d.BOOK, f = d.F;
    if (d.err) throw new Error(d.err);

    var facRows = f.factories.length ? f.factories.map(function (x) {
      return [x.name || empty(lang), money(x.price, lang), x.lead ? n(x.lead, 0) + ' ' + L(lang, 'days', 'يوم') : empty(lang), x.moq ? n(x.moq, 0) : empty(lang), x.note || ''];
    }) : [[L(lang, 'No factory entered yet.', 'مفيش مصنع متسجل لسه.'), '', '', '', '']];

    var terms = [
      [L(lang, 'Minimum order', 'أقل كمية للطلب'), n(B.moq, 0) + ' ' + L(lang, 'pieces (chapter 11)', 'قطعة (فصل 11)')],
      [L(lang, 'Late delivery', 'التأخير في التسليم'), L(lang, '1% of the invoice for every late day, capped at 20% (chapter 11)', '1% من الفاتورة عن كل يوم تأخير، بحد أقصى 20% (فصل 11)')],
      [L(lang, 'Cancel the order', 'إلغاء الطلب'), L(lang, 'after 20 late days, and you recover the deposit (chapter 11)', 'بعد 20 يوم تأخير، وتسترجع المقدم (فصل 11)')],
      [L(lang, 'Export price', 'سعر التصدير'), L(lang, 'FOB is 20-30% above the local price (chapter 11)', 'FOB أعلى من السعر المحلي بـ 20-30% (فصل 11)')],
      [L(lang, 'Stitches', 'الغرز'), n(B.spi, 0) + ' ' + L(lang, 'per inch (chapter 11)', 'غرزة في البوصة (فصل 11)')],
      [L(lang, 'Shrinkage refused above', 'الانكماش المرفوض'), n(B.shrinkReject, 0) + '% ' + L(lang, 'in length (chapters 12 and 15)', 'في الطول (فصل 12 و15)')],
      [L(lang, 'Sample to inspect', 'العينة اللي تفحصها'), B.sample.map(function (s) { return s.qty + ' \u2192 ' + s.pull; }).join('  \u00b7  ') + ' ' + L(lang, '(chapter 14)', '(فصل 14)')],
      [L(lang, 'Stop the delivery at', 'أوقف الاستلام عند'), n(B.rejectIn80, 0) + ' ' + L(lang, 'major defects in 80 pieces (chapter 14)', 'عيب جسيم في 80 قطعة (فصل 14)')],
      [L(lang, 'Measure per size', 'قِس لكل مقاس'), n(B.measurePerSize, 0) + ' ' + L(lang, 'pieces (chapter 14)', 'قطع (فصل 14)')],
      [L(lang, 'Tolerance', 'السماحية'), 'chest \u00b1' + B.tol.chest + ' \u00b7 length \u00b1' + B.tol.length + ' \u00b7 shoulder \u00b1' + B.tol.shoulder + ' \u00b7 sleeve \u00b1' + B.tol.sleeve + ' \u00b7 neck \u00b1' + B.tol.neck + ' cm']
    ];

    var samples = f.samples.length ? f.samples.map(function (s) {
      var fac = (f.factories.filter(function (x) { return String(x.id) === String(s.factory); })[0] || {}).name || '';
      return [fac || empty(lang), s.date || empty(lang), s.spi ? n(s.spi, 0) : empty(lang), s.shrink != null ? n(s.shrink, 1) + '%' : empty(lang), s.ok === false ? L(lang, 'Refused', 'مرفوض') : L(lang, 'Accepted', 'مقبول')];
    }) : [[L(lang, 'No golden sample signed off yet.', 'مفيش عينة ذهبية متوقعة لسه.'), '', '', '', '']];

    var sec = [
      { title: L(lang, 'Your factories', 'مصانعك'), head: [L(lang, 'Factory', 'المصنع'), L(lang, 'Making price', 'المصنعية'), L(lang, 'Lead time', 'مدة التنفيذ'), L(lang, 'MOQ', 'أقل كمية'), L(lang, 'Note', 'ملاحظة')], rows: facRows },
      { title: L(lang, 'The book\'s terms, chapter by chapter', 'شروط الكتاب، فصل بفصل'), head: [L(lang, 'Item', 'البند'), L(lang, 'What the book says', 'الكتاب بيقول إيه')], rows: terms },
      { title: L(lang, 'Golden sample sign-offs', 'توقيعات العينة الذهبية'), head: [L(lang, 'Factory', 'المصنع'), L(lang, 'Date', 'التاريخ'), L(lang, 'Stitches per inch', 'غرزة في البوصة'), L(lang, 'Shrinkage', 'الانكماش'), L(lang, 'Decision', 'القرار')], rows: samples }
    ];

    var R = f.receipts.length ? f.receipts[f.receipts.length - 1] : null;
    if (R) {
      var fac = (f.factories.filter(function (x) { return String(x.id) === String(R.factory); })[0] || {});
      var pull = Number(R.pull) || 0;
      var price = Number(fac.price) || 0;
      var claimPieces = (Number(R.repair) || 0) * price;
      var lateRaw = (Number(R.invoice) || 0) * (B.latePerDay / 100) * (Number(R.late) || 0);
      var late = Math.min(lateRaw, (Number(R.invoice) || 0) * (B.lateCap / 100));
      var verdict = Number(R.crit) > 0 ? L(lang, 'Refused: a critical defect', 'مرفوض - المصنع يعيدها على حسابه')
        : (Number(R.major) >= B.rejectIn80 && pull >= 80 ? L(lang, 'Stopped: the factory re-checks 100% at its own cost', 'أوقف الاستلام - المصنع يعيد فحص 100% على حسابه')
          : L(lang, 'Accepted with notes', 'مقبول بملاحظات'));
      var meas = R.m || {}, mtot = 0;
      var mrows = [];
      Object.keys(meas).forEach(function (k) { Object.keys(meas[k] || {}).forEach(function (p) { mtot += Number(meas[k][p]) || 0; }); });
      sec.push({
        title: L(lang, 'The last receiving sheet', 'آخر ورقة استلام'),
        head: [L(lang, 'Item', 'البند'), L(lang, 'Value', 'القيمة')],
        rows: [
          [L(lang, 'Factory', 'المصنع'), fac.name || empty(lang)],
          [L(lang, 'Date', 'التاريخ'), R.date || empty(lang)],
          [L(lang, 'Pieces in the order', 'قطع الطلبية'), R.qty ? n(R.qty, 0) : empty(lang)],
          [L(lang, 'Pieces to inspect', 'القطع اللي تفتحها للفحص'), pull ? n(pull, 0) : empty(lang)],
          [L(lang, 'Critical defects', 'عيوب حرجة'), R.crit != null ? n(R.crit, 0) : empty(lang)],
          [L(lang, 'Major defects', 'عيوب كبيرة'), R.major != null ? n(R.major, 0) : empty(lang)],
          [L(lang, 'Minor defects', 'عيوب صغيرة'), R.minor != null ? n(R.minor, 0) : empty(lang)],
          [L(lang, 'Measurements taken', 'قياسات متاخدة'), n(mtot, 0)],
          [L(lang, 'Verdict', 'القرار'), verdict],
          [L(lang, 'Claim for pieces to repair', 'مطالبة القطع اللي تتصلح'), money(claimPieces, lang)],
          [L(lang, 'Late penalty', 'غرامة التأخير'), money(late, lang)],
          [L(lang, 'Total claim', 'إجمالي المطالبة'), money(claimPieces + late, lang)]
        ]
      });
    } else {
      sec.push({ title: L(lang, 'The last receiving sheet', 'آخر ورقة استلام'), head: [L(lang, 'Result', 'النتيجة')],
        rows: [[L(lang, 'No receiving sheet filled in yet. Open Factory and receiving, fill the sheet for a delivery, then export again.', 'مفيش ورقة استلام متسجلة لسه. افتح تاب المصنع والاستلام، املا الورقة لشحنة، واطبع تاني.')]] });
    }

    return {
      title: L(lang, 'Factories and receiving', 'المصانع والاستلام'),
      subtitle: head(lang, 'Book chapters 11 and 14', 'فصلي الكتاب 11 و14'),
      file: L(lang, 'telegant-factory-en', 'telegant-factory-ar'),
      kpis: [
        [L(lang, 'Factories on file', 'مصانع متسجلة'), n(f.factories.length, 0), ''],
        [L(lang, 'Golden samples', 'عينات ذهبية'), n(f.samples.length, 0), ''],
        [L(lang, 'Receiving sheets', 'أوراق استلام'), n(f.receipts.length, 0), '']
      ],
      sections: sec
    };
  }

  /* ---------------- the golden sample sign-off (chapter 12) ---------------- */
  async function golden(lang, id) {
    var F = window.TGFactory;
    if (!F || !F.pdfData) throw new Error(L(lang, 'The Factory tab is not loaded.', 'تاب المصنع مش محمّل.'));
    var d = await F.pdfData(), B = d.BOOK, f = d.F;
    var approved = f.samples.filter(function (x) { return x.status === 'approved'; });
    var rec = id ? (f.samples.filter(function (x) { return String(x.id) === String(id); })[0] || null)
      : (approved.length ? approved[approved.length - 1] : (f.samples.length ? f.samples[f.samples.length - 1] : null));
    var fac = rec ? ((f.factories.filter(function (x) { return String(x.id) === String(rec.factory); })[0] || {}).name || '') : '';
    var sec = [];
    if (rec && rec.status === 'refused') {
      var why = rec.reason || '';
      var failed = [['fabric', L(lang, 'Fabric as agreed', 'القماش زي المتفق عليه')], ['stitch', L(lang, 'Stitching clean', 'الخياطة نظيفة')],
        ['sym', L(lang, 'Symmetry', 'التماثل')], ['print', L(lang, 'Print or embroidery', 'الطبع أو التطريز')],
        ['bleed', L(lang, 'No colour bleed', 'مفيش نزول لون')], ['spiral', L(lang, 'No twist in the side seam', 'مفيش فتلة في الجنب')]]
        .filter(function (c) { return !rec[c[0]]; }).map(function (c) { return [c[1], L(lang, 'Did not pass', 'مش مقبول')]; });
      sec.push({ title: L(lang, 'The sample was not approved', 'العينة مااتقبلتش'), head: [L(lang, 'Item', 'البند'), L(lang, 'Value', 'القيمة')], rows: [
        [L(lang, 'Factory', 'المصنع'), fac || '-'],
        [L(lang, 'Date of the check', 'تاريخ الفحص'), dd(rec.date)],
        [L(lang, 'Result', 'النتيجة'), rec.decision === 'reject' ? L(lang, 'Rejected', 'مرفوضة') : L(lang, 'Sent back with comments', 'رجعت بملاحظات')],
        [L(lang, 'Why, or what has to change', 'السبب، أو اللي لازم يتغير'), why || L(lang, 'not written down', 'مش مكتوب')],
        [L(lang, 'Stitches per inch counted', 'الغرز في البوصة اللي اتعدت'), rec.spi ? n(rec.spi, 0) : '-'],
        [L(lang, 'Shrinkage measured', 'الانكماش المقيس'), rec.shrink ? n(rec.shrink, 1) + '%' : '-']
      ] });
      if (failed.length) sec.push({ title: L(lang, 'What did not pass', 'اللي ماعدّاش'), head: [L(lang, 'Check', 'الفحص'), L(lang, 'Result', 'النتيجة')], rows: failed });
      sec.push({ title: L(lang, 'What this means', 'ده معناه إيه'), head: [L(lang, 'Note', 'ملاحظة')], rows: [[L(lang,
        'This factory is not cleared to produce on this sample. Make the changes above, bring a new sample, and sign it off; the earlier check stays on file.',
        'المصنع ده مش معتمد للإنتاج على العينة دي. اعمل التعديلات اللي فوق، هات عينة جديدة، ووقّعها؛ الفحص القديم بيفضل محفوظ.')]] });
    } else if (!rec || rec.status !== 'approved') {
      sec.push({ title: L(lang, 'The signed sample', 'العينة الموقعة'), head: [L(lang, 'Result', 'النتيجة')], rows: [
        [L(lang, 'No golden sample is signed off yet, so there is nothing to send a factory and no approved reference to measure a delivery against. Fill the sample on the Factory and receiving tab and press "Sign off as the approved reference".',
          'مفيش عينة ذهبية موقعة لسه، فمفيش حاجة تتبعت للمصنع ومفيش مرجع معتمد تتقاس عليه الشحنة. املا العينة في تاب المصنع والاستلام واضغط "وقّع كالمرجع المعتمد".')]] });
    } else {
      var checks = [['fabric', L(lang, 'Fabric as agreed', 'القماش زي المتفق عليه')], ['stitch', L(lang, 'Stitching clean', 'الخياطة نظيفة')],
        ['sym', L(lang, 'Symmetry', 'التماثل')], ['print', L(lang, 'Print or embroidery', 'الطبع أو التطريز')],
        ['bleed', L(lang, 'No colour bleed', 'مفيش نزول لون')], ['spiral', L(lang, 'No twist in the side seam', 'مفيش فتلة في الجنب')]];
      var m = rec.m || {}, rows = Object.keys(m).map(function (k) {
        var c = m[k];
        return [c.label || k, c.chest, c.length, c.shoulder, c.sleeve, c.neck];
      });
      sec.push({ title: L(lang, 'The sample', 'العينة'), head: [L(lang, 'Item', 'البند'), L(lang, 'Value', 'القيمة')], rows: [
        [L(lang, 'Factory', 'المصنع'), fac || '-'],
        [L(lang, 'Sample type', 'نوع العينة'), rec.kind || '-'],
        [L(lang, 'Date signed', 'تاريخ التوقيع'), dd(rec.date)],
        [L(lang, 'Revision', 'نسخة'), n(rec.rev || 1, 0)],
        [L(lang, 'Stitches per inch', 'غرز في البوصة'), rec.spi ? n(rec.spi, 0) : '-'],
        [L(lang, 'Shrinkage measured', 'الانكماش المقيس'), rec.shrink ? n(rec.shrink, 1) + '%' : '-'],
        [L(lang, 'What changed since the last sign-off', 'اللي اتغير عن التوقيع اللي قبله'), rec.changes || '-']
      ] });
      sec.push({ title: L(lang, 'What the factory signed for', 'المصنع وقّع على إيه'), head: [L(lang, 'Check', 'الفحص'), L(lang, 'Result', 'النتيجة')],
        rows: checks.map(function (c) { return [c[1], rec[c[0]] ? L(lang, 'Passed', 'مقبول') : L(lang, 'Not passed', 'مش مقبول')]; }) });
      sec.push({ title: L(lang, 'The measurements this sample fixes', 'القياسات اللي العينة دي بتثبتها'), head: [L(lang, 'Size', 'المقاس'), L(lang, 'Chest', 'الصدر'), L(lang, 'Length', 'الطول'), L(lang, 'Shoulder', 'الكتف'), L(lang, 'Sleeve', 'الكم'), L(lang, 'Neck', 'الرقبة')], rows: rows });
      var tol = rec.tol || B.tol;
      sec.push({ title: L(lang, 'What every later delivery is judged by', 'الشحنات الجاية بتتقاس على إيه'), head: [L(lang, 'Rule', 'القاعدة'), L(lang, 'Value', 'القيمة')], rows: [
        [L(lang, 'Tolerance', 'السماحية'), 'chest \u00b1' + tol.chest + ' \u00b7 length \u00b1' + tol.length + ' \u00b7 shoulder \u00b1' + tol.shoulder + ' \u00b7 sleeve \u00b1' + tol.sleeve + ' \u00b7 neck \u00b1' + tol.neck + ' cm'],
        [L(lang, 'Shrinkage refused above', 'الانكماش المرفوض فوق'), n(rec.shrinkLimit || B.shrinkReject, 0) + '%'],
        [L(lang, 'Stitches per inch', 'غرز في البوصة'), n(rec.spi, 0)],
        [L(lang, 'Stop the delivery at', 'أوقف الاستلام عند'), n(B.rejectIn80, 0) + ' ' + L(lang, 'major defects in 80 pieces (chapter 14)', 'عيب جسيم في 80 قطعة (فصل 14)')],
        [L(lang, 'This sheet replaces', 'الورقة دي بديلة عن'), L(lang, 'nothing: earlier sign-offs stay on file and stay visible', 'مفيش: التوقيعات القديمة بتفضل محفوظة وظاهرة')]
      ] });
    }
    return {
      title: L(lang, 'Golden sample sign-off', 'توقيع العينة الذهبية'),
      subtitle: head(lang, 'Book chapter 12', 'فصل الكتاب 12') + (fac ? ' \u00b7 ' + fac : ''),
      file: L(lang, 'telegant-golden-sample-en', 'telegant-golden-sample-ar'),
      kpis: rec && rec.status === 'approved' ? [
        [L(lang, 'Factory', 'المصنع'), fac || '-', ''],
        [L(lang, 'Signed on', 'موقّعة بتاريخ'), dd(rec.date), L(lang, 'rev ', 'النسخة ') + n(rec.rev || 1, 0)],
        [L(lang, 'Stitches per inch', 'غرز في البوصة'), n(rec.spi, 0), L(lang, 'the book: 12', 'الكتاب: 12')]
      ] : [],
      sections: sec
    };
  }

  /* ---------------- grading (chapter 9) ---------------- */
  function grading(lang, ex) {
    var ch = (window.TGSizes && TGSizes.chart) || {}, ord = (window.TGSizes && TGSizes.order) || ['s', 'm', 'l', 'xl', 'xxl'];
    var P = window.TGPattern;
    var sh = (ex && ex.sh) || '1';
    var rows = ord.filter(function (k) { return ch[k]; }).map(function (k) {
      var c = ch[k];
      return [c.label, c.chest != null ? c.chest : '', c.length != null ? c.length : '', c.shoulder != null ? c.shoulder : '', c.sleeve != null ? c.sleeve : '', c.neck != null ? c.neck : ''];
    });
    var steps = [
      [L(lang, 'Chest (half, flat)', 'الصدر (نصف)'), L(lang, '2 cm a size; the chapter allows 4 or 5 cm on the full circle', '2 سم لكل مقاس؛ والفصل بيسمح 4 أو 5 سم على المحيط'), 'ch9'],
      [L(lang, 'Body length', 'طول الجسم'), L(lang, '2 cm a size, then 1 cm after XL', '2 سم لكل مقاس، وبعد XL بيبقى 1 سم'), 'ch9'],
      [L(lang, 'Shoulder', 'الكتف'), (sh === '2' ? L(lang, '2 cm a size - the example table in the same chapter', '2 سم لكل مقاس - جدول المثال في نفس الفصل') : L(lang, '1 cm a size - the chapter text', '1 سم لكل مقاس - نص الفصل')), 'ch9'],
      [L(lang, 'Sleeve', 'الكم'), L(lang, '1 cm a size', '1 سم لكل مقاس'), 'ch9'],
      [L(lang, 'Neck opening', 'فتحة الرقبة'), L(lang, '0.5 cm a size', '0.5 سم لكل مقاس'), 'ch9']
    ];
    var two = [
      [L(lang, 'Shoulder step', 'خطوة الكتف'), L(lang, '1 cm - chapter 9 text', '1 سم - نص فصل 9'), L(lang, '2 cm - chapter 9 example table', '2 سم - جدول المثال في فصل 9')],
      [L(lang, 'Shrinkage allowance', 'بدل الانكماش'), L(lang, 'Exact - chapter 15 (70 cm becomes 73.5 at 5%)', 'بالظبط - فصل 15 (70 سم تبقى 73.5 عند 5%)'), L(lang, 'Rounded up - chapter 8 (70 cm becomes 74)', 'لأعلى - فصل 8 (70 سم تبقى 74)')]
    ];
    var TOL = { chest: 1.5, length: 1.5, shoulder: 1.0, sleeve: 1.0, neck: 0.5 };   /* the book's chapter 9 sheet */
    return {
      title: L(lang, 'The size chart and how it grades', 'جدول المقاسات والتدرّج'),
      subtitle: head(lang, 'Book chapter 9', 'فصل الكتاب 9'),
      file: L(lang, 'telegant-grading-en', 'telegant-grading-ar'),
      kpis: [
        [L(lang, 'Sizes on the chart', 'مقاسات الجدول'), n(rows.length, 0), ''],
        [L(lang, 'Shoulder step in use', 'خطوة الكتف المستخدمة'), sh + ' cm', ''],
        [L(lang, 'Tolerances', 'السماحيات'), 'chest \u00b1' + TOL.chest + ' \u00b7 length \u00b1' + TOL.length, L(lang, 'shoulder \u00b1' + TOL.shoulder + ' \u00b7 sleeve \u00b1' + TOL.sleeve + ' \u00b7 neck \u00b1' + TOL.neck + ' cm', 'الكتف \u00b1' + TOL.shoulder + ' \u00b7 الكم \u00b1' + TOL.sleeve + ' \u00b7 الرقبة \u00b1' + TOL.neck + ' سم')]
      ],
      sections: [
        { title: L(lang, 'The chart, in centimetres, flat', 'الجدول بالسنتيمتر، مسطح'), head: [L(lang, 'Size', 'المقاس'), L(lang, 'Chest', 'الصدر'), L(lang, 'Length', 'الطول'), L(lang, 'Shoulder', 'الكتف'), L(lang, 'Sleeve', 'الكم'), L(lang, 'Neck', 'الرقبة')], rows: rows },
        { title: L(lang, 'How the book grades up (chapter 9)', 'التدرّج حسب الكتاب (فصل 9)'), head: [L(lang, 'Point', 'النقطة'), L(lang, 'Step', 'الخطوة'), L(lang, 'Chapter', 'الفصل')], rows: steps },
        { title: L(lang, 'The two places the book gives two answers', 'المكانين اللي الكتاب بيدي فيهم إجابتين'), head: [L(lang, 'Question', 'السؤال'), L(lang, 'One answer', 'إجابة'), L(lang, 'The other', 'الإجابة التانية')], rows: two }
      ]
    };
  }

  /* ---------------- the spec sheet (chapter 9) ---------------- */
  async function spec(lang, ex) {
    var P = window.TGPattern;
    if (!P || !P.grading) throw new Error(L(lang, 'The pattern maker is not loaded.', 'الباترون مش محمّل.'));
    var m = ex && ex.m, size = (ex && ex.size) || 'm', sh = (ex && ex.sh) || '1';
    var pctv = ex && ex.pct != null ? Number(ex.pct) : 5, mode = (ex && ex.mode) || 'exact';
    var sec = [];
    var kpis = [];
    if (m) {
      var G = P.grading(m, size === 'custom' ? 'm' : size, { shoulder: sh });
      var head2 = [L(lang, 'Point of measure', 'نقطة القياس'), L(lang, 'Tolerance \u00b1 cm', 'السماحية \u00b1 سم')].concat(G.sizes.map(function (x, i) { return x + (i === G.master ? ' \u2605' : ''); }));
      var rows = G.rows.map(function (r) { return [L(lang, r.en, r.ar), '\u00b1' + r.tol.toFixed(1)].concat(r.vals); });
      var raw = Number(m.length) * (1 + pctv / 100), cut = mode === 'round' ? Math.ceil(raw) : Math.round(raw * 10) / 10;
      kpis = [
        [L(lang, 'Size measured', 'المقاس المقيس'), (G.sizes[G.master] || ''), ''],
        [L(lang, 'Chest, flat', 'الصدر مسطح'), n(m.chest, 1) + ' cm', ''],
        [L(lang, 'Length to cut', 'الطول للقص'), n(cut, 1) + ' cm', L(lang, 'with ' + n(pctv, 1) + '% shrinkage', 'مع ' + n(pctv, 1) + '% انكماش')]
      ];
      sec.push({ title: L(lang, 'The spec sheet the factory signs', 'ورقة المواصفات اللي المصنع بيوقّع عليها'), head: head2, rows: rows });
      sec.push({ title: L(lang, 'The book\'s rules on this sheet', 'قواعد الكتاب على الورقة دي'), head: [L(lang, 'Rule', 'القاعدة')], rows: [
        [L(lang, 'Chest half 2 cm a size (the chapter allows 4 or 5 cm on the full circle), body length 2 cm and 1 cm after XL, shoulder ' + sh + ' cm, sleeve 1 cm, neck opening 0.5 cm. Any piece outside the tolerance is a defect. (chapter 9)',
          'الصدر نصفه 2 سم لكل مقاس (الفصل بيسمح 4 أو 5 على المحيط)، والطول 2 سم و1 سم بعد XL، والكتف ' + sh + ' سم، والكم 1 سم، وفتحة الرقبة 0.5 سم. أي قطعة بره السماحية تبقى عيب. (فصل 9)')],
        [L(lang, 'Egyptian fit: keep the body boxy from the armpit down, do not taper the waist except on a slim model, do not over-lengthen the shirt so it covers the seat, and from 2XL up add 2 cm at the waist only instead of scaling the shoulders. (chapter 9)',
          'القَصّة المصرية: سيب الجسم واسع من تحت الإبط، وماتضيّقش الوسط إلا في الموديل الضيّق، وماتطوّلش القميص لحد ما يغطي القعدة، ومن 2XL لفوق زوّد 2 سم في الوسط بس بدل تكبير الكتف. (فصل 9)')],
        [L(lang, 'Not from the book: the seam allowance, the grain line and the notches on the pattern PDF are standard practice. The book never mentions them; a factory needs them. (standard practice)',
          'مش من الكتاب: السماحية والخيط الطولي والعُقد على باترون الـ PDF عُرف قياسي. الكتاب مبيذكرهمش؛ المصنع محتاجهم. (عُرف قياسي)')]
      ] });
      sec.push({ title: L(lang, 'Shrinkage, and the two answers the book gives', 'الانكماش، والإجابتين اللي الكتاب بيديهم'), head: [L(lang, 'Item', 'البند'), L(lang, 'Value', 'القيمة')], rows: [
        [L(lang, 'Length before allowance', 'الطول قبل البدل'), n(m.length, 1) + ' cm'],
        [L(lang, 'Shrinkage in length', 'الانكماش في الطول'), n(pctv, 1) + '%'],
        [L(lang, 'Chapter 15, exact', 'فصل 15، بالظبط'), n(Math.round(Number(m.length) * (1 + pctv / 100) * 10) / 10, 1) + ' cm'],
        [L(lang, 'Chapter 8, rounded up', 'فصل 8، لأعلى'), Math.ceil(raw) + ' cm'],
        [L(lang, 'You cut', 'انت بتقص'), n(cut, 1) + ' cm'],
        [L(lang, 'Shoulder step you chose', 'خطوة الكتف اللي اخترتها'), sh + ' cm (' + (sh === '2' ? L(lang, 'the chapter\'s example table', 'جدول المثال في الفصل') : L(lang, 'the chapter\'s text', 'نص الفصل')) + ')']
      ] });
    } else {
      sec.push({ title: L(lang, 'The spec sheet the factory signs', 'ورقة المواصفات اللي المصنع بيوقّع عليها'), head: [L(lang, 'Result', 'النتيجة')], rows: [
        [L(lang, 'No measurements are filled in yet, so there is no table to print. Open Pattern maker, fill the ten measurements (or pick a size), then export again. The rules below are the book\'s and do not depend on the numbers.',
          'مفيش قياسات متسجلة لسه، فمفيش جدول يطبع. افتح الباترون، املا العشر قياسات (أو اختار مقاس)، واطبع تاني. القواعد اللي تحت من الكتاب ومش متوقفة على الأرقام.')]] });
      sec.push({ title: L(lang, 'The book\'s rules on this sheet', 'قواعد الكتاب على الورقة دي'), head: [L(lang, 'Rule', 'القاعدة')], rows: [
        [L(lang, 'Five points, each with its tolerance: chest half 2 cm a size, length 2 cm and 1 cm after XL, shoulder ' + sh + ' cm, sleeve 1 cm, neck 0.5 cm. (chapter 9)',
          'خمس نقاط، ولكل واحدة سماحية: الصدر نصفه 2 سم لكل مقاس، والطول 2 سم و1 سم بعد XL، والكتف ' + sh + ' سم، والكم 1 سم، والرقبة 0.5 سم. (فصل 9)')],
        [L(lang, 'Tolerances: chest and length \u00b11.5 cm, shoulder and sleeve \u00b11.0 cm, neck \u00b10.5 cm. A piece outside them is a defect. (chapter 9)',
          'السماحيات: الصدر والطول \u00b11.5 سم، الكتف والكم \u00b11.0 سم، الرقبة \u00b10.5 سم. أي قطعة بره تبقى عيب. (فصل 9)')]
      ] });
    }
    var refLine = '';
    try {
      var fd = await window.TGFactory.pdfData(), ap = null;
      (fd.F.samples || []).forEach(function (x) { if (x.status === 'approved') ap = x; });
      if (ap) {
        var fname = ((fd.F.factories || []).filter(function (x) { return String(x.id) === String(ap.factory); })[0] || {}).name || '';
        refLine = L(lang, 'This sheet is measured against the golden sample signed on ' + dd(ap.date) + ' (rev ' + (ap.rev || 1) + ')' + (fname ? ' for ' + fname : '') + '.',
          'الورقة دي بتتقاس على العينة الذهبية الموقعة في ' + dd(ap.date) + ' (نسخة ' + (ap.rev || 1) + ')' + (fname ? ' لمصنع ' + fname : '') + '.');
      } else {
        refLine = L(lang, 'No golden sample is signed off yet, so this sheet is not tied to an approved reference.',
          'مفيش عينة ذهبية موقعة لسه، فالورقة دي مش مربوطة بمرجع معتمد.');
      }
    } catch (e) { }
    if (refLine) sec.unshift({ title: L(lang, 'The approved reference', 'المرجع المعتمد'), head: [L(lang, 'Note', 'ملاحظة')], rows: [[refLine]] });
    return {
      title: L(lang, 'Spec sheet the factory signs', 'ورقة المواصفات اللي المصنع بيوقّع عليها'),
      subtitle: head(lang, 'Book chapter 9', 'فصل الكتاب 9'),
      file: L(lang, 'telegant-spec-sheet-en', 'telegant-spec-sheet-ar'),
      kpis: kpis, sections: sec
    };
  }

  /* ---------------- tools and rescue (chapters 9 and 16) ---------------- */
  function tools(lang) {
    var T = window.TGTools;
    if (!T || !T.data) throw new Error(L(lang, 'The Tools and rescue tab is not loaded.', 'تاب الأدوات والإنقاذ مش محمّل.'));
    var d = T.data(lang);
    var sec = [{
      title: L(lang, 'What this page is', 'الصفحة دي إيه'),
      head: [L(lang, 'Note', 'ملاحظة')],
      rows: [[d.lead]]
    }];
    d.secs.forEach(function (s) {
      sec.push({
        title: s.h + ' \u00b7 ' + s.src,
        head: [L(lang, 'Step', 'الخطوة'), L(lang, 'Do next, check, and what goes wrong', 'تعمل إيه بعدها، تراجع إيه، وإيه اللي بيبوظ')],
        rows: s.items.map(function (it) {
          var g = [d.next + ': ' + it.nx, d.check + ': ' + it.ck, d.skip + ': ' + it.sk];
          if (it.wn) g.push(d.when + ': ' + it.wn);
          var first = it.n + ' \u00b7 ' + it.t + '\n' + it.d + (it.wh ? '\n' + d.where + ': ' + it.wh : '');
          return [first, g.join('\n')];
        })
      });
    });
    return {
      title: d.title,
      subtitle: head(lang, 'Book chapters 9 and 16', 'فصل 9 و16 من الكتاب'),
      file: L(lang, 'telegant-tools-en', 'telegant-tools-ar'),
      sections: sec
    };
  }

  /* ---------------- run ---------------- */
  var EXTRA = null;
  function extra() {
    try { if (EXTRA) return EXTRA; return (window.TGBookPdfExtra && window.TGBookPdfExtra()) || {}; } catch (e) { return {}; }
  }

  async function go(kind, lang, fmt) {
    var specObj;
    try {
      if (kind === 'fabrics') specObj = fabrics(lang);
      else if (kind === 'cost') specObj = await cost(lang);
      else if (kind === 'factory') specObj = await factory(lang);
      else if (kind === 'grading') specObj = grading(lang, extra());
      else if (kind === 'golden') specObj = await golden(lang, extra().id);
      else if (kind === 'tools') specObj = tools(lang);
      else if (kind === 'spec') specObj = await spec(lang, extra());
      else throw new Error('Unknown page: ' + kind);
      specObj.lang = lang;
      if (fmt === 'xlsx') await window.TGReport.xlsx(specObj);
      else await window.TGReport.pdf(specObj);
      return true;
    } catch (e) {
      alert((e && e.message) || String(e));
      return false;
    }
  }

  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-bookpdf],[data-bookxlsx]') : null;
    if (!b) return;
    e.preventDefault();
    var xl = b.hasAttribute('data-bookxlsx');
    var p = String(b.getAttribute(xl ? 'data-bookxlsx' : 'data-bookpdf')).split('|');
    b.disabled = true;
    setTimeout(function () { b.disabled = false; }, 1500);
    go(p[0], p[1] === 'ar' ? 'ar' : 'en', xl ? 'xlsx' : 'pdf');
  });

  function goWith(kind, lang, fmt, details) { EXTRA = details || {}; return go(kind, lang, fmt).then(function (r) { EXTRA = null; return r; }, function (e) { EXTRA = null; throw e; }); }
  return { buttons: buttons, go: go, goWith: goWith };
})();
