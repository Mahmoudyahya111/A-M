/* TELEGANT - the plain words themselves, one line each, English and Arabic.
   Keyed to the label keys in tg-books.js and tg-payroll.js. Keep every line to one
   sentence: it has to stay readable on a phone without pushing the field away. */
(function () {
  var P = {
    name_en: ['His name as it prints on the payslip and the invoice.', 'اسمه كما يُطبع على القسيمة والفاتورة.'],
    name_ar: ['The same name in Arabic, if you want the Arabic copy to show it.', 'الاسم نفسه بالعربي إن أردت ظهوره في النسخة العربية.'],
    basis: ['A month, a piece, a delivery or a day. It decides what the rate below means.', 'شهر أو قطعة أو توصيل أو يوم، وهي تحدد معنى القيمة بالأسفل.'],
    rate: ['What one month, one piece, one delivery or one day pays, before any deduction.', 'ما يُدفع عن شهر أو قطعة أو توصيل أو يوم، قبل أي خصم.'],
    method: ['Where the money leaves from when you mark the month paid. It prints on the payslip.', 'من أين يخرج المال عند تسجيل الصرف، وتُطبع على القسيمة.'],
    start: ['The first day he worked. A month only picks up people who were there in it.', 'أول يوم عمل فيه. والشهر يأخذ فقط من كان موجوداً فيه.'],
    end: ['The last day, if he has left. Leave it empty while he still works here.', 'آخر يوم إن كان قد ترك العمل، واتركه فارغاً ما دام يعمل.'],
    insured: ['Tick only if he is registered. Then the payslip takes 11% from him and 18.75% from you.', 'علّمها فقط إن كان مسجّلاً، فتُخصم ١١٪ منه و١٨٫٧٥٪ منك.'],
    si_wage: ['The wage insurance is worked out on, which is not always the real pay. Empty stops the month with the reason.', 'الأجر الذي تُحسب عليه التأمينات، وليس دائماً الأجر الحقيقي. وتركه فارغاً يوقف الشهر بسببه.'],
    taxed: ['Tick only if he is registered for salary tax. Unticked, the gross is what he takes home.', 'علّمها فقط إن كان مسجّلاً في ضريبة المرتب، وبدونها يكون الإجمالي هو ما يقبضه.'],
    role: ['What he does, in your words. It prints on the invoice and groups the month, and it changes no permissions.', 'ما يعمله بكلماتك، تُطبع على الفاتورة وتجمّع الشهر، ولا تغيّر أي صلاحيات.'],
    month: ['The month this run covers. One month is one run.', 'الشهر الذي يغطيه التنفيذ، فكل شهر تنفيذ واحد.'],
    person: ['Who is paid.', 'من يُدفع له.'],
    count: ['How many pieces, deliveries or days this month. A monthly salary stays at 1.', 'عدد القطع أو التوصيلات أو الأيام هذا الشهر، والراتب الشهري يبقى ١.'],
    gross: ['Gross = rate × count. The pay before anything is taken off.', 'الإجمالي = القيمة × العدد، وهو الأجر قبل أي خصم.'],
    si_ee: ['Worker insurance = insured wage × 11%, taken from him.', 'تأمينات العامل = الأجر التأميني × ١١٪، تُخصم منه.'],
    si_er: ['Company insurance = insured wage × 18.75%, paid by you on top of his pay.', 'تأمينات الشركة = الأجر التأميني × ١٨٫٧٥٪، تدفعها أنت فوق أجره.'],
    ptax: ['Salary tax on the yearly bands, held from this month. It is payroll tax, not VAT.', 'ضريبة المرتب على الشرائح السنوية، تُحجز من هذا الشهر، وهي ضريبة مرتبات لا قيمة مضافة.'],
    advance: ['An advance he already took, taken back from this month.', 'سلفة أخذها بالفعل، تُخصم من هذا الشهر.'],
    other: ['Any other deduction, with the reason typed beside it.', 'أي خصم آخر مع كتابة سببه بجانبه.'],
    net: ['Net = gross − insurance − tax − advance − other. This is what he is handed.', 'الصافي = الإجمالي − التأمينات − الضريبة − السلفة − الخصم الآخر، وهو ما يُسلَّم له.'],
    note: ['Why the deduction was made. It prints on the payslip.', 'سبب الخصم، ويُطبع على القسيمة.'],
    save: ['Saves this line. Nothing reaches the books until the whole month is approved.', 'يحفظ هذا السطر، ولا شيء يصل الدفاتر حتى يُعتمد الشهر كله.'],
    add_person: ['Opens a blank form for someone new. Nothing is saved until you press Save.', 'يفتح نموذجاً فارغاً لشخص جديد، ولا شيء يُحفظ حتى تضغط حفظ.'],
    edit: ['Opens this person to change his details.', 'يفتح هذا الشخص لتعديل بياناته.'],
    cancel: ['Closes the form and saves nothing.', 'يغلق النموذج ولا يحفظ شيئاً.'],
    build: ['Fills this month from the people who were working in it, at their own rates.', 'يملأ الشهر من كان يعمل فيه بأجورهم.'],
    rebuild: ['Rebuilds the month and picks up anyone you added or changed since.', 'يعيد تجهيز الشهر ويأخذ أي شخص أضفته أو عدّلته بعده.'],
    approve: ['Freezes the month and posts the wage cost to the books. It sends nothing to anyone.', 'يقفل الشهر ويسجّل تكلفة المرتبات في الدفاتر، ولا يرسل شيئاً لأي أحد.'],
    pay: ['Records that the money left, and clears each net from the pot he is paid from.', 'يسجّل خروج المال، ويخصم كل صافي من الخزنة التي يُدفع منها.'],
    payslip: ['This person\'s payslip for the month, as it was issued. Download or print it.', 'قسيمة راتب هذا الشخص عن الشهر كما صدرت، نزّلها أو اطبعها.'],
    summary: ['One sheet with every person in the month, for your own records.', 'كشف واحد بكل أشخاص الشهر لسجلاتك.'],
    reverse: ['Undoes this month in the books so it can be run again. The record that it happened stays.', 'يعكس الشهر في الدفاتر ليُعاد تنفيذه، ويبقى أثر أنه حدث.'],
    invoice: ['This person\'s invoice for the month, to download, print or send to them.', 'فاتورة هذا الشخص عن الشهر، لتنزيلها أو طباعتها أو إرسالها له.'],
    del: ['Deletes this person. If he has been paid he is archived instead, so his months stay in the books.', 'يحذف هذا الشخص، وإن كان قد دُفع له يُؤرشف فتبقى شهوره في الدفاتر.'],
    restore: ['Brings an archived person back onto the list.', 'يعيد شخصاً مؤرشفاً إلى القائمة.'],
    erase: ['Removes the person and his lines for good. What is already in the books stays.', 'يحذف الشخص وسطوره نهائياً، وما هو مسجّل في الدفاتر يبقى.'],
    status_draft: ['Draft: still changeable, nothing is in the books, and no invoice exists yet.', 'مسودة: قابلة للتغيير، ولا شيء في الدفاتر ولا فاتورة بعد.'],
    status_approved: ['Approved: frozen and posted to the books, and the invoices can be downloaded.', 'معتمد: مقفل ومسجّل في الدفاتر، ويمكن تنزيل الفواتير.'],
    status_paid: ['Paid: the money has left and each net is cleared from its pot.', 'مصروف: خرج المال وخُصم كل صافي من خزنته.'],
    status_reversed: ['Reversed: undone in the books and open to be run again.', 'معكوس: أُلغي في الدفاتر ويمكن تنفيذه مرة أخرى.'],
    by_role: ['The same month added up by what people do, so you can see what each part of the work costs.', 'الشهر نفسه مجموعاً حسب العمل، لترى تكلفة كل جزء منه.'],
    total: ['The sum of the rows above.', 'مجموع السطور بالأعلى.'],
    invoices_btn: ['Opens the month so you can download each person\'s invoice.', 'يفتح الشهر لتنزيل فاتورة كل شخص.'],
    clear_btn: ['Deletes every person, month, line and wage entry. It never deletes an owner account.', 'يحذف كل شخص وشهر وسطر وقيد مرتبات، ولا يحذف حساب مالك أبداً.'],
    eff_from: ['The date this set of law figures started. A past month uses the set that was in force then.', 'تاريخ سريان هذه المجموعة من أرقام القانون، والشهر السابق يستخدم السارية وقتها.'],
    si_band: ['The insured wage range that the 11% and 18.75% are worked out inside.', 'نطاق الأجر التأميني الذي تُحسب داخله ١١٪ و١٨٫٧٥٪.'],
    exemption: ['The part of a year\'s pay that carries no tax.', 'الجزء من أجر السنة الذي لا ضريبة عليه.'],
    bands: ['Each slice of yearly pay, and the rate it is taxed at.', 'كل شريحة من أجر السنة ونسبتها.'],
    paid_on: ['The day the money actually left.', 'اليوم الذي خرج فيه المال فعلاً.'],
    period_lbl: ['The month this document covers.', 'الشهر الذي يخصه هذا المستند.'],
    active: ['Still on the payroll. Someone archived shows as archived.', 'ما زال على المرتبات، والمؤرشف يظهر كمؤرشف.'],
    no_role: ['No role set, so the invoice cannot group him. Add one above.', 'لا دور له، فلا يمكن تجميعه في الفاتورة، أضف دوراً بالأعلى.']
  };

  var PC = {
    'People': 'Everyone you pay, one row each, and the form to add someone or change them.',
    'This month': 'Build one month, check each person\'s line, then approve it into the books.',
    'Past months': 'Every month you have run, with its status, totals and the way into its invoices.',
    'Add a person': 'One person, one form. Anything you leave out holds that person back with the reason instead of paying a guess.',
    'The figures the payroll uses': 'The law\'s own figures, each with the date it started. You cannot change them here, and a past month always uses the set that was in force then.'
  };

  var B = {
    from: ['The first day included in every figure on this screen.', 'أول يوم يدخل في كل رقم على هذه الشاشة.'],
    to: ['The last day included.', 'آخر يوم يدخل.'],
    show: ['Redraws everything below for these two dates.', 'يعيد رسم كل ما بالأسماء لهذين التاريخين.'],
    post_all: ['Puts every waiting purchase, delivered order and refund into the journal, once each.', 'يسجّل كل مشترى وطلب مُسلَّم واسترداد منتظر في الدفتر، مرة واحدة لكل واحد.'],
    account: ['One line of the books: where this money is kept, such as cash or stock.', 'سطر من الدفاتر: أين يُحفظ هذا المال، مثل النقدية أو المخزون.'],
    debit: ['Money in on this account. Bookkeepers call this side the debit.', 'مال يدخل على هذا البند، ويسميه المحاسب المدين.'],
    credit: ['Money out of this account. Bookkeepers call this side the credit.', 'مال يخرج من هذا البند، ويسميه المحاسب الدائن.'],
    balance: ['What is left on this account: money in minus money out, to the end date.', 'ما تبقّى على هذا البند: الداخل ناقص الخارج حتى تاريخ النهاية.'],
    type: ['What the document was: a purchase, an expense, a delivered order or a refund.', 'نوع المستند: مشترى أو مصروف أو طلب مُسلَّم أو استرداد.'],
    date: ['The date on the document itself, not the day it was typed in.', 'تاريخ المستند نفسه، لا يوم كتابته.'],
    memo: ['What the entry is for, in plain words.', 'الغرض من القيد بكلمات واضحة.'],
    amount: ['The money on this line.', 'المال في هذا السطر.'],
    income: ['Everything sold between these dates, before any cost.', 'كل ما بيع بين هذين التاريخين قبل أي تكلفة.'],
    cogs: ['What the goods that actually sold had cost you. Stock still on the shelf is not here.', 'تكلفة البضاعة التي بيعت فعلاً، والبضاعة الباقية ليست هنا.'],
    gross: ['Gross profit = income − cost of goods sold.', 'الربح الإجمالي = الإيرادات − تكلفة المبيعات.'],
    wages: ['Payroll months approved in these dates, including the company\'s insurance share.', 'شهور المرتبات المعتمدة في هذه الفترة، مع حصة الشركة في التأمينات.'],
    si_er: ['The company\'s share of social insurance on the approved payroll.', 'حصة الشركة في التأمينات على المرتبات المعتمدة.'],
    expenses: ['Rent, delivery, wages paid outside payroll, and anything else typed as an expense.', 'الإيجار والتوصيل ومرتبات مدفوعة خارج المرتبات وأي مصروف آخر.'],
    net: ['Net profit = gross profit − wages − expenses.', 'صافي الربح = الربح الإجمالي − الرواتب − المصاريف.'],
    assets: ['What the shop owns: cash in each pot, stock, and what customers still owe.', 'ما تملكه الورشة: نقد في كل خزنة، ومخزون، وما على العملاء.'],
    liabilities: ['What the shop owes: suppliers, VAT due, and advances taken.', 'ما على الورشة: موردون، وضريبة مستحقة، وسلف مأخوذة.'],
    equity: ['What is left for you = assets − liabilities.', 'ما يبقى لك = الأصول − الالتزامات.'],
    profit_to_date: ['Everything earned since the books started, not only this period.', 'كل ما كُسب منذ بداية الدفاتر، لا هذه الفترة فقط.'],
    total: ['The sum of the rows above.', 'مجموع السطور بالأعلى.'],
    difference: ['Assets − liabilities − equity. Zero means the books agree with themselves.', 'الأصول − الالتزامات − حقوق الملكية. والصفر يعني أن الدفاتر متوافقة مع نفسها.'],
    posted: ['Already in the journal, so it will not post a second time.', 'مسجّل في الدفتر بالفعل، فلن يُسجَّل مرتين.'],
    waiting_ledger: ['Purchases and expenses you typed that are not in the books yet. Press the button above to post them.', 'مشتريات ومصاريف كتبتها ولم تدخل الدفاتر بعد. اضغط الزر بالأعلى لتسجيلها.'],
    waiting_orders: ['Orders delivered but not yet in the books. Each one posts its sale and the cost of the goods in it.', 'طلبات سُلّمت ولم تدخل الدفاتر. كل طلب يسجّل بيعه وتكلفة بضاعته.'],
    waiting_refunds: ['Money returned to customers that is not in the books yet.', 'مبالغ رُدّت للعملاء ولم تدخل الدفاتر بعد.'],
    issues: ['Lines the books refused, with the reason in words. Nothing is guessed to make them fit.', 'سطور رفضتها الدفاتر مع السبب بكلمات. ولا شيء يُخمَّن لتمريرها.']
  };

  var BC = {
    'Waiting to post': 'What the store has recorded but the books do not hold yet, and what was held back with a reason.',
    'Trial balance': 'Every account with its debit, credit and balance. The two sides must be equal or an entry did not balance.',
    'Profit and loss': 'What you earned and what it cost over these dates, ending in net profit.',
    'Balance sheet': 'What the shop owns against what it owes on one day, and the difference named out loud.',
    'Account': 'One account, line by line, with the running balance after each entry.',
    'VAT': 'Output tax on sales against input tax on purchases, and what is left to pay or claim.',
    'Agrees with the report': 'The Business report beside the books for the same dates, with every difference named.',
    'Manual entry': 'Type an entry yourself: a date, what it is for, and lines that balance.',
    'Months': 'Each month closed or open. A closed month refuses new entries until it is reopened.'
  };

  /* The longer form of a line, shown under the short one inside the same tap. The short
     line is what he reads; this is there for the day he wants the whole rule. */
  var LONG = {
    debit: ['Every entry has two sides. Debit is the left one: it adds to what you own or spend, and reduces what you owe or earn.',
            'كل قيد له جانبان. المدين هو الأيسر: يزيد ما تملكه أو تصرفه، وينقص ما عليك أو تكسبه.'],
    credit: ['Credit is the right side: it adds to what you owe or earn, and reduces what you own or spend.',
             'الدائن هو الجانب الأيمن: يزيد ما عليك أو تكسبه، وينقص ما تملكه أو تصرفه.']
  };

  /* Cell-level marks. Only for a cell whose value means something its neighbours do not: a status,
     a dash, a figure that is not what the column's rule would give. A mark on every row saying the
     same thing is noise, so anything a whole column shares stays on the column. */
  var CELLS = {
    payroll: {
      'Draft': 'This month is not final yet. You can still change it, nothing is in the books, and no invoice exists.',
      'مسودة': 'هذا الشهر ليس نهائياً بعد. يمكنك تغييره، ولا شيء في الدفاتر، ولا فاتورة بعد.',
      'Approved and in the books': 'This month is closed and its wage cost is in the books. It cannot be edited; a correction is a reversal and a new month.',
      'معتمد ومسجّل': 'هذا الشهر مقفل وتكلفة مرتباته في الدفاتر. لا يمكن تعديله؛ التصحيح يكون بعكس الشهر وتنفيذ شهر جديد.',
      'Paid': 'The money has left and each person\u2019s net was cleared from the pot they are paid from.',
      'مصروف': 'خرج المال وخُصم صافي كل شخص من الخزنة التي يُدفع منها.',
      'Reversed': 'This month was undone in the books. It stays on the list as a record, and the month can be run again.',
      'معكوس': 'أُلغي هذا الشهر في الدفاتر. ويبقى في القائمة كسجل، ويمكن تنفيذ الشهر مرة أخرى.',
      '\u2014': 'Nothing to count here: a monthly salary has no number of pieces, days or deliveries.',
      '\u2013': 'Nothing to count here: a monthly salary has no number of pieces, days or deliveries.'
    },
    books: {
      '0.00': 'Nothing has moved on this line in the dates you chose. It is a real zero, not a missing figure.',
      '\u2014': 'Nothing to show on this line for these dates.'
    }
  };


  /* One line for a column heading, wherever that heading appears. The dictionary above keys a
     line to the tab's own labels; this keys it to the words the table actually prints, so the
     same mark appears beside every column of every table, including the ones built from a raw
     string. A column not named here still gets its mark from the tab's own line. */
  var HDR = {
    'Account': ['Which account the money sat in or moved to: cash, a bank, InstaPay, or a person.', 'الحساب الذي فيه المال أو انتقل إليه: نقدية أو بنك أو إنستاباي أو شخص.'],
    'Debit': ['The left side of the entry: what went in or what was spent.', 'الجانب الأيسر من القيد: ما دخل أو ما أُنفق.'],
    'Credit': ['The right side of the entry: where the money came from or who it went to.', 'الجانب الأيمن من القيد: من أين جاء المال أو إلى من ذهب.'],
    'Balance': ['What is left on this account after every entry above it.', 'ما تبقّى على هذا الحساب بعد كل قيد فوقه.'],
    'Date': ['The day the entry belongs to, not the day it was typed.', 'اليوم الذي يخصه القيد، لا اليوم الذي كُتب فيه.'],
    'Type': ['What kind of posting this is, which decides the accounts it uses.', 'نوع التسجيل، وهو الذي يحدد الحسابات التي يستخدمها.'],
    'Description': ['Your own words for what this entry is, so a month later you still know.', 'كلماتك أنت عن سبب القيد، حتى تعرفه بعد شهر.'],
    'Amount': ['The money on this row, in Egyptian pounds.', 'المبلغ على هذا السطر بالجنيه المصري.'],
    'Order': ['The order this money belongs to, by its number in the store.', 'الأوردر الذي يخصه هذا المال، برقمه في المتجر.'],
    'Source': ['Where the entry came from: an order, a refund, a payroll month or your own hand.', 'من أين جاء القيد: أوردر أو مرتجع أو شهر مرتبات أو كتابتك.'],
    'Month': ['The month this row covers. A month is either a draft or closed, never half of each.', 'الشهر الذي يغطيه هذا السطر. الشهر إما مسودة أو مقفل، ولا شيء بينهما.'],
    'Status': ['Where this row stands now: draft, in the books, paid or reversed.', 'أين يقف هذا السطر الآن: مسودة أو مسجّل أو مصروف أو معكوس.'],
    'In the report': ['The figure the Business report shows for these dates.', 'الرقم الذي يظهره تقرير الأعمال عن هذه التواريخ.'],
    'In the books': ['The figure the journal itself gives for the same dates.', 'الرقم الذي يعطيه دفتر اليومية عن نفس التواريخ.'],
    'Difference': ['Report minus books. Zero means the two agree; anything else is named in the row above.', 'التقرير ناقص الدفاتر. الصفر يعني تطابقاً، وأي رقم آخر يُسمّى في السطر أعلاه.'],
    'Person': ['Who this row is about, by the name you saved them under.', 'عن من هذا السطر، بالاسم الذي حفظته به.'],
    'How he is paid': ['A monthly salary, or a rate for each piece, day or delivery. It decides what counts.', 'راتب شهري، أو سعر لكل قطعة أو يوم أو توصيل. وهو الذي يحدد ما يُحسب.'],
    'Rate (EGP)': ['What one month, piece, day or delivery is worth in pounds.', 'قيمة الشهر أو القطعة أو اليوم أو التوصيل بالجنيه.'],
    'Paid by': ['Where his net goes: cash, InstaPay, bank or wallet. The books clear that pot.', 'إلى أين يذهب صافيه: نقداً أو إنستاباي أو بنك أو محفظة. والدفاتر تخصم من هذه الخزنة.'],
    'From': ['The day this person or this row starts counting.', 'اليوم الذي يبدأ منه حساب هذا الشخص أو هذا السطر.'],
    'Count': ['How many pieces, days or deliveries he did this month. A monthly salary has none.', 'كم قطعة أو يوم أو توصيل أنجز هذا الشهر. والراتب الشهري بلا عدد.'],
    'Gross': ['What he earned before anything is taken off.', 'ما كسبه قبل أي خصم.'],
    'Insurance (worker)': ['His own share of social insurance, taken off his pay.', 'نصيبه هو من التأمينات، يُخصم من أجره.'],
    'Payroll tax': ['Salary tax on this month, worked from the dated bands in the payroll settings.', 'ضريبة المرتب عن هذا الشهر، محسوبة من الشرائح المؤرخة في إعدادات المرتبات.'],
    'Advance': ['Money he already took during the month, taken off now.', 'مال أخذه خلال الشهر، يُخصم الآن.'],
    'Other deduction': ['Anything else taken off, with the reason written beside it.', 'أي خصم آخر، ومعه السبب مكتوباً بجانبه.'],
    'Net': ['What actually reaches him: gross minus every deduction.', 'ما يصل إليه فعلاً: الإجمالي ناقص كل الخصومات.'],
    'Role': ['The job he does, which is what the payroll sheet groups people by.', 'وظيفته، وهي التي يجمع بها كشف المرتبات الأشخاص.'],
    'Item': ['One addition or one deduction on this person, with its reason.', 'إضافة أو خصم واحد على هذا الشخص، ومعه سببه.'],
    'Name': ['Who or what this row is, in the words you saved it under.', 'مين أو إيه هذا السطر، بالكلمات اللي حفظتها بها.'],
    'Email': ['Where a message to this person goes. Empty means no email is saved.', 'إلى أين تذهب الرسالة لهذا الشخص. فاضي يعني مفيش بريد محفوظ.'],
    'Phone': ['The number you reach this person on, as they gave it.', 'الرقم اللي توصل بيه الشخص، زي ما كتبه.'],
    'Address': ['The address this order or this person is tied to.', 'العنوان المرتبط بالأوردر أو بالشخص.'],
    'Payment': ['How it was paid, and whether the money has actually arrived.', 'اتدفع إزاي، وهل الفلوس وصلت فعلاً.'],
    'Payment method': ['The way the customer chose to pay: cash, InstaPay, card or wallet.', 'الطريقة اللي اختارها العميل: نقداً أو إنستاباي أو كارت أو محفظة.'],
    'Subtotal': ['The items before delivery and before any discount.', 'المنتجات قبل التوصيل وقبل أي خصم.'],
    'Shipping': ['The delivery charge on this order.', 'مصاريف التوصيل على الأوردر.'],
    'Customer': ['The person who placed the order, by the name on it.', 'الشخص اللي عمل الأوردر، بالاسم اللي عليه.'],
    'Orders': ['How many orders this row covers.', 'عدد الأوردرات اللي يغطيها السطر.'],
    'Product': ['The piece this row is about, by the name in the shop.', 'القطعة اللي يخصها السطر، بالاسم في المتجر.'],
    'Price (EGP)': ['What the shop sells it for today, in pounds.', 'اللي المتجر بيبيعه بيه النهاردة، بالجنيه.'],
    'Stock': ['How many pieces are in the shop right now, across all sizes.', 'كام قطعة في المتجر دلوقتي، على كل المقاسات.'],
    'Stock by size': ['The count in each size, typed here; the total under them follows what you type.', 'العدد في كل مقاس، تكتبه هنا؛ والمجموع تحتها يتبع اللي تكتبه.'],
    'Category': ['The shelf this product sits on in the shop.', 'الرف اللي المنتج عليه في المتجر.'],
    'Offer': ['A lower price that shows as an offer beside the real one.', 'سعر أقل يظهر كعرض جانب السعر الأصلي.'],
    'Units': ['How many pieces were sold or moved in this row.', 'كام قطعة اتباعت أو اتحركت في السطر.'],
    'Revenue': ['Money that came in from sales in this row, before costs.', 'فلوس دخلت من البيع في السطر، قبل التكاليف.'],
    'Expenses': ['Money that went out in this row.', 'فلوس خرجت في السطر.'],
    'Net profit': ['What is left after every cost in this row: revenue minus expenses.', 'اللي فاضل بعد كل التكاليف في السطر: الإيراد ناقص المصاريف.'],
    'Money in': ['Everything that came into the shop in these dates.', 'كل اللي دخل المتجر في التواريخ دي.'],
    'Money out': ['Everything that left the shop in these dates.', 'كل اللي خرج من المتجر في التواريخ دي.'],
    'Supplier': ['Who you bought this from.', 'مين اشتريت منه.'],
    'Tax invoice': ['Whether the supplier gave you a tax invoice for this purchase, and whether it is on file.', 'هل المورد إداك فاتورة ضريبية على الشراء، وهل هي محفوظة.'],
    'Reason': ['Why this happened, in the words that were written at the time.', 'ليه حصل كده، بالكلمات اللي اتكتبت وقتها.'],
    'Reference': ['The number that ties this row to the transfer, the order or the document it came from.', 'الرقم اللي يربط السطر بالتحويل أو الأوردر أو المستند اللي جاء منه.'],
    'Actions': ['What you can do to this row. Nothing here happens by itself.', 'اللي تقدر تعمله على السطر. ولا حاجة بتحصل لوحدها.'],
    'Role': ['What this person is allowed to do on the site.', 'الشخص ده مسموح له يعمل إيه على الموقع.'],
    'Joined': ['The day this account was created.', 'اليوم اللي اتفتح فيه الحساب.'],
    'Two-factor': ['Whether this person signs in with a code from their phone as well as a password.', 'هل بيدخل بكود من تليفونه مع كلمة المرور.'],
    'Views': ['How many times this page or product was opened.', 'كام مرة اتفتحت الصفحة أو المنتج.'],
    'Visitors': ['How many different people opened it.', 'كام شخص مختلف فتحه.'],
    'Spend': ['What was paid for this campaign.', 'اللي اتدفع على الحملة.'],
    'Campaign': ['The campaign this row belongs to, by the name you gave it.', 'الحملة اللي يخصها السطر، بالاسم اللي سميته.'],
    'When': ['The day and time this happened.', 'اليوم والوقت اللي حصل فيه.'],
    'Who': ['The person this row is about.', 'الشخص اللي عنه السطر.'],
    'Month': ['The month this row covers.', 'الشهر اللي يغطيه السطر.'],
    'Total': ['The sum of the rows above it.', 'مجموع السطور أعلاه.']
  };


  /* One combined cell dictionary for the pages outside Books and Payroll, where a cell is only
     ever marked when its value means something its neighbours do not. */
  var CELLSALL = {};
  (function () {
    var k, src;
    for (var j = 0; j < 2; j++) {
      src = j ? CELLS.books : CELLS.payroll;
      for (k in src) CELLSALL[k] = src[k];
    }
  })();


  /* ------------------------------------------------------------------ the other pages
     One entry per admin page, keyed by the page's own name. Every key is the exact words that
     appear on the screen - a field label, a column heading, a button, a total - and the value is
     one or two lines a novice in that page's subject can act on. The line says what the thing is
     and, where a number is involved, where that number comes from. Nothing here is written per
     page in the page itself, so a label and its meaning can never drift apart. */
  var PAGES = {
    'Orders': {
      'Search by order number, name, phone or email': 'Finds one order in the list below. It searches the whole table, not only what is on screen.',
      'Show deleted (9)': 'Orders he deleted. Deleting takes an order out of every total and every queue but keeps the record, and any order here can be restored.',
      'Order': 'The order number the shop issued. Every email, receipt and delivery note uses this same number.',
      'Customer': 'Who placed the order, as they typed it at checkout. It is not linked to an account: a guest order has no account at all.',
      'Items': 'What was in the order: the piece, the size and how many. The price of each line is on the order itself.',
      'Shipping': 'The delivery charge on this order. "Standard no fee" means free delivery, which is what the shop promises above a certain total.',
      'Payment': 'How the customer paid, and whether the money has arrived. "Cash on delivery" means it arrives when the order does.',
      'Total': 'What the customer pays: the items, plus delivery, minus any discount. It is the figure the refund and the books use.',
      'Status': 'Where the order is now: waiting for payment, in manufacturing, with the driver, delivered or cancelled. Each step is set by pressing the button that does it.',
      'Confirm payment received': 'Use after checking the transfer against the amount. Until it is pressed the order does not go to manufacturing and the books do not count the sale.',
      'Email transfer instructions': 'Sends the customer the InstaPay number, the amount and a private link to upload their transfer receipt.',
      'Refund': 'Puts money back for this order. A full refund reverses the sale in the books; a partial one is recorded as a refund with its reason.'
    },
    'Products': {
      'Add product': 'One piece for sale: its name in both languages, its price, how many you have, and its picture.',
      'Name (EN)': 'The name as it appears on the English shop pages and on the English invoice.',
      'Name (AR)': 'The name as it appears on the Arabic shop pages. Left empty, the English name is used.',
      'Price EGP': 'What the shop charges for one piece, in pounds. Changing it changes the shop the moment you save.',
      'Stock (total, split across sizes)': 'How many pieces you have. The number is split across the sizes on the row, and the total follows what you type.',
      'Product': 'The piece this row is about, with its Arabic name under it when you saved one.',
      'Category': 'The shelf it sits on in the shop menu. A product with no category shows only under All.',
      'Price (EGP)': 'What the shop charges today. The offer price, if you set one, shows beside it as a crossed-out or reduced figure.',
      'Stock by size': 'How many you have in each size. The shop sells a size only while its number is above zero.',
      'Offer': 'A lower price shown as an offer. It is a price, not a discount code, and it applies to everyone.',
      'Picture': 'The photo the shop shows. Uploading a new one replaces it everywhere the product appears.'
    },
    'Customers': {
      'Customer': 'One person who bought from the shop, with the orders and the money that belong to them.',
      'Orders': 'How many orders this person placed, including the ones still on the way.',
      'Spend': 'The total this person has paid the shop, over every order. Refunded money is taken back out.',
      'Top customers': 'The people who have spent the most, biggest first. It is a count of money, not of orders.',
      'Last order': 'The date of their most recent order. A customer who has not ordered for a long time shows an old date.',
      'Email customer': 'Opens the message writer with this person already chosen. You see the exact email before anything goes.'
    },
    'Accounting': {
      'Business report': 'The shop\'s own view of the money for the dates you chose: sales, refunds, costs and what is left. It is a management view, not a ledger.',
      'Revenue': 'Money from sales in these dates, as the orders recorded it. A cancelled or refunded order is taken back out.',
      'Costs': 'What the goods and the running of the shop cost in these dates, from the entries you typed.',
      'Profit': 'Revenue minus costs. It is what the report says; the books beside it say the same thing their own way.',
      'Refund': 'Money returned to a customer. A refund with no sale behind it has nothing to come off, which is why it shows as a cost.',
      'Waiting to post': 'What the shop recorded but the books do not hold yet, and what was held back with a reason.',
      'Post to the books': 'Writes this entry into the journal. Until it is pressed the entry is only in the report, not in the books.'
    },
    'ERP': {
      'Stock': 'How many pieces are in the shop right now, across every size.',
      'Low stock (5 or fewer)': 'Pieces running out. The number is the count left; five or fewer is the point where the page warns you.',
      'Units': 'How many pieces moved in this row: sold, received or adjusted.',
      'Cost': 'What one piece costs you, from the purchase entries. It is what the margin is worked from.',
      'Margin': 'What is left on one piece after its cost, as a percentage of the selling price.'
    }
  };

  window.TGExplain = window.TGExplain || {};
  window.TGExplain.LONG = LONG;
  window.TGExplain.D = { payroll: P, books: B };
  window.TGExplain.CELLS = CELLS;
  window.TGExplain.CELLSALL = CELLSALL;
  window.TGExplain.HDR = HDR;
  window.TGExplain.PAGES = PAGES;
  window.TGExplain.C = { payroll: PC, books: BC };
})();
