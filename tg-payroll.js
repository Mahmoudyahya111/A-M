/* TELEGANT - the Payroll tab in admin.html.
   He adds the people himself and sets what each is paid; nothing here is seeded and no default
   pay exists. A run is made for one month, shows one line per active person, and refuses to be
   approved while any line is missing a rate or a count. Approving it posts the wage cost into the
   same journal as the rest of the books (sql/books-core.sql), so payroll and accounting are the
   same numbers. An approved run is frozen; a correction is a reversal plus a new run.

   Data comes from sql/payroll.sql:
     pay_people        read and written here (owner only)
     pay_runs / pay_lines   read here, written only through the functions below
     pay_prepare(period)     makes or refreshes a draft run for a month
     pay_set_line(line,count,advance,other,note)
     pay_approve(run)        posts wages, insurance, net owed, payroll tax owed
     pay_mark_paid(run,date) posts the payment against the pot each person is paid from
     pay_reverse(run,reason)

   Loaded after tg-books.js; admin.html calls TGPayroll.render() and TGPayroll.wire(). */
window.TGPayroll = (function () {
  'use strict';

  var L = {
    title: ['Payroll', 'المرتبات'],
    lead: ['Add the people you pay, say what each one gets and how, then run a month. Nothing is assumed: a person with no rate, or a month with no count, is held back with the reason instead of being paid a guess. Approving a month posts the wage cost into the books, and a payslip can be printed for any past month exactly as it was issued.',
           'أضف من تدفع لهم، وحدّد لكل واحد أجره وطريقة دفعه، ثم نفّذ شهراً. لا شيء مفترض: من ليس له أجر، أو شهر بلا عدد، يتوقف بسببه بدل أن يُدفع بالتخمين. اعتماد الشهر يسجّل تكلفة المرتبات في الدفاتر، ويمكن طباعة قسيمة راتب لأي شهر سابق كما صدرت بالضبط.'],
    tab_people: ['People', 'الأشخاص'], tab_run: ['This month', 'هذا الشهر'], tab_past: ['Past months', 'الشهور السابقة'],
    add_person: ['Add a person', 'أضف شخصاً'], name_en: ['Name (English)', 'الاسم (إنجليزي)'], name_ar: ['Name (Arabic)', 'الاسم (عربي)'],
    basis: ['How he is paid', 'طريقة الدفع'], rate: ['Rate (EGP)', 'القيمة (جنيه)'], method: ['Paid by', 'يُدفع بـ'],
    start: ['From', 'من'], end: ['To', 'إلى'], active: ['Active', 'نشط'],
    still: ['Still working', 'لسه شغال'], to_help: ['Leave To empty while the person is still working. A date in To means they left that day and stop appearing in a new month from the next month on.', 'سيب «إلى» فاضية طول ما الشخص لسه شغال. لو حطيت تاريخ، معناه إنه ساب في اليوم ده، ومش هيظهر في شهر جديد من الشهر اللي بعده.'],
    m_monthly: ['A monthly salary', 'راتب شهري'], m_per_piece: ['Per piece', 'بالقطعة'], m_per_delivery: ['Per delivery', 'بالتوصيل'], m_per_day: ['Per day', 'باليوم'],
    p_cash: ['Cash', 'نقداً'], p_instapay: ['InstaPay', 'إنستاباي'], p_bank: ['Bank', 'بنك'], p_wallet: ['Wallet', 'محفظة'],
    insured: ['Registered for social insurance', 'مسجّل في التأمينات'], si_wage: ['Insured wage (EGP)', 'الأجر التأميني (جنيه)'],
    taxed: ['Registered for payroll tax', 'مسجّل في ضريبة المرتبات'],
    head_title: ['This period', 'الفترة دي'],
    head_gross: ['Gross', 'الإجمالي'],
    head_ded: ['Deductions', 'الخصومات'],
    head_net: ['Net pay', 'الصافي'],
    save: ['Save', 'حفظ'], saved: ['Saved', 'تم الحفظ'], cancel: ['Cancel', 'إلغاء'], edit: ['Edit', 'تعديل'], archive: ['Archive', 'أرشفة'],
    no_people: ['Nobody is on the payroll yet. Add the first person above.', 'لا أحد على المرتبات بعد. أضف أول شخص بالأعلى.'],
    month: ['Month', 'الشهر'], build: ['Build this month', 'جهّز هذا الشهر'], rebuild: ['Rebuild', 'إعادة التجهيز'],
    person: ['Person', 'الشخص'], count: ['Count', 'العدد'], gross: ['Gross', 'الإجمالي'], deductions: ['Deductions', 'الخصومات'],
    net: ['Net', 'الصافي'], si_ee: ['Insurance (worker)', 'تأمينات (العامل)'], si_er: ['Insurance (company)', 'تأمينات (الشركة)'],
    ptax: ['Payroll tax', 'ضريبة المرتبات'], advance: ['Advance', 'سلفة'], other: ['Other deduction', 'خصم آخر'],
    note: ['Reason for the deduction', 'سبب الخصم'], save_line: ['Save', 'حفظ'],
    approve: ['Approve and post to the books', 'اعتماد وتسجيل في الدفاتر'], pay: ['Mark as paid', 'تسجيل الصرف'],
    payslip: ['Payslip', 'قسيمة راتب'], summary: ['Payroll sheet', 'كشف المرتبات'], reverse: ['Reverse', 'عكس القيد'],
    status_draft: ['Draft', 'مسودة'], status_approved: ['Approved and in the books', 'معتمد ومسجّل'], status_paid: ['Paid', 'مصروف'], status_reversed: ['Reversed', 'معكوس'],
    no_runs: ['No months run yet.', 'لا شهور منفذة بعد.'],
    incomplete: ['Cannot approve yet', 'لا يمكن الاعتماد بعد'],
    empty_run: ['This month has nobody in it. Add a person first.', 'هذا الشهر بلا أشخاص. أضف شخصاً أولاً.'],
    confirm_approve: ['Approve this month? It posts the wage cost into the books and the run is frozen afterwards.', 'اعتماد هذا الشهر؟ سيُسجّل في الدفاتر ويُقفل بعد ذلك.'],
    confirm_pay: ['Mark this month as paid? The net pay is cleared against the pot each person is paid from.', 'تسجيل صرف هذا الشهر؟ سيُخصم الصافي من الخزنة التي يُدفع منها كل شخص.'],
    confirm_reverse: ['Reverse this month? The journal entries are reversed and the month can be run again.', 'عكس هذا الشهر؟ ستُعكس القيود ويمكن تنفيذ الشهر مرة أخرى.'],
    loading: ['Loading...', 'جارٍ التحميل...'], err: ['Payroll is not set up yet. Run sql/payroll.sql (after sql/books-core.sql) in the Supabase SQL editor.', 'المرتبات غير مجهّزة. شغّل sql/payroll.sql بعد sql/books-core.sql في محرر SQL.'],
    suggest: ['from the store', 'من المتجر'], total: ['Total', 'الإجمالي'],
    period_lbl: ['Payslip for', 'قسيمة راتب عن'], paid_on: ['Paid on', 'تاريخ الصرف'],
    rates: ['The figures the payroll uses', 'الأرقام التي تحسب بها المرتبات'],
    rates_lead: ['These come from the law, with the date each set took effect. A payslip for a past month uses the set that was in force then, so reprinting an old one never changes its numbers. When a figure changes, a new dated set is added here.',
                 'هذه من القانون، ومعها تاريخ سريان كل مجموعة. قسيمة شهر سابق تستخدم المجموعة التي كانت سارية وقتها، فإعادة طبع قسيمة قديمة لا تغيّر أرقامها. وعند تغيّر أي رقم تُضاف مجموعة جديدة بتاريخها.'],
    eff_from: ['In force from', 'سارية من'], si_band: ['Insured wage band', 'شريحة الأجر التأميني'],
    exemption: ['Personal exemption (a year)', 'الإعفاء الشخصي (سنوياً)'], bands: ['Salary tax bands', 'شرائح ضريبة المرتب'],
    method_row: ['Paid by', 'طريقة الدفع'],
    method_required: ['Choose how this person is paid. A payslip without it cannot be issued and the month will not approve.',
                      'اختر طريقة دفع هذا الشخص. بدونها لا تصدر القسيمة ولا يُعتمد الشهر.'],
    upto: ['up to', 'حتى'],
    inv_ready: ['Invoice - download or print', 'فاتورة - تنزيل أو طباعة'],
    email_lbl: ['Email', 'البريد الإلكتروني'],
    subject: ['Subject', 'الموضوع'],
    email_ph: ['Where his payslip email goes', 'إلى أين يذهب بريد قسيمة الراتب'],
    email_btn: ['Email the payslip', 'أرسل القسيمة بالبريد'],
    email_none: ['No email saved for this person. Add one in People, then the payslip can be emailed.', 'لا يوجد بريد محفوظ لهذا الشخص. أضفه في الأشخاص، وبعدها يمكن إرسال القسيمة.'],
    email_head: ['The email that will go to', 'البريد الذي سيُرسل إلى'],
    email_send: ['Send it now', 'أرسلها الآن'],
    email_mail: ['Open in my mail app', 'افتح في بريدي'],
    sent_ok: ['Sent to', 'أُرسلت إلى'],
    sent_no: ['Not sent', 'لم تُرسل'],
    sent_fail: ['The last try failed', 'آخر محاولة فشلت'],
    email_dl: ['Download the payslip', 'تنزيل القسيمة'],
    email_again: ['Send it again?', 'أبعتها تاني؟'],
    tab_file: ['Salary file', 'ملف المرتبات'],
    tab_bank: ['Bank connection', 'ربط البنك'],
    f_lead: ['CIB gives you a spreadsheet for paying salaries. This takes that spreadsheet\'s shape, so the salary file we make can be uploaded to them without anyone retyping it.',
             'CIB بيديك شيت إكسل لدفع المرتبات. الحتة دي بتاخد شكل الشيت بتاعهم، عشان ملف المرتبات اللي بنعمله يترفع عندهم من غير ما حد يعيد كتابته.'],
    f_notyet: ['You cannot use this yet, and there is nothing to do here until you can.',
               'لسه مش هينفع تستخدمها، ومفيش حاجة تعملها هنا لحد ما تبقى جاهزة.'],
    f_notyet_lead: ['The spreadsheet comes from CIB when they set up Business Online for you with the payroll module. When it arrives, come back to this tab.',
                    'الشيت بيجي من CIB لما يفتحولك Business Online ومعاه موديول المرتبات. لما يوصل، ارجع للتاب ده.'],
    f_steps: ['When you have it: open the file they send, copy the top two lines - the headings and one example row - and paste them in the box. We then ask which column is which.',
              'لما يوصلك: افتح الملف اللي بعتوه، وانسخ أول سطرين - العناوين وسطر مثال واحد - والصقهم في الخانة. وبعدها بنسألك كل عمود شايل إيه.'],
    f_example: ['An example of what those two lines look like (not from CIB, only a shape):',
                'مثال لشكل السطرين (مش من CIB، ده شكل بس):'],
    f_more: ['What that means', 'إيه معناها'],
    f_more_body: ['A template is just the spreadsheet CIB expects: a row of headings, then one row per person. Reading it here means we copy their headings exactly, in their order, so their system accepts the file we make. Nothing is uploaded and nothing is sent; you take the finished file to the bank yourself.',
                  'القالب هو الشيت اللي CIB مستنيه: سطر عناوين، وبعده سطر لكل شخص. لما نقراه هنا بناخد عناوينهم زي ما هي وبنفس ترتيبها، عشان نظامهم يقبل الملف اللي بنعمله. ومفيش حاجة بتترفع ولا بتتبعت؛ انت اللي بتاخد الملف للبنك بنفسك.'],
    f_paste: ['Paste the template\'s first two lines (header, then one example row), separated by commas or tabs.',
              'الصق أول سطرين من القالب (العناوين، وبعدها سطر مثال)، بينهم فاصلة أو تاب.'],
    f_read: ['Read the template', 'اقرا القالب'],
    f_map: ['Which of our fields does each column carry?', 'كل عمود شايل أنهي بيان عندنا؟'],
    f_save_map: ['Save the mapping', 'احفظ الربط'],
    f_saved: ['Saved.', 'اتحفظ.'],
    f_none: ['No template loaded yet. Paste the bank\'s header line above and press Read the template.',
             'مفيش قالب محمّل لسه. الصق سطر العناوين اللي من البنك فوق واضغط اقرا القالب.'],
    f_run: ['Month to export', 'الشهر اللي هيطلع ملف'],
    f_show: ['Show the file', 'اعرض الملف'],
    f_download: ['Download the file', 'نزّل الملف'],
    f_refuse: ['This file was not written: a column the bank needs has nothing in it for the people named below. Fill the gap, then export again.',
               'الملف مكتوبش: فيه عمود البنك محتاجه ومفيش له قيمة عند الناس اللي تحت. كمّل الناقص وبعدها نزّل تاني.'],
    f_person: ['Person', 'الشخص'],
    f_col: ['Column', 'العمود'],
    f_no_run: ['Build and approve a month first; there is nothing to export yet.', 'اعمل شهر واعتمده الأول؛ مفيش حاجة تتنزّل لسه.'],
    f_only_approved: ['Only an approved month can be exported, so the file matches what is in the books.', 'الشهر المعتمد بس هو اللي يتنزّل، عشان الملف يطابق اللي في الدفاتر.'],
    fl_name: ['Person name', 'اسم الشخص'], fl_acct: ['Account or IBAN', 'الحساب أو IBAN'],
    fl_bank: ['Bank code', 'كود البنك'], fl_amt: ['Amount', 'المبلغ'],
    fl_cur: ['Currency', 'العملة'], fl_ref: ['Reference or narrative', 'المرجع أو البيان'],
    fl_purpose: ['Purpose code', 'كود الغرض'], fl_none: ['— leave empty —', '— سيبه فاضي —'],
    b_lead: ['The fields CIB will hand you, and whether each one is set. This panel is built to receive them; the calls are wired when their specification arrives.',
             'الحقول اللي CIB هيديهالك، وهل كل واحد متظبط ولا لأ. البانل ده جاهز يستقبلها؛ والاتصالات بتتوصل لما مواصفاتهم توصل.'],
    b_secret_line: ['The client secret and the certificate are kept in the server\'s secret store, never in this page or in a table a browser can read. You enter them once through a secure link, and this panel only shows whether they are set.',
                    'السر بتاع العميل والشهادة بيتخزنوا في مخزن أسرار السيرفر، مش في الصفحة دي ولا في جدول المتصفح يقدر يقراه. بتدخلهم مرة واحدة من لينك آمن، والبانل ده بيبين بس متظبطين ولا لأ.'],
    b_set: ['set', 'متظبط'], b_notset: ['not set', 'مش متظبط'],
    b_secure: ['Enter securely', 'دخّل من لينك آمن'],
    b_save: ['Save', 'حفظ'],
    b_test: ['Test the connection', 'اختبر الاتصال'],
    b_need: ['Not tested: these fields are still not set', 'مش متختبر: الحقول دي لسه مش متظبطة'],
    b_ready: ['Every required field is set. The test call goes out when the bank\'s specification is wired.',
              'كل الحقول المطلوبة متظبطة. الاتصال التجريبي بيتبعت لما مواصفات البنك تتوصل.'],
    b_url_s: ['Web address for testing (base URL, sandbox)', 'عنوان الموقع للتجربة (Base URL, sandbox)'], b_url_l: ['Web address for real payments (base URL, live)', 'عنوان الموقع للدفع الحقيقي (Base URL, live)'],
    b_comp: ['Your company number with the bank (organisation ID)', 'رقم شركتك عند البنك (Organisation ID)'],
    b_client: ['The name they give your program (client ID)', 'الاسم اللي بيدوه للبرنامج بتاعك (Client ID)'], b_secret: ['The password for that program (client secret)', 'الباسورد بتاع البرنامج ده (Client secret)'],
    b_cert: ['The file that proves a message is from us (certificate)', 'الملف اللي بيثبت إن الرسالة مننا (شهادة التوقيع)'],
    b_debit: ['The account the salaries leave from (IBAN)', 'الحساب اللي المرتبات بتخرج منه (IBAN)'],
    b_cb: ['The address they call to tell us a transfer happened (callback URL)', 'العنوان اللي بينادوا عليه يقولولنا إن التحويل حصل (Callback URL)'],
    b_ver: ['Which version of their system we talk to (API version)', 'إصدار نظامهم اللي بنكلمه (API version)'],
    b_hint: ['Ask CIB for this', 'اطلبه من CIB'],
    ask_head: ['What to ask CIB', 'تطلب إيه من CIB'],
    ask_lead: ['Take this list with you. Each line is one thing to ask for, and whatever they hand you goes in the boxes below.',
               'خد القايمة دي معاك. كل سطر حاجة تطلبها، وأي حاجة يدوهالك تحطها في الخانات اللي تحت.'],
    ask_file_h: ['For the salary file route', 'لطريق ملف المرتبات'],
    ask_api_h: ['For the API route', 'لطريق الـ API'],
    ask_copy: ['Copy the list', 'انسخ القايمة'],
    ask_dl: ['Download it as a text file', 'نزّلها ملف نصي'],
    ask_copied: ['Copied.', 'اتنسخت.'],
    pp_bank_head: ['For the salary file (the bank needs these)', 'لملف المرتبات (البنك محتاجها)'],
    pp_iban: ['IBAN', 'الآيبان (IBAN)'], pp_acct: ['Account number', 'رقم الحساب'],
    pp_bankcode: ['Bank code', 'كود البنك'], pp_purpose: ['Purpose code', 'كود الغرض'],
    pp_bank_lead: ['Only what the bank gave you. Empty means the salary file refuses this person and names the column, instead of writing a blank the bank returns.',
                   'بس اللي البنك اداهولك. لو فاضي، ملف المرتبات بيرفض الشخص ده ويسمّي العمود، بدل ما يكتب خانة فاضية البنك يرجّعها.'],
    email_note: ['Nothing is sent from here. Your mail app opens with the message ready and the payslip downloads beside it; you attach it and press send.', 'لا شيء يُرسل من هنا. بريدك يفتح والرسالة جاهزة والقسيمة تُنزَّل بجانبها؛ ترفقها وتضغط إرسال.'],
    inv_wait: ['Invoice available once this month is approved', 'الفاتورة تظهر بعد اعتماد هذا الشهر'],
    draft_note: ['This month is still a draft. Approve it with the button above and each person\'s invoice becomes available to download or print.',
                 'هذا الشهر مسودة. اعتمده بالزر بالأعلى، وبعدها تصبح فاتورة كل شخص جاهزة للتنزيل أو الطباعة.'],
    invoices_btn: ['Invoices', 'الفواتير'],
    lead_people: ['Everyone you pay, one row each. Press a row to open it, and the Delete button to remove or archive someone.',
                  'كل من تدفع لهم، صف لكل واحد. اضغط الصف لتفتحه، وزر الحذف لإزالة شخص أو أرشفته.'],
    lead_run: ['One month: build it, read each line, then approve it into the books. Every figure is worked out from the person own rate, and anything missing holds that line with the reason instead of paying a guess.',
               'شهر واحد: جهّزه، اقرأ كل سطر، ثم اعتمده في الدفاتر. كل رقم محسوب من أجر الشخص نفسه، وأي نقص يوقف السطر بسببه بدل أن يُدفع بالتخمين.'],
    lead_past: ['Every month you have run, newest first. Draft can still change, approved is frozen in the books, paid has left the bank, reversed was undone.',
                'كل شهر نفّذته، الأحدث أولاً. المسودة قابلة للتغيير، والمعتمد مقفل في الدفاتر، والمصروف خرج من الخزنة، والمعكوس أُلغي.'],
    items_title: ['Bonuses and deductions', 'المكافآت والخصومات'],
    items_lead: ['Each one is its own line with its own reason, so the payslip says why money was added or taken, not just how much. Add a line, or remove one, while the month is still a draft.', 'كل واحدة سطر مستقل بسببه، فتشرح القسيمة سبب إضافة المال أو خصمه لا مقداره فقط. أضف سطراً أو احذف سطراً ما دام الشهر مسودة.'],
    item_kind: ['Addition or deduction', 'إضافة أم خصم'],
    item_reason: ['Reason', 'السبب'],
    item_amount: ['Amount (EGP)', 'المبلغ (جنيه)'],
    item_name: ['Name, if it is your own', 'الاسم، إن كان من عندك'],
    item_add: ['Add the line', 'أضف السطر'],
    addition: ['Added to pay', 'يُضاف للأجر'],
    deduction: ['Taken off pay', 'يُخصم من الأجر'],
    remove: ['Remove', 'احذف'],
    no_items: ['No bonus or deduction on this person this month.', 'لا مكافأة ولا خصم لهذا الشخص هذا الشهر.'],
    custom: ['Your own line', 'سطر من عندك'],
    r_bonus: ['Bonus', 'مكافأة'], r_incentive: ['Incentive', 'حافز'], r_overtime: ['Overtime', 'ساعات إضافية'],
    r_reimbursement: ['Reimbursement', 'بدل مصاريف'], r_advance: ['Advance repayment', 'سداد سلفة'],
    r_absence: ['Absence', 'غياب'], r_penalty: ['Penalty', 'جزاء'], r_damage: ['Damage', 'تلف'],
    r_custom: ['Something else (you name it)', 'شيء آخر (تسميه أنت)'],
    items_title2: ['', ''],
    clear_title: ['Testing: clear payroll data', 'للاختبار: مسح بيانات المرتبات'],
    clear_lead: ['Removes every person, month, line, invoice and the wage entries those months posted, so the tab goes back to empty. It cannot touch orders, customers or the rest of the books, and it never removes an owner account: anyone whose staff login is an owner stays. This one really deletes, unlike the archive you get when you delete a person who has been paid.',
                 'يحذف كل شخص وشهر وسطر وفاتورة والقيود التي سجّلتها تلك الشهور، فتعود الصفحة فارغة. ولا يمس الطلبات أو العملاء أو بقية الدفاتر، ولا يحذف حساب مالك أبداً: من كان حسابه حساب مالك يبقى. هذا حذف فعلي، بخلاف الأرشفة عند حذف شخص دُفع له.'],
    clear_btn: ['Clear payroll data', 'امسح بيانات المرتبات'],
    clear_type: ['Type CLEAR PAYROLL to confirm. Everything listed above will be removed.', 'اكتب CLEAR PAYROLL للتأكيد. كل ما سبق سيُحذف.'],
    clear_done: ['Removed', 'تم الحذف'],
    role: ['What they do', 'ما يعمله'], role_h: ['For example pattern maker, manufacturing, delivery, admin or chat support. It prints on the invoice and groups the month. It never changes what a staff login can open.',
                                                'مثلاً صانع باترون أو تصنيع أو توصيل أو إدارة أو دعم. تُطبع على الفاتورة وتجمّع الشهر. ولا تغيّر أبداً صلاحيات حساب الموظف.'],
    no_role: ['needs a role', 'يحتاج دوراً'], by_role: ['By role', 'حسب الدور'],
    invoice: ['Invoice', 'فاتورة'], invoice_title: ['Payroll invoice', 'فاتورة مرتب'],
    invoice_no: ['Invoice number', 'رقم الفاتورة'],
    del: ['Delete', 'حذف'], restore: ['Restore', 'استعادة'], erase: ['Erase for good', 'حذف نهائي'],
    confirm_del: ['Delete this person? If they have no payroll history they are removed. If they have, they are archived instead and stay in the months they were paid in, because their wages are already in the books.',
                  'حذف هذا الشخص؟ إن لم يكن له سجل مرتبات يُحذف نهائياً. وإن كان له سجل يُؤرشف ويبقى في الشهور التي دُفع فيها، لأن مرتباته مسجّلة في الدفاتر بالفعل.'],
    erased: ['Removed.', 'تم الحذف.'], archived_kept: ['Archived: this person has payroll history, so the months they were paid in are kept. Their wages stay in the books.',
                                                        'تمت الأرشفة: لهذا الشخص سجل مرتبات، فالشهور التي دُفع فيها محفوظة. ومرتباته باقية في الدفاتر.'],
    confirm_erase: ['This erases the person and their payroll lines for good. The entries already posted to the books stay. Type their name to continue:',
                    'هذا يحذف الشخص وسطور مرتباته نهائياً. والقيود المسجّلة في الدفاتر تبقى. اكتب اسمه للمتابعة:'],
    erased_kept: ['Erased. The books were not touched.', 'تم الحذف النهائي. والدفاتر لم تُمس.'],
    archived_tag: ['Archived', 'مؤرشف'],
    field_help: ['Paid: a monthly salary, or per piece, per delivery or per day. A counted basis takes its number from the store\'s own orders, and you can change it on the run.\n' +
                 'Rate: what one month, one piece, one delivery or one day pays. Leave it empty and that person is held back with the reason instead of being paid a guess.\n' +
                 'Paid by: cash, InstaPay, bank or wallet. It decides which pot the money leaves when you mark the month paid, and it prints on the payslip.\n' +
                 'From and To: when this person started and, if they have left, when they stopped. A month only picks up people who were there in it.\n' +
                 'Registered for social insurance: only tick it if they are, and give the insured wage. The payslip then shows 11% from them and 18.75% from you, inside the law\'s band.\n' +
                 'Registered for payroll tax: only tick it if they are. The payslip then withholds salary tax on the annual bands. Unticked, the gross is the net.',
                 'طريقة الدفع: راتب شهري، أو بالقطعة، أو بالتوصيل، أو باليوم. الطرق المعدودة تأخذ رقمها من طلبات المتجر نفسها ويمكنك تغييره عند التنفيذ.\n' +
                 'القيمة: ما يُدفع عن الشهر أو القطعة أو التوصيل أو اليوم. اتركها فارغة فيتوقف الشخص بسببه بدل أن يُدفع بالتخمين.\n' +
                 'يُدفع بـ: نقداً أو إنستاباي أو بنك أو محفظة. وهي تحدد الخزنة التي يخرج منها المال عند تسجيل الصرف، وتُطبع على القسيمة.\n' +
                 'من وإلى: متى بدأ الشخص ومتى توقف إن كان قد ترك العمل. الشهر يأخذ فقط من كان موجوداً فيه.\n' +
                 'مسجّل في التأمينات: علّمها فقط إذا كان مسجّلاً، واكتب الأجر التأميني. عندها تُظهر القسيمة ١١٪ عليه و١٨٫٧٥٪ عليك داخل شريحة القانون.\n' +
                 'مسجّل في ضريبة المرتبات: علّمها فقط إذا كان مسجّلاً. عندها تُحجز ضريبة المرتب على الشرائح السنوية. وبدون التعليم يكون الإجمالي هو الصافي.'],
  };
  var S = { tab: 'people', period: null, lang: 'en', editing: null, run: null };

  /* The admin's language switch is the source of truth here too; the button in this tab wins while
     it is set, and the admin switch clears it. */
  function lang() {
    try {
      var o = localStorage.getItem('tg_pay_lang');
      if (o === 'ar' || o === 'en') return o;
    } catch (e) {}
    try { if (typeof admLang === 'function') return admLang(); } catch (e2) {}
    return 'en';
  }
  function t(k) { var v = L[k]; if (!v) return k; return lang() === 'ar' ? v[1] : v[0]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function fm(v, d) { var x = num(v); if (x === 0) x = 0; /* -0.00 reads as a bug on a phone, so zero is always printed as 0.00 */ return x.toLocaleString('en-US', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }); }
  function sb() { return window.TG && window.TG.sb; }
  function thisMonth() { var d = new Date(); return d.toISOString().slice(0, 7); }
  function tbl(head, rows) {
    if (!rows || !rows.length) return '';
    return '<div style="overflow-x:auto"><table class="tb"><thead><tr>' +
      head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>';
  }
  function card(inner) { return '<div class="card" style="margin-bottom:12px">' + inner + '</div>'; }
  function sub(inner) { return '<p style="font-size:12px;opacity:.72;margin:0 0 10px">' + inner + '</p>'; }
  function basisName(b) { return t('m_' + b); }
  function methodName(m) { return m ? t('p_' + m) : t('p_cash'); }

  /* ---------------------------------------------------------------- render */
  function render() {
    S.period = S.period || thisMonth();
    return '<style>#tgPayRoot .tb{min-width:0;width:100%}#tgPayRoot .tb th,#tgPayRoot .tb td{font-size:12px;padding:6px 4px}</style>' +
      '<div id="tgPayRoot" dir="' + (lang() === 'ar' ? 'rtl' : 'ltr') + '">' + bodyHtml() + '</div>';
  }
  function bodyHtml() {
    var ar = lang() === 'ar';
    return '<div class="row" style="align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">' +
        '<h2 style="margin:0">' + t('title') + '</h2>' +
        '<button class="b" data-pay="lang">' + (ar ? 'English' : 'العربية') + '</button></div>' +
      sub(t('lead')) +
      '<div id="payHead"></div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px">' +
        ['people', 'run', 'past', 'file', 'bank'].map(function (k) {
          return '<button class="b' + (S.tab === k ? ' p' : '') + '" data-pay="tab:' + k + '">' + t('tab_' + k) + '</button>';
        }).join('') +
      '</div><div id="payBody">' + t('loading') + '</div>';
  }
  function wire() { paint(); }

  /* The month's money at the top of the tab, from the run that is actually on this period - never
     from an older month, and never guessed. If there is no run for the period it says so and
     shows no figures at all, because a number with no run behind it is a number nobody can check. */
  function paintHead() {
    var host = document.getElementById('payHead');
    if (!host) return;
    host.innerHTML = card(t('loading'));
    sb().from('pay_runs').select('*').eq('period', S.period).in('status', ['draft', 'approved', 'paid']).maybeSingle().then(function (r) {
      var ar = lang() === 'ar', run = r && r.data;
      if (!run) {
        host.innerHTML = card('<h3 style="margin:0 0 6px">' + t('head_title') + '</h3><p style="margin:0"><small>' +
          (ar ? 'لا يوجد شهر مرتبات مجهّز للفترة دي لسه، فمفيش أرقام تتعرض. اعمل الشهر من تبويب الشهر.' : 'No run has been made for this period yet, so there are no figures to show. Build the month on the Run tab.') +
          '</small></p>');
        return;
      }
      var gross = Number(run.gross) || 0, net = Number(run.net) || 0, ded = gross - net;
      var st = run.status === 'paid' ? (ar ? 'مدفوع' : 'paid') : run.status === 'approved' ? (ar ? 'معتمد' : 'approved') : (ar ? 'مسودة' : 'draft');
      var box = function (lab, val, strong) {
        return '<div><small>' + lab + '</small><div style="font:600 ' + (strong ? '19' : '16') + 'px Georgia,serif;margin-top:2px">' + fm(val) + ' EGP</div></div>';
      };
      host.innerHTML = card('<h3 style="margin:0 0 8px">' + t('head_title') + ' <small style="font-weight:400">· ' + esc(S.period) + ' · ' + esc(st) + '</small></h3>' +
        '<div class="row" style="gap:22px;flex-wrap:wrap">' + box(t('head_gross'), gross) + box(t('head_ded'), ded) + box(t('head_net'), net, true) + '</div>' +
        '<p style="margin:10px 0 0"><small>' + (ar ? 'أرقام الشهر ده زي ما هي متسجلة في الشهر نفسه. أي تعديل بيتعمل في تبويب الشهر، والرقم ده بيتغير معاه.' : 'This month\'s own figures, as the run holds them. A change is made on the Run tab and this line follows it.') + '</small></p>');
    }, function () { host.innerHTML = card(t('err')); });
  }
  document.addEventListener('click', onClick);

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.classList || !el.classList.contains('itKind')) return;
    var lid = el.getAttribute('data-l');
    var sel = document.querySelector('.itCode[data-l="' + lid + '"]');
    if (!sel) return;
    var list = el.value === 'addition' ? ADD : DED;
    sel.innerHTML = list.map(function (c) { return '<option value="' + c + '">' + t('r_' + c) + '</option>'; }).join('');
  });


  function onClick(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-pay]') : null;
    if (!el) return;
    var v = el.getAttribute('data-pay');
    e.preventDefault();
    if (v === 'lang') {
      try { localStorage.setItem('tg_pay_lang', lang() === 'ar' ? 'en' : 'ar'); } catch (e2) {}
      var root = document.getElementById('tgPayRoot');
      if (root) { root.innerHTML = bodyHtml(); paint(); }
      return;
    }
    if (v.indexOf('tab:') === 0) { S.tab = v.slice(4); paint(); return; }
    if (v === 'readtpl') { readTpl(); return; }
    if (v === 'savemap') { saveMap(); return; }
    if (v === 'showfile') { showFile(el.getAttribute('data-r')); return; }
    if (v === 'copyask') { copyAsk(); return; }
    if (v === 'dlasks') { dlAsk(); return; }
    if (v === 'savebank') { saveBank(); return; }
    if (v === 'testbank') { testBank(); return; }
    if (v === 'new') { S.editing = {}; paint(); return; }
    if (v === 'cancel') { S.editing = null; paint(); return; }
    if (v === 'saveperson') { savePerson(el.getAttribute('data-id')); return; }
    if (v === 'edit') { editPerson(el.getAttribute('data-id')); return; }
    if (v === 'remove') { removePerson(el.getAttribute('data-id'), el.getAttribute('data-nm')); return; }
    if (v === 'restore') { restorePerson(el.getAttribute('data-id')); return; }
    if (v === 'erase') { erasePerson(el.getAttribute('data-id'), el.getAttribute('data-nm')); return; }
    if (v === 'additem') {
      var lid = el.getAttribute('data-l');
      var kind = document.querySelector('.itKind[data-l="' + lid + '"]').value;
      var code = document.querySelector('.itCode[data-l="' + lid + '"]').value;
      var amt = Number(document.querySelector('.itAmt[data-l="' + lid + '"]').value);
      var nm = document.querySelector('.itName[data-l="' + lid + '"]').value;
      sb().rpc('pay_add_item', { p_line: +lid, p_kind: kind, p_code: code, p_amount: amt,
        p_label_en: nm || null, p_label_ar: null, p_repeats: false }).then(function (r) {
        if (r.error) { alert(r.error.message); return; }
        paint();
      });
      return;
    }
    if (v === 'delitem') {
      sb().rpc('pay_del_item', { p_item: +el.getAttribute('data-i') }).then(function (r) {
        if (r.error) { alert(r.error.message); return; }
        paint();
      });
      return;
    }
    if (v === 'build') { buildMonth(); return; }
    if (v === 'saveline') { saveLine(el.getAttribute('data-l')); return; }
    if (v === 'approve') { approve(); return; }
    if (v === 'pay') { markPaid(); return; }
    if (v === 'reverse') { reverseRun(el.getAttribute('data-r')); return; }
    if (v === 'payslip') { payslip(+el.getAttribute('data-r'), +el.getAttribute('data-l')); return; }
    if (v === 'emailpayslip') { emailPayslip(+el.getAttribute('data-r'), +el.getAttribute('data-l')); return; }
    if (v === 'sheet') { sheet(+el.getAttribute('data-r')); return; }
    if (v === 'openrun') { S.tab = 'run'; S.period = el.getAttribute('data-p'); paint(); return; }
    if (v === 'clear') { clearTest(); return; }
  }

  function syncTabs() {
    var btns = document.querySelectorAll('#tgPayRoot [data-pay^="tab:"]'), i, b, k;
    for (i = 0; i < btns.length; i++) {
      b = btns[i]; k = (b.getAttribute('data-pay') || '').slice(4);
      if (k === S.tab) {
        b.classList.add('p');
        if (b.scrollIntoView) { try { b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } catch (e) {} }
      } else { b.classList.remove('p'); }
    }
  }

  function paint() {
    syncTabs();
    var box = document.getElementById('payBody');
    if (!box) return;
    /* the head line follows whatever period the screen is on, including after Build or a month change */
    paintHead();
    if (window.TGExplain) TGExplain.watch(box, function () {
      return { L: L, D: TGExplain.D.payroll, cards: TGExplain.C.payroll, CELLS: (TGExplain.CELLS||{}).payroll, lang: lang() };
    });
    if (S.tab === 'people') return paintPeople(box);
    if (S.tab === 'run') return paintRun(box);
    if (S.tab === 'file') return paintFile(box);
    if (S.tab === 'bank') return paintBank(box);
    return paintPast(box);
  }

  /* ---------------------------------------------------------------- people */
  function paintPeople(box) {
    box.innerHTML = t('loading');
    sb().from('pay_people').select('*').order('active', { ascending: false }).order('name_en').then(function (r) {
      if (r.error) { box.innerHTML = card(esc(t('err')) + '<br><small>' + esc(r.error.message) + '</small>'); return; }
      var people = r.data || [];
      var h = '';
      if (S.editing) {
        var p = S.editing || {};
        h += card('<h3>' + (p.id ? t('edit') : t('add_person')) + '</h3>' +
          '<div class="row" style="gap:8px;align-items:flex-end;flex-wrap:wrap">' +
          '<label style="font-size:12px">' + t('name_en') + '<br><input id="ppEn" value="' + esc(p.name_en || '') + '" style="min-width:160px"></label>' +
          '<label style="font-size:12px">' + t('name_ar') + '<br><input id="ppAr" value="' + esc(p.name_ar || '') + '" style="min-width:160px"></label>' +
          '<label style="font-size:12px">' + t('email_lbl') + '<br><input id="ppMail" type="email" placeholder="' + t('email_ph') + '" value="' + esc(p.email || '') + '" style="min-width:200px"></label>' +
          '</div><div class="row" style="gap:10px;flex-wrap:wrap;margin-top:8px"><div style="flex:1 1 100%;font-size:12px;opacity:.75">' + t('pp_bank_head') + ' — ' + t('pp_bank_lead') + '</div>' +
          '<label style="font-size:12px">' + t('pp_iban') + '<br><input id="ppIban" dir="ltr" value="' + esc(p.iban || '') + '" style="min-width:200px"></label>' +
          '<label style="font-size:12px">' + t('pp_acct') + '<br><input id="ppAcct" dir="ltr" value="' + esc(p.account_no || '') + '" style="min-width:150px"></label>' +
          '<label style="font-size:12px">' + t('pp_bankcode') + '<br><input id="ppBankCode" dir="ltr" value="' + esc(p.bank_code || '') + '" style="min-width:110px"></label>' +
          '<label style="font-size:12px">' + t('pp_purpose') + '<br><input id="ppPurpose" dir="ltr" value="' + esc(p.purpose_code || '') + '" style="min-width:110px"></label>' +
          '<label style="font-size:12px">' + t('basis') + '<br><select id="ppBasis">' +
            ['monthly', 'per_piece', 'per_delivery', 'per_day'].map(function (b) {
              return '<option value="' + b + '"' + (p.pay_basis === b ? ' selected' : '') + '>' + basisName(b) + '</option>';
            }).join('') + '</select></label>' +
          '<label style="font-size:12px">' + t('rate') + '<br><input id="ppRate" type="number" min="0" step="0.01" value="' + (p.rate == null ? '' : p.rate) + '" style="width:110px"></label>' +
          '<label style="font-size:12px">' + t('method') + '<br><select id="ppMethod">' +
            ['cash', 'instapay', 'bank', 'wallet'].map(function (m) {
              return '<option value="' + m + '"' + ((p.pay_method || 'cash') === m ? ' selected' : '') + '>' + methodName(m) + '</option>';
            }).join('') + '</select></label>' +
          '<label style="font-size:12px">' + t('role') + '<br><input id="ppRole" list="ppRoles" value="' + esc(p.job_role || '') + '" style="min-width:150px"><datalist id="ppRoles"><option value="Pattern maker"><option value="Manufacturing"><option value="Delivery"><option value="Admin"><option value="Chat support"></datalist></label>' +
          '<label style="font-size:12px">' + t('start') + '<br><input id="ppStart" type="date" value="' + esc(p.start_date || '') + '"></label>' +
          '<label style="font-size:12px">' + t('end') + '<br><input id="ppEnd" type="date" value="' + esc(p.end_date || '') + '"' + (p.end_date ? '' : ' disabled') + '></label>' +
          '<label style="font-size:12px;display:flex;gap:6px;align-items:center;padding-bottom:4px"><input type="checkbox" id="ppStill"' + (p.end_date ? '' : ' checked') + '> ' + t('still') + '</label>' +
          '</div>' +
          '<div class="row" style="gap:12px;align-items:flex-end;margin-top:8px;flex-wrap:wrap">' +
          '<label style="font-size:12px;display:flex;gap:6px;align-items:center"><input type="checkbox" id="ppIns"' + (p.si_insured ? ' checked' : '') + '> ' + t('insured') + '</label>' +
          '<label style="font-size:12px">' + t('si_wage') + '<br><input id="ppSiWage" type="number" min="0" step="0.01" value="' + (p.si_wage == null ? '' : p.si_wage) + '" style="width:120px"></label>' +
          '<label style="font-size:12px;display:flex;gap:6px;align-items:center"><input type="checkbox" id="ppTax"' + (p.tax_registered ? ' checked' : '') + '> ' + t('taxed') + '</label>' +
          '</div>' +
          '<div class="row" style="gap:8px;margin-top:8px"><button class="b p" data-pay="saveperson" data-id="' + (p.id || '') + '">' + t('save') + '</button>' +
          '<button class="b" data-pay="cancel">' + t('cancel') + '</button></div>');
      } else {
        h += card('<button class="b p" data-pay="new">' + t('add_person') + '</button>');
      }
      if (!people.length && !S.editing) h += card(sub(t('no_people')));
      else if (people.length) {
        h += card(sub(t('lead_people')) + tbl([t('person'), t('basis'), t('rate'), t('method'), t('start'), '', ''], people.map(function (p) {
          var nm = (lang() === 'ar' ? (p.name_ar || p.name_en) : p.name_en) || '';
          return [esc(nm) + (p.active ? '' : ' <span class="tag">' + t('archived_tag') + '</span>') +
                  (p.job_role ? '<br><small style="opacity:.65">' + esc(p.job_role) + '</small>'
                              : ' <span class="tag" style="border-color:#e74c3c;color:#e74c3c">' + t('no_role') + '</span>'),
                  basisName(p.pay_basis), p.rate == null ? '<span style="color:#e74c3c">—</span>' : fm(p.rate),
                  methodName(p.pay_method),
                  esc(p.start_date || '') + (p.end_date ? ' → ' + esc(p.end_date) : (p.start_date ? ' · ' + t('still') : '')),
                  p.active ? '<button class="b" data-pay="edit" data-id="' + p.id + '">' + t('edit') + '</button>' : '',
                  p.active
                    ? '<button class="b" data-pay="remove" data-id="' + p.id + '" data-nm="' + esc(nm) + '">' + t('del') + '</button>'
                    : '<button class="b" data-pay="restore" data-id="' + p.id + '">' + t('restore') + '</button> <button class="b" data-pay="erase" data-id="' + p.id + '" data-nm="' + esc(nm) + '">' + t('erase') + '</button>'];
        })));
      }
      box.innerHTML = h + ratesCard();
      var _st = document.getElementById('ppStill'), _en = document.getElementById('ppEnd');
      if (_st && _en) _st.onchange = function () { _en.disabled = _st.checked; if (_st.checked) _en.value = ''; };
      ratesFill();
    });
  }

  /* The figures the payroll uses, with the date each set took effect. Read from pay_rates so a
     change of law is a new dated row, never an edit that would rewrite an old payslip. */
  function ratesCard() {
    return '<div class="card" id="payRatesCard"><h3>' + t('rates') + '</h3>' + sub(t('rates_lead')) +
      '<div id="payRates">' + t('loading') + '</div></div>';
  }
  function ratesFill() {
    var el = document.getElementById('payRates');
    if (!el) return;
    sb().from('pay_rates').select('*').order('effective_from', { ascending: false }).limit(6).then(function (r) {
      if (r.error || !r.data) { el.innerHTML = '<small>' + esc((r.error && r.error.message) || '') + '</small>'; return; }
      el.innerHTML = r.data.map(function (x) {
        var bands = (x.bands || []).map(function (b) {
          var up = (b[0] == null || b[0] === '') ? '∞' : num(b[0]).toLocaleString('en-US');
          return up + ' → ' + (num(b[1]) * 100).toFixed(1) + '%';
        }).join(' · ');
        return '<div style="border-top:1px solid var(--line);padding:7px 0;font-size:13px">' +
          '<b>' + t('eff_from') + ' ' + esc(x.effective_from) + '</b><br>' +
          (lang() === 'ar' ? 'تأمينات: ' : 'Insurance: ') + (num(x.si_employee) * 100).toFixed(2) + '% / ' +
          (num(x.si_employer) * 100).toFixed(2) + '% · ' + t('si_band') + ' ' + fm(x.si_floor, 0) + ' – ' + fm(x.si_cap, 0) + '<br>' +
          t('exemption') + ': ' + fm(x.exemption, 0) + '<br>' +
          '<small style="opacity:.75">' + t('bands') + ': ' + esc(bands) + '</small></div>';
      }).join('');
    });
  }
  function editPerson(id) {
    sb().from('pay_people').select('*').eq('id', +id).maybeSingle().then(function (r) {
      S.editing = r.data || {}; paint();
    });
  }
  function savePerson(id) {
    var g = function (x) { var e = document.getElementById(x); return e ? e.value : ''; };
    var row = {
      name_en: g('ppEn').trim(), name_ar: g('ppAr').trim() || null, pay_basis: g('ppBasis'),
      rate: g('ppRate') === '' ? null : num(g('ppRate')), pay_method: g('ppMethod'),
      start_date: g('ppStart') || null,
      end_date: (document.getElementById('ppStill') || {}).checked ? null : (g('ppEnd') || null),
      si_insured: !!(document.getElementById('ppIns') || {}).checked,
      si_wage: g('ppSiWage') === '' ? null : num(g('ppSiWage')),
      tax_registered: !!(document.getElementById('ppTax') || {}).checked,
      job_role: (g('ppRole') || '').trim() || null,
      email: (g('ppMail') || '').trim() || null,
      iban: (g('ppIban') || '').trim() || null,
      account_no: (g('ppAcct') || '').trim() || null,
      bank_code: (g('ppBankCode') || '').trim() || null,
      purpose_code: (g('ppPurpose') || '').trim() || null
    };
    if (!row.name_en) { alert(t('name_en')); return; }
    if (!row.pay_method) { alert(t('method_required')); return; }
    var q = id ? sb().from('pay_people').update(row).eq('id', +id) : sb().from('pay_people').insert(row);
    q.then(function (r) {
      if (r.error) return alert(r.error.message);
      S.editing = null; paint();
    });
  }
  /* Deleting a person: gone if they were never paid, archived if they were, because their wages
     are already in the books and a paid month must keep a name against it. */
  function removePerson(id, nm) {
    if (!confirm(t('confirm_del'))) return;
    sb().rpc('pay_remove_person', { p_id: +id }).then(function (r) {
      if (r.error) return alert(r.error.message);
      var a = (r.data && r.data.action) || 'deleted';
      alert(a === 'archived' ? t('archived_kept') : t('erased'));
      paint();
    });
  }
  function restorePerson(id) {
    sb().rpc('pay_restore_person', { p_id: +id }).then(function (r) {
      if (r.error) return alert(r.error.message);
      paint();
    });
  }
  /* The deliberate erase: needs the name typed, and it never touches the journal. */
  function erasePerson(id, nm) {
    var typed = prompt(t('confirm_erase') + '\n' + nm, '');
    if (typed == null) return;
    sb().rpc('pay_delete_person', { p_id: +id, p_typed: typed }).then(function (r) {
      if (r.error) return alert(r.error.message);
      alert(t('erased_kept'));
      paint();
    });
  }

  /* ---------------------------------------------------------------- this month */
  function paintRun(box) {
    box.innerHTML = t('loading');
    sb().from('pay_runs').select('*').eq('period', S.period).in('status', ['draft', 'approved', 'paid']).maybeSingle().then(function (r) {
      var run = r.data;
      if (!run) {
        box.innerHTML = card('<div class="row" style="align-items:flex-end;gap:8px">' +
          '<label style="font-size:12px">' + t('month') + '<br><input id="payPeriod" type="month" value="' + esc(S.period) + '"></label>' +
          '<button class="b p" data-pay="build">' + t('build') + '</button></div>' +
          sub(lang() === 'ar' ? 'لا يوجد شهر مجهّز لهذا الشهر بعد.' : 'No run has been made for this month yet.'));
        return;
      }
      S.run = run;
      /* What has already been emailed for this month, read with the lines so the row can say it
         without a second tap: sent to whom and when, or that the last try failed and why. */
      var sendsP = sb().from('pay_slip_sends').select('*').eq('run_id', run.id).then(function (x) { return x.data || []; }, function () { return []; });
      Promise.all([sb().from('pay_lines').select('*').eq('run_id', run.id).order('name_en'), sendsP]).then(function (both) {
        var lr = both[0], sends = both[1] || [];
        if (lr.error) { box.innerHTML = card(esc(t('err')) + '<br><small>' + esc(lr.error.message) + '</small>'); return; }
        var lines = lr.data || [];
        var sentBy = {};
        sends.forEach(function (x) { var k = x.line_id; if (!sentBy[k] || String(x.created_at) > String(sentBy[k].created_at)) sentBy[k] = x; });
        var ids = lines.map(function (l) { return l.id; });
        return sb().from('pay_items').select('*').in('line_id', ids.length ? ids : [0]).then(function (ir) {
        var items = ir.data || [];
        var draft = run.status === 'draft';
        var bad = lines.filter(function (l) { return l.incomplete; });
        var h = card(sub(t('lead_run')) + '<div class="row" style="align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
          '<div><b>' + esc(run.period) + '</b> · ' + t('status_' + run.status) +
          (run.paid_on ? ' · ' + t('paid_on') + ' ' + esc(run.paid_on) : '') + '</div>' +
          '<div class="row" style="gap:6px">' +
          (draft ? '<button class="b" data-pay="build">' + t('rebuild') + '</button>' : '') +
          (run.status === 'draft' && lines.length && !bad.length ? '<button class="b p" data-pay="approve">' + t('approve') + '</button>' : '') +
          (run.status === 'approved' ? '<button class="b p" data-pay="pay">' + t('pay') + '</button>' : '') +
          (run.status !== 'reversed' ? '<button class="b" data-pay="sheet" data-r="' + run.id + '">' + t('summary') + '</button>' : '') +
          (run.status === 'approved' || run.status === 'paid' ? '<button class="b" data-pay="reverse" data-r="' + run.id + '">' + t('reverse') + '</button>' : '') +
          '</div></div>' +
          (draft ? '<div style="margin-top:10px">' + sub(t('draft_note')) + '</div>' : '') +
          (bad.length ? '<div class="card" style="border-color:#c9a24b;margin-top:10px"><b>' + t('incomplete') + '</b><br>' +
            bad.map(function (l) { return esc(l.name_en) + ': ' + esc(l.incomplete); }).join('<br>') + '</div>' : ''));

        if (!lines.length) { box.innerHTML = h + card(sub(t('empty_run'))); return; }

        var rows = lines.map(function (l) {
          var nm = (lang() === 'ar' ? (l.name_ar || l.name_en) : l.name_en);
          var counted = l.basis !== 'monthly';
          return [esc(nm) + '<br><small style="opacity:.65">' + basisName(l.basis) + ' · ' + fm(l.rate) + '</small>',
            counted
              ? (draft ? '<input class="plCount" data-l="' + l.id + '" type="number" min="0" step="1" value="' + (l.count == null ? '' : l.count) + '" style="width:80px">' : (l.count == null ? '—' : fm(l.count, 0)))
              : '—',
            fm(l.gross), fm(l.si_employee), fm(l.payroll_tax),
            draft ? '<input class="plAdv" data-l="' + l.id + '" type="number" min="0" step="0.01" value="' + num(l.advance) + '" style="width:90px">' : fm(l.advance),
            draft ? '<input class="plOth" data-l="' + l.id + '" type="number" min="0" step="0.01" value="' + num(l.other_deduction) + '" style="width:90px">' : fm(l.other_deduction),
            '<b>' + fm(l.net) + '</b>',
            draft ? '<button class="b" data-pay="saveline" data-l="' + l.id + '">' + t('save') + '</button>' +
                    '<br><small style="opacity:.7;font-size:11px">' + t('inv_wait') + '</small>'
                  : '<button class="b" data-pay="payslip" data-r="' + run.id + '" data-l="' + l.id + '">&#8681; ' + t('inv_ready') + '</button>' +
                    '<br><button class="b" data-pay="emailpayslip" data-r="' + run.id + '" data-l="' + l.id + '">&#9993; ' + t('email_btn') + '</button>' +
                    (function () {
                      var sd = sentBy[l.id];
                      if (!sd) return '<br><small style="opacity:.7;font-size:11px">' + t('sent_no') + '</small>';
                      if (sd.status === 'failed') return '<br><small style="color:#e74c3c;font-size:11px">' + t('sent_fail') + ': ' + esc(sd.error || '') + '</small>';
                      return '<br><small style="color:#2e7d32;font-size:11px">' + t('sent_ok') + ' ' + esc(sd.to_email) + ' · ' + esc(String(sd.sent_at || '').slice(0, 10)) + '</small>';
                    })()];
        });
        rows.push(['<b>' + t('total') + '</b>', '', '<b>' + fm(run.gross) + '</b>', fm(run.si_employee), fm(run.payroll_tax),
                   fm(run.advances), fm(run.other_deductions), '<b>' + fm(run.net) + '</b>', '']);
        var byRole = {};
        lines.forEach(function (l) {
          var k = l.job_role || t('no_role');
          byRole[k] = byRole[k] || { n: 0, gross: 0, net: 0 };
          byRole[k].n++; byRole[k].gross += num(l.gross); byRole[k].net += num(l.net);
        });
        var roleRows = Object.keys(byRole).sort().map(function (k) {
          return [esc(k), byRole[k].n, fm(byRole[k].gross), fm(byRole[k].net)];
        });
        roleRows.push(['<b>' + t('total') + '</b>', lines.length, '<b>' + fm(run.gross) + '</b>', '<b>' + fm(run.net) + '</b>']);
        box.innerHTML = h + card(tbl([t('person'), t('count'), t('gross'), t('si_ee'), t('ptax'), t('advance'), t('other'), t('net'), ''], rows)) +
          card('<h3>' + t('by_role') + '</h3>' + tbl([t('role'), t('person'), t('gross'), t('net')], roleRows)) +
          itemsCard(lines, items, draft);
        });
      });
    });
  }
  var ADD = ['bonus', 'incentive', 'overtime', 'reimbursement', 'custom'];
  var DED = ['advance', 'absence', 'penalty', 'damage', 'custom'];

  function itemsCard(lines, items, draft) {
    if (!lines.length) return '';
    var by = {};
    items.forEach(function (i) { (by[i.line_id] = by[i.line_id] || []).push(i); });
    var blocks = lines.map(function (l) {
      var mine = by[l.id] || [];
      var list = mine.length ? mine.map(function (i) {
        return '<div class="row" style="gap:6px;align-items:center;justify-content:space-between">' +
          '<div>' + (i.kind === 'addition' ? '<b>+</b> ' : '<b>-</b> ') +
          esc(i.code === 'custom' ? (i.label_en || i.label_ar || t('custom')) : t('r_' + i.code)) +
          ' &middot; ' + fm(i.amount) + ' EGP</div>' +
          (draft ? '<button class="b" data-pay="delitem" data-i="' + i.id + '">' + t('remove') + '</button>' : '') +
          '</div>';
      }).join('') : '<div style="font-size:12px;opacity:.6">' + t('no_items') + '</div>';
      var adder = draft ? '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:flex-end;margin-top:8px">' +
        '<label style="font-size:12px">' + t('item_kind') + '<br><select class="itKind" data-l="' + l.id + '">' +
          '<option value="addition">' + t('addition') + '</option><option value="deduction">' + t('deduction') + '</option></select></label>' +
        '<label style="font-size:12px">' + t('item_reason') + '<br><select class="itCode" data-l="' + l.id + '">' +
          ADD.map(function (c) { return '<option value="' + c + '">' + t('r_' + c) + '</option>'; }).join('') +
        '</select></label>' +
        '<label style="font-size:12px">' + t('item_amount') + '<br><input class="itAmt" data-l="' + l.id + '" type="number" min="0" step="0.01" style="width:100px"></label>' +
        '<label style="font-size:12px">' + t('item_name') + '<br><input class="itName" data-l="' + l.id + '" style="min-width:120px"></label>' +
        '<button class="b" data-pay="additem" data-l="' + l.id + '">' + t('item_add') + '</button></div>' : '';
      return '<div style="padding:10px 0;border-bottom:1px solid var(--line)">' +
        '<div style="font-weight:600;margin-bottom:6px">' + esc(l.name_en) + '</div>' + list + adder + '</div>';
    }).join('');
    return card('<h3>' + t('items_title') + '</h3>' + sub(t('items_lead')) + blocks);
  }

  function buildMonth() {
    var el = document.getElementById('payPeriod');
    if (el && el.value) S.period = el.value;
    sb().rpc('pay_prepare', { p_period: S.period }).then(function (r) {
      if (r.error) return alert(r.error.message);
      paint();
    });
  }
  function saveLine(id) {
    var c = document.querySelector('.plCount[data-l="' + id + '"]');
    var a = document.querySelector('.plAdv[data-l="' + id + '"]');
    var o = document.querySelector('.plOth[data-l="' + id + '"]');
    sb().rpc('pay_set_line', {
      p_line: +id,
      p_count: c && c.value !== '' ? num(c.value) : null,
      p_advance: a ? num(a.value) : 0,
      p_other: o ? num(o.value) : 0,
      p_note: null
    }).then(function (r) {
      if (r.error) return alert(r.error.message);
      paint();
    });
  }
  function approve() {
    if (!confirm(t('confirm_approve'))) return;
    sb().rpc('pay_approve', { p_run: S.run.id }).then(function (r) {
      if (r.error) return alert(r.error.message);
      paint();
    });
  }
  function markPaid() {
    if (!confirm(t('confirm_pay'))) return;
    var d = new Date().toISOString().slice(0, 10);
    sb().rpc('pay_mark_paid', { p_run: S.run.id, p_on: d }).then(function (r) {
      if (r.error) return alert(r.error.message);
      paint();
    });
  }
  function reverseRun(id) {
    if (!confirm(t('confirm_reverse'))) return;
    sb().rpc('pay_reverse', { p_run: +id, p_reason: null }).then(function (r) {
      if (r.error) return alert(r.error.message);
      paint();
    });
  }

  /* ---------------------------------------------------------------- past months */
  /* ------------------------------------------------------------------ salary file
     He brings the bank's own template; we never invent its columns. The mapping is his, the order
     is the template's, and the export refuses rather than writing a blank the bank would reject. */
  /* The list he takes to the bank, on screen and in both languages, so he can open it at the
     counter instead of scrolling a chat. */
  var ASK = [
    ["file", "Business Online access with the payroll and bulk payments module switched on.", "دخول Business Online ومعه موديول المرتبات والمدفوعات الجماعية مفتوح."],
    ["file", "The salary transfer template file itself, and which file types they accept (xlsx, csv, txt).", "ملف قالب تحويل المرتبات نفسه، وأنهي أنواع ملفات بيقبلوها (xlsx أو csv أو txt)."],
    ["file", "The column specification for that template: every column, its order, and which are mandatory.", "مواصفات أعمدة القالب: كل عمود وترتيبه وأنهي إلزامي."],
    ["file", "Whether beneficiaries must be pre-registered before a file is accepted, and how long that takes.", "هل لازم المستفيدين يتسجلوا قبل ما الملف يتقبل، وده بياخد قد إيه."],
    ["file", "The debit account for salaries, its IBAN, and the currency the file must be in.", "الحساب اللي المرتبات بتتخصم منه، والـ IBAN بتاعه، والعملة اللي الملف لازم يكون بيها."],
    ["file", "The limits per file and per transfer, the daily cutoff time, and the fee per transfer.", "حدود الملف والتحويل الواحد، وميعاد آخر اليوم، والمصاريف على كل تحويل."],
    ["file", "Who uploads the file and who authorizes it, and whether two people are required.", "مين يرفع الملف ومين يعتمده، وهل لازم اتنين."],
    ["file", "Whether the same file can be sent by API instead of uploaded by hand.", "هل نفس الملف ينفع يتبعت بالـ API بدل ما يترفع بإيد."],
    ["api", "Enrolment: how to register the company for the payments API.", "التسجيل: إزاي الشركة تتسجل في API المدفوعات."],
    ["api", "Sandbox and production base URLs, and the API version they are on.", "عناوين السيرفر للتجربة والحقيقي، وإصدار الـ API اللي شغالين عليه."],
    ["api", "Authentication method: OAuth client credentials or certificates, and what each needs.", "طريقة الدخول: OAuth بكود العميل والشهادة، وكل واحدة محتاجة إيه."],
    ["api", "The company or organisation ID they will issue, and the debit account identifier they use.", "كود الشركة اللي هيدوه، ومعرّف الحساب اللي بيتخصم منه."],
    ["api", "The payment endpoints: single transfer and bulk file, with the required fields for each.", "لينكات الدفع: تحويل واحد وملف جماعي، والحقول المطلوبة في كل واحد."],
    ["api", "The beneficiary endpoint: how to add, check and remove a beneficiary.", "لينك المستفيدين: إضافة ومراجعة وإزالة مستفيد."],
    ["api", "Callbacks: the URL they will call, and how they sign it so we can verify it came from them.", "الرجوع: اللينك اللي هينادوا عليه، وإزاي بيوقّعوه عشان نتأكد إنه منهم."],
    ["api", "IP whitelisting: which addresses we must give them.", "تحديد الـ IP: أنهي عناوين لازم نديهالهم."],
    ["api", "Sandbox credentials: client ID, client secret and a test certificate.", "بيانات التجربة: كود العميل، والسري، وشهادة تجربة."],
    ["api", "Onboarding documents they need from the company, and any setup or monthly fees.", "الأوراق اللي محتاجينها من الشركة، وأي مصاريف تأسيس أو شهرية."],
  ];

  var FIELDS = ['name', 'acct', 'bank', 'amt', 'cur', 'ref', 'purpose'];

  function fieldLabel(f) { return f ? t('fl_' + f) : t('fl_none'); }

  function parseTpl(txt) {
    var lines = String(txt || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (!lines.length) return null;
    var split = function (l) { return (l.indexOf('\t') >= 0 ? l.split('\t') : l.split(',')).map(function (x) { return x.trim().replace(/^"|"$/g, ''); }); };
    return { head: split(lines[0]), sample: lines[1] ? split(lines[1]) : [] };
  }

  function paintFile(box) {
    box.innerHTML = t('loading');
    Promise.all([
      sb().from('pay_salary_map').select('*').eq('bank', 'cib').order('ord'),
      sb().from('pay_runs').select('id,period,status').in('status', ['approved', 'paid']).order('period', { ascending: false }).limit(24)
    ]).then(function (res) {
      var map = (res[0] && res[0].data) || [];
      var runs = (res[1] && res[1].data) || [];
      var h = card('<h3>' + t('tab_file') + '</h3>' + sub(t('f_lead')) +
        '<details style="margin-top:6px"><summary style="font-size:12px;opacity:.72;cursor:pointer">' + t('f_more') + '</summary>' +
        '<p style="font-size:12px;opacity:.72;margin:6px 0 0">' + t('f_more_body') + '</p></details>');
      var example = '<pre dir="ltr" style="font-size:11.5px;line-height:1.5;background:#f4efe3;border:1px solid var(--line);border-radius:8px;padding:8px;overflow-x:auto;margin:6px 0 0">' +
        'Beneficiary Name,Account Number,Bank Code,Amount,Currency,Reference,Purpose\n' +
        'Mahmoud Yahya,1000123456789012,CIB,16540.66,EGP,2026-12 · PAY-2026-12-001,SALARY</pre>';
      if (!map.length) {
        /* No file, no box: a person who has not been to the bank yet should read why and stop,
           not stare at an input waiting for something they do not have. */
        h += card('<h3>' + t('f_notyet') + '</h3>' + sub(t('f_notyet_lead')) +
          '<div style="margin-top:8px;font-size:12px;opacity:.8">' + t('f_example') + '</div>' + example);
      } else {
        h += card('<h3>' + t('f_steps') + '</h3>' +
          '<textarea id="tplBox" rows="4" style="width:100%" dir="ltr" placeholder="Beneficiary Name,Account Number,Bank Code,Amount,Currency,Reference,Purpose"></textarea>' +
          '<div style="margin-top:8px"><button class="b p" data-pay="readtpl">' + t('f_read') + '</button></div>' +
          '<div style="margin-top:10px;font-size:12px;opacity:.8">' + t('f_example') + '</div>' + example);
        var rows = map.map(function (m) {
          var sel = '<select class="mapSel" data-col="' + esc(m.col) + '" style="width:100%">' +
            '<option value=""' + (!m.field ? ' selected' : '') + '>' + t('fl_none') + '</option>' +
            FIELDS.map(function (f) { return '<option value="' + f + '"' + (m.field === f ? ' selected' : '') + '>' + esc(t('fl_' + f)) + '</option>'; }).join('') +
            '</select>';
          return '<div class="bk-role"><div class="bk-role-what">' + esc(m.col) + (m.sample ? ' <span style="opacity:.6">· ' + esc(m.sample) + '</span>' : '') + '</div>' + sel + '</div>';
        }).join('');
        h += card('<h3>' + t('f_map') + '</h3>' + rows +
          '<div style="margin-top:8px"><button class="b p" data-pay="savemap">' + t('f_save_map') + '</button></div>');
        if (!runs.length) { h += card(sub(t('f_no_run'))); }
        else {
          var opts = runs.map(function (r) { return '<option value="' + r.id + '">' + esc(r.period + ' · ' + t('status_' + r.status)) + '</option>'; }).join('');
          h += card('<h3>' + t('f_run') + '</h3>' + sub(t('f_only_approved')) +
            '<select id="fileRun" style="width:100%">' + opts + '</select>' +
            '<div class="row" style="gap:8px;margin-top:8px"><button class="b p" data-pay="showfile">' + t('f_show') + '</button></div>' +
            '<div id="fileOut" style="margin-top:10px"></div>');
        }
      }
      box.innerHTML = h;
    });
  }

  function readTpl() {
    var el = document.getElementById('tplBox');
    var p2 = parseTpl(el && el.value);
    if (!p2 || !p2.head.length) { alert(t('f_none')); return; }
    /* The template is replaced whole: a stale column from a previous bank file would silently
       shift every value one place to the right. */
    sb().from('pay_salary_map').delete().eq('bank', 'cib').then(function () {
      var rows = p2.head.map(function (c, i) { return { bank: 'cib', ord: i, col: c, field: '', sample: p2.sample[i] || null }; });
      sb().from('pay_salary_map').insert(rows).then(function (r) {
        if (r && r.error) return alert(r.error.message);
        paint();
      });
    });
  }

  function saveMap() {
    var sels = document.querySelectorAll('.mapSel'), i, el;
    var jobs = [];
    for (i = 0; i < sels.length; i++) {
      el = sels[i];
      jobs.push(sb().from('pay_salary_map').update({ field: el.value || '' }).eq('bank', 'cib').eq('col', el.getAttribute('data-col')));
    }
    Promise.all(jobs).then(function (rs) {
      var bad = rs.filter(function (r) { return r && r.error; })[0];
      if (bad) return alert(bad.error.message);
      alert(t('f_saved')); paint();
    });
  }

  /* What one row of the file carries, from the line and the person. A missing value is returned as
     null, never as an empty string, so the export can refuse and name it. */
  function rowFor(line, person, run, field) {
    var ar2 = lang() === 'ar';
    if (field === 'name') return ar2 ? (person.name_ar || person.name_en || null) : (person.name_en || null);
    if (field === 'acct') return (person.iban || person.account_no || null);
    if (field === 'bank') return (person.bank_code || null);
    if (field === 'amt') return fm(line.net);
    if (field === 'cur') return 'EGP';
    if (field === 'ref') return (run ? run.period : '') + (line.invoice_no ? ' · ' + line.invoice_no : '');
    if (field === 'purpose') return (person.purpose_code || null);
    return null;
  }

  function buildFile(runId, cb) {
    sb().from('pay_salary_map').select('*').eq('bank', 'cib').order('ord').then(function (mr) {
      var map = (mr.data || []).filter(function (m) { return m.field; });
      if (!map.length) return cb(t('f_none'), null);
      sb().from('pay_runs').select('*').eq('id', +runId).maybeSingle().then(function (rr) {
        var run = rr.data;
        if (!run) return cb(t('f_no_run'), null);
        Promise.all([
          sb().from('pay_lines').select('*').eq('run_id', run.id).order('name_en'),
          sb().from('pay_people').select('*')
        ]).then(function (res) {
          var lines = res[0].data || [], people = res[1].data || [];
          var by = {};
          people.forEach(function (p) { by[p.id] = p; });
          var gaps = [];
          var rows = lines.map(function (l) {
            var p = by[l.person_id] || {};
            var cells = map.map(function (m) {
              var v = rowFor(l, p, run, m.field);
              if (v == null || v === '') gaps.push((p.name_en || l.name_en) + ' · ' + m.col);
              return v == null ? '' : v;
            });
            return cells;
          });
          if (gaps.length) return cb(t('f_refuse'), { gaps: gaps });
          var csv = [map.map(function (m) { return m.col; })].concat(rows).map(function (r) {
            return r.map(function (c) { return /[",\n]/.test(String(c)) ? '"' + String(c).replace(/"/g, '""') + '"' : String(c); }).join(',');
          }).join('\r\n');
          cb(null, { csv: csv, head: map.map(function (m) { return m.col; }), rows: rows, run: run });
        });
      });
    });
  }

  function showFile(runId) {
    var sel = document.getElementById('fileRun');
    var id = runId || (sel && sel.value);
    var out = document.getElementById('fileOut');
    if (!id || !out) return;
    buildFile(id, function (err, res) {
      if (err) {
        out.innerHTML = '<div class="card" style="border-color:#b4482a">' + esc(err) +
          (res && res.gaps ? '<ul>' + res.gaps.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
        return;
      }
      var head = '<tr>' + res.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr>';
      var body = res.rows.slice(0, 5).map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('');
      out.innerHTML = card(sub(t('f_download')) + '<div style="overflow-x:auto"><table class="tb"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
        '<div style="margin-top:8px"><button class="b p" id="fileDl">' + t('f_download') + '</button></div>');
      var dl = document.getElementById('fileDl');
      if (dl) dl.onclick = function () {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['\ufeff' + res.csv], { type: 'text/csv;charset=utf-8' }));
        a.download = 'cib-salary-' + (res.run ? res.run.period : 'month') + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
      };
    });
  }

  /* ------------------------------------------------------------------ bank connection
     Status only. A secret that can move money never sits in a page or in a readable table. */
  var BANK = [
    ['base_url_sandbox', 'b_url_s', false, true],
    ['base_url_live', 'b_url_l', false, true],
    ['company_id', 'b_comp', false, true],
    ['client_id', 'b_client', false, true],
    ['client_secret', 'b_secret', true, true],
    ['signing_cert', 'b_cert', true, true],
    ['debit_account', 'b_debit', false, true],
    ['callback_url', 'b_cb', false, true],
    ['api_version', 'b_ver', false, false]
  ];

  function paintBank(box) {
    box.innerHTML = t('loading');
    sb().from('pay_bank_field').select('*').eq('bank', 'cib').then(function (r) {
      var rows = (r.data || []), by = {};
      rows.forEach(function (x) { by[x.key] = x; });
      var blocks = BANK.map(function (b) {
        var key = b[0], lab = b[1], secret = b[2], req = b[3];
        var rec = by[key] || {};
        var set = !!(rec.set_at || (rec.value && String(rec.value).trim()));
        var state = set ? '<span style="color:#2f7d4f">' + t('b_set') + '</span>' : '<span style="color:#b4482a">' + t('b_notset') + '</span>';
        var input = secret
          ? '<div style="font-size:12px;opacity:.72;margin:6px 0">' + t('b_secret_line') + '</div>'
          : '<input class="bankIn" data-k="' + key + '" value="' + esc(rec.value || '') + '" dir="ltr" style="width:100%" placeholder="' + esc(t('b_hint')) + '">';
        return '<div class="bk-role"><div class="bk-role-what">' + esc(t(lab)) + (req ? ' *' : '') + ' — ' + state + '</div>' + input + '</div>';
      }).join('');
      var ar3 = lang() === 'ar';
      var ask = function (kind) {
        return ASK.filter(function (a) { return a[0] === kind; }).map(function (a) {
          return '<li>' + esc(ar3 ? a[2] : a[1]) + '</li>';
        }).join('');
      };
      var askText = function () {
        return t('ask_file_h') + '\n' + ASK.filter(function (a) { return a[0] === 'file'; }).map(function (a, i) { return (i + 1) + '. ' + (ar3 ? a[2] : a[1]); }).join('\n') +
               '\n\n' + t('ask_api_h') + '\n' + ASK.filter(function (a) { return a[0] === 'api'; }).map(function (a, i) { return (i + 1) + '. ' + (ar3 ? a[2] : a[1]); }).join('\n');
      };
      var askCard = card('<h3>' + t('ask_head') + '</h3>' + sub(t('ask_lead')) +
        '<h4 style="margin:10px 0 4px">' + t('ask_file_h') + '</h4><ol style="margin:0;padding-inline-start:20px">' + ask('file') + '</ol>' +
        '<h4 style="margin:12px 0 4px">' + t('ask_api_h') + '</h4><ol style="margin:0;padding-inline-start:20px">' + ask('api') + '</ol>' +
        '<div class="row" style="gap:8px;margin-top:10px"><button class="b" data-pay="copyask">' + t('ask_copy') + '</button>' +
        '<button class="b" data-pay="dlasks">' + t('ask_dl') + '</button></div>');
      window.__tgAskText = askText;
      var anySet = rows.some(function (x) { return x.set_at || (x.value && String(x.value).trim()); });
      box.innerHTML = askCard + card('<h3>' + t('tab_bank') + ' · CIB</h3>' + sub(t('b_lead')) +
        (anySet ? '' : '<p style="font-size:12px;opacity:.8;margin:0 0 8px">' + t('f_notyet_lead') + '</p>') + blocks +
        '<div class="row" style="gap:8px;margin-top:8px"><button class="b p" data-pay="savebank">' + t('b_save') + '</button>' +
        '<button class="b" data-pay="testbank">' + t('b_test') + '</button></div><div id="bankOut" style="margin-top:8px"></div>') +
        card(sub(t('b_secret_line'))) +
        '<div id="bankFileHost"></div>';
      var host = document.getElementById('bankFileHost');
      if (host) paintFile(host);
    });
  }

  function copyAsk() {
    var txt = window.__tgAskText ? window.__tgAskText() : '';
    var done = function () { alert(t('ask_copied')); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, done);
    else {
      var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove(); done();
    }
  }

  function dlAsk() {
    var txt = window.__tgAskText ? window.__tgAskText() : '';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + txt], { type: 'text/plain;charset=utf-8' }));
    a.download = 'cib-what-to-ask-for.txt';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function saveBank() {
    var ins = document.querySelectorAll('.bankIn'), i, el, jobs = [];
    for (i = 0; i < ins.length; i++) {
      el = ins[i];
      var val = el.value.trim();
      jobs.push(sb().from('pay_bank_field').upsert({ bank: 'cib', key: el.getAttribute('data-k'), value: val || null, set_at: val ? new Date().toISOString() : null }, { onConflict: 'bank,key' }));
    }
    Promise.all(jobs).then(function (rs) {
      var bad = rs.filter(function (r) { return r && r.error; })[0];
      if (bad) return alert(bad.error.message);
      paint();
    });
  }

  function testBank() {
    var out = document.getElementById('bankOut');
    sb().from('pay_bank_field').select('*').eq('bank', 'cib').then(function (r) {
      var by = {};
      (r.data || []).forEach(function (x) { by[x.key] = x; });
      var missing = BANK.filter(function (b) { return b[3]; }).filter(function (b) {
        var rec = by[b[0]] || {};
        return !(rec.set_at || (rec.value && String(rec.value).trim()));
      }).map(function (b) { return t(b[1]); });
      if (out) out.innerHTML = missing.length
        ? '<div class="card" style="border-color:#b4482a">' + esc(t('b_need')) + '<ul>' + missing.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>'
        : '<div class="card">' + esc(t('b_ready')) + '</div>';
    });
  }

  function paintPast(box) {
    box.innerHTML = t('loading');
    sb().from('pay_runs').select('*').order('period', { ascending: false }).limit(48).then(function (r) {
      if (r.error) { box.innerHTML = card(esc(t('err')) + '<br><small>' + esc(r.error.message) + '</small>'); return; }
      var runs = r.data || [];
      if (!runs.length) { box.innerHTML = card(sub(t('no_runs'))); return; }
      box.innerHTML = card(sub(t('lead_past')) + tbl([t('month'), t('status'), t('gross'), t('net'), ''], runs.map(function (x) {
        return ['<a href="#" data-pay="openrun" data-p="' + esc(x.period) + '" style="white-space:nowrap">' + esc(x.period) + '</a>',
                t('status_' + x.status), fm(x.gross), fm(x.net),
                (x.status === 'approved' || x.status === 'paid' || x.status === 'reversed')
                  ? '<button class="b" data-pay="sheet" data-r="' + x.id + '">' + t('summary') + '</button> ' +
                    '<button class="b" data-pay="openrun" data-p="' + esc(x.period) + '">' + t('invoices_btn') + '</button>'
                  : '<small style="opacity:.7;font-size:11px">' + t('inv_wait') + '</small>'];
      }))) + clearCard();
    });
  }

  /* The testing reset, drawn after the months so it never appears before the list it sits under. */
  function clearCard() {
    return '<div class="card" id="payClear" style="border-color:#e74c3c;margin-top:18px">' +
      '<h3 style="margin:0 0 6px">' + t('clear_title') + '</h3>' +
      '<p style="font-size:12px;opacity:.75;margin:0 0 8px">' + t('clear_lead') + '</p>' +
      '<button class="b" data-pay="clear">' + t('clear_btn') + '</button></div>';
  }

  function clearTest() {
    var typed = prompt(t('clear_type'), '');
    if (typed == null) return;
    sb().rpc('pay_clear_test_data', { p_typed: typed }).then(function (r) {
      if (r.error) return alert(r.error.message);
      var d = r.data || {};
      alert(t('clear_done') + ': ' + (d.people || 0) + ' / ' + (d.runs || 0) + ' / ' + (d.lines || 0) + ' / ' + (d.journals || 0));
      paint();
    });
  }

  /* ---------------------------------------------------------------- documents */
  function runData(runId) {
    return Promise.all([
      sb().from('pay_runs').select('*').eq('id', runId).maybeSingle(),
      sb().from('pay_lines').select('*').eq('run_id', runId).order('name_en')
    ]).then(function (res) { return { run: res[0].data, lines: res[1].data || [] }; });
  }
  function ar() { return lang() === 'ar'; }
  function payslip(runId, lineId) {
    /* The invoice is a document of its own (tg-payinvoice.js): header, employee block, a line
       table that adds up, the deductions as minus lines, net in words. There is no second
       builder: a fallback in another style is how the old look reached a worker's inbox. */
    if (!window.TGPayInvoice) { alert('The invoice file did not load. Reload the page.'); return; }
    return window.TGPayInvoice.open(runId, lineId, lang()).catch(function (e) {
      alert(e && e.message ? e.message : 'Could not open the invoice');
    });
  }

  /* The payslip PDF comes from the invoice page's own html - one document, many exits - and is
     turned into a file by the report module's own renderer. */
  function payslipPdf(o) {
    var f = 'telegant-payslip-' + String(o.name || 'person').replace(/\s+/g, '-') + '-' + o.period;
    return window.TGReport.htmlToPdf(o.html, f);
  }

  function emailPayslip(runId, lineId) {
    if (!window.TGPayInvoice || !window.TGPayInvoice.buildFor) { alert('The invoice file is not loaded'); return; }
    sb().from('pay_people').select('*').then(function (pr) {
      var people = pr.data || [];
      window.TGPayInvoice.buildFor(runId, lineId, lang()).then(function (html) {
        var run = (S.run && S.run.id === runId) ? S.run : null;
        var line = null, person = null;
        return sb().from('pay_runs').select('*').eq('id', runId).maybeSingle().then(function (rr) {
          run = rr.data || run;
          return sb().from('pay_lines').select('*').eq('id', lineId).maybeSingle();
        }).then(function (lr) {
          line = lr.data;
          person = people.filter(function (x) { return x.id === (line && line.person_id); })[0] || {};
          var nm = ar() ? (person.name_ar || person.name_en || '') : (person.name_en || '');
          var period = run ? run.period : '';
          var subject = ar() ? ('قسيمة راتب ' + period + ' - TELEGANT') : ('Your payslip for ' + period + ' - TELEGANT');
          var to = (person.email || '').trim();
          var body = ar()
            ? ('أهلاً ' + nm + ',\n\nمعك قسيمة راتب شهر ' + period + '. الصافي ' + fm(line && line.net) + ' جنيه.\n\nشكراً،\nTELEGANT')
            : ('Hello ' + nm + ',\n\nYour payslip for ' + period + ' is attached. Net pay ' + fm(line && line.net) + ' EGP.\n\nThank you,\nTELEGANT');
          previewEmail({ to: to, subject: subject, body: body, html: html, name: nm, period: period, runId: runId, lineId: lineId, personId: person.id, lang: ar() ? 'ar' : 'en', line: line, run: run });
        });
      }).catch(function (e) { alert(e && e.message ? e.message : 'Could not build the payslip'); });
    });
  }


  function previewEmail(o) {
    var d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:rgba(8,6,3,.72);padding:12px';
    d.innerHTML =
      '<div style="background:var(--card);border:1px solid var(--line);border-radius:14px;width:min(760px,96vw);max-height:94vh;display:flex;flex-direction:column;overflow:hidden">' +
        '<div style="padding:12px 16px;border-bottom:1px solid var(--line)">' +
          '<div style="font:600 15px Georgia,serif;margin-bottom:6px">' + t('email_head') + ' <span dir="ltr" class="to"></span></div>' +
          '<div style="font-size:12.5px;line-height:1.6"><b>' + t('subject') + ':</b> <span class="sbj"></span></div>' +
        '</div>' +
        '<iframe style="flex:1;width:100%;min-height:320px;border:0;background:#f4efe3" sandbox></iframe>' +
        '<div style="padding:10px 16px;border-top:1px solid var(--line);font-size:11.5px;opacity:.72;line-height:1.4">' + t('email_note') + '</div>' +
        '<div style="padding:12px 16px;border-top:1px solid var(--line);display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">' +
          '<button class="b" data-c>' + t('cancel') + '</button>' +
          '<button class="b" data-dl>' + t('email_dl') + '</button>' +
          '<button class="b" data-go>' + t('email_mail') + '</button>' +
          '<button class="b p" data-send>' + t('email_send') + '</button>' +
        '</div></div>';
    d.querySelector('.to').textContent = o.to || ('(' + t('email_none') + ')');
    d.querySelector('.sbj').textContent = o.subject;
    d.querySelector('iframe').srcdoc = o.html;
    var close = function () { d.remove(); };
    d.querySelector('[data-c]').onclick = close;
    d.onclick = function (e) { if (e.target === d) close(); };
    d.querySelector('[data-dl]').onclick = function () {
      var f = 'telegant-payslip-' + String(o.name || 'person').replace(/\s+/g, '-') + '-' + o.period + '.html';
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([o.html], { type: 'text/html' }));
      a.download = f; document.body.appendChild(a); a.click(); a.remove();
    };
    /* The real send: the payslip goes out as a PDF from the store's own sender through the same
       function that sends the customer mail, and the record of it is what the month reads back. */
    d.querySelector('[data-send]').onclick = function () {
      var btn = this;
      if (!o.to) { alert(t('email_none')); return; }
      btn.disabled = true; btn.textContent = t('loading');
      var b64cache = null;
      payslipPdf(o).then(function (b64) {
        b64cache = b64;
        return window.TG.sb.functions.invoke('customer-mail', { body: {
          action: 'payslip', to: o.to, subject: o.subject, html: o.html, text: o.body,
          pdf: b64, filename: 'telegant-payslip-' + String(o.name || 'person').replace(/\s+/g, '-') + '-' + o.period + '.pdf',
          run_id: o.runId, line_id: o.lineId, person_id: o.personId, lang: o.lang
        } });
      }).then(function (r) {
        var res = r && r.data;
        btn.disabled = false; btn.textContent = t('email_send');
        if (res && res.ok) { close(); paint(); return; }
        /* Already sent once: the function refuses a silent duplicate, so the second press asks
           and then goes out marked as a resend rather than failing with nothing to do. */
        if (res && res.already) {
          if (!confirm((res.error || '') + '\n\n' + t('email_again'))) { paint(); return; }
          btn.disabled = true; btn.textContent = t('loading');
          window.TG.sb.functions.invoke('customer-mail', { body: {
            action: 'payslip', to: o.to, subject: o.subject, html: o.html, text: o.body,
            pdf: b64cache, filename: 'telegant-payslip-' + String(o.name || 'person').replace(/\s+/g, '-') + '-' + o.period + '.pdf',
            run_id: o.runId, line_id: o.lineId, person_id: o.personId, lang: o.lang, resend: true
          } }).then(function (r2) {
            btn.disabled = false; btn.textContent = t('email_send');
            var d2 = r2 && r2.data;
            if (d2 && d2.ok) { close(); paint(); return; }
            alert((d2 && d2.error) || 'The email did not go.'); paint();
          });
          return;
        }
        alert((res && res.error) || (r && r.error && r.error.message) || 'The email did not go.');
        paint();
      }).catch(function (e) {
        btn.disabled = false; btn.textContent = t('email_send');
        alert(e && e.message ? e.message : 'The payslip could not be sent.');
      });
    };
    d.querySelector('[data-go]').onclick = function () {
      if (!o.to) { alert(t('email_none')); return; }
      var href = 'mailto:' + encodeURIComponent(o.to) + '?subject=' + encodeURIComponent(o.subject) + '&body=' + encodeURIComponent(o.body);
      window.location.href = href;
    };
    document.body.appendChild(d);
  }


  function sheet(runId) {
    runData(runId).then(function (d) {
      if (!d.run) return;
      var rows = d.lines.map(function (l) {
        var nm = (ar() ? (l.name_ar || l.name_en) : l.name_en);
        return [nm, basisName(l.basis), l.count == null ? '' : num(l.count), num(l.rate), num(l.gross),
                num(l.si_employee), num(l.payroll_tax), num(l.advance), num(l.other_deduction), num(l.net)];
      });
      rows.push([ar() ? 'الإجمالي' : 'Total', '', '', '', num(d.run.gross), num(d.run.si_employee),
                 num(d.run.payroll_tax), num(d.run.advances), num(d.run.other_deductions), num(d.run.net)]);
      window.TGReport.pdf({
        file: 'telegant-payroll-' + d.run.period,
        lang: ar() ? 'ar' : 'en',
        landscape: true,
        title: ar() ? 'كشف المرتبات' : 'Payroll sheet',
        subtitle: d.run.period + ' · ' + t('status_' + d.run.status) + (d.run.paid_on ? ' · ' + t('paid_on') + ' ' + d.run.paid_on : ''),
        kpis: [[ar() ? 'الإجمالي' : 'Gross', fm(d.run.gross) + ' EGP'],
               [ar() ? 'الصافي' : 'Net', fm(d.run.net) + ' EGP'],
               [t('si_er'), fm(d.run.si_employer) + ' EGP']],
        sections: [{
          title: ar() ? 'المرتبات' : 'Payroll',
          head: [t('person'), t('basis'), t('count'), t('rate'), t('gross'), t('si_ee'), t('ptax'), t('advance'), t('other'), t('net')],
          fmt: ['text', 'text', 'int', 'money', 'money', 'money', 'money', 'money', 'money', 'money'],
          rows: rows,
          widths: [22, 14, 8, 10, 11, 9, 9, 9, 9, 11]
        }]
      });
    });
  }

  return { render: render, wire: wire };
})();
