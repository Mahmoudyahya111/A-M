/* TELEGANT - the Books tab in admin.html.
   Everything money is read from one journal (sql/books-core.sql). This file draws the books and
   talks to the posting functions; it never does arithmetic of its own that the database could
   disagree with. Every figure on every screen here comes from a function in the database:

     book_pending()                  what is waiting to post, and what could not post cleanly
     book_post_pending()             posts the ledger entries, delivered orders and refunds
     book_trial_balance(from,to)     every account, debit, credit, balance
     book_pnl(from,to)               income, cost of goods sold, wages, expenses, net profit
     book_balance_sheet(at)          what he owns against what he owes, with the difference named
     book_gl(account,from,to)        one account, line by line, with a running balance
     book_vat(from,to)               output, input and net VAT
     book_post_manual(date,memo,lines)  a manual entry, refused unless it balances
     book_post_transfer(date,from,to,amount,memo)
     book_close_period(period) / book_reopen_period(period)

   Loaded after tg-report.js; admin.html calls TGBooks.render() for the tab and TGBooks.wire()
   after inserting it. */
window.TGBooks = (function () {
  'use strict';

  var L = {
    title: ['Books', 'الدفاتر'],
    lead: ['Every figure here comes from one journal. A purchase, a delivered order, a refund and a payroll run each post once, and nothing is counted twice. The database refuses an entry that does not balance, so what you see here is what the books say.',
           'كل رقم هنا من دفتر واحد. كل مشترى وكل طلب مُسلَّم وكل استرداد وكل مرتبات تُسجَّل مرة واحدة، ولا شيء يُحسب مرتين. قاعدة البيانات ترفض أي قيد غير متوازن، فالذي تراه هنا هو ما تقوله الدفاتر.'],
    lead1: ['Every figure here is copied from one book of entries, the journal.', 'كل رقم هنا منقول من دفتر واحد للقيود، هو اليومية.'],
    more: ['What that means', 'ما معنى ذلك'],
    tab_status: ['Waiting to post', 'بانتظار التسجيل'],
    tab_tb: ['Trial balance', 'ميزان المراجعة'],
    tab_pnl: ['Profit and loss', 'الأرباح والخسائر'],
    tab_bs: ['Balance sheet', 'الميزانية'],
    tab_gl: ['Account', 'الحساب'],
    tab_vat: ['VAT', 'القيمة المضافة'],
    tab_manual: ['Manual entry', 'قيد يدوي'],
    tab_roles: ['Where money goes', 'أين يذهب المال'],
    tab_cats: ['Expense accounts', 'حسابات بنود المصاريف'],
    cats_lead: ['Every expense category that can post, and the book account it goes to. You set it; nothing here is filled in for you. A category with no account stays held back and says so.',
                'كل بند مصروف ممكن يتسجّل، والحساب اللي بيروح عليه في الدفاتر. انت اللي تحدده، ومفيش حاجة متعبّاة عنك. والبند اللي من غير حساب بيفضل موقوف ومكتوب كده.'],
    cats_note: ['Where it says not set, the money is recorded but not in the books yet. Set the account and the next post goes through. The payroll wage row is the salary cost itself, not each person. Only expense and asset accounts are offered, so an expense cannot land on an income account; income and equity accounts are left out on purpose.',
                'لما مكتوب "مش محدد"، الفلوس متسجّلة بس لسه مش في الدفاتر. حدّد الحساب وبعدها التسجيل بيمشي. وسطر المرتبات ده تكلفة الأجور نفسها، مش كل شخص لوحده. القايمة فيها حسابات المصاريف والأصول بس، عشان المصروف ميروحش على حساب إيراد؛ وحسابات الإيراد وحق الملكية مستبعدة عن قصد.'],
    cat_not_set: ['not set', 'مش محدد'],
    cat_payroll: ['Payroll wages', 'تكلفة المرتبات'],
    cat_payroll_where: ['The wages post to the account named for payroll in Where money goes, not per category. Change it there.',
                        'المرتبات بتتسجّل على الحساب المحدد للمرتبات في "أين يذهب المال"، مش بند بند. غيّره من هناك.'],
    cat_save: ['Save', 'حفظ'],
    cat_saved: ['Saved. The next post will use it.', 'اتحفظ. التسجيل الجاي هيستخدمه.'],
    cat_used: ['in use', 'مستخدم'],
    cat_none_yet: ['No expense category has been recorded yet, so there is nothing to map. Add a purchase or an expense first.',
                   'مفيش بند مصروفات متسجّل لسه، فمفيش حاجة تتربط. ضيف مشترى أو مصروف الأول.'],
    tab_periods: ['Months', 'الشهور'],
    roles_lead: ['Every posting in the books goes to an account. This page shows which account each one uses today, and lets you change it.', 'كل تسجيل في الدفاتر يذهب إلى حساب. هذه الصفحة تُظهر الحساب الذي يستخدمه كل تسجيل اليوم، وتتيح لك تغييره.'],
    roles_note: ['Changing one here affects what is posted from now on. Entries already posted stay where they are: a posted line remembers its own account, so nothing you have closed changes.', 'التغيير هنا يؤثر على ما يُسجَّل من الآن. أما القيود المسجّلة فتبقى كما هي: السطر المسجّل يتذكر حسابه، فلا يتغير شيء أغلقته.'],
    role_saved: ['Saved. The next posting of this kind uses it.', 'تم الحفظ. التسجيل القادم من هذا النوع سيستخدمه.'],
    role_uses: ['This posting', 'هذا التسجيل'],
    acct_code: ['Code', 'الكود'],
    acct_name: ['Name', 'الاسم'], acct_name_ar: ['Name in Arabic', 'الاسم بالعربي'],
    acct_type: ['What kind of account', 'نوع الحساب'], acct_open: ['Starts with (EGP)', 'يبدأ بـ (جنيه)'],
    acct_save: ['Add the account', 'أضف الحساب'],
    type_asset: ['Something you own (asset)', 'شيء تملكه (أصل)'],
    type_liability: ['Something you owe (liability)', 'شيء عليك (التزام)'],
    type_income: ['Money coming in (income)', 'مال داخل (إيراد)'],
    type_expense: ['Money going out (expense)', 'مال خارج (مصروف)'],
    type_equity: ['What is left for you (equity)', 'ما يبقى لك (حقوق ملكية)'],
    tab_rec: ['Agrees with the report', 'المطابقة مع التقرير'],
    rec_lead: ['The Business report in Accounting is a management view. This compares it with the books for the same dates and names every difference, so the two can never drift apart unnoticed.',
               'تقرير الأعمال في المحاسبة عرض إداري. هذه الشاشة تقارنه بالدفاتر لنفس الفترة وتسمّي كل فرق، فلا ينفصل الرقمان دون أن يظهر.'],
    rec_sales: ['Sales', 'المبيعات'], rec_other: ['Other income', 'إيرادات أخرى'], rec_refunds: ['Refunds', 'مرتجعات'],
    rec_report: ['In the report', 'في التقرير'], rec_books: ['In the books', 'في الدفاتر'],
    rec_stock: ['Stock bought but not sold yet', 'مخزون اشتريته ولم يُبع بعد'],
    rec_wages: ['Wages and employer insurance (the report has no line for them)', 'الرواتب والتأمينات (التقرير لا يذكرها)'],
    rec_unexplained: ['Unexplained', 'غير مفسَّر'],
    rec_ok: ['The report and the books agree to the piastre.', 'التقرير والدفاتر متطابقان تماماً.'],
    rec_bad: ['These do not agree yet. Everything in Books > Waiting to post has to be posted first.', 'هذه لا تتطابق بعد. يجب تسجيل كل ما في الدفاتر ← بانتظار التسجيل أولاً.'],
    from: ['From', 'من'], to: ['To', 'إلى'], show: ['Show', 'اعرض'],
    post_all: ['Post everything waiting', 'سجّل كل ما ينتظر'],
    nothing_waiting: ['Nothing is waiting. Everything the store recorded is in the books.', 'لا شيء ينتظر. كل ما سجّله المتجر في الدفاتر.'],
    waiting_ledger: ['Purchases and expenses not in the books yet', 'مشتريات ومصاريف لم تُسجَّل بعد'],
    waiting_orders: ['Delivered orders not in the books yet', 'طلبات مُسلَّمة لم تُسجَّل بعد'],
    waiting_refunds: ['Refunds not in the books yet', 'مبالغ مرتجعة لم تُسجَّل بعد'],
    issues: ['What could not post cleanly', 'ما لم يُسجَّل بشكل سليم'],
    no_issues: ['Nothing is held back.', 'لا شيء موقوف.'],
    posted: ['Posted', 'تم التسجيل'],
    account: ['Account', 'الحساب'], debit: ['Debit', 'مدين'], credit: ['Credit', 'دائن'], balance: ['Balance', 'الرصيد'],
    type: ['Type', 'النوع'], date: ['Date', 'التاريخ'], memo: ['Description', 'البيان'], amount: ['Amount', 'المبلغ'],
    income: ['Income', 'الإيرادات'], cogs: ['Cost of goods sold', 'تكلفة المبيعات'], gross: ['Gross profit', 'الربح الإجمالي'],
    wages: ['Wages', 'الرواتب'], si_er: ['Employer insurance', 'حصة التأمينات'], expenses: ['Expenses', 'المصاريف'],
    net: ['Net profit', 'صافي الربح'], assets: ['Assets', 'الأصول'], liabilities: ['Liabilities', 'الالتزامات'],
    equity: ['Equity', 'حقوق الملكية'], profit_to_date: ['Profit to date', 'أرباح حتى التاريخ'],
    total: ['Total', 'الإجمالي'], difference: ['Difference', 'الفرق'],
    balances: ['The two sides add up to the same number. That is what "balanced" means.', 'الجانبان متساويان في المجموع. وهذا معنى "متوازنة".'],
    out_vat: ['VAT on sales', 'ضريبة المبيعات'], in_vat: ['VAT on purchases', 'ضريبة المشتريات'], net_vat: ['VAT to pay', 'الضريبة المستحقة'],
    vat_off: ['VAT is switched off in Settings, so purchases carry no VAT in the books. Turn it on the day the store is registered.',
              'القيمة المضافة مغلقة في الإعدادات، فالمشتريات بلا ضريبة في الدفاتر. شغّلها يوم التسجيل.'],
    add_line: ['Add a line', 'أضف سطراً'], save_entry: ['Save entry', 'حفظ القيد'],
    entry_memo: ['What is this entry for?', 'هذا القيد لأي شيء؟'],
    unbalanced: ['This entry does not balance. Debit and credit must be equal.', 'هذا القيد غير متوازن. المدين والدائن يجب أن يتساويا.'],
    transfer: ['Move money between pots', 'تحويل بين الخزائن'], transfer_go: ['Transfer', 'تحويل'],
    pot_from: ['From', 'من'], pot_to: ['To', 'إلى'],
    period: ['Month', 'الشهر'], status: ['Status', 'الحالة'], close: ['Close', 'إغلاق'], reopen: ['Reopen', 'إعادة فتح'],
    open: ['Open', 'مفتوح'], closed: ['Closed', 'مغلق'],
    settings: ['Settings', 'الإعدادات'],
    vat_on: ['VAT registration date', 'تاريخ التسجيل في ضريبة القيمة المضافة'],
    vat_from_help: ['Leave it empty while the store is not registered: nothing then carries VAT. The date is when registration starts counting, and it is separate from the day the books start. A purchase or a sale before it carries no VAT, even if the books start earlier.',
                    'اتركه فارغاً ما دام المتجر غير مسجّل: لا شيء يحمل ضريبة. والتاريخ هو بداية احتساب الضريبة، وهو منفصل عن يوم بدء الدفاتر. أي شراء أو بيع قبله لا يحمل ضريبة، حتى لو بدأت الدفاتر قبل ذلك.'],
    vat_registered_from: ['Registered for VAT from', 'مسجّل بالقيمة المضافة من'],
    vat_starts_here: ['VAT starts counting in this month, from the registration date. Everything before it carries none.',
                      'الضريبة تبدأ في هذا الشهر من تاريخ التسجيل. وكل ما قبله لا يحمل ضريبة.'],
    vat_not_registered: ['The store is not registered for VAT, so nothing here carries it. When he registers, the date is entered in Settings and every document from that day counts it.',
                         'المتجر غير مسجّل بالقيمة المضافة، فلا شيء هنا يحملها. وعند التسجيل يُكتب التاريخ في الإعدادات، وكل مستند من ذلك اليوم يحسبها.'],
    vat_rate: ['VAT rate %', 'نسبة الضريبة %'],
    save: ['Save', 'حفظ'], saved: ['Saved', 'تم الحفظ'],
    loading: ['Loading...', 'جارٍ التحميل...'],
    err: ['Could not load the books. If the books have not been set up yet, the SQL in sql/books-core.sql has to be run first.', 'تعذّر تحميل الدفاتر. إذا لم تُجهَّز الدفاتر بعد، يجب تشغيل SQL الموجود في sql/books-core.sql أولاً.'],
    confirm_post: ['Post everything waiting into the books now?', 'تسجيل كل ما ينتظر في الدفاتر الآن؟'],
    pl_title: ['Profit and loss for these dates', 'الأرباح والخسائر للفترة دي'],
    pl_income: ['Income', 'الإيراد'],
    pl_cogs: ['Cost of goods', 'تكلفة البضاعة'],
    pl_exp: ['Expenses', 'المصروفات'],
    pl_net: ['Net profit', 'صافي الربح'],
    pl_note: ['The books\' own figures for the dates at the top of the page. A purchase counts when the item sells, not when it is paid for, so this is profit, not cash.',
              'أرقام الدفاتر نفسها للتواريخ اللي فوق. الشراء بيتحسب لما القطعة تتباع مش لما تتدفع، فالده ربح مش كاش.'],
    pl_wages: ['Wages and insurance', 'المرتبات والتأمينات'],
    /* what a refund line is made of, opened from the profit and loss */
    ref_see: ['What this is made of', 'ده بيتكوّن من إيه'],
    ref_line: ['Refunds given', 'مبالغ مرتجعة للعملاء'],
    ref_order: ['Order', 'الطلب'],
    ref_date: ['Posted', 'تاريخ التسجيل'],
    ref_customer: ['Customer', 'العميل'],
    ref_amount: ['Amount', 'المبلغ'],
    ref_why: ['Why refunded', 'سبب الاسترداد'],
    ref_no_reason: ['no reason recorded', 'مفيش سبب مسجل'],
    ref_none: ['No refunds in these dates, so this line is zero. Nothing was refunded between them.',
               'مفيش استردادات في التواريخ دي، فالسطر ده صفر. محصلش استرداد بينهم.'],
    ref_note: ['Every refund entry the profit and loss counts in these dates, with the order it came from and the reason recorded on that order.',
               'كل قيد استرداد بيحسبه حساب الأرباح والخسائر في التواريخ دي، مع الطلب اللي جاي منه والسبب المسجل على الطلب.'],
    confirm_repost: ['This reverses the entry and posts it again with the corrected figure, leaving both the reversal and the new entry in the books. Do it now?',
                     'ده بيعكس القيد ويسجّله تاني بالرقم الصحيح، ويسيب العكس والقيد الجديد الاتنين في الدفاتر. أعملها دلوقتي؟'],
    reposted: ['Done. The old entry is reversed and the new one is posted; the note is gone from the list.',
               'تم. القيد القديم اتعكس والجديد اتسجّل، والملاحظة اتشالت من القائمة.'],
    confirm_close: ['Close this month? Nothing dated inside it can be changed afterwards without reopening it.', 'إغلاق هذا الشهر؟ لا يمكن تغيير أي شيء داخله بعد ذلك دون إعادة فتحه.'],
    no_rows: ['Nothing here for this period.', 'لا شيء في هذه الفترة.'],
    csv: ['Download the journal (.csv)', 'نزّل الدفتر (.csv)'],
    all_accounts: ['All accounts', 'كل الحسابات'],
    start_title: ['The books start here', 'الدفاتر تبدأ هنا'],
    start_lead: ['Nothing is booked before this day. Pick the day you want the books to begin; everything the store recorded before it is brought in as opening balances, shown to you first so you can check them. No month can be closed until this is set.',
                 'لا شيء يُسجَّل قبل هذا اليوم. اختر اليوم الذي تبدأ منه الدفاتر؛ وكل ما سجّله المتجر قبله يُدخل كأرصدة افتتاحية تُعرض عليك أولاً لتراجعها. ولا يمكن إغلاق أي شهر قبل تحديده.'],
    start_btn: ['Show what would come in', 'اعرض ما سيُدخل'],
    start_confirm: ['Start the books on this day', 'ابدأ الدفاتر في هذا اليوم'],
    start_set: ['The books start on', 'الدفاتر تبدأ في'],
    o_cash: ['Money in hand (delivered orders less what went out)', 'النقدية (طلبات مُسلَّمة ناقص ما خرج)'],
    o_stock: ['Stock on the shelf, at cost', 'المخزون بالتكلفة'],
    o_owed: ['Owed to suppliers', 'مستحق للموردين'],
    o_capital: ['Opening capital', 'رأس المال الافتتاحي'],
    o_note: ['This is what the store\'s own records say. Check it against the real drawer, the bank and the shelf before you confirm; after it is posted, a correction is a journal entry, not an edit.',
             'هذا ما تقوله سجلات المتجر. راجعه على الخزنة الفعلية والبنك والرف قبل التأكيد؛ وبعد تسجيله يكون التصحيح بقيد، لا بتعديل.'],
    entry_saved: ['Entry saved.', 'تم حفظ القيد.'],
    f_account: ['Account', 'الحساب'],
    h_account: ['Which account this line touches. The name comes first and the code after it.', 'الحساب الذي يخصه هذا السطر. الاسم أولاً والكود بعده.'],
    f_debit: ['Debit - what leaves this account', 'مدين - ما يخرج من هذا الحساب'],
    h_debit: ['Fill this when money leaves the account. Leave it empty and use Credit instead.', 'املأه عندما يخرج المال من الحساب. اتركه فارغاً واستخدم الدائن بدلاً منه.'],
    f_credit: ['Credit - what comes into it', 'دائن - ما يدخل إليه'],
    h_credit: ['Fill this when money comes into the account. Never both on one line.', 'املأه عندما يدخل المال إلى الحساب. ولا الاثنان في سطر واحد.'],
    f_line_memo: ['Description for this line', 'بيان هذا السطر'],
    h_line_memo: ['A few words you will recognise later, for example "bank charge for November".', 'كلمات قليلة تعرفها لاحقاً، مثل «مصاريف بنك نوفمبر».'],
    f_date: ['Date', 'التاريخ'],
    h_date: ['The day the money moved, not the day you are typing it.', 'اليوم الذي تحرّك فيه المال، لا يوم كتابته.'],
    f_entry_memo: ['What is this entry for?', 'هذا القيد لأي شيء؟'],
    h_entry_memo: ['A few words you will recognise later, for example "owner paid in capital".', 'كلمات قليلة تعرفها لاحقاً، مثل «رأس مال دفعه المالك».'],
    manual_help: ['For anything the store did not record itself: a bank charge, an advance, capital paid in. Debit and credit must be equal or it will not save.', 'لأي شيء لم يسجّله المتجر: مصاريف بنكية، سلفة، رأس مال. المدين والدائن يجب أن يتساويا وإلا لن يُحفظ.'],
    manual_lines_help: ['Each line is one account. Fill the debit on one line and the credit on another, so the two sides match.', 'كل سطر حساب واحد. املأ المدين في سطر والدائن في سطر آخر حتى يتساوى الطرفان.'],
    transfer_help: ['Moving money between your own pots is not income or expense: it only changes where the money sits.', 'نقل المال بين خزائنك ليس إيراداً ولا مصروفاً: يغيّر مكان المال فقط.'],
    h_pot_from: ['The pot the money leaves.', 'الخزنة التي يخرج منها المال.'],
    h_pot_to: ['The pot the money arrives in.', 'الخزنة التي يصل إليها المال.'],
    f_amount: ['Amount (EGP)', 'المبلغ (جنيه)'],
    h_amount: ['How much moved.', 'المبلغ الذي تحرّك.']
  };
  var S = { tab: 'status', from: null, to: null, glAccount: null, lang: 'en', data: null };

  /* The admin's own language switch is the source of truth: a page that stays English while the
     rest of the admin is Arabic is the shape he called worse than either language. The button in
     this tab still wins while it is set, and the admin switch clears it. */
  function lang() {
    try {
      var o = localStorage.getItem('tg_books_lang');
      if (o === 'ar' || o === 'en') return o;
    } catch (e) {}
    try { if (typeof admLang === 'function') return admLang(); } catch (e2) {}
    return 'en';
  }
  function t(k) { var v = L[k]; if (!v) return k; return lang() === 'ar' ? v[1] : v[0]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function fm(v, d) { var x = num(v); if (x === 0) x = 0; /* -0.00 reads as a bug on a phone, so zero is always printed as 0.00 */ return x.toLocaleString('en-US', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }); }
  function eg(v) { return fm(v) + ' EGP'; }
  function sb() { return window.TG && window.TG.sb; }
  function iso(d) { return d ? String(d).slice(0, 10) : ''; }
  function today() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  /* the first of this month by the local calendar, not shifted a day by the timezone */
  function monthStart() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01';
  }
  function name(a) { return lang() === 'ar' ? (a.name_ar || a.name_en) : (a.name_en || a.name_ar); }

  function tbl(head, rows, cls) {
    if (!rows || !rows.length) return '<p style="font-size:13px;opacity:.7">' + t('no_rows') + '</p>';
    return '<div style="overflow-x:auto"><table class="tb' + (cls ? ' ' + cls : '') + '"><thead><tr>' +
      head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>';
  }
  function card(inner) { return '<div class="card" style="margin-bottom:12px">' + inner + '</div>'; }
  function sub(inner) { return '<p style="font-size:12px;opacity:.72;margin:0 0 10px">' + inner + '</p>'; }

  /* ---------------------------------------------------------------- render */
  function render() {
    return '<style>' +
      '#tgBooksRoot .tb{min-width:0;width:100%}#tgBooksRoot .tb th,#tgBooksRoot .tb td{font-size:12px;padding:6px 4px}' +
      '#tgBooksRoot .bk-line{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:8px}' +
      /* the issues list: a table on a laptop, one card per note on a phone so the button is
         reachable without dragging the row sideways */
      '#tgBooksRoot .bi-k,#tgBooksRoot .bi-d,#tgBooksRoot .bi-a,#tgBooksRoot .bi-w{display:contents}' +
      '@media(max-width:560px){#tgBooksRoot table.bi{display:block;width:100%;min-width:0;border-collapse:separate;border-spacing:0}' +
        '#tgBooksRoot table.bi>tbody{display:block}#tgBooksRoot table.bi .bi-h{display:none}' +
        '#tgBooksRoot table.bi tr{display:grid;grid-template-columns:1fr auto;column-gap:10px;row-gap:7px;border:1px solid var(--line);border-radius:12px;padding:12px;margin:0 0 12px;background:var(--cardSolid)}' +
        '#tgBooksRoot table.bi td{display:contents}' +
        '#tgBooksRoot table.bi .bi-k{display:block;grid-column:1;order:1}' +
        '#tgBooksRoot table.bi .bi-a{display:block;grid-column:2;order:1;justify-self:end;font:600 16px Georgia,serif}' +
        '#tgBooksRoot table.bi .bi-d{display:block;grid-column:1/-1;order:2;font-weight:600;overflow-wrap:anywhere}' +
        '#tgBooksRoot table.bi .bi-w{display:block;grid-column:1/-1;order:3;font-size:12.5px;opacity:.8}' +
        '#tgBooksRoot table.bi .bi-b{display:block;grid-column:1/-1;order:9;width:100%;margin-top:6px;padding:11px 12px;font-weight:600}}' +
      '#tgBooksRoot .bk-f{display:flex;flex-direction:column;gap:3px;font-size:12px;min-width:0}' +
      '#tgBooksRoot .bk-l{font-weight:600}' +
      '#tgBooksRoot .bk-h{font-size:11px;opacity:.65;line-height:1.35}' +
      '#tgBooksRoot .tb.rec{table-layout:fixed;width:100%;min-width:430px}@media(max-width:560px){#tgBooksRoot .tb.rec{min-width:0;table-layout:auto}}#tgBooksRoot .tb.rec th:first-child,#tgBooksRoot .tb.rec td:first-child{width:30%}' +
      '#tgBooksRoot .tb.rec th:nth-child(n+2),#tgBooksRoot .tb.rec td:nth-child(n+2){text-align:right;white-space:nowrap}' +
      '#tgBooksRoot .tb.rec th{font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#tgBooksRoot .bk-acc{display:block;text-decoration:none;color:inherit}' +
      '#tgBooksRoot .bk-role{padding:10px 0;border-bottom:1px solid var(--line)}' +
      '#tgBooksRoot .bk-role-what{font-weight:600;font-size:13px;line-height:1.35;margin-bottom:6px}' +
      '#tgBooksRoot .bk-role-now{font-size:11px;opacity:.65;margin-top:4px}' +
      '#tgBooksRoot .bk-code{display:block;font-size:10.5px;letter-spacing:.04em;opacity:.6}' +
      '#tgBooksRoot .bk-name{display:block;font-size:12.5px;line-height:1.25}' +
      '#tgBooksRoot .tb.tbn{table-layout:fixed;width:100%}' +
      '#tgBooksRoot .tb.tbn th,#tgBooksRoot .tb.tbn td{padding:7px 6px;vertical-align:middle}' +
      '#tgBooksRoot .tb.tbn th:nth-child(1),#tgBooksRoot .tb.tbn td:nth-child(1){width:40%;text-align:start;line-height:1.25}' +
      '#tgBooksRoot .tb.tbn th:nth-child(n+2),#tgBooksRoot .tb.tbn td:nth-child(n+2){width:20%;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;font-feature-settings:\"tnum\" 1}' +
      '#tgBooksRoot .tb.tbn th:nth-child(n+2){padding-inline-start:4px}' +
      '#tgBooksRoot .tb.tbn td:nth-child(n+2){padding-inline-start:4px}' +
      /* On a phone the columns take the width their own words and figures need, and the account
         name keeps the rest, instead of four fixed slices that squeezed the name into three
         lines and pushed the last figure past the card edge. */
      '@media(max-width:560px){#tgBooksRoot .tb.tbn{table-layout:auto}#tgBooksRoot .tb.tbn th,#tgBooksRoot .tb.tbn td{font-size:11.5px;padding:7px 3px}' +
      '#tgBooksRoot .tb.tbn th:nth-child(1),#tgBooksRoot .tb.tbn td:nth-child(1){width:auto}' +
      '#tgBooksRoot .tb.tbn th:nth-child(n+2),#tgBooksRoot .tb.tbn td:nth-child(n+2){width:auto;padding-inline-start:6px}}' +
      '#tgBooksRoot .bk-tabs{scroll-snap-type:x mandatory;padding-inline:2px 18px;-webkit-mask-image:linear-gradient(to right,#000 calc(100% - 26px),transparent);mask-image:linear-gradient(to right,#000 calc(100% - 26px),transparent)}' +
      '#tgBooksRoot .bk-tabs>button{scroll-snap-align:start;scroll-margin-inline-start:2px}' +
      '#tgBooksRoot .bk-f input,#tgBooksRoot .bk-f select{width:100%;box-sizing:border-box;min-height:38px}' +
      '@media(max-width:640px){#tgBooksRoot .bk-line{grid-template-columns:1fr!important}}' +
      '</style>' +
      '<div id="tgBooksRoot" dir="' + (lang() === 'ar' ? 'rtl' : 'ltr') + '">' + bodyHtml() + '</div>';
  }

  function bodyHtml() {
    var ar = lang() === 'ar';
    S.from = S.from || monthStart(); S.to = S.to || today();
    return '<div class="row" style="align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">' +
        '<h2 style="margin:0">' + t('title') + '</h2>' +
        '<button class="b" data-bk="lang">' + (ar ? 'English' : 'العربية') + '</button></div>' +
      '<p style="font-size:12px;opacity:.72;margin:0 0 6px">' + t('lead1') + '</p>' +
      '<details style="margin:0 0 10px"><summary style="font-size:12px;opacity:.7;cursor:pointer">' + t('more') + '</summary>' +
        '<p style="font-size:12px;opacity:.72;margin:6px 0 0">' + t('lead') + '</p></details>' +
      '<div class="row bk-tabs" id="bkTabs" style="gap:6px;flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;margin-bottom:12px;padding-bottom:4px">' +
        ['status', 'tb', 'pnl', 'bs', 'gl', 'vat', 'rec', 'manual', 'roles', 'cats', 'periods'].map(function (k) {
          return '<button class="b' + (S.tab === k ? ' p' : '') + '" style="white-space:nowrap;flex:0 0 auto" data-bk="tab:' + k + '">' + t('tab_' + k) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="row" style="gap:8px;align-items:flex-end;margin-bottom:12px">' +
        '<label style="font-size:12px">' + t('from') + '<br><input type="date" id="bkFrom" value="' + esc(S.from) + '"></label>' +
        '<label style="font-size:12px">' + t('to') + '<br><input type="date" id="bkTo" value="' + esc(S.to) + '"></label>' +
        '<button class="b" data-bk="range">' + t('show') + '</button>' +
      '</div>' +
      '<div id="bkBody">' + t('loading') + '</div>';
  }

  /* Attached once, at load: the tab can be opened and closed any number of times and a
     listener added per open would fire the same press twice. */
  document.addEventListener('click', onClick);

  /* A role picker saves the moment it changes: he should not have to press a second button to
     make a choice stick. */
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.getAttribute || !el.getAttribute('data-role')) return;
    /* a user's role select in the Users tab carries data-role as well; only the books pickers are ours */
    if (!el.classList || !el.classList.contains('roleSel')) return;
    if (!el.closest || !el.closest('#bkBody')) return;
    sb().rpc('book_set_role', { p_role: el.getAttribute('data-role'), p_code: el.value }).then(function (r) {
      if (r.error) { alert(r.error.message); return; }
      paint();
    });
  });

  function wire() { paint(); }

  function onClick(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-bk]') : null;
    if (!el) return;
    var v = el.getAttribute('data-bk');
    e.preventDefault();
    if (v === 'lang') {
      try { localStorage.setItem('tg_books_lang', lang() === 'ar' ? 'en' : 'ar'); } catch (e2) {}
      var root = document.getElementById('tgBooksRoot');
      if (root) { root.innerHTML = bodyHtml(); paint(); }
      return;
    }
    if (v === 'savecfg') { saveCfg(); return; }
    if (v === 'savecat') { saveCat(el.getAttribute('data-cat')); return; }
    if (v.indexOf('tab:') === 0) { S.tab = v.slice(4); S.data = null; paint(); return; }
    if (v === 'range') {
      var f = document.getElementById('bkFrom'), to = document.getElementById('bkTo');
      if (f) S.from = f.value || S.from;
      if (to) S.to = to.value || S.to;
      S.data = null; paint(); return;
    }
    if (v === 'post') {
      if (!confirm(t('confirm_post'))) return;
      sb().rpc('book_post_pending').then(function (r) {
        if (r.error) return alert(r.error.message);
        alert(t('posted') + ': ' + JSON.stringify(r.data));
        S.data = null; paint();
      });
      return;
    }
    if (v.indexOf('repost:') === 0) {
      /* reversing and re-posting is not a stray tap: the question says what it does */
      if (!confirm(t('confirm_repost'))) return;
      var bits = v.split(':'), src = bits[1], sid = bits.slice(2).join(':');
      el.disabled = true;
      sb().rpc('book_repost', { p_source: src, p_id: sid }).then(function (r) {
        el.disabled = false;
        if (r.error) { alert(r.error.message || t('err')); return; }
        alert(t('reposted'));
        S.data = null; paint();
      }).catch(function (e) { el.disabled = false; alert((e && e.message) || t('err')); });
      return;
    }
    if (v === 'close') { closePeriod(el.getAttribute('data-p')); return; }
    if (v === 'reopen') { reopenPeriod(el.getAttribute('data-p')); return; }
    if (v === 'gl') { S.glAccount = el.getAttribute('data-a'); S.tab = 'gl'; paint(); return; }
    if (v === 'newacct') {
      var g2 = function (id) { var e2 = document.getElementById(id); return e2 ? e2.value : ''; };
      sb().rpc('book_add_account', {
        p_code: g2('bkNewCode').trim(), p_name_en: g2('bkNewName').trim(), p_name_ar: g2('bkNewNameAr').trim(),
        p_type: g2('bkNewType'), p_opening: g2('bkNewOpen') === '' ? 0 : Number(g2('bkNewOpen'))
      }).then(function (r2) {
        if (r2.error) { alert(r2.error.message); return; }
        paint();
      });
      return;
    }
    if (v === 'addline') { addLine(); return; }
    if (v === 'saveentry') { saveEntry(); return; }
    if (v === 'transfer') { doTransfer(); return; }
    if (v === 'csv') { downloadJournal(); return; }
    if (v === 'startpropose') { proposeStart(); return; }
    if (v === 'startgo') { goStart(); return; }
  }
  function saveCfg() {
    var from = document.getElementById('bkVatFrom'), rate = document.getElementById('bkVatRate');
    var cfg = { vat_from: (from && from.value) || null, vat_rate: num(rate && rate.value) || 14, start: null };
    sb().from('site_settings').select('value').eq('key', 'books_cfg').maybeSingle().then(function (r) {
      var old = (r.data && r.data.value) || {};
      if (old.start) cfg.start = old.start;
      if (!cfg.vat_from) cfg.vat_from = null;
      return sb().from('site_settings').upsert({ key: 'books_cfg', value: cfg }, { onConflict: 'key' });
    }).then(function (r) {
      if (r && r.error) return alert(r.error.message);
      alert(t('saved')); paint();
    });
  }

  /* The tab row is drawn once and the body is redrawn on every press, so the gold
     marker has to be moved to the tab that is actually showing. */
  function syncTabs() {
    var btns = document.querySelectorAll('#tgBooksRoot [data-bk^="tab:"]'), i, b, k;
    for (i = 0; i < btns.length; i++) {
      b = btns[i]; k = (b.getAttribute('data-bk') || '').slice(4);
      if (k === S.tab) {
        b.classList.add('p');
        if (b.scrollIntoView) { try { b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } catch (e) {} }
      } else { b.classList.remove('p'); }
    }
  }

  function paint() {
    syncTabs();
    var box = document.getElementById('bkBody');
    if (!box) return;
    if (window.TGExplain) TGExplain.watch(box, function () {
      return { L: L, D: TGExplain.D.books, cards: TGExplain.C.books, CELLS: (TGExplain.CELLS||{}).books, lang: lang() };
    });
    if (S.tab === 'status') return paintStatus(box);
    if (S.tab === 'tb') return paintTB(box);
    if (S.tab === 'pnl') return paintPnl(box);
    if (S.tab === 'bs') return paintBs(box);
    if (S.tab === 'gl') return paintGl(box);
    if (S.tab === 'vat') return paintVat(box);
    if (S.tab === 'rec') return paintRec(box);
    if (S.tab === 'manual') return paintManual(box);
    if (S.tab === 'roles') return paintRoles(box);
    if (S.tab === 'cats') return paintCats(box);
    if (S.tab === 'periods') return paintPeriods(box);
  }

  /* ---------------------------------------------------------------- status */
  function paintStatus(box) {
    box.innerHTML = t('loading');
    sb().rpc('book_pending').then(function (r) {
      if (r.error) { box.innerHTML = '<div class="card">' + esc(r.error.message || t('err')) + '</div>'; return; }
      var d = r.data || {}, n = (d.ledger || []).length + (d.orders || []).length + (d.refunds || []).length;
      var iss = d.issues || [];
      var ar = lang() === 'ar';
      /* The headline counts everything that needs him, including the rows that could not post:
         a reassuring line above a list of problems is worse than no line at all. */
      var head;
      if (n) head = n + ' ' + (ar ? 'بند بانتظار التسجيل' : (n === 1 ? 'item waiting to post' : 'items waiting to post'));
      else if (iss.length) head = ar
        ? (iss.length + ' بند متسجّل ومش قادر يتسجّل في الدفاتر، وكل واحد محتاج تصحيح منك')
        : (iss.length + (iss.length === 1 ? ' recorded item could not post cleanly' : ' recorded items could not post cleanly') + ' - each one needs a fix from you before it can');
      else head = t('nothing_waiting');
      var h = '';
      /* The profit and loss for the dates on the screen, lifted to the top so the page says what
         the money did before it lists what is waiting. Same function the Profit and loss page
         reads, same dates - never worked out a second time here. */
      h += '<div id="bkPlHead">' + card(t('loading')) + '</div>';
      sb().rpc('book_pnl', { p_from: S.from, p_to: S.to }).then(function (pr) {
        var host = document.getElementById('bkPlHead');
        if (!host) return;
        if (pr.error) { host.innerHTML = card('<h3>' + t('pl_title') + '</h3><p style="color:#c0392b">' + esc(pr.error.message || t('err')) + '</p>'); return; }
        var d = pr.data || {}, a2 = lang() === 'ar';
        var box = function (lab, val, strong) {
          return '<div><small>' + lab + '</small><div style="font:600 ' + (strong ? '19' : '16') + 'px Georgia,serif;margin-top:2px">' + fm(val) + ' EGP</div></div>';
        };
        host.innerHTML = card('<h3 style="margin:0 0 8px">' + t('pl_title') + ' <small style="font-weight:400">· ' + esc(d.from || S.from) + ' → ' + esc(d.to || S.to) + '</small></h3>' +
          '<div class="row" style="gap:22px;flex-wrap:wrap">' +
          box(t('pl_income'), num(d.revenue)) + box(t('pl_cogs'), -num(d.cogs)) +
          box(t('pl_wages'), -(num(d.wages) + num(d.employer_si))) + box(t('pl_exp'), -num(d.expenses_total)) +
          box(t('pl_net'), num(d.net_profit), true) + '</div>' +
          '<p style="margin:10px 0 0"><small>' + t('pl_note') + '</small></p>');
      });
      h += card('<div class="row" style="align-items:center;justify-content:space-between;gap:8px">' +
        '<div><b>' + esc(head) + '</b></div>' +
        (n ? '<button class="b p" data-bk="post">' + t('post_all') + '</button>' : '') + '</div>');

      if ((d.ledger || []).length) h += card('<h3>' + t('waiting_ledger') + '</h3>' +
        tbl([t('date'), t('type'), t('memo'), t('amount')], d.ledger.map(function (x) {
          return [esc(iso(x.date)), esc(x.kind), esc(x.category || ''), fm(x.amount)];
        })));
      if ((d.orders || []).length) h += card('<h3>' + t('waiting_orders') + '</h3>' +
        tbl([t('date'), 'Order', t('amount')], d.orders.map(function (x) {
          return [esc(iso(x.date)), esc(x.number), fm(x.total)];
        })));
      if ((d.refunds || []).length) h += card('<h3>' + t('waiting_refunds') + '</h3>' +
        tbl(['Order', t('amount')], d.refunds.map(function (x) {
          return [esc(x.number), fm(x.amount)];
        })));

      var FIX = {
        unmapped_category: ['Map this category to an account in Where money goes, then post it again.',
                            'اربط القسم ده بحساب في "الفلوس رايحة فين"، وبعدها سجّله تاني.'],
        no_unit_cost: ['Set the unit cost on the product, then post it again.',
                       'حدّد تكلفة الوحدة على المنتج، وبعدها سجّله تاني.'],
        no_account: ['Choose which account this one posts to, then post it again.',
                     'اختار الحساب اللي يتسجّل عليه، وبعدها سجّله تاني.']
      };
      /* A note that cannot be fixed by mapping or by setting a cost is fixed by posting the entry
         again - which reverses the live entry and posts a fresh one. Owner only, and it asks
         first, because it moves money in the books. */
      /* A note that cannot be fixed by mapping or by setting a cost is fixed by posting the entry
         again - which reverses the live entry and posts a fresh one. Owner only, and it asks
         first, because it moves money in the books. On a phone each note is a card, because the
         button has to be reachable without dragging the table sideways. */
      var ih = '<tr class="bi-h">' + ['', t('memo'), t('amount'), ar ? 'المطلوب منك' : 'What you do'].concat(ISOWNER ? [''] : [])
        .map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>';
      var ib = iss.map(function (i) {
        var f = FIX[i.kind] || [ar ? 'افتح البند وراجعه.' : 'Open the entry and check it.',
                                 'افتح البند وراجعه.'];
        var btn = ISOWNER && i.source && i.source_id
          ? '<button class="b bi-b" data-bk="repost:' + esc(i.source) + ':' + esc(i.source_id) + '">' + (ar ? 'سجّله تاني' : 'Post it again') + '</button>'
          : '';
        return '<tr>' +
          '<td data-label=""><span class="bi-k"><span class="tag">' + esc(i.kind) + '</span></span></td>' +
          '<td data-label="' + t('memo') + '"><span class="bi-d">' + esc(i.detail || '') + '</span></td>' +
          '<td data-label="' + t('amount') + '"><span class="bi-a">' + (i.amount == null ? '' : fm(i.amount)) + '</span></td>' +
          '<td data-label="' + (ar ? 'المطلوب منك' : 'What you do') + '"><span class="bi-w">' + esc(ar ? f[1] : f[0]) + '</span></td>' +
          (ISOWNER ? '<td data-label="">' + btn + '</td>' : '') +
          '</tr>';
      }).join('');
      h += card('<h3>' + t('issues') + '</h3>' + (iss.length
        ? '<div class="tw"><table class="tb bi">' + ih + ib + '</table></div>'
        : sub(t('no_issues'))));
      box.innerHTML = h;
    }).catch(function (e) { box.innerHTML = '<div class="card">' + esc(e.message || t('err')) + '</div>'; });
  }

  /* ---------------------------------------------------------------- trial balance */
  function paintTB(box) {
    box.innerHTML = t('loading');
    sb().rpc('book_trial_balance', { p_from: S.from, p_to: S.to }).then(function (r) {
      if (r.error) { box.innerHTML = '<div class="card">' + esc(r.error.message || t('err')) + '</div>'; return; }
      var rows = (r.data || []).filter(function (a) { return num(a.debit) || num(a.credit) || num(a.balance); });
      if (!rows.length) { box.innerHTML = card('<h3>' + t('tab_tb') + ' · ' + esc(S.from) + ' → ' + esc(S.to) + '</h3>' + sub(t('no_rows'))); return; }
      var td = rows.reduce(function (s, a) { return s + num(a.debit); }, 0);
      var tc = rows.reduce(function (s, a) { return s + num(a.credit); }, 0);
      box.innerHTML = card('<h3>' + t('tab_tb') + ' · ' + esc(S.from) + ' → ' + esc(S.to) + '</h3>' +
        tbl([t('account'), t('debit'), t('credit'), t('balance')],
          rows.map(function (a) {
            return ['<a href="#" data-bk="gl" data-a="' + a.id + '" class="bk-acc"><span class="bk-code">' + esc(a.code) + '</span><span class="bk-name">' + esc(name(a)) + '</span></a>',
                    num(a.debit) ? fm(a.debit) : '', num(a.credit) ? fm(a.credit) : '', fm(a.balance)];
          }).concat([['<b>' + t('total') + '</b>', '<b>' + fm(td) + '</b>', '<b>' + fm(tc) + '</b>', '<b>' + fm(td - tc) + '</b>']]), 'tbn') +
        (Math.abs(td - tc) < 0.005 ? sub(t('balances')) : sub('<b>' + t('difference') + ': ' + fm(td - tc) + '</b>')));
    }).catch(function (e) { box.innerHTML = '<div class="card">' + esc(e.message || t('err')) + '</div>'; });
  }

  /* ---------------------------------------------------------------- profit and loss */
  /* What a refund line is made of. Read-only: it reads the same refund entries the profit and
     loss counts, then the orders behind them for the number, the date, the customer and the
     reason recorded on the order. It works nothing out and writes nothing. */
  function refundsBehind(from, to) {
    return sb().from('book_journal')
      .select('id,entry_date,source_id,book_lines(debit,credit)')
      .eq('source', 'refund').eq('void', false)
      .gte('entry_date', from).lte('entry_date', to)
      .then(function (r) {
        if (r.error) throw new Error(r.error.message);
        var js = r.data || [], ids = [];
        js.forEach(function (j) { var n = num(j.source_id); if (n) ids.push(n); });
        if (!ids.length) return [];
        return sb().from('orders')
          .select('id,order_number,customer_name,refund_amount,refund_reason,cancel_reason')
          .in('id', ids)
          .then(function (o) {
            if (o.error) throw new Error(o.error.message);
            var by = {};
            (o.data || []).forEach(function (x) { by[x.id] = x; });
            return js.map(function (j) {
              var ord = by[num(j.source_id)] || {}, amt = 0;
              (j.book_lines || []).forEach(function (l) { amt += num(l.debit); });
              if (!amt) amt = num(ord.refund_amount);
              return { date: j.entry_date, no: ord.order_number || '', who: ord.customer_name || '',
                       amt: amt, why: ord.refund_reason || ord.cancel_reason || '' };
            });
          });
      });
  }

  function paintPnl(box) {
    box.innerHTML = t('loading');
    sb().rpc('book_pnl', { p_from: S.from, p_to: S.to }).then(function (r) {
      if (r.error) { box.innerHTML = '<div class="card">' + esc(r.error.message || t('err')) + '</div>'; return; }
      var d = r.data || {};
      var line = function (label, v, bold) {
        return '<tr' + (bold ? ' style="font-weight:700"' : '') + '><td>' + esc(label) + '</td><td style="text-align:right">' + fm(v) + '</td></tr>';
      };
      var rows = '';
      (d.income || []).forEach(function (x) {
        var isRefund = String(x.code) === '4035';
        rows += '<tr><td>' + esc(name(x)) +
          (isRefund ? ' <button class="b" data-bkref="1" style="padding:1px 8px;font-size:11px">' + t('ref_see') + '</button>' : '') +
          '</td><td style="text-align:right">' + fm(x.amount) + '</td></tr>';
        if (isRefund) rows += '<tr data-bkrefrow="1" style="display:none"><td colspan="2" data-bkrefbox="1"></td></tr>';
      });
      /* A month with no refunds has no refund line at all, which says nothing. The line is drawn at
         zero instead, and opening it says in words that nothing was refunded between these dates. */
      if (!(d.income || []).some(function (x) { return String(x.code) === '4035'; })) {
        rows += '<tr><td>' + t('ref_line') + ' <button class="b" data-bkref="1" style="padding:1px 8px;font-size:11px">' + t('ref_see') + '</button></td><td style="text-align:right">' + fm(0) + '</td></tr>' +
          '<tr data-bkrefrow="1" style="display:none"><td colspan="2" data-bkrefbox="1"></td></tr>';
      }
      rows += line(t('income'), d.revenue, true);
      rows += line(t('cogs'), -num(d.cogs));
      rows += line(t('gross'), d.gross_profit, true);
      rows += line(t('wages'), -num(d.wages));
      rows += line(t('si_er'), -num(d.employer_si));
      (d.expenses || []).forEach(function (x) { rows += line(name(x), -num(x.amount)); });
      rows += line(t('expenses'), -num(d.expenses_total), true);
      rows += line(t('net'), d.net_profit, true);
      box.innerHTML = card('<h3>' + t('tab_pnl') + ' · ' + esc(S.from) + ' → ' + esc(S.to) + '</h3>' +
        '<div style="overflow-x:auto"><table class="tb"><tbody>' + rows + '</tbody></table></div>');
      var rbtn = box.querySelector('[data-bkref]');
      if (rbtn) rbtn.onclick = function () {
        var row = box.querySelector('[data-bkrefrow]'), host = box.querySelector('[data-bkrefbox]');
        if (!row || !host) return;
        if (row.style.display !== 'none') { row.style.display = 'none'; return; }
        row.style.display = '';
        host.innerHTML = t('loading');
        refundsBehind(S.from, S.to).then(function (list) {
          if (!list.length) { host.innerHTML = '<p style="margin:6px 0"><small>' + t('ref_none') + '</small></p>'; return; }
          host.innerHTML = '<p style="margin:6px 0"><small>' + t('ref_note') + '</small></p>' +
            '<div style="overflow-x:auto"><table class="tb"><thead><tr><th>' + t('ref_order') + '</th><th>' + t('ref_date') + '</th><th>' + t('ref_customer') + '</th><th>' + t('ref_amount') + '</th><th>' + t('ref_why') + '</th></tr></thead><tbody>' +
            list.map(function (x) {
              return '<tr><td>' + esc(x.no) + '</td><td>' + esc(x.date) + '</td><td>' + esc(x.who) + '</td><td style="text-align:right">' + fm(x.amt) + '</td><td>' + esc(x.why || t('ref_no_reason')) + '</td></tr>';
            }).join('') + '</tbody></table></div>';
        }).catch(function (e) { host.innerHTML = '<p><small>' + esc(e.message) + '</small></p>'; });
      };
    }).catch(function (e) { box.innerHTML = '<div class="card">' + esc(e.message || t('err')) + '</div>'; });
  }

  /* ---------------------------------------------------------------- balance sheet */
  function paintBs(box) {
    box.innerHTML = t('loading');
    sb().rpc('book_balance_sheet', { p_at: S.to }).then(function (r) {
      if (r.error) { box.innerHTML = '<div class="card">' + esc(r.error.message || t('err')) + '</div>'; return; }
      var d = r.data || {};
      var sec = function (title, list, total) {
        var rows = (list || []).filter(function (x) { return num(x.amount); })
          .map(function (x) { return '<tr><td>' + esc(x.code + ' · ' + name(x)) + '</td><td style="text-align:right">' + fm(x.amount) + '</td></tr>'; }).join('');
        return '<h3 style="margin:12px 0 4px">' + esc(title) + '</h3><div style="overflow-x:auto"><table class="tb"><tbody>' + rows +
          '<tr style="font-weight:700"><td>' + t('total') + '</td><td style="text-align:right">' + fm(total) + '</td></tr></tbody></table></div>';
      };
      var eqTotal = num(d.equity_total);
      box.innerHTML = card('<h3>' + t('tab_bs') + ' · ' + esc(S.to) + '</h3>' +
        sec(t('assets'), d.assets, d.assets_total) +
        sec(t('liabilities'), d.liabilities, d.liabilities_total) +
        sec(t('equity'), (d.equity || []).concat([{ code: '', name_en: t('profit_to_date'), name_ar: t('profit_to_date'), amount: d.profit_to_date }]), eqTotal) +
        (Math.abs(num(d.difference)) < 0.005 ? sub(t('balances'))
          : sub('<b>' + t('difference') + ': ' + fm(d.difference) + '</b>')));
    }).catch(function (e) { box.innerHTML = '<div class="card">' + esc(e.message || t('err')) + '</div>'; });
  }

  /* ---------------------------------------------------------------- one account */
  function paintGl(box) {
    box.innerHTML = t('loading');
    sb().from('book_accounts').select('id,code,name_en,name_ar').eq('active', true).order('code').then(function (r) {
      var accs = r.data || [];
      var sel = S.glAccount || (accs[0] && accs[0].id);
      var opts = accs.map(function (a) {
        return '<option value="' + a.id + '"' + (String(a.id) === String(sel) ? ' selected' : '') + '>' + esc(name(a) + ' (' + a.code + ')') + '</option>';
      }).join('');
      sb().rpc('book_gl', { p_account: +sel, p_from: S.from, p_to: S.to }).then(function (g) {
        if (g.error) { box.innerHTML = '<div class="card">' + esc(g.error.message) + '</div>'; return; }
        var rows = (g.data || []).map(function (x) {
          return [esc(iso(x.entry_date)), esc(x.source), esc(x.memo || ''), esc(x.partner || ''),
                  num(x.debit) ? fm(x.debit) : '', num(x.credit) ? fm(x.credit) : '', fm(x.running)];
        });
        box.innerHTML = card('<div class="row" style="align-items:flex-end;gap:8px"><label style="font-size:12px">' + t('account') +
          '<br><select id="bkGlSel" style="min-width:220px">' + opts + '</select></label></div>' +
          tbl([t('date'), 'Source', t('memo'), '', t('debit'), t('credit'), t('balance')], rows));
        var s = document.getElementById('bkGlSel');
        if (s) s.addEventListener('change', function () { S.glAccount = s.value; paint(); });
      });
    });
  }

  /* ---------------------------------------------------------------- VAT */
  function paintVat(box) {
    box.innerHTML = t('loading');
    Promise.all([sb().rpc('book_vat', { p_from: S.from, p_to: S.to }), sb().from('site_settings').select('value').eq('key', 'books_cfg').maybeSingle()])
      .then(function (res) {
        var d = (res[0] && res[0].data) || {}, cfg = (res[1] && res[1].data && res[1].data.value) || {};
        var from = cfg.vat_from || '';
        var line = '';
        if (!from) line = sub(t('vat_not_registered'));
        else {
          var regMonth = String(from).slice(0, 7);
          var covers = S.from <= from && from <= S.to;
          line = sub(t('vat_registered_from') + ' <b>' + esc(from) + '</b>' +
            (covers ? '<br>' + t('vat_starts_here') : '') +
            (S.to < from ? '<br>' + t('vat_off') : ''));
        }
        box.innerHTML = card('<h3>' + t('tab_vat') + '</h3>' +
          tbl([t('memo'), t('amount')], [
            [t('out_vat'), fm(d.output)], [t('in_vat'), fm(d.input)], ['<b>' + t('net_vat') + '</b>', '<b>' + fm(d.net) + '</b>']]) + line);
      });
  }

  /* ---------------------------------------------------------------- agrees with the report */
  /* The Business report counts a purchase as cost the day it is typed. The books count the cost
     when a shirt sells. Both are right for their purpose, and this screen shows exactly what
     separates them, so a real disagreement is never hidden inside that known difference. */
  function paintRec(box) {
    box.innerHTML = t('loading');
    Promise.all([window.bizLoad ? window.bizLoad() : Promise.resolve(null),
                 sb().rpc('book_pnl', { p_from: S.from, p_to: S.to })]).then(function (res) {
      var d = res[0], pnl = res[1] && res[1].data;
      if (!d || !pnl || !window.biz) { box.innerHTML = card(esc(t('err'))); return; }
      var B = window.biz(d, S.from, S.to);
      var inc = {};
      (pnl.income || []).forEach(function (x) { inc[x.code] = num(x.amount); });
      var bookRev = num(pnl.revenue);
      var otherBook = num(inc['4020']);
      var refundBook = num(inc['4035']);           /* a debit in an income account, so negative */
      var salesBook = bookRev - otherBook - refundBook;
      var wagesBook = num(pnl.wages) + num(pnl.employer_si);
      var stockMove = num(B.purchases) - num(pnl.cogs);
      var unexplained = num(pnl.net_profit) - num(B.net) - stockMove + wagesBook;
      var salesDiff = salesBook - num(B.rev);
      var otherDiff = otherBook - num(B.other);
      var refundDiff = (-refundBook) - num(B.refunds);
      var ok = Math.abs(salesDiff) < 0.005 && Math.abs(otherDiff) < 0.005 &&
               Math.abs(refundDiff) < 0.005 && Math.abs(unexplained) < 0.005;

      var row = function (label, a, b, diff, strong) {
        return '<tr' + (strong ? ' style="font-weight:700"' : '') + '><td>' + esc(label) + '</td>' +
          '<td style="text-align:right">' + fm(a) + '</td><td style="text-align:right">' + fm(b) + '</td>' +
          '<td style="text-align:right' + (Math.abs(diff) > 0.005 ? ';color:#e74c3c' : '') + '">' + fm(diff) + '</td></tr>';
      };
      var h = card('<h3>' + t('tab_rec') + ' · ' + esc(S.from) + ' → ' + esc(S.to) + '</h3>' + sub(t('rec_lead')) +
        '<div style="overflow-x:auto"><table class="tb rec"><thead><tr><th></th><th>' + t('rec_report') +
        '</th><th style="text-align:right">' + t('rec_books') + '</th><th style="text-align:right">' + t('difference') + '</th></tr></thead><tbody>' +
        row(t('rec_sales'), B.rev, salesBook, salesDiff) +
        row(t('rec_other'), B.other, otherBook, otherDiff) +
        row(t('rec_refunds'), B.refunds, -refundBook, refundDiff) +
        row(t('net'), B.net, pnl.net_profit, num(pnl.net_profit) - num(B.net), true) +
        '</tbody></table></div>');

      h += card('<h3>' + t('difference') + '</h3>' +
        '<div style="overflow-x:auto"><table class="tb"><tbody>' +
        '<tr><td>' + t('rec_stock') + '</td><td style="text-align:right">' + fm(stockMove) + '</td></tr>' +
        '<tr><td>' + t('rec_wages') + '</td><td style="text-align:right">' + fm(-wagesBook) + '</td></tr>' +
        '<tr style="font-weight:700"><td>' + t('rec_unexplained') + '</td><td style="text-align:right' +
          (Math.abs(unexplained) > 0.005 ? ';color:#e74c3c' : '') + '">' + fm(unexplained) + '</td></tr>' +
        '</tbody></table></div>' + sub(ok ? t('rec_ok') : t('rec_bad')));
      box.innerHTML = h;
    }).catch(function (e) { box.innerHTML = card(esc(e.message || t('err'))); });
  }

  /* ---------------------------------------------------------------- manual entry */
  function lineRow() {
    return '<div class="bk-line">' +
      '<label class="bk-f"><span class="bk-l">' + t('f_account') + '</span>' +
        '<select class="bkAcc"></select><small class="bk-h">' + t('h_account') + '</small></label>' +
      '<label class="bk-f"><span class="bk-l">' + t('f_debit') + '</span>' +
        '<input class="bkD" type="number" min="0" step="0.01"><small class="bk-h">' + t('h_debit') + '</small></label>' +
      '<label class="bk-f"><span class="bk-l">' + t('f_credit') + '</span>' +
        '<input class="bkC" type="number" min="0" step="0.01"><small class="bk-h">' + t('h_credit') + '</small></label>' +
      '<label class="bk-f"><span class="bk-l">' + t('f_line_memo') + '</span>' +
        '<input class="bkM"><small class="bk-h">' + t('h_line_memo') + '</small></label>' +
      '</div>';
  }
  function fillAccounts() {
    sb().from('book_accounts').select('id,code,name_en,name_ar').eq('active', true).order('code').then(function (r) {
      var opts = (r.data || []).map(function (a) { return '<option value="' + a.code + '">' + esc(name(a) + ' (' + a.code + ')') + '</option>'; }).join('');
      Array.prototype.forEach.call(document.querySelectorAll('.bkAcc'), function (s) { s.innerHTML = opts; });
    });
  }
  function paintManual(box) {
    box.innerHTML = card('<h3>' + t('tab_manual') + '</h3>' + sub(t('manual_help')) +
      '<div class="bk-line" style="grid-template-columns:minmax(0,1fr) minmax(0,2fr)">' +
        '<label class="bk-f"><span class="bk-l">' + t('f_date') + '</span>' +
          '<input type="date" id="bkMd" value="' + today() + '"><small class="bk-h">' + t('h_date') + '</small></label>' +
        '<label class="bk-f"><span class="bk-l">' + t('f_entry_memo') + '</span>' +
          '<input id="bkMm"><small class="bk-h">' + t('h_entry_memo') + '</small></label>' +
      '</div>' +
      '<p style="font-size:12px;opacity:.72;margin:10px 0 6px">' + t('manual_lines_help') + '</p>' +
      '<div id="bkLines">' + lineRow() + lineRow() + '</div>' +
      '<div class="row" style="gap:8px"><button class="b" data-bk="addline">' + t('add_line') + '</button>' +
      '<button class="b p" data-bk="saveentry">' + t('save_entry') + '</button></div>') +
      card('<h3>' + t('transfer') + '</h3>' + sub(t('transfer_help')) +
        '<div class="bk-line" style="grid-template-columns:repeat(4,minmax(0,1fr))">' +
        '<label class="bk-f"><span class="bk-l">' + t('f_date') + '</span><input type="date" id="bkTd" value="' + today() + '"><small class="bk-h">' + t('h_date') + '</small></label>' +
        '<label class="bk-f"><span class="bk-l">' + t('pot_from') + '</span><select id="bkTf"></select><small class="bk-h">' + t('h_pot_from') + '</small></label>' +
        '<label class="bk-f"><span class="bk-l">' + t('pot_to') + '</span><select id="bkTt"></select><small class="bk-h">' + t('h_pot_to') + '</small></label>' +
        '<label class="bk-f"><span class="bk-l">' + t('f_amount') + '</span><input id="bkTa" type="number" min="0" step="0.01"><small class="bk-h">' + t('h_amount') + '</small></label>' +
        '</div><div class="row" style="margin-top:8px"><button class="b p" data-bk="transfer">' + t('transfer_go') + '</button></div>');
    fillAccounts();
    sb().from('book_accounts').select('id,code,name_en,name_ar').eq('pot', true).order('code').then(function (r) {
      var opts = (r.data || []).map(function (a) { return '<option value="' + a.code + '">' + esc(name(a) + ' (' + a.code + ')') + '</option>'; }).join('');
      var f = document.getElementById('bkTf'), to = document.getElementById('bkTt');
      if (f) f.innerHTML = opts;
      if (to) to.innerHTML = opts;
    });
  }
  function addLine() {
    var box = document.getElementById('bkLines');
    if (!box) return;
    var d = document.createElement('div');
    d.innerHTML = lineRow();
    box.appendChild(d.firstChild);
    fillAccounts();
  }
  function saveEntry() {
    var d = document.getElementById('bkMd'), m = document.getElementById('bkMm');
    var lines = [], td = 0, tc = 0;
    Array.prototype.forEach.call(document.querySelectorAll('.bk-line'), function (r) {
      var acc = r.querySelector('.bkAcc'), dv = r.querySelector('.bkD'), cv = r.querySelector('.bkC'), mm = r.querySelector('.bkM');
      var de = num(dv && dv.value), cr = num(cv && cv.value);
      if (!de && !cr) return;
      td += de; tc += cr;
      lines.push({ account: acc && acc.value, debit: de, credit: cr, memo: mm && mm.value });
    });
    if (lines.length < 2 || Math.abs(td - tc) > 0.005) { alert(t('unbalanced') + ' ' + fm(td) + ' / ' + fm(tc)); return; }
    sb().rpc('book_post_manual', { p_date: (d && d.value) || today(), p_memo: (m && m.value) || '', p_lines: lines })
      .then(function (r) {
        if (r.error) return alert(r.error.message);
        alert(t('entry_saved')); S.data = null; paint();
      });
  }
  function doTransfer() {
    var d = document.getElementById('bkTd'), f = document.getElementById('bkTf'), to = document.getElementById('bkTt'), a = document.getElementById('bkTa');
    if (!a || !num(a.value)) return;
    sb().rpc('book_post_transfer', { p_date: (d && d.value) || today(), p_from: f.value, p_to: to.value, p_amount: num(a.value), p_memo: null })
      .then(function (r) { if (r.error) return alert(r.error.message); alert(t('entry_saved')); paint(); });
  }

  /* ---------------------------------------------------------------- months */
  /* ---------------------------------------------------------------- where money goes */
  /* He asked for a place to set where each expense goes, himself, not us in code. One row per
     category that can post, the account it goes to beside it, and the state on its face. Nothing
     is pre-filled: a category with no account says "not set" until he chooses one. */
  function paintCats(box) {
    box.innerHTML = t('loading');
    Promise.all([
      sb().from('book_accounts').select('code,name_en,name_ar,type').eq('active', true).order('code'),
      sb().from('book_cat_map').select('cat,code'),
      sb().from('ledger').select('category').limit(1000),
      sb().from('book_issues').select('kind,detail').eq('resolved', false)
    ]).then(function (res) {
      var accounts = (res[0] && res[0].data) || [];
      var mapRows = (res[1] && res[1].data) || [];
      var led = (res[2] && res[2].data) || [];
      var iss = (res[3] && res[3].data) || [];
      var ar = lang() === 'ar';
      var acct = {};
      accounts.forEach(function (a) { acct[a.code] = a; });
      var map = {};
      mapRows.forEach(function (m) { map[String(m.cat).toLowerCase()] = m.code; });
      var cats = [], seen = {};
      led.forEach(function (l) { if (l.category && !seen[String(l.category)]) { seen[String(l.category)] = 1; cats.push(String(l.category)); } });
      cats.sort();
      if (!cats.length) { box.innerHTML = card(esc(t('cat_none_yet'))); return; }
      var held = {};
      iss.forEach(function (i) { if (i.kind === 'unmapped_category' && i.detail) held[String(i.detail)] = 1; });
      /* Only accounts that can carry an expense are offered; a category pointed at an income
         account would post money to the wrong side of the books. */
      var opts = function (sel) {
        var h = '<option value="">— ' + esc(t('cat_not_set')) + ' —</option>';
        accounts.filter(function (a) { return a.type === 'expense' || a.type === 'asset'; }).forEach(function (a) {
          h += '<option value="' + esc(a.code) + '"' + (a.code === sel ? ' selected' : '') + '>' +
            esc(a.code + ' · ' + (ar ? (a.name_ar || a.name_en) : a.name_en)) + '</option>';
        });
        return h;
      };
      var names = {};
      accounts.forEach(function (a) { names[a.code] = a.code + ' · ' + (ar ? (a.name_ar || a.name_en) : a.name_en); });
      var blocks = cats.map(function (c) {
        var key = c.toLowerCase();
        var code = map[key] || '';
        var state = code ? (names[code] || code) : t('cat_not_set');
        return '<div class="bk-role">' +
          '<div class="bk-role-what">' + esc(c) +
            (held[c] ? ' <span class="tag">' + esc(t('cat_used')) + '</span>' : '') + '</div>' +
          '<div style="font-size:12px;opacity:.75;margin:2px 0 6px">' + esc(state) + '</div>' +
          '<select class="catSel" data-cat="' + esc(c) + '" style="width:100%">' + opts(code) + '</select>' +
          '<div style="margin-top:6px"><button class="b p" data-bk="savecat" data-cat="' + esc(c) + '">' + t('cat_save') + '</button></div>' +
          '</div>';
      }).join('');
      /* Payroll wages do not post through a category: the books send them to the wage account the
         role table names. So this line tells the truth and points at the screen that changes it,
         instead of offering a choice that would be ignored. */
      var wage = null;
      for (var wi = 0; wi < accounts.length; wi++) { if (accounts[wi].code === '5100') wage = accounts[wi]; }
      var payBlock = '<div class="bk-role">' +
        '<div class="bk-role-what">' + esc(t('cat_payroll')) + '</div>' +
        '<div style="font-size:12px;opacity:.75;margin:2px 0 6px">' +
          esc(wage ? (wage.code + ' · ' + (ar ? (wage.name_ar || wage.name_en) : wage.name_en)) : t('cat_not_set')) +
        '</div>' +
        '<div style="font-size:12px;opacity:.72;margin:0 0 6px">' + esc(t('cat_payroll_where')) + '</div>' +
        '<button class="b" data-bk="tab:roles">' + t('tab_roles') + '</button>' +
        '</div>';
      box.innerHTML = card('<h3>' + t('tab_cats') + '</h3>' + sub(t('cats_lead')) + payBlock + blocks) +
        card(sub(t('cats_note')));
    });
  }

  /* Saving one mapping: the row he chose, written to book_cat_map, and the held-back item for that
     category released so it can post on the next run. Nothing else in the books is touched. */
  function saveCat(cat) {
    var sel = document.querySelector('.catSel[data-cat="' + (window.CSS && CSS.escape ? CSS.escape(cat) : cat) + '"]');
    if (!sel) return;
    var code = sel.value || '';
    var key = String(cat).trim().toLowerCase();
    var q = code
      ? sb().from('book_cat_map').upsert({ cat: key, code: code }, { onConflict: 'cat' })
      : sb().from('book_cat_map').delete().eq('cat', key);
    q.then(function (r) {
      if (r && r.error) return alert(r.error.message);
      if (!code) { alert(t('cat_saved')); paint(); return; }
      sb().from('book_issues').update({ resolved: true })
        .eq('kind', 'unmapped_category').eq('detail', cat).then(function () { paint(); });
    });
  }

  function paintRoles(box) {
    box.innerHTML = t('loading');
    Promise.all([
      sb().rpc('book_role_list'),
      sb().from('book_accounts').select('id,code,name_en,name_ar,type').eq('active', true).order('code')
    ]).then(function (res) {
      var roles = (res[0] && res[0].data) || [], accounts = (res[1] && res[1].data) || [];
      if (!roles.length) { box.innerHTML = card(esc(t('err'))); return; }
      var ar = lang() === 'ar';
      var opts = function (sel) {
        return accounts.map(function (a) {
          return '<option value="' + esc(a.code) + '"' + (a.code === sel ? ' selected' : '') + '>' +
            esc(a.code + ' · ' + (ar ? (a.name_ar || a.name_en) : a.name_en)) + '</option>';
        }).join('');
      };
      /* Stacked, not a table: on a phone a three-column table squeezes the sentence that explains
         the posting into a column three words wide. One block per posting, the words first. */
      var rows = roles.map(function (r) {
        return '<div class="bk-role">' +
          '<div class="bk-role-what">' + esc(ar ? (r.note_ar || r.note_en) : r.note_en) + '</div>' +
          '<select class="roleSel" data-role="' + esc(r.role) + '" style="width:100%">' + opts(r.code) + '</select>' +
          '</div>';
      }).join('');
      var types = ['asset','liability','income','expense','equity'].map(function (x) {
        return '<option value="' + x + '">' + t('type_' + x) + '</option>';
      }).join('');
      box.innerHTML = card('<h3>' + t('tab_roles') + '</h3>' + sub(t('roles_lead')) +
          rows) +
        card(sub(t('roles_note'))) +
        card('<h3>' + t('new_acct') + '</h3>' + sub(t('new_acct_lead')) +
          '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">' +
          '<label style="font-size:12px">' + t('acct_code') + '<br><input id="bkNewCode" style="width:90px"></label>' +
          '<label style="font-size:12px">' + t('acct_name') + '<br><input id="bkNewName" style="min-width:160px"></label>' +
          '<label style="font-size:12px">' + t('acct_name_ar') + '<br><input id="bkNewNameAr" style="min-width:160px"></label>' +
          '<label style="font-size:12px">' + t('acct_type') + '<br><select id="bkNewType">' + types + '</select></label>' +
          '<label style="font-size:12px">' + t('acct_open') + '<br><input id="bkNewOpen" type="number" step="0.01" style="width:120px" placeholder="0.00"></label>' +
          '<button class="b p" data-bk="newacct">' + t('acct_save') + '</button></div>');
    }).catch(function (e) { box.innerHTML = card(esc(e.message || t('err'))); });
  }

  function paintPeriods(box) {
    box.innerHTML = t('loading');
    Promise.all([sb().from('book_periods').select('*').order('period', { ascending: false }).limit(36),
                 sb().from('site_settings').select('value').eq('key', 'books_cfg').maybeSingle()]).then(function (res) {
      var rows = (res[0] && res[0].data) || [], cfg = (res[1] && res[1].data && res[1].data.value) || {};
      var list = rows.map(function (p) {
        return [esc(p.period), p.status === 'closed' ? t('closed') : t('open'),
          p.status === 'closed'
            ? '<button class="b" data-bk="reopen" data-p="' + esc(p.period) + '">' + t('reopen') + '</button>'
            : '<button class="b" data-bk="close" data-p="' + esc(p.period) + '">' + t('close') + '</button>'];
      });
      var next = new Date(); next.setMonth(next.getMonth() + 1);
      var thisMonth = new Date().toISOString().slice(0, 7);
      if (!rows.some(function (p) { return p.period === thisMonth; })) {
        list.unshift([esc(thisMonth), t('open'), '<button class="b" data-bk="close" data-p="' + esc(thisMonth) + '">' + t('close') + '</button>']);
      }
      var startCfg = cfg.start || '';
      var startCard;
      if (!startCfg) {
        startCard = card('<h3>' + t('start_title') + '</h3>' + sub(t('start_lead')) +
          '<div class="row" style="gap:8px;align-items:flex-end">' +
          '<label style="font-size:12px">' + t('date') + '<br><input type="date" id="bkStart" value="' + today() + '"></label>' +
          '<button class="b" data-bk="startpropose">' + t('start_btn') + '</button></div>' +
          '<div id="bkStartBox" style="margin-top:10px"></div>');
      } else {
        startCard = card('<h3>' + t('start_title') + '</h3><p><b>' + t('start_set') + ' ' + esc(startCfg) + '</b></p>');
      }
      box.innerHTML = startCard + card('<h3>' + t('tab_periods') + '</h3>' +
        tbl([t('period'), t('status'), ''], list)) +
        card('<h3>' + t('settings') + '</h3>' +
          '<div class="row" style="gap:10px;align-items:flex-end">' +
          '<label style="font-size:12px">' + t('vat_on') + '<br><input id="bkVatFrom" type="date" value="' + esc(cfg.vat_from || '') + '"></label>' +
          '<label style="font-size:12px">' + t('vat_rate') + '<br><input id="bkVatRate" type="number" step="0.01" value="' + num(cfg.vat_rate || 14) + '" style="width:90px"></label>' +
          '<button class="b p" data-bk="savecfg">' + t('save') + '</button></div>' +
          sub(t('vat_from_help'))) +
        card('<button class="b" data-bk="csv">' + t('csv') + '</button>');
    });
  }
  /* Show what the store's own records say the position was on the day the books start, then let
     him confirm it. Nothing posts until he presses the second button. */
  function proposeStart() {
    var d = document.getElementById('bkStart'), box = document.getElementById('bkStartBox');
    if (!d || !box) return;
    box.innerHTML = t('loading');
    sb().rpc('book_opening_proposal', { p_date: d.value }).then(function (r) {
      if (r.error) { box.innerHTML = '<div class="card">' + esc(r.error.message) + '</div>'; return; }
      var p = r.data || {};
      S.startLines = p.lines || [];
      box.innerHTML = '<div style="overflow-x:auto"><table class="tb"><tbody>' +
        '<tr><td>' + t('o_cash') + '</td><td style="text-align:right">' + fm(p.cash) + '</td></tr>' +
        '<tr><td>' + t('o_stock') + '</td><td style="text-align:right">' + fm(p.stock) + '</td></tr>' +
        '<tr><td>' + t('o_owed') + '</td><td style="text-align:right">' + fm(p.suppliers_owed) + '</td></tr>' +
        '<tr style="font-weight:700"><td>' + t('o_capital') + '</td><td style="text-align:right">' + fm(p.capital) + '</td></tr>' +
        '</tbody></table></div>' + sub(t('o_note')) +
        '<button class="b p" data-bk="startgo">' + t('start_confirm') + ' · ' + esc(p.date) + '</button>';
    });
  }
  function goStart() {
    var d = document.getElementById('bkStart');
    var date = (d && d.value) || today();
    if (!S.startLines || !S.startLines.length) { alert(t('start_btn')); return; }
    sb().rpc('book_set_start', { p_date: date, p_lines: S.startLines }).then(function (r) {
      if (r.error) return alert(r.error.message);
      S.startLines = null; paint();
    });
  }

  function closePeriod(p) {
    if (!p) return;
    if (!confirm(t('confirm_close'))) return;
    sb().rpc('book_close_period', { p_period: p }).then(function (r) {
      if (r.error) return alert(r.error.message);
      paint();
    });
  }
  function reopenPeriod(p) {
    sb().rpc('book_reopen_period', { p_period: p }).then(function (r) {
      if (r.error) return alert(r.error.message);
      paint();
    });
  }

  /* ---------------------------------------------------------------- journal export */
  function downloadJournal() {
    sb().from('book_journal').select('id,entry_date,source,memo,book_lines(debit,credit,account_id,book_accounts(code,name_en))')
      .gte('entry_date', S.from).lte('entry_date', S.to).eq('void', false).order('entry_date').then(function (r) {
        if (r.error) return alert(r.error.message);
        var rows = [['Date', 'Journal', 'Source', 'Memo', 'Account', 'Debit', 'Credit']];
        (r.data || []).forEach(function (j) {
          (j.book_lines || []).forEach(function (l) {
            rows.push([iso(j.entry_date), j.id, j.source, j.memo || '', (l.book_accounts && (l.book_accounts.code + ' ' + l.book_accounts.name_en)) || '', num(l.debit) || '', num(l.credit) || '']);
          });
        });
        var csv = rows.map(function (row) {
          return row.map(function (c) { var s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
        }).join('\n');
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        a.download = 'telegant-journal-' + S.from + '-' + S.to + '.csv';
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      });
  }

  /* ---------------------------------------------------------------- what other tabs ask */
  /* The Business report and the Statement call this to prove they agree with the books. */
  function agree(from, to) {
    return sb().rpc('book_pnl', { p_from: from, p_to: to }).then(function (r) {
      if (r.error) return null;
      return { net: num(r.data && r.data.net_profit), revenue: num(r.data && r.data.revenue) };
    }).catch(function () { return null; });
  }

  return { render: render, wire: wire, agree: agree };
})();
