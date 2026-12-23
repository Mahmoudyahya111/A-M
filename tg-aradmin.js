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
    'New': 'جديد', 'Processing': 'بيتجهّز', 'Shipped': 'خرج', 'Returned': 'رجع'
  };

  var SKIP = 'script,style,.tgx,[data-tgx-keep],.tgx-hintrow';

  function key(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  function pass(root) {
    if (!root) return 0;
    var hits = 0;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    for (var i = 0; i < list.length; i++) {
      var node = list[i], par = node.parentNode;
      if (!par || (par.closest && par.closest(SKIP))) continue;
      var raw = node.nodeValue, k = key(raw);
      if (!k || k.length < 2 || !T[k]) continue;
      var lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
      node.nodeValue = lead + T[k] + trail;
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
