/* TELEGANT - the registrations an Egyptian clothing business can need, as a sub-tab of Money > Tax.
   Each line says what the registration is, who issues it, what it gives him, whether it applies to him
   now, later or not at all, and where he records the number and the date once he has it. The numbers are
   saved with his tax settings (site_settings 'tax_cfg', key `regs`), so they open the same on his phone.

   Nothing here is invented: every line carries its issuer and a link. Where the position could not be
   settled from the issuer's own text it says so in plain words instead of stating it as fact.

   Loaded after tg-tax.js. tg-tax.js only calls in through window.TGReg, inside a try, so a problem here
   can never take the Tax tab down. */
window.TGReg = (function () {
  'use strict';

  var L = {
    title: ['Registrations your business can need', 'التسجيلات التي قد يحتاجها نشاطك'],
    note: ['Every registration an Egyptian business like yours can run into, with who issues it and what it gives you. Write the number and the date in the box when you have them: they save with your tax settings and open the same on your phone. Where the position could not be settled from the issuer\'s own text, the line says so instead of stating it as fact.', 'كل تسجيل قد يصادفه نشاط مصري مثل نشاطك، ومن يصدره وما يمنحه لك. اكتب الرقم والتاريخ في الخانة عندما يتوفران: يُحفظان مع إعداداتك الضريبية ويظهران كما هما على هاتفك. وحيث لم يتأكد الموقف من نص الجهة المصدرة، يقول السطر ذلك بدل تقديمه كحقيقة.'],
    what: ['What it is and what it gives you', 'ما هو وما يمنحه لك'], issuer: ['Who issues it', 'من يصدره'],
    now: ['Applies to you now', 'ينطبق عليك الآن'], later: ['When you register the company or grow', 'عند تسجيل الشركة أو التوسع'],
    no: ['Not applicable, with the reason', 'لا ينطبق، مع السبب'], check: ['Not settled, check before acting', 'غير محسوم، تحقق قبل الإقدام'],
    num: ['Number', 'الرقم'], date: ['Date', 'التاريخ'], save: ['Save', 'حفظ'], saved: ['Saved', 'تم الحفظ'],
    st_app: ['Application (filing)', 'التقديم'], st_reg: ['Registration', 'التسجيل'],
    src: ['Source', 'المصدر'], st_now: ['Now', 'الآن'], st_later: ['Later', 'لاحقاً'], st_no: ['Not for you', 'لا ينطبق'], st_check: ['Check', 'تحقق'],
    st_brand: ['Worth doing now', 'يستحق الآن'], why_now: ['Why now, not later', 'لماذا الآن لا لاحقاً'],
  };
  function lang() { try { return localStorage.getItem('tg_tax_lang') === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; } }
  function t(k) { var v = L[k]; if (!v) return k; return lang() === 'ar' ? v[1] : v[0]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function db() { return window.TG && window.TG.sb; }

  /* st: now | later | no | check.  Each row: key, name, issuer, what it gives, status, why, source */
  var ROWS = [
    { k: 'cr', st: 'now',
      en: ['Commercial register', 'Commercial Registry offices, under the Internal Trade Development Authority (ITDA). The extract is ordered through the ITDA portal.', 'The legal existence of the business, and the register number that every other paper asks for. It is the number that goes in the box in Settings.', 'Any activity needs it. A company gets its own entry when it is registered.'],
      ar: ['السجل التجاري', 'مكاتب السجل التجاري بجهاز تنمية التجارة الداخلية. يُطلب المستخرج من بوابة الجهاز.', 'الوجود القانوني للنشاط، ورقم السجل الذي تطلبه كل ورقة أخرى. وهو الرقم الذي يُكتب في خانة الإعدادات.', 'أي نشاط يحتاجه. والشركة تحصل على قيد خاص بها عند تسجيلها.'],
      src: 'ITDA, commercial registry services', url: 'https://itda.gov.eg/registry.aspx' },
    { k: 'tax', st: 'now',
      en: ['Tax card (tax registration number)', 'Egyptian Tax Authority.', 'The number that must appear on every invoice, and the file the Authority knows you by. Art 25 of the Unified Tax Procedures Law 206/2020: apply within 30 days of starting the activity, or of becoming subject to VAT.', 'From the day you start selling.'],
      ar: ['البطاقة الضريبية (رقم التسجيل الضريبي)', 'مصلحة الضرائب المصرية.', 'الرقم الذي يجب أن يظهر على كل فاتورة، والملف الذي تعرفك به المصلحة. المادة 25 من قانون الإجراءات الضريبية الموحد 206 لسنة 2020: التقدم خلال ثلاثين يوماً من بدء النشاط أو من تاريخ الخضوع للضريبة على القيمة المضافة.', 'من يوم بدء البيع.'],
      src: 'Law 206/2020, art 25', url: 'https://fahmqanon.com/laws/206-2020/25' },
    { k: 'vat', st: 'later',
      en: ['VAT registration', 'Egyptian Tax Authority.', 'A VAT registration number, and the duty to charge 14% and the right to reclaim the VAT you were charged. Art 16 of VAT Law 67/2016: register at 500,000 EGP of taxable sales in any 12 months, within 30 days. The VAT tab shows how far you are.', 'At 500,000 EGP of taxable sales in 12 months.'],
      ar: ['التسجيل في ضريبة القيمة المضافة', 'مصلحة الضرائب المصرية.', 'رقم تسجيل في الضريبة، وواجب تحصيل 14% وحق خصم الضريبة التي دفعتها. المادة 16 من قانون 67 لسنة 2016: التسجيل عند 500 ألف جنيه مبيعات خاضعة في أي 12 شهراً، خلال 30 يوماً. وصفحة الضريبة تُظهر كم بقي لك.', 'عند 500 ألف جنيه مبيعات خاضعة في 12 شهراً.'],
      src: 'VAT Law 67/2016, art 16', url: 'https://www.eta.gov.eg/sites/default/files/2024-02/Law-english-no.67-2016.pdf.pdf' },
    { k: 'chamber', st: 'check',
      en: ['Chamber of Commerce membership', 'The Federation of Egyptian Chambers of Commerce, through the chamber for the district.', 'A membership certificate, often asked for by suppliers, by importers and by some official procedures. The Cairo Chamber states that every trader, individual or company, pays participation fees to the chamber where the main activity is.', 'The law that makes membership compulsory for a trader, and how it applies to a shop that sells only online, is not settled here. Ask the chamber for the district before paying anything: it is the only answer that binds them.'],
      ar: ['عضوية الغرفة التجارية', 'اتحاد الغرف التجارية، عبر غرفة المنطقة.', 'شهادة عضوية، تطلبها كثير من الجهات والموردين وبعض الإجراءات. وتذكر غرفة القاهرة أن كل تاجر، فرداً أو شركة، يسدد رسوم انتساب للغرفة التي يقع بها النشاط الرئيسي.', 'القانون الذي يجعل العضوية إلزامية للتاجر، وكيف ينطبق على متجر يبيع أونلاين فقط، غير محسوم هنا. اسأل غرفة المنطقة قبل أي سداد: جوابها هو الملزم.'],
      src: 'Cairo Chamber of Commerce, membership', url: 'https://en.cairochamber.org.eg/Page.aspx?Id=2' },
    { k: 'gafi', st: 'later',
      en: ['Company incorporation (GAFI)', 'General Authority for Investment and Free Zones, through its e-incorporation portal.', 'The company as a legal person. Its commercial register entry and its tax card follow the incorporation. Art 21 of the Investment Law 72/2017 gives the Investor Services Centre this work.', 'The day you register the company instead of trading as a sole proprietor. The tax difference between the two is already shown on the Income tax sub-tab.'],
      ar: ['تأسيس الشركة (الهيئة العامة للاستثمار)', 'الهيئة العامة للاستثمار والمناطق الحرة، عبر بوابة التأسيس الإلكتروني.', 'الشركة كشخص اعتباري. ويتبع التأسيس قيدها في السجل التجاري وبطاقتها الضريبية. المادة 21 من قانون الاستثمار 72 لسنة 2017 تعطي مركز خدمات المستثمرين هذا العمل.', 'يوم تسجل الشركة بدل العمل كمنشأة فردية. والفرق الضريبي بينهما معروض بالفعل في صفحة ضريبة الدخل.'],
      src: 'GAFI, company incorporation', url: 'http://www.gafi.gov.eg/English/eServices/Pages/limitedcompanies.aspx' },
    { k: 'nosi', st: 'later',
      en: ['Social insurance file', 'National Authority for Social Insurance (NOSI), at the office for the activity\'s district.', 'Cover for the people who work with you, and the file the law expects an employer to hold. Social Insurance Law 148/2019 and its executive regulations (Decision 2437/2021) require the employer to open the file with the documents the office asks for.', 'The day you employ anyone. The VAT and payroll estimate on the Summary sub-tab already counts contributions when you enter people in Settings.'],
      ar: ['ملف التأمينات الاجتماعية', 'الهيئة القومية للتأمين الاجتماعي، بالمكتب التابع له نشاطك.', 'تغطية لمن يعملون معك، والملف الذي يتوقعه القانون من صاحب العمل. قانون التأمين الاجتماعي 148 لسنة 2019 ولائحته (قرار 2437 لسنة 2021) يلزمان صاحب العمل بفتح الملف بالمستندات التي يطلبها المكتب.', 'يوم تشغيل أي شخص. وتقدير المرتبات في صفحة الملخص يحسب الاشتراكات عند إدخال العدد في الإعدادات.'],
      src: 'NOSI, opening an employer file', url: 'https://www.nosi.gov.eg/ar/Services/Pages/Info/ANewEmployerFile.aspx' },
    { k: 'esign', st: 'later',
      en: ['E-signature', 'ITIDA, under the E-Signature Law 15 of 2004; the tokens are issued by licensed providers.', 'A signature the Authority and GAFI accept on electronic documents, needed for e-invoicing and for signing the incorporation papers online.', 'When you register the company, or when you are brought into the Authority\'s e-invoicing system.'],
      ar: ['التوقيع الإلكتروني', 'هيئة تنمية صناعة تكنولوجيا المعلومات (ITIDA) بقانون التوقيع الإلكتروني 15 لسنة 2004، وتصدر المفاتيح جهات مرخصة.', 'توقيع تقبله المصلحة والهيئة على المستندات الإلكترونية، ويحتاجه الفاتورة الإلكترونية وتوقيع أوراق التأسيس أونلاين.', 'عند تسجيل الشركة، أو عند إدخالك منظومة الفاتورة الإلكترونية.'],
      src: 'ITIDA, digital signature', url: 'https://itida.gov.eg/English/Pages/E-Signature.aspx' },
    { k: 'import', st: 'no',
      en: ['Importers register and import card', 'General Organization for Export and Import Control (GOEIC); Importers Register Law 121 of 1982.', 'The right to import goods in your own name.', 'Not for you while you buy from a local supplier or have a factory make the goods. It applies the day you import fabric or goods yourself.'],
      ar: ['سجل المستوردين وبطاقة الاستيراد', 'الهيئة العامة للرقابة على الصادرات والواردات؛ وقانون سجل المستوردين 121 لسنة 1982.', 'حق استيراد البضائع باسمك.', 'لا ينطبق ما دمت تشتري من مورد محلي أو يصنع المصنع البضاعة. وينطبق يوم تستورد القماش أو البضاعة بنفسك.'],
      src: 'Law 121/1982 (Importers Register)', url: 'https://www.goeic.gov.eg/upload/online/2017/10/documents/files/en/405.pdf' },
    { k: 'industrial', st: 'no',
      en: ['Industrial register', 'Industrial Development Authority.', 'The register a factory holds for its premises and its production lines.', 'Not for you: it belongs to the factory that makes the goods, not to the brand that sells them.'],
      ar: ['السجل الصناعي', 'هيئة التنمية الصناعية.', 'السجل الذي تحمله المنشأة الصناعية عن مقرها وخطوط إنتاجها.', 'لا ينطبق عليك: هو للمصنع الذي يصنع البضاعة، لا للعلامة التي تبيعها.'],
      src: 'Industrial Development Authority', url: 'https://www.ida.gov.eg/' },
    { k: 'tm', st: 'brand', two: true,
      en: ['Trademark registration (TELEGANT)', 'The Egyptian Intellectual Property Authority (EGIPA), which took over the trademarks office under Law 163 of 2023; the mark itself is governed by the Intellectual Property Law 82 of 2002. A mark is registered in classes, and clothing is class 25.',
        'Register the word TELEGANT and the logo: they can be filed together as one mark or as two separate marks. What it gives you is the exclusive right to the mark in the classes you register, which is what lets you stop another shop using your name, or a sign close enough to confuse a customer. This is the one line on this page that protects the brand rather than satisfying an authority, and it changes nothing on an invoice. Egypt registers first-to-file: the date you file is what counts, not how long you have been trading.',
        'Worth doing now rather than later, and it does not wait for the company: you can file in your own name today and move the mark to the company afterwards. The term is 10 years from filing, renewable without limit. No fee figure and no processing time are printed here, because neither was taken from an official Egyptian source.'],
      ar: ['تسجيل العلامة التجارية (TELEGANT)', 'الجهاز المصري للملكية الفكرية (EGIPA)، الذي تولى مكتب العلامات التجارية بموجب قانون 163 لسنة 2023؛ والعلامة نفسها يحكمها قانون حماية الملكية الفكرية 82 لسنة 2002. والعلامة تُسجل في فئات، وفئة الملابس هي 25.',
        'سجّل كلمة TELEGANT والشعار: يمكن تقديمهما معاً كعلامة واحدة أو كعلامتين منفصلتين. وما يمنحه لك هو الحق الاستئثاري في العلامة داخل الفئات التي تسجلها، وهو ما يمنع متجراً آخر من استخدام اسمك أو علامة قريبة تخلط على العميل. وهذا هو السطر الوحيد في هذه الصفحة الذي يحمي العلامة بدل أن يرضي جهة، ولا يغيّر شيئاً في الفاتورة. ومصر تسجل بأسبقية التقديم: تاريخ تقديمك هو المعوّل، لا مدة تداولك للاسم.',
        'يستحق أن يُعمل الآن لا لاحقاً، وهو لا ينتظر الشركة: يمكنك التقديم باسمك اليوم ونقل العلامة إلى الشركة بعد ذلك. والمدة عشر سنوات من التقديم وتتجدد بلا حد. ولا تُطبع هنا قيمة رسوم ولا مدة إجراء، لأن أياً منهما لم يُؤخذ من مصدر مصري رسمي.'],
      src: 'Law 82/2002, Law 163/2023 (EGIPA)', url: 'https://www.wipo.int/wipolex/en/legislation/details/22398' },
    { k: 'pdpl', st: 'check',
      en: ['Personal data (Law 151 of 2020)', 'Personal Data Protection Center.', 'The law governs the customer data you hold: names, phones, addresses, order history. The Centre keeps a register of data protection officers and publishes what a data user must do.', 'Whether a shop your size must register with the Centre, and what it must file, is not settled here. The law is in force and the Centre exists; treat it as a question for a professional rather than a step you can skip.'],
      ar: ['حماية البيانات الشخصية (قانون 151 لسنة 2020)', 'مركز حماية البيانات الشخصية.', 'القانون ينظم بيانات عملائك: الأسماء والأرقام والعناوين وسجل الطلبات. والمركز يحتفظ بسجل لمسؤولي حماية البيانات وينشر ما يلزم مستخدم البيانات.', 'هل يجب على متجر بحجمك التسجيل بالمركز، وما الذي يقدمه، غير محسوم هنا. القانون ساري والمركز قائم؛ تعامل معه كسؤال لمختص لا كخطوة يمكن تجاوزها.'],
      src: 'Personal Data Protection Center', url: 'https://pdpc.gov.eg/faq' }
  ];

  function cfg() { var a = window.__tgTaxCfg; return (a && typeof a === 'object') ? a : {}; }
  function regs() { var c = cfg(); return (c.regs && typeof c.regs === 'object') ? c.regs : {}; }

  function chip(st) {
    var col = st === 'now' ? '#27ae60' : st === 'later' ? '#c9a24b' : st === 'no' ? '#8a8a8a' : st === 'brand' ? '#27ae60' : '#c0392b';
    var lab = st === 'now' ? t('st_now') : st === 'later' ? t('st_later') : st === 'no' ? t('st_no') : st === 'brand' ? t('st_brand') : t('st_check');
    return '<span style="display:inline-block;font-size:11px;padding:1px 8px;border-radius:10px;border:1px solid ' + col + ';color:' + col + '">' + lab + '</span>';
  }

  function card(r) {
    var ar = lang() === 'ar', v = ar ? r.ar : r.en, rec = regs()[r.k] || {};
    return '<div class="card" data-regcard="' + r.k + '">' +
      '<div style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap"><b style="font-size:14px">' + esc(v[0]) + '</b>' + chip(r.st) + '</div>' +
      '<div style="font-size:12px;opacity:.8;margin:6px 0 2px"><b>' + t('issuer') + ':</b> ' + esc(v[1]) + '</div>' +
      '<div style="font-size:13px;margin:4px 0">' + esc(v[2]) + '</div>' +
      '<div style="font-size:12px;opacity:.85;margin:4px 0 6px"><b>' + (r.st === 'now' ? t('now') : r.st === 'later' ? t('later') : r.st === 'no' ? t('no') : r.st === 'brand' ? t('why_now') : t('check')) + ':</b> ' + esc(v[3]) + '</div>' +
      '<div style="font-size:11px;opacity:.7;margin-bottom:8px"><a href="' + esc(r.url) + '" target="_blank" rel="noopener" style="color:inherit;text-decoration:none;border-bottom:1px dotted currentColor">' + esc(r.src) + '</a></div>' +
      /* one column: label directly above its own box, both boxes the same width and inside the card.
         A row with two stages (the trademark) gets the same pair twice, each under its own heading. */
      '<div style="display:grid;grid-template-columns:1fr;gap:8px;margin-top:8px">' +
      (r.two ? pair(r, 'app', 'st_app') + pair(r, 'reg', 'st_reg') : pair(r, '', '')) +
      '<div><button class="b" data-reg="save:' + r.k + '">' + t('save') + '</button></div></div>' +
      '</div>';
  }

  /* one stage of the boxes: number then date, each label directly above its own box */
  function pair(r, stage, label) {
    var rec = regs()[r.k] || {}, sfx = stage ? '_' + stage : '';
    var head = stage ? '<div style="font-size:12px;font-weight:600;margin-top:2px">' + t(label) + '</div>' : '';
    return head +
      '<label style="display:block;min-width:0;font-size:12px;opacity:.8">' + t('num') +
      '<input id="reg_' + r.k + sfx + '_no" type="text" value="' + esc((stage ? rec[stage + '_no'] : rec.no) || '') + '" dir="ltr" ' +
      'style="display:block;width:100%;box-sizing:border-box;min-width:0;margin-top:2px"></label>' +
      '<label style="display:block;min-width:0;font-size:12px;opacity:.8">' + t('date') +
      '<input id="reg_' + r.k + sfx + '_date" type="date" value="' + esc((stage ? rec[stage + '_date'] : rec.date) || '') + '" ' +
      'style="display:block;width:100%;box-sizing:border-box;min-width:0;margin-top:2px"></label>';
  }

  function render() {
    var ar = lang() === 'ar';
    return '<div id="reg" dir="' + (ar ? 'rtl' : 'ltr') + '">' +
      '<div class="card"><h3 style="margin:0 0 8px">' + t('title') + '</h3><p style="font-size:12px;opacity:.78;margin:0">' + t('note') + '</p></div>' +
      ROWS.map(card).join('') + '</div>';
  }

  async function save(k) {
    var no = (document.getElementById('reg_' + k + '_no') || {}).value || '';
    var date = (document.getElementById('reg_' + k + '_date') || {}).value || '';
    var appNo = document.getElementById('reg_' + k + '_app_no'), appDate = document.getElementById('reg_' + k + '_app_date');
    var regNo = document.getElementById('reg_' + k + '_reg_no'), regDate = document.getElementById('reg_' + k + '_reg_date');
    var c = {}, x;
    for (x in cfg()) c[x] = cfg()[x];
    var rr = {}; for (x in regs()) rr[x] = regs()[x];
    if (appNo || regNo) {
      /* the trademark: filing and registration are two different events, kept apart */
      rr[k] = {
        app_no: String((appNo || {}).value || '').trim(), app_date: String((appDate || {}).value || '').trim(),
        reg_no: String((regNo || {}).value || '').trim(), reg_date: String((regDate || {}).value || '').trim()
      };
    } else {
      rr[k] = { no: String(no).trim(), date: String(date).trim() };
    }
    c.regs = rr;
    var r = await db().from('site_settings').upsert({ key: 'tax_cfg', value: c });
    if (r.error) { alert(r.error.message); return; }
    window.__tgTaxCfg = c;
    var el = document.querySelector('[data-reg="save:' + k + '"]');
    if (el) { var o = el.textContent; el.textContent = t('saved'); setTimeout(function () { el.textContent = o; }, 1400); }
  }

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-reg]') : null;
    if (!el) return;
    var v = el.getAttribute('data-reg') || '';
    if (v.indexOf('save:') === 0) { e.preventDefault(); save(v.slice(5)); }
  });

  return { render: render };
})();
