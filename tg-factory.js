/* TELEGANT - the "Factory and receiving" tab in admin.html.
   Built from Mahmoud's book (براند ملابس لا يخسر, Mohamed El-Sheat), chapters 10 to 14:
   - chapter 10 (البحث عن المصنع): what each kind of supplier is, the sub-contracting ban.
   - chapter 11 (التفاوض والتعاقد): CMT or FOB, the MOQ, 1% a day late capped at 20%, the
     50/50 payment, 12 stitches per inch.
   - chapter 12 (العينة الذهبية): the PPS sample, the visual checks, +/-1.5 cm, the wash test,
     the three decisions, two signed copies.
   - chapter 13 (خطة الإنتاج والقص): consumption 0.70-0.90 m, marker efficiency under 75% bad,
     85-90% excellent, the cloth rests 12-24 hours.
   - chapter 14 (مراقبة الجودة): the AQL sample (500 -> 50, 1000 -> 80, 3000 -> 125), 6 defects
     in 80 stops the delivery, 5 pieces per size measured, critical / major / minor.
   Where the book is silent the page says so instead of inventing a rule.
   It writes nothing but its own numbers, to site_settings 'factory_book'. */
window.TGFactory = (function () {
  'use strict';

  var LK = 'tg_fac_lang', SK = 'factory_book';

  function lang() { try { return localStorage.getItem(LK) === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; } }
  function db() { return window.TG && window.TG.sb; }
  function num(v) { var x = Number(v); return isFinite(x) ? x : 0; }
  function fm(v, d) { var x = num(v); return x.toLocaleString('en-US', { minimumFractionDigits: d == null ? 0 : d, maximumFractionDigits: d == null ? 0 : d }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid() { return 'f' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36); }

  var D = {
    en: {
      title: 'The factory file and the receiving sheet',
      lead: 'One record per factory: what it makes, what it charges, how long it takes and what it owes you when it is late. Then the golden sample it signed, and the receiving sheet that samples the delivery the way the book does, counts the defects by class, checks the measurements against the tolerance and adds up the claim. Chapters 10 to 14.',
      lang_label: 'Language',
      /* factories */
      fac_h: 'Factories',
      fac_lead: 'What the book says to write down about each one (chapters 10 and 11).',
      f_price_d: 'What the factory charges you for the making of one piece - the CMT price the book puts in the cost sheet.',
      f_lead_d: 'The number of days it promised from the order to the delivery. The late penalty starts the day after this.',
      f_name: 'Factory', f_area: 'Area', f_kind: 'Kind', f_sys: 'How you pay it', f_model: 'Model it makes',
      f_price: 'Making price per piece (EGP)', f_moq: 'Smallest order it takes', f_lead_days: 'Lead time it promised (days)',
      f_notes: 'Notes',
      k_studio: 'Sample studio', k_workshop: 'Workshop (5-20 machines)', k_factory: 'Full factory (lines)', k_broker: 'Broker',
      s_cmt: 'CMT - I buy the cloth', s_fob: 'FOB - it buys everything',
      add: 'Add', save: 'Save', saved: 'Saved', del: 'Delete', none: 'Nothing here yet.', retry: 'Try again', loading: 'Loading\u2026',
      err: 'Could not save',
      area_hint: 'The book names Shubra El-Kheima (knits), Gisr El-Suez / Al-Alf factory, Obour / 10th of Ramadan (export, 5,000+), Mahalla (textiles and shirts).',
      sys_hint: 'The book: FOB costs 20-30% more because the factory adds its margin to the cloth and the trims as well.',
      moq_hint: 'The book: a full factory will not open a line under 500 pieces a model, and suggests splitting 500 over 3 colours of one model.',
      penalty_h: 'What it owes you when it is late (chapter 11)',
      penalty: '1% of the invoice a day, capped at 20%; past 20 days you may cancel and take the advance back.',
      subban: 'The contract bans giving any part of the order to another workshop (chapter 10).',
      /* golden sample */
      gs_h: 'Golden sample sign-off',
      gs_lead: 'The sample the factory signs and you keep, the reference for the whole order (chapter 12). It must be made of the production cloth, with the production trims and thread, on the machine that will run the order.',
      gs_kind: 'Sample', gs_fac: 'Factory', gs_date: 'Date signed',
      gs_pps: 'PPS - before production', gs_fit: 'Fit sample - size only', gs_top: 'TOP - first off the line',
      gs_visual: 'The visual checks',
      v_fabric: 'Cloth matches the swatch you bought', v_stitch: 'Stitching clean, no bird nests or loose threads',
      v_sym: 'Sleeves and sides the same length', v_print: 'Print holds when pulled, no cracking',
      v_spi: 'Stitches counted per inch (the book asks for 12)',
      gs_wash: 'The wash test (measure, wash, measure again)',
      v_shrink: 'Shrinkage in length (%)', v_bleed: 'A white cloth in the same wash took colour',
      v_spiral: 'The side seam twisted to the front',
      gs_meas: 'Measurements against the spec sheet (chapter 9 tolerance)',
      gs_decide: 'The decision',
      d_reject: 'Rejected - the factory remakes it at its cost', d_comments: 'Approved with comments', d_sealed: 'Approved and sealed',
      gs_two: 'The book: sign two samples, keep one and leave one with the factory, and write the date on both.',
      yes: 'Yes', no: 'No',
      egp: 'EGP',
      chest: 'Chest (flat)', length: 'Length', shoulder: 'Shoulder', sleeve: 'Sleeve',
      /* receiving */
      rc_h: 'Receiving sheet',
      rc_lead: 'What to do when the boxes arrive (chapter 14). Pull the sample the book asks for, count the defects by class, measure five pieces a size, then accept, stop the delivery, or claim.',
      rc_fac: 'Factory', rc_date: 'Date received', rc_qty: 'Pieces in the delivery', rc_sample: 'Pieces to inspect',
      rc_fac_d: 'Which factory sent this delivery. Its making price is used to price the claim.',
      rc_date_d: 'The day the boxes arrived. The book wants the claim raised while the goods are still on your floor.',
      rc_qty_d: 'How many pieces the factory sent in this delivery, in total.',
      rc_sample_d: 'The sample you take out of the delivery to open and check - not pieces being refused. What this sample shows decides the whole delivery.',
      rc_sample_book: 'The book gives the sample for 500 (50), 1,000 (80) and 3,000 (125) pieces.',
      rc_sample_other: 'The book gives no sample size for this quantity. Its three sizes are 50 in 500, 80 in 1,000 and 125 in 3,000; type the sample you pulled.',
      rc_defects: 'Defects in the sample',
      rc_crit: 'Critical', rc_major: 'Major', rc_minor: 'Minor',
      rc_crit_hint: 'A broken needle, a button a child could swallow, insects in the packing, no country-of-origin ticket. The book: reject the whole delivery, no argument.',
      rc_major_hint: 'A hole, a clear oil stain, a broken zip, a size more than 3 cm off, an open seam. The book: the factory repairs it, or you deduct the piece and do not take it.',
      rc_minor_hint: 'A loose thread, a slightly crooked label, a shade you only see in strong light. The book: accept, and tell the factory to do better next time.',
      rc_line: 'The book\u2019s own line: 6 defective pieces in a sample of 80 stops the delivery, and the factory re-inspects 100% at its cost.',
      rc_meas: 'Measurements, five pieces a size',
      rc_size: 'Size', rc_point: 'Point', rc_spec: 'Spec', rc_found: 'Measured', rc_off: 'Out of tolerance',
      rc_tol: 'The book\u2019s tolerance is \u00b11.5 cm on chest and length, \u00b11.0 on shoulder and sleeve, \u00b10.5 on the neck.',
      rc_ms_lead: 'The book: take 5 pieces of each size out of the sample, measure them and compare with the spec sheet. Any piece outside the tolerance is a defect.',
      rc_ms_col: 'Pieces out of tolerance (of 5)',
      rc_ms_total: 'Pieces out of tolerance',
      rc_ms_silent: 'The book calls a piece outside the tolerance a defect but does not say whether it counts as major or minor; that call is yours.',
      rc_ms_spec: 'Spec',
      rc_verdict: 'The verdict',
      v_accept: 'Accept the delivery', v_stop: 'Stop the delivery - the factory re-inspects 100% at its cost', v_crit: 'Reject the whole delivery',
      rc_claim: 'What to claim',
      rc_repair: 'Major defects it cannot repair (pieces)', rc_late: 'Days late',
      rc_invoice: 'Invoice value (EGP)',
      rc_claim_line: 'Claim',
      rc_claim_note: 'Unrepairable pieces at the making price, plus 1% of the invoice a day late, capped at 20% (chapter 11).',
      rc_late_note: 'The book caps the late penalty at 20% of the invoice and lets you cancel past 20 days.',
      ch10: 'Book, chapter 10', ch11: 'Book, chapter 11', ch12: 'Book, chapter 12', ch13: 'Book, chapter 13', ch14: 'Book, chapter 14',
      book_silent: 'The book does not say this; it is yours to decide.'
    },
    ar: {
      title: 'ملف المصنع وشيت الاستلام',
      lead: 'ملف لكل مصنع: بيعمل إيه، وبكام، وبياخد قد إيه، ويدفع لك كام لو اتأخر. وبعده العينة الذهبية اللي وقّعها، وشيت الاستلام اللي بيسحب العينة زي الكتاب، ويعد العيوب بفئاتها، ويقيس المقاسات على السماحية، ويجمع المطالبة. الفصول 10 لـ 14.',
      lang_label: 'اللغة',
      fac_h: 'المصانع',
      fac_lead: 'اللي الكتاب بيقول تكتبه عن كل مصنع (فصل 10 و11).',
      f_price_d: 'اللي المصنع بياخده على مصنعية القطعة الواحدة - نفس سعر المصنعية اللي بيدخل شيت التكلفة.',
      f_lead_d: 'عدد الأيام اللي وعد بيها من الطلب للتسليم. الشرط الجزائي يبدأ بعد اليوم ده.',
      f_name: 'المصنع', f_area: 'المنطقة', f_kind: 'النوع', f_sys: 'بتدفع إزاي', f_model: 'الموديل اللي بيعمله',
      f_price: 'سعر المصنعية للقطعة (جنيه)', f_moq: 'أقل كمية بيقبلها', f_lead_days: 'المدة اللي وعد بيها (يوم)',
      f_notes: 'ملاحظات',
      k_studio: 'أتيليه عينات', k_workshop: 'ورشة (5-20 ماكينة)', k_factory: 'مصنع متكامل (خطوط)', k_broker: 'سمسار',
      s_cmt: 'مصنعية - أنا بشتري القماش', s_fob: 'شامل - هو بيشتري كل حاجة',
      add: 'إضافة', save: 'حفظ', saved: 'اتحفظ', del: 'حذف', none: 'لسه مفيش حاجة.', retry: 'جرّب تاني', loading: 'بيحمّل…',
      err: 'مقدرتش أحفظ',
      area_hint: 'الكتاب بيسمي شبرا الخيمة (التريكو)، جسر السويس / الألف مصنع، العبور / العاشر من رمضان (تصدير، 5000 قطعة وأكتر)، المحلة (المنسوجات والقمصان).',
      sys_hint: 'الكتاب: الشامل بيكلف 20-30% أكتر لأن المصنع بيحط هامشه على القماش والإكسسوار كمان.',
      moq_hint: 'الكتاب: المصنع المتكامل مش بيفتح خط تحت 500 قطعة للموديل، وبيقول قسّم الـ500 على 3 ألوان لنفس الموديل.',
      penalty_h: 'اللي يدفعه لك لو اتأخر (فصل 11)',
      penalty: '1% من الفاتورة كل يوم تأخير، بحد أقصى 20%، وبعد 20 يوم يحق لك تفسخ وتسترجع المقدم.',
      subban: 'العقد بيمنع تشغيل أي جزء من الطلبية عند ورشة تانية (فصل 10).',
      gs_h: 'توقيع العينة الذهبية',
      gs_lead: 'العينة اللي المصنع بيوقّعها وأنت بتحتفظ بيها، وهي المرجع للطلبية كلها (فصل 12). لازم تكون من قماش الإنتاج وبإكسسواره وخيطه وعلى الماكينة اللي هتنتج.',
      gs_kind: 'العينة', gs_fac: 'المصنع', gs_date: 'تاريخ التوقيع',
      gs_pps: 'PPS - قبل الإنتاج', gs_fit: 'عينة مقاس - للمقاس بس', gs_top: 'TOP - أول قطعة من الخط',
      gs_visual: 'الفحص الظاهري',
      v_fabric: 'القماش مطابق للعينة اللي اشتريتها', v_stitch: 'الخياطة نظيفة، مفيش خيوط متشابكة ولا زايدة',
      v_sym: 'الكم والجنب نفس الطول', v_print: 'الطباعة ثابتة لما تشدها، مش بتشقّق',
      v_spi: 'عدد الغرز في البوصة (الكتاب بيطلب 12)',
      gs_wash: 'اختبار الغسيل (قيس، اغسل، قيس تاني)',
      v_shrink: 'الانكماش في الطول (%)', v_bleed: 'قماشة بيضا اتلوّنت في نفس الغسلة',
      v_spiral: 'خياطة الجنب لفتت للأمام',
      gs_meas: 'المقاسات على جدول المواصفات (سماحية فصل 9)',
      gs_decide: 'القرار',
      d_reject: 'مرفوض - المصنع بيعيدها على حسابه', d_comments: 'مقبول بملاحظات', d_sealed: 'مقبول ومختوم',
      gs_two: 'الكتاب: وقّع نسختين، واحدة تاخدها وواحدة تفضل عند المصنع، واكتب التاريخ على الاتنين.',
      yes: 'أيوه', no: 'لأ',
      egp: 'جنيه',
      chest: 'الصدر (مسطح)', length: 'الطول', shoulder: 'الكتف', sleeve: 'الكم',
      rc_h: 'شيت الاستلام',
      rc_lead: 'تعمل إيه لما الكراتين توصل (فصل 14). اسحب العينة اللي الكتاب بيقول عليها، وعُدّ العيوب بفئاتها، وقيس 5 قطع لكل مقاس، وبعدها اقبل أو أوقف الاستلام أو طالب.',
      rc_fac: 'المصنع', rc_date: 'تاريخ الاستلام', rc_qty: 'عدد القطع في الطلبية', rc_sample: 'عدد القطع اللي تفتحها للفحص',
      rc_fac_d: 'المصنع اللي بعت الطلبية. سعر مصنعيته هو اللي بيتحسب بيه المطالبة.',
      rc_date_d: 'يوم ما الكراتين وصلت. الكتاب عايز المطالبة تتفتح والبضاعة لسه عندك.',
      rc_qty_d: 'إجمالي عدد القطع اللي المصنع بعتها في الطلبية دي.',
      rc_sample_d: 'العينة اللي بتسحبها من الطلبية وتفتحها وتفحصها - مش قطع مرفوضة. اللي العينة دي بتوريه هو اللي بيحدد مصير الطلبية كلها.',
      rc_sample_book: 'الكتاب بيدي العينة لـ 500 (50 قطعة)، 1000 (80)، 3000 (125).',
      rc_sample_other: 'الكتاب مأدّاش رقم عينة للكمية دي. أرقامه التلاتة: 50 من 500، 80 من 1000، 125 من 3000؛ اكتب العينة اللي سحبتها.',
      rc_defects: 'العيوب في العينة',
      rc_crit: 'حرجة', rc_major: 'كبرى', rc_minor: 'صغرى',
      rc_crit_hint: 'إبرة مكسورة، زرار ممكن يت بلع، حشرات في التغليف، مفيش تيكت بلد المنشأ. الكتاب: ارفض الطلبية كلها، مفيش تفاوض.',
      rc_major_hint: 'خرق في القماش، بقعة زيت واضحة، سوستة مكسورة، فرق مقاس أكتر من 3 سم، خياطة مفكوكة. الكتاب: المصنع يصلّحها، أو تخصم القطعة ومتستلمهاش.',
      rc_minor_hint: 'خيط زايد، تيكت مايل شوية، فرق لون مش باين إلا في نور قوي. الكتاب: اقبلها، ونبّه المصنع يحسّن المرة الجاية.',
      rc_line: 'رقم الكتاب نفسه: 6 قطع معيبة في عينة 80 توقف الاستلام، والمصنع يعيد فحص 100% على حسابه.',
      rc_meas: 'المقاسات، 5 قطع لكل مقاس',
      rc_size: 'المقاس', rc_point: 'نقطة القياس', rc_spec: 'الجدول', rc_found: 'المقاس', rc_off: 'بره السماحية',
      rc_tol: 'سماحية الكتاب ±1.5 سم في الصدر والطول، ±1.0 في الكتف والكم، ±0.5 في الرقبة.',
      rc_ms_lead: 'الكتاب: خُد 5 قطع من كل مقاس من العينة، وقيسها وقارنها بجدول المواصفات. أي قطعة بره السماحية تبقى عيب.',
      rc_ms_col: 'قطع بره السماحية (من 5)',
      rc_ms_total: 'قطع بره السماحية',
      rc_ms_silent: 'الكتاب بيسمي القطعة اللي بره السماحية عيب، بس مقلش كبيرة ولا صغيرة؛ التصنيف قرارك.',
      rc_ms_spec: 'الجدول',
      rc_verdict: 'القرار',
      v_accept: 'استلم الطلبية', v_stop: 'أوقف الاستلام - المصنع يعيد فحص 100% على حسابه', v_crit: 'ارفض الطلبية كلها',
      rc_claim: 'المطالبة',
      rc_repair: 'عيوب كبرى مش قابلة للإصلاح (قطعة)', rc_late: 'أيام التأخير',
      rc_invoice: 'قيمة الفاتورة (جنيه)',
      rc_claim_line: 'المطالبة',
      rc_claim_note: 'القطع اللي مش هتتصلح بسعر المصنعية، زائد 1% من الفاتورة عن كل يوم تأخير بحد أقصى 20% (فصل 11).',
      rc_late_note: 'الكتاب بيحط سقف 20% للشرط الجزائي، وبعد 20 يوم يحق لك تفسخ.',
      ch10: 'الكتاب، فصل 10', ch11: 'الكتاب، فصل 11', ch12: 'الكتاب، فصل 12', ch13: 'الكتاب، فصل 13', ch14: 'الكتاب، فصل 14',
      book_silent: 'الكتاب مقلش ده؛ ده قرارك أنت.'
    }
  };
  function t(k) { var d = D[lang()]; return (d && d[k] != null) ? d[k] : (D.en[k] != null ? D.en[k] : k); }
  function L2(en, ar) { return lang() === 'ar' ? ar : en; }

  /* ---- the golden sample as the book's gate (chapter 12) ----
     A sealed sample is not a note in a form: it is the reference every later delivery is judged
     against, and a factory without one is not cleared to produce. Old sign-offs stay in the list,
     and a new one says what changed. */
  function approvedFor(fid) {
    var out = null;
    F.samples.forEach(function (s) { if (String(s.factory) === String(fid) && s.status === 'approved') out = s; });
    return out;
  }
  function approvedList(fid) {
    return F.samples.filter(function (s) { return String(s.factory) === String(fid) && s.status === 'approved'; });
  }
  var ARD = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';
  function latin(s) {
    s = String(s == null ? '' : s);
    var out = '';
    for (var i = 0; i < s.length; i++) { var c = s.charAt(i), k = ARD.indexOf(c); out += (k >= 0 ? String(k) : c); }
    return out.replace(/[\u06F0-\u06F9]/g, function (c) { return String(c.charCodeAt(0) - 0x06F0); });
  }
  function dIso(v) {
    var t = latin(v).trim();
    if (!t) return '';
    var m = t.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    m = t.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.]?(\d{2,4})?$/);
    if (m) {
      var y = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : String(new Date().getFullYear());
      var dd = ('0' + m[1]).slice(-2), mm = ('0' + m[2]).slice(-2);
      if (+dd >= 1 && +dd <= 31 && +mm >= 1 && +mm <= 12) return y + '-' + mm + '-' + dd;
    }
    return '';
  }
  function dDisp(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : (iso || '');
  }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  function snapshot() {                                        // what the factory is held to: the store's chart, point by point
    var ch = (window.TGSizes && TGSizes.chart) || {}, ord = (window.TGSizes && TGSizes.order) || ['s', 'm', 'l', 'xl', 'xxl'];
    var rows = {};
    ord.forEach(function (k) { var c = ch[k]; if (c) rows[k] = { label: c.label, chest: c.chest, length: c.length, shoulder: c.shoulder, sleeve: c.sleeve, neck: c.neck }; });
    return rows;
  }
  function diffNote(prev, now) {
    if (!prev) return L2('First sign-off for this factory.', 'أول توقيع للمصنع ده.');
    var bits = [];
    if (num(prev.spi) !== num(now.spi)) bits.push(L2('stitches per inch ', 'غرز في البوصة ') + fm(prev.spi) + ' to ' + fm(now.spi));
    if (num(prev.shrink) !== num(now.shrink)) bits.push(L2('shrinkage ', 'الانكماش ') + fm(prev.shrink, 1) + '% to ' + fm(now.shrink, 1) + '%');
    if ((prev.kind || '') !== (now.kind || '')) bits.push(L2('sample type ', 'نوع العينة ') + (now.kind || ''));
    var a = prev.m || {}, b = now.m || {}, chg = 0;
    Object.keys(b).forEach(function (k) { Object.keys(b[k] || {}).forEach(function (pt) { if (String((a[k] || {})[pt]) !== String(b[k][pt])) chg++; }); });
    if (chg) bits.push(L2(chg + ' measurements changed', chg + ' قياس اتغير'));
    return bits.length ? L2('Changed: ', 'اتغير: ') + bits.join(' \u00b7 ') : L2('Same numbers as the previous sign-off; the date is what moved.', 'نفس أرقام التوقيع اللي قبله؛ اللي اتغير التاريخ.');
  }

  /* ---------- the book's numbers, in one place, each with its chapter ---------- */
  var BOOK = {
    sample: [{ qty: 500, pull: 50 }, { qty: 1000, pull: 80 }, { qty: 3000, pull: 125 }],   // ch14
    rejectIn80: 6,                                                                          // ch14: 6 in 80 stops the delivery
    measurePerSize: 5,                                                                      // ch14
    tol: { chest: 1.5, length: 1.5, shoulder: 1.0, sleeve: 1.0, neck: 0.5 },                 // ch9 spec sheet
    spi: 12,                                                                                // ch11
    shrinkReject: 5,                                                                        // ch12/ch15: more than 5% in length
    latePerDay: 1, lateCap: 20, lateCancelAfter: 20,                                        // ch11
    moq: 500,                                                                               // ch11
    fobExtra: '20-30%'                                                                      // ch11
  };

  var F = { factories: [], samples: [], receipts: [] };
  var loaded = false, err = '';

  function sampleFor(qty) {                                    // the book's table, or nothing when it is silent
    for (var i = 0; i < BOOK.sample.length; i++) if (BOOK.sample[i].qty === num(qty)) return BOOK.sample[i].pull;
    return null;
  }

  async function load() {
    try {
      var r = await db().from('site_settings').select('value').eq('key', SK).maybeSingle();
      if (r.error) throw r.error;
      var v = (r.data && r.data.value) || {};
      F.factories = Array.isArray(v.factories) ? v.factories : [];
      F.samples = Array.isArray(v.samples) ? v.samples : [];
      /* a sample signed off before the gate existed has a decision but no status: it was approved, so say so */
      var fixed = false;
      F.samples.forEach(function (x) {
        if (!x.status && x.decision === 'sealed') { x.status = 'approved'; x.rev = x.rev || 1; x.m = x.m || snapshot(); x.tol = x.tol || BOOK.tol; x.shrinkLimit = x.shrinkLimit || BOOK.shrinkReject; fixed = true; }
        else if (!x.status) { x.status = 'refused'; fixed = true; }
      });
      if (fixed) { try { await db().from('site_settings').upsert({ key: SK, value: { factories: F.factories, samples: F.samples, receipts: F.receipts } }); } catch (e) { } }
      F.receipts = Array.isArray(v.receipts) ? v.receipts : [];
      loaded = true;
    } catch (e) { err = (e && e.message) || String(e); }
  }
  async function save() {
    try {
      var r = await db().from('site_settings').upsert({ key: SK, value: { factories: F.factories, samples: F.samples, receipts: F.receipts } });
      if (r.error) throw r.error;
      return true;
    } catch (e) { alert(t('err') + ': ' + ((e && e.message) || e)); return false; }
  }

  /* ---------- markup helpers ---------- */
  function css() {
    if (!document.getElementById('facDateCss')) {
      var st = document.createElement('style');
      st.id = 'facDateCss';
      st.textContent = '#fac .gsdate{position:relative;display:inline-block;width:100%}' +
        '#fac .gsdate input{width:100%;box-sizing:border-box}' +
        '#fac .gsdate input{cursor:pointer}';
      document.head.appendChild(st);
    }
    if (document.getElementById('facCss')) return;
    var st = document.createElement('style'); st.id = 'facCss';
    st.textContent =
      '#fac .fac-note{font-size:12px;opacity:.78;margin:6px 0 12px}' +
      '#fac .fac-src{font-size:11px;opacity:.6;margin:10px 0 0}' +
      '#fac .fac-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}' +
      '#fac .fac-form label{display:grid;grid-template-rows:1fr auto;align-items:end;gap:4px;font-size:12px;opacity:.85;height:100%}' +
      '#fac .fac-form input,#fac .fac-form select{margin:0;width:100%;height:34px;box-sizing:border-box}' +
      '#fac .fac-krow{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:12px 0}' +
      '#fac .fac-kpi{display:flex;flex-direction:column;justify-content:flex-end}' +
      '#fac .fac-kpi h3{font-size:12px;opacity:.75;margin:0 0 4px;font-family:system-ui,sans-serif;font-weight:600;min-height:2.6em}' +
      '#fac .fac-big{font:600 22px Georgia,serif;line-height:1.15}' +
      '#fac .fac-hint{font-size:12px;opacity:.7;line-height:1.35}' +
      '#fac .fac-good{color:#2e7d32}#fac .fac-bad{color:#c0392b}#fac .fac-warn{color:#b8892f}' +
      '#fac table.tight td,#fac table.tight th{text-align:start;vertical-align:top}' +
      '#fac .fac-scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}' +
      '#fac .fac-scroll table{min-width:600px}' +
      '#fac .fac-chk{display:grid;grid-template-columns:1fr;gap:8px;margin:8px 0}' +
      '#fac .fac-chk label{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:10px;font-size:13px;opacity:1;height:auto}' +
      '#fac .fac-chk input{width:18px;height:18px;margin:0}' +
      '#fac .fac-claim{display:grid;grid-template-columns:1fr auto;gap:8px;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px}' +
      '@media(max-width:560px){#fac .fac-krow{grid-template-columns:repeat(2,1fr)}#fac .fac-big{font-size:19px}#fac .fac-form{grid-template-columns:repeat(2,1fr)}}';
    document.head.appendChild(st);
  }

  function facOptions(sel) {
    return F.factories.map(function (f) {
      return '<option value="' + esc(f.id) + '"' + (String(f.id) === String(sel) ? ' selected' : '') + '>' + esc(f.name) + '</option>';
    }).join('');
  }

  /* ---------- card 1: the factories ---------- */
  function factoriesCard() {
    var rows = F.factories.map(function (f) {
      return '<tr><td><b>' + esc(f.name) + '</b><br><small>' + esc(f.model || '') + '</small></td>' +
        '<td>' + esc(f.area || '-') + '</td>' +
        '<td>' + esc(f.kind === 'studio' ? t('k_studio') : f.kind === 'factory' ? t('k_factory') : f.kind === 'broker' ? t('k_broker') : t('k_workshop')) + '</td>' +
        '<td>' + esc(f.system === 'fob' ? t('s_fob') : t('s_cmt')) + '</td>' +
        '<td>' + fm(f.price) + ' ' + t('egp') + '</td>' +
        '<td>' + fm(f.moq) + '</td>' +
        '<td>' + fm(f.leadDays) + '</td>' +
        '<td>' + (function () { var a = approvedFor(f.id); return a
          ? '<span class="fac-good">' + L2('Approved', 'معتمد') + '</span><br><small>' + L2('signed on ', 'موقّعة بتاريخ ') + esc(dDisp(a.date)) + ' \u00b7 ' + L2('rev ', 'النسخة ') + (a.rev || 1) + '</small>'
          : '<span class="fac-bad">' + L2('No signed sample', 'مفيش عينة موقعة') + '</span>'; })() + '</td>' +
        '<td><button class="b" data-facdel="' + esc(f.id) + '">' + t('del') + '</button></td></tr>';
    }).join('');
    return '<div class="card"><h3>' + t('fac_h') + '</h3><p class="fac-note">' + t('fac_lead') + '</p>' +
      (F.factories.length
        ? '<div class="fac-scroll"><table class="tight"><tr><th>' + t('f_name') + '</th><th>' + t('f_area') + '</th><th>' + t('f_kind') + '</th><th>' + t('f_sys') + '</th><th>' + t('f_price') + '</th><th>' + t('f_moq') + '</th><th>' + t('f_lead_days') + '</th><th>' + L2('Cleared to produce', 'معتمد للإنتاج') + '</th><th></th></tr>' + rows + '</table></div>'
        : '<p class="fac-note">' + t('none') + '</p>') +
      '<h3 style="margin:18px 0 8px">' + t('add') + '</h3>' +
      '<div class="fac-form">' +
      '<label>' + t('f_name') + '<input data-new="name" type="text" placeholder=""></label>' +
      '<label>' + t('f_area') + '<input data-new="area" type="text" placeholder=""></label>' +
      '<label>' + t('f_kind') + '<select data-new="kind"><option value="workshop">' + t('k_workshop') + '</option><option value="factory">' + t('k_factory') + '</option><option value="studio">' + t('k_studio') + '</option><option value="broker">' + t('k_broker') + '</option></select></label>' +
      '<label>' + t('f_sys') + '<select data-new="system"><option value="cmt">' + t('s_cmt') + '</option><option value="fob">' + t('s_fob') + '</option></select></label>' +
      '<label>' + t('f_model') + '<input data-new="model" type="text" placeholder=""></label>' +
      '<label>' + t('f_price') + '<input data-new="price" type="number" min="0" step="1" inputmode="decimal" value="0"></label>' +
      '<label>' + t('f_moq') + '<input data-new="moq" type="number" min="0" step="50" inputmode="numeric" value="' + BOOK.moq + '"></label>' +
      '<label>' + t('f_lead_days') + '<input data-new="leadDays" type="number" min="0" step="1" inputmode="numeric" value="0"></label>' +
      '</div>' +
      '<p style="margin:12px 0 0"><button class="b p" data-facadd="1">' + t('add') + '</button></p>' +
      '<p class="fac-hint">' + t('f_price_d') + '</p>' +
      '<p class="fac-hint">' + t('f_lead_d') + '</p>' +
      '<p class="fac-note">' + t('area_hint') + '</p>' +
      '<p class="fac-note">' + t('sys_hint') + '</p>' +
      '<p class="fac-note">' + t('moq_hint') + '</p>' +
      '<p class="fac-note"><b>' + t('penalty_h') + ':</b> ' + t('penalty') + '</p>' +
      '<p class="fac-note">' + t('subban') + '</p>' +
      '<p class="fac-src">' + t('ch10') + ' \u00b7 ' + t('ch11') + '</p></div>';
  }

  /* ---------- card 2: the golden sample ---------- */
  function sampleCard() {
    if (!F.factories.length) return '<div class="card"><h3>' + t('gs_h') + '</h3><p class="fac-note">' + t('none') + '</p></div>';
    var S = F.samples.length ? F.samples[F.samples.length - 1] : null;
    var base = S || { factory: F.factories[0].id, kind: 'pps', date: '', fabric: false, stitch: false, sym: false, print: false, spi: '', shrink: '', bleed: false, spiral: false, decision: '' };
    var sv = {}; for (var bk in base) sv[bk] = base[bk]; for (var dk in draftGS()) sv[dk] = draftGS()[dk];
    function chk(k, label) {
      return '<label><input type="checkbox" data-gs="' + k + '"' + (sv[k] ? ' checked' : '') + '>' + label + '</label>';
    }
    var ap = approvedFor(sv.factory);
    var banner = ap
      ? '<p class="fac-big fac-good" style="font-size:15px">' + L2('Approved to produce', 'معتمد للإنتاج') + ' \u00b7 ' + L2('signed on ', 'موقّعة بتاريخ ') + esc(dDisp(ap.date)) + ' \u00b7 ' + L2('rev ', 'النسخة ') + (ap.rev || 1) + '</p>' +
        '<p class="fac-hint">' + L2('This sample is the reference: the receiving sheet measures deliveries against it, and the spec sheet names it. Signing a new one keeps this in the history and says what changed.', 'العينة دي هي المرجع: ورقة الاستلام بتقيس الشحنات عليها، وورقة المواصفات بتذكرها. لو وقعت واحدة جديدة، دي تفضل في السجل ويبان اللي اتغير.') + '</p>' +
        (ap.changes ? '<p class="fac-hint"><b>' + L2('What changed: ', 'اللي اتغير: ') + '</b>' + esc(ap.changes) + '</p>' : '')
      : '<p class="fac-big fac-bad" style="font-size:15px">' + L2('Not cleared to produce yet', 'لسه مش معتمد للإنتاج') + '</p>' +
        '<p class="fac-hint">' + L2('Fill the sample, then press "Sign off as the approved reference". Until then this factory has no reference to be measured against, and the receiving sheet will say so.', 'املا العينة وبعدين اضغط "وقّع كالمرجع المعتمد". لحد ساعتها المصنع ده مالوش مرجع يتقاس عليه، وورقة الاستلام هتقول كده.') + '</p>';
    return '<div class="card"><h3>' + t('gs_h') + '</h3><p class="fac-note">' + t('gs_lead') + '</p>' + banner +
      '<div class="fac-form">' +
      '<label>' + t('gs_fac') + '<select data-gs="factory">' + facOptions(sv.factory) + '</select></label>' +
      '<label>' + t('gs_kind') + '<select data-gs="kind"><option value="pps"' + (sv.kind === 'pps' ? ' selected' : '') + '>' + t('gs_pps') + '</option><option value="fit"' + (sv.kind === 'fit' ? ' selected' : '') + '>' + t('gs_fit') + '</option><option value="top"' + (sv.kind === 'top' ? ' selected' : '') + '>' + t('gs_top') + '</option></select></label>' +
      '<label>' + t('gs_date') + '<span class="gsdate">' +
        '<input data-gs="date" data-gsdateopen="1" type="text" dir="ltr" inputmode="numeric" autocomplete="off" placeholder="DD/MM/YYYY" value="' + esc(dDisp(sv.date)) + '">' +
        '<input id="gsDatePick" type="date" tabindex="-1" aria-hidden="true" style="position:absolute;opacity:0;pointer-events:none;width:0;height:0" value="' + esc(sv.date || '') + '">' +
        '</span></label>' +
      '<label>' + t('v_spi') + '<input data-gs="spi" type="number" min="0" step="1" inputmode="numeric" value="' + esc(sv.spi) + '"></label>' +
      '<label>' + t('v_shrink') + '<input data-gs="shrink" type="number" min="0" step="0.1" inputmode="decimal" value="' + esc(sv.shrink) + '"></label>' +
      '</div>' +
      '<h3 style="margin:16px 0 4px">' + t('gs_visual') + '</h3>' +
      '<div class="fac-chk">' + chk('fabric', t('v_fabric')) + chk('stitch', t('v_stitch')) + chk('sym', t('v_sym')) + chk('print', t('v_print')) + chk('bleed', t('v_bleed')) + chk('spiral', t('v_spiral')) + '</div>' +
      (num(sv.shrink) > BOOK.shrinkReject ? '<p class="fac-hint fac-bad">' + t('v_shrink') + ': ' + fm(sv.shrink, 1) + '% - ' + t('ch15') + '</p>' : '') +
      '<p class="fac-note">' + t('rc_tol') + '</p>' +
      '<h3 style="margin:16px 0 4px">' + t('gs_decide') + '</h3>' +
      '<label style="display:block;margin:0 0 8px">' + L2('Reason, or what has to change', 'السبب، أو اللي لازم يتغير') +
      '<input data-gs="reason" type="text" value="' + esc(sv.reason || '') + '" placeholder="' + L2('for example: the neck stretched and the side seam twisted', 'مثلا: الرقبة اتشدت وخياطة الجنب لفتت') + '"></label>' +
      '<p><button class="b" data-gsdec="reject">' + t('d_reject') + '</button> <button class="b" data-gsdec="comments">' + t('d_comments') + '</button> <button class="b p" data-gsdec="sealed">' + L2('Sign off as the approved reference', 'وقّع كالمرجع المعتمد') + '</button></p>' +
      (sv.decision ? '<p class="fac-hint">' + t('gs_decide') + ': <b>' + esc(sv.decision === 'reject' ? t('d_reject') : sv.decision === 'comments' ? t('d_comments') : t('d_sealed')) + '</b>' + (sv.date ? ' \u00b7 ' + esc(sv.date) : '') + '</p>' : '') +
      '<p class="fac-note">' + t('gs_two') + '</p>' +
      sampleHistory() +
      '<p class="fac-src">' + t('ch12') + '</p></div>';
  }

  function sampleHistory() {
    if (!F.samples.length) return '';
    var rows = F.samples.slice().reverse().map(function (x) {
      var fac = (F.factories.filter(function (f) { return String(f.id) === String(x.factory); })[0] || {}).name || '-';
      var st = x.status === 'approved' ? (approvedFor(x.factory) === x ? L2('Approved reference', 'المرجع المعتمد') : L2('Replaced by a newer sign-off', 'بدلها توقيع أحدث'))
        : x.decision === 'reject' ? L2('Refused', 'مرفوضة') : L2('Sent back with comments', 'رجعت بملاحظات');
      return '<tr><td>' + esc(fac) + '</td><td>' + esc(dDisp(x.date) || '-') + '</td><td>' + (x.rev || '-') + '</td>' +
        '<td>' + esc(x.kind || '-') + '</td><td>' + (x.spi ? fm(x.spi) : '-') + '</td><td>' + (x.shrink ? fm(x.shrink, 1) + '%' : '-') + '</td>' +
        '<td>' + st + (x.changes ? '<br><small>' + esc(x.changes) + '</small>' : '') + '</td></tr>';
    }).join('');
    return '<h3 style="margin:18px 0 4px">' + L2('Sign-off history', 'سجل التوقيعات') + '</h3>' +
      '<p class="fac-hint">' + L2('Nothing is overwritten: an old sign-off stays here, and the newest approved one is what the other pages use.', 'مفيش حاجة بتتمسح: التوقيع القديم بيفضل هنا، وأحدث توقيع معتمد هو اللي الصفحات التانية بتستخدمه.') + '</p>' +
      '<div class="fac-scroll"><table class="tight"><tr><th>' + L2('Factory', 'المصنع') + '</th><th>' + L2('Date', 'التاريخ') + '</th><th>' + L2('Rev', 'نسخة') + '</th><th>' + L2('Sample', 'العينة') + '</th><th>SPI</th><th>' + L2('Shrinkage', 'الانكماش') + '</th><th>' + L2('State', 'الحالة') + '</th></tr>' + rows + '</table></div>';
  }

  /* the book's points, with the store's own spec per size and the book's tolerance (chapter 9) */
  var MPTS = [['chest', 'chest'], ['length', 'length'], ['shoulder', 'shoulder'], ['sleeve', 'sleeve']];
  function measureTable(rv) {
    var ch = (window.TGSizes && TGSizes.chart) || {};
    var order = (window.TGSizes && TGSizes.order) || ['s', 'm', 'l', 'xl', 'xxl'];
    var got = rv.m || {}, total = 0;
    var head = '<tr><th>' + t('rc_size') + '</th>' + MPTS.map(function (p) {
      return '<th>' + t(p[0]) + '<br><small>' + t('rc_ms_spec') + ' \u00b1' + fm(BOOK.tol[p[1]], 1) + '</small></th>';
    }).join('') + '</tr>';
    var rows = order.map(function (k) {
      var c = ch[k]; if (!c) return '';
      return '<tr><td><b>' + esc(c.label) + '</b></td>' + MPTS.map(function (p) {
        var spec = c[p[1]] != null ? c[p[1]] : '';
        var v = got[k] && got[k][p[1]] != null ? got[k][p[1]] : '';
        total += num(v);
        return '<td><small>' + esc(spec) + '</small><br><input data-ms="' + k + '|' + p[1] + '" type="number" min="0" max="' + BOOK.measurePerSize + '" step="1" inputmode="numeric" style="width:70px" value="' + esc(v) + '"></td>';
      }).join('') + '</tr>';
    }).join('');
    return '<table class="tight">' + head + rows + '</table>' +
      '<p class="fac-claim"><span>' + t('rc_ms_total') + '</span><b>' + fm(total) + '</b></p>';
  }

  /* ---------- card 3: the receiving sheet ---------- */
  function receiveCard() {
    if (!F.factories.length) return '<div class="card"><h3>' + t('rc_h') + '</h3><p class="fac-note">' + t('none') + '</p></div>';
    var R = F.receipts.length ? F.receipts[F.receipts.length - 1] : null;
    var rv = R || { factory: F.factories[0].id, date: '', qty: 0, pull: '', crit: 0, major: 0, minor: 0, repair: 0, late: 0, invoice: 0 };
    var fac = F.factories.filter(function (f) { return String(f.id) === String(rv.factory); })[0] || F.factories[0];
    var bookPull = sampleFor(rv.qty);
    var pull = num(rv.pull) || (bookPull || 0);
    var price = num(fac.price);
    var claimPieces = num(rv.repair) * price;
    var lateRaw = num(rv.invoice) * (BOOK.latePerDay / 100) * num(rv.late);
    var lateCap = num(rv.invoice) * (BOOK.lateCap / 100);
    var late = Math.min(lateRaw, lateCap);
    var claim = claimPieces + late;
    var verdict = num(rv.crit) > 0 ? 'crit' : (num(rv.major) >= BOOK.rejectIn80 && pull >= 80 ? 'stop' : 'accept');
    var apR = approvedFor(rv.factory);
    var refLine = apR
      ? '<p class="fac-hint"><b>' + L2('Judged against: ', 'بيتقاس على: ') + '</b>' + L2('the golden sample signed on ', 'العينة الذهبية الموقّعة بتاريخ ') + esc(dDisp(apR.date)) + ' \u00b7 ' + L2('rev ', 'النسخة ') + (apR.rev || 1) + ' \u00b7 ' + fm(apR.spi) + ' SPI \u00b7 ' + L2('shrinkage limit ', 'حد الانكماش ') + BOOK.shrinkReject + '%</p>'
      : '<p class="fac-hint fac-bad"><b>' + L2('This factory has no signed golden sample, so there is nothing approved to measure the delivery against. Sign one off above first.', 'المصنع ده مالوش عينة ذهبية موقعة، فمفيش مرجع معتمد تتقاس عليه الشحنة. وقّع واحدة فوق الأول.') + '</b></p>';
    return '<div class="card"><h3>' + t('rc_h') + '</h3><p class="fac-note">' + t('rc_lead') + '</p>' + refLine +
      '<div class="fac-form">' +
      '<label>' + t('rc_fac') + '<select data-rc="factory">' + facOptions(rv.factory) + '</select></label>' +
      '<label>' + t('rc_date') + TGDate.html({attrs:'data-rc="date"',value:rv.date||'',lang:lang()}) + '</label>' +
      '<label>' + t('rc_qty') + '<input data-rc="qty" type="number" min="0" step="10" inputmode="numeric" value="' + esc(rv.qty) + '"></label>' +
      '<label>' + t('rc_sample') + '<input data-rc="pull" type="number" min="0" step="1" inputmode="numeric" value="' + esc(pull) + '"></label>' +
      '</div>' +
      '<p class="fac-hint">' + t('rc_sample_d') + '</p>' +
      '<p class="fac-hint">' + (bookPull ? t('rc_sample_book') : t('rc_sample_other')) + '</p>' +
      '<h3 style="margin:16px 0 4px">' + t('rc_defects') + '</h3>' +
      '<div class="fac-form">' +
      '<label>' + t('rc_crit') + '<input data-rc="crit" type="number" min="0" step="1" inputmode="numeric" value="' + esc(rv.crit) + '"></label>' +
      '<label>' + t('rc_major') + '<input data-rc="major" type="number" min="0" step="1" inputmode="numeric" value="' + esc(rv.major) + '"></label>' +
      '<label>' + t('rc_minor') + '<input data-rc="minor" type="number" min="0" step="1" inputmode="numeric" value="' + esc(rv.minor) + '"></label>' +
      '</div>' +
      '<p class="fac-note"><b>' + t('rc_crit') + ':</b> ' + t('rc_crit_hint') + '</p>' +
      '<p class="fac-note"><b>' + t('rc_major') + ':</b> ' + t('rc_major_hint') + '</p>' +
      '<p class="fac-note"><b>' + t('rc_minor') + ':</b> ' + t('rc_minor_hint') + '</p>' +
      '<p class="fac-note">' + t('rc_line') + '</p>' +
      '<h3 style="margin:16px 0 4px">' + t('rc_meas') + '</h3>' +
      '<p class="fac-hint">' + t('rc_ms_lead') + ' ' + t('rc_tol') + '</p>' + measureTable(rv) +
      '<p class="fac-hint">' + t('rc_ms_silent') + '</p>' +
      '<h3 style="margin:16px 0 4px">' + t('rc_verdict') + '</h3>' +
      '<p class="fac-big ' + (verdict === 'accept' ? 'fac-good' : 'fac-bad') + '" style="font-size:16px">' + t(verdict === 'crit' ? 'v_crit' : verdict === 'stop' ? 'v_stop' : 'v_accept') + '</p>' +
      '<h3 style="margin:16px 0 4px">' + t('rc_claim') + '</h3>' +
      '<div class="fac-form">' +
      '<label>' + t('rc_repair') + '<input data-rc="repair" type="number" min="0" step="1" inputmode="numeric" value="' + esc(rv.repair) + '"></label>' +
      '<label>' + t('rc_invoice') + '<input data-rc="invoice" type="number" min="0" step="100" inputmode="decimal" value="' + esc(rv.invoice) + '"></label>' +
      '<label>' + t('rc_late') + '<input data-rc="late" type="number" min="0" step="1" inputmode="numeric" value="' + esc(rv.late) + '"></label>' +
      '</div>' +
      '<div style="margin:10px 0 0">' +
      '<div class="fac-claim"><span>' + t('rc_repair') + ' \u00d7 ' + fm(price) + ' ' + t('egp') + '</span><b>' + fm(claimPieces) + ' ' + t('egp') + '</b></div>' +
      '<div class="fac-claim"><span>' + t('rc_late') + ' \u00b7 ' + fm(num(rv.late)) + '</span><b>' + fm(late) + ' ' + t('egp') + '</b></div>' +
      '<div class="fac-claim"><span><b>' + t('rc_claim_line') + '</b></span><b>' + fm(claim) + ' ' + t('egp') + '</b></div>' +
      '</div>' +
      '<p class="fac-hint">' + t('rc_claim_note') + '</p>' +
      '<p class="fac-hint">' + t('rc_late_note') + '</p>' +
      '<p class="fac-src">' + t('ch14') + ' \u00b7 ' + t('ch11') + '</p></div>';
  }

  function html() {
    css();
    var h = '<div id="fac" dir="' + (lang() === 'ar' ? 'rtl' : 'ltr') + '">' +
      '<div class="row" style="align-items:center;gap:10px;margin:0 0 8px"><h3 style="margin:0">' + t('title') + '</h3>' +
      '<select id="facLang" aria-label="' + t('lang_label') + '"><option value="en"' + (lang() === 'en' ? ' selected' : '') + '>English</option><option value="ar"' + (lang() === 'ar' ? ' selected' : '') + '>العربية</option></select></div>' +
      '<p class="fac-note">' + t('lead') + '</p>' +
      (window.TGBookPdf ? TGBookPdf.buttons('factory', lang()) : '') +
      (window.TGBookPdf ? TGBookPdf.buttons('golden', lang(), 0, L2('The signed golden sample sheet', 'ورقة العينة الذهبية الموقعة')) : '');
    if (err) h += '<div class="card">' + esc(err) + '<br><button class="b" data-facretry="1">' + t('retry') + '</button></div>';
    else if (!loaded) h += '<div class="card">' + t('loading') + '</div>';
    else h += factoriesCard() + sampleCard() + receiveCard();
    return h + '</div>';
  }

  /* ---------- wiring ---------- */
  function draft() {
    var o = {};
    [].slice.call(document.querySelectorAll('[data-new]')).forEach(function (el) { o[el.getAttribute('data-new')] = el.value; });
    return o;
  }
  function gsDraft() {
    var o = {};
    [].slice.call(document.querySelectorAll('[data-gs]')).forEach(function (el) {
      o[el.getAttribute('data-gs')] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return o;
  }
  function rcDraft() {
    var o = {};
    [].slice.call(document.querySelectorAll('[data-rc]')).forEach(function (el) { o[el.getAttribute('data-rc')] = el.value; });
    return o;
  }

  var GS = {}, GSD = 'factory_gs_draft';
  function draftGS() { try { return JSON.parse(localStorage.getItem(GSD) || '{}') || {}; } catch (e) { return {}; } }
  function saveDraft(o) { try { localStorage.setItem(GSD, JSON.stringify(o)); } catch (e) { } }
  function clearDraft() { try { localStorage.removeItem(GSD); } catch (e) { } }
  async function saveQuiet() {
    var s = gsDraft();
    if (s.date) s.date = dIso(s.date) || s.date;            /* the draft holds YYYY-MM-DD */
    saveDraft(s);                                           /* the draft is the form, never a signed record */
  }

  async function redraw() {
    var v = document.getElementById('v');
    if (!v) return;
    v.innerHTML = html();
    wire();
  }

  function wire() {
    var root = document.getElementById('fac');
    if (!root || root.dataset.wired === '1') return;
    root.dataset.wired = '1';
    root.addEventListener('change', async function (e) {
      var el = e.target;
      if (el && el.id === 'gsDatePick') {
        var di2 = document.querySelector('[data-gs="date"]');
        if (di2 && el.value) { di2.value = dDisp(el.value); GS.date = el.value; di2.setAttribute('data-gstapped', ''); di2.blur(); await saveQuiet(); }
        return;
      }
      if (el && el.getAttribute && el.getAttribute('data-gs') === 'date') { el.setAttribute('data-gstapped', ''); }
      if (el.id === 'facLang') { try { localStorage.setItem(LK, el.value); } catch (x) {} redraw(); return; }
      if (el.hasAttribute('data-gs')) {
        /* the date is normalised in place; nothing on this card redraws while he is still typing or picking,
           because replacing the field under the phone's date picker is what made the date look broken */
        if (el.getAttribute('data-gs') === 'date') {
          var iso = dIso(el.value);
          if (iso) { el.value = dDisp(iso); GS.date = iso; } else GS.date = el.value;
          await saveQuiet(); return;
        }
        var s = gsDraft(); saveDraft(s);
        if (el.getAttribute('data-gs') === 'factory' || el.getAttribute('data-gs') === 'kind') { redraw(); }
        return;
      }
      if (el.hasAttribute('data-rc') || el.hasAttribute('data-ms')) {
        var r = rcDraft(); var rr = F.receipts[F.receipts.length - 1] || { id: uid() };
        for (var j in r) rr[j] = r[j];
        rr.m = rr.m || {};
        [].slice.call(document.querySelectorAll('[data-ms]')).forEach(function (x) {
          var q = x.getAttribute('data-ms').split('|');
          rr.m[q[0]] = rr.m[q[0]] || {};
          rr.m[q[0]][q[1]] = x.value;
        });
        if (!F.receipts.length) F.receipts.push(rr); else F.receipts[F.receipts.length - 1] = rr;
        /* the receiving date saves where it stands: redrawing the card under an open phone picker is what made dates feel broken */
        if (el.getAttribute && el.getAttribute('data-rc') === 'date') { await save(); return; }
        await save(); redraw(); return;
      }
    });
    root.addEventListener('click', async function (e) {
      var el = e.target;
      if (el.hasAttribute('data-facretry')) { err = ''; await load(); redraw(); return; }
      if (el.hasAttribute('data-facadd')) {
        var d = draft();
        if (!d.name) { alert(t('f_name')); return; }
        F.factories.push({ id: uid(), name: d.name, area: d.area || '', kind: d.kind || 'workshop', system: d.system || 'cmt', model: d.model || '', price: num(d.price), moq: num(d.moq), leadDays: num(d.leadDays) });
        await save(); redraw(); return;
      }
      if (el.hasAttribute('data-facdel')) {
        var id = el.getAttribute('data-facdel');
        F.factories = F.factories.filter(function (f) { return f.id !== id; });
        await save(); redraw(); return;
      }
      if (el.hasAttribute('data-gsdateopen')) {
        /* first tap opens the calendar, a second tap leaves the box free for typing */
        if (el.getAttribute('data-gstapped') === '1') { el.setAttribute('data-gstapped', ''); return; }
        el.setAttribute('data-gstapped', '1');
        var pk0 = document.getElementById('gsDatePick');
        if (pk0) { try { if (pk0.showPicker) pk0.showPicker(); } catch (e) { pk0.focus(); pk0.click(); } }
        return;
      }
      if (el.hasAttribute('data-gstoday')) {
        var di = document.querySelector('[data-gs="date"]'), pk = document.getElementById('gsDatePick');
        if (di) { di.value = dDisp(todayIso()); GS.date = todayIso(); }
        if (pk) pk.value = todayIso();
        if (di) di.blur();
        await saveQuiet(); return;
      }
      if (el.hasAttribute('data-gspick')) {
        var pk2 = document.getElementById('gsDatePick');
        if (pk2) {
          try { if (pk2.showPicker) pk2.showPicker(); else { pk2.style.position = 'static'; pk2.style.opacity = '1'; pk2.style.pointerEvents = 'auto'; pk2.style.width = 'auto'; pk2.style.height = 'auto'; pk2.focus(); } } catch (e) { pk2.focus(); }
        }
        return;
      }
      if (el.hasAttribute('data-gsdec')) {
        var dec = el.getAttribute('data-gsdec'); var s2 = gsDraft();
        var prev = approvedFor(s2.factory);
        var rec = { id: uid() };
        for (var k2 in s2) rec[k2] = s2[k2];
        rec.decision = dec;
        if (dec === 'sealed') {
          rec.date = dIso(rec.date) || rec.date;
          if (!rec.date || !/^\d{4}-\d{2}-\d{2}$/.test(rec.date)) { alert(L2('Write the date you signed it as day/month/year, for example 19/12/2026.', 'اكتب تاريخ التوقيع يوم/شهر/سنة، مثلا 19/12/2026.')); return; }
          if (!num(rec.spi)) { alert(L2('Put the stitches per inch you counted on the sample.', 'اكتب عدد الغرز في البوصة اللي عديتها في العينة.')); return; }
          rec.status = 'approved';
          rec.rev = approvedList(rec.factory).length + 1;
          rec.approvedAt = new Date().toISOString().slice(0, 10);
          rec.m = snapshot();
          rec.tol = BOOK.tol;
          rec.shrinkLimit = BOOK.shrinkReject;
          rec.changes = diffNote(prev, rec);
        } else {
          rec.status = 'refused';
        }
        F.samples.push(rec);
        clearDraft();
        await save(); redraw(); return;
      }
    });
  }

  /* what the PDF needs: the factories, the sign-offs, the last receiving sheet and the book's numbers */
  async function pdfData() { if (!loaded) await load(); return { F: JSON.parse(JSON.stringify(F)), BOOK: BOOK, err: err }; }
  return { render: async function () { if (!loaded) await load(); return html(); }, wire: wire, pdfData: pdfData };
})();
