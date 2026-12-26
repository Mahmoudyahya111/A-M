/* TELEGANT - Tax tab for admin.html.
   Every tax the store owes in Egypt, worked out from the store's own orders and ledger, with the
   law and article named beside every rate, and a clear line between what this tool calculates and
   what an accountant still has to sign off.

   Nothing here is a filed return. The figures come from:
     - orders            (what was sold, delivered and refunded)
     - ledger            (purchases and expenses recorded in Accounting)
     - site_settings     'cost_sheet' for the cost of one piece, 'tax_cfg' for the settings below,
                         'tax_inv' for the invoice register (one number per order, never renumbered)
   Rates and their sources live in R and LAWS below, in one place, so a change in the law is one edit.

   TGTax.render() returns the tab HTML; TGTax.wire() attaches the listeners after admin.html
   inserts it into #v. */
window.TGTax = (function () {
  'use strict';

  var LK = 'tg_tax_lang', CK = 'tax_cfg', IK = 'tax_inv', SHEET = 'cost_sheet';
  var S = { cfg: null, inv: {}, raw: null, a: null, sub: 'summary', err: null };

  /* ---------------- rates, each with the text it comes from ---------------- */
  var R = {
    VAT: 0.14,                    /* VAT Law 67/2016, art 3: 14% standard rate from FY 2017/18 */
    VAT_MIN: 500000,              /* VAT Law 67/2016, art 16: register at 500,000 in 12 months */
    CIT: 0.225,                   /* Income Tax Law 91/2005, art 49: 22.5% on net profit */
    /* Law 6/2025, art 10: rate on turnover, by turnover band (whole turnover, not slices) */
    SIMP: [[500000, 0.004], [2000000, 0.005], [3000000, 0.0075], [10000000, 0.01], [20000000, 0.015]],
    SIMP_MAX: 20000000,
    /* Income Tax Law 91/2005, art 8 as amended by Law 7/2024: annual slices for a natural person */
    PAY: [[40000, 0], [55000, 0.10], [70000, 0.15], [200000, 0.20], [400000, 0.225], [1200000, 0.25], [Infinity, 0.275]],
    SI_EE: 0.11, SI_ER: 0.1875,   /* Social Insurance Law 148/2019: 11% worker, 18.75% employer */
    SI_FLOOR: 2700, SI_CAP: 16700,/* insurable wage band, 2026 */
    WHT_BUY: 0.01, WHT_SERV: 0.03 /* Income Tax Law 91/2005 art 59 + MoF Decree 380/2018 */
  };

  /* the sources, shown under every figure and listed in full in the Sources tab */
  var LAWS = {
    vatRate:  { ref: 'VAT Law 67/2016, art 3 (as replaced by Law 149/2026)', url: 'https://portal.eta.gov.eg/sites/default/files/2026-08/law.no_.149.of_.2026.pdf' },
    vat2026:  { ref: 'Law 149/2026, arts 3 and 28 bis (5% on production machinery, one-year suspension)', url: 'https://portal.eta.gov.eg/sites/default/files/2026-08/law.no_.149.of_.2026.pdf' },
    vatReg:   { ref: 'VAT Law 67/2016, art 16', url: 'https://www.eta.gov.eg/sites/default/files/2024-02/Law-english-no.67-2016.pdf.pdf' },
    vatIn:    { ref: 'VAT Law 67/2016, art 22 (input tax, and what it excludes)', url: 'https://www.eta.gov.eg/sites/default/files/2024-02/Law-english-no.67-2016.pdf.pdf' },
    vatProc:  { ref: 'Unified Procedures Law 206/2020, art 25', url: 'https://www.eta.gov.eg/sites/default/files/2024-02/Law-english-no.67-2016.pdf.pdf' },
    cit:      { ref: 'Income Tax Law 91/2005, art 49', url: 'https://a-tla.org/sites/default/files/2026-04/Egypt%20-%20Law%20No.%2091-2005%20Income%20Tax%20Law%20ENGLISH.pdf' },
    pay:      { ref: 'Income Tax Law 91/2005, art 8 (Law 7/2024)', url: 'https://a-tla.org/sites/default/files/2026-04/Egypt%20-%20Law%20No.%2091-2005%20Income%20Tax%20Law%20ENGLISH.pdf' },
    simp:     { ref: 'Law 6/2025, art 10', url: 'https://eta.gov.eg/sites/default/files/2025-02/law_no.6.of_.2025.pdf' },
    simpEx:   { ref: 'Law 6/2025, arts 7, 8, 9', url: 'https://eta.gov.eg/sites/default/files/2025-02/law_no.6.of_.2025.pdf' },
    simpWht:  { ref: 'Law 6/2025, art 11', url: 'https://eta.gov.eg/sites/default/files/2025-02/law_no.6.of_.2025.pdf' },
    simpFil:  { ref: 'Law 6/2025, art 12', url: 'https://eta.gov.eg/sites/default/files/2025-02/law_no.6.of_.2025.pdf' },
    simpLock: { ref: 'Law 6/2025, art 5', url: 'https://eta.gov.eg/sites/default/files/2025-02/law_no.6.of_.2025.pdf' },
    simpCond: { ref: 'Law 6/2025, art 3', url: 'https://eta.gov.eg/sites/default/files/2025-02/law_no.6.of_.2025.pdf' },
    ret:      { ref: 'Income Tax Law 91/2005, art 83', url: 'https://a-tla.org/sites/default/files/2026-04/Egypt%20-%20Law%20No.%2091-2005%20Income%20Tax%20Law%20ENGLISH.pdf' },
    inv:      { ref: 'Unified Procedures Law 206/2020, art 37', url: 'https://eta.gov.eg/ar/news/alaltzam-balbyanat-almnsws-lyha-qanwna-baysalat-alby-llmsthlk-alnhayy-fatwrt-alby-llmsthlk' },
    invData:  { ref: 'ETA, 21 May 2024 (ER as amended by MoF Decree 188/2023)', url: 'https://eta.gov.eg/ar/news/alaltzam-balbyanat-almnsws-lyha-qanwna-baysalat-alby-llmsthlk-alnhayy-fatwrt-alby-llmsthlk' },
    einv:     { ref: 'MoF Decree 323/2022 + ETA FAQ', url: 'https://eta.gov.eg/ar/alasylt-alshayt' },
    penLate:  { ref: 'Unified Procedures Law 206/2020, art 70', url: 'https://fahmqanon.com/laws/206-2020/70' },
    penInv:   { ref: 'Unified Procedures Law 206/2020, art 71', url: 'https://fahmqanon.com/laws/206-2020/71' },
    penCap:   { ref: 'Unified Procedures Law 206/2020, art 45 bis (Law 7/2025)', url: 'https://fahmqanon.com/laws/206-2020/45-mkr' },
    evasion:  { ref: 'VAT Law 67/2016, arts 67-68', url: 'https://www.eta.gov.eg/sites/default/files/2024-02/Law-english-no.67-2016.pdf.pdf' },
    si:       { ref: 'Social Insurance Law 148/2019', url: 'https://ecshr.com/en/social-insurance-contributions-2026/' },
    prof:     { ref: 'Income Tax Law 91/2005, art 36(5)', url: 'https://fahmqanon.com/laws/91-2005/36' },
    invLaw:   { ref: 'Investment Law 72/2017, art 11', url: 'https://www.investinegypt.gov.eg/PublishingImages/Lists/ContentPageDetails/AllItems/Incentives1.pdf' },
    amnesty:  { ref: 'Law 5/2025 (Grant Thornton summary)', url: 'https://www.grantthornton.eg/insights/egytaxalert/' },
    devFee:   { ref: 'Law 147/1984 (fee); Law 6/2025 art 7 (exemption)', url: 'https://eta.gov.eg/sites/default/files/2025-02/law_no.6.of_.2025.pdf' },
    period:   { ref: 'Income Tax Law 91/2005, art 5', url: 'https://a-tla.org/sites/default/files/2026-04/Egypt%20-%20Law%20No.%2091-2005%20Income%20Tax%20Law%20ENGLISH.pdf' },
    wht:      { ref: 'Income Tax Law 91/2005, art 59 + MoF Decree 380/2018', url: 'https://eg.daraudit.com/ar/countries/egypt/knowledge/eg-tax-withholding' },
    vatDue:   { ref: 'PwC tax summaries (secondary)', url: 'https://taxsummaries.pwc.com/Egypt/Corporate/Other-taxes' },
    faq:      { ref: 'ETA FAQ, 2026', url: 'https://eta.gov.eg/ar/alasylt-alshayt' }
  };

  /* ---------------- words: one entry per key, English then Arabic ---------------- */
  var D = {
    sub_summary: ['Summary', 'الملخص'], sub_income: ['Income tax', 'ضريبة الدخل'], sub_vat: ['VAT', 'القيمة المضافة'],
    sub_first: ['First year', 'السنة الأولى'], sub_cal: ['Deadlines', 'المواعيد'], sub_inv: ['Invoices', 'الفواتير'],
    sub_na: ['Not applicable', 'لا ينطبق'], sub_reg: ['Registrations', 'التسجيلات'], sub_src: ['Sources', 'المصادر'], sub_cfg: ['Settings', 'الإعدادات'],
    reg_err: ['The registrations list did not load. Reload the page; the rest of the tab is unaffected.', 'لم تُحمَّل قائمة التسجيلات. أعد تحميل الصفحة؛ بقية الصفحة تعمل.'],
    loading: ['Loading the numbers from your store...', 'جارٍ تحميل الأرقام من متجرك...'],
    err_title: ['Could not read the store data', 'تعذر قراءة بيانات المتجر'],
    err_note: ['This tab reads orders, the ledger and the settings. If it keeps failing, the database may be paused.', 'هذه الصفحة تقرأ الطلبات والدفاتر والإعدادات. لو استمر الخطأ فقد تكون قاعدة البيانات متوقفة.'],
    retry: ['Try again', 'حاول مرة أخرى'], save: ['Save', 'حفظ'], saved: ['Saved', 'تم الحفظ'], none: ['Nothing yet.', 'لا يوجد.'],
    yes: ['Yes', 'نعم'], no: ['No', 'لا'], source: ['Source', 'المصدر'], amount: ['Amount', 'المبلغ'], law: ['Law', 'السند'],
    status: ['Status', 'الحالة'], of: ['of', 'من'], today: ['today', 'اليوم'],
    k_sales: ['Sales this fiscal year (delivered, after refunds)', 'المبيعات هذه السنة المالية (بعد المرتجعات)'], k_profit: ['Net profit', 'صافي الربح'],
    profit_note: ['This is the figure for tax: sales after refunds, less the cost of goods at the cost sheet price per piece and the expenses you recorded. It does not count money received on cancelled orders, so it is not the profit on Accounting - the two answer different questions.', 'ده رقم الضريبة: المبيعات بعد المرتجعات، ناقص تكلفة البضاعة بسعر القطعة في شيت التكلفة والمصروفات اللي سجلتها. ومش بيحسب الفلوس اللي وصلت على أوردرات اتلغت، فمش هو نفسه الربح اللي في الحسابات - الاتنين بيجاوبوا على سؤالين مختلفين.'],
    k_income: ['Income tax', 'ضريبة الدخل'], k_vat: ['VAT payable', 'ضريبة القيمة المضافة المستحقة'],
    /* the three figures he asked for, in order: what the tax is worked out on, the tax, what is left */
    tax_to_profit: ['From profit to tax', 'من الربح للضريبة'],
    tax_profit: ['The profit the tax is worked out on', 'الربح اللي بتتحسب عليه الضريبة'],
    tax_on_profit: ['The tax due', 'الضريبة المستحقة'],
    tax_on_sales: ['of sales', 'من المبيعات'],
    tax_after: ['What is left after the tax', 'اللي بيفضل بعد الضريبة'],
    tax_assume_simp: ['You are on the simplified regime, so the tax is a small share of your sales, not of your profit: 0.4% of sales under 500,000 a year. Whether you trade as a sole proprietor or as a company does not change this figure while you stay in it; both cases are worked out in the Income tax section.', 'إنت على النظام المبسَّط، فالضريبة نسبة صغيرة من مبيعاتك مش من ربحك: 0.4% من المبيعات اللي تحت 500 ألف في السنة. وكونك فرد أو شركة مبيغيّرش الرقم ده طول ما إنت جوّاه؛ والحالتين محسوبين في قسم ضريبة الدخل.'],
    tax_assume_co: ['Worked out as a company: 22.5% of profit. No company is registered yet, so this is what it would be if one is.', 'محسوبة على أساس شركة: 22.5% من الربح. وإنت لسه مسجلتش شركة، فالرقم ده هو اللي هيبقى لو سجلت.'],
    tax_assume_sole: ['Worked out as a sole proprietor, on the sliding scale.', 'محسوبة على أساس فرد (مؤسسة فردية) بالشرائح التصاعدية.'],
    k_total: ['Total tax and levies', 'إجمالي الضرائب والرسوم'],
    sum_title: ['What you owe this fiscal year', 'المستحق عليك هذه السنة المالية'],
    sum_note: ['Every figure below is worked out from your own delivered orders and the purchases and expenses you recorded in Accounting. The rate and the article are beside each line. This is a calculation, not a filed return.', 'كل رقم هنا محسوب من طلباتك المُسلَّمة ومن المشتريات والمصروفات المسجلة في المحاسبة. النسبة والمادة القانونية بجانب كل سطر. هذا حساب وليس إقراراً ضريبياً مقدَّماً.'],
    th_tax: ['Tax or levy', 'الضريبة أو الرسم'], th_supplier: ['Supplier', 'المورد'], th_inv: ['Invoice', 'الفاتورة'], th_how: ['How it is worked out', 'طريقة الحساب'], th_status: ['Status', 'الحالة'],
    st_due: ['Due', 'مستحقة'], st_none: ['Nothing due', 'لا شيء مستحق'], st_reg: ['Needs registration first', 'يحتاج تسجيلاً أولاً'],
    st_exempt: ['Exempt for you now', 'معفاة عنك الآن'], st_check: ['Accountant decides', 'يحدده المحاسب'],
    inc_title: ['Income tax on your profit', 'ضريبة الدخل على ربحك'],
    inc_note: ['Two legal paths are open to you. Under Law 6/2025 you pay a small percentage of turnover instead of tax on profit; without it you pay 22.5% of net profit as a company, or the sliding scale as a sole proprietor. Both are shown with the arithmetic, and the cheaper one is marked.', 'أمامك طريقان قانونيان. بقانون 6 لسنة 2025 تدفع نسبة صغيرة من حجم الأعمال بدل الضريبة على الربح؛ ومن دونه تدفع 22.5% من صافي الربح كشركة، أو الشرائح التصاعدية كفرد. الاثنان معروضان بالحساب، والأرخص معلَّم.'],
    sales: ['Sales (delivered orders, net of refunds)', 'المبيعات (طلبات مُسلَّمة بعد الاسترداد)'],
    goods: ['Goods', 'السلع'], delivery: ['Delivery charged', 'التوصيل المحصَّل'], discounts: ['Discounts given', 'الخصومات'],
    units: ['Shirts sold', 'القمصان المباعة'],
    cogs: ['Cost of the shirts you sold', 'تكلفة القمصان التي بعتها'],
    purchases_book: ['Purchases recorded in Accounting', 'المشتريات المسجلة في المحاسبة'],
    cogs_hint: ['Your Cost and price tab puts one shirt at', 'صفحة التكلفة والسعر تحسب القميص بـ'],
    cogs_note: ['Purchases in the books are what you paid for stock, including shirts still on the shelf. Only the cost of what you sold is an expense this year. The figure above starts from your own cost per piece; change it to your accountant\'s number if it differs.', 'المشتريات في الدفاتر هي ما دفعته للبضاعة، بما فيها قمصان ما زالت على الرف. المصروف هذه السنة هو تكلفة ما بعته فقط. الرقم أعلاه يبدأ من تكلفة القطعة عندك؛ عدّله لرقم محاسبك لو اختلف.'],
    expenses: ['Expenses recorded', 'المصروفات المسجلة'], profit: ['Net profit', 'صافي الربح'],
    simp_name: ['Simplified regime (Law 6/2025)', 'النظام المبسَّط (قانون 6/2025)'],
    std_name: ['Company, on profit (Law 91/2005)', 'شركة، على الربح (قانون 91/2005)'],
    sole_name: ['Sole proprietor, on profit (Law 91/2005)', 'فرد، على الربح (قانون 91/2005)'],
    band: ['Band', 'الشريحة'], rate: ['Rate', 'النسبة'], tax: ['Tax', 'الضريبة'],
    chosen: ['Your setting', 'إعدادك'], cheaper: ['Cheaper', 'الأرخص'],
    inc_lock: ['Choosing the simplified regime is an application you cannot undo for five years (art 5), and it needs your returns filed on time and your invoices issued through the Authority\'s systems (art 3). In exchange, the Authority does not examine those returns for five years (art 12).', 'الاختيار للنظام المبسَّط طلب لا يمكن العدول عنه خمس سنوات (مادة 5)، ويشترط تقديم الإقرارات في مواعيدها وإصدار الفواتير من منظومات المصلحة (مادة 3). ومقابله لا تفحص المصلحة تلك الإقرارات خمس سنوات (مادة 12).'],
    inc_over: ['Turnover above 20 million EGP puts you outside Law 6/2025 and back on 22.5% of profit.', 'حجم أعمال فوق 20 مليون جنيه يخرجك من قانون 6/2025 ويعيدك إلى 22.5% من الربح.'],
    vat_title: ['VAT', 'ضريبة القيمة المضافة'],
    vat_not: ['Not registered', 'غير مسجل'], vat_reg: ['Registered', 'مسجل'],
    vat_progress: ['Turnover counted toward the registration threshold', 'حجم الأعمال المحسوب على حد التسجيل'],
    vat_remaining: ['Left before you must register', 'المتبقي قبل إلزام التسجيل'],
    vat_cross: ['At 500,000 EGP of taxable sales in any 12 months you must apply to register within 30 days (art 16). Selling online changes nothing: a sale is a sale, and delivery charged with the goods follows them.', 'عند بلوغ 500 ألف جنيه مبيعات خاضعة في أي 12 شهراً يجب أن تتقدم للتسجيل خلال 30 يوماً (مادة 16). البيع أونلاين لا يغيّر شيئاً: البيع بيع، والتوصيل المحصَّل مع السلعة يتبعها.'],
    vat_output: ['VAT on your sales (14%)', 'ضريبة مبيعاتك (14%)'],
    vat_input: ['VAT you can reclaim on purchases', 'الضريبة القابلة للخصم على المشتريات'],
    vat_net: ['VAT payable', 'الضريبة المستحقة'],
    vat_mode: ['Your prices', 'أسعارك'], vat_add: ['VAT added on top', 'الضريبة تُضاف فوق السعر'],
    vat_absorb: ['VAT inside the price you already charge', 'الضريبة داخل السعر الذي تحصّله'],
    vat_excl: ['Sales before VAT', 'المبيعات قبل الضريبة'],
    vat_input_marked: ['The VAT inside the purchases and costs you marked as having a supplier invoice is what is reclaimed below.', 'الضريبة داخل المشتريات والتكاليف التي علّمتها بأن معها فاتورة ضريبية من المورد هي ما يُخصم بالأسفل.'],
    vat_input_none: ['Nothing reclaimable: your suppliers give you no tax invoices, so the 14% on your sales is the whole cost. A tax invoice from the factory or the fabric shop is what turns that into a deduction.', 'لا شيء قابل للخصم: موردوك لا يعطونك فواتير ضريبية، فـ14% على مبيعاتك هي التكلفة كاملة. الفاتورة الضريبية من المصنع أو محل القماش هي ما يحوّل ذلك إلى خصم.'],
    vat_input_yes: ['You told the tab your suppliers issue tax invoices, so their VAT is reclaimed.', 'أدخلت أن مورديك يصدرون فواتير ضريبية، فتُخصم ضريبتهم.'],
    inv_card: ['Purchases and costs, and the invoice behind each one', 'المشتريات والتكاليف، والفاتورة خلف كل واحد'],
    inv_card_note: ['The VAT inside a price is yours to reclaim only when that purchase came with the supplier\'s tax invoice carrying their registration number (art 22). Each entry in Accounting says which of three things is true: the invoice is on file, this supplier gave none, or it is not marked yet. The last one is the list to chase; the middle one is settled and costs you nothing more to look at. One more exclusion: a supplier on the simplified registration system gives you no deduction even with their invoice (art 22, referring to art 17 para 1).', 'الضريبة داخل السعر تستطيع خصمها فقط إذا كان مع ذلك الشراء فاتورة ضريبية من المورد تحمل رقم تسجيله (مادة 22). وكل قيد في المحاسبة يقول أي الثلاثة: الفاتورة موجودة، أو هذا المورد لم يعطِ فاتورة، أو لم يُعلَّم بعد. والأخير هو ما تسعى وراءه؛ والثاني محسوم ولا يكلّفك شيئاً بعد ذلك. واستثناء آخر: المورد المسجل بالنظام المبسَّط لا يمنحك خصماً ولو بفاتورته (مادة 22 بالإحالة إلى المادة 17 فقرة 1).'],
    inv_reclaim: ['Reclaimable from these entries', 'القابل للخصم من هذه القيود'],
    inv_would: ['If you were registered, these entries would give you back', 'لو كنت مسجلاً، هذه القيود كانت سترجع لك'],
    inv_settled: ['VAT you cannot reclaim: the supplier gave no invoice', 'ضريبة لا تستطيع خصمها: المورد لم يعطِ فاتورة'],
    inv_settled_note: ['These entries are settled. You recorded that the supplier gives no tax invoice, so the VAT inside what you paid is part of your cost and nothing comes back for it. Nothing here is waiting on you.', 'هذه القيود محسومة. سجّلت أن المورد لا يعطي فاتورة ضريبية، فالضريبة داخل ما دفعته جزء من تكلفتك ولا يرجع منها شيء. ولا شيء فيها ينتظر منك.'],
    inv_open: ['VAT still to chase: entries not marked yet', 'ضريبة لا تزال مطلوبة: قيود لم تُعلَّم بعد'],
    inv_open_note: ['These entries have no answer yet. Mark each one in Accounting - invoice on file, or no invoice from this supplier - and this line goes away: either the VAT comes back or it is settled as a cost.', 'هذه القيود بلا جواب بعد. علّم كل واحد في المحاسبة - الفاتورة موجودة، أو المورد لم يعطِ فاتورة - ويختفي هذا السطر: إما ترجع الضريبة أو تُحسم كتكلفة.'],
    invflag_yes: ['Invoice on file', 'الفاتورة موجودة'],
    invflag_none: ['No invoice from this supplier', 'لا فاتورة من هذا المورد'],
    invflag_open: ['Not marked yet', 'لم يُعلَّم بعد'],
    /* the paper behind the claim (#335) */
    inv_nodoc: ['Invoice on file, no document attached', 'الفاتورة موجودة والمستند غير مرفوع'],
    inv_nodoc_note: ['These entries say the supplier\'s invoice is on file, but no document is uploaded to them. Open Accounting, on the entry\'s own line, and attach the PDF or a photo of the paper, so the claim and the paper cannot drift apart. The VAT on them is still counted as reclaimable above, because you marked them that way.', 'هذه القيود تقول إن فاتورة المورد موجودة، لكن لا مستند مرفوع بها. افتح المحاسبة وعلى سطر القيد نفسه أرفق الـPDF أو صورة للورقة، حتى لا ينفصل الكلام عن الورق. وضريبتها ما زالت محسوبة قابلة للخصم بالأعلى لأنك علّمتها كذلك.'],
    doc_yes: ['document attached', 'المستند مرفوع'],
    doc_no: ['no document attached', 'المستند غير مرفوع'],
    inv_col: ['VAT back', 'الضريبة المرتجعة'],
    inv_col_no: ['VAT that is a cost', 'ضريبة تصبح تكلفة'],
    inv_entries: ['Entries', 'القيود'],
    inv_no_name: ['No supplier named', 'بلا اسم مورد'],
    inv_no_title: ['The suppliers who gave no invoice, and what the VAT inside their price cost you', 'الموردون الذين لم يعطوا فاتورة، وما كلّفته ضريبة القيمة المضافة داخل سعرهم'],
    inv_legacy_head: ['Reclaimed on your earlier setting', 'محسوب على إعدادك السابق'],
    inv_more: ['Showing the latest 40 entries. The totals above count every entry in the fiscal year.', 'المعروض آخر 40 قيداً. والإجماليات أعلاه تحسب كل قيود السنة المالية.'],
    inv_legacy: ['Your earlier setting says every supplier gave you an invoice, and no entry has been marked yet, so that answer is still used.', 'إعدادك السابق يقول إن كل الموردين أعطوك فاتورة، ولم يُعلَّم أي قيد بعد، فيُستخدم ذلك الجواب.'],
    inc_inv: ['of which with a supplier tax invoice', 'منها بفاتورة ضريبية من المورد'],
    inc_noinv: ['of which no invoice from the supplier', 'منها بلا فاتورة من المورد'],
    inc_open: ['of which not marked yet', 'منها لم يُعلَّم بعد'],
    inc_inv_note: ['Manufacturer and fabric money sits in these lines: a purchase is what you paid for stock, and only the cost of the shirts you sold is an expense this year. The invoice flag changes no income-tax figure; it decides how much VAT you can reclaim.', 'فلوس المصنع والقماش في هذه السطور: الشراء هو ما دفعته للبضاعة، والمصروف هذه السنة تكلفة ما بعته فقط. وعلامة الفاتورة لا تغيّر رقماً في ضريبة الدخل؛ هي تحدد كم ضريبة قيمة مضافة تستطيع خصمها.'],
    cfg_suppliers_line: ['Every purchase and cost says on its own entry which of three things is true: the supplier\'s tax invoice is on file and carries their registration number, this supplier gave no tax invoice so the VAT is a cost, or it is not marked yet. That is set in Accounting, on the entry when you record the money or on the entry\'s own line later, so the Tax tab reads it instead of asking once for every supplier.', 'كل شراء وتكلفة تقول في قيدها أي الثلاثة: فاتورة المورد الضريبية موجودة وتحمل رقم تسجيله، أو هذا المورد لم يعطِ فاتورة فالضريبة تكلفة، أو لم يُعلَّم بعد. يُعلَّم ذلك في المحاسبة، على القيد عند تسجيل المبلغ أو على سطره بعد ذلك، فتقرأه صفحة الضرائب بدل أن تسأل مرة واحدة عن كل الموردين.'],
    vat_freq: ['Filing', 'التقديم'], vat_freq_month: ['Every month, return and payment in the following month', 'كل شهر، الإقرار والسداد في الشهر التالي'],
    vat_freq_q: ['Every three months under Law 6/2025, return and payment in the month after the quarter (art 12)', 'كل ثلاثة أشهر بقانون 6/2025، الإقرار والسداد في الشهر التالي للربع (مادة 12)'],
    first_title: ['Your first operating year', 'سنة التشغيل الأولى'],
    first_intro: ['You asked for the first year on its own because you believe a new company is exempt in its first operating year. Here is each claim checked against the text of the law, and whether it applies to you.', 'طلبت السنة الأولى في جدول مستقل لأنك تعتقد أن الشركة الجديدة معفاة في أول سنة تشغيل. هذه كل دعوى مقارنة بنص القانون، وهل تنطبق عليك.'],
    first_claim: ['What is said', 'ما يُقال'], first_says: ['What the law says', 'ما يقوله القانون'], first_applies: ['Applies to you?', 'تنطبق عليك؟'],
    first_now: ['What your first year actually costs', 'ما تكلفه سنتك الأولى فعلاً'],
    first_unsettled: ['Still unsettled: the law applies the band rate to "turnover" as a whole rather than to slices of it, which is how the Authority reads it too, but a first filing is worth having your accountant confirm. Nothing here covers a free zone, an investment-licensed project or an export business; those have their own rules.', 'ما زال غير محسوم: القانون يطبّق نسبة الشريحة على «حجم الأعمال» كاملاً لا على شرائح متدرجة، وهكذا تقرأه المصلحة أيضاً، لكن أول إقرار يستحق تأكيد محاسبك. ولا يغطي هذا شيئاً عن المنطقة الحرة أو مشروع مرخَّص بالاستثمار أو التصدير؛ لها قواعدها.'],
    cal_title: ['Every deadline, and what missing it costs', 'كل موعد، وتكلفة تفويته'],
    cal_what: ['Obligation', 'الالتزام'], cal_when: ['When', 'الموعد'], cal_pen: ['If you miss it', 'لو فوّته'],
    inv_title: ['Invoices you can hand to the Authority', 'فواتير يمكنك تقديمها للمصلحة'],
    inv_note: ['Each order below becomes a PDF with the fields the law requires: a serial number, the date, your name, address and registration number, the buyer and their number where they have one, each item with its value, the VAT rate and amount, and the total. Two forms: the sale invoice you can issue now, and the tax invoice for after you register for VAT.', 'كل طلب بالأسفل يصبح PDF بالبيانات التي يفرضها القانون: رقم مسلسل، والتاريخ، واسمك وعنوانك ورقم تسجيلك، والمشتري ورقمه إن وُجد، وكل صنف بقيمته، وفئة الضريبة وقيمتها، والإجمالي. بنموذجين: فاتورة بيع تصدرها الآن، وفاتورة ضريبية بعد التسجيل في القيمة المضافة.'],
    inv_no: ['Invoice number', 'رقم الفاتورة'], inv_date: ['Date', 'التاريخ'], inv_order: ['Order', 'الطلب'],
    inv_total: ['Total', 'الإجمالي'], inv_pdf: ['Issue the PDF', 'إصدار الـPDF'],
    inv_form: ['Invoice form', 'نموذج الفاتورة'], inv_form_simple: ['Sale invoice (not VAT registered)', 'فاتورة بيع (غير مسجل بالقيمة المضافة)'],
    inv_form_vat: ['Tax invoice (VAT registered)', 'فاتورة ضريبية (مسجل بالقيمة المضافة)'],
    inv_seq: ['Numbers are given once and never change, so a reprint carries the same number. The register is kept in your store, not on this device.', 'الأرقام تُمنح مرة ولا تتغير، فالطبع مرة أخرى يحمل نفس الرقم. السجل محفوظ في متجرك لا على هذا الجهاز.'],
    inv_einv: ['A PDF is not the electronic invoice. Once you are registered, every sale must also go through the Authority\'s e-invoicing system for business buyers, and its e-receipt system for consumers when a decision names you: with its own identifier, coded items and your electronic signature (art 37, MoF Decree 323/2022). This PDF is the paper record you keep and hand over; the electronic one is filed through the Authority.', 'الـPDF ليس الفاتورة الإلكترونية. بعد التسجيل يجب أن يمر كل بيع أيضاً عبر منظومة الفاتورة الإلكترونية للمشترين من الشركات، ومنظومة الإيصال الإلكتروني للمستهلكين حين يصدر قرار بإلزامك: بمعرّف خاص وتكويد للأصناف وتوقيع إلكتروني (مادة 37، قرار وزير المالية 323/2022). هذا الـPDF هو السجل الورقي الذي تحتفظ به وتقدمه؛ أما الإلكتروني فيُقدَّم عبر المصلحة.'],
    inv_fields: ['The buyer\'s national ID is required once an invoice passes 150,000 EGP (ETA, 21 May 2024). Below that the name and address are enough.', 'الرقم القومي للمشتري مطلوب إذا تجاوزت الفاتورة 150 ألف جنيه (المصلحة، 21 مايو 2024). أقل من ذلك يكفي الاسم والعنوان.'],
    inv_issued: ['Issued', 'صادرة'], inv_none: ['No delivered orders in this fiscal year yet.', 'لا طلبات مُسلَّمة في هذه السنة المالية بعد.'],
    na_title: ['Checked and not applicable to you', 'فُحصت ولا تنطبق عليك'],
    na_note: ['Each of these was considered and set aside, with the reason, so you can see nothing was skipped.', 'كل بند هنا دُرس واستُبعد مع السبب، حتى ترى أن شيئاً لم يُغفل.'],
    src_title: ['Where every number comes from', 'من أين جاء كل رقم'],
    src_note: ['The Authority\'s own text is preferred; where only a summary was available it is marked as such. All links were checked on 20 December 2026.', 'نص المصلحة مقدَّم على غيره؛ وحيث لم يتوفر إلا ملخص فمكتوب ذلك. كل الروابط فُحصت في 20 ديسمبر 2026.'],
    cfg_title: ['Your tax settings', 'إعداداتك الضريبية'],
    cfg_entity: ['How the business is registered', 'كيف المسجَّل النشاط'], cfg_company: ['Company (limited liability)', 'شركة (ذات مسؤولية محدودة)'],
    cfg_sole: ['Sole proprietor', 'فرد / منشأة فردية'], cfg_regime: ['Tax regime', 'النظام الضريبي'],
    cfg_simp: ['Simplified, Law 6/2025', 'مبسَّط، قانون 6/2025'], cfg_std: ['Standard', 'العادي'],
    cfg_vat: ['Registered for VAT?', 'مسجل في القيمة المضافة؟'],
    cfg_fy: ['Fiscal year starts', 'بداية السنة المالية'], cfg_start: ['First day of activity', 'أول يوم نشاط'],
    cfg_emp: ['People on the payroll', 'عدد الموظفين'], cfg_payroll: ['Total monthly salaries (EGP)', 'إجمالي المرتبات الشهرية (جنيه)'],
    cfg_mode: ['How you treat VAT in your prices', 'كيف تعامل الضريبة في أسعارك'],
    cfg_suppliers: ['Supplier tax invoices', 'الفواتير الضريبية من الموردين'],
    cfg_trn: ['Tax registration number', 'رقم التسجيل الضريبي'], cfg_addr: ['Address on invoices', 'العنوان على الفواتير'],
    cfg_branch: ['Branch name on invoices', 'اسم الفرع على الفواتير'], cfg_seller: ['Seller name on invoices', 'اسم البائع على الفواتير'],
    in_en: ['English', 'إنجليزي'], in_ar: ['Arabic', 'عربي'],
    cfg_crn: ['Commercial register number', 'رقم السجل التجاري'],
    cfg_vatno: ['VAT registration number', 'رقم التسجيل في ضريبة القيمة المضافة'],
    cfg_crn_h: ['The number on your commercial register extract: the certificate the Commercial Registry office gives you when the company is registered.', 'الرقم الموجود في مستخرج السجل التجاري، وهي الشهادة التي يعطيها مكتب السجل التجاري عند تسجيل الشركة.'],
    cfg_trn_h: ['The number on your tax card from the Tax Authority, nine digits usually written 000-000-000. It goes on every invoice.', 'الرقم الموجود في البطاقة الضريبية من مصلحة الضرائب، تسعة أرقام تُكتب عادة 000-000-000. يوضع على كل فاتورة.'],
    cfg_vatno_h: ['The number on your VAT registration certificate. Often the same nine digits as the tax card; if the certificate shows a different one, copy the certificate.', 'الرقم الموجود في شهادة التسجيل في ضريبة القيمة المضافة. غالباً نفس التسعة أرقام الموجودة في البطاقة الضريبية؛ ولو كانت الشهادة تحمل رقماً مختلفاً فاكتب رقم الشهادة.'],
    cfg_addr_h: ['Exactly as it is written on the register or the tax card.', 'كما هو مكتوب في السجل التجاري أو البطاقة الضريبية.'],
    cfg_branch_h: ['The branch the register gives this shop, when it has more than one.', 'الفرع المسجل لهذا المتجر، إن كان له أكثر من فرع.'],
    cfg_legal: ['Registration numbers and address', 'أرقام التسجيل والعنوان'],
    cfg_legal_note: ['Fill a box when you have the number, leave it empty until then. An empty box prints nothing at all, so an invoice never leaves with a blank line. These same numbers print on both invoice forms, on the order confirmation, and in the footer of the website.', 'املأ الخانة عندما يتوفر الرقم، واتركها فارغة حتى ذلك الحين. الخانة الفارغة لا تطبع شيئاً، فلا تخرج فاتورة بسطر فارغ. وهذه الأرقام نفسها تُطبع على نموذجي الفاتورة، وعلى تأكيد الطلب، وفي تذييل الموقع.'],
    cfg_preview: ['What the seller block prints today', 'ما يُطبع الآن في خانة البائع'],
    cfg_preview_none: ['Nothing yet. With every box empty the invoice carries your name only: no blank lines, no placeholders.', 'لا شيء بعد. بكل الخانات فارغة تحمل الفاتورة اسمك فقط: بلا أسطر فارغة ولا علامات مكان.'],
    cfg_preview_hint: ['This is the exact block that prints above the items on every invoice.', 'هذه هي الخانة نفسها التي تُطبع أعلى الأصناف في كل فاتورة.'],
    cfg_vat_warn: ['You marked the store VAT registered but no VAT number is entered: the tax invoice will print without one.', 'حدّدت أن المتجر مسجل في ضريبة القيمة المضافة لكن رقم التسجيل غير مكتوب: ستُطبع الفاتورة الضريبية بلا رقم.'],
    cfg_vat_off: ['The store is not marked VAT registered, so a VAT number, if you enter one later, prints on the tax invoice form only.', 'المتجر غير مسجل في ضريبة القيمة المضافة، فرقم التسجيل، إن كتبته لاحقاً، يُطبع على نموذج الفاتورة الضريبية فقط.'],
    lbl_name: ['Name', 'الاسم'], lbl_addr: ['Address', 'العنوان'], lbl_branch: ['Branch', 'الفرع'],
    lbl_crn: ['Commercial register no.', 'رقم السجل التجاري'], lbl_trn: ['Tax registration no.', 'رقم التسجيل الضريبي'],
    lbl_vatno: ['VAT registration no.', 'رقم التسجيل في ضريبة القيمة المضافة'],
    cfg_invform: ['Invoice form to issue', 'النموذج الذي تصدره'],
    cfg_note: ['Nothing here is sent anywhere. It is stored with your store settings so the tab opens the same way on your phone.', 'لا شيء هنا يُرسل لأي جهة. يُحفظ مع إعدادات متجرك حتى تفتح الصفحة كما هي على هاتفك.'],
    acc_title: ['What this tab does not do', 'ما لا تفعله هذه الصفحة'],
    acc1: ['It does not file anything. Returns go through the Authority\'s portal, signed by you or your accountant.', 'لا تقدّم شيئاً. الإقرارات تُقدَّم عبر بوابة المصلحة وموقَّعة منك أو من محاسبك.'],
    acc2: ['The annual return must be signed by an accountant enrolled on the Accountants and Auditors Schedule (art 83).', 'الإقرار السنوي يجب أن يوقّعه محاسب مقيد بجدول المحاسبين والمراجعين (مادة 83).'],
    acc3: ['Whether an expense is deductible, and how stock is valued, are accounting decisions this tab takes from your books as they are.', 'هل المصروف قابل للخصم، وكيف تُقيَّم البضاعة، قرارات محاسبية تأخذها الصفحة من دفاترك كما هي.'],
    acc4: ['If you employ people, payroll tax per person and their insurance position are the accountant\'s register; the figures here are an estimate on totals.', 'لو عندك موظفون، فضريبة كل شخص وتأميناته في سجل المحاسب؛ الأرقام هنا تقدير على الإجماليات.'],
    acc5: ['Nothing here replaces the electronic invoice through the Authority\'s system once you are registered.', 'لا شيء هنا يغني عن الفاتورة الإلكترونية عبر منظومة المصلحة بعد التسجيل.'],
    acc6: ['Rates change with the law. Each one is dated in Sources; re-check them before a filing.', 'النسب تتغير بالقانون. كل نسبة مؤرخة في المصادر؛ راجعها قبل الإقرار.']
  };
  function lang() { try { var v = localStorage.getItem(LK); if (v === 'ar' || v === 'en') return v; return localStorage.getItem('tg_adm_lang') === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; } }
  function t(k) { var v = D[k]; if (!v) return k; return lang() === 'ar' ? v[1] : v[0]; }
  function cur() { return lang() === 'ar' ? 'ج.م' : 'EGP'; }

  /* ---------------- small helpers ---------------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function fm(n) { return num(n).toLocaleString('en-EG', { maximumFractionDigits: 0 }); }
  function fm2(n) { var v = Math.round(num(n) * 100) / 100; return v.toLocaleString('en-EG', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 }); }
  function money(n) { return n == null || !isFinite(n) ? '-' : fm2(n) + ' ' + cur(); }
  function pct(x, d) { return x == null || !isFinite(x) ? '-' : (x * 100).toFixed(d == null ? 1 : d) + '%'; }
  function iso(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
  function ymd(s) { return String(s || '').slice(0, 10); }
  function addYears(isoStr, n) { var p = ymd(isoStr).split('-'); var d = new Date(+p[0] + n, +p[1] - 1, +p[2]); d.setDate(d.getDate() - 1); return iso(d); }
  function dayDiff(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }
  function db() { return window.TG && window.TG.sb; }
  function law(k) { var L = LAWS[k]; return L ? L.ref : ''; }
  function srcCell(k) { var L = LAWS[k]; if (!L) return ''; return '<a href="' + esc(L.url) + '" target="_blank" rel="noopener" style="font-size:11px;opacity:.75;text-decoration:none;border-bottom:1px dotted currentColor">' + esc(L.ref) + '</a>'; }
  function card(html) { return '<div class="card">' + html + '</div>'; }
  function note(html) { return '<p style="font-size:12px;opacity:.78;margin:8px 0 14px">' + html + '</p>'; }
  function h3(x) { return '<h3 style="margin:0 0 8px">' + x + '</h3>'; }
  /* every cell carries its column name, so a phone can stack the row into a block instead of
     squeezing five columns into 390 px */
  function tbl(head, rows) {
    var h = head.map(function (x, i) { return '<th data-col="' + i + '">' + x + '</th>'; }).join('');
    return '<div class="card"><table class="tx tight"><tr>' + h + '</tr>' +
      (rows.length ? rows.map(function (r) {
        return '<tr>' + r.map(function (c, i) { return '<td data-l="' + esc(String(head[i] == null ? '' : head[i]).replace(/<[^>]+>/g, '')) + '">' + c + '</td>'; }).join('') + '</tr>';
      }).join('') : '<tr><td colspan="' + head.length + '">' + t('none') + '</td></tr>') + '</table></div>';
  }
  function kpi(label, value, sub) { return '<div class="card" style="margin:0"><h3 style="font-size:13px;opacity:.7;margin:0 0 4px">' + label + '</h3><div style="font-size:20px;font-weight:700">' + value + '</div>' + (sub ? '<div style="font-size:11px;opacity:.65;margin-top:3px">' + sub + '</div>' : '') + '</div>'; }
  function krow() { var a = [].slice.call(arguments); return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px">' + a.join('') + '</div>'; }
  function num2(x) { return Math.round(x * 100) / 100; }
  /* The three states of one ledger entry's supplier invoice, read in one place. 'have' means the
     supplier's tax invoice is on file and their number sits in supplier_trn; 'none' means this
     supplier gave no tax invoice, so the VAT inside the price is a cost and is settled; null means
     nobody has said yet, which is what still has to be chased. An entry marked before #332 carries
     only tax_invoice = true and reads as 'have'. */
  function invState(l) {
    if (l.invoice_state === 'have' || l.invoice_state === 'none') return l.invoice_state;
    return l.tax_invoice === true ? 'have' : null;
  }

  /* ---------------- settings ---------------- */
  var DEF = { entity: 'company', regime: 'simplified', vat: false, trn: '', branch: '', seller: 'TELEGANT', addr: '', crn: '', vat_no: '',
    seller_ar: '', addr_ar: '', branch_ar: '',
    fy: (new Date().getFullYear()) + '-01-01', start: '', employees: 0, payroll: 0, mode: 'add', suppliers_invoice: false,
    inv_form: 'simple', cogs: null };
  function cfg() {
    var c = {}, k;
    for (k in DEF) c[k] = DEF[k];
    var v = (S.cfg && typeof S.cfg === 'object') ? S.cfg : {};
    for (k in v) if (v[k] !== undefined && v[k] !== null && v[k] !== '') c[k] = v[k];
    window.__tgTaxCfg = c;   /* the registrations sub-tab saves its numbers into the same object */
    return c;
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
  async function load() {
    S.err = null;
    try {
      var r = await Promise.all([all('orders'), all('ledger'),
        db().from('site_settings').select('*').in('key', [CK, IK, SHEET, 'books_cfg']),
        /* the invoice document behind each entry (#335). Read here, not per row, so the VAT card can
           say which entries claim an invoice with no paper behind it. A non-owner gets nothing back,
           and then the document state is simply not shown. */
        all('ledger_docs').catch(function () { return []; })]);
      var st = {};
      (r[2] && r[2].data || []).forEach(function (row) { st[row.key] = row.value; });
      S.cfg = st[CK] || null;
      /* VAT registration is one date, set in Money > Books, and this tab reads the same setting so a
         registered store can never show a price or a working without VAT somewhere else. If the
         date is set, the store is registered from that day. */
      var bc = st['books_cfg'] || {};
      S.vatFrom = (bc && bc.vat_from) ? String(bc.vat_from) : '';
      if (S.vatFrom) {
        S.cfg = Object.assign({}, S.cfg || {});
        S.cfg.vat = true;
      }
      S.inv = (st[IK] && typeof st[IK] === 'object') ? st[IK] : {};
      S.raw = { orders: r[0] || [], ledger: r[1] || [], sheet: st[SHEET] || null, docs: r[3] || [] };
      S.a = analyse(S.raw);
    } catch (e) {
      S.raw = null; S.a = null; S.err = (e && e.message) || String(e);
    }
  }
  async function saveCfg(patch) {
    var c = cfg(), k;
    for (k in patch) c[k] = patch[k];
    var r = await db().from('site_settings').upsert({ key: CK, value: c });
    if (r.error) { alert(r.error.message); return false; }
    S.cfg = c; S.a = analyse(S.raw);
    await saveLegal(c);
    return true;
  }
  /* The website footer is read by signed-out visitors, and tax_cfg is not readable by them (it carries
     the payroll), so the numbers that print in public live in their own key, written in the same save. */
  async function saveLegal(c) {
    var v = { seller: c.seller || '', seller_ar: c.seller_ar || '', crn: c.crn || '', trn: c.trn || '', vat_no: c.vat_no || '',
      addr: c.addr || '', addr_ar: c.addr_ar || '', at: new Date().toISOString() };
    var r = await db().from('site_settings').upsert({ key: 'seller_legal', value: v });
    if (r.error) alert((lang() === 'ar' ? 'تم الحفظ، لكن نسخة تذييل الموقع لم تُكتب: ' : 'Saved, but the website footer copy could not be written: ') + r.error.message);
  }

  /* cost of one shirt from the Cost and price tab: fabric + 5% waste + making + trims + inbound */
  function unitCost(sheet) {
    if (!sheet || !sheet.items) return 0;
    var vals = [];
    for (var k in sheet.items) {
      var it = sheet.items[k] || {};
      var pm = num(it.priceM), cons = num(it.cons);
      if (!(pm > 0) || !(cons > 0)) continue;
      vals.push(cons * pm * 1.05 + num(it.cmt) + num(it.trims) + num(it.inbound));
    }
    if (!vals.length) return 0;
    return vals.reduce(function (s, x) { return s + x; }, 0) / vals.length;
  }

  /* the sliding scale of art 8: each slice taxed at its own rate */
  function schedule(profit, bands) {
    var tax = 0, lo = 0;
    for (var i = 0; i < bands.length; i++) {
      var hi = bands[i][0], r = bands[i][1];
      if (profit > lo) tax += (Math.min(profit, hi) - lo) * r;
      lo = hi;
      if (profit <= hi) break;
    }
    return Math.max(tax, 0);
  }
  function simpBand(turnover) {
    for (var i = 0; i < R.SIMP.length; i++) if (turnover < R.SIMP[i][0]) return R.SIMP[i];
    return null;
  }

  /* ---------------- the arithmetic ---------------- */
  function analyse(raw) {
    var c = cfg(), fy = ymd(c.fy), fyEnd = addYears(fy, 1);
    var when = function (o) { return ymd(o.delivered_at || o.created_at); };
    var orders = (raw.orders || []).filter(function (o) { return !o.deleted_at; });
    var inFy = function (o) { var d = when(o); return d >= fy && d <= fyEnd; };
    var delivered = orders.filter(function (o) { return o.status === 'delivered' && inFy(o); });
    var open = orders.filter(function (o) { return o.status !== 'delivered' && o.status !== 'cancelled' && inFy(o); });
    var sum = function (a, k) { return a.reduce(function (s, o) { return s + num(o[k]); }, 0); };

    var refunds = sum(delivered, 'refund_amount');
    var gross = sum(delivered, 'total');
    var sales = Math.max(gross - refunds, 0);
    var goods = sum(delivered, 'subtotal'), deliv = sum(delivered, 'delivery_fee'), disc = sum(delivered, 'discount_amount');
    var units = 0;
    delivered.forEach(function (o) { (o.items || []).forEach(function (x) { units += num(x.qty) || 1; }); });

    var ledger = (raw.ledger || []).filter(function (l) { var d = ymd(l.entry_date); return d >= fy && d <= fyEnd; });
    var purchases = ledger.filter(function (l) { return l.kind === 'purchase'; }).reduce(function (s, l) { return s + num(l.amount); }, 0);
    var expenses = ledger.filter(function (l) { return l.kind === 'expense'; }).reduce(function (s, l) { return s + num(l.amount); }, 0);

    var uc = unitCost(raw.sheet);
    var cogsAuto = uc > 0 ? units * uc : purchases;
    var cogsSet = (c.cogs !== null && c.cogs !== undefined && c.cogs !== '' && isFinite(Number(c.cogs)));
    var cogs = cogsSet ? Number(c.cogs) : cogsAuto;
    var profit = sales - cogs - expenses;

    var band = simpBand(sales);
    var simp = band ? sales * band[1] : null;
    var cit = Math.max(profit, 0) * R.CIT;
    var sole = schedule(Math.max(profit, 0), R.PAY);

    /* VAT. Registered: 14% on the sales, less the VAT inside the purchases you hold invoices for. */
    /* Which purchases and costs carry a supplier tax invoice. The fact is on the ledger entry,
       marked in Accounting, not one switch for every supplier: the VAT inside a price is only
       reclaimable when that purchase came with the supplier's tax invoice carrying their
       registration number (art 22), and art 22 also refuses the deduction for a supplier on the
       simplified registration system (art 17 para 1). */
    /* Three states, not two: an entry with an invoice on file, an entry whose supplier gave none
       (settled, the VAT is a cost), and an entry nobody has marked yet (still to chase). Before
       #332 every entry that was not 'on file' read the same, which mixed a supplier who refused
       with paperwork that is still in a drawer. */
    var sumOf = function (rows) { return rows.reduce(function (s, l) { return s + num(l.amount); }, 0); };
    var only = function (rows, kind) { return rows.filter(function (l) { return l.kind === kind; }); };
    var invRows = ledger.filter(function (l) { return invState(l) === 'have'; });
    var noRows = ledger.filter(function (l) { return invState(l) === 'none'; });
    var openRows = ledger.filter(function (l) { return invState(l) === null; });
    /* which entries have their document uploaded (#335). An entry can say "invoice on file" while no
       paper sits behind it; that gap is counted here so the card can say it out loud. */
    var docOf = {};
    (raw.docs || []).forEach(function (d) { if (d && d.ledger_id != null) docOf[String(d.ledger_id)] = d; });
    var haveNoDoc = invRows.filter(function (l) { return !docOf[String(l.id)]; });
    var haveNoDocAmt = sumOf(haveNoDoc);
    var invAmt = sumOf(invRows), noAmt = sumOf(noRows), openAmt = sumOf(openRows);
    var purchInv = sumOf(only(invRows, 'purchase'));
    var purchNo = sumOf(only(noRows, 'purchase'));
    var purchOpen = sumOf(only(openRows, 'purchase'));
    var expInv = invAmt - purchInv;
    /* the old single answer is kept readable: it still applies while no entry is marked at all */
    var legacyInv = invRows.length === 0 && noRows.length === 0 && c.suppliers_invoice === true;
    var invBase = legacyInv ? purchases : invAmt;
    var vatInvWorth = invBase * R.VAT / (1 + R.VAT);
    /* the VAT inside what he paid the suppliers who gave no invoice, and inside what is not marked */
    var vatSettled = noAmt * R.VAT / (1 + R.VAT);
    var vatOpen = openAmt * R.VAT / (1 + R.VAT);

    var vatOut = 0, vatEx = sales, vatIn = 0, vatNet = 0, vatLost = 0;
    if (c.vat) {
      vatOut = c.mode === 'absorb' ? sales * R.VAT / (1 + R.VAT) : sales * R.VAT;
      vatEx = sales - (c.mode === 'absorb' ? vatOut : 0);
      vatIn = vatInvWorth;
      vatLost = legacyInv ? 0 : Math.max(purchases + expenses - invAmt, 0) * R.VAT / (1 + R.VAT);
      vatNet = vatOut - vatIn;
    }

    /* the registration threshold looks at the last twelve months, not the fiscal year */
    var from12 = iso(new Date(Date.now() - 365 * 864e5));
    var last12 = orders.filter(function (o) { return o.status === 'delivered' && when(o) >= from12; });
    var sales12 = Math.max(sum(last12, 'total') - sum(last12, 'refund_amount'), 0);

    /* payroll, only when there really are people on it */
    var emp = Math.round(num(c.employees)), pay = num(c.payroll);
    var grossY = pay * 12;
    var perHead = emp > 0 ? pay / emp : 0;
    var insMonth = emp > 0 ? Math.min(Math.max(perHead, R.SI_FLOOR), R.SI_CAP) : 0;
    var insBaseY = insMonth * 12 * emp;
    var eeIns = insBaseY * R.SI_EE, erIns = insBaseY * R.SI_ER;
    var payTax = emp > 0 ? schedule(Math.max(grossY - eeIns, 0), R.PAY) : 0;

    /* withholding: what you deduct from a supplier's payment and remit (not your own cost) */
    var wht = c.regime === 'simplified' ? 0 : purchases * R.WHT_BUY;

    var income = c.regime === 'simplified' ? (simp == null ? cit : simp) : (c.entity === 'sole' ? sole : cit);
    var total = income + (c.vat ? Math.max(vatNet, 0) : 0) + payTax;

    var invList = delivered.slice().sort(function (a, b) { return when(a) < when(b) ? -1 : 1; });

    return { fy: fy, fyEnd: fyEnd, c: c, orders: orders, delivered: delivered, open: open,
      refunds: refunds, gross: gross, sales: sales, goods: goods, deliv: deliv, disc: disc, units: units,
      purchases: purchases, expenses: expenses, uc: uc, cogs: cogs, cogsAuto: cogsAuto, cogsSet: cogsSet, profit: profit,
      band: band, simp: simp, cit: cit, sole: sole, income: income,
      vatOut: vatOut, vatEx: vatEx, vatIn: vatIn, vatNet: vatNet, sales12: sales12,
      ledger: ledger, invRows: invRows, noRows: noRows, openRows: openRows, invAmt: invAmt,
      docOf: docOf, haveNoDoc: haveNoDoc, haveNoDocAmt: haveNoDocAmt,
      noAmt: noAmt, openAmt: openAmt, purchInv: purchInv, purchNo: purchNo, purchOpen: purchOpen,
      expInv: expInv, legacyInv: legacyInv, vatSettled: vatSettled, vatOpen: vatOpen,
      vatInvWorth: vatInvWorth, vatLost: vatLost,
      emp: emp, pay: pay, grossY: grossY, eeIns: eeIns, erIns: erIns, payTax: payTax, insMonth: insMonth,
      wht: wht, total: total, invList: invList, today: iso(new Date()) };
  }

  /* ---------------- the invoice register: a number is given once and never changes ---------------- */
  async function issueNo(order) {
    var key = String(order.id);
    if (S.inv[key] && S.inv[key].no) return S.inv[key];
    var max = 0, k;
    for (k in S.inv) max = Math.max(max, num(S.inv[k].n));
    var year = ymd(order.delivered_at || order.created_at).slice(0, 4) || String(new Date().getFullYear());
    var rec = { n: max + 1, no: year + '-' + String(max + 1).padStart(4, '0'), at: new Date().toISOString() };
    S.inv[key] = rec;
    var r = await db().from('site_settings').upsert({ key: IK, value: S.inv });
    if (r.error) { delete S.inv[key]; throw new Error(r.error.message); }
    return rec;
  }

  /* words used by the sections below, kept next to them so nothing is missed */
  var DX = {
    margin: ['margin', 'هامش'], orders: ['orders', 'طلب'],
    devFee: ['State development fee (Law 147/1984)', 'رسم تنمية الموارد المالية للدولة (قانون 147/1984)'],
    stamp: ['Stamp duty', 'ضريبة الدمغة'],
    wht: ['Withholding on supplier payments', 'الخصم من مدفوعات الموردين'],
    si: ['social insurance', 'التأمينات الاجتماعية'], pay: ['Payroll tax', 'ضريبة المرتبات'],
    total_row: ['Total', 'الإجمالي'], na_why: ['Why not', 'السبب'],
    refunds: ['Refunds', 'المبالغ المستردة'], customer: ['Customer', 'العميل'],
    vat_if: ['What VAT would cost you once you register', 'ماذا تكلفك الضريبة بعد التسجيل'],
    wht_out: ['Law 6/2025 art 11 takes you out of the withholding system', 'قانون 6/2025 مادة 11 يخرجك من نظام الخصم تحت حساب الضريبة'],
    exempt6: ['Law 6/2025 art 7 exempts you', 'قانون 6/2025 مادة 7 يعفيك']
  };
  (function () { for (var k in DX) D[k] = DX[k]; })();

  /* ---------------- sections ---------------- */
  /* The three figures in the order he asked for: the profit the tax is worked out on, the tax
     itself, and what is left after it. The rate is the one this tab already applies, and the line
     under it says which case that rate rests on today and the article it comes from. */
  function taxToProfit(a) {
    var c = a.c;
    var how = c.regime === 'simplified'
      ? (a.band ? pct(a.band[1], 2) + ' × ' + money(a.sales) + ' ' + t('tax_on_sales') : t('inc_over'))
      : (c.entity === 'sole' ? money(Math.max(a.profit, 0)) + ' · 0 → 27.5%' : pct(R.CIT, 1) + ' × ' + money(Math.max(a.profit, 0)));
    var assume = c.regime === 'simplified' ? t('tax_assume_simp') : (c.entity === 'sole' ? t('tax_assume_sole') : t('tax_assume_co'));
    var row = function (lab, val, extra) {
      return '<tr><td style="border:0;padding:5px 0">' + lab + '</td><td style="border:0;padding:5px 0;text-align:end"><b>' + val + '</b>' +
        (extra ? ' <span style="font-size:11px;opacity:.7">' + extra + '</span>' : '') + '</td></tr>';
    };
    return card(h3(t('tax_to_profit')) + '<table style="min-width:0">' +
      row(t('tax_profit'), money(a.profit)) +
      row(t('tax_on_profit'), money(a.income), how) +
      row('<b>' + t('tax_after') + '</b>', money(a.profit - a.income)) +
      '</table>' + note(assume + ' ' + srcCell(c.regime === 'simplified' ? 'simp' : (c.entity === 'sole' ? 'pay' : 'cit'))));
  }

  function secSummary(a) {
    var c = a.c, rows = [];
    var how = c.regime === 'simplified'
      ? (a.simp == null ? t('inc_over') : pct(a.band[1], 2) + ' × ' + money(a.sales))
      : (c.entity === 'sole' ? money(Math.max(a.profit, 0)) + ' · 0 → 27.5%' : pct(R.CIT, 1) + ' × ' + money(Math.max(a.profit, 0)));
    rows.push([t('inc_title'), '<b>' + money(a.income) + '</b>', how, srcCell(c.regime === 'simplified' ? 'simp' : (c.entity === 'sole' ? 'pay' : 'cit')), a.income > 0 ? t('st_due') : t('st_none')]);

    if (c.vat) {
      rows.push([t('vat_title'), '<b>' + money(Math.max(a.vatNet, 0)) + '</b>', pct(R.VAT, 0) + ' × ' + money(a.vatEx) + ' − ' + money(a.vatIn), srcCell('vatRate'), a.vatNet > 0 ? t('st_due') : t('st_none')]);
    } else {
      rows.push([t('vat_title'), money(0), t('vat_not') + ' · ' + t('vat_remaining') + ': ' + money(Math.max(R.VAT_MIN - a.sales12, 0)), srcCell('vatReg'), t('st_reg')]);
    }
    if (a.emp > 0) rows.push([t('pay') + ' (' + a.emp + ')', '<b>' + money(a.payTax) + '</b>', money(a.grossY) + ' − ' + money(a.eeIns) + ' ' + t('si'), srcCell('pay'), t('st_check')]);

    var ex = c.regime === 'simplified';
    rows.push([t('devFee'), money(0), ex ? t('exempt6') : t('st_check'), srcCell('devFee'), ex ? t('st_exempt') : t('st_check')]);
    rows.push([t('stamp'), money(0), ex ? t('exempt6') : t('st_check'), srcCell('simpEx'), ex ? t('st_exempt') : t('st_check')]);
    rows.push([t('wht'), money(a.wht), ex ? t('wht_out') : pct(R.WHT_BUY, 0) + ' × ' + money(a.purchases), srcCell(ex ? 'simpWht' : 'wht'), ex ? t('st_exempt') : t('st_check')]);

    return krow(
      kpi(t('k_sales'), money(a.sales), fm(a.delivered.length) + ' ' + t('orders')),
      kpi(t('k_profit'), money(a.profit), pct(a.sales ? a.profit / a.sales : 0) + ' ' + t('margin')),
      kpi(t('k_income'), money(a.income), c.regime === 'simplified' ? t('cfg_simp') : t('cfg_std')),
      kpi(t('k_total'), money(a.total), a.fy + ' → ' + a.fyEnd)
    ) + taxToProfit(a) + note(t('profit_note')) + card(h3(t('sum_title')) + tbl([t('th_tax'), t('amount'), t('th_how'), t('source'), t('status')], rows) + note(t('sum_note')) + accBlock());
  }

  function accBlock() {
    var li = ['acc1', 'acc2', 'acc3', 'acc4', 'acc5', 'acc6'].map(function (k) { return '<li style="margin:4px 0">' + t(k) + '</li>'; }).join('');
    return '<div style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-top:6px"><b style="font-size:13px">' + t('acc_title') + '</b><ul style="margin:8px 0 0;padding-inline-start:18px;font-size:12px;opacity:.85">' + li + '</ul></div>';
  }

  function secIncome(a) {
    var c = a.c;
    var work = [
      [t('sales'), money(a.sales), ''],
      ['&nbsp;&nbsp;' + t('goods'), money(a.goods), ''],
      ['&nbsp;&nbsp;' + t('delivery'), money(a.deliv), ''],
      ['&nbsp;&nbsp;' + t('discounts'), '− ' + money(a.disc), ''],
      ['&nbsp;&nbsp;' + t('refunds'), '− ' + money(a.refunds), ''],
      [t('cogs'), '<input id="taxCogs" type="number" min="0" step="1" value="' + Math.round(a.cogs) + '" style="width:110px"> <button class="b" data-tax="cogs">' + t('save') + '</button>', a.uc > 0 ? t('cogs_hint') + ' ' + money(a.uc) : ''],
      [t('purchases_book'), money(a.purchases), ''],
      [t('expenses'), '− ' + money(a.expenses), ''],
      ['<b>' + t('profit') + '</b>', '<b>' + money(a.profit) + '</b>', pct(a.sales ? a.profit / a.sales : 0) + ' ' + t('margin')]
    ];
    /* the manufacturer and fabric money, split by whether its invoice is on file */
    if (a.purchases > 0) {
      var pi = -1, wi;
      for (wi = 0; wi < work.length; wi++) if (work[wi][0] === t('purchases_book')) pi = wi;
      if (pi >= 0) {
        var split = [];
        if (a.legacyInv) split.push(['&nbsp;&nbsp;' + t('inc_inv'), money(a.purchases), '']);
        else {
          if (a.purchInv > 0) split.push(['&nbsp;&nbsp;' + t('inc_inv'), money(a.purchInv), '']);
          if (a.purchNo > 0) split.push(['&nbsp;&nbsp;' + t('inc_noinv'), money(a.purchNo), '']);
          if (a.purchOpen > 0) split.push(['&nbsp;&nbsp;' + t('inc_open'), money(a.purchOpen), '']);
        }
        if (!split.length) split.push(['&nbsp;&nbsp;' + t('inc_noinv'), money(a.purchases), '']);
        work.splice.apply(work, [pi + 1, 0].concat(split));
      }
    }
    var best = Math.min.apply(null, [a.simp == null ? Infinity : a.simp, a.cit, a.sole]);
    var rows = [
      ['<b>' + t('simp_name') + '</b>', a.band ? pct(a.band[1], 2) : '-', money(a.simp), a.band ? '&lt; ' + money(a.band[0]) : '&gt; 20m', (c.regime === 'simplified' ? '✓ ' + t('chosen') : '') + (a.simp != null && a.simp === best ? ' · ' + t('cheaper') : '')],
      ['<b>' + t('std_name') + '</b>', pct(R.CIT, 1), money(a.cit), money(Math.max(a.profit, 0)), (c.regime !== 'simplified' && c.entity === 'company' ? '✓ ' + t('chosen') : '') + (a.cit === best ? ' · ' + t('cheaper') : '')],
      ['<b>' + t('sole_name') + '</b>', '0 → 27.5%', money(a.sole), money(Math.max(a.profit, 0)), (c.regime !== 'simplified' && c.entity === 'sole' ? '✓ ' + t('chosen') : '') + (a.sole === best ? ' · ' + t('cheaper') : '')]
    ];
    return card(h3(t('inc_title')) + '<table style="min-width:0">' + work.map(function (r) {
        return '<tr><td style="border:0;padding:4px 0">' + r[0] + '</td><td style="border:0;padding:4px 0;text-align:end"><b>' + r[1] + '</b></td><td style="border:0;padding:4px 0;font-size:11px;opacity:.7;text-align:end">' + r[2] + '</td></tr>';
      }).join('') + '</table>' + note(t('cogs_note')) + note(t('inc_inv_note')) + note(srcCell('cit')))
      + card(h3(t('inc_title') + ' · ' + t('rate')) + '<table><tr><th>' + t('th_tax') + '</th><th>' + t('rate') + '</th><th>' + t('tax') + '</th><th>' + t('band') + '</th><th></th></tr>' +
        rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>' +
        note(srcCell('simp') + ' · ' + srcCell('cit') + ' · ' + srcCell('pay')) + note(t('inc_lock')) + note(t('inc_note')));
  }

  /* What each purchase and cost says about its own supplier invoice, and what the missing ones cost. */
  /* What each purchase and cost says about its own supplier invoice, and what the ones with no
     invoice cost him: the summary, then the suppliers who gave none with the VAT that is now a
     cost, then every entry with the state it carries. */
  function invCard(a) {
    var c = a.c;
    /* the document state is shown only to the account that can open the documents (the owner) */
    var isOwner = window.__tgIsOwner === true;
    var all = (a.ledger || []).slice().sort(function (x, y) { return String(y.entry_date).localeCompare(String(x.entry_date)); });
    if (!all.length) return '';
    var reclaim = c.vat ? a.vatIn : a.vatInvWorth;
    var rows = [[c.vat ? (a.legacyInv ? t('inv_legacy_head') : t('inv_reclaim')) : t('inv_would'), '<b>' + money(reclaim) + '</b>']];
    if (!a.legacyInv) {
      if (a.noAmt > 0) rows.push([t('inv_settled'), money(a.vatSettled)]);
      if (a.openAmt > 0) rows.push([t('inv_open'), money(a.vatOpen)]);
    }
    if (isOwner && a.haveNoDoc && a.haveNoDoc.length) {
      rows.push([t('inv_nodoc'), '<b style="color:#c0392b">' + String(a.haveNoDoc.length) + ' · ' + money(a.haveNoDocAmt) + '</b>']);
    }
    var head = '<table style="min-width:0">' + rows.map(function (r) {
      return '<tr><td style="border:0">' + r[0] + '</td><td style="border:0;text-align:end">' + r[1] + '</td></tr>';
    }).join('') + '</table>';
    var out = card(h3(t('inv_card')) + head + note(t('inv_card_note')) +
      (a.legacyInv ? note(t('inv_legacy')) : '') +
      (a.noAmt > 0 ? note(t('inv_settled_note')) : '') +
      (a.openAmt > 0 ? note(t('inv_open_note')) : '') +
      (isOwner && a.haveNoDoc && a.haveNoDoc.length ? note(t('inv_nodoc_note')) : ''));

    /* the suppliers who gave no tax invoice, and the VAT inside what he paid each one */
    if (a.noRows.length) {
      var by = {}, order = [];
      a.noRows.forEach(function (l) {
        var k = String(l.supplier || l.description || l.category || '').trim() || t('inv_no_name');
        if (!by[k]) { by[k] = { amt: 0, n: 0 }; order.push(k); }
        by[k].amt += num(l.amount); by[k].n += 1;
      });
      order.sort(function (x, y) { return by[y].amt - by[x].amt; });
      var body = order.map(function (k) {
        return [esc(k), String(by[k].n), money(by[k].amt), money(by[k].amt * R.VAT / (1 + R.VAT))];
      });
      body.push(['<b>' + t('inv_total') + '</b>', '<b>' + String(a.noRows.length) + '</b>',
        '<b>' + money(a.noAmt) + '</b>', '<b>' + money(a.vatSettled) + '</b>']);
      out += '<p style="font-size:13px;font-weight:700;margin:14px 0 6px">' + t('inv_no_title') + '</p>' +
        tbl([t('th_supplier'), t('inv_entries'), t('amount'), t('inv_col_no')], body);
    }

    var shown = all.slice(0, 40), list = '';
    if (shown.length) {
      list = tbl([t('inv_date'), t('th_supplier'), t('amount'), t('th_inv')].concat(a.legacyInv ? [] : [t('inv_col')]),
        shown.map(function (l) {
          var st = invState(l);
          var trn = l.supplier_trn ? '<br><bdi dir="ltr" style="font-size:11px;opacity:.7">' + esc(l.supplier_trn) + '</bdi>' : '';
          var cell = st === 'have' ? '<b style="color:#27ae60">' + t('invflag_yes') + '</b>'
            : st === 'none' ? '<b style="color:#c9a24b">' + t('invflag_none') + '</b>'
            : '<span style="opacity:.6">' + t('invflag_open') + '</span>';
          /* the paper, said beside the claim: attached, or missing and named as missing */
          if (isOwner && st === 'have') {
            cell += a.docOf[String(l.id)]
              ? '<br><small style="color:#27ae60">' + t('doc_yes') + '</small>'
              : '<br><small style="color:#c0392b">' + t('doc_no') + '</small>';
          }
          return [esc(l.entry_date), esc(l.supplier || l.description || '') + trn, money(num(l.amount)), cell]
            .concat(a.legacyInv ? [] : [st === 'have' ? money(num(l.amount) * R.VAT / (1 + R.VAT)) : money(0)]);
        }));
      if (all.length > shown.length) list += '<p style="font-size:12px;opacity:.75;margin:6px 0 0">' + t('inv_more') + '</p>';
    }
    return out + list + note(srcCell('vatIn'));
  }

  function secVat(a) {
    var c = a.c, left = Math.max(R.VAT_MIN - a.sales12, 0), used = Math.min(a.sales12 / R.VAT_MIN, 1);
    var bar = '<div style="height:10px;border-radius:6px;background:rgba(0,0,0,.08);overflow:hidden;margin:8px 0 4px"><div style="height:100%;width:' + (used * 100).toFixed(1) + '%;background:var(--gold)"></div></div>';
    var status = c.vat
      ? '<b style="color:#27ae60">' + t('vat_reg') + '</b>' + (c.trn ? ' · <bdi dir="ltr">' + esc(c.trn) + '</bdi>' : '')
      : '<b style="color:#c0392b">' + t('vat_not') + '</b>';
    var head = card(h3(t('vat_title')) + '<div style="font-size:14px;margin-bottom:6px">' + status + '</div>' +
      '<div style="font-size:12px;opacity:.8">' + t('vat_progress') + ': <b>' + money(a.sales12) + '</b> ' + t('of') + ' ' + money(R.VAT_MIN) + '</div>' + bar +
      '<div style="font-size:12px">' + t('vat_remaining') + ': <b>' + money(left) + '</b></div>' + note(t('vat_cross')) + note(srcCell('vatReg') + ' · ' + srcCell('vatRate')));

    if (!c.vat) {
      var absorb = a.sales * R.VAT / (1 + R.VAT);
      return head + card(h3(t('vat_if')) +
        '<table style="min-width:0"><tr><td style="border:0">' + t('vat_absorb') + '</td><td style="border:0;text-align:end"><b>' + money(absorb) + '</b></td></tr>' +
        '<tr><td style="border:0">' + t('vat_add') + '</td><td style="border:0;text-align:end"><b>' + money(a.sales * R.VAT) + '</b></td></tr></table>' +
        note(a.invRows.length ? t('vat_input_marked') : t('vat_input_none')) + note(srcCell('vatRate'))) + invCard(a);
    }
    var rows = [
      [t('vat_excl'), money(a.vatEx)],
      [t('vat_output'), '<b>' + money(a.vatOut) + '</b>'],
      [t('vat_input'), '− ' + money(a.vatIn)],
      ['<b>' + t('vat_net') + '</b>', '<b>' + money(a.vatNet) + '</b>'],
      [t('vat_freq'), c.regime === 'simplified' ? t('vat_freq_q') : t('vat_freq_month')]
    ];
    return head + card('<table style="min-width:0">' + rows.map(function (r) {
      return '<tr><td style="border:0">' + r[0] + '</td><td style="border:0;text-align:end">' + r[1] + '</td></tr>';
    }).join('') + '</table>' + note(a.legacyInv ? t('vat_input_yes') : (a.invRows.length ? t('vat_input_marked') : t('vat_input_none'))) + note(srcCell('vatRate') + ' · ' + srcCell('simpFil'))) + invCard(a);
  }

  /* ---------------- the first year, claim by claim ---------------- */
  function firstData() {
    return [
      { law: 'cit', v: 'no', en: ['A new company pays no income tax in its first operating year',
        'No such provision exists. Art 49 charges 22.5% on net profit from the first pound, and Law 6/2025 has no first-year exemption either.', 'No'],
        ar: ['الشركة الجديدة لا تدفع ضريبة دخل في أول سنة تشغيل',
        'لا يوجد نص بهذا. المادة 49 تفرض 22.5% على صافي الربح من أول جنيه، وقانون 6/2025 لا يعفي السنة الأولى أيضاً.', 'لا'] },
      { law: 'simp', v: 'yes', en: ['Under the simplified regime the first year is almost nothing',
        'True in effect, not in law: 0.4% of turnover while it stays under 500,000 EGP.', 'Yes, near zero'],
        ar: ['في النظام المبسَّط السنة الأولى تكاد تكون صفراً',
        'صحيح عملياً لا قانوناً: 0.4% من حجم الأعمال ما دام أقل من 500 ألف جنيه.', 'نعم، قريبة من الصفر'] },
      { law: 'simpFil', v: 'part', en: ['Small businesses get a five-year exemption',
        'It is a five-year promise not to examine your returns (art 12), and a five-year lock-in once you elect (art 5). The tax is still due.', 'Partly: no examination, tax still due'],
        ar: ['المشروعات الصغيرة لها إعفاء خمس سنوات',
        'هو وعد بعدم فحص إقراراتك خمس سنوات (مادة 12)، والتزام بعدم العدول خمس سنوات (مادة 5). الضريبة تبقى مستحقة.', 'جزئياً: لا فحص، والضريبة مستحقة'] },
      { law: 'simpEx', v: 'yes', en: ['Registering the company is exempt from stamp duty and notarisation',
        'Yes: formation contracts, financing and mortgage contracts, and the land registration for the project (art 7). A one-off saving at formation.', 'Yes'],
        ar: ['تأسيس الشركة معفى من الدمغة والتوثيق',
        'نعم: عقود التأسيس وعقود التسهيلات والرهن وتوثيق الأراضي اللازمة للمشروع (مادة 7). توفير لمرة واحدة عند التأسيس.', 'نعم'] },
      { law: 'simpEx', v: 'yes', en: ['Small projects are exempt from the development fee and the tax on distributions',
        'Yes, while you are under Law 6/2025 (arts 7 and 9), together with the capital-gains tax on selling fixed assets (art 8).', 'Yes, if you elect it'],
        ar: ['المشروعات الصغيرة معفاة من رسم تنمية الموارد ومن ضريبة التوزيعات',
        'نعم، ما دمت داخل قانون 6/2025 (المادتان 7 و9)، ومعها الإعفاء من ضريبة الأرباح الرأسمالية عند بيع الأصول الثابتة (مادة 8).', 'نعم، إذا اخترته'] },
      { law: 'prof', v: 'no', en: ['Professionals get three tax-free years at the start',
        'Art 36(5): three years for members of a professional syndicate, capped at 50,000 EGP a year. A shop and a company are not a profession.', 'No'],
        ar: ['أصحاب المهن الحرة لهم ثلاث سنوات معفاة في البداية',
        'المادة 36 بند 5: ثلاث سنوات لأعضاء النقابات المهنية بحد 50 ألف جنيه سنوياً. المتجر والشركة ليسا مهنة حرة.', 'لا'] },
      { law: 'invLaw', v: 'no', en: ['Investment projects get a tax holiday',
        'Law 72/2017 art 11 gives a discount off taxable profit (up to 50% of the investment cost), only for projects licensed under the investment law and on the investment map. A retail clothing shop is not one.', 'No'],
        ar: ['المشروعات الاستثمارية لها إعفاء ضريبي',
        'قانون 72/2017 مادة 11 يمنح خصماً من الأرباح الخاضعة (حتى 50% من تكلفة الاستثمار)، لمشروعات مرخصة بقانون الاستثمار وعلى خريطة الاستثمار فقط. متجر ملابس ليس منها.', 'لا'] },
      { law: 'amnesty', v: 'no', en: ['The 2025 amnesty lets you register without being chased for past years',
        'Law 5/2025 gave three months from 12 February 2025 to register with no pursuit for earlier periods. That window closed in May 2025.', 'No, it has expired'],
        ar: ['تصالح 2025 يتيح التسجيل دون مطاردة عن سنوات سابقة',
        'قانون 5/2025 أعطى ثلاثة أشهر من 12 فبراير 2025 للتسجيل دون مطالبة عن فترات سابقة. انتهت المهلة في مايو 2025.', 'لا، انتهت'] },
      { law: 'period', v: 'yes', en: ['Your first year is short, so the bill is smaller',
        'Art 5 allows a tax period shorter than twelve months; the tax is then computed on that period\'s profit. Proportional, not exempt.', 'Yes, proportional'],
        ar: ['السنة الأولى أقصر فالفترة أقل',
        'المادة 5 تسمح بفترة ضريبية أقل من اثني عشر شهراً، وتُحسب الضريبة على ربح تلك الفترة. تناسبية لا إعفاء.', 'نعم، تناسبية'] },
      { law: 'vatReg', v: 'no', en: ['You owe nothing because you have no tax card yet',
        'Being unregistered does not exempt you; the obligation starts with the activity. What is true: until you register you cannot issue a tax invoice, and your buyers cannot claim VAT on what they buy from you.', 'No'],
        ar: ['لا عليك شيء لأنك بلا بطاقة ضريبية',
        'عدم التسجيل لا يعفيك؛ الالتزام يبدأ مع النشاط. الصحيح: قبل التسجيل لا تستطيع إصدار فاتورة ضريبية، ولا يستطيع مشتريك خصم ضريبة على مشترياته منك.', 'لا'] }
    ];
  }
  function secFirst(a) {
    var rows = firstData().map(function (r) {
      var q = lang() === 'ar' ? r.ar : r.en;
      var col = r.v === 'yes' ? '#27ae60' : r.v === 'part' ? '#c9a24b' : '#c0392b';
      return ['<b>' + esc(q[0]) + '</b>', esc(q[1]), '<b style="color:' + col + '">' + esc(q[2]) + '</b>', srcCell(r.law)];
    });
    var cost = [
      [t('inc_title'), money(a.income)],
      [t('vat_title'), a.c.vat ? money(Math.max(a.vatNet, 0)) : money(0)],
      [t('pay'), a.emp > 0 ? money(a.payTax) : money(0)],
      ['<b>' + t('total_row') + '</b>', '<b>' + money(a.total) + '</b>']
    ];
    return card(h3(t('first_title')) + note(t('first_intro')) +
      tbl([t('first_claim'), t('first_says'), t('first_applies'), t('source')], rows).replace(/^<div class="card">|<\/div>$/g, '') +
      note(t('first_unsettled')))
      + card(h3(t('first_now')) + '<table style="min-width:0">' + cost.map(function (r) {
        return '<tr><td style="border:0">' + r[0] + '</td><td style="border:0;text-align:end">' + r[1] + '</td></tr>';
      }).join('') + '</table>' + note(t('sum_note')));
  }

  /* ---------------- deadlines and penalties ---------------- */
  function secCal(a) {
    var q = a.c.regime === 'simplified', ar = lang() === 'ar';
    var rows = [
      { law: 'penLate', en: ['VAT return and payment', q ? 'Every three months, in the month after the quarter' : 'Every month, in the following month',
        'Late filing beyond 60 days: fine 5,000-200,000 EGP, doubled on a repeat within three years. Late payment: compensation on the unpaid tax, capped at 100% of it.'],
        ar: ['إقرار وسداد ضريبة القيمة المضافة', q ? 'كل ثلاثة أشهر، في الشهر التالي للربع' : 'كل شهر، في الشهر التالي',
        'تأخير التقديم أكثر من 60 يوماً: غرامة 5,000-200,000 جنيه، وتتضاعف عند التكرار خلال ثلاث سنوات. تأخير السداد: مقابل تأخير على الضريبة غير المسددة بحد أقصى 100% منها.'] },
      { law: 'ret', en: ['Annual income tax return', 'Before 1 May, or within four months of the fiscal year end (art 83). Signed by an accountant on the Accountants and Auditors Schedule.',
        'The same fine for a return more than 60 days late.'],
        ar: ['الإقرار السنوي لضريبة الدخل', 'قبل 1 مايو، أو خلال أربعة أشهر من نهاية السنة المالية (مادة 83). ويوقّعه محاسب مقيد بجدول المحاسبين والمراجعين.',
        'نفس الغرامة إذا تأخر أكثر من 60 يوماً.'] },
      { law: 'evasion', en: ['Registering for VAT', 'Within 30 days of taxable sales reaching 500,000 EGP in any twelve months.',
        'Treated as tax evasion: three to five years imprisonment and/or a fine of 5,000-50,000 EGP.'],
        ar: ['التسجيل في ضريبة القيمة المضافة', 'خلال 30 يوماً من بلوغ المبيعات الخاضعة 500 ألف جنيه في أي اثني عشر شهراً.',
        'يُعد تهرباً ضريبياً: حبس ثلاث إلى خمس سنوات و/أو غرامة 5,000-50,000 جنيه.'] },
      { law: 'penInv', en: ['Issuing an invoice for every sale', 'With every sale, in the form and with the data art 37 sets out.',
        'Fine 20,000-100,000 EGP for each violation.'],
        ar: ['إصدار فاتورة لكل بيع', 'مع كل بيع، بالشكل والبيانات التي تحددها المادة 37.',
        'غرامة 20,000-100,000 جنيه عن كل مخالفة.'] },
      { law: 'penInv', en: ['Keeping records and invoices', 'Five years from the end of the fiscal year they belong to.', 'Fine up to 50,000 EGP.'],
        ar: ['حفظ الدفاتر والفواتير', 'خمس سنوات من نهاية السنة المالية التي تخصها.', 'غرامة تصل إلى 50,000 جنيه.'] },
      { law: 'simpFil', en: ['Payroll tax', q ? 'One annual reconciliation, no monthly payment (art 12)' : 'Withheld and paid every month',
        'Fines under the Unified Procedures Law; the annual reconciliation is due with the income tax return.'],
        ar: ['ضريبة المرتبات', q ? 'تسوية سنوية واحدة، بلا سداد شهري (مادة 12)' : 'تُخصم وتُسدد كل شهر',
        'غرامات بقانون الإجراءات الضريبية الموحد، والتسوية السنوية مع الإقرار.'] },
      { law: 'penCap', en: ['Late payment, any tax', 'From the day after the deadline.',
        'Monthly compensation, capped at 100% of the tax itself since Law 7/2025 (art 45 bis).'],
        ar: ['التأخير في سداد أي ضريبة', 'من اليوم التالي للموعد.',
        'مقابل تأخير شهري بحد أقصى 100% من الضريبة نفسها منذ قانون 7/2025 (مادة 45 مكرراً).'] }
    ].map(function (r) { var v = ar ? r.ar : r.en; return ['<b>' + esc(v[0]) + '</b>', esc(v[1]), esc(v[2]), srcCell(r.law)]; });
    return card(h3(t('cal_title')) + tbl([t('cal_what'), t('cal_when'), t('cal_pen'), t('source')], rows).replace(/^<div class="card">|<\/div>$/g, ''));
  }

  /* ---------------- invoices ---------------- */
  function secInv(a) {
    var c = a.c;
    var rows = a.invList.map(function (o) {
      var rec = S.inv[String(o.id)];
      var no = rec ? rec.no : '—';
      return ['<b>' + esc(o.order_number || o.id) + '</b>', esc(ymd(o.delivered_at || o.created_at)), esc(o.customer_name || ''), money(o.total), no,
        '<button class="b" data-tax="inv:' + o.id + '">' + (rec ? t('inv_issued') + ' · PDF' : t('inv_pdf')) + '</button>'];
    });
    return card(h3(t('inv_title')) + note(t('inv_note')) +
      '<div class="row" style="margin-bottom:10px"><label>' + t('inv_form') + ' <select id="taxForm"><option value="simple"' + (c.inv_form !== 'vat' ? ' selected' : '') + '>' + t('inv_form_simple') + '</option><option value="vat"' + (c.inv_form === 'vat' ? ' selected' : '') + '>' + t('inv_form_vat') + '</option></select></label></div>' +
      (rows.length ? tbl([t('inv_order'), t('inv_date'), t('customer'), t('inv_total'), t('inv_no'), ''], rows).replace(/^<div class="card">|<\/div>$/g, '') : '<p>' + t('inv_none') + '</p>') +
      note(t('inv_seq')) + note(t('inv_fields')) + note(t('inv_einv')) + note(srcCell('inv') + ' · ' + srcCell('invData') + ' · ' + srcCell('einv')));
  }

  /* ---------------- what does not apply ---------------- */
  function secNa(a) {
    var ar = lang() === 'ar', q = a.c.regime === 'simplified';
    var rows = [
      { law: 'vatRate', en: ['Table tax (schedule tax)', 'Charged on the goods listed in the schedule to the VAT law (tobacco, fuel, some drinks and services). Clothing is not on it.'],
        ar: ['ضريبة الجدول', 'تُفرض على السلع الواردة بجدول قانون القيمة المضافة (تبغ ووقود وبعض المشروبات والخدمات). الملابس ليست منه.'] },
      { law: 'vatReg', en: ['Customs duty', 'Only on imports. Nothing in the store is imported by you.'],
        ar: ['الرسوم الجمركية', 'على الواردات فقط. لا شيء في المتجر تستورده أنت.'] },
      { law: 'vatRate', en: ['Export refunds and zero-rating', 'Zero-rating applies to exports. You sell inside Egypt.'],
        ar: ['استرداد التصدير والسعر الصفري', 'السعر الصفري للتصدير. أنت تبيع داخل مصر.'] },
      { law: 'invLaw', en: ['Free-zone and investment-licensed incentives', 'They need a licence or a free-zone establishment. A shop on the normal regime does not get them.'],
        ar: ['حوافز المناطق الحرة والمشروعات المرخصة بالاستثمار', 'تحتاج ترخيصاً أو إقامة في منطقة حرة. متجر على النظام العادي لا يحصل عليها.'] },
      { law: 'period', en: ['Property tax and the real-estate disposal tax (2.5%)', 'They fall on property you own or sell, not on selling shirts. Law 151/2026 changed the disposal tax in July 2026.'],
        ar: ['ضريبة العقارات وضريبة التصرف في العقار (2.5%)', 'تقع على عقار تملكه أو تبيعه، لا على بيع القمصان. وقانون 151/2026 عدّل ضريبة التصرف في يوليو 2026.'] },
      { law: 'si', en: ['Payroll tax and social insurance', a.emp > 0 ? 'Applies: you entered ' + a.emp + ' people on the payroll, and the estimate is in the summary.' : 'Nothing to pay while nobody is employed. Set the number of people in Settings the day you hire.'],
        ar: ['ضريبة المرتبات والتأمينات', a.emp > 0 ? 'تنطبق: أدخلت ' + a.emp + ' على المرتبات، والتقدير في الملخص.' : 'لا شيء ما دام لا يوجد موظفون. حدّد العدد في الإعدادات يوم تعيّن.'] },
      { law: 'simpWht', en: ['Withholding on your supplier payments', q ? 'Law 6/2025 art 11 takes you out of the withholding system entirely while you are under it.' : 'Applies at 1% on supplies and 3% on services while you are on the standard regime.'],
        ar: ['الخصم من مدفوعات الموردين', q ? 'قانون 6/2025 مادة 11 يخرجك من نظام الخصم تماماً ما دمت داخله.' : 'ينطبق بنسبة 1% على التوريدات و3% على الخدمات ما دمت على النظام العادي.'] },
      { law: 'faq', en: ['Tourism, entertainment and airport fees', 'They fall on hotels, restaurants, shows and travel. A clothing shop pays none of them.'],
        ar: ['رسوم السياحة والترفيه والمطارات', 'تقع على الفنادق والمطاعم والعروض والسفر. متجر ملابس لا يدفع أياً منها.'] }
    ].map(function (r) { var v = ar ? r.ar : r.en; return ['<b>' + esc(v[0]) + '</b>', esc(v[1]), srcCell(r.law)]; });
    return card(h3(t('na_title')) + note(t('na_note')) + tbl([t('th_tax'), t('na_why'), t('source')], rows).replace(/^<div class="card">|<\/div>$/g, ''));
  }

  /* ---------------- sources ---------------- */
  function secSrc() {
    var order = ['vatRate', 'vat2026', 'vatReg', 'cit', 'pay', 'simp', 'simpEx', 'simpWht', 'simpFil', 'simpLock', 'simpCond', 'ret', 'inv', 'invData', 'einv', 'penLate', 'penInv', 'penCap', 'evasion', 'si', 'prof', 'invLaw', 'amnesty', 'devFee', 'period', 'wht', 'vatDue', 'faq'];
    var rows = order.map(function (k) {
      var L = LAWS[k];
      return ['<b>' + esc(L.ref) + '</b>', '<a href="' + esc(L.url) + '" target="_blank" rel="noopener" style="font-size:12px;word-break:break-all">' + esc(L.url) + '</a>'];
    });
    return card(h3(t('src_title')) + note(t('src_note')) + tbl(['', ''], rows).replace(/^<div class="card">|<\/div>$/g, ''));
  }

  /* the seller block: one list of the lines that print, used by the invoice PDF and by the preview
     in Settings, so the page shows exactly what the document carries. An empty box adds no line at all. */
  /* A text field carries two values, one per language, and each document takes the one that matches
     its own language. If only one side is filled it is used for both, so a document never prints a
     gap; if neither is filled the line does not print at all. A number is one value, shared. */
  function tv(c, k, ar) {
    var en = String(c[k] == null ? '' : c[k]).trim(), arv = String(c[k + '_ar'] == null ? '' : c[k + '_ar']).trim();
    return ar ? (arv || en) : (en || arv);
  }
  function sellerRows(c, ar) {
    var rows = [];
    function add(k, v) { v = String(v == null ? '' : v).trim(); if (v) rows.push([t(k), v]); }
    add('lbl_name', tv(c, 'seller', ar) || 'TELEGANT');
    add('lbl_addr', tv(c, 'addr', ar));
    add('lbl_branch', tv(c, 'branch', ar));
    add('lbl_crn', c.crn);
    add('lbl_trn', c.trn);
    add('lbl_vatno', c.vat_no);
    return rows;
  }

  /* ---------------- settings ---------------- */
  function secCfg(a) {
    var c = a.c, ar = lang() === 'ar';
    function sel(id, val, opts) {
      return '<select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(val) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
    }
    function inp(id, val, type, ph) {
      return '<input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(ph || '') + '">';
    }
    function hint(k) { return '<small style="display:block;font-size:11px;opacity:.62;margin-top:3px;line-height:1.45">' + t(k) + '</small>'; }
    var h = h3(t('cfg_title')) +
      '<div class="row"><label>' + t('cfg_entity') + '<br>' + sel('taxEntity', c.entity, [['company', t('cfg_company')], ['sole', t('cfg_sole')]]) + '</label>' +
      '<label>' + t('cfg_regime') + '<br>' + sel('taxRegime', c.regime, [['simplified', t('cfg_simp')], ['standard', t('cfg_std')]]) + '</label>' +
      '<label>' + t('cfg_vat') + '<br>' + sel('taxVat', c.vat ? '1' : '0', [['0', t('no')], ['1', t('yes')]]) + '</label></div>' +
      '<div class="row"><label>' + t('cfg_fy') + '<br>' + inp('taxFy', c.fy, 'date') + '</label>' +
      '<label>' + t('cfg_start') + '<br>' + inp('taxStart', c.start, 'date') + '</label>' +
      '<label>' + t('cfg_emp') + '<br>' + inp('taxEmp', c.employees, 'number') + '</label>' +
      '<label>' + t('cfg_payroll') + '<br>' + inp('taxPayroll', c.payroll, 'number') + '</label></div>' +
      '<div class="row"><label>' + t('cfg_mode') + '<br>' + sel('taxMode', c.mode, [['add', t('vat_add')], ['absorb', t('vat_absorb')]]) + '</label>' +
      '<label>' + t('cfg_invform') + '<br>' + sel('taxForm', c.inv_form, [['simple', t('inv_form_simple')], ['vat', t('inv_form_vat')]]) + '</label>' +
      '</div>' +
      '<p style="font-size:12px;opacity:.85;margin:6px 0 8px"><b>' + t('cfg_suppliers') + ':</b> ' + t('cfg_suppliers_line') + '</p>' +
      (c.suppliers_invoice ? '<p style="font-size:12px;margin:0 0 8px;color:#c9a24b">' + t('inv_legacy') + '</p>' : '') +
      '<div class="row"><button class="b p" data-tax="savecfg">' + t('save') + '</button></div>' + note(t('cfg_note'));

    var rows = sellerRows(c, ar);
    var prev = rows.length > 1
      ? '<table style="min-width:0;margin-top:6px">' + rows.map(function (r) {
          return '<tr><td style="border:0;padding:4px 8px 4px 0;font-size:12px;opacity:.75;width:40%">' + esc(r[0]) + '</td><td style="border:0;padding:4px 0;font-size:13px"><bdi>' + esc(r[1]) + '</bdi></td></tr>';
        }).join('') + '</table>'
      : '<p style="font-size:12px;opacity:.8;margin:6px 0 0">' + t('cfg_preview_none') + '</p>';

    var vatWarn = c.vat && !String(c.vat_no || '').trim()
      ? '<p style="font-size:12px;margin:6px 0 0;color:#c0392b">' + t('cfg_vat_warn') + '</p>'
      : (!c.vat ? '<p style="font-size:12px;margin:6px 0 0;opacity:.75">' + t('cfg_vat_off') + '</p>' : '');

    var legal = h3(t('cfg_legal')) +
      '<div class="row"><label>' + t('cfg_crn') + '<br>' + inp('taxCrn', c.crn, 'text', '123456') + hint('cfg_crn_h') + '</label>' +
      '<label>' + t('cfg_trn') + '<br>' + inp('taxTrn', c.trn, 'text', '000-000-000') + hint('cfg_trn_h') + '</label></div>' +
      '<div class="row"><label>' + t('cfg_vatno') + '<br>' + inp('taxVatNo', c.vat_no, 'text', '000-000-000') + hint('cfg_vatno_h') + '</label></div>' +
      '<div class="row"><label style="flex:1">' + t('cfg_seller') + ' · ' + t('in_en') + '<br>' + inp('taxSeller', c.seller, 'text', 'TELEGANT') + '</label>' +
      '<label style="flex:1">' + t('cfg_seller') + ' · ' + t('in_ar') + '<br>' + inp('taxSellerAr', c.seller_ar, 'text', 'تيليجانت') + '</label></div>' +
      '<div class="row"><label style="flex:1">' + t('cfg_addr') + ' · ' + t('in_en') + '<br>' + inp('taxAddr', c.addr, 'text', 'Governorate, street, building') + '</label>' +
      '<label style="flex:1">' + t('cfg_addr') + ' · ' + t('in_ar') + '<br>' + inp('taxAddrAr', c.addr_ar, 'text', 'المحافظة، الشارع، رقم العقار') + '</label></div>' + hint('cfg_addr_h') +
      '<div class="row"><label style="flex:1">' + t('cfg_branch') + ' · ' + t('in_en') + '<br>' + inp('taxBranch', c.branch, 'text', 'Main') + '</label>' +
      '<label style="flex:1">' + t('cfg_branch') + ' · ' + t('in_ar') + '<br>' + inp('taxBranchAr', c.branch_ar, 'text', 'الفرع الرئيسي') + '</label></div>' + hint('cfg_branch_h') +
      vatWarn +
      '<div class="row" style="margin-top:10px"><button class="b p" data-tax="savecfg">' + t('save') + '</button></div>' +
      note(t('cfg_legal_note')) +
      '<div style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-top:4px"><b style="font-size:13px">' + t('cfg_preview') + '</b>' + prev + note(t('cfg_preview_hint')) + '</div>';

    var kyb = '';
    try { if (window.TGKyb) kyb = window.TGKyb.card(); } catch (e) { kyb = ''; }
    return card(h) + card(legal) + kyb;
  }

  /* ---------------- the invoice PDF ---------------- */
  function payName(m) {
    var ar = lang() === 'ar';
    if (m === 'instapay_now') return ar ? 'إنستاباي — مدفوع مقدماً' : 'InstaPay - paid in advance';
    if (m === 'instapay_delivery') return ar ? 'إنستاباي — عند التسليم' : 'InstaPay - at delivery';
    return ar ? 'الدفع عند الاستلام' : 'Cash on delivery';
  }
  function dmy(s) { var p = ymd(s).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : s; }

  async function invoicePdf(order) {
    var c = cfg(), ar = lang() === 'ar', vatForm = c.inv_form === 'vat';
    var rec = await issueNo(order);
    var total = num(order.total), disc = num(order.discount_amount), del = num(order.delivery_fee);
    var rows = [], lines = (order.items || []);
    var base = 0, div = (vatForm && c.mode === 'absorb') ? (1 + R.VAT) : 1;
    lines.forEach(function (x) {
      var q = num(x.qty) || 1, pr = num(x.price), amt = q * pr;
      base += amt;
      var desc = (x.name || x.color || '') + (x.size ? ' · ' + x.size : '');
      rows.push([desc, String(q), fm2(pr / div), fm2(amt / div)]);
    });
    /* the goods line is the order's own subtotal; the items are shown above it as they were sold */
    var goods = num(order.subtotal) || base;
    var gross = total, net = gross, vatAmt = 0;
    /* in the VAT form the values are shown without tax: the store's price already contains it when he
       absorbs it, and excludes it when he adds it on top of the price */
    if (vatForm) {
      if (c.mode === 'absorb') { net = gross / (1 + R.VAT); vatAmt = gross - net; }
      else { net = gross; vatAmt = gross * R.VAT; gross = net + vatAmt; }
    }
    var head = vatForm
      ? [(ar ? 'الوصف' : 'Description'), (ar ? 'الكمية' : 'Qty'), (ar ? 'سعر الوحدة قبل الضريبة' : 'Unit price excl. VAT'), (ar ? 'القيمة قبل الضريبة' : 'Value excl. VAT')]
      : [(ar ? 'الوصف' : 'Description'), (ar ? 'الكمية' : 'Qty'), (ar ? 'سعر الوحدة' : 'Unit price'), (ar ? 'القيمة' : 'Value')];

    var B = [];
    B.push({ t: 'title', text: vatForm ? (ar ? 'فاتورة ضريبية' : 'TAX INVOICE') : (ar ? 'فاتورة بيع' : 'SALES INVOICE') });
    B.push({ t: 'sub', text: (c.seller || 'TELEGANT') + ' · ' + (vatForm ? (ar ? 'ضريبة القيمة المضافة' : 'VAT at ' + pct(R.VAT, 0)) : (ar ? 'غير مسجل في ضريبة القيمة المضافة' : 'not registered for VAT')) });
    B.push({ t: 'kv', rows: [[t('inv_no'), rec.no], [t('inv_date'), dmy(order.delivered_at || order.created_at)], [t('inv_order'), String(order.order_number || order.id)]] });
    B.push({ t: 'h', text: ar ? 'البائع' : 'Seller' });
    B.push({ t: 'kv', rows: sellerRows(c, ar) });
    B.push({ t: 'h', text: ar ? 'المشتري' : 'Buyer' });
    var buyer = [[ar ? 'الاسم' : 'Name', order.customer_name || '-']];
    if (order.phone) buyer.push([ar ? 'الهاتف' : 'Phone', String(order.phone)]);
    if (order.address) buyer.push([ar ? 'العنوان' : 'Address', String(order.address)]);
    if (order.email) buyer.push([ar ? 'البريد' : 'Email', String(order.email)]);
    /* the rule itself, printed the same on every invoice, instead of a claim about this buyer or a dash:
       ETA, 21 May 2024 - the buyer's national ID (or passport for a foreigner) is required once the
       invoice passes 150,000 EGP. Under that, name and address are enough. */
    buyer.push([ar ? 'الرقم القومي للمشتري' : 'Buyer national ID', ar ? 'مطلوب فوق 150 ألف جنيه' : 'Required over 150,000 EGP']);
    B.push({ t: 'kv', rows: buyer });
    B.push({ t: 'table', head: head, rows: rows, widths: [96, 18, 34, 34], size: 9 });
    var tot = [];
    tot.push([ar ? 'إجمالي السلع' : 'Goods', fm2(goods / div) + ' ' + cur()]);
    if (disc) tot.push([ar ? 'الخصم' : 'Discount', '- ' + fm2(disc / div) + ' ' + cur()]);
    if (del) tot.push([ar ? 'التوصيل' : 'Delivery', fm2(del / div) + ' ' + cur()]);
    if (vatForm) {
      tot.push([(ar ? 'الإجمالي قبل الضريبة' : 'Total before VAT'), fm2(net) + ' ' + cur()]);
      tot.push([(ar ? 'ضريبة القيمة المضافة' : 'VAT') + ' ' + pct(R.VAT, 0), fm2(vatAmt) + ' ' + cur()]);
    }
    tot.push([ar ? 'الإجمالي المستحق' : 'Total due', fm2(gross) + ' ' + cur()]);
    B.push({ t: 'table', head: [ar ? 'الإجمالي' : 'Totals', ar ? 'المبلغ' : 'Amount'], rows: tot, widths: [130, 48], size: 9.5 });
    B.push({ t: 'kv', rows: [[ar ? 'طريقة الدفع' : 'Payment method', payName(order.payment_method)]] });
    B.push({ t: 'note', text: (vatForm
      ? (ar ? 'ضريبة القيمة المضافة طبقاً لقانون 67 لسنة 2016 مادة 3. هذه نسخة ورقية؛ ويجب إصدار الفاتورة الإلكترونية من منظومة المصلحة بعد التسجيل. ' : 'VAT under VAT Law 67/2016, art 3. This is the printed copy; the electronic invoice must be issued through the Authority\'s system once you are registered. ')
      : (ar ? 'البائع غير مسجل في ضريبة القيمة المضافة، ولا تُفرض ضريبة على هذه الفاتورة. البيانات المطلوبة بالمادة 37 من قانون الإجراءات الضريبية الموحد 206 لسنة 2020. ' : 'The seller is not registered for VAT, so no VAT is charged on this invoice. Fields as required by Article 37 of the Unified Tax Procedures Law 206 of 2020. '))
      + (ar ? 'نسخة أصلية للمشتري ونسخة للبائع، تُحفظ خمس سنوات.' : 'Original for the buyer, a copy for the seller; keep both for five years.') });

    var doc = await window.TGDocs.build({ lang: ar ? 'ar' : 'en', blocks: B, title: 'TELEGANT ' + (vatForm ? 'tax invoice' : 'sale invoice'), fileLabel: 'TELEGANT' });
    doc.save('TELEGANT-' + (vatForm ? 'tax-invoice-' : 'invoice-') + rec.no + '-' + (order.order_number || order.id) + '.pdf');
    return rec;
  }

  /* ---------------- the tab ---------------- */
  var SUBS = [['summary', 'sub_summary'], ['income', 'sub_income'], ['vat', 'sub_vat'], ['first', 'sub_first'],
    ['cal', 'sub_cal'], ['inv', 'sub_inv'], ['na', 'sub_na'], ['reg', 'sub_reg'], ['src', 'sub_src'], ['cfg', 'sub_cfg']];

  function body() {
    if (S.err) return card(h3(t('err_title')) + '<p style="color:#c0392b">' + esc(S.err) + '</p><p style="font-size:12px;opacity:.75">' + t('err_note') + '</p>' + '<button class="b p" data-tax="retry">' + t('retry') + '</button>');
    var a = S.a;
    if (!a) return card(t('loading'));
    if (S.sub === 'income') return secIncome(a);
    if (S.sub === 'vat') return secVat(a);
    if (S.sub === 'first') return secFirst(a);
    if (S.sub === 'cal') return secCal(a);
    if (S.sub === 'inv') return secInv(a);
    if (S.sub === 'na') return secNa(a);
    if (S.sub === 'reg') {
      try { if (window.TGReg) return window.TGReg.render(); } catch (e) { }
      return card('<p style="font-size:13px">' + t('reg_err') + '</p>');
    }
    if (S.sub === 'src') return secSrc();
    if (S.sub === 'cfg') return secCfg(a);
    return secSummary(a);
  }

  function html() {
    var sub = SUBS.map(function (s) {
      return '<button data-tax="sub:' + s[0] + '" class="' + (S.sub === s[0] ? 'on' : '') + '">' + t(s[1]) + '</button>';
    }).join('');
    return '<div id="tax" dir="' + (lang() === 'ar' ? 'rtl' : 'ltr') + '">' +
      '<div class="tax-tabs">' + sub +
      '<select id="taxLang" class="b" style="margin-inline-start:auto"><option value="en"' + (lang() === 'en' ? ' selected' : '') + '>English</option><option value="ar"' + (lang() === 'ar' ? ' selected' : '') + '>العربية</option></select>' +
      '<button class="b" data-tax="pdf">PDF</button><button class="b" data-tax="xlsx">Excel</button></div>' +
      '<div id="taxbody">' + body() + '</div></div>';
  }

  function paint() {
    var el = document.getElementById('taxbody');
    if (el) el.innerHTML = body();
    var tabs = document.querySelectorAll('#tax .tax-tabs button');
    for (var i = 0; i < tabs.length; i++) {
      var s = (tabs[i].getAttribute('data-tax') || '').split(':')[1];
      if (s) tabs[i].className = s === S.sub ? 'on' : '';
    }
    var r = document.getElementById('tax');
    if (r) r.dir = lang() === 'ar' ? 'rtl' : 'ltr';
  }

  function css() {
    if (document.getElementById('taxCss')) return;
    var st = document.createElement('style');
    st.id = 'taxCss';
    st.textContent =
      '#tax .tax-tabs{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 12px}' +
      '#tax .tax-tabs button{padding:7px 12px;border:1px solid var(--line);background:none;border-radius:8px;cursor:pointer;color:var(--ink);font:inherit}' +
      '#tax .tax-tabs button.on{background:var(--gold);color:#16110a;border-color:var(--gold)}' +
      '#tax .card{margin-bottom:12px}' +
      '#tax table{width:100%;border-collapse:collapse}' +
      '#tax th,#tax td{padding:7px 8px;font-size:13px;vertical-align:top}' +
      '#tax[dir=rtl] table th,#tax[dir=rtl] table td{text-align:right}' +
      '#tax[dir=rtl] table th:first-child,#tax[dir=rtl] table td:first-child{text-align:right}' +
      '#tax a{color:inherit}' +
      '#tax .card{overflow-x:auto}#tax table.tx{min-width:0}' +
      '@media(max-width:640px){' +
      '#tax th,#tax td{padding:6px 4px;font-size:12px}#tax .tax-tabs button{padding:6px 9px;font-size:12px}' +
      '#tax table.tx,#tax table.tx tbody,#tax table.tx tr,#tax table.tx td{display:block;width:auto}' +
      '#tax table.tx tr:first-child{display:none}' +
      '#tax table.tx tr{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin:0 0 8px}' +
      '#tax table.tx td{border:0;padding:2px 0;text-align:start!important}' +
      '#tax table.tx td:before{content:attr(data-l);display:block;font-size:10px;letter-spacing:.04em;text-transform:uppercase;opacity:.55;margin-bottom:1px}' +
      '#tax table.tx td:empty{display:none}' +
      '}';
    document.head.appendChild(st);
  }

  /* ---------------- the PDF and the sheet ---------------- */
  function exportSpec() {
    var a = S.a, ar = lang() === 'ar', c = a.c;
    var sum = [
      [t('inc_title'), a.income, t('th_tax')],
      [t('vat_title'), c.vat ? Math.max(a.vatNet, 0) : 0, c.vat ? t('vat_reg') : t('vat_not')],
      [t('pay'), a.payTax, a.emp + ' ' + t('cfg_emp')],
      [t('total_row'), a.total, '']
    ];
    var first = firstRows().map(function (r) { return [r[0], r[1], r[2], LAWS[r[3]] ? LAWS[r[3]].ref : '']; });
    return {
      file: 'telegant-tax-' + a.fy + (ar ? '-ar' : ''), title: ar ? 'الضرائب المستحقة' : 'Tax Position', subtitle: a.fy + ' → ' + a.fyEnd, lang: ar ? 'ar' : 'en',
      kpis: [[t('k_sales'), money(a.sales), a.delivered.length + ' ' + t('orders')], [t('k_profit'), money(a.profit), ''],
        [t('k_income'), money(a.income), c.regime === 'simplified' ? t('cfg_simp') : t('cfg_std')],
        [t('k_vat'), money(c.vat ? Math.max(a.vatNet, 0) : 0), c.vat ? t('vat_reg') : t('vat_not')],
        [t('k_total'), money(a.total), ''], [t('cfg_emp'), String(a.emp), a.emp ? money(a.payTax) : '']],
      sections: [
        { title: t('sum_title'), head: [t('th_tax'), t('amount'), t('th_how'), t('status')], fmt: ['text', 'money', 'text', 'text'], widths: [34, 16, 34, 16], rows: sum },
        { title: t('inc_title'), head: [t('th_tax'), t('rate'), t('tax')], fmt: ['text', 'text', 'money'], widths: [50, 20, 30],
          rows: [[t('simp_name'), a.band ? pct(a.band[1], 2) : '-', a.simp], [t('std_name'), pct(R.CIT, 1), a.cit], [t('sole_name'), '0 → 27.5%', a.sole]] },
        { title: t('first_title'), head: [t('first_claim'), t('first_says'), t('first_applies'), t('source')], fmt: ['text', 'text', 'text', 'text'], widths: [30, 44, 14, 22], rows: first },
        { title: t('cal_title'), head: [t('cal_what'), t('cal_when'), t('cal_pen')], fmt: ['text', 'text', 'text'], widths: [26, 30, 44],
          rows: [
            ['VAT', c.regime === 'simplified' ? 'quarterly' : 'monthly', '5,000-200,000 EGP late filing; compensation capped at 100%'],
            ['Annual income tax return', 'within 4 months of the year end', '5,000-200,000 EGP'],
            ['Invoice per sale', 'every sale', '20,000-100,000 EGP']
          ] }
      ]
    };
  }
  async function runExport(kind) {
    if (!window.TGReport) return alert('Report module not loaded');
    try { await window.TGReport[kind](exportSpec()); } catch (e) { alert((e && e.message) || e); }
  }

  /* ---------------- events ---------------- */
  function readCfg() {
    var g = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
    return {
      entity: g('taxEntity') || 'company', regime: g('taxRegime') || 'simplified', vat: g('taxVat') === '1',
      fy: g('taxFy') || DEF.fy, start: g('taxStart') || '', employees: Math.max(0, Math.round(num(g('taxEmp')))),
      payroll: Math.max(0, num(g('taxPayroll'))), mode: g('taxMode') || 'add',
      /* the single switch left the form; keep what is already saved rather than clearing it, because the
         VAT working still falls back to it while no entry carries a flag */
      suppliers_invoice: document.getElementById('taxSuppliers') ? g('taxSuppliers') === '1' : !!(S.cfg && S.cfg.suppliers_invoice),
      inv_form: g('taxForm') || 'simple', trn: g('taxTrn') || '', addr: g('taxAddr') || '', branch: g('taxBranch') || '', seller: g('taxSeller') || 'TELEGANT',
      addr_ar: g('taxAddrAr') || '', branch_ar: g('taxBranchAr') || '', seller_ar: g('taxSellerAr') || '',
      crn: g('taxCrn') || '', vat_no: g('taxVatNo') || ''
    };
  }

  function wire() {
    var root = document.getElementById('tax');
    if (!root || root.dataset.wired) return;
    root.dataset.wired = '1';
    root.addEventListener('click', function (e) {
      var el = e.target.closest('[data-tax]');
      if (!el) return;
      e.preventDefault();
      var v = el.getAttribute('data-tax');
      if (v.indexOf('sub:') === 0) { S.sub = v.slice(4); paint(); return; }
      if (v === 'retry') { load().then(function () { paint(); }); return; }
      if (v === 'pdf') { runExport('pdf'); return; }
      if (v === 'xlsx') { runExport('xlsx'); return; }
      if (v === 'savecfg') {
        var c = readCfg();
        saveCfg(c).then(function (ok) { if (ok) { S.sub = 'summary'; var r = document.getElementById('tax'); if (r) { r.outerHTML = html(); } wire(); } });
        return;
      }
      if (v === 'cogs') {
        var el2 = document.getElementById('taxCogs');
        var val = el2 ? el2.value.trim() : '';
        saveCfg({ cogs: val === '' ? null : Math.max(0, num(val)) }).then(function (ok) { if (ok) paint(); });
        return;
      }
      if (v.indexOf('inv:') === 0) {
        var id = v.slice(4), o = null;
        (S.a.invList || []).forEach(function (x) { if (String(x.id) === String(id)) o = x; });
        if (!o) return;
        el.disabled = true;
        invoicePdf(o).then(function () { paint(); }).catch(function (err) { alert((err && err.message) || err); }).then(function () { el.disabled = false; });
        return;
      }
    });
    root.addEventListener('change', function (e) {
      var id = e.target && e.target.id;
      if (id === 'taxLang') {
        try { localStorage.setItem(LK, e.target.value); } catch (err) { }
        var r = document.getElementById('tax'); if (r) { r.outerHTML = html(); } wire();
        return;
      }
      if (id === 'taxForm') { saveCfg({ inv_form: e.target.value }).then(function () { paint(); }); return; }
    });
  }

  /* ---------------- entry points ---------------- */
  async function render() {
    css();
    if (!S.raw && !S.err) await load();
    return html();
  }

  return { render: render, wire: wire, reload: function () { return load().then(paint); } };
})();
