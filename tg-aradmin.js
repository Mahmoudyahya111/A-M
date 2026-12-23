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
,
    "First 3 seconds, the hook: the job is to stop the thumb. A visual hook is a sudden move, a bag being torn, the shirt thrown at the camera. A spoken hook is a line that provokes.": "أول 3 ثواني، الخطّاف: مهمته يوقف الإصبع. الخطّاف البصري حركة مفاجئة، شنطة بتتقطع، القميص بيتحدف على الكاميرا. والخطّاف بالكلام سطر بيستفز.",
    "The book's own examples of a spoken hook: \"Do not buy this hoodie unless...\", \"The secret brand shops hide from you\", \"I wore a 50 pound shirt and a 500 pound shirt, the result is a shock\".": "أمثلة الكتاب نفسها لخطّاف بالكلام: \"متشتريش الهودي ده غير لو...\"، \"السر اللي المحلات بتخفيه عنك\"، \"لبست قميص بـ50 جنيه وقميص بـ500، والنتيجة صدمة\".",
    "The end, one clear ask: \"the link is in the bio to order\", \"send it to the friend who dresses wrong\", \"black or beige? tell us in the comments\".": "النهاية، طلب واحد واضح: \"اللينك في البايو لو عايز تطلب\"، \"ابعته لصاحبك اللي بيلبس غلط\"، \"أسود ولا بيج؟ قول لنا في الكومنتات\".",
    "How to wear it": "إزاي تلبسه",
    "15s Reel: product showcase": "ريل 15 ثانية: عرض المنتج",
    "25s: how we get your fit": "25 ثانية: إزاي بنجيب مقاسك",
    "20s: pick your colour": "20 ثانية: اختار لونك",
    "20s: order tracking (trust)": "20 ثانية: متابعة الأوردر (ثقة)",
    "Close-up of the mock neck collar, slow move": "قريبة من قبة الرقبة، حركة بطيئة",
    "Model turns in the shirt, full body": "الموديل بيلف في القميص، جسم كامل",
    "Text: Made to your fit": "نص: معمول على مقاسك",
    "Fabric detail: stitching, texture, stretch": "تفاصيل القماش: الخياطة، الملمس، المطاطية",
    "Text: Premium fabric": "نص: قماش ممتاز",
    "Hand holds the tape measure against the chest": "إيد ماسكة المتر على الصدر",
    "Text: S to XXL, or your exact measurements in cm": "نص: من S لـXXL، أو مقاساتك بالسنتيمتر",
    "Logo, price and how to order": "اللوجو والسعر وإزاي تطلب",
    "Ramadan, Eid, Black Friday, back to university.": "رمضان، العيد، البلاك فرايدي، رجوع المدارس.",
    "New-chat email alerts: ON": "تنبيهات الشات الجديد بالإيميل: شغالة",
    /* ---- Settings: the marketing book page ---- */
    "9. Facebook (Meta) Pixel and campaign links": "9. بكسل فيسبوك (ميتا) ولينكات الحملات",
    "Enter your Pixel ID (digits only) from Events Manager to see whether campaigns work. It is not a secret. Once saved it loads on the store and sends PageView, ViewContent, AddToCart, InitiateCheckout, Purchase (EGP value) and Contact (WhatsApp or chat click).": "اكتب الـ Pixel ID بتاعك (أرقام بس) من Events Manager عشان تشوف الحملات شغالة ولا لأ. وده مش سر. أول ما تحفظه بيشتغل على المتجر ويبعت PageView و ViewContent و AddToCart و InitiateCheckout و Purchase (بقيمة بالجنيه) و Contact (ضغط واتساب أو شات).",
    "Pixel ID": "بكسل ID",
    "Save Pixel": "احفظ البكسل",
    "Check status": "اتأكد من الحالة",
    "How to test:": "إزاي تجربه:",
    "open Events Manager, then Test events, enter the store URL and it opens the store in a new window. Open a product and add it to the cart and the events appear within seconds.": "افتح Events Manager، بعدها Test events، واكتب لينك المتجر، هيفتح المتجر في نافذة جديدة. افتح منتج وضيفه للسلة، وهتلاقي الأحداث ظهرت في ثواني.",
    "Visitors may need a privacy notice and consent depending on your country or your audience, because the Pixel collects browsing data. Ask a professional if unsure.": "الزوار ممكن يحتاجوا إشعار خصوصية وموافقة على حسب بلدك أو جمهورك، لأن البكسل بيجمع بيانات التصفح. اسأل حد متخصص لو مش متأكد.",
    "Campaign link with UTM": "لينك الحملة بـ UTM",
    "Use this link in your ad. The source is saved with each order (orders.attribution) so you can measure the campaign.": "استخدم اللينك ده في إعلانك. المصدر بيتحفظ مع كل أوردر (orders.attribution) عشان تقدر تقيس الحملة.",
    "Free: 50 credits a day, about five clips of up to eight seconds at 720p. The watermark is invisible in most countries. It can stop during peak hours, around 2 to 5 PM UTC.": "مجاني: 50 كريدت في اليوم، حوالي خمس مقاطع بحد أقصى 8 ثواني بجودة 720p. العلامة المائية مش باينة في معظم البلاد. وممكن يتوقف في وقت الذروة، حوالي 2 لـ 5 بعد الظهر بتوقيت UTC.",
    "Check its licence line for commercial use before you post a shot as an advert.": "بص على سطر الترخيص بتاع الاستخدام التجاري قبل ما تنشر صورة كإعلان.",
    "What the book on clothing brands says about selling and marketing, in its own order, with the chapter for each part. Every rule is marked. Nothing here is invented, and nothing here asks you to promise what you cannot deliver.": "الكتاب اللي عن ماركات الملابس بيقول إيه في البيع والتسويق، بترتيبه هو، وفصل كل جزء مكتوب. وكل قاعدة متعلّمة. ومفيش حاجة هنا من عندنا، ومفيش حاجة بتطلب منك توعد بحاجة مش قادر تعملها.",
    "What the book says a clothes brand is now: a media company that sells clothes as the way it earns. This block says what to post and how, so the posts look like the platform instead of an advert.": "الكتاب بيقول إن ماركة الهدوم دلوقتي شركة محتوى، وبيع الهدوم هو طريقة كسبها. الجزء ده بيقول تنشر إيه وإزاي، عشان البوست يبقى شبه المنصة مش شبه إعلان.",
    "The rule: the content has to look like the platform. TikTok wants spontaneous, fast, phone-shot video with trending sound. Instagram wants a cleaner look, good light, lifestyle.": "القاعدة: المحتوى لازم يبقى شبه المنصة. تيك توك عايز فيديو تلقائي وسريع ومصوّر بالموبايل وصوته ترند. وإنستجرام عايز شكل أنضف وإضاءة حلوة وستايل حياة.",
    "A designed banner saying 20% off, posted to TikTok, gets nothing. The book's reason: people open TikTok to escape adverts.": "بانر مصمّم مكتوب عليه خصم 20% لو نزل على تيك توك مش هيعمل حاجة. سبب الكتاب: الناس بتفتح تيك توك تهرب من الإعلانات.",
    "Do not sell the product, sell the story around it.": "متبيعش المنتج، بيع الحكاية اللي حواليه.",
    "The rule on rhythm: one video every day beats ten videos in one day and then silence.": "قاعدة الإيقاع: فيديو كل يوم أحسن من عشرة في يوم وبعدها سكوت.",
    "Keep it 15 to 30 seconds, change the angle every 3 to 5 seconds, and use trending sound quietly under it. Watch time is what makes it spread.": "خليه من 15 لـ 30 ثانية، وغيّر الزاوية كل 3 لـ 5 ثواني، وحط صوت ترند واطي تحته. وقت المشاهدة هو اللي بيخليه ينتشر.",
    "The book breaks every successful video into three parts. This block is the shape to copy when you write a script in the video planner above.": "الكتاب بيقسّم كل فيديو ناجح لتلات أجزاء. الجزء ده هو الشكل اللي تقلده لما تكتب سكريبت في مخطط الفيديو اللي فوق.",
    "The middle, the value: the content itself, fast cuts, no dead air.": "النص، القيمة: المحتوى نفسه، قطع سريع، ومفيش وقت فاضي.",
    "The book's answer to \"I have no ideas\": four subjects that cover a year of posts. Pick one per video.": "رد الكتاب على \"معنديش أفكار\": أربع مواضيع تغطي سنة بوستات. اختار واحد لكل فيديو.",
    "Behind the scenes: the fabric being cut, the logo being embroidered close up, an order being packed. It proves the quality without saying a word.": "من ورا الكواليس: القماش بيتقص، واللوجو بيتطرّز قريب، والأوردر بيتحضّر. بيثبت الجودة من غير كلمة.",
    "Styling and teaching: three ways to wear the same piece, how to take a look from casual to smart, the burn test that shows cotton from polyester. It makes you the expert.": "الستايل والتعليم: تلات طرق تلبس بيها نفس القطعة، وإزاي تحوّل اللبس من كاجوال لشيك، واختبار الحرق اللي بيفرّق القطن عن البوليستر. بيعملك كخبير.",
    "The founder's story: the factory that cheated you on the first 100 pieces and how you fixed it, the first time you saw someone in the street wearing your brand.": "حكاية صاحب المشروع: المصنع اللي ضحك عليك في أول 100 قطعة وإزاي صلّحتها، وأول مرة شفت حد في الشارع لابس ماركتك.",
    "Sound and texture: the box opening, the steam of the iron on the fabric, a hand on the heavy fabric so its weight shows on screen.": "الصوت والملمس: الكرتونة بتتفتح، وبخار المكواة على القماش، وإيد على القماش التقيل عشان ثقله يبان على الشاشة.",
    "What the book requires in a product photo, and the two edits it forbids. This is what keeps a photo honest and still sells.": "الكتاب بيطلب إيه في صورة المنتج، والتعديلين اللي بيمنعهم. ده اللي بيخلي الصورة صادقة وبرضه بتبيع.",
    "Four photos per product: front, back, side while the model moves, and a macro of the fabric, the stitching or the logo. The macro is the one that answers the doubt.": "أربع صور لكل منتج: قدام، وورا، وجنب والموديل بيتحرك، وصورة قريبة جداً للقماش أو الخياطة أو اللوجو. والقريبة دي هي اللي بترد على الشك.",
    "Plain background only: white, light grey or beige. No busy background.": "خلفية سادة بس: أبيض، أو رمادي فاتح، أو بيج. ومفيش خلفية مليانة حاجات.",
    "Allowed retouching: a spot on the model's face, the floor, the white balance.": "التعديل المسموح: نقطة على وش الموديل، أو على الأرض، أو ظبط البياض.",
    "Forbidden: changing the product's colour, or smoothing the fabric until it looks plastic. The book's reason: when the real piece arrives the customer calls it commercial fraud.": "الممنوع: تغيير لون المنتج، أو تنعيم القماش لحد ما يبقى شبه البلاستيك. سبب الكتاب: لما القطعة الحقيقية توصل، العميل بيقول ده غش تجاري.",
    "Before every shot: steam the piece on the model, pin the back so the front sits right, and keep the trousers and shoes plain so they do not steal the eye.": "قبل كل تصوير: بكّر القطعة على الموديل، ودبّس الضهر عشان القدام يقع مظبوط، وخلّي البنطلون والجزمة سادة عشان ميسرقوش العين.",
    "The book ties what you may claim to what the fabric actually is and to what the label states. Say only what the label can back.": "الكتاب بيربط اللي مسموح تقوله بنوع القماش الحقيقي وباللي مكتوب على التيكيت. قول بس اللي التيكيت يقدر يدعمه.",
    "100% cotton: comfortable, healthy, absorbs sweat. Its faults, in the book's words: it shrinks and creases fast.": "قطن 100%: مريح، وصحي، وبيشرب العرق. وعيوبه بكلام الكتاب: بيتقلّش وبيتكرمش بسرعة.",
    "CVC blend, cotton higher, for example 60 cotton and 40 polyester: holds its shape, resists shrinking, keeps the colour. Good for uniforms and hard wear.": "خليط CVC والقطن أكتر، مثلاً 60 قطن و40 بوليستر: بيحافظ على شكله، ومقاوم للقلش، وبيثبت لونه. كويس للزيّ واللبس التقيل.",
    "A blend where polyester is higher, the book calls it cheap, it causes sweat smell and feels plastic, and it says it is forbidden for a brand that wants respect.": "خليط البوليستر فيه أكتر، الكتاب بيسميه رخيص، وبيعمل ريحة عرق، وملمسه بلاستيك، وبيقول إنه ممنوع لماركة عايزة تحترم.",
    "The care label is compulsory: country of origin, fibre percentages, wash symbols. The book says without it the product may not be exported and it breaks the law in the local market.": "تيكيت العناية إجباري: بلد الصنع، ونسب الألياف، ورموز الغسيل. الكتاب بيقول من غيره المنتج ممكن ميتصدّرش، وبيخالف القانون في السوق المحلي.",
    "So every fabric line in a caption has to match the label. If the label says a blend, the post says a blend.": "فكل كلمة عن القماش في الكابشن لازم تطابق التيكيت. لو التيكيت بيقول خليط، البوست يقول خليط.",
    "What the book says a price has to cover before any discount is possible. This block is here because an offer you cannot afford is a promise you cannot keep.": "الكتاب بيقول السعر لازم يغطي إيه قبل أي خصم. الجزء ده موجود لأن عرض مش قادر عليه وعد مش قادر توفيه.",
    "Do not price as cost plus a bit. Use a multiplier on the landed cost: fabric, making, trims and transport to the store.": "متسعّرش بالتكلفة زائد حاجة بسيطة. استخدم مضاعف على التكلفة الواصلة: القماش والتصنيع والإكسسوار والنقل للمخزن.",
    "x2 on a 150 pound landed cost, 300 pounds, the book calls suicide for a direct brand: nothing is left for adverts or salaries.": "المضاعف 2 على تكلفة 150 جنيه، يعني 300 جنيه، الكتاب بيسميه انتحار لماركة بتبيع بنفسها: مفيش حاجة فاضلة للإعلانات ولا المرتبات.",
    "x3, 450 pounds, is the minimum to survive, a thin 15 to 20% margin, for a brand living on volume.": "المضاعف 3، يعني 450 جنيه، أقل حاجة تعيش، هامش رفيع 15 لـ20%، لماركة عايشة على الكمية.",
    "x4, 600 pounds, is where the book wants a brand to be: of the 600, 150 making, 150 marketing and running, 150 kept for risk and future discounts, 150 profit.": "المضاعف 4، يعني 600 جنيه، هو اللي الكتاب عايز الماركة تكون فيه: من الـ600، 150 تصنيع، و150 تسويق ومصاريف، و150 محجوز للمخاطرة وخصومات جاية، و150 مكسب.",
    "That is why the book says a 20% Black Friday discount is safe at x4 and eats the margin below it. Check the price against the multiplier before you post an offer.": "عشان كده الكتاب بيقول خصم 20% في البلاك فرايدي آمن عند المضاعف 4، وبيوكل الهامش تحته. راجع السعر على المضاعف قبل ما تنشر عرض.",
    "A high price with nothing behind it is cheating, a low price with high quality is stupidity, in the book's words.": "سعر عالي ومفيش وراه حاجة ده غش، وسعر واطي وجودة عالية ده غباء، بكلام الكتاب.",
    "The book's launch plan, in the order it gives it. Use it when a new piece or a new colour arrives.": "خطة الإطلاق عند الكتاب، بترتيبه هو. استخدمها لما تنزل قطعة جديدة أو لون جديد.",
    "30 days before: a coming soon page that collects email and phone, with a reason to sign up, early access two hours before everyone and 10% off the first order.": "قبلها 30 يوم: صفحة \"قريباً\" بتجمع إيميل وتليفون، ومعاها سبب يسجّل عشانه، ودخول مبكر ساعتين قبل الكل وخصم 10% على أول أوردر.",
    "7 days before: show the lookbook, start explaining the fabric, send the influencers their boxes, and run a countdown.": "قبلها 7 أيام: اعرض اللوك بوك، وابدأ تشرح القماش، وابعت الكراتين للمؤثرين، واعمل عدّ تنازلي.",
    "The day: the list gets in first, then everyone, then a low stock story at night.": "يوم النزول: القايمة تدخل الأول، وبعدها الكل، وبالليل ستوري إن المخزون قل.",
    "After: thank the buyers, and chase the cart that was left. The book's sequence is one hour, ten hours, twenty four hours, and the 24 hour email carries 5% off and recovers 10 to 15% of lost sales.": "بعدها: اشكر اللي اشتروا، وارجع للسلة اللي اتسابت. ترتيب الكتاب: ساعة، وعشر ساعات، وأربعة وعشرين ساعة، وإيميل الـ24 ساعة معاه خصم 5% وبيرجّع 10 لـ15% من البيعة الضايعة.",
    "A caution on this page, not from the book: the book suggests holding stock back so the first drop sells out and looks wanted. Holding stock back is a real tactic; announcing sold out while pieces are on the shelf is a false claim and is not allowed here.": "تحذير في الصفحة دي، ومش من الكتاب: الكتاب بيقترح تخزّن كمية عشان أول نزلة تخلص وتبان مطلوبة. تخزين كمية تكتيك حقيقي؛ إنما تعلن إنه خلص وفي قطع على الرف ده كلام غير صحيح ومش مسموح هنا.",
    "The book's numbers for running adverts on Facebook and Instagram, and the ones it says to ignore.": "أرقام الكتاب لإدارة إعلانات فيسبوك وإنستجرام، والأرقام اللي بيقول تتجاهلها.",
    "Goal: sales only. Traffic or engagement buys clicks from people who never buy.": "الهدف: مبيعات بس. الزيارات أو التفاعل بيجيبوا ضغطات من ناس مش بتشتري.",
    "Split the budget 70% to people who do not know you, 20% to people who visited or left a cart, 10% to people who already bought.": "قسّم الميزانية 70% لناس مش تعرفك، و20% لناس زارت أو سابت سلة، و10% لناس اشترت قبل كده.",
    "The numbers to watch: ROAS, what came back for every pound spent. The book's floor is 3. Break-even for clothes is about 1.8 to 2.0. A cost per order above the profit on one piece loses money.": "الأرقام اللي تراقبها: ROAS، يعني رجع كام مقابل كل جنيه اتصرف. أرضية الكتاب 3. ونقطة التعادل في الهدوم حوالي 1.8 لـ2.0. وتكلفة الأوردر لو أعلى من مكسب القطعة يبقى بتخسر.",
    "Do not touch a campaign for three days, or until it has spent three times the expected cost of one sale. Early changes send the algorithm back to the start.": "متلمسش الحملة تلات أيام، أو لحد ما تصرف تلات أضعاف تكلفة البيعة المتوقعة. التغيير بدري بيرجّع الخوارزمية من الأول.",
    "Trust the whole shop, not the platform: total site sales divided by total advert spend is the honest number when the platform under-reports.": "اعتمد على المتجر كله مش على المنصة: إجمالي مبيعات الموقع مقسوم على إجمالي مصروف الإعلانات هو الرقم الصادق لما المنصة تقلّل الأرقام.",
    "If fewer than 20 in every 100 stop on the first three seconds, the opening is the problem, not the audience.": "لو أقل من 20 من كل 100 بيقفوا على أول تلات ثواني، تبقى المشكلة في البداية مش في الجمهور.",
    "Who the book says to work with, how to check them before sending anything, and the deal it recommends.": "الكتاب بيقول تشتغل مع مين، وإزاي تتأكد منهم قبل ما تبعت حاجة، والاتفاق اللي بينصح بيه.",
    "Micro accounts, 10 thousand to 100 thousand followers, are the target: their audience trusts them like friends, the niche is clear, engagement is high, and they accept a free piece.": "الحسابات المتوسطة، من 10 آلاف لـ100 ألف متابع، هي الهدف: جمهورهم بيثق فيهم زي الأصحاب، والتخصص واضح، والتفاعل عالي، وبيقبلوا قطعة ببلاش.",
    "Nano accounts, under 10 thousand, are the book's hidden treasure and will work for one piece.": "الحسابات الصغيرة، تحت 10 آلاف، كنز الكتاب المخفي وبتشتغل بقطعة واحدة.",
    "Check before you send: engagement under 1.5% is dead or bought, look for 3% and above on a micro account. Read the comments, real people ask about size and where to buy. If 40% of the audience is outside Egypt, walk away.": "اتأكد قبل ما تبعت: تفاعل تحت 1.5% يبقى ميت أو مشترى، ودوّر على 3% أو أكتر في حساب متوسط. اقرا الكومنتات، الناس الحقيقية بتسأل عن المقاس وفين يشتروا. ولو 40% من الجمهور برّه مصر، ابعد.",
    "Start with a gift, no strings. Then move the ones who sold to a code: 10% off for their audience and 10% commission for them.": "ابدأ بهدية من غير شروط. وبعدها اللي باعوا اتنقلهم لكود: خصم 10% لجمهورهم وعمولة 10% ليهم.",
    "Agree reuse rights for six months, so their video can run as your own advert. The book says that video beats a studio advert ten times over.": "اتفق على حق إعادة الاستخدام ست شهور، عشان الفيديو بتاعهم يشتغل إعلان ليك. الكتاب بيقول الفيديو ده بيكسب إعلان الاستوديو عشر مرات.",
    "Seed thirty boxes in the same week, not one a month, so the target customer sees the brand everywhere at once.": "ابعت تلاتين كرتونة في نفس الأسبوع، مش واحدة كل شهر، عشان العميل المستهدف يشوف الماركة في كل حتة مرة واحدة.",
    "· What was left out, and why": "· اللي اتساب برّه، وليه",
    "So you know what you are not getting here. These subjects were looked for and the book does not cover them, so nothing was written rather than guessed.": "عشان تعرف إيه اللي مش هتلاقيه هنا. المواضيع دي اتدوّر عليها والكتاب مش بيتكلم عنها، فمفيش حاجة اتكتبت بدل التخمين.",
    "Selling wholesale, or to shops and trade buyers: the book only covers the wholesale market as a place to buy fabric, not as a place to sell.": "البيع بالجملة، أو للمحلات والتجار: الكتاب بيتكلم عن سوق الجملة كمكان تشتري منه قماش، مش كمكان تبيع فيه.",
    "Email marketing beyond the abandoned cart, search adverts, and pricing by competitor: not covered.": "التسويق بالإيميل غير السلة المتروكة، وإعلانات البحث، والتسعير على المنافس: مش موجود في الكتاب.",
    "Nothing on this page is invented. Every line above is the book's own advice, with its chapter.": "مفيش حاجة في الصفحة دي من عندنا. كل سطر فوق نصيحة الكتاب نفسه، وفصله مكتوب.",
    "Nothing is sent to Meta, so there is no ad data to show: the orders below are counted from the store alone, and the numbers from Meta are not zeros, they do not exist. Save a Pixel ID in section 9 to switch it on.": "مفيش حاجة بتتبعت لميتا، فمفيش بيانات إعلانات تتعرض: الأوردرات اللي تحت محسوبة من المتجر لوحده، وأرقام ميتا مش أصفار، هي مش موجودة. احفظ Pixel ID في القسم 9 عشان تشغّلها.",
    "orders in these campaigns came in on a tagged link.": "أوردر في الحملات دي جاي من لينك متعلّم.",
    "First-order discount": "خصم أول أوردر",
    "5% for new customers. Builds trust. Keep it below your margin.": "5% للعملاء الجدد. بيبني ثقة. وخلّيه أقل من الهامش بتاعك.",
    "Two-piece bundle": "باكدج قطعتين",
    "Small discount when someone buys two shirts (two colours). Raises the average order.": "خصم صغير لما حد يشتري قميصين (لونين). بيرفع متوسط الأوردر.",
    "Last pieces": "آخر القطع",
    "Post the remaining quantity when a colour is low in stock (the Stock column in Products shows it).": "انشر الكمية الفاضلة لما لون يقل في المخزون (عمود المخزون في المنتجات بيبينها).",
    "Restock alert": "تنبيه رجوع المخزون",
    "Ask followers to message you to be first when a sold-out colour returns.": "اطلب من المتابعين يبعتوا لك عشان يبقوا أول ناس لما لون خلص يرجع.",
    "Refer a friend": "رشّح صاحبك",
    "Fixed discount for both when the friend mentions the previous customer.": "خصم ثابت للاتنين لما الصاحب يذكر العميل القديم.",
    "Email alert for new chats": "تنبيه إيميل للشاتات الجديدة",
    "When a customer starts a new chat, owners and available support agents get one email (sent from TELEGANT's Gmail account). The Gmail app password is stored as a Supabase secret, never in this page. Sender address, name and provider are in": "لما عميل يبدأ شات جديد، المالكين وموظفي الدعم المتاحين بيوصلهم إيميل واحد (متبعت من حساب Gmail بتاع TELEGANT). وباسورد تطبيق Gmail متخزن كسر في Supabase، ومش في الصفحة دي. وعنوان المرسل والاسم والخدمة في",
    "Order emails & sender": "إيميلات الأوردرات والمرسل",
    "One sender for every email the store sends. Turn off any type you do not want sent (all are ON today, nothing changes until you switch one off). Manual emails you write to a customer are never blocked.": "مرسل واحد لكل إيميل المتجر بيبعته. اقفل أي نوع مش عايزه يتبعت (كله شغال النهاردة، ومفيش حاجة بتتغير لحد ما تقفل نوع). والإيميلات اللي بتكتبها بنفسك لعميل مش بتتقفل أبداً.",
    "Gmail SMTP (current)": "Gmail SMTP (الحالي)",
    "Resend (needs your own domain)": "Resend (محتاج دومين بتاعك)",
    "Sender name": "اسم المرسل",
    "Sender address (Resend only)": "عنوان المرسل (Resend بس)",
    "With Gmail the address is always the connected Gmail account (only the name changes). Resend sends from the address above once your domain is verified and its key is saved as a Supabase secret, never typed here. Until then Gmail is used.": "مع Gmail العنوان دايماً حساب Gmail المربوط (الاسم بس هو اللي بيتغير). وResend بيبعت من العنوان اللي فوق بعد ما دومينك يتأكد ومفتاحه يتخزن كسر في Supabase، مش مكتوب هنا. ولحد ساعتها بيتبعت بـGmail.",
    "Order confirmation (customer)": "تأكيد الأوردر (للعميل)",
    "Status updates (customer)": "تحديث الحالة (للعميل)",
    "Delivery code (customer)": "كود التسليم (للعميل)",
    "Invoice on delivery (customer)": "فاتورة عند التسليم (للعميل)",
    "Payment received (customer)": "تم استلام الدفع (للعميل)",
    "Order cancelled (customer + team)": "أوردر ملغي (للعميل والفريق)",
    "Refund (customer)": "مرتجع (للعميل)",
    "New chat alert (owner + support)": "تنبيه شات جديد (للمالك والدعم)",
    "Chat survey (customer)": "استبيان الشات (للعميل)",
    "Save email settings": "احفظ إعدادات الإيميل",
    'Facebook Pixel': 'بكسل فيسبوك',
    /* ---- Accounting ---- */
    "Cancelled orders": "أوردرات ملغية",
    "InstaPay fees covered": "مصاريف إنستاباي مغطّاة",
    "no InstaPay orders in this period": "مفيش أوردرات إنستاباي في الفترة دي",
    "Sales before InstaPay fees": "المبيعات قبل مصاريف إنستاباي",
    "InstaPay fees you covered": "مصاريف إنستاباي اللي غطيتها",
    "Customers who pay by InstaPay have the transfer fee covered: 0.1% of the order, capped at 20 EGP. In this period that came to": "العملاء اللي بيدفعوا بإنستاباي بنغطي لهم مصاريف التحويل: 0.1% من الأوردر بحد أقصى 20 جنيه. وفي الفترة دي طلعت",
    ". Revenue above is the money that actually arrived, so this fee is": ". والإيراد اللي فوق هو الفلوس اللي وصلت فعلاً، فالمصروف ده",
    "already out of it": "متخصوم منه خلاص",
    "and is not taken off profit a second time. It is a payment cost, not a promotion, so it is kept apart from discount codes.": "ومش بيتخصم من المكسب تاني. ده مصروف دفع، مش عرض، عشان كده منفصل عن أكواد الخصم.",
    "Are we heading the right way?": "ماشيين في السكة الصح؟",
    "Guide thresholds, compared with the previous period of the same length.": "حدود الدليل، مقارنة بالفترة اللي قبلها بنفس الطول.",
    "Nothing was delivered in this period, so every indicator here reads n/a rather than a made-up score.": "مفيش حاجة اتسلّمت في الفترة دي، فكل مؤشر هنا مكتوب جنبه غير متاح بدل رقم متخيّل.",
    "Net profit margin": "هامش صافي الربح",
    "(No data · Healthy: 20% or more)": "(مفيش بيانات · الصحي: 20% أو أكتر)",
    "Gross margin (sales minus materials)": "هامش الربح الإجمالي (المبيعات ناقص الخامات)",
    "(No data · Healthy: 50% or more)": "(مفيش بيانات · الصحي: 50% أو أكتر)",
    "Revenue growth vs previous period": "نمو الإيراد عن الفترة اللي قبلها",
    "(No data · Healthy: not shrinking)": "(مفيش بيانات · الصحي: مش بيقل)",
    "(Needs attention · Healthy: under 5%)": "(محتاج وقفة · الصحي: أقل من 5%)",
    "Delivery speed (order to delivered)": "سرعة التسليم (من الأوردر للتسليم)",
    "(No data · Healthy: 5 days or less)": "(مفيش بيانات · الصحي: 5 أيام أو أقل)",
    "Orders vs break-even": "الأوردرات مقابل نقطة التعادل",
    "(No data · Orders needed to cover expenses)": "(مفيش بيانات · الأوردرات اللي تغطي المصاريف)",
    "InstaPay fees": "مصاريف إنستاباي",
    "Payment method": "طريقة الدفع",
    "InstaPay fee covered": "مصاريف إنستاباي مغطّاة",
    "Spend category": "بند المصروف",
    "Top customers": "أكبر العملاء",
    "Low stock (5 or fewer)": "مخزون قليل (5 أو أقل)",
    "Add purchase / expense / income": "ضيف مشترى / مصروف / إيراد",
    "Purchase (material)": "مشترى (خامات)",
    "Other income": "إيراد تاني",
    "Money in = completed (delivered) orders. Money out = purchases and expenses. Balance runs like a bank statement.": "الداخل = أوردرات اتسلّمت. والخارج = مشتريات ومصاريف. والرصيد ماشي زي كشف حساب بنك.",
    "All time": "من الأول",
    "Opening balance": "رصيد أول المدة",
    "· Money in": "· داخل",
    "· Money out": "· خارج",
    "· Closing balance": "· رصيد آخر المدة",
    "Money out": "خارج",
    "Money in": "داخل",
    "Tax invoice": "فاتورة ضريبية",
    "In the books": "في الدفاتر",
    "Invoice document": "مستند الفاتورة",
    "Cash on delivery": "دفع عند الاستلام",
    "InstaPay (transfer before delivery)": "إنستاباي (تحويل قبل التسليم)",
    "Amount EGP": "المبلغ بالجنيه",
    "Orders in progress": "أوردرات شغّالة",
    /* ---- Documents and Staff speed ---- */
    "Small (12% of the width)": "صغير (12% من العرض)",
    "Medium (18%)": "متوسط (18%)",
    "Large (26%)": "كبير (26%)",
    "Download the PDF with the logo": "نزّل الـ PDF باللوجو",
    "The contract": "العقد",
    "Contract number": "رقم العقد",
    "Total value (EGP)": "القيمة الإجمالية (جنيه)",
    "Term (days)": "المدة (أيام)",
    "Final delivery date": "تاريخ التسليم النهائي",
    "Which terms go in the contract": "أي شروط تدخل العقد",
    "Set of terms": "مجموعة الشروط",
    "The book's terms (chapter 11) - the default": "شروط الكتاب (فصل 11) - الافتراضي",
    "His template, word for word": "القالب بتاعه، كلمة بكلمة",
    "Mark which source each clause came from, so you can see what the book changed. Turn it off before sending the contract out.": "علّم كل بند جاي من فين، عشان تشوف الكتاب غيّر إيه. واقفله قبل ما تبعت العقد.",
    "First party - TELEGANT (the brand)": "الطرف الأول - TELEGANT (الماركة)",
    "Second party - the factory": "الطرف التاني - المصنع",
    "Factory name": "اسم المصنع",
    "Payments (annex 1)": "الدفعات (ملحق 1)",
    "Advance (EGP)": "مقدّم (جنيه)",
    "After first inspection (EGP)": "بعد أول فحص (جنيه)",
    "Final, 25% or more (EGP)": "الباقي، 25% أو أكتر (جنيه)",
    "Order lines (annex 1, up to 3)": "بنود الأوردر (ملحق 1، لحد 3)",
    "Item 1": "البند 1",
    "Item 2": "البند 2",
    "Item 3": "البند 3",
    "Fabric received (annex 2, up to 3)": "القماش المستلم (ملحق 2، لحد 3)",
    "Fabric 1": "القماش 1",
    "Fabric 2": "القماش 2",
    "Fabric 3": "القماش 3",
    "Trims (annex 2, up to 3)": "الإكسسوار (ملحق 2، لحد 3)",
    "Trim 1": "إكسسوار 1",
    "Trim 2": "إكسسوار 2",
    "Trim 3": "إكسسوار 3",
    "Include the three annexes (specification, fabric receipt, quality)": "ضمّن الملاحق التلاتة (المواصفات، استلام القماش، الجودة)",
    "Managing Director": "المدير التنفيذي",
    "Cover the logo the document already has: a white box over that corner, so anything printed in that corner goes with it. Look at the preview below; turn it off to only add the logo and leave the document as it is.": "غطّي اللوجو اللي في المستند: مربع أبيض على الركن ده، فأي حاجة مطبوعة في الركن تروح معاه. بص على المعاينة اللي تحت، واقفله لو عايز تضيف اللوجو بس وتسيب المستند زي ما هو.",
    "Slow right now": "بطيء دلوقتي",
    "No order is in progress at the moment, so nothing is waiting. This fills in as soon as a new order is placed.": "مفيش أوردر شغّال دلوقتي، فمفيش حاجة مستنية. الجزء ده بيتملى أول ما أوردر جديد يتعمل.",
    "What this page can and cannot know": "الصفحة دي تعرف إيه ومتعرفش إيه",
    "Every figure is the gap between two status changes in the order timeline. Nothing is estimated or filled in.": "كل رقم هو الفرق بين تغييرين في حالة الأوردر على التايم لاين. ومفيش رقم متخيّل ولا متكمّل.",
    "The timeline records the": "التايم لاين بيسجّل",
    "that pressed the step, not which person. Two drivers share one \"delivery\" figure, so it cannot rank staff against each other yet.": "اللي ضغط الخطوة، مش مين الشخص. واتنين دليفري ليهم نفس رقم \"التسليم\"، فمش ينفع ترتّب الموظفين على بعض لسه.",
    "A step with 0 orders was never used in this range. A cancelled order still counts in a step's average if it reached both ends of that step.": "الخطوة اللي فيها 0 أوردر مامشتش في الفترة دي. والأوردر الملغي بيدخل في متوسط الخطوة لو وصل لطرفيها.",
    "Delivery ends when the code is confirmed at the door. There is no separate record of the customer opening the door.": "التسليم بيخلص لما الكود يتأكد عند الباب. ومفيش سجل منفصل لإن العميل فتح الباب.",
    "This page does not change anything. It only reads orders and their timeline, every time you open the tab, so with thousands of orders it will take a moment to load.": "الصفحة دي مبتغيّرش حاجة. بتقرا الأوردرات والتايم لاين بتاعها كل مرة تفتح التاب، فمع آلاف الأوردرات هتاخد لحظة تحميل.",
    "Placed → obtaining material": "اتعمل → بيجيب الخامة",
    "Obtaining material → cutting": "بيجيب الخامة → القص",
    "Cutting → assembling": "القص → التجميع",
    "Assembling → adding photo": "التجميع → إضافة الصورة",
    "Adding photo → ready for pickup": "إضافة الصورة → جاهز للاستلام",
    "Ready → collected by delivery": "جاهز → الدليفري خده",
    "Collected → picked up": "خده الدليفري → اتستلم",
    "Picked up → on the way": "اتستلم → في الطريق",
    "On the way → at the customer": "في الطريق → عند العميل",
    "At the customer → delivered": "عند العميل → اتسلّم",
    /* ---- Pattern maker ---- */
    "Chest width (flat)": "عرض الصدر (مفروش)",
    "Body length": "طول الجسم",
    "Shoulder width": "عرض الكتف",
    "Sleeve length": "طول الكم",
    "Sleeve width (flat)": "عرض الكم (مفروش)",
    "Neck width": "عرض الرقبة",
    "Front neck drop": "نزلة الرقبة من قدام",
    "Back neck drop": "نزلة الرقبة من ورا",
    "Scale: chest width (flat) is": "المقياس: عرض الصدر (مفروش) هو",
    "Scale: body length is": "المقياس: طول الجسم هو",
    "Scale: person's height is": "المقياس: طول الشخص هو",
    "InBody sheet (optional) height": "ورقة InBody (اختياري) الطول",
    "body fat": "دهون الجسم",
    "date on it": "التاريخ اللي عليها",
    "Read measurements from the photo (AI)": "اقرا المقاسات من الصورة (ذكاء اصطناعي)",
    "Measure on the photo by hand": "قيس على الصورة بإيدك",
    "Pattern PDF (spec + overview)": "PDF الباترون (المواصفات + نظرة عامة)",
    "Pattern PDF + full-size sheets (print at 100%)": "PDF الباترون + ورق بالمقاس الكامل (اطبعه 100%)",
    "Measurements PDF for the customer": "PDF المقاسات للعميل",
    "Spec sheet the factory signs (book, chapter 9)": "ورقة المواصفات اللي المصنع يوقّعها (الكتاب، فصل 9)",
    "Shoulder step": "خطوة الكتف",
    "1 cm - chapter 9's text": "1 سم - نص فصل 9",
    "2 cm - chapter 9's own example table (default)": "2 سم - جدول المثال في فصل 9 نفسه (الافتراضي)",
    "Shrinkage allowance": "سماحية القلش",
    "Exact - chapter 15 (70 cm becomes 73.5 at 5%)": "بالظبط - فصل 15 (70 سم تبقى 73.5 عند 5%)",
    "Rounded up - chapter 8 (70 cm becomes 74)": "متقرّب لفوق - فصل 8 (70 سم تبقى 74)",
    "Shrinkage in length (%)": "القلش في الطول (%)",
    "Build the spec sheet": "اعمل ورقة المواصفات",
    "Copy it for the factory": "انسخها للمصنع",
    "Spec sheet": "ورقة المواصفات",
    "Graded size chart": "جدول المقاسات المدرّج",
    "Read the measurements in an AI you already use": "اقرا المقاسات في أي ذكاء اصطناعي بتستخدمه",
    "Copy prompt": "انسخ البرومبت",
    "Rebuild the prompt from the scale above": "عيد بناء البرومبت من المقياس اللي فوق",
    "The answer must be exactly this shape, numbers in cm:": "الإجابة لازم تكون بالشكل ده بالظبط، والأرقام بالسنتيمتر:",
    "Check and fill the measurements": "راجع المقاسات واملأها",
    "Pick a model and a size, or enter the finished garment measurements in cm (flat). You get a spec sheet the factory signs, and full-size sheets you print at 100%.": "اختار موديل ومقاس، أو اكتب مقاسات القطعة النهائية بالسنتيمتر (مفروش). بتطلع ورقة مواصفات المصنع بيوقّعها، وورق بالمقاس الكامل تطبعه 100%.",
    /* ---- Cost and price ---- */
    "Running costs a month (EGP)": "مصاريف التشغيل في الشهر (جنيه)",
    "Shirts you expect to sell a month": "قمصان متوقع تبيعها في الشهر",
    "Ad cost to get one sale (EGP)": "تكلفة إعلان تجيب بيعة واحدة (جنيه)",
    "Payment fee (%)": "نسبة مصاريف الدفع (%)",
    "Payment fee per order (EGP)": "مصاريف الدفع للأوردر (جنيه)",
    "Cash collection per order (EGP)": "تحصيل الكاش للأوردر (جنيه)",
    "Returns (%)": "المرتجعات (%)",
    "What one return costs you (EGP)": "المرتجع الواحد يكلفك كام (جنيه)",
    "One shirt at a time": "قميص واحد بالمرة",
    "Its fabric and making": "قماشه وتصنيعه",
    "Weight (gsm)": "الوزن (جرام في المتر المربع)",
    "Roll width (cm)": "عرض التوب (سم)",
    "Metres per shirt": "أمتار للقميص",
    "Fabric price per metre (EGP)": "سعر المتر (جنيه)",
    "Use the numbers from the Fabrics tab": "استخدم أرقام تاب الخامات",
    "· Per shirt": "· للقميص",
    "Multiplier on landed cost": "المضاعف على التكلفة الواصلة",
    "Fabric, with 5% waste": "القماش، مع 5% هدر",
    "Your running costs": "مصاريف التشغيل",
    "Returns allowance": "مخصص المرتجعات",
    "Selling price": "سعر البيع",
    "The suggested price": "السعر المقترح",
    "Per shirt": "للقميص",
    "What you keep at each price": "بتاخد كام عند كل سعر",
    "above the floor": "فوق الأرضية",
    "under the 50% floor": "تحت أرضية 50%",
    "Every product at its current price": "كل منتج بسعره الحالي",
    "in this range were pressed from your own owner account, not from the manufacturer or delivery login. Until staff press the steps themselves, these times measure your own clicking through the flow.": "في الفترة دي اتعملوا من حسابك انت كمالك، مش من حساب المصنع ولا الدليفري. ولحد ما الموظفين يضغطوا الخطوات بنفسهم، المواعيد دي بتقيس ضغطك انت في الشاشات.",
    "Pick a model and a size, or enter the finished garment measurements in cm (flat). You get a professional PDF for the manufacturer: tech spec, scaled overview of all pieces, and optional full-size sheets to print at 100%. Each model keeps its own collar height, neck drops, fabric and photo.": "اختار موديل ومقاس، أو اكتب مقاسات القطعة النهائية بالسنتيمتر (مفروش). بتطلع PDF احترافي للمصنع: ورقة المواصفات، ونظرة عامة على كل القطع بمقياس مرسوم، وورق بالمقاس الكامل تطبعه 100% لو حبيت. وكل موديل بيفضل محتفظ بارتفاع رقبته ونزلاتها وقماشه وصورته.",
    /* ---- the rest of the admin ---- */
    "Give someone a page": "ادّي حد صفحة",
    "View only": "عرض بس",
    "for each page it may open, then press Give.": "لكل صفحة مسموح له يفتحها، وبعدها اضغط ادّي.",
    "Loading…": "بيحمّل…",
    "Loading...": "بيحمّل...",
    "below.": "تحت.",
    "Provider": "الخدمة",
    "role": "الصلاحية",
    "weight": "الوزن",
    "muscle": "العضل",
    "Fees": "المصاريف",
    "Landed": "التكلفة الواصلة",
    "Size": "المقاس",
    "Company": "الشركة",
    "Licence": "الترخيص",
    "Open End": "أوبن إند (غزل مفتوح)",
    "Ring Spun": "رينج سبن (غزل حلقي)",
    "Compact": "كومباكت",
    "On the payroll, with no login": "في المرتبات، من غير دخول",
    "On the payroll": "في المرتبات",
    "Income tax on your profit": "ضريبة الدخل على مكسبك",
    "Simplified, Law 6/2025": "مبسّط، قانون 6/2025",
    "Law 6/2025, art 10": "قانون 6/2025، مادة 10",
    "VAT Law 67/2016, art 16": "قانون القيمة المضافة 67/2016، مادة 16",
    "x4 and above: the book’s ideal": "x4 وأكتر: مثالي الكتاب",
    "time from an agent taking the chat to closing it.": "الوقت من ما الموظف ياخد الشات لحد ما يقفله.",
    /* ---- page names and the last labels ---- */
    "Analytics": "التحليلات",
    "Staff speed": "سرعة الشغل",
    "Discounts": "أكواد الخصم",
    "Users": "المستخدمون",
    "Accounting": "الحسابات",
    "Chat": "المحادثات",
    "Service KPIs": "مؤشرات الخدمة",
    "Agents": "حسابات الدليفري والمصنع",
    "Orders": "الطلبات",
    "Products": "المنتجات",
    "Categories": "الأقسام",
    "Reviews": "التقييمات",
    "Pages": "الصفحات",
    "Customers": "العملاء",
    "Messages": "الرسائل",
    "Books": "الدفاتر",
    "ERP": "المخزون والشراء",
    "Fabrics": "الخامات والخيوط",
    "Cost and price": "التكلفة والسعر",
    "Pattern maker": "باني الباترون",
    "Size": "المقاسات",
    "Factory and receiving": "المصانع والاستلام",
    "Tools and rescue": "أدوات وإنقاذ",
    "Marketing": "التسويق",
    "Documents": "المستندات",
    "Settings": "الإعدادات",
    "Payroll": "المرتبات",
    "Tax": "الضرايب",
    "Access": "الصلاحيات",
    "Give these pages": "ادّي الصفحات دي",
    "No access": "مفيش وصول",
    "Stamp duty": "دمغة",
    "State development fee (Law 147/1984)": "رسم تنمية الدولة (قانون 147/1984)",
    "Law 6/2025 art 7 exempts you": "قانون 6/2025 مادة 7 بيعفيك",
    "Law 147/1984 (fee); Law 6/2025 art 7 (exemption)": "قانون 147/1984 (الرسم)؛ قانون 6/2025 مادة 7 (الإعفاء)",
    "Law 6/2025, arts 7, 8, 9": "قانون 6/2025، مواد 7 و8 و9",
    "Withholding on supplier payments": "خصم من مدفوعات الموردين",
    "Needs registration first": "محتاج تسجيل الأول",
    "Ease": "السهولة",
    "Handled by": "اتعامل معاه مين",
    "overall stars (1-5).": "النجوم عموماً (من 1 لـ5).",
    "paid": "مدفوع",
    "Nothing here.": "مفيش حاجة هنا.",
    "Month": "الشهر",
    "Purchases": "المشتريات",
    "Share": "النصيب",
    "Law 6/2025 art 11 takes you out of the withholding system": "قانون 6/2025 مادة 11 بيخرجك من نظام الخصم من المدفوعات",
    "Law 6/2025, art 11": "قانون 6/2025، مادة 11",
    "Not registered": "مش مسجّل",
    "unmapped_category": "بند من غير حساب",
    "no_unit_cost": "منتج من غير تكلفة",
    "no_account": "من غير حساب",
    "What this tab does not do": "الصفحة دي مبتعملش إيه",
    "A code takes money off the items in the cart": "الكود بينزّل من فلوس الحاجات اللي في السلة",
    "One table the factory works to and signs": "جدول واحد المصنع بيشتغل عليه وبيوقّعه",
    "Copy the prompt below": "انسخ البرومبت اللي تحت",
    "The law's own figures": "أرقام القانون نفسه",
    "sent to the customer": "اتبعت للعميل",
    "resolved by hand": "اتحلّت بالإيد",
    "If you employ people": "لو عندك ناس بتشتغل عندك",
    "No one else has a page yet": "مفيش حد تاني له صفحة لسه",
    "is for a lost or replaced phone": "دي للتليفون اللي ضاع أو اتغيّر",
    "If you switch it on for yourself": "لو شغّلتها لنفسك",
    "These people are paid but have no account": "الناس دي بتتقبض بس ملهاش حساب",
    "step changes in this range were made by the owner account": "تغيير خطوة في الفترة دي اتعملوا من حساب المالك",
    /* ---- sentences with markup inside them ---- */
    "⟦1⟧ in this range were pressed from your own owner account, not from the manufacturer or delivery login. Until staff press the steps themselves, these times measure your own clicking through the flow.": "⟦1⟧ في الفترة دي اتعملوا من حسابك انت كمالك، مش من حساب المصنع ولا الدليفري. ولحد ما الموظفين يضغطوا الخطوات بنفسهم، المواعيد دي بتقيس ضغطك انت في الشاشات.",
    "⟦1⟧ in this range were made by the owner account, not by the manufacturer or delivery login. Those measure your own clicking, so treat the averages as a test of the flow until staff use it.": "⟦1⟧ في الفترة دي اتعملوا من حساب المالك، مش من حساب المصنع ولا الدليفري. ودي بتقيس ضغطك انت، فخد المتوسطات كاختبار للنظام لحد ما الموظفين يشتغلوا عليه.",
    "⟦1⟧ in this range were pressed from your own owner account, not from the manufacturer or delivery login. Until staff press the steps themselves, these times measure your own clicking through the flow. ⟦2⟧": "⟦1⟧ في الفترة دي اتعملوا من حسابك انت كمالك، مش من حساب المصنع ولا الدليفري. ولحد ما الموظفين يضغطوا الخطوات بنفسهم، المواعيد دي بتقيس ضغطك انت في الشاشات. ⟦2⟧",
    "46 of the 133 step changes in this range were made by the owner account, not by the manufacturer or delivery login. Those measure your own clicking, so treat the averages as a test of the flow until staff use it.": "46 من الـ133 تغيير خطوة في الفترة دي اتعملوا من حساب المالك، مش من حساب المصنع ولا الدليفري. ودي بتقيس ضغطك انت، فخد المتوسطات كاختبار للنظام لحد ما الموظفين يشتغلوا عليه.",
    "Balance": "الرصيد",
    "Job": "الوظيفة",
    "Paste the AI's answer here": "الصق إجابة الذكاء الاصطناعي هنا",
    "Paste the AI’s answer here": "الصق إجابة الذكاء الاصطناعي هنا",
    "Reference / order no.": "رقم المرجع أو الأوردر",
    "Fabric (e.g. cotton jersey 95/5, 190 gsm)": "القماش (مثلاً جيرسي قطن 95/5، 190 جرام)",
    "Extra notes for the manufacturer": "ملاحظات زيادة للمصنع",
    "chest width in cm": "عرض الصدر بالسنتيمتر",
    "DD/MM/YYYY": "يوم/شهر/سنة",
    "name@mail.com or 010xxxxxxxx": "name@mail.com أو 010xxxxxxxx",
    "Section text": "نص القسم",
    "The fabric, if you know it (optional)": "القماش لو تعرفه (اختياري)",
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
    [/^(\d+) of (\d+) orders placed in this period were cancelled$/, '$1 من $2 أوردر اتعملوا في الفترة دي اتلغوا'],
    [/^([\d,.]+) units$/, '$1 قطعة'],
    [/^(\d+) of (\d+) step changes$/, '$1 من $2 تغيير خطوة'],
    [/^(\d+) orders · placed to ready for pickup$/, '$1 أوردر · من الأوردر لجاهز للاستلام'],
    [/^(\d+) orders · ready to in the driver’s hands$/, '$1 أوردر · من جاهز لإيد السواق'],
    [/^(\d+) orders · picked up to delivered$/, '$1 أوردر · من الاستلام للتسليم'],
    [/^(\d+) orders · placed to delivered$/, '$1 أوردر · من الأوردر للتسليم'],
    [/^Every order: (\d+) placed, (.+?)\. Times are Cairo time\. Everything below comes from the order timeline, nothing is estimated\.$/,
      'كل أوردر: $1 اتعملوا، $2. المواعيد بتوقيت القاهرة. وكل اللي تحت جاي من تايم لاين الأوردر، ومفيش حاجة متخيّلة.'],
    [/^(\d+) orders delivered in this range: (\d+) carry a make time and (\d+) a delivery time\..*$/,
      '$1 أوردر اتسلّموا في الفترة دي: $2 ليهم وقت تصنيع و$3 ليهم وقت تسليم. الباقي اتقفل من غير ما الخطوات تتضغط، فمش داخل في المتوسطات.'],
    [/^(\d+) of (\d+) step changes in this range were made by the owner account.*$/,
      '$1 من $2 تغيير خطوة في الفترة دي اتعملوا من حساب المالك، مش من حساب المصنع ولا الدليفري. ودي بتقيس ضغطك انت، فخد المتوسطات كاختبار للنظام مش تقييم للناس.'],
    [/^Build a PDF with the TELEGANT logo on it.*$/,
      'اعمل PDF عليه لوجو TELEGANT، بالعربي أو الإنجليزي: عقد التصنيع، أو فاتورة، أو أي مستند تاني. كل حاجة بتتعمل في المتصفح ده ومفيش حاجة بتترفع.'],
    [/^What one shirt really costs.*$/,
      'القميص الواحد بيكلفك كام فعلاً، وبتاخد كام عند كل سعر. القماش زايد 5% هدر، والتصنيع، والإكسسوار، والنقل، وبعدها مصاريف التشغيل والإعلانات والعمولات والمرتجعات. والكتاب بيحسبها بالترتيب ده.'],
    [/^The book’s own example:.*$/,
      'مثال الكتاب نفسه: 2.75% + 3 جنيه على الكارت، و5 لـ10 جنيه تحصيل كاش، و10 لـ15% من المبيعات بترجع بحوالي 50 جنيه للقطعة، و80 لـ150 جنيه إعلانات للقميص اللي بيتكلف 600.'],
    [/^Your running costs spread over the shirts you expect to sell.*$/,
      'مصاريف التشغيل موزّعة على القمصان اللي متوقع تبيعها، وتكلفة إعلان البيعة الواحدة، ومصاريف الدفع والكاش، والمرتجعات بتكلفك كام. الكتاب بيحسب كل ده قبل ما يحط السعر.'],
    [/^The cloth and the making of this one shirt\..*$/,
      'القماش وتصنيع القميص ده لوحده. والقماش عليه هدر 5% زي الكتاب؛ وسعر المصنع هو التصنيع اللي الكتاب بيحطه الأول.'],
    [/^The highest price in the book’s ladder.*$/,
      'أعلى سعر في سلم الكتاب اللي لسه بيخليك فوق أرضية 50% - يعني أكتر حاجة بتاخدها من كل قميص. والسلم اللي تحت بيبين السعر الأقل أو الأعلى بيعمل إيه.'],
    [/^The ladder stops at x5 on landed cost.*$/,
      'السلم بيقف عند x5 على التكلفة الواصلة؛ والكتاب بيعتبر x4 هو المثالي، فأي سعر فوق كده قرارك انت.'],
    [/^Book, chapter 18: the multipliers.*$/,
      'الكتاب، فصل 18: المضاعفات، وأرضية 50%، والأسعار اللي بتخلص بـ9. والكتاب عمره ما حدد سعر بيع واحد - اختيار أعلى سعر يفضل فوق الأرضية هو اللي بيعمله.'],
    [/^Each line is a price for this shirt.*$/,
      'كل سطر سعر للقميص ده: مضاعف الكتاب على تكلفته الواصلة، ومقرّب لسعر بيخلص بـ9 (فصل 18). ومفيش أي حاجة بتتغير في المتجر.'],
    [/^Margin (\d+)%$/, 'هامش $1%'],
    [/^x(\d+) · Margin (\d+)%$/, 'x$1 · هامش $2%'],
    [/^Type the address of an account that already exists.*$/,
      'اكتب إيميل حساب موجود بالفعل، واختار الصفحات اللي يفتحها، وبعدها اضغط ادّي.'],
    [/^means the page opens and shows everything on it.*$/,
      'معناها الصفحة بتفتح وبتوري كل حاجة فيها، بس مفيش حاجة فيها تتحفظ، وده متطبّق في قاعدة البيانات نفسها، مش في الشاشة بس.'],
    [/^is what a page grant did before\..*$/,
      'دي كانت طريقة منح الصفحة زمان. وانت دايماً محتفظ بكل الصفحات بتعديل، ومفيش حاجة هنا تقدر تسحبها منك.'],
    [/^Cover the logo the document already has.*$/,
      'غطّي اللوجو اللي في المستند: مربع أبيض على الركن ده، فأي حاجة مطبوعة في الركن تروح معاه. بص على المعاينة اللي تحت، واقفله لو عايز تضيف اللوجو بس وتسيب المستند زي ما هو.'],
    [/^If you switch it on for yourself, keep that phone safe.*$/,
      'لو شغّلتها لنفسك، خلي التليفون ده في مكان أمين - من غيره الشاشة دي تفضل مقفولة، والرجوع هو سطر واحد في إعدادات Supabase.'],
    [/^(\d+) of (\d+) step changes.*were made by the owner account.*$/,
      '$1 من $2 تغيير خطوة في الفترة دي اتعملوا من حساب المالك، مش من حساب المصنع ولا الدليفري. ودي بتقيس ضغطك انت، فخد المتوسطات كاختبار للنظام مش تقييم للناس.'],
    [/^% promoters minus % detractors.*$/,
      'نسبة اللي بيشكروا ناقص نسبة اللي بيذموا ("قد إيه تحب ترشحنا"، من 0 لـ10).'],
    [/^customer said the issue was resolved.*$/,
      'العميل قال إن المشكلة اتحلّت وما رجعش كلّمنا تاني في خلال 7 أيام.'],
    [/^"how easy was it to get the help you needed".*$/,
      '"قد إيه كان سهل تلاقي المساعدة اللي محتاجها" (من 1 لـ5).'],
    [/^(\d+) \((\d+) closed\)$/, '$1 ($2 مقفول)'],
    [/^(\d+) promoters \((\d+)-(\d+)\) · (\d+) passives \((\d+)-(\d+)\) · (\d+) detractors \((\d+)-(\d+)\)$/,
      '$1 بيشكروا ($2-$3) · $4 محايدين ($5-$6) · $7 بيذموا ($8-$9)'],
    [/^(\d+) orders$/, '$1 أوردر'],
    [/^([\d.]+)% margin$/, 'هامش $1%'],
    [/^Enter an email or a phone number to see every order from that customer.*$/,
      'اكتب إيميل أو رقم تليفون عشان تشوف كل أوردرات العميل ده. أرقام مصر بتتطابق بأي شكل (010 أو ‎+20 أو غيره).'],
    [/^Write to any address, or find a customer or an order below.*$/,
      'اكتب لأي عنوان، أو دوّر على عميل أو أوردر تحت عشان تكتب بخصوصه. وانت بتشوف الإيميل نفسه قبل ما يتبعت، ومفيش حاجة بتروح لوحدها.'],
    [/^No orders were delivered in the last 30 days.*$/,
      'مفيش أوردرات اتسلّمت في آخر 30 يوم، فأرقام البيع هنا أصفار لأن مفيش حاجة اتباعت في الفترة دي.'],
    [/^If you switch it on for yourself, keep that phone safe.*$/,
      'لو شغّلتها لنفسك، خلي التليفون ده في مكان أمين - من غيره الشاشة دي تفضل مقفولة، والرجوع سطر واحد في إعدادات Supabase مكتوب في CHANGES.md.'],
    [/^About your order (TG-\d+)$/, 'بخصوص أوردرك $1'],
    [/^(\d+) not set$/, '$1 مش متظبط'],
    [/^([\d.]+)% of revenue$/, '$1% من الإيراد'],
    [/^(\d+) of (\d+) step changes$/, '$1 من $2 تغيير خطوة'],
    [/^Not registered · Left before you must register: (.+)$/, 'مش مسجّل · فاضل قبل ما يلزمك التسجيل: $1'],
    [/^Material purchases: (.+)$/, 'مشتريات خامات: $1'],
    [/^Sales before those fees: (.+)$/, 'المبيعات قبل المصاريف دي: $1'],
    [/^Order (TG-\d+): no unit cost set for (.+), so its cost is not in the books yet$/,
      'أوردر $1: مفيش تكلفة محددة لـ$2، فتكلفته لسه مش في الدفاتر.'],
    [/^It does not file anything\..*$/,
      'الصفحة دي مش بتقدّم أي إقرار. الإقرارات بتروح من بوابة المصلحة، وموقّعة منك أو من محاسبك.'],
    [/^The annual return must be signed by an accountant enrolled.*$/,
      'الإقرار السنوي لازم يوقّعه محاسب مقيد في جدول المحاسبين والمراجعين (مادة 83).'],
    [/^Nothing here (files|is filed|goes to the Authority).*$/,
      'مفيش حاجة هنا بتتبعت للمصلحة.'],
    [/^Nothing here replaces the electronic invoice.*$/,
      'مفيش حاجة هنا بتغني عن الفاتورة الإلكترونية اللي بتروح من نظام المصلحة بعد ما تتسجل.'],
    [/^Rates change with the law\..*$/,
      'النسب بتتغير مع القانون. وكل نسبة متأرخة في المصادر؛ راجعها قبل أي تقديم.'],
    [/^Whether an expense is deductible.*$/,
      'هل المصروف بيتخصم، وإزاي المخزون بيتقيّم، قرارات محاسبية. والصفحة دي بتاخدها من دفاترك زي ما هي.'],
    [/^Every figure below is worked out from your own delivered orders.*$/,
      'كل رقم تحت محسوب من أوردراتك اللي اتسلّمت ومن المشتريات والمصاريف اللي سجلتها في الحسابات. والنسبة والمادة مكتوبين جنب كل سطر. وده حساب، مش إقرار مقدّم.'],
    [/^A code takes money off the items in the cart\..*$/,
      'الكود بينزّل من فلوس الحاجات اللي في السلة. والتوصيل مش داخل في الخصم. وبيتراجع تاني على السيرفر وقت الأوردر، فمش ينفع حد يزوّر كود من المتصفح، والكود الغلط أو المنتهي أو المستعمل بيوقف الأوردر برسالة بدل ما يعدّي بالسعر الكامل.'],
    [/^The law.s own figures, each with the date.*$/,
      'أرقام القانون نفسه، وكل رقم معاه تاريخ ما بدأ. ومش ينفع تغيّرها من هنا، والشهر اللي عدّى بيفضل شغّال بالنسخة اللي كانت سارية وقتها.'],
    [/^If you employ people, payroll tax per person.*$/,
      'لو عندك ناس بتشتغل عندك، ضريبة المرتبات لكل شخص وموقفه من التأمينات في سجل المحاسب؛ والأرقام هنا تقدير على الإجماليات.'],
    [/^One table the factory works to and signs:.*$/,
      'جدول واحد المصنع بيشتغل عليه وبيوقّعه: الخمس نقاط اللي ورقة الكتاب نفسها بتستخدمها، وكل مقاس متدرّج من المقاس اللي قسته، ومع كل نقطة السماحية المسموحة. وملاحظات القص المصري عند الكتاب بتقول إن الكم والطول بيزيدوا شوية عن المقاس الأوروبي، فخد بالك منها.'],
    [/^Copy the prompt below, which already carries your scale.*$/,
      'انسخ البرومبت اللي تحت، وهو شايل المقياس بتاعك، وابعته لأي ذكاء اصطناعي بيشوف الصور ومعاه الصورة، وبعدها الصق إجابته هنا. ومفيش حاجة بتتملى لحد ما العشر مقاسات كلهم يوصلوا.'],
    [/ · sent to the customer$/, ' · اتبعت للعميل'],
    [/ · resolved by hand$/, ' · اتحلّت بالإيد'],
    [/^step changes in this range were made by the owner account.*$/,
      'تغيير خطوة في الفترة دي اتعملوا من حساب المالك، مش من حساب المصنع ولا الدليفري. ودي بتقيس ضغطك انت، فخد المتوسطات كاختبار للنظام مش تقييم للناس.'],
    [/^is for a lost or replaced phone.*$/,
      'دي للتليفون اللي ضاع أو اتغيّر.'],
    [/^If you switch it on for yourself, keep that phone safe.*$/,
      'لو شغّلتها لنفسك، خلي التليفون ده في مكان أمين - من غيره الشاشة دي تفضل مقفولة، والرجوع سطر واحد في إعدادات Supabase.'],
    [/^These people are paid but have no account:.*$/,
      'الناس دي بتتقبض بس ملهاش حساب: مفيش باسورد، ولا دخول، ولا صفحة في الإدارة دي. ومكتوبين هنا عشان الاسم اللي بتدفعله ميبقاش غريب عليك. وإدّي حد منهم دخول حاجة تانية لوحدها - ضيفه فوق بنفس الإيميل، وهو يعمل باسورده من اللينك.'],
    [/^\. If you switch it on for yourself, keep that phone safe.*$/,
      '. لو شغّلتها لنفسك، خلي التليفون ده في مكان أمين - من غيره الشاشة دي تفضل مقفولة، والرجوع سطر واحد في إعدادات Supabase مكتوب في CHANGES.md.'],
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

  /* The explanation lines (tgx) used to be skipped whole, which is how a page could be Arabic
     around the edges and English in the sentence that explains it. Only the marks that must not be
     touched are skipped now: scripts, styles and anything the page asked us to keep. */
  var SKIP = 'script,style,[data-tgx-keep],.tgx-q';

  function key(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  function pat(s) {
    for (var i = 0; i < PATS.length; i++) {
      if (!PATS[i][0].test(s)) continue;
      var o = s.replace(PATS[i][0], PATS[i][1]);
      if (o !== s) return o;          /* a rule that changes nothing must not block the rule that fits */
    }
    return null;
  }

  var WATCHED = false;
  function armWatch(root) {
    if (WATCHED || !root || !window.MutationObserver) return;
    WATCHED = true;
    var t = null;
    var mo = new MutationObserver(function () {
      if (t) clearTimeout(t);
      t = setTimeout(function () { t = null; pass(root); }, 350);
    });
    mo.observe(root, { childList: true, subtree: true, characterData: true });
  }

  function pass(root) {
    if (!root) return 0;
    armWatch(root);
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
      var next = lead + out + trail;
      if (node.nodeValue === next) continue;
      node.nodeValue = next;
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

    /* A sentence with a bold word inside it is not one text node, so no key and no prefix can match
       it: the tail reads "in this range were made by the owner account" with no subject. Translate
       the container instead - swap each child element for a numbered token, translate the whole
       sentence in one piece, then put the elements back. Any sentence with markup inside it (bold,
       a link, a code, a number in a span) goes through this same path. */
    var boxes = root.querySelectorAll('p:not([data-ar]),.note:not([data-ar]),li:not([data-ar]),small:not([data-ar]),div:not([data-ar]),td:not([data-ar])');
    for (var bi = 0; bi < boxes.length; bi++) {
      var bx = boxes[bi];
      if (bx.getAttribute('data-ar') === '1') continue;
      if (bx.closest && bx.closest('[data-tgx-keep]')) continue;
      if (bx.querySelector('input,select,textarea,button')) continue;
      var kids = bx.children;
      if (!kids.length || kids.length > 6) continue;
      var saved = [], flat = '';
      for (var ci = 0; ci < bx.childNodes.length; ci++) {
        var nd = bx.childNodes[ci];
        if (nd.nodeType === 1) {
          saved.push(nd.outerHTML);
          flat += '\u27E6' + saved.length + '\u27E7';
        } else {
          flat += nd.nodeValue;
        }
      }
      var fk = key(flat);
      if (!fk || fk.length < 24) continue;
      var fout = T[fk] || pat(fk);
      if (!fout) continue;
      var html = fout;
      for (var si = 0; si < saved.length; si++) html = html.split('\u27E6' + (si + 1) + '\u27E7').join(saved[si]);
      if (html.indexOf('\u27E6') >= 0) continue;          /* a token left over means a bad key: leave the sentence alone */
      bx.innerHTML = html;
      /* The token puts the bold back, and the bold still holds English of its own: run the pass
         over what we just restored before marking the container done. */
      try { pass(bx); } catch (e2) {}
      bx.setAttribute('data-ar', '1');
      hits++;
    }

    /* Dates and stored text carry English inside an otherwise Arabic line: "Oct - 19 Dec" in a
       range, "Cash on delivery" written into an order when it was placed. Those are not sentences
       to look up, they are words to swap, and they are swapped where they are drawn - the stored
       order itself is never rewritten. */
    /* A bold lead that sits inside a sentence already translated as a whole can be left behind:
       the sentence key hides it behind a token. Translate the lead itself, by table or pattern. */
    var leads = root.querySelectorAll('b,strong,i,em,small,span');
    for (var li = 0; li < leads.length; li++) {
      var le = leads[li];
      if (le.children.length) continue;
      if (le.closest && le.closest(SKIP)) continue;
      var lk = key(le.textContent);
      if (!lk || lk.length < 6) continue;
      var lm = lk.match(/^([0-9]+) of ([0-9]+) step changes$/);
      if (lm) { le.textContent = lm[1] + ' من الـ' + lm[2] + ' تغيير خطوة'; hits++; continue; }
      var lo = T[lk] || pat(lk);
      if (!lo || lo === lk) continue;
      le.textContent = lo;
      hits++;
    }

    var MON = { jan: 'يناير', feb: 'فبراير', mar: 'مارس', apr: 'أبريل', may: 'مايو', jun: 'يونيو',
                jul: 'يوليو', aug: 'أغسطس', sep: 'سبتمبر', oct: 'أكتوبر', nov: 'نوفمبر', dec: 'ديسمبر' };
    var PAY = { 'Cash on delivery': 'دفع عند الاستلام',
                'InstaPay (transfer before delivery)': 'إنستاباي (تحويل قبل التسليم)',
                'Bank transfer': 'تحويل بنكي', 'Wallet': 'محفظة' };
    var w2 = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n2, list2 = [];
    while ((n2 = w2.nextNode())) list2.push(n2);
    for (var qi = 0; qi < list2.length; qi++) {
      var qn = list2[qi], qp = qn.parentNode;
      if (!qp || (qp.closest && qp.closest(SKIP))) continue;
      var qv = qn.nodeValue, changed = false, kk2;
      for (kk2 in PAY) { if (qv.indexOf(kk2) >= 0) { qv = qv.split(kk2).join(PAY[kk2]); changed = true; } }
      if (/[\u0600-\u06FF]/.test(qv)) {
        var mm = qv.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/g);
        if (mm) {
          for (var mi = 0; mi < mm.length; mi++) {
            var ar2 = MON[mm[mi].slice(0, 3).toLowerCase()];
            if (ar2) { qv = qv.replace(new RegExp('\\b' + mm[mi] + '\\b'), ar2); changed = true; }
          }
        }
      }
      if (changed && qn.nodeValue !== qv) qn.nodeValue = qv;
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
