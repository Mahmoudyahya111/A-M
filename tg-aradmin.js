/* TELEGANT - the admin's own words in Arabic.
   He reads Arabic natively and toggles the admin. A page that is Arabic at the top and English in
   the body is worse than either language alone, so every visible sentence, button, status and
   placeholder goes through this table when the admin is in Arabic. The table is keyed by the exact
   English text on the screen; a string that is not in it stays as it is, and TGArAdmin.audit()
   lists those, so the gap is visible instead of silent. */
window.TGArAdmin = (function () {
  'use strict';

  var T = {
    /* ---- the words that repeat on every page ---- */
    'Save': 'حفظ', 'Cancel': 'إلغاء', 'Delete': 'حذف', 'Remove': 'إزالة', 'Add': 'إضافة', 'Edit': 'تعديل',
    'Show': 'اعرض', 'Hide': 'إخفاء', 'Search': 'بحث', 'Find': 'دوّر', 'Clear': 'تفريغ', 'Close': 'إغلاق',
    'Download': 'تنزيل', 'Download the PDF': 'نزّل الـ PDF', 'Copy': 'نسخ', 'Copy link': 'انسخ اللينك',
    'Back': 'رجوع', 'Next': 'التالي', 'Yes': 'نعم', 'No': 'لا', 'All': 'الكل', 'None': 'لا شيء',
    'Name': 'الاسم', 'Email': 'البريد', 'Phone': 'التليفون', 'Address': 'العنوان', 'Date': 'التاريخ',
    'From': 'من', 'To': 'إلى', 'Status': 'الحالة', 'Actions': 'الإجراءات', 'Action': 'الإجراء',
    'Type': 'النوع', 'Amount': 'المبلغ', 'Total': 'الإجمالي', 'Notes': 'ملاحظات', 'Note': 'ملاحظة',
    'Reason': 'السبب', 'Customer': 'العميل', 'Customers': 'العملاء', 'Order': 'الأوردر', 'Orders': 'الأوردرات',
    'Product': 'المنتج', 'Products': 'المنتجات', 'Category': 'القسم', 'Categories': 'الأقسام',
    'Price': 'السعر', 'Stock': 'المخزون', 'Payment': 'الدفع', 'Shipping': 'التوصيل', 'Items': 'المنتجات',
    'Item': 'البند', 'Quantity': 'العدد', 'Role': 'الصلاحية', 'Joined': 'تاريخ الانضمام', 'Active': 'نشط',
    'Archived': 'مؤرشف', 'Draft': 'مسودة', 'Sent': 'اتبعت', 'Failed': 'فشل', 'Pending': 'مستني',
    'Live': 'مباشر', 'Today': 'النهاردة', 'Yesterday': 'امبارح', 'Never': 'أبداً', 'Nothing yet.': 'لسه مفيش حاجة.',
    'Loading...': 'بيحمّل...', 'Read': 'اقرأ', 'Reply': 'رد', 'Send': 'إرسال', 'Sent by': 'اتبعت من',
    'Subject': 'الموضوع', 'Message': 'الرسالة', 'Language': 'اللغة', 'English': 'إنجليزي', 'Arabic': 'عربي',
    'Free': 'ببلاش', 'Paid': 'مدفوع', 'File': 'الملف', 'Picture': 'الصورة', 'Offer': 'العرض',
    'Reason for the deduction': 'سبب الخصم', 'Title': 'العنوان', 'Template': 'القالب', 'Link': 'اللينك',
    'Menu': 'المنيو', 'Page': 'الصفحة', 'Pages': 'الصفحات', 'Views': 'المشاهدات', 'Visitors': 'الزوار',
    'Campaign': 'الحملة', 'Channel': 'القناة', 'Platform': 'المنصة', 'Spend': 'المصروف',
    'Revenue': 'الإيراد', 'Costs': 'التكاليف', 'Profit': 'الربح', 'Expenses': 'المصروفات',
    'Measure': 'المقياس', 'Step': 'الخطوة', 'Average': 'المتوسط', 'Median': 'الوسيط', 'Slowest': 'الأبطأ',
    'Change': 'التغيّر', 'Agent': 'الموظف', 'Chats': 'المحادثات', 'Online': 'متصل', 'Available': 'متاح',
    'On break': 'في بريك', 'Breaks': 'البريكات', 'Day': 'اليوم', 'Open': 'مفتوح', 'Closed': 'مقفول',


    /* ---- the order row: composed lines, kept as they are but with Arabic words around them ---- */
    'Styling PDF': 'دليل التنسيق PDF', 'Styling Excel': 'دليل التنسيق Excel',
    'Email customer': 'ابعت للعميل إيميل', 'Standard': 'عادي', 'no fee': 'بدون مصاريف',
    'new': 'جديد', 'obtaining material': 'جمع الخامة', 'cutting': 'القص', 'assembling': 'التجميع',
    'adding product photo': 'تصوير المنتج', 'ready for pickup': 'جاهز للاستلام',
    'on the way to manufacturer': 'في الطريق للمصنع', 'picked up': 'اتاخد',
    'on the way to customer': 'في الطريق للعميل', 'arrived at customer': 'وصل للعميل',
    'delivered': 'اتسلّم', 'Paid - confirmed': 'مدفوع - مؤكد', 'Transfer': 'تحويل',
    'Express': 'سريع', 'Live · checked just now': 'مباشر · اتفحص دلوقتي',
    '0 selected': 'مفيش حاجة مختارة', 'Preview deletion': 'مراجعة الحذف', 'Delete selected': 'احذف المختار',
    'At most 100 at a time. The record of what was removed is saved before the order leaves, and the same record is emailed to you; if the email fails the order is still deleted and the record is kept, so nothing is ever lost.':
      'مئة بالكتير في المرة. سجل اللي اتحذف بيتحفظ قبل ما الأوردر يمشي، ونفس السجل بيوصلك بالإيميل؛ ولو الإيميل فشل الأوردر بيتحذف برضه والسجل بيفضل، فمفيش حاجة بتضيع.',
    'your InstaPay address or phone': 'عنوان إنستاباي أو رقم تليفونك',
    'InstaPay (transfer before delivery)': 'إنستاباي (تحويل قبل التسليم)',
    'Cash on delivery (collect)': 'دفع عند الاستلام (تحصيل)',

    /* ---- Orders ---- */
    'InstaPay number (sent to the customer by email)': 'رقم إنستاباي (بيتبعت للعميل بالإيميل)',
    'Customers never see this on the site. On an InstaPay order, "Email transfer instructions" sends them this number with the amount, the order number and a private link to upload their transfer confirmation.':
      'العميل مش بيشوف الرقم ده على الموقع. في أوردر إنستاباي، زر "ابعت تعليمات التحويل" بيبعته له مع المبلغ ورقم الأوردر ولينك خاص يرفع عليه تأكيد التحويل.',
    'Live - checked just now': 'مباشر - اتفحص دلوقتي',
    '0 InstaPay order waiting for you to confirm the money': 'مفيش أوردرات إنستاباي مستنية تأكيد الفلوس',
    'Nothing goes to manufacturing or delivery until you press "Confirm payment received". Check the transfer screenshot against the amount, then confirm. The amount to expect is the transfer figure - the customer may also have sent the round total before the InstaPay fee was taken off, and either is correct.':
      'مفيش حاجة بتروح للتصنيع أو التوصيل قبل ما تضغط "أكّد استلام الفلوس". راجع صورة التحويل على المبلغ وبعدها أكّد. المبلغ المتوقع هو مبلغ التحويل - والعميل ممكن يكون بعت الإجمالي قبل خصم مصاريف إنستاباي، والاتنين صح.',
    'Show only these in the table': 'اعرض دول بس في الجدول',
    'Search by order number, name, phone or email': 'دوّر برقم الأوردر أو الاسم أو التليفون أو البريد',
    'Show deleted (9)': 'اعرض المحذوف (9)',
    'Deleting takes an order out of every total, the staff queues and the customer\'s own list, and keeps a full record of it. Every deletion emails you that record, and you can restore the order from "Show deleted" at any time.':
      'الحذف بيشيل الأوردر من كل مجموع ومن قوائم الشغل ومن قائمة العميل، وبيسيب سجل كامل بيه. كل حذف بيوصلك بالإيميل، وتقدر ترجّع الأوردر من "اعرض المحذوف" في أي وقت.',
    'Confirm payment received': 'أكّد استلام الفلوس',
    'Email transfer instructions': 'ابعت تعليمات التحويل',
    'Email instructions again': 'ابعت التعليمات تاني',
    'Send a new link': 'ابعت لينك جديد',
    'Refund': 'مرتجع', 'Cancel order': 'إلغاء الأوردر', 'Restore': 'رجّع', 'Open': 'افتح',
    'Waiting for you to confirm the money': 'مستني تأكيد الفلوس',
    'Cash on delivery': 'دفع عند الاستلام', 'InstaPay': 'إنستاباي', 'Card': 'كارت', 'Wallet': 'محفظة',
    'Delivered': 'اتسلّم', 'Cancelled': 'اتلغى', 'Manufacturing': 'في التصنيع', 'With the driver': 'مع الدليفري',
    'New': 'جديد', 'Processing': 'بيتجهّز', 'Shipped': 'خرج', 'Returned': 'رجع',

    /* ---- Products ---- */
    'No category': 'بدون قسم', 'Remove offer': 'شيل العرض', 'Archive': 'أرشفة', 'Offer price': 'سعر العرض',
    'Label e.g. -15%': 'اللافتة، مثال -15%', 'Show products in': 'اعرض المنتجات في', 'All categories': 'كل الأقسام',
    'Add product': 'أضف منتج', 'Pick a new picture and press Save to replace the current one. Offer = fill the offer price (lower than the price), then Save. Remove offer clears it.':
      'اختار صورة جديدة واضغط حفظ عشان تستبدل الحالية. العرض = اكتب سعر العرض (أقل من السعر) وبعدها حفظ. شيل العرض بيمسحه.',
    'Price (EGP)': 'السعر (جنيه)', 'Stock by size': 'المخزون بالمقاس', 'Name (EN)': 'الاسم (إنجليزي)',
    'Name (AR)': 'الاسم (عربي)', 'Price EGP': 'السعر (جنيه)', 'Stock (total, split across sizes)': 'المخزون (الإجمالي، موزّع على المقاسات)',
    'Image URL (or upload after adding)': 'لينك الصورة (أو ارفعها بعد الإضافة)',

    /* ---- Categories ---- */
    'Add category / sub-category': 'أضف قسم / قسم فرعي', 'Main category': 'قسم رئيسي',
    'Sub-category of: Mock Necks': 'قسم فرعي من: Mock Necks', 'Put products in a category': 'حط منتجات في قسم',
    'Put selected products in this category': 'حط المنتجات المختارة في القسم ده', 'Level': 'المستوى', 'Main': 'رئيسي',
    'active': 'شغّال', 'Deactivate': 'إيقاف', 'Activate': 'تشغيل', 'Name (EN) e.g. Summer clothes': 'الاسم (إنجليزي) مثال: ملابس صيف',

    /* ---- Discounts ---- */
    'Make a code': 'اعمل كود', 'A code takes money off the items in the cart. Delivery is never discounted. It is checked again on the server when the order is placed, so a code that is wrong is refused there too.':
      'الكود بيخصم من المنتجات في السلة. التوصيل مش بيتخصم. وبيتفحص تاني على السيرفر وقت الأوردر، فالكود الغلط بيترفض هناك كمان.',
    'Random code': 'كود عشوائي', 'Percent off (%)': 'خصم نسبة (%)', 'Amount off (EGP)': 'خصم مبلغ (جنيه)',
    'Expires on': 'ينتهي في', 'Usage limit': 'حد الاستخدام', 'Create code': 'اعمل الكود',
    'Codes you have made': 'الأكواد اللي عملتها', 'No codes yet. Make one above and it works at checkout straight away.':
      'لسه مفيش أكواد. اعمل واحد فوق ويشتغل عند الدفع فوراً.',
    'Code, e.g. TGEID25': 'الكود، مثال TGEID25', 'no limit': 'بلا حد', 'Note for yourself (optional)': 'ملاحظة لنفسك (اختياري)',

    /* ---- Reviews ---- */
    'Add review': 'أضف مراجعة', 'Author': 'الكاتب', 'Rating': 'التقييم', 'Text': 'النص', 'Shown on site': 'ظاهرة على الموقع',
    'Stars 1-5': 'النجوم 1-5', 'Review text': 'نص المراجعة',

    /* ---- Customers ---- */
    'Customer lookup': 'دوّر على عميل', 'Enter an email or a phone number to see every order from that customer. Egyptian numbers match in any format (with or without the country code).':
      'اكتب بريد أو رقم تليفون عشان تشوف كل أوردرات العميل ده. الأرقام المصرية بتتطابق بأي شكل (بكود الدولة أو من غيره).',
    'Blocked customers': 'عملاء محجوبين', 'A blocked customer cannot place a new order. This is enforced in the database, and the customer only sees a general message.':
      'العميل المحجوب مبي عرفش يعمل أوردر جديد. والمنع مطبّق في قاعدة البيانات، والعميل بيشوف رسالة عامة بس.',
    'No data yet. Nobody is blocked.': 'لسه مفيش بيانات. محدش محجوب.',

    /* ---- Messages ---- */
    'Write to a customer': 'اكتب لعميل', 'Write to any address, or find a customer or an order below to write about it. You see the exact email before it goes.':
      'اكتب لأي عنوان، أو دوّر على عميل أو أوردر تحت عشان تكتب عنه. وبتشوف الإيميل بالظبط قبل ما يطلع.',
    'To any address': 'لأي عنوان', 'Their name (optional)': 'اسمه (اختياري)', 'Use this address': 'استخدم العنوان ده',
    'Or find a customer or an order, to write about it.': 'أو دوّر على عميل أو أوردر عشان تكتب عنه.',
    'Find a customer or an order': 'دوّر على عميل أو أوردر', 'No one chosen yet. Search above, or pick an order.':
      'محدش مختار لسه. دوّر فوق، أو اختار أوردر.',
    'Attach a file (optional, about 4 MB at most)': 'ارفق ملف (اختياري، حوالي 4 ميجا بالكتير)',
    'Send the email': 'ابعت الإيميل', 'Sent to customers': 'اتبعت للعملاء', 'When': 'إمتى', 'About': 'بخصوص',
    'Name, email, phone or order number': 'الاسم أو البريد أو التليفون أو رقم الأوردر', 'What you want to tell them.': 'اللي عايز تقوله.',
    'size request': 'طلب مقاس', 'Your TELEGANT measurement sheet': 'ورقة مقاساتك من TELEGANT',

    /* ---- Chat ---- */
    'Live chat': 'الشات المباشر', 'Master switch: when OFF the chat never shows. When ON it follows the opening hours below (Cairo time).':
      'المفتاح الرئيسي: لما يكون مقفول الشات مبيظهرش خالص. ولما يكون شغّال بيمشي على المواعيد اللي تحت (بتوقيت القاهرة).',
    'Chat widget: OFF': 'زر الشات: مقفول', 'Always open (when ON)': 'مفتوح دايماً (لما يكون شغّال)',
    'Only during opening hours': 'في مواعيد العمل بس', 'Open support console': 'افتح شاشة الدعم',
    'Email alerts for new chats and the Facebook Pixel now live in the': 'تنبيهات الإيميل للمحادثات الجديدة وبيكسل فيسبوك اتنقلوا لصفحة',
    'Opening hours': 'مواعيد العمل', 'Save opening hours': 'حفظ المواعيد',
    'Sunday': 'الأحد', 'Monday': 'الاتنين', 'Tuesday': 'التلات', 'Wednesday': 'الأربع', 'Thursday': 'الخميس', 'Friday': 'الجمعة', 'Saturday': 'السبت',

    /* ---- Size ---- */
    'Size requests': 'طلبات المقاسات', 'Waiting on me': 'مستني مني', 'Resolved': 'اتحل', 'Everything': 'الكل',
    'Send a sheet to a customer': 'ابعت ورقة لعميل', 'Pick the request, then send. Answered requests are in this list too, so a customer who lost the sheet can be sent it again.':
      'اختار الطلب وبعدها ابعت. والطلبات اللي اترد عليها في القائمة كمان، فالعميل اللي ضيّع الورقة ينفع تبعتهاله تاني.',
    'Which request': 'أنهي طلب', 'Last sent': 'آخر إرسال',
    'You will see the exact email before it goes, with the sheet attached. Nothing is sent by itself.':
      'هتشوف الإيميل بالظبط قبل ما يطلع، والورقة مرفقة. ومفيش حاجة بتتبعت لوحدها.',
    'Preview and send': 'راجع وابعت', 'Download the sheet': 'نزّل الورقة', 'Nothing is waiting on you.': 'مفيش حاجة مستنياك.',

    /* ---- Agents ---- */
    'Offline': 'غير متصل', 'Length': 'المدة', 'Report PDF': 'تقرير PDF', 'Report Excel': 'تقرير Excel',
    'Break started': 'البريك بدأ', 'Break ended': 'البريك خلص', 'Logged in': 'دخل', 'Logged out': 'خرج',
    'Now': 'دلوقتي', 'First login': 'أول دخول', 'Last logout': 'آخر خروج', 'Avg rating': 'متوسط التقييم',

    /* ---- Users ---- */
    'owner': 'مالك', 'manufacturer': 'مصنع', 'delivery': 'دليفري', 'support': 'دعم', 'approved': 'معتمد',
    'customer': 'عميل', 'Send set-password link': 'ابعت لينك كلمة المرور', 'Saved addresses': 'العناوين المحفوظة',
    'Add name': 'أضف اسم', 'customer accounts sign in with the password only': 'حسابات العملاء بتدخل بكلمة المرور بس',
    'Off': 'مقفول', 'On': 'شغّال', 'Two-factor sign-in': 'التحقق بخطوتين',
    'One switch per account, off by default. When it is on, that person signs in with their password and then a 6-digit code from an authenticator app on their phone. A missing or wrong code gets them no further: the site and the database both refuse until the code is right. Customer accounts never use it.':
      'مفتاح لكل حساب، مقفول في الأصل. لما يشتغل، الشخص بيدخل بكلمة المرور وبعدها كود من 6 أرقام من تطبيق المصادقة على تليفونه. كود ناقص أو غلط مش بيدخّله: الموقع وقاعدة البيانات الاتنين بيرفضوا لحد ما الكود يبقى صح. حسابات العملاء مش بتستخدمه.',
    'Reset for a new phone': 'إعادة تعيين لهاتف جديد', 'Your own account:': 'حسابك انت:',
    'set up or check two-factor': 'إعداد أو مراجعة التحقق بخطوتين', 'Two-factor': 'التحقق بخطوتين', '(you)': '(انت)',
    'Add user (manufacturer, delivery, support or another owner)': 'أضف مستخدم (مصنع أو دليفري أو دعم أو مالك تاني)',
    'The person is emailed a link and sets their own password. No password is chosen here and none is ever shown, so nobody but them knows it.':
      'الشخص بيجيله لينك بالإيميل ويعمل كلمة مروره بنفسه. مفيش كلمة مرور بتتكتب هنا ولا بتتعرض، فمحدش غير صاحبها يعرفها.',
    'Add user and email the link': 'أضف المستخدم وابعت اللينك',

    /* ---- Documents ---- */
    'Model code': 'كود الموديل', 'Description': 'الوصف', 'Colours': 'الألوان', 'Sizes': 'المقاسات',
    'Making price per piece': 'سعر التصنيع للقطعة', 'Fabric type': 'نوع القماش', 'Colour / Lot': 'اللون / اللوط',
    'Quantity (m/kg)': 'الكمية (متر/كجم)', 'Unit price': 'سعر الوحدة', 'Inspection notes': 'ملاحظات الفحص',
    'Item (buttons / zips / thread)': 'البند (أزرار / سوست / خيط)', 'Colour / size': 'اللون / المقاس',
    'Sample condition': 'حالة العينة', 'Represented by': 'يمثله', 'Capacity': 'الطاقة',
    'Build a PDF with the TELEGANT logo on it, in Arabic or English: the manufacturing contract, an invoice, a sign-off or any other document.':
      'اعمل PDF عليه لوجو TELEGANT، بالعربي أو الإنجليزي: عقد التصنيع أو فاتورة أو توقيع أو أي مستند تاني.',
    'Document': 'المستند', 'Manufacturing contract (CM)': 'عقد تصنيع (CM)', 'Invoice': 'فاتورة',
    'Any other document': 'أي مستند تاني', 'Golden sample sign-off': 'توقيع العينة الذهبية',
    'Put the TELEGANT logo on any PDF': 'حط لوجو TELEGANT على أي PDF', 'Choose a PDF': 'اختار PDF',
    'Documents': 'المستندات'
,

    /* ---- Accounting ---- */
    'Description': 'الوصف', 'Net profit': 'صافي الربح', 'Cancellation rate': 'نسبة الإلغاء',
    'Repeat customers': 'عملاء متكررين', 'Expense': 'مصروف', 'Supplier': 'المورد',
    'Business report PDF': 'تقرير الأعمال PDF', 'Business report Excel': 'تقرير الأعمال Excel',
    'Statement PDF': 'كشف الحساب PDF', 'Statement Excel': 'كشف الحساب Excel',
    'Raw orders (.xlsx)': 'الأوردرات الخام (.xlsx)', 'Raw purchases (.xlsx)': 'المشتريات الخام (.xlsx)',
    'Net margin': 'هامش الربح الصافي', 'Gross margin': 'هامش الربح الإجمالي',
    'Orders delivered': 'أوردرات اتسلّمت', 'Average order value': 'متوسط قيمة الأوردر',
    'Units sold': 'قطع اتباعت', 'Cost per order': 'تكلفة الأوردر',
    'Cash to collect on delivery': 'نقد للتحصيل عند التسليم', 'orders in progress': 'أوردرات شغّالة',
    'Awaiting InstaPay confirmation': 'مستني تأكيد إنستاباي', 'No orders delivered': 'مفيش أوردرات اتسلّمت',
    'owner': 'المالك',

    /* ---- ERP ---- */
    'Costs & margin': 'التكاليف والهامش', 'Overview': 'نظرة عامة', 'Buying': 'الشراء',
    'What to make': 'اعمل إيه', 'Fulfilment': 'التنفيذ',
    'Revenue (delivered, 30 days)': 'الإيراد (المتسلّم، 30 يوم)', 'Units sold (30 days)': 'قطع اتباعت (30 يوم)',
    'Cash to collect': 'نقد للتحصيل', 'Stock value at cost': 'قيمة المخزون بالتكلفة',
    'Units in stock': 'قطع في المخزون', 'Gross margin, real (90 days)': 'الهامش الإجمالي الحقيقي (90 يوم)',
    'InstaPay fees covered (30 days)': 'مصاريف إنستاباي المغطاة (30 يوم)', 'InstaPay fees covered (90)': 'مصاريف إنستاباي المغطاة (90)',
    'Sales before those fees': 'البيع قبل المصاريف دي', 'Needs attention': 'محتاج انتباه',
    'Products with under 14 days of cover': 'منتجات غطاؤها أقل من 14 يوم', 'Products with no unit cost set': 'منتجات بدون تكلفة وحدة',
    'Best sellers (30 days)': 'الأكثر بيعاً (30 يوم)', 'Units': 'القطع',

    /* ---- Tax ---- */
    'Exempt for you now': 'معفى عنك دلوقتي', 'Income tax': 'ضريبة الدخل', 'VAT': 'ضريبة القيمة المضافة',
    'Summary': 'الملخص', 'First year': 'أول سنة', 'Deadlines': 'المواعيد', 'Invoices': 'الفواتير',
    'Not applicable': 'لا ينطبق', 'Registrations': 'التسجيلات', 'Sources': 'المصادر', 'Settings': 'الإعدادات',
    'Sales this fiscal year': 'المبيعات في السنة المالية', 'Total tax and levies': 'إجمالي الضرائب والرسوم',
    'What you owe this fiscal year': 'المطلوب منك في السنة المالية', 'Tax or levy': 'ضريبة أو رسم',
    'How it is worked out': 'إزاي بتتحسب', 'Source': 'المصدر', 'Due': 'مستحق',

    /* ---- Analytics ---- */
    'Visitors right now': 'الزوار دلوقتي', 'From Meta ads': 'من إعلانات ميتا', 'Visitors now': 'الزوار دلوقتي',
    '(live)': '(مباشر)', 'Organic / direct / other': 'طبيعي / مباشر / غير ذلك', 'Live per page': 'مباشر لكل صفحة',
    'Live campaigns': 'الحملات المباشرة', 'Last 30 days': 'آخر 30 يوم', 'Unique visitors': 'زوار مختلفين',
    'Engaged': 'تفاعلوا', 'Left without engaging': 'خرجوا بلا تفاعل', 'Clicked out of site': 'خرجوا من الموقع',

    /* ---- Staff speed ---- */
    'Delivery': 'التوصيل', 'Average make time': 'متوسط وقت التصنيع', 'Average delivery time': 'متوسط وقت التوصيل',
    'Average order to delivered': 'متوسط من الأوردر للتسليم', 'All orders': 'كل الأوردرات',
    'Average pickup wait': 'متوسط انتظار الاستلام', 'This week against last week': 'الأسبوع ده مقابل اللي قبله',
    'Last 7 days': 'آخر 7 أيام', 'The 7 days before': 'الـ7 أيام اللي قبلها', 'Orders placed': 'أوردرات اتعملت',
    'Every step, on both sides': 'كل خطوة، على الجانبين', 'Obtaining material': 'جمع الخامة',
    'Cutting': 'القص', 'Assembling': 'التجميع', 'Adding photo': 'تصوير المنتج', 'Ready for pickup': 'جاهز للاستلام',
    'Collected by delivery': 'اتاخد من الدليفري', 'Picked up': 'اتاخد', 'On the way': 'في الطريق',
    'At the customer': 'عند العميل', 'Delivered': 'اتسلّم', 'What this page can and cannot know ↓': 'الصفحة دي تعرف إيه ومتعرفش إيه ↓',

    /* ---- Service KPIs ---- */
    'CSAT (1-5)': 'رضا العميل (1-5)', 'FCR (first contact resolution)': 'الحل من أول تواصل',
    'AHT (avg handle time)': 'متوسط زمن المعالجة', 'Agent ease rating (1-5)': 'سهولة الخدمة (1-5)',
    'First response time': 'وقت أول رد', 'Survey response rate': 'نسبة الرد على الاستبيان', 'NPS split': 'توزيع الترشيح',
    'How each KPI is measured': 'كل مؤشر بيتقاس إزاي', 'Agent ease rating': 'سهولة الخدمة', 'First response': 'أول رد',
    'Chat no.': 'رقم المحادثة', 'Comment': 'تعليق',

    /* ---- Cost and price ---- */
    'You keep': 'اللي تفضل معاك', 'Real cost': 'التكلفة الحقيقية', 'Landed cost': 'تكلفة الوصول',
    'Trims per shirt (EGP)': 'الإكسسوارات للتيشيرت (جنيه)', 'Transport into your store, per shirt (EGP)': 'نقل للمخزن للتيشيرت (جنيه)',
    'Making, the factory’s price (EGP)': 'التصنيع، سعر المصنع (جنيه)', 'Margin': 'الهامش',
    'Shirts to cover your monthly costs': 'تيشيرتات تغطي تكاليفك الشهرية', 'set your monthly costs to see this': 'اكتب تكاليفك الشهرية عشان تشوفها',
    'Save, print or send this page: PDF or Excel, with the TELEGANT logo': 'احفظ أو اطبع أو ابعت الصفحة: PDF أو Excel، بلوجو TELEGANT',
    'Cost and price per piece': 'التكلفة والسعر للقطعة', 'Your numbers, the same for every shirt': 'أرقامك، نفسها لكل تيشيرت',

    /* ---- Pages ---- */
    'Website pages': 'صفحات الموقع', 'Add a page': 'أضف صفحة', 'Home': 'الرئيسية', 'Shop': 'المتجر',
    'Category and product pages': 'صفحات الأقسام والمنتجات', 'Cart and checkout': 'السلة والدفع',
    'Track order': 'تتبّع الأوردر', 'Customer account': 'حساب العميل', 'My orders': 'أوردراتي', 'About': 'عننا',
    'Size guide': 'دليل المقاسات', 'Colour guide': 'دليل الألوان', 'Terms and conditions': 'الشروط والأحكام',
    'Style survey': 'استبيان الستايل', 'Shop page (product listing)': 'صفحة متجر (قائمة منتجات)',

    /* ---- Pattern maker ---- */
    'Pattern maker': 'باني الباترون', 'Mock neck T-shirt': 'تيشيرت برقبة موك', 'No model (plain defaults)': 'بدون موديل (الأساسيات)',
    'Save as model': 'احفظ كموديل', 'Remove model': 'شيل الموديل', 'Custom': 'مقاس خاص',
    'Fill from an order item...': 'املأ من بند أوردر...', 'Armhole depth': 'عمق الإبط', 'Collar height': 'ارتفاع الرقبة',
    'Photo of the item': 'صورة القطعة', 'PDF English': 'PDF إنجليزي', 'PDF عربي': 'PDF عربي',
    'Excel English': 'Excel إنجليزي', 'Excel عربي': 'Excel عربي'
,

    /* ---- the last pages ---- */
    'Save the details': 'احفظ البيانات', 'Corner': 'الركن', 'Top right': 'فوق يمين', 'Top left': 'فوق شمال',
    'Bottom right': 'تحت يمين', 'Bottom left': 'تحت شمال',
    'Build a PDF with the TELEGANT logo on it, in Arabic or English: the manufacturing contract, an invoice, a sign-off or any other document.':
      'اعمل PDF عليه لوجو TELEGANT، بالعربي أو الإنجليزي: عقد التصنيع أو فاتورة أو توقيع أو أي مستند تاني.',
    'Orders in progress': 'أوردرات شغّالة', 'Avg days to deliver': 'متوسط أيام التسليم',
    'Orders to cover expenses': 'أوردرات تغطي المصاريف', 'Stock value (at price)': 'قيمة المخزون بسعر البيع',
    'Refunds paid': 'مرتجعات مدفوعة', 'essential': 'أساسية',
    'Turn any page on or off. A hidden page shows "not available" to visitors, is hidden from the menu, and is not indexed. Nothing is deleted.':
      'شغّل أو اقفل أي صفحة. الصفحة المخفية بتقول للزائر "غير متاح"، وبتختفي من المنيو، ومش بتتفهرس. ومفيش حاجة بتتمسح.',
    'Counts people with a TELEGANT page open in the last 90 seconds. Updates every 15 seconds. It is a live headcount, not a total for the day.':
      'بيعد الناس اللي عندهم صفحة من TELEGANT مفتوحة في آخر 90 ثانية. بيتحدث كل 15 ثانية. ده عدد لحظي، مش إجمالي اليوم.',
    '"Engaged" = stayed 15s or scrolled. "Left without engaging" = viewed but did neither.':
      '"تفاعلوا" = قعدوا 15 ثانية أو نزّلوا في الصفحة. "خرجوا بلا تفاعل" = شافوا الصفحة ومعملوش ولا واحد.',
    'Every order: 38 placed, 10 Oct – 19 Dec. Times are Cairo time. Everything below comes from the order\'s own record of when each step happened.':
      'كل أوردر: 38 اتعملوا من 10 أكتوبر لـ19 ديسمبر. المواعيد بتوقيت القاهرة. وكل اللي تحت جاي من سجل الأوردر نفسه عن وقت كل خطوة.',
    'Pick a model and a size, or enter the finished garment measurements in cm (flat). You get a spec sheet the factory signs, and full-size sheets you print at 100%.':
      'اختار موديل ومقاس، أو اكتب مقاسات التيشيرت النهائية بالسنتيمتر (مفروش). بتطلع ورقة مواصفات المصنع بيوقّعها، وورق بالمقاس الكامل تطبعه 100%.',
    'Facebook': 'فيسبوك', 'Instagram': 'إنستجرام', 'TikTok': 'تيك توك', 'YouTube Shorts': 'يوتيوب شورتس',
    'Google / Maps': 'جوجل / الخرايط', 'WhatsApp': 'واتساب',
    'Book, chapter 17': 'الكتاب، فصل 17', 'Book, chapter 18': 'الكتاب، فصل 18',
    'Paid by': 'يُدفع بـ', 'Cash': 'نقداً', 'Bank transfer': 'تحويل بنكي'
,

    /* ---- exact live strings, pages, marketing, analytics ---- */
    'Page title': 'عنوان الصفحة', 'Title in Arabic (optional)': 'العنوان بالعربي (اختياري)',
    'Section heading': 'عنوان القسم', 'Create page': 'اعمل صفحة', 'Remove section': 'امسح القسم',
    '+ Add section': '+ ضيف قسم', '➕ New product': '➕ منتج جديد',
    'Product page (single product)': 'صفحة منتج (منتج واحد)',
    'About-style page': 'صفحة زي "عننا"', 'Terms & conditions-style page': 'صفحة زي الشروط والأحكام',
    'Blank text page': 'صفحة نص فاضية', 'Show in the website menu': 'تظهر في منيو الموقع',
    'Creates a category and a shop-style page for it. Next you add the products (price, stock, picture).':
      'بيعمل قسم وصفحة متجر ليه. بعدها تضيف المنتجات (السعر، المخزون، الصورة).',
    'Meta ads visitors per page': 'زوار إعلانات ميتا لكل صفحة',
    'No data yet. Add your Pixel ID in Marketing and run ads with UTM links.':
      'مفيش بيانات لسه. ضيف Pixel ID في التسويق وشغّل إعلانات بلينكات UTM.',
    'No Pixel ID saved yet.': 'مفيش Pixel ID محفوظ لسه.', 'Size guide helper': 'مساعد دليل المقاسات',
    'Last 30 days. Counts only: a size, whether the InBody figures were used, and the day. No visitor is identified or stored.':
      'آخر 30 يوم. أعداد بس: المقاس، وهل اتستخدمت أرقام InBody، واليوم. مفيش زائر بيتعرّف عليه أو بيتخزن.',
    'suggestions ·': 'اقتراحات ·', 'days with activity': 'أيام فيها نشاط',
    'Counts people with a TELEGANT page open in the last 90 seconds. Updates every 15 seconds. It is a minimum: ad blockers and in-app browsers hide some visitors. Campaign names need UTM-tagged links.':
      'بيعد الناس اللي عندهم صفحة من TELEGANT مفتوحة في آخر 90 ثانية. بيتحدث كل 15 ثانية. والعدد أقل من الحقيقة: مانع الإعلانات والمتصفح جوه التطبيقات بيخفوا زوار. وأسماء الحملات محتاجة لينكات عليها UTM.',
    'Your idea, in your own words': 'فكرتك، بكلامك', 'Make the prompt': 'اعمل البرومبت',
    'What it does': 'بيعمل إيه', 'What is free': 'المجاني فيه إيه',
    'Turns a written prompt into short video clips.': 'بيحوّل الوصف المكتوب لمقاطع فيديو قصيرة.',
    'Reads your site and turns a product photo into studio and lifestyle shots.':
      'بيقرا موقعك ويحوّل صورة المنتج لصور ستوديو وصور استخدام.',
    'The free plans also make product images from a written request.':
      'الخطط المجانية كمان بتعمل صور منتجات من طلب مكتوب.',
    'Product photos from a picture you already have.': 'صور منتجات من صورة عندك أصلاً.',
    'Cleans up product photos and makes studio versions.': 'بينضّف صور المنتجات ويعمل نسخ ستوديو.',
    'Pictures and upscaling from a prompt or a photo.': 'صور وتحسين جودة من وصف أو من صورة.',
    'Free tier: check the licence line before using a clip in a paid advert.':
      'الخطة المجانية: بص على سطر الترخيص قبل ما تستخدم مقطع في إعلان مدفوع.',
    'Free. No credit card mentioned for the shots it makes.':
      'مجاني. مفيش كلام عن كارت بنكي للصور اللي بيعملها.',
    'Free plans, with limits that are not published.': 'خطط مجانية، بحدود مش منشورة.',
    'Free plans are usually personal use. Read the terms before a paid advert.':
      'الخطط المجانية عادةً للاستخدام الشخصي. اقرا الشروط قبل إعلان مدفوع.',
    'Free: 15 credits a day, no card needed.': 'مجاني: 15 كريدت في اليوم، من غير كارت.',
    'Free tier, personal use in most cases: check before an advert.':
      'الخطة المجانية، غالباً للاستخدام الشخصي: اتأكد قبل إعلان.',
    'Free: 50 credits.': 'مجاني: 50 كريدت.',
    'Check the licence line on the free plan before commercial use.':
      'بص على سطر الترخيص في الخطة المجانية قبل الاستخدام التجاري.',
    'Free: 100 units a day, but the commercial licence sits on its paid plan.':
      'مجاني: 100 وحدة في اليوم، بس الترخيص التجاري في الخطة المدفوعة.',
    'Not commercially licensed on the free plan. Treat free output as a draft.':
      'مش مرخّص تجارياً في الخطة المجانية. اعتبر الناتج المجاني مسودة.',
    'The licence warning, and it is not optional.': 'تحذير الترخيص، وده مش اختياري.',
    'Checked on 19 December 2026. Sources:': 'اتأكدنا في 19 ديسمبر 2026. المصادر:',
    'the free AI video comparison': 'مقارنة فيديو الـAI المجاني',
    '(video facts, checked 16 December 2026) and': '(معلومات الفيديو، اتأكدنا منها 16 ديسمبر 2026) و',
    'the free product photo comparison': 'مقارنة صور المنتجات المجانية',
    '. Free tiers change, so confirm on the app page before you rely on one.':
      '. الخطط المجانية بتتغير، فاتأكد من صفحة التطبيق قبل ما تعتمد عليها.',
    'From the book.': 'من الكتاب.'

  };


  /* Composed lines the pages build from data: the Arabic words around the numbers, the numbers
     themselves left exactly as they are so an amount or a date never changes meaning. */
  var PATS = [
    [/^Turn any page on or off\..*$/,
      'شغّل أو اقفل أي صفحة. الصفحة المخفية بتقول للزائر "غير متاح"، وبتختفي من المنيو والفوتر، ومش بتظهر في جوجل. وزرار المسح بيمسح الصفحة نفسها بس، مش المنتجات ولا الأوردرات.'],
    [/^Four questions, then a plan you can work from:.*$/,
      'أربع أسئلة، وبعدها خطة تشتغل منها: الزاوية، والبوستات بتواريخها، والجملة اللي تبدأ بيها كل بوست، والمشاهد اللي تصورها، والكابشن بالعربي والإنجليزي، والهاشتاجات، والميزانية تروح فين.'],
    [/^Most free tiers are for personal use\..*$/,
      'معظم الخطط المجانية للاستخدام الشخصي. استخدام صورة من خطة مجانية في إعلان مدفوع ممكن يخالف شروطهم. لو سطر الترخيص مش واضح لك، اعتبر الناتج مسودة بس واستخدم صورة من عندك.'],
    [/^with InBody figures \((\d+)%\) ·$/, 'بأرقام InBody ($1%) ·'],
    [/^nothing was delivered between (.+) and (.+)$/, 'مفيش حاجة اتسلّمت بين $1 و$2'],
    [/^(\d+) placed, (.+)$/, '$1 اتعملوا، $2'],
    [/^items ([\d,.]+)$/, 'منتجات $1'],
    [/^items ([\d,.]+) \+ shipping ([\d,.]+)$/, 'منتجات $1 + توصيل $2'],
    [/^Refunded ([\d,.]+ EGP)$/, 'مرتجع $1'],
    [/^Deliver by (.+)$/, 'التسليم قبل $1'],
    [/^by owner · (.+)$/, 'بواسطة المالك · $1'],
    [/^by customer · (.+)$/, 'بواسطة العميل · $1'],
    [/^by · (.+)$/, 'بواسطة · $1'],
    [/^Reason: (.+)$/, 'السبب: $1'],
    [/^([\d,.]+) EGP$/, '$1 جنيه'],
    [/^(\d+) x (.+) @ ([\d,.]+)$/, '$1 × $2 @ $3']
  ];


  /* The lines written for the pages and for the columns are already English-Arabic pairs. They are
     the same sentences that appear on the screen, so they go into this table too: a field line or a
     fold body is translated by the work that wrote it, not written twice. */
  (function () {
    var X = window.TGExplain || {}, src = [X.PAGES || {}, X.HDR || {}], i, k, v;
    for (i = 0; i < src.length; i++) {
      for (k in src[i]) {
        v = src[i][k];
        if (v && v.length === 2 && typeof v[0] === 'string' && typeof v[1] === 'string' && !T[v[0]]) T[v[0]] = v[1];
      }
    }
  })();

  var SKIP = 'script,style,.tgx,[data-tgx-keep],.tgx-hintrow';

  function key(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  function pat(s) {
    for (var i = 0; i < PATS.length; i++) if (PATS[i][0].test(s)) return s.replace(PATS[i][0], PATS[i][1]);
    return null;
  }

  function pass(root) {
    if (!root) return 0;
    var hits = 0;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    for (var i = 0; i < list.length; i++) {
      var node = list[i], par = node.parentNode;
      if (!par || (par.closest && par.closest(SKIP))) continue;
      var raw = node.nodeValue, k = key(raw);
      if (!k || k.length < 2) continue;
      var out = T[k] || pat(k);
      if (!out) continue;
      var lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
      node.nodeValue = lead + out + trail;
      hits++;
    }
    /* A paragraph that carries inline markup is split into several text nodes, so the exact
       match never fires. Take the element as a whole: if its full text is in the table, the whole
       paragraph becomes the Arabic sentence. Prose only - never a row or a cell with figures. */
    var ps = root.querySelectorAll('p:not([data-ar]), .note:not([data-ar])');
    for (var q = 0; q < ps.length; q++) {
      var pe = ps[q];
      if (pe.querySelector('input,select,textarea,button')) continue;
      var pk = key(pe.textContent);
      if (!pk || !T[pk]) continue;
      pe.textContent = T[pk];
      pe.setAttribute('data-ar', '1');
      hits++;
    }

    var els = root.querySelectorAll('input[placeholder],textarea[placeholder],[title],option');
    for (var j = 0; j < els.length; j++) {
      var el = els[j];
      if (el.getAttribute('data-ar') === '1') continue;
      var kk = el.tagName === 'OPTION' ? key(el.textContent) : key(el.getAttribute(el.tagName === 'OPTION' ? 'value' : 'placeholder') || el.getAttribute('title'));
      if (el.tagName === 'OPTION') kk = key(el.textContent);
      else if (el.hasAttribute('placeholder')) kk = key(el.getAttribute('placeholder'));
      else kk = key(el.getAttribute('title'));
      if (!kk || !T[kk]) continue;
      if (el.tagName === 'OPTION') el.textContent = T[kk];
      else if (el.hasAttribute('placeholder')) el.setAttribute('placeholder', T[kk]);
      else el.setAttribute('title', T[kk]);
      el.setAttribute('data-ar', '1');
      hits++;
    }
    return hits;
  }

  /* What is still English on this page, so the gap is a number and a list, not a guess. */
  function audit(root) {
    if (!root) return [];
    var out = {}, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var par = n.parentNode;
      if (!par || (par.closest && par.closest(SKIP))) continue;
      var k = key(n.nodeValue);
      if (!k || k.length < 3 || /^[\d\s.,:%\-–—()]+$/.test(k)) continue;
      if (/^[\u0600-\u06FF]/.test(k)) continue;
      if (!T[k]) out[k] = (out[k] || 0) + 1;
    }
    var els = root.querySelectorAll('input[placeholder],textarea[placeholder]');
    for (var i = 0; i < els.length; i++) {
      var kk = key(els[i].getAttribute('placeholder'));
      if (kk && !T[kk] && !/^[\u0600-\u06FF]/.test(kk)) out[kk] = (out[kk] || 0) + 1;
    }
    return Object.keys(out).sort(function (a, b) { return out[b] - out[a]; });
  }

  return { pass: pass, audit: audit, table: T };
})();
