/* TELEGANT - the Reconciliation tab in admin.html.
   He asked for it in the app on 26 Dec 2026: "Want a reconciliation tab to compare finds from
   bank statements and our numbers whether from book or accounting", then in a voice note:
   "if all the amounts are the same, then it's fine. If there is a discrepancy, it tells me which
   transaction is wrong."

   So this page answers one question and answers it in one line: do the statement and the books
   agree? Then, if they do not, it names the transactions that disagree, with the statement's own
   date and words beside the books' figure, the difference, and the reason.

   What it reads: book_accounts (every account he has, not a fixed list), book_lines and
   book_journal through recon_book_rows / recon_balance, and its own working papers
   (recon_statements, recon_lines, recon_ignores, recon_counts).

   What it writes: its own working papers, and - only when he presses it - an entry through
   book_post_manual or book_post_transfer, or a reversal through book_reverse. Nothing on this
   page changes the books on its own, and no existing row is ever deleted or overwritten.

   The matching rule, in his words: the amount is the test, date and words only break ties.
   So an amount that agrees is a match even if the dates are days apart; the days apart become a
   note on the match, not a discrepancy. */
window.TGRecon = (function () {
  'use strict';

  /* ------------------------------------------------------------------ words */
  var L = {
    title: ['Reconciliation', 'المطابقة'],
    lead: ['A statement and the books, side by side: every amount checked, and every transaction that disagrees named.', 'كشف الحساب والدفاتر جنب بعض: كل مبلغ يتشاف، وكل عملية مش متفقة تتسمى.'],
    what: ['What this page is for', 'الصفحة دي بتعمل إيه'],
    what_body: [
      'Reconciliation means comparing a paper you did not write yourself - the bank statement - with your own books, and explaining every difference between them. It catches the things that go wrong quietly: a transfer you forgot to record, a bank charge you never entered, a payment entered twice, or an amount typed with one digit wrong.',
      'A difference is not always a mistake. A cheque the bank has not cleared yet, a transfer still in the air, or a fee taken by the bank without telling you all show up here first. What matters is that each one is named and explained rather than left as a number nobody can account for.'
    ],
    what_body_ar: [
      'المطابقة معناها إنك تقارن ورقة انت مامعشتهاش - كشف البنك - بدفاترك انت، وتفسّر كل فرق بينهم. وهي اللي بتمسك الحاجات اللي بتغلط من غير ما حد ياخد باله: تحويل نسيت تسجله، أو مصاريف بنك ماتسجلتش، أو دفعة اتسجلت مرتين، أو مبلغ اتكتب فيه رقم غلط.',
      'والفرق مش دايمًا غلطة. شيك لسه ماخلصش في البنك، أو تحويل لسه في الطريق، أو رسوم خدها البنك من غير ما يقولك - كلهم بيظهروا هنا الأول. المهم إن كل واحد يتسمى ويتفسّر، مش يفضل رقم محدش عارف يفسّره.'
    ],
    acc: ['Account', 'الحساب'],
    acc_hint: ['Every account the books hold. A pot money sits in, or an account you added yourself.', 'كل حساب في الدفاتر. خزنة الفلوس اللي فيها، أو حساب انت ضفته بنفسك.'],
    rules: ['Matching rules for this account', 'قواعد المطابقة للحساب ده'],
    window: ['Days apart still a match', 'أقصى فرق أيام يعتبر مطابقة'],
    window_hint: ['An amount that agrees counts as the same transaction even if the two dates are this many days apart. The days apart are printed beside the match.', 'المبلغ اللي يتفق يعتبر نفس العملية حتى لو التاريخين فرقهم كام يوم. وفرق الأيام بيتكتب جنب المطابقة.'],
    tol: ['Fee tolerance (EGP)', 'سماحية الرسوم (جنيه)'],
    tol_hint: ['How much the two amounts may differ and still count as the same transaction - a bank fee or a rounding. Anything bigger is a discrepancy with the difference shown.', 'أقصى فرق بين المبلغين ويعتبر نفس العملية - رسوم بنك أو تقريب. أي فرق أكبر يبقى عدم تطابق والفرق بيظهر.'],
    save_rules: ['Save rules', 'حفظ القواعد'],
    rules_saved: ['Saved. The next check uses these.', 'اتحفظ. الفحص الجاي هيستخدمهم.'],
    period: ['Statement period', 'فترة الكشف'],
    from: ['From', 'من'],
    to: ['To', 'إلى'],
    show: ['Check', 'افحص'],

    /* import */
    imp_title: ['Import a statement', 'استيراد كشف'],
    imp_lead: ['CSV, Excel (.xlsx) or a text PDF, exactly as the bank sends it. Nothing is saved until you press Import.', 'CSV أو إكسل (.xlsx) أو PDF نصي، زي ما البنك بيبعته بالظبط. مفيش حاجة بتتحفظ غير لما تضغط استيراد.'],
    imp_pick: ['Choose the file', 'اختار الملف'],
    imp_reading: ['Reading the file…', 'بيقرأ الملف…'],
    imp_rows: ['Rows read', 'عدد الصفوف'],
    imp_open: ['Statement opening', 'الافتتاحي'],
    imp_close: ['Statement closing', 'الختامي'],
    imp_in: ['Money in', 'داخل'],
    imp_out: ['Money out', 'خارج'],
    imp_check: ['Opening + in − out = closing', 'افتتاحي + داخل − خارج = ختامي'],
    imp_ok: ['adds up', 'مظبوط'],
    imp_bad: ['does not add up', 'مش مظبوط'],
    imp_preview: ['What I read', 'اللي قريته'],
    imp_notes: ['What I could not read', 'اللي مقدرتش أقراه'],
    imp_cols: ['Columns', 'الأعمدة'],
    imp_date_col: ['Date column', 'عمود التاريخ'],
    imp_desc_col: ['Description column', 'عمود البيان'],
    imp_ref_col: ['Reference column', 'عمود المرجع'],
    imp_debit_col: ['Money out column', 'عمود الخارج'],
    imp_credit_col: ['Money in column', 'عمود الداخل'],
    imp_amount_col: ['Amount column', 'عمود المبلغ'],
    imp_bal_col: ['Balance column', 'عمود الرصيد'],
    imp_none: ['not used', 'مش مستخدم'],
    imp_dir: ['These amounts are', 'المبالغ دي'],
    imp_dir_auto: ['work it out for me', 'احسبها انت'],
    imp_dir_in: ['money in', 'داخل'],
    imp_dir_out: ['money out', 'خارج'],
    imp_dayfirst: ['Dates read as', 'التاريخ يتقري'],
    imp_dayfirst_d: ['day first (24/12/2026)', 'اليوم الأول (24/12/2026)'],
    imp_monthfirst: ['month first (12/24/2026)', 'الشهر الأول (12/24/2026)'],
    imp_go: ['Import these lines', 'استورد الصفوف دي'],
    imp_cancel: ['Cancel', 'إلغاء'],
    imp_done: ['Imported. The check below uses it.', 'اتستورد. الفحص تحت بيستخدمه.'],
    imp_none_read: ['I could not read a single line from this file. Nothing was imported. If it is a PDF made from a scan (a picture, not text), there is nothing in it to read: ask the bank for CSV or Excel, or type the statement in by hand.', 'مقدرتش أقرأ ولا سطر من الملف ده. مفيش حاجة اتستوردت. لو PDF من صورة ممسوحة (صورة مش نص)، مفيش فيه حاجة تتقري: اطلب من البنك CSV أو إكسل، أو اكتب الكشف بإيدك.'],
    imp_need_date: ['I could not find the date column. Choose it below and the preview will fill in.', 'مقدرتش ألاقي عمود التاريخ. اختاره تحت والمعاينة هتتملى.'],
    imp_need_amount: ['I could not find an amount. Choose the money in / money out columns, or the amount column, below.', 'مقدرتش ألاقي مبلغ. اختار أعمدة الداخل/الخارج أو عمود المبلغ تحت.'],
    imp_skipped: ['rows had no readable date or amount and were skipped', 'صف من غير تاريخ أو مبلغ مقروء واتخطى'],
    imp_old: ['Imported statements on this account', 'الكشوف المستوردة على الحساب ده'],
    imp_old_hint: ['Each one keeps its lines and what was matched to them. Opening an older one does not change it.', 'كل واحد بيحفظ صفوفه واللي اتطابق عليها. فتح واحد قديم مش بيغيره.'],
    imp_del: ['Delete this import', 'امسح الاستيراد ده'],
    imp_del_q: ['Delete this import and its lines? The books are not touched. What you posted from it stays posted, because the books never delete.', 'أمسح الاستيراد وصفوفه؟ الدفاتر مش هتتأثر. اللي رصدته منه هيفضل مرصود، لأن الدفاتر مبتتمسحش.'],

    /* verdict */
    v_ok: ['Everything agrees.', 'كله متفق.'],
    v_ok_line: ['Every line agrees with the books.', 'كل سطر متفق مع الدفاتر.'],
    v_bad: ['discrepancy', 'عدم تطابق'],
    v_bad_pl: ['discrepancies', 'عدم تطابق'],
    v_bad_line: ['The difference is explained line by line below.', 'الفرق متفسّر سطر سطر تحت.'],
    v_stmt_close: ['Statement closing', 'الرصيد الختامي'],
    v_books_bal: ['Books that day', 'الدفاتر في اليوم ده'],
    v_diff: ['Difference', 'الفرق'],
    v_zero: ['The two balances agree to the piastre.', 'الرصيدين متفقين للقرش.'],
    proof: ['What makes up the difference', 'الفرق بيتكوّن من إيه'],
    proof_open: ['Statement opening balance', 'الرصيد الافتتاحي في الكشف'],
    proof_open_b: ['Books opening balance (the day before the period starts)', 'رصيد الدفاتر (اليوم اللي قبل بداية الفترة)'],
    proof_open_d: ['Opening difference', 'فرق الافتتاحي'],
    proof_stmt: ['Statement lines the books do not have', 'صفوف في الكشف مش في الدفاتر'],
    proof_books: ['Books entries the statement does not have', 'قيود في الدفاتر مش في الكشف'],
    proof_sum: ['Opening difference + lines the books do not have − entries the statement does not have', 'فرق الافتتاحي + صفوف مش في الدفاتر − قيود مش في الكشف'],
    proof_ok: ['This adds up to the difference above.', 'ده بيطلع نفس الفرق اللي فوق.'],
    proof_bad: ['This does not add up to the difference above, so something on this page is unread. Do not rely on it until it does.', 'ده مش بيطلع نفس الفرق اللي فوق، يعني فيه حاجة في الصفحة مش مقروءة. ماتعتمدش عليها لحد ما تتظبط.'],

    /* discrepancies */
    disc_title: ['What does not agree', 'اللي مش متفق'],
    disc_none: ['Nothing. Every line on the statement has its amount in the books.', 'ولا حاجة. كل سطر في الكشف مبلاغه موجود في الدفاتر.'],
    disc_why: ['Why', 'ليه'],
    r_missing_books: ['The statement has this payment and the books have nothing for it.', 'الكشف فيه الدفعة دي والدفاتر مفيش فيها حاجة عنها.'],
    r_missing_stmt: ['The books have this entry and the statement does not.', 'الدفاتر فيها القيد ده والكشف مافيهوش.'],
    r_amount: ['The two amounts differ by', 'المبلغين فرقهم'],
    r_duplicate: ['This amount is in the books more than once for this date.', 'المبلغ ده متسجل في الدفاتر أكتر من مرة في نفس اليوم.'],
    r_dup_stmt: ['This amount is on the statement more than once.', 'المبلغ ده في الكشف أكتر من مرة.'],
    r_fee: ['Small amount, and the description reads like a bank charge.', 'مبلغ صغير، والبيان شكله مصاريف بنك.'],
    r_not_manual: ['If this money went to another account of yours, post it there instead; if the bank has not shown it yet, accept it with that reason.', 'لو الفلوس دي راحت حساب تاني بتاعك، سجلها هناك بدل كده؛ ولو البنك لسه ماظهرهاش، اقبلها بالسبب ده.'],
    r_date: ['Matched on the amount, but the dates are', 'اتطابق بالمبلغ، بس التواريخ فرقها'],
    r_days: ['days apart', 'يوم'],
    r_tol: ['The amounts differ by less than the fee tolerance.', 'فرق المبلغين أقل من سماحية الرسوم.'],
    stmt_side: ['On the statement', 'في الكشف'],
    books_side: ['In the books', 'في الدفاتر'],
    nothing_books: ['Nothing in the books.', 'مفيش حاجة في الدفاتر.'],
    nothing_stmt: ['Nothing on the statement.', 'مش في الكشف.'],
    diff_is: ['Difference', 'الفرق'],

    /* actions */
    a_match: ['Match to an entry', 'طابقه بقيد'],
    a_post: ['Post it to the books', 'سجله في الدفاتر'],
    a_post_diff: ['Post the difference', 'سجل الفرق'],
    a_ignore: ['Accept the difference', 'اقبل الفرق'],
    a_unignore: ['Undo', 'رجّع'],
    a_reverse: ['Reverse this entry', 'اعكس القيد ده'],
    a_accept: ['Accept this match', 'اقبل المطابقة'],
    a_reject: ['Not this one', 'مش ده'],
    a_why_note: ['Reason (kept with the line)', 'السبب (بيتحفظ مع السطر)'],
    a_ignore_go: ['Accept with this reason', 'اقبل بالسبب ده'],
    a_cancel: ['Cancel', 'إلغاء'],
    a_search: ['Find an entry by amount, date or words', 'دوّر على قيد بالمبلغ أو التاريخ أو الكلام'],
    a_pick: ['Use this one', 'استخدم ده'],
    a_none: ['No entry matches that.', 'مفيش قيد مطابق.'],
    a_post_go: ['Post this entry', 'سجّل القيد ده'],
    a_post_memo: ['What it was for (goes in the books)', 'كانت ليه (بتتحفظ في الدفاتر)'],
    a_post_counter: ['The other side of the entry', 'الطرف التاني من القيد'],
    a_post_counter_hint: ['Money out of the account goes to this account: an expense, stock, or the supplier. Money in comes from it: sales, other income, or a customer.', 'الفلوس الخارجة من الحساب بتروح على الحساب ده: مصروف أو مخزون أو المورد. والداخلة بتيجي منه: مبيعات أو إيراد آخر أو عميل.'],
    a_post_kind: ['This is', 'ده'],
    a_post_kind_expense: ['an expense or a purchase', 'مصروف أو مشتريات'],
    a_post_kind_income: ['income', 'إيراد'],
    a_post_kind_transfer: ['a transfer to another account of mine', 'تحويل لحساب تاني بتاعي'],
    a_post_to: ['To account', 'إلى حساب'],
    a_post_amount: ['Amount', 'المبلغ'],
    a_rev_q: ['Reverse this entry? The books keep both the entry and its reversal, so nothing is deleted. Do it when the entry should never have been there - a duplicate, or a wrong account.', 'أعكس القيد ده؟ الدفاتر بتحفظ القيد وعكسه، فمفيش حاجة بتتمسح. اعملها لما القيد مكانش المفروض يتسجل - تكرار أو حساب غلط.'],
    a_posted: ['Posted. It is matched to this line now.', 'اتسجل. واتطابق مع السطر ده.'],
    a_reversed: ['Reversed. Both entries stay in the books.', 'اتعكس. القيدين فضلوا في الدفاتر.'],
    a_ignored: ['Accepted. It stays on the list as explained, and out of the count.', 'اتقبل. بيفضل في القايمة مفسّر، وبره العدد.'],
    a_matched: ['Matched.', 'اتطابق.'],

    /* matched + ignored lists */
    m_title: ['Lines that agree', 'الصفوف المتفقة'],
    m_lead: ['Every one of these has its amount in the books. A note means the date was a few days out or a fee was inside the tolerance.', 'كل واحد فيهم مبلغه موجود في الدفاتر. أي ملاحظة معناها إن التاريخ فرق كام يوم أو رسوم جوه السماحية.'],
    i_title: ['Accepted differences', 'الفروق المقبولة'],
    i_lead: ['He looked at these and said they are fine. They stay out of the count and keep his reason.', 'اتشافوا واتقال إنهم تمام. بيفضلوا بره العدد وسببهم محفوظ.'],
    b_title: ['In the books, not on the statement', 'في الدفاتر ومش في الكشف'],
    s_title: ['On the statement, not in the books', 'في الكشف ومش في الدفاتر'],

    /* manual count */
    c_title: ['Counted balance, no statement', 'رصيد معدود، من غير كشف'],
    c_lead: ['A cash drawer has no statement. Count it, type the number, and this compares it with the books on that day. This is a manual count, not a statement: it compares the totals, not the lines.', 'الخزنة ملهاش كشف. عدّها، اكتب الرقم، والصفحة تقارنه بالدفاتر في اليوم ده. ده عدّ يدوي مش كشف: بيقارن الإجمالي، مش الصفوف.'],
    c_date: ['Counted on', 'اتعدّت في'],
    c_amount: ['Counted amount (EGP)', 'المبلغ المعدود (جنيه)'],
    c_note: ['Note (optional)', 'ملاحظة (اختياري)'],
    c_save: ['Compare with the books', 'قارن بالدفاتر'],
    c_books: ['Books balance that day', 'رصيد الدفاتر في اليوم ده'],
    c_diff: ['Counted minus books', 'المعدود ناقص الدفاتر'],
    c_ok: ['The count and the books agree.', 'العدّ والدفاتر متفقين.'],
    c_short: ['The drawer is short by', 'الخزنة ناقصة'],
    c_over: ['The drawer has more than the books by', 'الخزنة فيها زيادة عن الدفاتر'],
    c_since: ['Entries in the books since the previous count that the count does not account for', 'قيود في الدفاتر من العدّ اللي قبله والعدّ مش حاسبها'],
    c_prev: ['Last count', 'آخر عدّ'],
    c_list: ['Saved counts', 'الأعداد المحفوظة'],
    c_none: ['No count yet for this account.', 'مفيش عدّ لسه على الحساب ده.'],
    c_saved: ['Saved.', 'اتحفظ.'],
    c_del: ['Delete', 'امسح'],

    /* misc */
    loading: ['Reading the books…', 'بيقرأ الدفاتر…'],
    no_acc: ['There are no accounts in the books yet, so there is nothing to reconcile against.', 'مفيش حسابات في الدفاتر لسه، فمفيش حاجة تتطابق معاها.'],
    no_stmt: ['No statement imported for this account yet. Import one below, or use the counted balance.', 'مفيش كشف مستورد على الحساب ده لسه. استورد واحد تحت، أو استخدم الرصيد المعدود.'],
    err: ['That did not work: ', 'مااشتغلتش: '],
    egp: ['EGP', 'جنيه'],
    in: ['In', 'داخل'],
    out: ['Out', 'خارج'],
    date: ['Date', 'التاريخ'],
    desc: ['Description as the statement printed it', 'البيان زي ما الكشف طبعه'],
    amount: ['Amount', 'المبلغ'],
    books_amount: ['In the books', 'في الدفاتر'],
    not_owner: ['Reconciliation reads and writes the books, so it is the owner\'s page.', 'المطابقة بتقرأ وتكتب في الدفاتر، فهي صفحة المالك.'],
    lang: ['العربية', 'English'],
    file_err: ['The file could not be read: ', 'الملف مقدرش يتقري: '],
    xlsx_err: ['The Excel library could not be loaded. Check the connection and try again.', 'مكتبة إكسل مقدرتش تتحمل. راجع الاتصال وحاول تاني.'],
    pdf_err: ['The PDF library could not be loaded. Check the connection and try again.', 'مكتبة PDF مقدرتش تتحمل. راجع الاتصال وحاول تاني.'],
    big: ['That file has more than 5,000 lines. Import it in months: a statement per month is easier to read and easier to match.', 'الملف فيه أكتر من 5000 سطر. استورده شهر شهر: كشف لكل شهر أسهل في القراءة والمطابقة.'],
    h_acc: ['Pick the account this statement belongs to. Everything below is for that account only.', 'اختار الحساب اللي الكشف بتاعه. كل اللي تحت للحساب ده بس.'],
    h_v: ['Read this first: it is the answer. The list under it names each transaction that disagrees.', 'اقرا ده الأول: ده الإجابة. والقايمة اللي تحته بتسمّي كل عملية مش متفقة.'],
    h_proof: ['Every difference has a cause. This is the arithmetic that proves the difference above, so a figure is never left unexplained.', 'كل فرق ليه سبب. ده الحساب اللي يثبت الفرق اللي فوق، فمفيش رقم بيفضل من غير تفسير.']
  };
  var AR_MONTHS = { 'يناير': 1, 'فبراير': 2, 'مارس': 3, 'أبريل': 4, 'ابريل': 4, 'مايو': 5, 'يونيو': 6, 'يوليو': 7, 'أغسطس': 8, 'اغسطس': 8, 'سبتمبر': 9, 'أكتوبر': 10, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12 };
  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

  /* ------------------------------------------------------------------ helpers */
  function lang() {
    try { var o = localStorage.getItem('tg_recon_lang'); if (o === 'ar' || o === 'en') return o; } catch (e) {}
    try { if (typeof admLang === 'function') return admLang(); } catch (e2) {}
    return 'en';
  }
  function t(k) { var v = L[k]; if (!v) return k; return lang() === 'ar' ? v[1] : v[0]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num0(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function fm(v) { var x = num0(v); if (x === 0) x = 0; return x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  /* an amount is wrapped in a left-to-right isolate: in an Arabic sentence a plain "-1,318.20"
     comes out with the minus on the wrong side of the digits, which reads as a different number */
  function eg(v) { return '\u2066' + fm(v) + '\u00a0' + t('egp') + '\u2069'; }
  function sb() { return (window.TG && window.TG.sb) || window.sb || null; }
  function iso(y, m, d) {
    if (!(y >= 1900 && y <= 2200) || !(m >= 1 && m <= 12) || !(d >= 1 && d <= 31)) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }
  function today() { var d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function monthStart() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01'; }
  function addDays(d, n) { var x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function dayDiff(a, b) { return Math.round((new Date(a + 'T00:00:00Z') - new Date(b + 'T00:00:00Z')) / 86400000); }
  function name(a) { return lang() === 'ar' ? (a.name_ar || a.name_en) : (a.name_en || a.name_ar); }
  /* Dates are written the way he reads them - 23 Dec 2026, and ٢٣ ديسمبر ٢٠٢٦ in Arabic - never as a
     machine's 2026-12-23. An ISO value is only kept where a control needs one (a date input). */
  var EN_M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var AR_M = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function arDigits(s) {
    return String(s).replace(/[0-9]/g, function (c) { return String.fromCharCode(0x0660 + Number(c)); });
  }
  function dmy(v) {
    if (!v) return '';
    var m = String(v).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return String(v);
    var d = Number(m[3]), mo = Number(m[2]) - 1;
    if (mo < 0 || mo > 11) return String(v);
    if (ar()) return arDigits(d) + ' ' + AR_M[mo] + ' ' + arDigits(m[1]);
    return d + ' ' + EN_M[mo] + ' ' + m[1];
  }
  /* The books' own words, without the name of whoever typed the entry hung on the end of them. A
     reversal or a manual correction carries the owner's name as its partner, which says nothing he
     does not know; a customer or a supplier on an order or a purchase is worth keeping. */
  function bookDesc(b) {
    var m = String((b && b.memo) || '');
    var p = String((b && b.partner) || '');
    if (p) {
      var suf = ' · ' + p;
      if (m.slice(-suf.length) === suf) m = m.slice(0, -suf.length);
    }
    return m;
  }
  function bookPartner(b) {
    var s = String((b && b.source) || '');
    if (s === 'reversal' || s === 'manual' || s === 'opening') return '';
    return String((b && b.partner) || '');
  }
  function ar() { return lang() === 'ar'; }

  /* ------------------------------------------------------------------ numbers and dates out of a file */
  /* One number reader for every shape an Egyptian statement prints: 1,234.56 · 1.234,56 · 1 234,56 ·
     (500.00) · 500.00- · ٥٠٠٫٠٠ · "EGP 500". Returns null when there is no number in the cell, so a
     blank cell stays blank instead of becoming a zero. */
  function toNum(s) {
    if (s == null) return null;
    if (typeof s === 'number') return isFinite(s) ? s : null;
    var t = String(s).trim();
    if (!t) return null;
    t = t.replace(/[\u0660-\u0669]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x0660 + 48); })
      .replace(/[\u06F0-\u06F9]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x06F0 + 48); })
      .replace(/\u066B/g, '.').replace(/\u066C/g, ',');
    var neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    if (/\d\s*-\s*$/.test(t)) { neg = true; t = t.replace(/\s*-\s*$/, ''); }
    t = t.replace(/[A-Za-z\u0621-\u064A]+/g, ' ').replace(/[\s\u00a0\u202f']/g, '');
    if (!/[0-9]/.test(t)) return null;
    var lastDot = t.lastIndexOf('.'), lastCom = t.lastIndexOf(',');
    if (lastDot >= 0 && lastCom >= 0) {
      if (lastCom > lastDot) t = t.replace(/\./g, '').replace(/,/g, '.');
      else t = t.replace(/,/g, '');
    } else if (lastCom >= 0) {
      var afterC = t.slice(lastCom + 1), partsC = t.split(',');
      if (/^\d{1,2}$/.test(afterC) && partsC.length === 2) t = t.replace(',', '.');
      else t = t.replace(/,/g, '');
    } else if (lastDot >= 0) {
      var afterD = t.slice(lastDot + 1), partsD = t.split('.');
      if (/^\d{3}$/.test(afterD) && partsD.length > 1 && partsD[partsD.length - 1].length === 3 && partsD.length > 2) t = t.replace(/\./g, '');
    }
    t = t.replace(/[^0-9.\-]/g, '');
    if (!t || t === '-' || t === '.' || t === '-.') return null;
    var v = parseFloat(t);
    if (!isFinite(v)) return null;
    return neg ? -Math.abs(v) : v;
  }

  /* Every date shape a statement prints, in English or Arabic, with or without a time. */
  function toDate(s, monthFirst) {
    if (s == null) return null;
    if (s instanceof Date && !isNaN(s)) return s.toISOString().slice(0, 10);
    var x = String(s).trim();
    if (!x) return null;
    x = x.replace(/[\u0660-\u0669]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x0660 + 48); });
    var m = x.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
    if (m) return iso(+m[1], +m[2], +m[3]);
    m = x.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/);
    if (m) {
      var a = +m[1], b = +m[2], y = +m[3]; if (y < 100) y += 2000;
      var d, mo;
      if (a > 12 && b <= 12) { d = a; mo = b; }
      else if (b > 12 && a <= 12) { d = b; mo = a; }
      else if (monthFirst) { mo = a; d = b; }
      else { d = a; mo = b; }
      return iso(y, mo, d);
    }
    m = x.match(/(\d{1,2})[\s\-\/]*([A-Za-z\u0621-\u064A]{3,})[\s\-\/,.]*(\d{2,4})/);
    if (m) {
      var mm = MONTHS[m[2].toLowerCase()] || AR_MONTHS[m[2]];
      if (mm) { var yy = +m[3]; if (yy < 100) yy += 2000; return iso(yy, mm, +m[1]); }
    }
    m = x.match(/([A-Za-z\u0621-\u064A]{3,})[\s\-\/]*(\d{1,2})[,\s]+(\d{4})/);
    if (m) {
      var m2 = MONTHS[m[1].toLowerCase()] || AR_MONTHS[m[1]];
      if (m2) return iso(+m[3], m2, +m[2]);
    }
    return null;
  }

  /* ------------------------------------------------------------------ a delimited file, read properly */
  /* Quotes, doubled quotes, a delimiter inside a description, CRLF, and the BOM Excel writes.
     The delimiter is guessed from the first lines rather than assumed, because Egyptian bank
     exports are as often semicolon as comma, and some are tab. */
  function guessDelim(text) {
    var head = text.slice(0, 6000).split(/\r?\n/).slice(0, 12).join('\n');
    var cands = [',', ';', '\t', '|'], best = ',', bestScore = -1;
    cands.forEach(function (d) {
      var rows = head.split(/\r?\n/), counts = [];
      rows.forEach(function (r) { if (r.trim()) counts.push(r.split(d).length); });
      if (!counts.length) return;
      var mode = counts.slice().sort(function (a, b) { return b - a; })[0];
      if (mode < 2) return;
      var agree = counts.filter(function (c) { return c === mode; }).length / counts.length;
      var score = agree * 10 + mode;
      if (score > bestScore) { bestScore = score; best = d; }
    });
    return best;
  }
  function parseDelimited(text, delim) {
    text = String(text).replace(/^\uFEFF/, '');
    var rows = [], row = [], cell = '', q = false, i = 0;
    while (i < text.length) {
      var c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i += 2; continue; }
          q = false; i++; continue;
        }
        cell += c; i++; continue;
      }
      if (c === '"' && cell === '') { q = true; i++; continue; }
      if (c === delim) { row.push(cell); cell = ''; i++; continue; }
      if (c === '\r') { i++; continue; }
      if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; continue; }
      cell += c; i++;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }

  /* ------------------------------------------------------------------ which column is which */
  var KW = {
    date: ['date', 'value date', 'posting date', 'transaction date', 'txn date', 'trn date', 'تاريخ', 'التاريخ', 'تاريخ العملية'],
    desc: ['description', 'details', 'narration', 'particulars', 'transaction details', 'memo', 'narrative', 'بيان', 'البيان', 'وصف', 'التفاصيل', 'تفاصيل'],
    ref: ['reference', 'ref', 'ref no', 'reference no', 'cheque', 'document', 'رقم العملية', 'مرجع', 'المرجع', 'رقم المرجع'],
    debit: ['debit', 'withdrawal', 'withdrawals', 'money out', 'out', 'paid out', 'dr', 'مدين', 'مسحوب', 'سحب', 'خصم'],
    credit: ['credit', 'deposit', 'deposits', 'money in', 'in', 'paid in', 'cr', 'دائن', 'ايداع', 'إيداع', 'اضافة'],
    amount: ['amount', 'value', 'transaction amount', 'amount (egp)', 'المبلغ', 'القيمة', 'مبلغ'],
    balance: ['balance', 'running balance', 'closing balance', 'الرصيد', 'رصيد', 'الرصيد المتبقي'],
    dir: ['type', 'dr/cr', 'd/c', 'debit/credit', 'direction', 'النوع', 'مدين/دائن']
  };
  function kwhit(cell, list) {
    var s = String(cell == null ? '' : cell).toLowerCase().replace(/\s+/g, ' ').trim();
    if (!s) return 0;
    for (var i = 0; i < list.length; i++) {
      if (s === list[i]) return 3;
      if (s.indexOf(list[i]) >= 0) return 2;
    }
    return 0;
  }
  /* The header is not always row 1: banks print the account name, the period and a logo above it.
     The first 20 rows are scored and the best-scoring one wins; nothing found means there is no
     header row and the columns are worked out from the data itself. */
  function findHeader(rows) {
    var best = -1, bestScore = 0;
    for (var i = 0; i < Math.min(rows.length, 20); i++) {
      var score = 0, hits = 0;
      rows[i].forEach(function (c) {
        ['date', 'desc', 'debit', 'credit', 'amount', 'balance', 'ref', 'dir'].forEach(function (k) {
          var h = kwhit(c, KW[k]); if (h) { score += h; hits++; }
        });
      });
      if (hits >= 2 && score > bestScore) { bestScore = score; best = i; }
    }
    return best;
  }
  function mapFromHeader(row) {
    var map = {}, taken = {};
    ['date', 'desc', 'ref', 'debit', 'credit', 'amount', 'balance', 'dir'].forEach(function (k) {
      var bi = -1, bs = 0;
      row.forEach(function (c, i) {
        if (taken[i]) return;
        var s = kwhit(c, KW[k]);
        if (s > bs) { bs = s; bi = i; }
      });
      if (bi >= 0 && bs >= 2) { map[k] = bi; taken[bi] = 1; }
    });
    /* "amount" must not steal the balance column when both words are in one header */
    if (map.amount != null && map.balance != null && map.amount === map.balance) delete map.amount;
    return map;
  }
  /* No header row: the date column is the one that parses as dates, the numbers are the money.
     Three numeric columns are read as money out, money in, balance; two as amount, balance. */
  function mapFromData(rows, monthFirst) {
    var sample = rows.slice(0, Math.min(rows.length, 60));
    var cols = 0; sample.forEach(function (r) { cols = Math.max(cols, r.length); });
    var dateScore = [], numScore = [], textLen = [];
    for (var i = 0; i < cols; i++) {
      var ds = 0, ns = 0, tl = 0, n = 0;
      sample.forEach(function (r) {
        var c = r[i]; if (c == null || String(c).trim() === '') return;
        n++;
        if (toDate(c, monthFirst)) ds++;
        if (toNum(c) != null && !toDate(c, monthFirst)) ns++;
        tl += String(c).length;
      });
      dateScore[i] = n ? ds / n : 0; numScore[i] = n ? ns / n : 0; textLen[i] = n ? tl / n : 0;
    }
    var map = {}, dateCol = -1, bestD = 0.5;
    for (i = 0; i < cols; i++) if (dateScore[i] > bestD) { bestD = dateScore[i]; dateCol = i; }
    if (dateCol >= 0) map.date = dateCol;
    var numCols = [];
    for (i = 0; i < cols; i++) if (i !== dateCol && numScore[i] >= 0.6) numCols.push(i);
    var descCol = -1, bestT = 0;
    for (i = 0; i < cols; i++) {
      if (i === dateCol || numCols.indexOf(i) >= 0) continue;
      if (textLen[i] > bestT) { bestT = textLen[i]; descCol = i; }
    }
    if (descCol >= 0) map.desc = descCol;
    if (numCols.length >= 3) { map.debit = numCols[numCols.length - 3]; map.credit = numCols[numCols.length - 2]; map.balance = numCols[numCols.length - 1]; }
    else if (numCols.length === 2) { map.amount = numCols[0]; map.balance = numCols[1]; }
    else if (numCols.length === 1) { map.amount = numCols[0]; }
    return map;
  }

  /* ------------------------------------------------------------------ rows -> statement lines */
  /* Turns a table into lines with one signed amount each: money in is positive, money out negative.
     Where the file prints money in and money out as two columns, those are used. Where it prints one
     amount column, the direction is taken from the sign, then from a DR/CR column, then from the way
     the running balance moves - in that order, because that is the order of how much the file tells us. */
  function buildLines(rows, map, opts) {
    opts = opts || {};
    var monthFirst = !!opts.monthFirst, dirMode = opts.dir || 'auto';
    var tmp = [], skipped = 0, skippedRows = [];
    var hasDCcols = map.debit != null || map.credit != null;

    rows.forEach(function (r) {
      if (!r || !r.length) return;
      var d = map.date != null ? toDate(r[map.date], monthFirst) : null;
      var debit = map.debit != null ? toNum(r[map.debit]) : null;
      var credit = map.credit != null ? toNum(r[map.credit]) : null;
      var amt = map.amount != null ? toNum(r[map.amount]) : null;
      var printed = map.amount != null ? String(r[map.amount] == null ? '' : r[map.amount]) : '';
      var bal = map.balance != null ? toNum(r[map.balance]) : null;
      var dirCell = map.dir != null ? String(r[map.dir] == null ? '' : r[map.dir]).toLowerCase() : '';
      var hasAmt = hasDCcols ? (debit != null || credit != null) : amt != null;
      if (!d || !hasAmt) {
        if (r.some(function (c) { return String(c == null ? '' : c).trim() !== ''; })) {
          skipped++;
          if (skippedRows.length < 4) skippedRows.push(r);
        }
        return;
      }
      tmp.push({ d: d, debit: debit, credit: credit, amt: amt, printed: printed, bal: bal, dirCell: dirCell, row: r });
    });

    /* Is the single amount column already signed? One minus sign (or one bracket) anywhere means the
       file prints the direction itself, and then nothing is guessed: the file's own sign is used. */
    var anySigned = !hasDCcols && tmp.some(function (x) { return x.amt != null && (x.amt < 0 || /[-(]/.test(x.printed)); });
    /* When every amount is printed unsigned, the running balance tells us which way each one went:
       the movement from one balance to the next must equal the amount on that line. Where that holds,
       the balance decides. The lines with no movement to compare against (the first one) take the
       file's own convention, read from the lines that did have one. */
    var deltaSign = [], votes = 0, prevBal = null;
    tmp.forEach(function (x, i) {
      var ds = null;
      if (x.bal != null && prevBal != null && x.amt != null) {
        var delta = x.bal - prevBal;
        if (Math.abs(Math.abs(delta) - Math.abs(x.amt)) <= 0.02 && Math.abs(delta) > 0.001) ds = delta > 0 ? 1 : -1;
      }
      deltaSign[i] = ds;
      if (ds != null && x.amt) votes += ds * (x.amt > 0 ? 1 : -1);
      if (x.bal != null) prevBal = x.bal;
    });
    var conv = votes > 0 ? 1 : (votes < 0 ? -1 : -1);

    var out = [];
    tmp.forEach(function (x, i) {
      var amt;
      if (hasDCcols) {
        amt = num0(x.credit) - num0(x.debit);
      } else {
        amt = x.amt;
        if (dirMode === 'out') amt = -Math.abs(amt);
        else if (dirMode === 'in') amt = Math.abs(amt);
        else if (dirMode === 'auto' && !anySigned) {
          var ds = deltaSign[i];
          if (ds != null) amt = Math.abs(amt) * ds;
          else if (x.dirCell && /^(cr|credit|in|دائن|ايداع|إيداع|اضافة|إضافة)/.test(x.dirCell)) amt = Math.abs(amt);
          else if (x.dirCell && /^(dr|debit|out|مدين|سحب|خصم)/.test(x.dirCell)) amt = -Math.abs(amt);
          else amt = Math.abs(amt) * conv;
        }
      }
      amt = Math.round(amt * 100) / 100;
      var r = x.row;
      var desc = map.desc != null ? String(r[map.desc] == null ? '' : r[map.desc]).trim() : '';
      var ref = map.ref != null ? String(r[map.ref] == null ? '' : r[map.ref]).trim() : '';
      if (!desc) {
        desc = r.filter(function (c, k) {
          if (k === map.date || k === map.amount || k === map.balance || k === map.debit || k === map.credit) return false;
          var s = String(c == null ? '' : c).trim();
          return s && toNum(s) == null && !toDate(s, monthFirst);
        }).map(function (c) { return String(c).trim(); }).join(' · ');
      }
      out.push({
        entry_date: x.d, description: desc, reference: ref,
        debit: amt < 0 ? Math.abs(amt) : 0, credit: amt > 0 ? amt : 0,
        amount: amt, balance: x.bal
      });
    });
    out.sort(function (a, b) { return a.entry_date < b.entry_date ? -1 : a.entry_date > b.entry_date ? 1 : 0; });
    var built_notes = [];
    if (skipped) built_notes.push(skipped + ' ' + t('imp_skipped'));
    if (skippedRows.length) built_notes.push(skippedRows.map(function (r) { return r.slice(0, 6).join(' | '); }).join(' · '));
    return { lines: out, notes: built_notes, skipped: skipped };
  }

  /* Totals and the balance check the preview prints before anything is saved. */
  function totals(lines) {
    var inT = 0, outT = 0;
    lines.forEach(function (l) { if (l.amount > 0) inT += l.amount; else outT += -l.amount; });
    var opening = null, closing = null;
    var withBal = lines.filter(function (l) { return l.balance != null; });
    if (withBal.length) {
      var first = withBal[0], last = withBal[withBal.length - 1];
      closing = last.balance;
      opening = Math.round((first.balance - first.amount) * 100) / 100;
    }
    return { inT: Math.round(inT * 100) / 100, outT: Math.round(outT * 100) / 100, opening: opening, closing: closing };
  }

  /* ------------------------------------------------------------------ a text PDF */
  /* Text is pulled page by page, each printed line rebuilt from its own pieces, then read as
     "date … words … amount (… balance)". A scanned PDF is a picture and has no text in it; that is
     said plainly rather than imported as nothing. */
  function loadPdf() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (window.__rcPdf) return window.__rcPdf;
    window.__rcPdf = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = function () {
        try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; } catch (e) {}
        res(window.pdfjsLib);
      };
      s.onerror = function () { window.__rcPdf = null; rej(new Error(t('pdf_err'))); };
      document.head.appendChild(s);
    });
    return window.__rcPdf;
  }
  function pdfRows(lib, buf) {
    return lib.getDocument({ data: buf }).promise.then(function (doc) {
      var pages = [];
      for (var p = 1; p <= doc.numPages; p++) pages.push(p);
      var rows = [];
      return pages.reduce(function (chain, p) {
        return chain.then(function () {
          return doc.getPage(p).then(function (page) { return page.getTextContent(); }).then(function (tc) {
            var lines = {}, order = [];
            (tc.items || []).forEach(function (it) {
              if (!it.str || !it.str.trim()) return;
              var y = Math.round(it.transform[5] / 3) * 3;
              var key = y;
              if (!lines[key]) { lines[key] = []; order.push(key); }
              lines[key].push({ x: it.transform[4], s: it.str });
            });
            order.sort(function (a, b) { return b - a; }).forEach(function (k) {
              var parts = lines[k].sort(function (a, b) { return a.x - b.x; });
              var s = '', lastX = null, lastW = 0;
              parts.forEach(function (pt) {
                if (lastX != null) {
                  var gap = pt.x - (lastX + lastW);
                  s += gap > 6 ? '   ' : (gap > 1 ? ' ' : '');
                }
                s += pt.s;
                lastX = pt.x; lastW = pt.s.length * 4.6;
              });
              rows.push([s.replace(/\s+$/, '')]);
            });
          });
        });
      }, Promise.resolve()).then(function () { return rows; });
    });
  }
  /* One printed line of a PDF read as a statement line: a date at the front, the words in the
     middle, and the numbers at the end. The last number is the running balance when there are two. */
  function parsePdfLine(text, monthFirst) {
    var s = String(text).replace(/\u00a0/g, ' ').trim();
    if (!s) return null;
    var dm = s.match(/^(\d{1,2}[-\/.]\d{1,2}[-\/.]\d{2,4}|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\s+[A-Za-z\u0621-\u064A]{3,}\s+\d{2,4})/);
    if (!dm) return null;
    var d = toDate(dm[1], monthFirst);
    if (!d) return null;
    var rest = s.slice(dm[1].length);
    var nums = [], re = /(\(?-?(?:\d{1,3}(?:[.,\u066C\u066B]\d{3})+|\d+)(?:[.,\u066B]\d{1,2})?\)?-?)/g, m;
    while ((m = re.exec(rest))) {
      var v = toNum(m[1]);
      if (v != null) nums.push({ v: v, at: m.index, len: m[0].length, raw: m[0] });
    }
    if (!nums.length) return null;
    var tail = nums.slice(-2);
    var amt = tail.length === 2 ? tail[0] : tail[0];
    var bal = tail.length === 2 ? tail[1].v : null;
    var cut = tail.length === 2 ? tail[0].at : tail[0].at;
    var desc = rest.slice(0, cut).replace(/\s{2,}/g, ' ').trim();
    var signed = /\(|-/.test(amt.raw) ? -Math.abs(amt.v) : amt.v;
    return { entry_date: d, description: desc, reference: '', amount: Math.round(signed * 100) / 100, balance: bal, _raw: s };
  }


  /* ------------------------------------------------------------------ state */
  var S = {
    accounts: null, acc: null, stmtId: null, data: null, busy: false,
    preview: null, file: null, post: null, ignore: null, matchFor: null, search: '',
    counts: null, lang: null
  };

  function api() { return sb(); }
  function q(promise) { return promise.then(function (r) { if (r && r.error) throw new Error(r.error.message || String(r.error)); return r; }); }

  /* ------------------------------------------------------------------ reading the two sides */
  function loadAccounts() {
    return q(api().from('book_accounts').select('id,code,name_en,name_ar,type,pot,is_system,active,sort,recon_window_days,recon_tolerance').eq('active', true).order('sort')).then(function (r) { return r.data || []; });
  }
  function loadStatement(accId) {
    return q(api().from('recon_statements').select('*').eq('account_id', accId).order('created_at', { ascending: false })).then(function (r) { return (r.data || []); });
  }
  function loadLines(stmtId) {
    return q(api().from('recon_lines').select('*').eq('statement_id', stmtId).order('line_no')).then(function (r) { return r.data || []; });
  }
  function loadBooks(accId, from, to) {
    return q(api().rpc('recon_book_rows', { p_account: accId, p_from: from, p_to: to })).then(function (r) { return (r.data || []).map(function (x) { return { journal_id: x.journal_id, entry_date: x.entry_date, source: x.source, source_id: x.source_id, memo: x.memo, memo_ar: x.memo_ar, partner: x.partner, debit: num0(x.debit), credit: num0(x.credit), amount: num0(x.amount), running: num0(x.running) }; }); });
  }
  function loadBalance(accId, at) {
    return q(api().rpc('recon_balance', { p_account: accId, p_at: at })).then(function (r) { return num0(r.data); });
  }
  function loadIgnores(accId) {
    return q(api().from('recon_ignores').select('*').eq('account_id', accId)).then(function (r) { return r.data || []; });
  }
  function loadCounts(accId) {
    return q(api().from('recon_counts').select('*').eq('account_id', accId).order('count_date', { ascending: false })).then(function (r) { return r.data || []; });
  }

  /* ------------------------------------------------------------------ the matching engine */
  /* The amount is the test. An amount that agrees is the same transaction, whatever the dates say;
     the days apart and any fee inside the tolerance are printed as notes on the match, never as a
     discrepancy. Only after every agreeing amount is paired does what is left get a reason:
     missing from the books, missing from the statement, a wrong amount, or a duplicate. */
  var STOP = { the: 1, and: 1, for: 1, from: 1, with: 1, order: 1, payment: 1, transfer: 1, egp: 1, paid: 1, في: 1, من: 1, على: 1, الى: 1, إلى: 1, order2: 1 };
  function tokens(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9\u0621-\u064A]+/g, ' ').split(/\s+/)
      .filter(function (w) { return w.length > 2 && !STOP[w]; });
  }
  function sim(a, b) {
    var A = tokens(a), B = tokens(b);
    if (!A.length || !B.length) return 0;
    var set = {}; B.forEach(function (w) { set[w] = 1; });
    var hit = 0; A.forEach(function (w) { if (set[w]) hit++; });
    return hit / Math.max(A.length, B.length);
  }
  function bookText(b) { return [b.memo, b.partner, b.source, b.source_id].filter(Boolean).join(' '); }
  function refIn(sl, b) {
    var r = String(sl.reference || '').replace(/\s+/g, '');
    if (r.length < 3) return false;
    return String(bookText(b)).replace(/\s+/g, '').indexOf(r) >= 0;
  }
  function pairScore(sl, b, rules) {
    var dd = Math.abs(dayDiff(sl.entry_date, b.entry_date));
    var s = 100;
    s += Math.max(0, 24 - dd * 4);
    s += 46 * sim(sl.description + ' ' + sl.reference, bookText(b));
    if (refIn(sl, b)) s += 25;
    return s;
  }

  /* Everything the page shows, worked out from the two lists. No figure here is stored: the page
     recomputes from the books and the statement every time it draws, so it can never show a stale
     match. What is stored is only his decisions: matched, accepted, posted. */
  function compute(d) {
    var rules = { days: num0(d.account.recon_window_days), tol: num0(d.account.recon_tolerance) };
    var dir = 1; /* movements carry the same sign in the books and on the statement; only the balance of a liability account is turned round, and that is done in balancePart */
    var stmt = d.lines.map(function (l) { return { id: l.id, entry_date: l.entry_date, description: l.description || '', reference: l.reference || '', amount: num0(l.amount) * dir, balance: l.balance == null ? null : num0(l.balance) * dir, status: l.status, match_journal: l.match_journal, match_kind: l.match_kind, posted_journal: l.posted_journal, note: l.note, line_no: l.line_no, raw: l }; });
    var books = d.books.map(function (b) { return { journal_id: b.journal_id, entry_date: b.entry_date, memo: b.memo || '', memo_ar: b.memo_ar || '', partner: b.partner || '', source: b.source, source_id: b.source_id, amount: num0(b.amount) * dir, debit: num0(b.debit), credit: num0(b.credit), ignored: false }; });
    var ignoredJ = {};
    (d.ignores || []).forEach(function (i) { ignoredJ[i.journal_id] = i; });
    books.forEach(function (b) { if (ignoredJ[b.journal_id]) b.ignored = true; });

    var usedB = {}, out = { matched: [], diffs: [], missStmt: [], missBooks: [], ignored: [], rules: rules, dir: dir };

    /* his own decisions first: a line he matched by hand is not re-guessed */
    stmt.forEach(function (sl) {
      if (sl.status === 'ignored') { out.ignored.push({ side: 'stmt', sl: sl, note: sl.note }); return; }
      if (sl.status === 'matched') {
        var b = sl.match_journal ? books.filter(function (x) { return x.journal_id === sl.match_journal; })[0] : null;
        if (b) {
          usedB[b.journal_id] = 1;
          out.matched.push({ sl: sl, b: b, kind: sl.match_kind || 'manual', dd: Math.abs(dayDiff(sl.entry_date, b.entry_date)), diff: Math.round((sl.amount - b.amount) * 100) / 100 });
        } else {
          /* the entry it was matched to is gone (deleted, or reversed and so no longer on the books
             side). The line is not matched to anything any more, so it goes back through the check
             instead of quietly dropping off the page. */
          sl.status = 'open'; sl.match_journal = null; sl.match_kind = null;
        }
      }
    });
    books.forEach(function (b) { if (b.ignored && !usedB[b.journal_id]) out.ignored.push({ side: 'books', b: b, note: (ignoredJ[b.journal_id] || {}).note }); });

    var open = stmt.filter(function (sl) { return sl.status !== 'matched' && sl.status !== 'ignored'; });
    var free = books.filter(function (b) { return !usedB[b.journal_id] && !b.ignored; });

    /* pass 1: the same amount, either sign of the tolerance */
    function pass(kind, test, scoreBase) {
      var cand = [];
      open.forEach(function (sl, si) {
        if (sl._done) return;
        free.forEach(function (b) {
          if (b._done) return;
          if (!test(sl, b)) return;
          cand.push({ sl: sl, b: b, s: scoreBase + pairScore(sl, b, rules) });
        });
      });
      cand.sort(function (x, y) { return y.s - x.s; });
      cand.forEach(function (c) {
        if (c.sl._done || c.b._done) return;
        c.sl._done = 1; c.b._done = 1;
        out.matched.push({ sl: c.sl, b: c.b, kind: kind, dd: Math.abs(dayDiff(c.sl.entry_date, c.b.entry_date)), diff: Math.round((c.sl.amount - c.b.amount) * 100) / 100, score: c.s });
      });
    }
    pass('exact', function (sl, b) { return Math.abs(sl.amount - b.amount) < 0.005; }, 0);
    if (rules.tol > 0) pass('tol', function (sl, b) { var x = Math.abs(sl.amount - b.amount); return x >= 0.005 && x <= rules.tol; }, -40);

    /* pass 2: the same transaction with one amount wrong. The amounts are close and the words or
       the dates agree strongly enough that this is the entry he meant, not a stranger. */
    var openNow = open.filter(function (sl) { return !sl._done; });
    var freeNow = free.filter(function (b) { return !b._done; });
    var near = [];
    openNow.forEach(function (sl) {
      freeNow.forEach(function (b) {
        var x = Math.abs(sl.amount - b.amount);
        var cap = Math.max(100, Math.abs(sl.amount) * 0.02);
        if (x < 0.005 || x > cap) return;
        var dd = Math.abs(dayDiff(sl.entry_date, b.entry_date));
        if (dd > Math.max(45, rules.days + 30)) return;
        var simv = sim(sl.description + ' ' + sl.reference, bookText(b));
        var strong = simv >= 0.34 || refIn(sl, b) || (dd <= rules.days && x <= Math.max(50, Math.abs(sl.amount) * 0.01));
        if (!strong) return;
        near.push({ sl: sl, b: b, s: simv * 100 + Math.max(0, 30 - dd * 2) });
      });
    });
    near.sort(function (x, y) { return y.s - x.s; });
    near.forEach(function (c) {
      if (c.sl._done || c.b._done) return;
      c.sl._done = 1; c.b._done = 1;
      out.diffs.push({ sl: c.sl, b: c.b, diff: Math.round((c.sl.amount - c.b.amount) * 100) / 100, reason: 'amount' });
    });

    /* pass 3: what is left gets its reason, and a duplicate is named as a duplicate */
    var matchedAmounts = {};
    out.matched.forEach(function (m) { matchedAmounts[Math.round(m.sl.amount * 100)] = (matchedAmounts[Math.round(m.sl.amount * 100)] || 0) + 1; });
    open.forEach(function (sl) {
      if (sl._done) return;
      var dupe = matchedAmounts[Math.round(sl.amount * 100)] > 0;
      var fee = Math.abs(sl.amount) <= Math.max(50, rules.tol * 2) && /fee|charge|commission|رسوم|عمولة|مصاريف/.test(String(sl.description).toLowerCase());
      out.missBooks.push({ sl: sl, reason: dupe ? 'duplicate' : (fee ? 'fee' : 'missing_books') });
    });
    free.forEach(function (b) {
      if (b._done) return;
      var dupe = matchedAmounts[Math.round(b.amount * 100)] > 0;
      var fee = Math.abs(b.amount) <= Math.max(50, rules.tol * 2) && /fee|charge|commission|رسوم|عمولة/.test(bookText(b).toLowerCase());
      out.missStmt.push({ b: b, reason: dupe ? 'duplicate' : (fee ? 'fee' : 'missing_statement') });
    });

    /* the totals, and the arithmetic that proves the difference */
    var stmtIn = 0, stmtOut = 0, bookIn = 0, bookOut = 0;
    stmt.forEach(function (l) { if (l.amount > 0) stmtIn += l.amount; else stmtOut += -l.amount; });
    books.forEach(function (b) { if (b.amount > 0) bookIn += b.amount; else bookOut += -b.amount; });
    var unmatchedStmt = 0, unmatchedBooks = 0, pairDiff = 0;
    out.missBooks.forEach(function (x) { unmatchedStmt += x.sl.amount; });
    out.missStmt.forEach(function (x) { unmatchedBooks += x.b.amount; });
    out.matched.forEach(function (m) { pairDiff += (m.sl.amount - m.b.amount); });
    out.diffs.forEach(function (x) { unmatchedStmt += x.sl.amount; unmatchedBooks += x.b.amount; });
    out.ignored.forEach(function (x) {
      if (x.side === 'stmt') unmatchedStmt += x.sl.amount; else unmatchedBooks += x.b.amount;
    });
    out.totals = {
      stmtIn: Math.round(stmtIn * 100) / 100, stmtOut: Math.round(stmtOut * 100) / 100,
      bookIn: Math.round(bookIn * 100) / 100, bookOut: Math.round(bookOut * 100) / 100,
      unmatchedStmt: Math.round(unmatchedStmt * 100) / 100,
      unmatchedBooks: Math.round(unmatchedBooks * 100) / 100,
      pairDiff: Math.round(pairDiff * 100) / 100,
      n: stmt.length, nMatched: out.matched.length,
      nDiff: out.diffs.length + out.missBooks.length + out.missStmt.length
    };
    out.all = stmt;
    out.rules = rules;
    return out;
  }

  /* The balance part of the answer: statement closing against the books on the same day, and the
     four parts that add up to the difference. */
  function balancePart(d, c) {
    var st = d.statement;
    var opening = st && st.opening != null ? num0(st.opening) * c.dir : null;
    var closing = st && st.closing != null ? num0(st.closing) * c.dir : null;
    var bs = d.account && d.account.type === 'liability' ? -1 : 1; /* a card statement shows what is owed; the books show it negative */
    var booksEnd = num0(d.booksEnd) * bs, booksOpen = num0(d.booksOpen) * bs;
    var openingDiff = opening == null ? null : Math.round((opening - booksOpen) * 100) / 100;
    var diff = closing == null ? null : Math.round((closing - booksEnd) * 100) / 100;
    var proof = null, proofOk = null;
    if (opening != null && closing != null) {
      proof = Math.round((openingDiff + c.totals.unmatchedStmt - c.totals.unmatchedBooks + c.totals.pairDiff) * 100) / 100;
      proofOk = Math.abs(proof - diff) < 0.005;
    }
    return { opening: opening, closing: closing, booksOpen: booksOpen, booksEnd: booksEnd, openingDiff: openingDiff, diff: diff, proof: proof, proofOk: proofOk };
  }


  /* ------------------------------------------------------------------ the page */
  var CSS = '#rcRoot{--rcgap:12px}' +
    '#rcRoot .rc-card{background:var(--cardSolid);border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:12px}' +
    '#rcRoot .rc-card h3{margin:0 0 6px;font-size:15px}' +
    '#rcRoot .rc-row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}' +
    '#rcRoot .rc-f{display:flex;flex-direction:column;gap:3px;font-size:12px;min-width:0}' +
    '#rcRoot .rc-f select,#rcRoot .rc-f input{min-height:38px;max-width:100%;box-sizing:border-box}' +
    '#rcRoot .rc-hint{font-size:11.5px;opacity:.66;line-height:1.35;margin:4px 0 0}' +
    '#rcRoot .rc-big{font:600 24px/1.15 Georgia,serif}' +
    '#rcRoot .rc-verdict{border-width:2px}' +
    '#rcRoot .rc-ok{border-color:#2e7d52}' +
    '#rcRoot .rc-bad{border-color:#b9772a}' +
    '#rcRoot .rc-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:10px}' +
    '#rcRoot .rc-num{font-size:11px;opacity:.66;line-height:1.3}' +
    '#rcRoot .rc-num b{display:block;font-size:15px;opacity:1;margin-top:2px;font-variant-numeric:tabular-nums}' +
    '@media(max-width:560px){#rcRoot .rc-nums{grid-template-columns:1fr 1fr}}' +
    '#rcRoot .rc-line{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 8px}' +
    '#rcRoot .rc-l1{display:flex;justify-content:space-between;gap:10px;font-weight:600;font-size:13px}' +
    '#rcRoot .rc-l1 .rc-amt{white-space:nowrap;font-variant-numeric:tabular-nums}' +
    '#rcRoot .rc-l2{font-size:12.5px;opacity:.82;line-height:1.4;margin-top:3px;overflow-wrap:anywhere}' +
    '#rcRoot .rc-l3{font-size:12px;opacity:.7;line-height:1.4;margin-top:4px;overflow-wrap:anywhere}' +
    '#rcRoot .rc-why{font-size:12.5px;line-height:1.45;margin-top:6px;padding-top:6px;border-top:1px dashed var(--line)}' +
    '#rcRoot .rc-act{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}' +
    '#rcRoot .rc-act button{font-size:12px;padding:7px 10px;min-height:34px}' +
    '#rcRoot .rc-panel{margin-top:8px;padding:10px;border:1px solid var(--line);border-radius:10px;background:rgba(0,0,0,.02)}' +
    '#rcRoot .rc-in{width:100%;box-sizing:border-box;min-height:36px}' +
    '#rcRoot details.rc-fold{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-bottom:10px}' +
    '#rcRoot details.rc-fold>summary{cursor:pointer;font-size:13px;font-weight:600}' +
    '#rcRoot .rc-tbl{width:100%;border-collapse:collapse;font-size:12px}' +
    '#rcRoot .rc-tbl th,#rcRoot .rc-tbl td{text-align:start;padding:5px 4px;border-bottom:1px solid var(--line);vertical-align:top}' +
    '#rcRoot .rc-tbl td.n{text-align:end;white-space:nowrap;font-variant-numeric:tabular-nums}' +
    '#rcRoot .rc-wrap{overflow-x:auto}' +
    '#rcRoot .rc-pill{display:inline-block;font-size:11px;padding:2px 7px;border-radius:999px;border:1px solid var(--line);opacity:.85}' +
    '#rcRoot .rc-dim{opacity:.62;font-size:12px}' +
    '#rcRoot .rc-proof{font-size:12.5px;line-height:1.6;margin-top:6px}' +
    '#rcRoot .rc-proof b{font-variant-numeric:tabular-nums}' +
    '#rcRoot .rc-good{color:#2e7d52}#rcRoot .rc-badc{color:#b9772a}' +
    '#rcRoot .rc-cand{display:flex;justify-content:space-between;gap:8px;align-items:center;border-top:1px solid var(--line);padding:6px 0;font-size:12px}';

  function card(inner, cls) { return '<div class="rc-card' + (cls ? ' ' + cls : '') + '">' + inner + '</div>'; }
  /* data-tgx keeps the admin-wide explainer from folding our own short lines: this page writes
     its own plain words, and two folds on the same sentence means one of them does nothing */
  function hint(s) { return '<p class="rc-hint" data-tgx="1">' + s + '</p>'; }
  function fold(summary, inner, open) { return '<details class="rc-fold"' + (open ? ' open' : '') + '><summary>' + summary + '</summary><div style="margin-top:8px">' + inner + '</div></details>'; }
  function inout(v) { return v > 0 ? t('in') : t('out'); }

  function render() {
    return '<style>' + CSS + '</style><div id="rcRoot" dir="' + (ar() ? 'rtl' : 'ltr') + '">' + shell() + '</div>';
  }
  function shell() {
    S.shellAcc = S.acc;
    var accs = S.accounts || [];
    /* Every account that can hold money, and nothing else: a statement belongs to a pot or to an
       asset/liability account he made himself, never to an expense or an income account. Pots first,
       because that is what he will use nine times out of ten, then the rest. */
    var pots = accs.filter(function (a) { return a.pot; });
    var rest = accs.filter(function (a) { return !a.pot && (a.type === 'asset' || a.type === 'liability'); });
    function opt(a) { return '<option value="' + a.id + '"' + (S.acc === a.id ? ' selected' : '') + '>' + esc(name(a) + ' · ' + a.code) + '</option>'; }
    var opts = (pots.length ? '<optgroup label="' + esc(ar() ? 'خزائن الفلوس' : 'Money pots') + '">' + pots.map(opt).join('') + '</optgroup>' : '') +
      (rest.length ? '<optgroup label="' + esc(ar() ? 'حسابات تانية' : 'Other accounts') + '">' + rest.map(opt).join('') + '</optgroup>' : '');
    return '<div class="rc-row" style="justify-content:space-between;align-items:center;margin-bottom:8px">' +
        '<h2 style="margin:0">' + t('title') + '</h2>' +
        '<button class="b" data-rc="lang">' + (ar() ? 'English' : 'العربية') + '</button></div>' +
      '<p class="rc-dim" style="margin:0 0 10px">' + t('lead') + '</p>' +
      fold(t('what'), (ar() ? L.what_body_ar : L.what_body).map(function (p) { return '<p class="rc-hint" style="opacity:.8">' + esc(p) + '</p>'; }).join('')) +
      card('<div class="rc-row">' +
        '<label class="rc-f" style="flex:1 1 220px"><span>' + t('acc') + '</span><select id="rcAcc">' + opts + '</select>' + hint(t('h_acc')) + '</label>' +
        '<label class="rc-f"><span>' + t('window') + '</span><input id="rcWin" type="number" min="0" max="60" step="1" value="' + num0((curAcc() || {}).recon_window_days) + '"></label>' +
        '<label class="rc-f"><span>' + t('tol') + '</span><input id="rcTol" type="number" min="0" max="1000" step="0.25" value="' + num0((curAcc() || {}).recon_tolerance) + '"></label>' +
        '<button class="b" data-rc="rules">' + t('save_rules') + '</button>' +
      '</div>' + hint(t('window_hint') + ' ' + t('tol_hint')) + '<p id="rcRulesMsg" class="rc-hint"></p>') +
      '<div id="rcBody"><p class="rc-dim">' + t('loading') + '</p></div>';
  }
  function curAcc() {
    if (!S.accounts) return null;
    return S.accounts.filter(function (a) { return a.id === S.acc; })[0] || null;
  }

  /* ------------------------------------------------------------------ the body */
  function body(d) {
    var out0 = '';
    if (S.flash) { out0 = card('<p class="rc-good" style="margin:0;font-size:13px">' + esc(S.flash) + '</p>', 'rc-ok'); S.flash = null; }
    if (!d.account) return out0 + card('<p>' + t('no_acc') + '</p>');
    if (!d.statement) return out0 + noStatementBody(d);
    var c = d.comp, b = d.bal;
    var out = out0 + verdictCard(d, c, b);
    out += discCard(d, c);
    out += matchedCard(d, c);
    out += acceptedCard(d, c);
    out += importCard(d, false);
    out += countCard(d);
    out += historyCard(d);
    return out;
  }

  /* The answer, first. One line when everything agrees; the count when it does not. */
  function verdictCard(d, c, b) {
    var st = d.statement;
    var n = c.totals.nDiff;
    var ok = n === 0;
    var head, sub;
    if (ok) {
      head = t('v_ok');
      sub = t('v_ok_line') + ' ' + c.totals.n + (ar() ? ' سطر' : ' lines');
    } else {
      head = n + ' ' + (n === 1 ? t('v_bad') : t('v_bad_pl'));
      sub = t('v_bad_line');
    }
    var inOutLine = t('in') + ' ' + eg(c.totals.stmtIn) + ' · ' + t('out') + ' ' + eg(c.totals.stmtOut) +
      (Math.abs(c.totals.stmtIn - c.totals.bookIn) < 0.005 && Math.abs(c.totals.stmtOut - c.totals.bookOut) < 0.005 ? '' : ' · ' + t('books_side') + ': ' + t('in') + ' ' + eg(c.totals.bookIn) + ' · ' + t('out') + ' ' + eg(c.totals.bookOut));
    var nums = '<div class="rc-nums">' +
      '<div class="rc-num">' + t('v_stmt_close') + '<b>' + (b.closing == null ? '—' : eg(b.closing)) + '</b></div>' +
      '<div class="rc-num">' + t('v_books_bal') + '<b>' + eg(b.booksEnd) + '</b></div>' +
      '<div class="rc-num">' + t('v_diff') + '<b class="' + (b.diff && Math.abs(b.diff) >= 0.005 ? 'rc-badc' : 'rc-good') + '">' + (b.diff == null ? '—' : eg(b.diff)) + '</b></div>' +
      '</div>';
    var proofHtml = '';
    if (b.proof != null) {
      proofHtml = fold(t('proof'),
        '<div class="rc-proof">' +
        '<div>' + t('proof_open') + ': <b>' + (b.opening == null ? '—' : eg(b.opening)) + '</b> · ' + t('proof_open_b') + ': <b>' + eg(b.booksOpen) + '</b> → ' + t('proof_open_d') + ' <b>' + eg(b.openingDiff) + '</b></div>' +
        '<div>' + t('proof_stmt') + ': <b>' + eg(c.totals.unmatchedStmt) + '</b></div>' +
        '<div>' + t('proof_books') + ': <b>' + eg(c.totals.unmatchedBooks) + '</b></div>' +
        (Math.abs(c.totals.pairDiff) >= 0.005 ? '<div>' + t('r_amount') + ' (fees/rounding inside matched pairs): <b>' + eg(c.totals.pairDiff) + '</b></div>' : '') +
        '<div style="margin-top:6px">' + t('proof_sum') + ' = <b>' + eg(b.proof) + '</b> · ' + t('v_diff') + ' <b>' + eg(b.diff) + '</b> ' +
        (b.proofOk ? '<span class="rc-good">✓ ' + t('proof_ok') + '</span>' : '<span class="rc-badc">✗ ' + t('proof_bad') + '</span>') + '</div>' +
        '</div>') ;
    } else {
      proofHtml = hint('The statement prints no running balance, so the two balances cannot be compared. The amounts are still checked, line by line.');
    }
    var fileLine = '<p class="rc-hint">' + esc(st.source_name || '') + (st.source_kind ? ' · ' + esc(st.source_kind.toUpperCase()) : '') + ' · ' + esc(dmy(st.period_from)) + ' → ' + esc(dmy(st.period_to)) + '</p>';
    return card(
      '<div class="rc-big ' + (ok ? 'rc-good' : 'rc-badc') + '">' + esc(head) + '</div>' +
      '<p class="rc-dim" style="margin:6px 0 0">' + esc(sub) + '</p>' +
      '<p class="rc-dim" style="margin:4px 0 0">' + inOutLine + '</p>' +
      nums + (b.diff != null && Math.abs(b.diff) < 0.005 ? '<p class="rc-hint rc-good">' + t('v_zero') + '</p>' : '') +
      proofHtml + fileLine, 'rc-verdict ' + (ok ? 'rc-ok' : 'rc-bad'));
  }

  /* The discrepancy list: the thing he came for. Every row is a transaction, with the statement's
     own words beside the books' figure, the difference, one sentence of reason, and what he can do. */
  function discCard(d, c) {
    var n = c.totals.nDiff;
    var rows = '';
    if (!n) {
      rows = '<p class="rc-hint rc-good">' + t('disc_none') + '</p>';
    } else {
      /* statement lines with no books entry of that amount */
      c.missBooks.forEach(function (x) { rows += discRowStmt(d, c, x); });
      /* books entries the statement does not have */
      c.missStmt.forEach(function (x) { rows += discRowBooks(d, c, x); });
      /* the same transaction with one amount wrong */
      c.diffs.forEach(function (x) { rows += discRowAmount(d, c, x); });
    }
    return card('<h3>' + t('disc_title') + (n ? ' · ' + n : '') + '</h3>' + rows);
  }
  function reasonText(c, reason) {
    if (reason === 'missing_books') return t('r_missing_books');
    if (reason === 'missing_statement') return t('r_missing_stmt');
    if (reason === 'duplicate') return t('r_duplicate');
    if (reason === 'fee') return t('r_fee');
    return t('r_missing_books');
  }
  function discRowStmt(d, c, x) {
    var sl = x.sl;
    var hintRow = (d.hintBooks || []).filter(function (b) { return Math.abs(num0(b.amount) - sl.amount) < 0.005; })[0];
    var why = reasonText(c, x.reason);
    if (hintRow) why += ' ' + (ar() ? 'في الدفاتر نفس المبلغ بتاريخ ' + dmy(hintRow.entry_date) + ' قبل بداية فترة الكشف - راجع التاريخ.' : 'The books have the same amount on ' + dmy(hintRow.entry_date) + ', before the statement period starts. Check which date is right.');
    var act = '<button class="b p" data-rc="post:' + sl.id + '">' + t('a_post') + '</button>' +
      '<button class="b" data-rc="matchfor:' + sl.id + '">' + t('a_match') + '</button>' +
      '<button class="b" data-rc="reason:' + sl.id + '">' + t('a_ignore') + '</button>';
    return '<div class="rc-line">' +
      '<div class="rc-l1"><span>' + esc(dmy(sl.entry_date)) + ' · ' + t('stmt_side') + '</span><span class="rc-amt ' + (sl.amount > 0 ? 'rc-good' : '') + '">' + eg(sl.amount) + '</span></div>' +
      '<div class="rc-l2" dir="auto">' + esc(sl.description || '—') + (sl.reference ? ' <span class="rc-pill">' + esc(sl.reference) + '</span>' : '') + '</div>' +
      '<div class="rc-l3" dir="auto">' + t('nothing_books') + '</div>' +
      '<div class="rc-why">' + esc(why) + '</div>' +
      '<div class="rc-act">' + act + '</div>' + panelFor(d, sl) + '</div>';
  }
  function discRowBooks(d, c, x) {
    var b = x.b;
    var why = reasonText(c, x.reason);
    if (String(b.source) !== 'manual' && x.reason === 'missing_statement') why += ' ' + t('r_not_manual');
    /* Reversing is offered only for an entry he typed by hand. An order, a refund or a payroll run is
       not a duplicate - it is a real thing that happened - and cancelling one from a statement screen
       would quietly take its revenue out of the books. Those rows can only be accepted, with a reason. */
    var manual = String(b.source) === 'manual';
    var act = (manual ? '<button class="b p" data-rc="reverse:' + b.journal_id + '">' + t('a_reverse') + '</button>' : '') +
      '<button class="b' + (manual ? '' : ' p') + '" data-rc="breason:' + b.journal_id + '">' + t('a_ignore') + '</button>';
    return '<div class="rc-line">' +
      '<div class="rc-l1"><span>' + esc(dmy(b.entry_date)) + ' · ' + t('books_side') + '</span><span class="rc-amt ' + (b.amount > 0 ? 'rc-good' : '') + '">' + eg(b.amount) + '</span></div>' +
      '<div class="rc-l2" dir="auto">' + esc(bookDesc(b) || '—') + (bookPartner(b) ? ' · ' + esc(bookPartner(b)) : '') + ' <span class="rc-pill">' + esc(b.source) + '</span></div>' +
      '<div class="rc-l3" dir="auto">' + t('nothing_stmt') + '</div>' +
      '<div class="rc-why">' + esc(why) + '</div>' +
      '<div class="rc-act">' + act + '</div>' + panelFor(d, null, b) + '</div>';
  }
  function discRowAmount(d, c, x) {
    var sl = x.sl, b = x.b;
    var act = '<button class="b p" data-rc="postdiff:' + sl.id + ':' + b.journal_id + '">' + t('a_post_diff') + '</button>' +
      '<button class="b" data-rc="reason:' + sl.id + '">' + t('a_ignore') + '</button>' +
      '<button class="b" data-rc="matchfor:' + sl.id + '">' + t('a_match') + '</button>';
    return '<div class="rc-line">' +
      '<div class="rc-l1"><span>' + esc(dmy(sl.entry_date)) + '</span><span class="rc-amt">' + eg(sl.amount) + '</span></div>' +
      '<div class="rc-l2" dir="auto">' + esc(sl.description || '—') + (sl.reference ? ' <span class="rc-pill">' + esc(sl.reference) + '</span>' : '') + '</div>' +
      '<div class="rc-l3" dir="auto">' + t('books_side') + ': ' + esc(dmy(b.entry_date)) + ' · ' + eg(b.amount) + ' · ' + esc(bookDesc(b)) + (bookPartner(b) ? ' · ' + esc(bookPartner(b)) : '') + '</div>' +
      '<div class="rc-why">' + t('r_amount') + ' <b>' + eg(Math.abs(x.diff)) + '</b>.</div>' +
      '<div class="rc-act">' + act + '</div>' + panelFor(d, sl, b) + '</div>';
  }

  /* the inline panels: post, match-to-an-entry, accept-with-a-reason */
  function panelFor(d, sl, b) {
    var out = '';
    var key = sl ? sl.id : (b ? b.journal_id : '');
    if (S.post && ((S.post.lineId && sl && S.post.lineId === sl.id))) out += postPanel(d, sl);
    if (S.matchFor && sl && S.matchFor === sl.id) out += matchPanel(d, sl);
    if (S.reason && sl && S.reason.id === sl.id && S.reason.type === 'stmt') out += reasonPanel('stmt', sl.id);
    if (S.reason && b && S.reason.id === b.journal_id && S.reason.type === 'books') out += reasonPanel('books', b.journal_id);
    return out;
  }
  function postPanel(d, sl) {
    var p = S.post;
    var expAccts = (d.accounts || []).filter(function (a) { return a.type === 'expense' || a.type === 'asset'; });
    var incAccts = (d.accounts || []).filter(function (a) { return a.type === 'income'; });
    var pots = (d.accounts || []).filter(function (a) { return a.pot && a.id !== d.account.id; });
    var kind = p.kind || (p.diff ? (p.diffAmount > 0 ? 'income' : 'expense') : (sl.amount > 0 ? 'income' : 'expense'));
    var list = kind === 'transfer' ? pots : (kind === 'income' ? incAccts : expAccts);
    var sel = p.counter || (kind === 'transfer' ? (pots[0] || {}).code : (kind === 'income' ? '4020' : '5900'));
    return '<div class="rc-panel">' +
      '<label class="rc-f"><span>' + t('a_post_kind') + '</span><select id="rcKind" data-rc="kind">' +
        '<option value="expense"' + (kind === 'expense' ? ' selected' : '') + '>' + t('a_post_kind_expense') + '</option>' +
        '<option value="income"' + (kind === 'income' ? ' selected' : '') + '>' + t('a_post_kind_income') + '</option>' +
        '<option value="transfer"' + (kind === 'transfer' ? ' selected' : '') + '>' + t('a_post_kind_transfer') + '</option>' +
      '</select></label>' +
      '<label class="rc-f" style="margin-top:6px"><span>' + t('a_post_counter') + '</span><select id="rcCounter">' +
        list.map(function (a) { return '<option value="' + esc(a.code) + '"' + (a.code === sel ? ' selected' : '') + '>' + esc(name(a) + ' · ' + a.code) + '</option>'; }).join('') +
      '</select></label>' + hint(t('a_post_counter_hint')) +
      '<div class="rc-row" style="margin-top:6px">' +
        '<label class="rc-f"><span>' + t('a_post_amount') + '</span><input id="rcAmt" type="number" step="0.01" value="' + Math.abs(p.diff ? p.diffAmount : sl.amount).toFixed(2) + '"></label>' +
        '<label class="rc-f" style="flex:1 1 180px"><span>' + t('a_post_memo') + '</span><input id="rcMemo" value="' + esc(sl.description || '') + '"></label>' +
      '</div>' +
      '<div class="rc-act"><button class="b p" data-rc="postgo:' + sl.id + (p.diff ? ':' + p.journalId : '') + '">' + t('a_post_go') + '</button>' +
      '<button class="b" data-rc="panelclose">' + t('a_cancel') + '</button></div></div>';
  }
  function matchPanel(d, sl) {
    var c = S.data.comp, q = (S.search || '').toLowerCase();
    var cands = (d.books || []).filter(function (b) {
      if (b.ignored) return false;
      if (!q) return true;
      return (b.memo + ' ' + b.partner + ' ' + b.source + ' ' + b.entry_date + ' ' + b.amount).toLowerCase().indexOf(q) >= 0;
    }).slice(0, 12);
    return '<div class="rc-panel"><label class="rc-f"><span>' + t('a_search') + '</span>' +
      '<input class="rc-in" id="rcSearch" data-rc="search" value="' + esc(S.search || '') + '"></label>' +
      '<div id="rcCands">' + (cands.length ? cands.map(function (b) {
        return '<div class="rc-cand"><span dir="auto">' + esc(dmy(b.entry_date)) + ' · ' + esc(bookDesc(b)) + (bookPartner(b) ? ' · ' + esc(bookPartner(b)) : '') + '</span>' +
          '<span style="white-space:nowrap">' + eg(b.amount) + ' <button class="b" data-rc="pick:' + sl.id + ':' + b.journal_id + '">' + t('a_pick') + '</button></span></div>';
      }).join('') : '<p class="rc-hint">' + t('a_none') + '</p>') + '</div>' +
      '<div class="rc-act"><button class="b" data-rc="panelclose">' + t('a_cancel') + '</button></div></div>';
  }
  function reasonPanel(type, id) {
    return '<div class="rc-panel"><label class="rc-f"><span>' + t('a_why_note') + '</span>' +
      '<input class="rc-in" id="rcWhy" value=""></label>' +
      '<div class="rc-act"><button class="b p" data-rc="' + (type === 'stmt' ? 'ignorego:' : 'bignorego:') + id + '">' + t('a_ignore_go') + '</button>' +
      '<button class="b" data-rc="panelclose">' + t('a_cancel') + '</button></div></div>';
  }

  function matchedCard(d, c) {
    if (!c.matched.length) return '';
    var rows = c.matched.map(function (m) {
      var notes = [];
      if (m.dd > 0) notes.push(m.dd + ' ' + t('r_days'));
      if (Math.abs(m.diff) >= 0.005) notes.push(t('r_amount') + ' ' + eg(m.diff));
      if (m.kind === 'tol') notes.push(t('r_tol'));
      var side = m.b ? esc(dmy(m.b.entry_date)) + ' · ' + esc(bookDesc(m.b)) + (bookPartner(m.b) ? ' · ' + esc(bookPartner(m.b)) : '') : '';
      return '<div class="rc-line"><div class="rc-l1"><span>' + esc(dmy(m.sl.entry_date)) + '</span><span class="rc-amt">' + eg(m.sl.amount) + '</span></div>' +
        '<div class="rc-l2" dir="auto">' + esc(m.sl.description || '—') + '</div>' +
        '<div class="rc-l3" dir="auto">' + t('books_side') + ': ' + side + '</div>' +
        (notes.length ? '<div class="rc-l3 rc-badc" dir="auto">' + esc(notes.join(' · ')) + '</div>' : '') +
        '<div class="rc-act"><button class="b" data-rc="reject:' + m.sl.id + '">' + t('a_reject') + '</button></div></div>';
    }).join('');
    return fold(t('m_title') + ' · ' + c.matched.length, '<p class="rc-hint">' + t('m_lead') + '</p>' + rows);
  }
  function acceptedCard(d, c) {
    if (!c.ignored.length) return '';
    var rows = c.ignored.map(function (x) {
      if (x.side === 'stmt') {
        return '<div class="rc-line"><div class="rc-l1"><span>' + esc(dmy(x.sl.entry_date)) + ' · ' + t('stmt_side') + '</span><span class="rc-amt">' + eg(x.sl.amount) + '</span></div>' +
          '<div class="rc-l2" dir="auto">' + esc(x.sl.description || '—') + '</div>' +
          (x.note ? '<div class="rc-l3" dir="auto">' + esc(x.note) + '</div>' : '') +
          '<div class="rc-act"><button class="b" data-rc="unignore:' + x.sl.id + '">' + t('a_unignore') + '</button></div></div>';
      }
      return '<div class="rc-line"><div class="rc-l1"><span>' + esc(dmy(x.b.entry_date)) + ' · ' + t('books_side') + '</span><span class="rc-amt">' + eg(x.b.amount) + '</span></div>' +
        '<div class="rc-l2" dir="auto">' + esc(bookDesc(x.b)) + '</div>' +
        (x.note ? '<div class="rc-l3" dir="auto">' + esc(x.note) + '</div>' : '') +
        '<div class="rc-act"><button class="b" data-rc="bunignore:' + x.b.journal_id + '">' + t('a_unignore') + '</button></div></div>';
    }).join('');
    return fold(t('i_title') + ' · ' + c.ignored.length, '<p class="rc-hint">' + t('i_lead') + '</p>' + rows);
  }

  /* ------------------------------------------------------------------ import */
  function importCard(d, open) {
    var pv = S.preview;
    return card('<h3>' + t('imp_title') + '</h3>' + hint(t('imp_lead')) +
      '<div class="rc-row"><input type="file" id="rcFile" accept=".csv,.txt,.tsv,.xlsx,.xls,.pdf" style="max-width:100%"></div>' +
      '<div id="rcPreview">' + (pv ? previewHtml(pv) : '') + '</div>');
  }
  function previewHtml(pv) {
    if (pv.error) return '<p class="rc-hint rc-badc">' + esc(pv.error) + '</p>';
    var tt = pv.totals || {};
    var cols = pv.headerRow || [];
    function colSel(key, label) {
      var cur = pv.map[key];
      var opts = '<option value="">' + t('imp_none') + '</option>' + cols.map(function (c, i) {
        return '<option value="' + i + '"' + (cur === i ? ' selected' : '') + '>' + esc(String(c || ('col ' + (i + 1))).slice(0, 24)) + '</option>';
      }).join('');
      return '<label class="rc-f"><span>' + label + '</span><select data-rc="col:' + key + '">' + opts + '</select></label>';
    }
    var head = '<p class="rc-hint">' + esc(pv.name) + ' · ' + esc(pv.kind.toUpperCase()) + ' · ' + pv.rows.length + ' ' + t('imp_rows') + ' · ' + pv.lines.length + (ar() ? ' سطر' : ' lines') + '</p>' +
      '<div class="rc-nums">' +
      '<div class="rc-num">' + t('imp_in') + '<b>' + eg(tt.inT) + '</b></div>' +
      '<div class="rc-num">' + t('imp_out') + '<b>' + eg(tt.outT) + '</b></div>' +
      '<div class="rc-num">' + t('imp_open') + '<b>' + (tt.opening == null ? '—' : eg(tt.opening)) + '</b></div>' +
      '<div class="rc-num">' + t('imp_close') + '<b>' + (tt.closing == null ? '—' : eg(tt.closing)) + '</b></div>' +
      '</div>';
    var check = '';
    if (tt.opening != null && tt.closing != null) {
      var calc = Math.round((tt.opening + tt.inT - tt.outT) * 100) / 100;
      var okc = Math.abs(calc - tt.closing) < 0.01;
      check = '<p class="rc-hint ' + (okc ? 'rc-good' : 'rc-badc') + '">' + t('imp_check') + ': ' + (okc ? '✓ ' + t('imp_ok') : '✗ ' + t('imp_bad') + ' (' + eg(calc) + ' vs ' + eg(tt.closing) + ')') + '</p>';
    }
    var rowsTbl = '<div class="rc-wrap"><table class="rc-tbl"><thead><tr><th>' + t('date') + '</th><th>' + t('desc') + '</th><th class="n">' + t('amount') + '</th><th class="n">' + t('imp_bal_col') + '</th></tr></thead><tbody>' +
      pv.lines.slice(0, 8).map(function (l) {
        return '<tr><td>' + esc(dmy(l.entry_date)) + '</td><td>' + esc((l.description || '').slice(0, 60)) + '</td><td class="n">' + eg(l.amount) + '</td><td class="n">' + (l.balance == null ? '' : eg(l.balance)) + '</td></tr>';
      }).join('') +
      (pv.lines.length > 8 ? '<tr><td colspan="4" class="rc-dim">… ' + (pv.lines.length - 8) + ' more</td></tr>' : '') +
      '</tbody></table></div>';
    var mapRow = '<div class="rc-row" style="margin-top:8px">' +
      colSel('date', t('imp_date_col')) + colSel('desc', t('imp_desc_col')) + colSel('ref', t('imp_ref_col')) +
      colSel('debit', t('imp_debit_col')) + colSel('credit', t('imp_credit_col')) + colSel('amount', t('imp_amount_col')) + colSel('balance', t('imp_bal_col')) +
      '</div>';
    var opts2 = '<div class="rc-row" style="margin-top:8px">' +
      '<label class="rc-f"><span>' + t('imp_dayfirst') + '</span><select data-rc="opt:monthFirst">' +
        '<option value="0"' + (!pv.monthFirst ? ' selected' : '') + '>' + t('imp_dayfirst_d') + '</option>' +
        '<option value="1"' + (pv.monthFirst ? ' selected' : '') + '>' + t('imp_monthfirst') + '</option></select></label>' +
      '<label class="rc-f"><span>' + t('imp_dir') + '</span><select data-rc="opt:dir">' +
        ['auto', 'in', 'out'].map(function (v) { return '<option value="' + v + '"' + (pv.dir === v ? ' selected' : '') + '>' + t('imp_dir_' + v) + '</option>'; }).join('') +
      '</select></label></div>';
    var notes = (pv.notes && pv.notes.length) ? '<div class="rc-panel"><b style="font-size:12.5px">' + t('imp_notes') + '</b>' + pv.notes.map(function (n) { return '<p class="rc-hint">' + esc(n) + '</p>'; }).join('') + '</div>' : '';
    var acts = '<div class="rc-act"><button class="b p" data-rc="confirmimp"' + (pv.lines.length ? '' : ' disabled') + '>' + t('imp_go') + '</button>' +
      '<button class="b" data-rc="cancelimp">' + t('imp_cancel') + '</button></div>';
    return head + check + notes + fold(t('imp_cols') + ' · ' + t('imp_preview'), mapRow + opts2 + rowsTbl, pv.needCols) + acts;
  }
  function historyCard(d) {
    if (!d.statements.length) return '';
    var rows = d.statements.map(function (s) {
      var cur = d.statement && s.id === d.statement.id;
      return '<div class="rc-cand"><span dir="auto">' + esc(s.source_name || 'statement') + ' · ' + esc(dmy(s.period_from)) + ' → ' + esc(dmy(s.period_to)) + ' · ' + s.line_count + ' ' + t('imp_rows') + '</span>' +
        '<span style="white-space:nowrap">' + (cur ? '<span class="rc-pill">' + t('v_diff') + '</span>' : '<button class="b" data-rc="openstmt:' + s.id + '">Open</button>') +
        ' <button class="b" data-rc="delstmt:' + s.id + '">' + t('imp_del') + '</button></span></div>';
    }).join('');
    return fold(t('imp_old') + ' · ' + d.statements.length, '<p class="rc-hint">' + t('imp_old_hint') + '</p>' + rows);
  }

  /* ------------------------------------------------------------------ counted balance */
  function countCard(d) {
    var acc = d.account;
    var counts = d.counts || [];
    var last = counts[0];
    var inner = hint(t('c_lead')) +
      '<div class="rc-row">' +
        '<label class="rc-f"><span>' + t('c_date') + '</span><input id="rcCountDate" type="date" value="' + (last ? esc(dmy(last.count_date)) : today()) + '"></label>' +
        '<label class="rc-f"><span>' + t('c_amount') + '</span><input id="rcCountAmt" type="number" step="0.01" placeholder="0.00"></label>' +
        '<label class="rc-f" style="flex:1 1 160px"><span>' + t('c_note') + '</span><input id="rcCountNote"></label>' +
        '<button class="b p" data-rc="countsave">' + t('c_save') + '</button>' +
      '</div>' + (last ? lastCountHtml(d, last) : '<p class="rc-hint">' + t('c_none') + '</p>') +
      /* every saved count is listed, even the only one: a count typed wrong has to be removable */
      (counts.length ? fold(t('c_list') + ' · ' + counts.length, counts.map(function (x) {
        return '<div class="rc-cand"><span dir="auto">' + esc(dmy(x.count_date)) + ' · ' + eg(x.counted) + (x.note ? ' · ' + esc(x.note) : '') + '</span>' +
          '<button class="b" data-rc="countdel:' + x.id + '">' + t('c_del') + '</button></div>';
      }).join('')) : '');
    return card('<h3>' + t('c_title') + '</h3>' + inner);
  }
  function lastCountHtml(d, last) {
    /* the books on the day he counted, and what moved in the books since the count before it */
    var c = d.comp, dir = c.dir;
    var booksAt = num0(d.countBooks);
    var diff = Math.round((num0(last.counted) - booksAt) * 100) / 100;
    var prev = (d.counts || [])[1];
    var sinceFrom = prev ? prev.count_date : (d.period ? d.period.from : addDays(last.count_date, -30));
    var since = (d.books || []).filter(function (b) { return b.entry_date > sinceFrom && b.entry_date <= last.count_date; });
    var sinceSum = since.reduce(function (a, b) { return a + num0(b.amount); }, 0);
    return '<div class="rc-panel">' +
      '<div class="rc-nums">' +
        '<div class="rc-num">' + t('c_date') + '<b>' + esc(dmy(last.count_date)) + '</b></div>' +
        '<div class="rc-num">' + t('c_amount') + '<b>' + eg(last.counted) + '</b></div>' +
        '<div class="rc-num">' + t('c_books') + '<b>' + eg(booksAt) + '</b></div>' +
        '<div class="rc-num">' + t('c_diff') + '<b class="' + (Math.abs(diff) < 0.005 ? 'rc-good' : 'rc-badc') + '">' + eg(diff) + '</b></div>' +
      '</div>' +
      '<p class="rc-hint ' + (Math.abs(diff) < 0.005 ? 'rc-good' : 'rc-badc') + '">' +
        (Math.abs(diff) < 0.005 ? t('c_ok') : (diff < 0 ? t('c_short') + ' ' + eg(-diff) : t('c_over') + ' ' + eg(diff))) + '</p>' +
      (Math.abs(diff) >= 0.005 ? '<p class="rc-hint">' + t('c_since') + ' (' + esc(dmy(sinceFrom)) + ' → ' + esc(dmy(last.count_date)) + ', ' + eg(sinceSum) + '):</p>' +
        since.slice(0, 25).map(function (b) {
          return '<div class="rc-cand"><span dir="auto">' + esc(dmy(b.entry_date)) + ' · ' + esc(bookDesc(b)) + '</span><span>' + eg(num0(b.amount)) + '</span></div>';
        }).join('') + (since.length > 25 ? '<p class="rc-hint">… ' + (since.length - 25) + '</p>' : '') : '') +
      '</div>';
  }

  /* ------------------------------------------------------------------ no statement yet */
  function noStatementBody(d) {
    var c = d.comp;
    var books = (d.books || []).filter(function (b) { return !b.ignored; });
    var sum = books.reduce(function (a, b) { return a + num0(b.amount); }, 0);
    var list = books.length ? '<div class="rc-wrap"><table class="rc-tbl"><thead><tr><th>' + t('date') + '</th><th>' + t('books_side') + '</th><th class="n">' + t('amount') + '</th></tr></thead><tbody>' +
      books.map(function (b) {
        return '<tr><td>' + esc(dmy(b.entry_date)) + '</td><td>' + esc(bookDesc(b)) + (bookPartner(b) ? ' · ' + esc(bookPartner(b)) : '') + '</td><td class="n">' + eg(num0(b.amount)) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="rc-hint">No entries in the books for this account between those dates.</p>';
    return card('<h3 style="margin:0 0 6px">' + t('no_stmt') + '</h3>' +
      '<div class="rc-nums"><div class="rc-num">' + t('from') + '<b>' + esc(dmy(d.period.from)) + '</b></div>' +
      '<div class="rc-num">' + t('to') + '<b>' + esc(dmy(d.period.to)) + '</b></div>' +
      '<div class="rc-num">' + t('books_side') + '<b>' + eg(sum) + '</b></div></div>', 'rc-verdict') +
      importCard(d, true) +
      countCard(d) +
      fold(t('books_side') + ' · ' + books.length, list);
  }


  /* ------------------------------------------------------------------ loading */
  function load() {
    return loadAccounts().then(function (accs) {
      S.accounts = accs;
      if (!accs.length) return { accounts: accs, account: null, statements: [], lines: [], books: [] };
      /* which account opens first: the one whose statement he imported last, so the page comes up on
         the work he was doing, not on whichever account happens to sort first. */
      if (S.acc) return openAccount(accs);
      return q(api().from('recon_statements').select('account_id,created_at').order('created_at', { ascending: false }).limit(1)).then(function (r) {
        var last = (r.data || [])[0];
        var fallback = accs.filter(function (a) { return a.pot; })[0] || accs[0];
        S.acc = (last && accs.some(function (a) { return a.id === last.account_id; })) ? last.account_id : fallback.id;
        return openAccount(accs);
      }).catch(function () {
        S.acc = (accs.filter(function (a) { return a.pot; })[0] || accs[0]).id;
        return openAccount(accs);
      });
    });
  }
  function openAccount(accs) {
    var acc = accs.filter(function (a) { return a.id === S.acc; })[0];
    if (!acc) return { accounts: accs, account: null, statements: [], lines: [], books: [] };
    var p = { accounts: accs, account: acc, statements: [], statement: null, lines: [], books: [], ignores: [], counts: [] };
    return loadStatement(acc.id).then(function (stmts) {
      p.statements = stmts;
      var st = S.stmtId ? stmts.filter(function (s) { return s.id === S.stmtId; })[0] : stmts[0];
      var from = st ? st.period_from : (S.from || monthStart());
      var to = st ? st.period_to : (S.to || today());
      p.period = { from: from, to: to };
      p.statement = st || null;
      return Promise.all([
        st ? loadLines(st.id) : Promise.resolve([]),
        loadBalance(acc.id, addDays(from, -1)),
        loadBalance(acc.id, to),
        loadIgnores(acc.id),
        loadCounts(acc.id),
        loadBooks(acc.id, from, to),
        st ? loadBooks(acc.id, addDays(from, -15), addDays(from, -1)) : Promise.resolve([])
      ]).then(function (r) {
        p.lines = r[0]; p.booksOpen = r[1]; p.booksEnd = r[2]; p.ignores = r[3]; p.counts = r[4]; p.books = r[5]; p.hintBooks = r[6];
        p.comp = compute(p);
        p.bal = balancePart(p, p.comp);
        if (!p.counts.length) return p;
        return loadBalance(acc.id, p.counts[0].count_date).then(function (v) { p.countBooks = v; return p; });
      });
    });
  }
  function paint() {
    var box = document.getElementById('rcBody');
    if (!box) return Promise.resolve();
    return load().then(function (d) {
      S.data = d;
      if (!S.acc && d.account) S.acc = d.account.id;
      /* the account list arrives with the first read, so the header is drawn again once it is
         here: the picker and the rules then belong to the account actually open */
      var root = document.getElementById('rcRoot');
      if (root && S.shellAcc !== S.acc) { root.innerHTML = shell(); S.shellAcc = S.acc; box = document.getElementById('rcBody'); }
      if (!box) return;
      box.innerHTML = body(d);
    }).catch(function (e) {
      box.innerHTML = card('<p class="rc-badc">' + esc(t('err') + (e && e.message ? e.message : e)) + '</p>');
    });
  }
  function wire() { return paint(); }

  /* ------------------------------------------------------------------ files */
  function readAsText(f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result || '')); }; r.onerror = function () { rej(new Error('read failed')); }; r.readAsText(f, 'UTF-8'); }); }
  function readAsBuf(f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(new Error('read failed')); }; r.readAsArrayBuffer(f); }); }

  function handleFile(f) {
    if (!f) return;
    var nm = String(f.name || '').toLowerCase();
    var kind = /\.pdf$/.test(nm) ? 'pdf' : (/\.xlsx?$/.test(nm) ? 'xlsx' : 'csv');
    var pv = { name: f.name, kind: kind, rows: [], map: {}, headerRow: [], headerIdx: -1, lines: [], notes: [], monthFirst: false, dir: 'auto', totals: {} };
    S.preview = pv;
    renderPreview();
    var finish = function (rows) {
      pv.rows = rows || [];
      if (!pv.rows.length) { pv.error = t('imp_none_read'); renderPreview(); return; }
      pv.headerIdx = findHeader(pv.rows);
      if (pv.headerIdx >= 0) { pv.headerRow = pv.rows[pv.headerIdx]; pv.map = mapFromHeader(pv.headerRow); }
      else { pv.headerRow = (pv.rows[0] || []).map(function (_, i) { return 'col ' + (i + 1); }); pv.map = mapFromData(pv.rows, pv.monthFirst); }
      rebuildPreview();
    };
    var fail = function (e) { pv.error = t('file_err') + (e && e.message ? e.message : e); renderPreview(); };

    if (kind === 'csv') {
      readAsText(f).then(function (txt) {
        var d = guessDelim(txt);
        finish(parseDelimited(txt, d));
      }).catch(fail);
      return;
    }
    if (kind === 'xlsx') {
      var loader = window.TGXLSX;
      var lp = loader ? loader() : Promise.reject(new Error(t('xlsx_err')));
      lp.then(function (XLSX) {
        return readAsBuf(f).then(function (buf) {
          var wb = XLSX.read(new Uint8Array(buf), { type: 'array', cellDates: false });
          var sh = wb.SheetNames[0];
          var rows = XLSX.utils.sheet_to_json(wb.Sheets[sh], { header: 1, raw: false, defval: '', blankrows: false });
          return rows.map(function (r) { return (r || []).map(function (c) { return c == null ? '' : c; }); });
        });
      }).then(finish).catch(fail);
      return;
    }
    /* pdf */
    readAsBuf(f).then(function (buf) {
      return loadPdf().then(function (lib) {
        return pdfRows(lib, buf).then(function (rows) {
          var out = [], notes = [];
          rows.forEach(function (r) {
            var pl = parsePdfLine(r[0], pv.monthFirst);
            if (pl) out.push([pl.entry_date, pl.description, pl.amount, pl.balance == null ? '' : pl.balance]);
            else if (String(r[0] || '').trim()) notes.push(String(r[0]).trim().slice(0, 90));
          });
          if (!out.length) { pv.error = t('imp_none_read'); renderPreview(); return; }
          pv.headerRow = ['Date', 'Description', 'Amount', 'Balance'];
          pv.headerIdx = -1;
          pv.map = { date: 0, desc: 1, amount: 2, balance: 3 };
          pv.pdfNotes = notes.slice(0, 6);
          finish(out);
        });
      });
    }).catch(fail);
  }
  function rebuildPreview() {
    var p = S.preview;
    if (!p) return;
    var dataRows = p.headerIdx >= 0 ? p.rows.slice(p.headerIdx + 1) : p.rows;
    var res = buildLines(dataRows, p.map, { monthFirst: p.monthFirst, dir: p.dir });
    p.lines = res.lines;
    p.totals = totals(res.lines);
    p.notes = (res.notes || []).slice();
    if (p.pdfNotes && p.pdfNotes.length) p.notes.push('Lines I read but could not use: ' + p.pdfNotes.join(' · '));
    p.needCols = (p.map.date == null) || (p.map.amount == null && p.map.debit == null && p.map.credit == null);
    if (!res.lines.length) p.error = p.needCols ? null : t('imp_none_read');
    else p.error = null;
    if (p.needCols && !p.error) p.notes.push(p.map.date == null ? t('imp_need_date') : t('imp_need_amount'));
    renderPreview();
  }
  function renderPreview() {
    var box = document.getElementById('rcPreview');
    if (!box) return;
    box.innerHTML = S.preview ? previewHtml(S.preview) : '';
  }
  function confirmImport() {
    var p = S.preview;
    if (!p || !p.lines || !p.lines.length) return;
    if (p.lines.length > 5000) { alert(t('big')); return; }
    var from = p.lines[0].entry_date, to = p.lines[p.lines.length - 1].entry_date;
    var head = {
      account_id: S.acc, source_name: p.name, source_kind: p.kind, period_from: from, period_to: to,
      opening: p.totals.opening, closing: p.totals.closing, line_count: p.lines.length,
      note: (p.notes || []).join(' · ').slice(0, 2000) || null
    };
    var api0 = api();
    q(api0.from('recon_statements').insert(head).select().single()).then(function (r) {
      var id = r.data.id;
      var rows = p.lines.map(function (l, i) {
        return { statement_id: id, account_id: S.acc, line_no: i + 1, entry_date: l.entry_date, description: (l.description || '').slice(0, 500), reference: (l.reference || '').slice(0, 200), debit: l.debit, credit: l.credit, amount: l.amount, balance: l.balance };
      });
      var batches = [];
      for (var i = 0; i < rows.length; i += 400) batches.push(rows.slice(i, i + 400));
      return batches.reduce(function (chain, b) {
        return chain.then(function () { return q(api0.from('recon_lines').insert(b)); });
      }, Promise.resolve()).then(function () { return id; });
    }).then(function (id) {
      S.preview = null; S.stmtId = id; S.flash = t('imp_done');
      return paint();
    }).catch(function (e) { alert(t('err') + (e && e.message ? e.message : e)); });
  }

  /* ------------------------------------------------------------------ actions */
  function findLine(id) {
    var d = S.data; if (!d || !d.comp || !d.comp.all) return null;
    return d.comp.all.filter(function (l) { return String(l.id) === String(id); })[0] || null;
  }
  function findBook(jid) {
    var d = S.data; if (!d) return null;
    return (d.books || []).filter(function (b) { return String(b.journal_id) === String(jid); })[0] || null;
  }
  function val(id) { var e = document.getElementById(id); return e ? e.value : ''; }

  function doPost(lineId, diffJournalId) {
    var sl = findLine(lineId); if (!sl) return;
    var kind = val('rcKind'), counter = val('rcCounter'), memo = val('rcMemo');
    var amt = Math.abs(num0(val('rcAmt')));
    if (!amt) { alert(t('a_post_amount')); return; }
    var accCode = S.data.account.code;
    var p;
    if (kind === 'transfer') {
      var from = sl.amount < 0 ? accCode : counter, to = sl.amount < 0 ? counter : accCode;
      if (from === to) { alert(t('a_post_counter')); return; }
      p = q(api().rpc('book_post_transfer', { p_date: sl.entry_date, p_from: from, p_to: to, p_amount: amt, p_memo: memo || null }));
    } else {
      var lines = sl.amount < 0
        ? [{ account: counter, debit: amt, credit: 0, memo: memo }, { account: accCode, debit: 0, credit: amt, memo: memo }]
        : [{ account: accCode, debit: amt, credit: 0, memo: memo }, { account: counter, debit: 0, credit: amt, memo: memo }];
      p = q(api().rpc('book_post_manual', { p_date: sl.entry_date, p_memo: memo || sl.description || '', p_lines: lines }));
    }
    p.then(function (r) {
      var jid = r.data;
      if (diffJournalId) {
        /* the difference is now its own entry in the books. It is not a bank transaction, so it is
           accepted on this page with that reason; the statement line is matched to the entry he meant. */
        return q(api().from('recon_ignores').upsert({ account_id: S.acc, journal_id: jid, note: 'difference posted from reconciliation' }, { onConflict: 'account_id,journal_id' }))
          .then(function () {
            return q(api().from('recon_lines').update({ status: 'matched', match_journal: Number(diffJournalId), match_kind: 'manual', posted_journal: jid, note: 'difference of ' + fm(amt) + ' posted as entry #' + jid }).eq('id', sl.id));
          });
      }
      return q(api().from('recon_lines').update({ status: 'matched', match_journal: jid, match_kind: 'manual', posted_journal: jid }).eq('id', sl.id));
    }).then(function () {
      S.post = null; S.flash = t('a_posted'); return paint();
    }).catch(function (e) { alert(t('err') + (e && e.message ? e.message : e)); });
  }
  function doReverse(jid) {
    var rb = findBook(jid);
    var msg = t('a_rev_q') + (rb ? '\n\n' + eg(rb.amount) + ' · ' + dmy(rb.entry_date) + ' · ' + bookDesc(rb) : '');
    if (!confirm(msg)) return;
    q(api().rpc('book_reverse', { p_journal: Number(jid), p_memo: null })).then(function (r) {
      var rev = r.data;
      return q(api().from('recon_ignores').upsert([
        { account_id: S.acc, journal_id: Number(jid), note: 'reversed as a duplicate from reconciliation' },
        { account_id: S.acc, journal_id: Number(rev), note: 'reversal of the duplicate above' }
      ], { onConflict: 'account_id,journal_id' }));
    }).then(function () { S.flash = t('a_reversed'); return paint(); })
      .catch(function (e) { alert(t('err') + (e && e.message ? e.message : e)); });
  }

  function onClick(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-rc]') : null;
    if (!el || !el.closest || !el.closest('#rcRoot')) return;
    var v = el.getAttribute('data-rc');
    if (el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
    if (v === 'lang') {
      try { localStorage.setItem('tg_recon_lang', ar() ? 'en' : 'ar'); } catch (e2) {}
      var root = document.getElementById('rcRoot');
      if (root) { root.setAttribute('dir', ar() ? 'rtl' : 'ltr'); root.innerHTML = shell(); }
      paint(); return;
    }
    if (v === 'rules') { saveRules(); return; }
    if (v === 'panelclose') { S.post = null; S.matchFor = null; S.reason = null; paint(); return; }
    if (v.indexOf('openstmt:') === 0) { S.stmtId = Number(v.slice(9)); paint(); return; }
    if (v.indexOf('delstmt:') === 0) { delStatement(Number(v.slice(8))); return; }
    if (v === 'cancelimp') { S.preview = null; renderPreview(); return; }
    if (v === 'confirmimp') { confirmImport(); return; }
    if (v.indexOf('post:') === 0) { S.post = { lineId: Number(v.slice(5)) }; S.matchFor = null; S.reason = null; paint(); return; }
    if (v.indexOf('postdiff:') === 0) {
      var a = v.slice(9).split(':');
      var sl = findLine(a[0]), b = findBook(a[1]);
      if (sl && b) { var diff = Math.round((sl.amount - b.amount) * 100) / 100; S.post = { lineId: Number(a[0]), diff: true, diffAmount: diff, journalId: Number(a[1]) }; S.matchFor = null; S.reason = null; paint(); }
      return;
    }
    if (v.indexOf('postgo:') === 0) {
      var parts = v.slice(7).split(':');
      doPost(parts[0], parts[1]); return;
    }
    if (v.indexOf('matchfor:') === 0) { S.matchFor = Number(v.slice(9)); S.search = ''; S.post = null; S.reason = null; paint(); return; }
    if (v.indexOf('pick:') === 0) {
      var pp = v.slice(5).split(':');
      q(api().from('recon_lines').update({ status: 'matched', match_journal: Number(pp[1]), match_kind: 'manual' }).eq('id', Number(pp[0])))
        .then(function () { S.matchFor = null; S.flash = t('a_matched'); return paint(); })
        .catch(function (e2) { alert(t('err') + (e2 && e2.message ? e2.message : e2)); });
      return;
    }
    if (v.indexOf('reject:') === 0) {
      q(api().from('recon_lines').update({ status: 'open', match_journal: null, match_kind: null }).eq('id', Number(v.slice(7))))
        .then(function () { return paint(); }).catch(function (e2) { alert(t('err') + (e2 && e2.message ? e2.message : e2)); });
      return;
    }
    if (v.indexOf('reason:') === 0) { S.reason = { type: 'stmt', id: Number(v.slice(7)) }; S.post = null; S.matchFor = null; paint(); return; }
    if (v.indexOf('breason:') === 0) { S.reason = { type: 'books', id: Number(v.slice(8)) }; S.post = null; S.matchFor = null; paint(); return; }
    if (v.indexOf('ignorego:') === 0) {
      var note = val('rcWhy') || '';
      q(api().from('recon_lines').update({ status: 'ignored', note: note, match_journal: null, match_kind: null }).eq('id', Number(v.slice(9))))
        .then(function () { S.reason = null; S.flash = t('a_ignored'); return paint(); })
        .catch(function (e2) { alert(t('err') + (e2 && e2.message ? e2.message : e2)); });
      return;
    }
    if (v.indexOf('bignorego:') === 0) {
      var n2 = val('rcWhy') || '';
      q(api().from('recon_ignores').upsert({ account_id: S.acc, journal_id: Number(v.slice(10)), note: n2 }, { onConflict: 'account_id,journal_id' }))
        .then(function () { S.reason = null; S.flash = t('a_ignored'); return paint(); })
        .catch(function (e2) { alert(t('err') + (e2 && e2.message ? e2.message : e2)); });
      return;
    }
    if (v.indexOf('unignore:') === 0) {
      q(api().from('recon_lines').update({ status: 'open', note: null }).eq('id', Number(v.slice(9))))
        .then(function () { return paint(); }).catch(function (e2) { alert(t('err') + (e2 && e2.message ? e2.message : e2)); });
      return;
    }
    if (v.indexOf('bunignore:') === 0) {
      q(api().from('recon_ignores').delete().eq('account_id', S.acc).eq('journal_id', Number(v.slice(10))))
        .then(function () { return paint(); }).catch(function (e2) { alert(t('err') + (e2 && e2.message ? e2.message : e2)); });
      return;
    }
    if (v.indexOf('reverse:') === 0) { doReverse(v.slice(8)); return; }
    if (v === 'countsave') { saveCount(); return; }
    if (v.indexOf('countdel:') === 0) {
      q(api().from('recon_counts').delete().eq('id', Number(v.slice(9))))
        .then(function () { return paint(); }).catch(function (e2) { alert(t('err') + (e2 && e2.message ? e2.message : e2)); });
      return;
    }
  }
  function saveRules() {
    var w = num0(val('rcWin')), to = num0(val('rcTol'));
    q(api().from('book_accounts').update({ recon_window_days: Math.max(0, Math.min(60, Math.round(w))), recon_tolerance: Math.max(0, Math.min(1000, to)) }).eq('id', S.acc))
      .then(function () {
        var m = document.getElementById('rcRulesMsg');
        if (m) { m.textContent = t('rules_saved'); m.className = 'rc-hint rc-good'; }
        return paint();
      }).catch(function (e) { alert(t('err') + (e && e.message ? e.message : e)); });
  }
  function delStatement(id) {
    if (!confirm(t('imp_del_q'))) return;
    q(api().from('recon_statements').delete().eq('id', id)).then(function () {
      if (S.stmtId === id) S.stmtId = null;
      return paint();
    }).catch(function (e) { alert(t('err') + (e && e.message ? e.message : e)); });
  }
  function saveCount() {
    var d = val('rcCountDate'), a = num0(val('rcCountAmt')), n = val('rcCountNote');
    if (!d) { alert(t('c_date')); return; }
    if (val('rcCountAmt') === '') { alert(t('c_amount')); return; }
    q(api().from('recon_counts').insert({ account_id: S.acc, count_date: d, counted: a, note: n || null }))
      .then(function () { S.flash = t('c_saved'); return paint(); })
      .catch(function (e) { alert(t('err') + (e && e.message ? e.message : e)); });
  }

  /* ------------------------------------------------------------------ listeners, once */
  document.addEventListener('click', onClick);
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.closest || !el.closest('#rcRoot')) return;
    if (el.id === 'rcAcc') { S.acc = Number(el.value); S.stmtId = null; S.preview = null; S.post = null; S.reason = null; S.matchFor = null; paint(); return; }
    if (el.id === 'rcFile') { handleFile(el.files && el.files[0]); return; }
    if (el.id === 'rcKind' && S.post) { S.post.kind = el.value; S.post.counter = null; paint(); return; }
    var a = el.getAttribute && el.getAttribute('data-rc');
    if (!a) return;
    if (a.indexOf('col:') === 0) {
      var key = a.slice(4), v = el.value;
      if (v === '') delete S.preview.map[key]; else S.preview.map[key] = Number(v);
      /* a debit/credit pair and a single amount column are alternatives: choosing one clears the other */
      if (key === 'debit' || key === 'credit') delete S.preview.map.amount;
      if (key === 'amount') { delete S.preview.map.debit; delete S.preview.map.credit; }
      rebuildPreview(); return;
    }
    if (a.indexOf('opt:') === 0) {
      var k = a.slice(4);
      if (k === 'monthFirst') S.preview.monthFirst = el.value === '1'; else S.preview.dir = el.value;
      rebuildPreview(); return;
    }
  });
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el || el.id !== 'rcSearch' || !S.data) return;
    S.search = el.value;
    var sl = S.matchFor ? findLine(S.matchFor) : null;
    var box = document.getElementById('rcCands');
    if (!box || !sl) return;
    var qq = (S.search || '').toLowerCase();
    var cands = (S.data.books || []).filter(function (b) {
      if (b.ignored) return false;
      if (!qq) return true;
      return (b.memo + ' ' + b.partner + ' ' + b.source + ' ' + b.entry_date + ' ' + b.amount).toLowerCase().indexOf(qq) >= 0;
    }).slice(0, 12);
    box.innerHTML = cands.length ? cands.map(function (b) {
      return '<div class="rc-cand"><span>' + esc(dmy(b.entry_date)) + ' · ' + esc(bookDesc(b)) + (bookPartner(b) ? ' · ' + esc(bookPartner(b)) : '') + '</span>' +
        '<span style="white-space:nowrap">' + eg(b.amount) + ' <button class="b" data-rc="pick:' + sl.id + ':' + b.journal_id + '">' + t('a_pick') + '</button></span></div>';
    }).join('') : '<p class="rc-hint">' + t('a_none') + '</p>';
  });

  return {
    render: render, wire: wire,
    _test: {
      toNum: toNum, toDate: toDate, parseDelimited: parseDelimited, guessDelim: guessDelim,
      findHeader: findHeader, mapFromHeader: mapFromHeader, mapFromData: mapFromData,
      buildLines: buildLines, totals: totals, parsePdfLine: parsePdfLine, compute: compute, sim: sim, handleFile: handleFile, paint: paint
    }
  };
})();
