/* TELEGANT - the Fabrics tab in admin.html.
   Everything here comes from Mahmoud's book (براند ملابس لا يخسر, Mohamed El-Sheat):
   - chapter 5  (علم النسيج)      yarn count, spinning type, knit structure, blends
   - chapter 6  (التجهيز والصباغة) the GSM map, dyeing, finishing, the home tests
   - chapter 7  (الإكسسوارات)      labels, zips, buttons, neck tape
   - chapter 13 (خطة القطع)        consumption 0.70-0.90 m per tee, marker efficiency
   - chapter 15 (الانكماش)         the 50x50 wash test, pattern allowance, relaxing
   - chapter 17 (تشريح التكلفة)    fabric + 5% waste in the piece cost
   Nothing is stored and nothing is written to the database: it is a reference and a calculator,
   so it works even when Supabase is asleep.

   The one number the book does not fix is the width of the roll - it says consumption depends on
   "the sizes and the fabric width". So width is typed from the roll ticket, and every figure below
   is the book's own arithmetic on the numbers in front of him.

   TGMaterials.render() returns the tab HTML; TGMaterials.wire() attaches the listeners after
   admin.html inserts it into #v. */
window.TGMaterials = (function () {
  'use strict';

  var LK = 'tg_mat_lang', SK = 'tg_mat_state';

  function lang() { try { return localStorage.getItem(LK) === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; } }

  var D = {
    en: {
      title: 'Fabrics and what a kilo really gives',
      lead: 'The weights, the yarns and the fabrics from the book, and a calculator that turns a factory\u2019s quote into grams, shirts per kilo and pounds per shirt. Chapters 5, 6, 13, 15 and 17.',
      calc_h: 'Check a factory\u2019s fabric numbers',
      calc_lead: 'Type what the factory told you. Everything below updates as you type.',
      d_fab: 'The cloth you are making the shirt from. It picks the weight and the metres the book expects for that fabric.',
      d_gsm: 'Grams per square metre, printed on the roll ticket. The book puts a tee between 140 and 320 gsm.',
      d_cons: 'How many metres one shirt uses. The book says 0.70 to 0.90 m for a tee, and more when the cloth is narrow.',
      d_price: 'What the supplier charges for the cloth - per metre, or per kilo if that is how the mill quotes it.',
      d_qty: 'How many pieces you are cutting. It turns the per-shirt numbers into the cloth and money for the whole run.',
      d_eff: 'How much of the cloth the cutting marker actually uses. The book: under 75% is waste, 85-90% is excellent.',
      fabric: 'Fabric', gsm: 'Weight (gsm)', width: 'Roll width (cm)', cons: 'Consumption per shirt (m)',
      price: 'Price', per_m: 'per metre', per_kg: 'per kilo', qty: 'Pieces in the order', eff: 'Marker efficiency (%)',
      width_hint: 'The number on the roll ticket. Tubular fabric is about half the open width, so the same shirt takes twice the metres.',
      g_tee: 'Grams per shirt', tees_kg: 'Shirts from one kilo', m_kg: 'Metres in one kilo', m_tee: 'Metres per shirt, with 5% waste',
      cost_tee: 'Fabric cost per shirt', order_m: 'Fabric for the order', order_kg: 'That much fabric weighs', order_cost: 'Fabric cost for the order',
      eff_line: 'If the marker only uses', eff_line2: 'of the fabric, you pay for', 
      warn_head: 'Read this before you agree', 
      w_cons: 'The book puts a tee between 0.70 m and 0.90 m of fabric (chapter 13). This quote is outside that: either it is a different garment or the number is padded. In 1,000 pieces every extra 20 cm is 200 m of fabric.',
      w_gsm_hi: 'That is heavier than the usual band for this fabric', w_gsm_lo: 'That is lighter than the usual band for this fabric',
      w_eff: 'The book calls anything under 75% a bad marker: a quarter of your fabric goes in the bin. Ask for the marker picture and the efficiency printed on it.',
      w_width: 'Under 100 cm is usually tubular fabric. The book\u2019s consumption figures are for open width, so do not compare the two.',
      ok: 'Inside the book\u2019s numbers for a tee.',
      formula_h: 'How these numbers are worked out',
      formula: 'Grams per shirt = gsm \u00d7 width in metres \u00d7 metres used. Shirts per kilo = 1,000 \u00f7 that. Fabric cost per shirt = metres \u00d7 price per metre, plus the book\u2019s 5% waste. Nothing here is a guess: change a number above and the result changes with it.',
      sentence_h: 'The sentence to send the supplier',
      sentence_lead: 'From the book (chapter 6, action plan). Change the weight and it changes with you.',
      map_h: 'The weight map', map_lead: 'What a weight means, in the book\u2019s words (chapter 6).',
      yarn_h: 'Yarn count', yarn_lead: 'How thick the thread is. The higher the number, the finer, softer and dearer (chapter 5).',
      spin_h: 'Spinning type', spin_lead: 'The same cotton can be good or rubbish depending on how it was spun. This is where most people are fooled.',
      fab_h: 'The fabrics', fab_lead: 'The structures the book names, what each one is for, and the test to do on the sample.',
      blend_h: 'Blends', blend_lead: 'Cotton is not always the whole story (chapter 5).',
      fin_h: 'Dyeing and finishing', fin_lead: 'The words to put in the supply order (chapter 6).',
      test_h: 'The four tests you do yourself', test_lead: 'One metre of sample, a washing machine and a ruler. Do them before you accept a roll (chapters 6 and 15).',
      trim_h: 'Trims worth insisting on', trim_lead: 'What to write in the contract instead of leaving it to the factory (chapter 7).',
      col_item: 'Item', col_what: 'What it is', col_use: 'What it is for', col_test: 'The test',
      col_weight: 'Weight', col_meaning: 'What it means', col_yarn: 'Count', col_fabric: 'Fabric',
      col_comp: 'Composition', col_finish: 'Process', col_trim: 'Trim', col_demand: 'What to demand',
      col_how: 'How to check it', col_q: 'The question', col_why: 'Why it matters',
      roll_h: 'Check the roll when it arrives', roll_lead: 'Six checks the book gives before any fabric is cut. Each one takes a minute, and each one has cost a brand money before.',
      ask_h: 'What to ask the fabric supplier', ask_lead: 'The questions from the book that stop a supplier padding the price or the consumption.',
      mine_yarn: 'Yarn count', mine_nap: 'Has a direction (nap)', mine_moq: 'Smallest order', mine_lead: 'Lead time (days)', mine_defect: 'Defects seen on the sample',
      mine_unknown: 'not known', mine_yes: 'yes', mine_no: 'no',
      from_book: 'From the book', from_me: 'Your own materials', col_src: 'Source', src_book: 'Book, chapters 5 and 6', src_mine: 'Yours',
      mine_h: 'Materials you added', mine_lead: 'Add the fabrics and materials you actually buy. They sit beside the book rows in the picker above, in this list, in Cost and price, and in the PDF, marked as yours so you always know which is which.',
      mine_en: 'Name in English', mine_ar: 'Name in Arabic', mine_comp_en: 'Composition (English)', mine_comp_ar: 'Composition (Arabic)',
      mine_shrink: 'Shrinkage (%)', mine_pricekg: 'Price per kilo', mine_shirtskg: 'Shirts from one kilo', mine_supplier: 'Supplier', mine_note: 'Note',
      mine_add: 'Add this material', mine_save: 'Save the change', mine_cancel: 'Cancel', mine_edit: 'Edit', mine_retire: 'Retire', mine_restore: 'Bring back',
      mine_retired: 'Retired (kept, not used)', mine_none: 'Nothing added yet. Fill the boxes above and press Add.', mine_need_name: 'Give the material a name first, in English or Arabic.',
      mine_src: 'Yours, saved in the store: it follows your account on any phone',
      egp: 'EGP', g: 'g', pcs: 'shirts', m: 'm', kg: 'kg',
      ch5: 'Book, chapter 5', ch6: 'Book, chapter 6', ch7: 'Book, chapter 7', ch13: 'Book, chapter 13', ch15: 'Book, chapter 15'
    },
    ar: {
      title: 'الخامات وكم تيشيرت يعطيك الكيلو',
      lead: 'الأوزان والخيوط والأقمشة من الكتاب، وحاسبة تحوّل عرض المصنع إلى جرامات وكم تيشيرت في الكيلو وتكلفة القماش في القطعة. الفصول 5 و6 و13 و15 و17.',
      calc_h: 'افحص أرقام القماش من المصنع',
      calc_lead: 'اكتب اللي قاله المصنع. كل اللي تحت بيتحسب وأنت بتكتب.',
      d_fab: 'الخامة اللي بتعمل منها التيشيرت. بتحدد الوزن والأمتار اللي الكتاب بيتوقعها للخامة دي.',
      d_gsm: 'جرامات المتر المربع، مكتوبة على تيكت الرول. الكتاب بيحط التيشيرت بين 140 و320 جرام.',
      d_cons: 'التيشيرت بياخد كام متر. الكتاب بيقول 0.70 لـ 0.90 متر للتيشيرت، وأكتر لما القماش يبقى ضيق.',
      d_price: 'اللي المورد بياخده على القماش - للمتر، أو للكيلو لو المصبغة بتسعّر كده.',
      d_qty: 'عدد القطع اللي بتقصها. بيحوّل أرقام القطعة الواحدة لقماش وفلوس للطلبية كلها.',
      d_eff: 'قد إيه الماركر بيستغل القماش فعلاً. الكتاب: أقل من 75% هالك، و85-90% ممتاز.',
      fabric: 'الخامة', gsm: 'الوزن (جرام/م²)', width: 'عرض الرول (سم)', cons: 'استهلاك التيشيرت (متر)',
      price: 'السعر', per_m: 'للمتر', per_kg: 'للكيلو', qty: 'عدد القطع في الطلبية', eff: 'كفاءة الماركر (%)',
      width_hint: 'الرقم اللي على تيكت الرول. القماش التوبي عرضه حوالي نصف العرض المفتوح، والتيشيرت بياخد ضعف الأمتار.',
      g_tee: 'جرامات التيشيرت', tees_kg: 'تيشيرتات من الكيلو', m_kg: 'أمتار في الكيلو', m_tee: 'أمتار التيشيرت مع 5% هالك',
      cost_tee: 'تكلفة قماش التيشيرت', order_m: 'قماش الطلبية', order_kg: 'وزن القماش ده', order_cost: 'تكلفة قماش الطلبية',
      eff_line: 'لو الماركر بيستخدم', eff_line2: 'من القماش، أنت بتدفع',
      warn_head: 'اقرا ده قبل ما توافق',
      w_cons: 'الكتاب بيحدد التيشيرت بين 0٫70 و0٫90 متر قماش (فصل 13). العرض ده برّه الرقم: يا إما قطعة تانية، يا إما الرقم مزوّد. في 1000 قطعة كل 20 سم زيادة = 200 متر قماش.',
      w_gsm_hi: 'ده أثقل من المدى المعتاد للخامة دي', w_gsm_lo: 'ده أخف من المدى المعتاد للخامة دي',
      w_eff: 'الكتاب بيقول إن أي كفاءة أقل من 75% ماركر وحش: ربع قماشك بيروح الزبالة. اطلب صورة الماركر والكفاءة مطبوعة عليها.',
      w_width: 'أقل من 100 سم غالبًا قماش توبي. أرقام الاستهلاك في الكتاب للعرض المفتوح، فمتقارنهمش.',
      ok: 'داخل أرقام الكتاب للتيشيرت.',
      formula_h: 'الأرقام دي بتتحسب إزاي',
      formula: 'جرامات التيشيرت = الوزن × العرض بالمتر × الأمتار المستخدمة. التيشيرتات في الكيلو = 1000 ÷ الناتج. تكلفة القماش في القطعة = الأمتار × سعر المتر، زائد 5% هالك زي الكتاب. مفيش رقم من دماغي: غيّر رقم فوق والنتيجة تتغير معاه.',
      sentence_h: 'الجملة اللي تقولها للمورد',
      sentence_lead: 'من الكتاب (فصل 6، خطة العمل). غيّر الوزن وهي تتغير معاك.',
      map_h: 'خريطة الوزن', map_lead: 'الوزن معناه إيه، بكلام الكتاب (فصل 6).',
      yarn_h: 'نمرة الخيط', yarn_lead: 'سمك الخيط. كل ما الرقم يزيد، الخيط يبقى أرفع وأنعم وأغلى (فصل 5).',
      spin_h: 'نوع الغزل', spin_lead: 'نفس القطن ممكن يبقى ممتاز أو زبالة حسب طريقة الغزل. هنا بيتضحك على الناس.',
      fab_h: 'الأقمشة', fab_lead: 'الأنسجة اللي الكتاب بيسميها، كل واحد لإيه، والاختبار اللي تعمله في العينة.',
      blend_h: 'الخلطات', blend_lead: 'القطن مش دايًما الحكاية كلها (فصل 5).',
      fin_h: 'الصباغة والتجهيز', fin_lead: 'الكلمات اللي تتكتب في أمر التوريد (فصل 6).',
      test_h: 'أربع اختبارات تعملها بنفسك', test_lead: 'متر عينة وغسالة ومسطرة. اعملهم قبل ما تستلم الرول (فصل 6 و15).',
      trim_h: 'إكسسوارات تستاهل التشديد عليها', trim_lead: 'اللي يتكتب في العقد بدل ما تسيبه للمصنع (فصل 7).',
      col_item: 'البند', col_what: 'إيه هو', col_use: 'لإيه', col_test: 'الاختبار',
      col_weight: 'الوزن', col_meaning: 'معناه إيه', col_yarn: 'النمرة', col_fabric: 'الخامة',
      col_comp: 'المكوّنات', col_finish: 'العملية', col_trim: 'الإكسسوار', col_demand: 'اطلب إيه',
      col_how: 'إزاي تفحصه', col_q: 'السؤال', col_why: 'بيفرق في إيه',
      roll_h: 'افحص الرول لما يوصل', roll_lead: 'ست فحوصات من الكتاب قبل أي قص. كل واحد بياخد دقيقة، وكل واحد فيهم كلّف براندات فلوس قبل كده.',
      ask_h: 'تسأل مورد القماش إيه', ask_lead: 'الأسئلة اللي الكتاب بيقولها عشان المورد مايزوّدش السعر ولا الاستهلاك.',
      mine_yarn: 'نمرة الخيط', mine_nap: 'له اتجاه (وبرة)', mine_moq: 'أقل كمية', mine_lead: 'مدة التوريد (يوم)', mine_defect: 'عيوب شوفتها في العينة',
      mine_unknown: 'مش معروف', mine_yes: 'آه', mine_no: 'لأ',
      from_book: 'من الكتاب', from_me: 'موادك انت', col_src: 'المصدر', src_book: 'الكتاب، فصل 5 و6', src_mine: 'إضافتك',
      mine_h: 'مواد ضفتها بنفسك', mine_lead: 'ضيف الأقمشة والمواد اللي بتشتريها فعلاً. بتظهر جنب صفوف الكتاب في القائمة فوق، وفي الجدول ده، وفي التكلفة والسعر، وفي الـ PDF، ومكتوب عليها إنها بتاعتك عشان تفضل عارف مين مين.',
      mine_en: 'الاسم بالإنجليزي', mine_ar: 'الاسم بالعربي', mine_comp_en: 'المكوّنات (إنجليزي)', mine_comp_ar: 'المكوّنات (عربي)',
      mine_shrink: 'الانكماش (%)', mine_pricekg: 'سعر الكيلو', mine_shirtskg: 'قمصان من الكيلو', mine_supplier: 'المورد', mine_note: 'ملاحظة',
      mine_add: 'ضيف المادة دي', mine_save: 'احفظ التعديل', mine_cancel: 'إلغاء', mine_edit: 'تعديل', mine_retire: 'إيقاف', mine_restore: 'رجّعها',
      mine_retired: 'موقوفة (محفوظة، مش مستخدمة)', mine_none: 'مفيش حاجة مضافة لسه. املا الخانات فوق واضغط ضيف.', mine_need_name: 'اكتب اسم المادة الأول، بالعربي أو الإنجليزي.',
      mine_src: 'إضافتك، محفوظة في المتجر وبتفضل مع حسابك على أي موبايل',
      egp: 'جنيه', g: 'جرام', pcs: 'تيشيرت', m: 'متر', kg: 'كيلو',
      ch5: 'الكتاب، فصل 5', ch6: 'الكتاب، فصل 6', ch7: 'الكتاب، فصل 7', ch13: 'الكتاب، فصل 13', ch15: 'الكتاب، فصل 15'
    }
  };
  function t(k) { var d = D[lang()]; return (d && d[k] != null) ? d[k] : (D.en[k] != null ? D.en[k] : k); }
  function L(o) { return o && o[lang()] != null ? o[lang()] : (o && o.en) || ''; }

  /* ---------------- the book's fabrics ---------------- */
  var FAB = [
    { id: 'jersey', gsm: 180,
      en: 'Single jersey with lycra', ar: 'سنجل جيرسي بالليكرا',
      comp: { en: '95% cotton + 5% lycra', ar: '95% قطن + 5% ليكرا' },
      yarn: '30/1', band: [160, 190],
      use: { en: 'The everyday tee fabric. It stretches and comes back.', ar: 'قماش التيشيرت الأساسي. مطاطي ويرجع لشكله.' },
      test: { en: 'Pull it hard and let go: it should snap back at once. If it hangs, the lycra is dead.', ar: 'شده بقوة واتركه: لازم يرجع فورًا. لو ترهل، الليكرا ميتة.' } },
    { id: 'heavy', gsm: 220,
      en: 'Heavy jersey', ar: 'سنجل ثقيل (هيفي جيرسي)',
      comp: { en: '100% cotton', ar: '100% قطن' },
      yarn: { en: '20/1 or 24/1', ar: '20/1 أو 24/1' }, band: [200, 260],
      use: { en: 'Oversized and streetwear: a boxy, dry handfeel.', ar: 'أوفرسايز وستريت وير: قصة صندوقية وملمس ناشف.' },
      test: { en: 'Dry and a little rough to the hand - that is the look, not a defect.', ar: 'ناشف وخشن شوية في اللمس - ده الشكل المطلوب مش عيب.' } },
    { id: 'pique', gsm: 190,
      en: 'Piqué', ar: 'بيكيه',
      comp: { en: '100% cotton, honeycomb knit', ar: '100% قطن، نسيج خلية النحل' },
      yarn: { en: '24/1 - 30/1', ar: '24/1 - 30/1' }, band: [170, 200],
      use: { en: 'Polo shirts only.', ar: 'للبولو شيرت فقط.' },
      test: { en: 'Look at the honeycomb: it should be even, with no dropped stitches.', ar: 'بص على خلية النحل: لازم تكون منتظمة ومفيش غرز ساقطة.' } },
    { id: 'fleece', gsm: 300,
      en: 'Brushed fleece (melton)', ar: 'ميلتون بوبرة داخلية',
      comp: { en: 'Cotton, often with polyester', ar: 'قطن، وغالبًا مع بوليستر' },
      yarn: { en: '20/1', ar: '20/1' }, band: [280, 350],
      use: { en: 'Winter. Warm, but the brushed inside can pill onto the shirt under it.', ar: 'للشتاء. دافي، بس الوبرة ممكن تلتصق بالتيشيرت اللي تحته.' },
      test: { en: 'Rub the inside with your hand: if fibres come off, expect pilling.', ar: 'افرك الوجه الداخلي بإيدك: لو طلع وبر، هيعمل وبرة.' } },
    { id: 'terry', gsm: 280,
      en: 'French terry', ar: 'فرنش تيري',
      comp: { en: '100% cotton, loops inside', ar: '100% قطن، حلقات من الداخل' },
      yarn: { en: '24/1 - 30/1', ar: '24/1 - 30/1' }, band: [240, 320],
      use: { en: 'Autumn. Less warm, lives longer and does not pill easily.', ar: 'للخريف. أقل تدفية، يعيش أطول، ومايعملش وبرة بسهولة.' },
      test: { en: 'Feel the loops: they should be tight, not loose enough to pull.', ar: 'حس بالحلقات: لازم تكون متماسكة مش سايبة تتشد.' } },
    { id: 'rib', gsm: 220,
      en: 'Rib', ar: 'ريب',
      comp: { en: 'Cotton with elastane', ar: 'قطن مع إيلاستين' },
      yarn: '30/1', band: [0, 0],
      use: { en: 'Neckbands and cuffs. It shrinks in width if it is not heat set.', ar: 'للرقبة والأساور. ينكمش في العرض لو مش مثبت حراريًا.' },
      test: { en: 'Wash a strip: the risk here is width shrink, not length.', ar: 'اغسل شريط: الخطر هنا في العرض مش الطول.' } }
  ];

  var WEIGHTS = [
    { w: '140 - 160', en: 'Very light summer tee', ar: 'تيشيرت صيفي خفيف جدًا', n: { en: 'Can be see-through, and looks cheap if the finishing is poor.', ar: 'قد يشف، ويبان رخيص لو التجهيز ضعيف.' } },
    { w: '170 - 190', en: 'The standard weight', ar: 'الوزن القياسي', n: { en: 'Zara and most mall brands. The balance of thickness and softness.', ar: 'زارا ومعظم براندات المولات. توازن بين السماكة والنعومة.' } },
    { w: '200 - 240', en: 'Heavyweight', ar: 'وزن ثقيل', n: { en: 'Streetwear and premium brands now. Feels like value in the hand.', ar: 'الستريت وير والبراندات الفاخرة حاليًا. يعطي إحساس بالفخامة.' } },
    { w: '280 - 320', en: 'Light sweatshirt, or a very thick winter tee', ar: 'سويت شيرت خفيف أو تيشيرت شتوي سميك', n: { en: '', ar: '' } },
    { w: '350 +', en: 'Heavy winter hoodie', ar: 'هودي شتوي ثقيل', n: { en: '', ar: '' } }
  ];

  var YARNS = [
    { y: '30/1', en: 'The standard for a good summer tee.', ar: 'الستاندرد للتيشيرت الصيفي الجيد.' },
    { y: '20/1 - 24/1', en: 'Thicker yarn: oversized tees, heavy jersey, fleece.', ar: 'خيط أسمك: التيشيرتات الأوفرسايز، الهيفي جيرسي، الميلتون.' },
    { y: '40/1 - 50/1', en: 'Very fine and expensive: classic shirts and good underwear.', ar: 'رفيع جدًا وفخم: القمصان الكلاسيك والملابس الداخلية الغالية.' }
  ];

  var SPINS = [
    { s: 'Open End', en: 'The worst and the cheapest. Short fibres, coarse: it pills after one wash. Stay away unless you are making giveaway tees.', ar: 'الأسوأ والأرخص. ألياف قصيرة وخشن: يوبر بعد غسلة. ابتعد عنه إلا لو بتعمل تيشيرتات دعائية.' },
    { s: 'Ring Spun', en: 'Soft and coherent. The minimum for any brand that respects itself.', ar: 'ناعم ومتماسك. الحد الأدنى لأي براند يحترم نفسه.' },
    { s: 'Compact', en: 'Ring yarn that was compacted: smooth as silk, no pilling, a clean sheen. For A or B class, accept nothing less.', ar: 'خيط رينج تم ضغطه: ناعم كالحرير، مايعملش وبرة، ولمعة راقية. لو بتستهدف الفئة A أو +B، متقبلش غيره.' }
  ];

  var BLENDS = [
    { b: { en: '100% cotton', ar: '100% قطن' }, en: 'Comfortable, healthy, absorbs sweat. Shrinks and creases faster.', ar: 'مريح وصحي ويمتص العرق. عيبه: ينكمش ويتكرمش بسرعة.' },
    { b: { en: 'CVC (60% cotton / 40% polyester)', ar: 'CVC (60% قطن / 40% بوليستر)' }, en: 'More cotton than polyester: stable, holds colour. Good for uniforms and hard wear.', ar: 'قطن أكتر من البوليستر: ثابت ويحافظ على اللون. ممتاز لليونيفورم والعمل الشاق.' },
    { b: { en: 'PC (polyester-rich)', ar: 'PC (بوليستر أكتر)' }, en: 'Cheap, smells of sweat, plastic to the hand. Not for a brand.', ar: 'رخيص، بيسبب ريحة عرق، وملمسه بلاستيكي. ممنوع للبراندات المحترمة.' }
  ];

  var FINS = [
    { f: { en: 'Reactive dyeing', ar: 'الصباغة التفاعلية' }, en: 'The royal option: the dye bonds into the cotton. Bright, colour-fast, soft. 90% of decent brands.', ar: 'الخيار الملكي: الصبغة تتفاعل مع القطن وتتغلغل. ألوان زاهية وثبات عالي وملمس ناعم. 90% من البراندات المحترمة.' },
    { f: { en: 'Pigment dyeing', ar: 'الصباغة البيجمنت' }, en: 'Sits on the face of the fabric: a vintage washed look that fades on purpose. Only if you want that.', ar: 'تطبع على وجه القماش فقط: مظهر فينتاج يبهت عمدًا. استخدمها بس لو ده التصميم.' },
    { f: { en: 'Compacting', ar: 'الكومباكت' }, en: 'Presses the fabric so it shrinks in the factory, not on the customer. Without it a 70 cm tee becomes 60 after one wash. Ask for -/+5%.', ar: 'ضغط القماش عشان ينكمش في المصنع مش عند العميل. من غيره التيشيرت 70 سم يبقى 60 بعد أول غسلة. اطلب ±5%.' },
    { f: { en: 'Bio-wash / enzyme', ar: 'البيو-ووش / الإنزيم' }, en: 'Enzymes eat the loose surface fibres: a clean, polished surface and no pilling.', ar: 'إنزيمات تأكل الوبرة الزائدة: سطح ناعم ونظيف ومن غير وبرة.' },
    { f: { en: 'Silicone softener', ar: 'السليكون' }, en: 'Too much makes the fabric airtight, so it stops absorbing sweat, and it yellows white in storage. Ask for medium handfeel or hydrophilic silicone.', ar: 'الزيادة بتخنق القماش فمايمتصش العرق، وبتصفّر الأبيض في التخزين. اطلب نعومة متوسطة أو سليكون هايدروفيليك.' }
  ];

  var TESTS = [
    { h: { en: 'Shrinkage', ar: 'الانكماش' }, en: 'Cut a 50 × 50 cm square, wash it at 40 °C, dry it, measure it. Under 47.5 cm - more than 5% - is a reject, and the roll goes back.', ar: 'اقص مربع 50 × 50 سم، اغسله على 40 درجة، جففه، وقيسه. أقل من 47٫5 سم - يعني أكتر من 5% - مرفوض والرول يرجع.' },
    { h: { en: 'Colour fastness (crocking)', ar: 'ثبات اللون' }, en: 'Rub the dyed fabric hard with a damp white cloth. If the white takes colour, the dye will mark your customer and their other clothes. Reject at once.', ar: 'افرك القماش المصبوغ بقوة بقماشة بيضا مبلولة. لو البيضا اتلونت، الصبغة هتطبع على العميل وعلى هدومه. مرفوض فورًا.' },
    { h: { en: 'Spirality (the side-seam twist)', ar: 'الالتواء (الفتلة)' }, en: 'Look at the knit lines: straight or leaning? Leaning fabric makes the side seam twist to the middle of the belly after washing.', ar: 'بص على خطوط النسيج: مستقيمة ولا مايلة؟ القماش المايل بيخلي خياطة الجنب تلف وتيجي في نص البطن بعد الغسيل.' },
    { h: { en: 'Relax the roll', ar: 'ترييح القماش' }, en: 'Leave the fabric unrolled and unstretched for 12 to 24 hours before cutting. Cut it straight off the roll and the pieces shrink on the table.', ar: 'افرد القماش من غير شد لمدة 12 لـ 24 ساعة قبل القص. لو قصيته على طول من الرول، القطع تنكمش على الترابيزة.' }
  ];

  /* chapter 6 and 13: the checks on the roll before it is cut */
  var ROLL = [
    { h: { en: 'Weigh a square metre', ar: 'زِن متر مربع' }, en: 'Cut exactly 1 x 1 m and weigh it on a kitchen scale. The grams you read are the real weight; if the ticket says 180 and the scale says 160, the ticket is wrong.', ar: 'اقص متر × متر بالظبط وزنه على ميزان مطبخ. الجرامات اللي تقراها هي الوزن الحقيقي؛ لو التيكت بيقول 180 والميزان بيقول 160، يبقى التيكت غلط.' },
    { h: { en: 'Measure the width', ar: 'قيس العرض' }, en: 'Open the roll flat and measure across. Under 100 cm is usually tubular fabric, and the same shirt then takes about twice the metres the book quotes for open width.', ar: 'افرد الرول وقيس العرض. أقل من 100 سم غالبًا قماش تيوب، وساعتها نفس القميص ياخد تقريبًا ضعف الأمتار اللي الكتاب بيقولها للعرض المفتوح.' },
    { h: { en: 'Look at the nap', ar: 'بص على اتجاه الوبرة' }, en: 'Run your hand down the fabric and then up. If one way is smooth and the other rough, the fabric has a direction: the cutting must all run one way or the two halves of a garment come out different shades.', ar: 'مرّر إيدك على القماش لتحت وبعدين لفوق. لو اتجاه ناعم والتاني خشن، يبقى للقماش اتجاه: القص لازم يمشي في اتجاه واحد وإلا نص القطعة يطلع لونه مختلف عن النص.' },
    { h: { en: 'Check the twist', ar: 'بص على الفتلة' }, en: 'Look along the knit lines: straight, or leaning? Leaning fabric makes the side seam travel to the front of the belly after washing.', ar: 'بص على خطوط النسيج: مستقيمة ولا مايلة؟ القماش المايل بيخلي خياطة الجنب تلف وتيجي في نص البطن بعد الغسيل.' },
    { h: { en: 'Let it rest before cutting', ar: 'سيبه يرتاح قبل القص' }, en: 'Unroll it and leave it flat for 12 to 24 hours. Cut it straight off a stretched roll and the pieces shrink smaller than the pattern.', ar: 'افرده وسيبه 12 لـ 24 ساعة. لو قصيته على طول من رول مشدود، القطع تنكمش وتطلع أصغر من الباترون.' },
    { h: { en: 'The one-metre wash test', ar: 'اختبار الغسيل على متر' }, en: '50 x 50 cm, washed at 40 degrees and dried. Under 47.5 cm means more than 5% shrinkage, and the roll goes back.', ar: 'مربع 50 × 50 سم، يتغسل على 40 درجة ويتجفف. أقل من 47.5 سم يعني انكماش أكتر من 5%، والرول يرجع.' }
  ];

  /* chapters 10 and 13: the questions that stop a supplier padding the price */
  var ASK = [
    { q: { en: 'What is the consumption of one shirt?', ar: 'استهلاك القميص كام متر؟' }, en: 'The book puts a tee at 0.70 to 0.90 m. If he says 1 m while it is really 0.80, the 20 cm is 200 m of fabric in 1,000 pieces, and you paid for it.', ar: 'الكتاب بيقول التيشيرت من 0.70 لـ 0.90 متر. لو قال متر وهو في الحقيقة 0.80، الـ 20 سم دي 200 متر في 1000 قطعة، وانت اللي دفعتها.' },
    { q: { en: 'Show me the mini marker with the efficiency printed on it', ar: 'وريني الميني ماركر ومكتوب عليه كفاءة التعشيق' }, en: 'A picture of the lay with the percentage on it. Under 75% is a bad marker; 85-90% is excellent. Every 1% gained is fabric back in your pocket.', ar: 'صورة الفرشة ومكتوب عليها النسبة. أقل من 75% تعشيق سيء، و85-90% ممتاز. كل 1% تكسبها قماش بيرجع لجيبك.' },
    { q: { en: 'Price per kilo or per metre?', ar: 'السعر بالكيلو ولا بالمتر؟' }, en: 'Ask for both. With the weight and the width in hand you can turn one into the other here, so nobody hides a price rise in the unit.', ar: 'اطلب الاتنين. بوزن القماش وعرضه تحوّل واحد للتاني هنا، فمحدش يخبي زيادة سعر في الوحدة.' },
    { q: { en: 'One metre of sample before the roll', ar: 'متر عينة قبل الرول' }, en: 'Wash it, rub it, weigh it, measure it. The book calls this the cheapest insurance in the business.', ar: 'اغسله وافركه وزِنه وقيسه. الكتاب بيسميه أرخص تأمين في الشغل.' },
    { q: { en: 'Smallest order per colour', ar: 'أقل كمية للون الواحد' }, en: 'The book puts the factory minimum at 500 pieces for one colour. Below that, expect a workshop, and expect the quality to move from piece to piece.', ar: 'الكتاب بيقول أقل كمية للمصنع 500 قطعة للون الواحد. تحت كده توقع ورشة، وتوقع جودة متغيرة من قطعة لقطعة.' },
    { q: { en: 'What finishing is on it?', ar: 'التجهيز إيه؟' }, en: 'Compacting, enzyme wash, and light or hydrophilic silicone. Say it in the order; without compacting a 70 cm shirt becomes 60 after one wash.', ar: 'كومباكت، بيو-ووش، وسليكون خفيف أو هايدروفيليك. اكتبها في الطلبية؛ من غير كومباكت التيشيرت 70 سم يبقى 60 بعد أول غسلة.' }
  ];

  var TRIMS = [
    { tr: { en: 'Main label', ar: 'تيكت الرقبة' }, d: { en: 'Damask, cut and fold, so the edges turn inward. Taffeta is out: its sharp edges choke the neck.', ar: 'دامات، قص وطي، فتكون الأطراف مطوية للداخل. التفتة ممنوعة: حوافها الحادة بتخنق الرقبة.' } },
    { tr: { en: 'Care label', ar: 'تيكت الغسيل' }, d: { en: 'Soft satin, in the left side seam, with country of origin, fibre content and the international wash symbols. Without it the product is not legal to export.', ar: 'ساتان ناعم في الجنب الداخلي الشمال، مع بلد المنشأ ومكونات القماش ورموز الغسيل الدولية. من غيره المنتج ممنوع من التصدير.' } },
    { tr: { en: 'Hang tag', ar: 'الكارت الورقي' }, d: { en: '300 gsm paper or heavier with matte lamination. It is the first thing the customer touches.', ar: 'ورق 300 جرام أو أكتر مع طبقة حماية مطفية. ده أول حاجة العميل يلمسها.' } },
    { tr: { en: 'Zips', ar: 'السوست' }, d: { en: 'YKK, or SBS as the respectable second. A no-brand zip saves 5 pounds and costs you the customer.', ar: 'YKK، أو SBS كبديل محترم. السوست الشعبي بيوفر 5 جنيهات ويخسرك العميل.' } },
    { tr: { en: 'Buttons', ar: 'الأزرار' }, d: { en: 'Thick and laser-engraved with your name. Nickel-free wherever there is metal, or it irritates skin.', ar: 'سميك ومحفور عليه اسمك بالليزر. وخالي من النيكل في أي معدن، وإلا يهيّج الجلد.' } },
    { tr: { en: 'Neck tape', ar: 'شريط الرقبة' }, d: { en: 'Covers the overlock from shoulder to shoulder, in a contrast colour. It stops the neck stretching out.', ar: 'يغطي الخياطة من الكتف للكتف، بلون مختلف. بيمنع الرقبة من التمدد.' } },
    { tr: { en: 'Drawstrings', ar: 'أربطة الهودي' }, d: { en: 'Cotton with a good twist, not polyester that unravels. Metal aglets if you want weight.', ar: 'قطن ببرم محكم، مش بوليستر ينسل. طرف معدني لو عايز وزن للحبل.' } }
  ];

  /* ---------------- state ---------------- */
  var S = { fab: 'jersey', gsm: 180, width: 180, cons: 0.8, price: 0, unit: 'm', qty: 100, eff: 85 };
  (function () {
    try {
      var raw = localStorage.getItem(SK); if (!raw) return;
      var o = JSON.parse(raw); if (!o || typeof o !== 'object') return;
      for (var k in S) if (o[k] != null && typeof o[k] === typeof S[k]) S[k] = o[k];
    } catch (e) { }
  })();
  function save() { try { localStorage.setItem(SK, JSON.stringify(S)); } catch (e) { } }

  /* ---- his own materials: he adds them, edits them, retires them; nothing is ever deleted ---- */
  var CK = 'tg_mat_custom', MINE = [];
  (function () {
    try { var raw = localStorage.getItem(CK); var a = raw ? JSON.parse(raw) : null; if (Array.isArray(a)) MINE = a; } catch (e) { }
  })();
  var DBKEY = 'materials_mine', mineLoaded = false, mineErr = '';
  function db() { return window.TG && window.TG.sb; }
  async function mineLoad() {                                    // the store's copy first: it follows his account to any phone
    try {
      var r = await db().from('site_settings').select('value').eq('key', DBKEY).maybeSingle();
      if (r.error) throw r.error;
      var v = (r.data && r.data.value) || {};
      if (Array.isArray(v.items)) MINE = v.items;
      mineLoaded = true;
    } catch (e) {
      mineErr = (e && e.message) || String(e);
      try { var raw = localStorage.getItem(CK), a = raw ? JSON.parse(raw) : null; if (Array.isArray(a) && !MINE.length) MINE = a; } catch (e2) { }
    }
  }
  async function mineSave() {                                    // save to the store, and keep the browser copy in step
    try {
      var r = await db().from('site_settings').upsert({ key: DBKEY, value: { items: MINE } });
      if (r.error) throw r.error;
      mineErr = '';
    } catch (e) { mineErr = (e && e.message) || String(e); }
    try { localStorage.setItem(CK, JSON.stringify(MINE)); } catch (e2) { }
  }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function asFab(x) {                                    // one shape for the calculator, the tables and the PDF
    return { id: x.id, mine: true, en: x.en || '', ar: x.ar || '', comp: { en: x.compEn || '', ar: x.compAr || '' },
      yarn: '', band: [0, 0], use: { en: '', ar: '' }, test: { en: '', ar: '' },
      gsm: Number(x.gsm) || 0, width: Number(x.width) || 0, shrink: Number(x.shrink) || 0,
      priceKg: Number(x.priceKg) || 0, shirtsKg: Number(x.shirtsKg) || 0,
      supplier: x.supplier || '', note: x.note || '', retired: !!x.retired,
      yarnTxt: x.yarn || '', nap: x.nap === true ? true : (x.nap === false ? false : null), moq: Number(x.moq) || 0, lead: Number(x.lead) || 0, defect: x.defect || '' };
  }
  function allFab() { return FAB.concat(MINE.map(asFab)); }
  function liveFab() { return FAB.concat(MINE.filter(function (x) { return !x.retired; }).map(asFab)); }
  function mineById(id) { for (var i = 0; i < MINE.length; i++) if (MINE[i].id === id) return MINE[i]; return null; }
  function fab(id) { for (var i = 0; i < FAB.length; i++) if (FAB[i].id === id) return FAB[i];
    var m = mineById(id); if (m) return asFab(m); return FAB[0]; }
  function n(v, d) {
    var x = Number(v); if (!isFinite(x)) x = 0;
    return x.toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d == null ? 1 : d });
  }
  function money(v) { return t('egp') + ' ' + n(v, 1); }

  /* ---------------- the arithmetic ---------------- */
  function calc() {
    var gsm = Math.max(0, Number(S.gsm) || 0);
    var wm = Math.max(0, Number(S.width) || 0) / 100;          // roll width in metres
    var cons = Math.max(0, Number(S.cons) || 0);               // metres used by one shirt
    var qty = Math.max(0, Math.round(Number(S.qty) || 0));
    var eff = Math.min(100, Math.max(1, Number(S.eff) || 85));
    var price = Math.max(0, Number(S.price) || 0);

    var perMetre = gsm * wm;                                    // grams in one metre of fabric
    var gShirt = perMetre * cons;                               // grams used by one shirt
    var teesKg = gShirt > 0 ? 1000 / gShirt : 0;
    var mKg = perMetre > 0 ? 1000 / perMetre : 0;
    var pM = S.unit === 'kg' ? (perMetre / 1000) * price : price;   // price per metre, either way round
    var costShirt = pM * cons * 1.05;                           // the book's 5% waste
    var fx = fab(S.fab);
    var costKg = (fx && fx.mine && fx.priceKg > 0 && fx.shirtsKg > 0) ? fx.priceKg / fx.shirtsKg : 0;   // his supplier's per-kilo price
    var ordM = qty * cons * 1.05;
    var ordKg = ordM * perMetre / 1000;
    var ordCost = ordM * pM;
    var effM = qty * cons / (eff / 100);                        // fabric paid for if the marker wastes this much
    return { gsm: gsm, wm: wm, cons: cons, qty: qty, eff: eff, pM: pM, gShirt: gShirt, teesKg: teesKg, mKg: mKg,
      costShirt: costShirt, ordM: ordM, ordKg: ordKg, ordCost: ordCost, effM: effM, perMetre: perMetre, costKg: costKg };
  }

  function warnings(c) {
    var out = [], f = fab(S.fab);
    if (c.cons > 0 && (c.cons < 0.7 || c.cons > 0.9)) out.push(t('w_cons'));
    if (f.band && f.band[1] > 0) {
      if (c.gsm > f.band[1]) out.push(t('w_gsm_hi') + ' (' + f.band[0] + ' - ' + f.band[1] + ' gsm).');
      if (c.gsm < f.band[0]) out.push(t('w_gsm_lo') + ' (' + f.band[0] + ' - ' + f.band[1] + ' gsm).');
    }
    if (c.eff < 75) out.push(t('w_eff'));
    if (c.wm > 0 && c.wm < 1) out.push(t('w_width'));
    return out;
  }

  function sentence() {
    var f = fab(S.fab), g = Math.round(Number(S.gsm) || 0);
    if (lang() === 'ar') {
      return 'أريد ' + L(f) + '، قطن كومباكت (ليس أوبن إند)، وزن ' + g + ' جرام، صباغة رياكتيف، وتجهيز إنزيم وسليكون خفيف، ونسبة انكماش لا تزيد عن 5%.';
    }
    return 'I want ' + L(f).toLowerCase() + ', compact cotton (not open end), ' + g + ' gsm, reactive dyed, enzyme wash and light silicone, shrinkage no more than 5%.';
  }

  /* ---------------- markup ---------------- */
  function kpi(label, value, sub) {
    return '<div class="card mat-kpi"><h3>' + label + '</h3><div class="mat-big">' + value + '</div>' +
      (sub ? '<small>' + sub + '</small>' : '') + '</div>';
  }

  function result() {
    var c = calc(), w = warnings(c), h = '';
    h += '<div class="mat-krow">' +
      kpi(t('g_tee'), n(c.gShirt, 0) + ' ' + t('g')) +
      kpi(t('tees_kg'), n(c.teesKg, 2) + ' ' + t('pcs')) +
      kpi(t('m_kg'), n(c.mKg, 2) + ' ' + t('m')) +
      kpi(t('m_tee'), n(c.cons * 1.05, 3) + ' ' + t('m')) +
      kpi(t('cost_tee'), c.pM > 0 ? money(c.costShirt) : (c.costKg > 0 ? money(c.costKg) : '-')) +
      kpi(t('order_m'), n(c.ordM, 1) + ' ' + t('m'), n(c.ordKg, 1) + ' ' + t('kg')) +
      kpi(t('order_cost'), c.pM > 0 ? money(c.ordCost) : (c.costKg > 0 ? money(c.costKg * c.qty) : '-')) +
      '</div>';
    h += '<div class="card mat-note">' + t('eff_line') + ' ' + n(c.eff, 0) + '% ' + t('eff_line2') + ' ' +
      n(c.effM, 1) + ' ' + t('m') + (c.qty ? ' (' + n(c.effM - c.qty * c.cons, 1) + ' ' + t('m') + ')' : '') + '.</div>';
    if (w.length) {
      h += '<div class="card mat-warn"><h3>' + t('warn_head') + '</h3><ul>' + w.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>';
    } else {
      h += '<div class="card mat-good">' + t('ok') + '</div>';
    }
    h += '<div class="card"><h3>' + t('sentence_h') + '</h3><p class="mat-note">' + t('sentence_lead') + '</p>' +
      '<textarea readonly rows="5" class="mat-sentence" id="matSentence">' + sentence() + '</textarea></div>';
    return h;
  }

  /* the form he fills to add or edit a material, and the list of what he added */
  var EDIT = null;                                          // the id being edited, null when adding
  function fv(id) { var el = document.getElementById(id); return el ? el.value : ''; }
  function mineCard() {
    var e = EDIT ? (mineById(EDIT) || {}) : {};
    var live = MINE.filter(function (x) { return !x.retired; }), gone = MINE.filter(function (x) { return x.retired; });
    var h = '<div class="card"><h3>' + t('mine_h') + '</h3><p class="mat-note">' + t('mine_lead') + '</p>' +
      '<div class="mat-form">' +
      '<label>' + t('mine_en') + '<input id="matNEn" value="' + esc(e.en || '') + '"></label>' +
      '<label>' + t('mine_ar') + '<input id="matNAr" dir="rtl" value="' + esc(e.ar || '') + '"></label>' +
      '<label>' + t('mine_comp_en') + '<input id="matCompEn" value="' + esc(e.compEn || '') + '"></label>' +
      '<label>' + t('mine_comp_ar') + '<input id="matCompAr" dir="rtl" value="' + esc(e.compAr || '') + '"></label>' +
      '<label>' + t('gsm') + '<input id="matMgsm" type="number" min="0" step="5" inputmode="numeric" value="' + (e.gsm || '') + '"></label>' +
      '<label>' + t('width') + '<input id="matMwidth" type="number" min="0" step="1" inputmode="numeric" value="' + (e.width || '') + '"></label>' +
      '<label>' + t('mine_shrink') + '<input id="matMshrink" type="number" min="0" step="0.5" inputmode="decimal" value="' + (e.shrink || '') + '"></label>' +
      '<label>' + t('mine_pricekg') + '<input id="matMpriceKg" type="number" min="0" step="1" inputmode="decimal" value="' + (e.priceKg || '') + '"></label>' +
      '<label>' + t('mine_shirtskg') + '<input id="matMshirtsKg" type="number" min="0" step="0.5" inputmode="decimal" value="' + (e.shirtsKg || '') + '"></label>' +
      '<label>' + t('mine_supplier') + '<input id="matMsupplier" value="' + esc(e.supplier || '') + '"></label>' +
      '<label>' + t('mine_yarn') + '<input id="matMyarn" value="' + esc(e.yarn || '') + '"></label>' +
      '<label>' + t('mine_nap') + '<select id="matMnap"><option value="">' + t('mine_unknown') + '</option><option value="1"' + (e.nap ? ' selected' : '') + '>' + t('mine_yes') + '</option><option value="0"' + (e.nap === false ? ' selected' : '') + '>' + t('mine_no') + '</option></select></label>' +
      '<label>' + t('mine_moq') + '<input id="matMmoq" type="number" min="0" step="50" inputmode="numeric" value="' + (e.moq || '') + '"></label>' +
      '<label>' + t('mine_lead') + '<input id="matMlead" type="number" min="0" step="1" inputmode="numeric" value="' + (e.lead || '') + '"></label>' +
      '<label class="mat-wide">' + t('mine_defect') + '<input id="matMdefect" value="' + esc(e.defect || '') + '"></label>' +
      '<label class="mat-wide">' + t('mine_note') + '<input id="matMnote" value="' + esc(e.note || '') + '"></label>' +
      '</div>' +
      '<div class="row" style="margin:10px 0 0;gap:8px"><button class="b p" data-mat="save">' + (EDIT ? t('mine_save') : t('mine_add')) + '</button>' +
      (EDIT ? '<button class="b" data-mat="cancel">' + t('mine_cancel') + '</button>' : '') + '</div>';

    if (live.length) {
      h += '<table class="tight" style="margin-top:12px"><tr><th>' + t('col_item') + '</th><th>' + t('gsm') + '</th><th>' + t('width') + '</th><th>' + t('mine_pricekg') + '</th><th>' + t('mine_shirtskg') + '</th><th>' + t('mine_supplier') + '</th><th></th></tr>' +
        live.map(function (x) {
          return '<tr><td><b>' + L(asFab(x)) + '</b>' + (L(asFab(x).comp) ? '<br><small>' + L(asFab(x).comp) + '</small>' : '') + '</td>' +
            '<td>' + (x.gsm || '-') + '</td><td>' + (x.width || '-') + '</td><td>' + (x.priceKg || '-') + '</td><td>' + (x.shirtsKg || '-') + '</td><td>' + esc(x.supplier || '-') + '</td>' +
            '<td><button class="b" data-mat="edit|' + x.id + '">' + t('mine_edit') + '</button> <button class="b" data-mat="retire|' + x.id + '">' + t('mine_retire') + '</button></td></tr>';
        }).join('') + '</table>';
    } else {
      h += '<p class="mat-note" style="margin-top:12px">' + t('mine_none') + '</p>';
    }
    if (gone.length) {
      h += '<p class="mat-note" style="margin-top:12px"><b>' + t('mine_retired') + '</b></p><table class="tight"><tr><th>' + t('col_item') + '</th><th></th></tr>' +
        gone.map(function (x) { return '<tr><td>' + L(asFab(x)) + '</td><td><button class="b" data-mat="restore|' + x.id + '">' + t('mine_restore') + '</button></td></tr>'; }).join('') + '</table>';
    }
    return h + '<p class="mat-src">' + t('mine_src') + '</p></div>';
  }

  function mineFabBlocks() {
    var ar = lang() === 'ar';
    return MINE.map(asFab).map(function (x) {
      var rows = '';
      function row(label, v) { return v ? '<div class="mat-fabrow"><span>' + label + '</span>' + v + '</div>' : ''; }
      rows += '<div class="mat-fabrow"><span>' + t('col_src') + '</span>' + t('src_mine') + (x.retired ? ' · ' + t('mine_retired') : '') + '</div>';
      rows += row(t('col_comp'), L(x.comp));
      rows += row(t('col_weight'), x.gsm ? x.gsm + ' ' + (ar ? 'جرام' : 'gsm') : '');
      rows += row(t('width'), x.width ? x.width + ' ' + (ar ? 'سم' : 'cm') : '');
      rows += row(t('mine_shrink'), x.shrink ? x.shrink + '%' : '');
      rows += row(t('mine_pricekg'), x.priceKg ? n(x.priceKg, 0) + ' ' + t('egp') : '');
      rows += row(t('mine_shirtskg'), x.shirtsKg ? n(x.shirtsKg, 2) : '');
      rows += row(t('mine_supplier'), esc(x.supplier));
      rows += row(t('mine_note'), esc(x.note));
      return '<div class="mat-fab"><b>' + L(x) + '</b>' + rows + '</div>';
    }).join('');
  }

  function mineReadForm() {
    var o = EDIT ? JSON.parse(JSON.stringify(mineById(EDIT) || {})) : { id: 'c' + Date.now().toString(36) };
    o.en = fv('matNEn').trim(); o.ar = fv('matNAr').trim();
    o.compEn = fv('matCompEn').trim(); o.compAr = fv('matCompAr').trim();
    o.gsm = Number(fv('matMgsm')) || 0; o.width = Number(fv('matMwidth')) || 0;
    o.shrink = Number(fv('matMshrink')) || 0;
    o.priceKg = Number(fv('matMpriceKg')) || 0; o.shirtsKg = Number(fv('matMshirtsKg')) || 0;
    o.supplier = fv('matMsupplier').trim(); o.note = fv('matMnote').trim();
    o.yarn = fv('matMyarn').trim(); o.moq = Number(fv('matMmoq')) || 0; o.lead = Number(fv('matMlead')) || 0;
    o.defect = fv('matMdefect').trim();
    var nap = fv('matMnap'); o.nap = nap === '' ? null : nap === '1';
    o.retired = !!o.retired;
    return o;
  }

  function opts(list, val, label, value) {
    return list.map(function (o) { return '<option value="' + value(o) + '"' + (String(value(o)) === String(val) ? ' selected' : '') + '>' + label(o) + '</option>'; }).join('');
  }

  function html() {
    var f = fab(S.fab), ar = lang() === 'ar';
    var h = '<div id="mat" dir="' + (ar ? 'rtl' : 'ltr') + '">';

    h += (window.TGBookPdf ? TGBookPdf.buttons('fabrics', ar ? 'ar' : 'en') : '');
    h += '<div class="mat-head"><h3 style="margin:0">' + t('title') + '</h3>' +
      '<select id="matLang" class="b" style="margin-inline-start:auto"><option value="en"' + (ar ? '' : ' selected') + '>English</option><option value="ar"' + (ar ? ' selected' : '') + '>العربية</option></select></div>';
    h += '<p class="mat-note">' + t('lead') + '</p>';

    /* the calculator */
    h += '<div class="card"><h3>' + t('calc_h') + '</h3><p class="mat-note">' + t('calc_lead') + '</p>' +
      '<div class="mat-form">' +
      '<label>' + t('fabric') + '<select id="matFab">' +
        '<optgroup label="' + t('from_book') + '">' + FAB.map(function (x) { return '<option value="' + x.id + '"' + (x.id === S.fab ? ' selected' : '') + '>' + L(x) + '</option>'; }).join('') + '</optgroup>' +
        (MINE.filter(function (x) { return !x.retired; }).length ? '<optgroup label="' + t('from_me') + '">' + MINE.filter(function (x) { return !x.retired; }).map(function (x) { return '<option value="' + x.id + '"' + (x.id === S.fab ? ' selected' : '') + '>' + L(asFab(x)) + '</option>'; }).join('') + '</optgroup>' : '') +
        '</select></label>' +
      '<label>' + t('gsm') + '<input id="matGsm" type="number" min="0" step="5" inputmode="numeric" value="' + S.gsm + '"></label>' +
      '<label>' + t('width') + '<input id="matWidth" type="number" min="0" step="1" inputmode="numeric" value="' + S.width + '"></label>' +
      '<label>' + t('cons') + '<input id="matCons" type="number" min="0" step="0.05" inputmode="decimal" value="' + S.cons + '"></label>' +
      '<label>' + t('price') + '<input id="matPrice" type="number" min="0" step="1" inputmode="decimal" value="' + S.price + '"></label>' +
      '<label>' + t('qty') + '<input id="matQty" type="number" min="0" step="1" inputmode="numeric" value="' + S.qty + '"></label>' +
      '<div class="mat-wide"><select id="matUnit"><option value="m"' + (S.unit === 'm' ? ' selected' : '') + '>' + t('per_m') + '</option><option value="kg"' + (S.unit === 'kg' ? ' selected' : '') + '>' + t('per_kg') + '</option></select></div>' +
      '<label>' + t('eff') + '<input id="matEff" type="number" min="1" max="100" step="1" inputmode="numeric" value="' + S.eff + '"></label>' +
      '</div>' +
      '<div class="mat-defs">' +
      [[t('fabric'), t('d_fab')], [t('gsm'), t('d_gsm')], [t('width'), t('width_hint')], [t('cons'), t('d_cons')], [t('price'), t('d_price')], [t('qty'), t('d_qty')], [t('eff'), t('d_eff')]].map(function (r) {
        return '<p><b>' + r[0] + '</b> ' + r[1] + '</p>';
      }).join('') + '</div></div>';

    h += '<div id="matOut">' + result() + '</div>';

    h += mineCard();

    /* how it is worked out */
    h += '<div class="card"><h3>' + t('formula_h') + '</h3><p class="mat-note" style="margin:0">' + t('formula') + '</p></div>';

    /* the weight map */
    h += '<div class="card"><h3>' + t('map_h') + '</h3><p class="mat-note">' + t('map_lead') + '</p>' +
      '<table class="tight"><tr><th>' + t('col_weight') + '</th><th>' + t('col_meaning') + '</th></tr>' +
      WEIGHTS.map(function (w) { return '<tr><td><b>' + w.w + '</b></td><td>' + L(w) + (L(w.n) ? '<br><small>' + L(w.n) + '</small>' : '') + '</td></tr>'; }).join('') +
      '</table><p class="mat-note" style="margin:10px 0 0">' + (ar
        ? 'الأثقل مش دايًما أحسن: ممكن قماش 300 جرام يبقى خشن ورديء الغزل. الجودة في الغزل (فصل 5)، والوزن اختيار ستايل.'
        : 'Heavier is not automatically better: 300 gsm can still be coarse and badly spun. The quality is in the yarn (chapter 5); the weight is a style choice.') + '</p>' +
      '<p class="mat-src">' + t('ch6') + '</p></div>';

    /* yarn + spinning */
    h += '<div class="card"><h3>' + t('yarn_h') + '</h3><p class="mat-note">' + t('yarn_lead') + '</p>' +
      '<table class="tight"><tr><th>' + t('col_yarn') + '</th><th>' + t('col_meaning') + '</th></tr>' +
      YARNS.map(function (y) { return '<tr><td><b>' + y.y + '</b></td><td>' + L(y) + '</td></tr>'; }).join('') + '</table>' +
      '<p class="mat-src">' + t('ch5') + '</p></div>';

    h += '<div class="card"><h3>' + t('spin_h') + '</h3><p class="mat-note">' + t('spin_lead') + '</p>' +
      '<table class="tight"><tr><th>' + t('col_item') + '</th><th>' + t('col_meaning') + '</th></tr>' +
      SPINS.map(function (s) { return '<tr><td><b>' + s.s + '</b></td><td>' + L(s) + '</td></tr>'; }).join('') + '</table>' +
      '<p class="mat-src">' + t('ch5') + '</p></div>';

    /* fabrics - one block each, because six columns cannot be read on a phone */
    h += '<div class="card"><h3>' + t('fab_h') + '</h3><p class="mat-note">' + t('fab_lead') + '</p>' +
      FAB.map(function (x) {
        var band = x.band && x.band[1] > 0 ? (x.band[0] + ' - ' + x.band[1] + ' ' + (ar ? 'جرام' : 'gsm')) : '-';
        return '<div class="mat-fab"><b>' + L(x) + '</b>' +
          '<div class="mat-fabrow"><span>' + t('col_src') + '</span>' + t('src_book') + '</div>' +
          '<div class="mat-fabrow"><span>' + t('col_comp') + '</span>' + L(x.comp) + '</div>' +
          '<div class="mat-fabrow"><span>' + t('col_yarn') + '</span>' + L(x.yarn) + '</div>' +
          '<div class="mat-fabrow"><span>' + t('col_weight') + '</span>' + band + '</div>' +
          '<div class="mat-fabrow"><span>' + t('col_use') + '</span>' + L(x.use) + '</div>' +
          '<div class="mat-fabrow"><span>' + t('col_test') + '</span>' + L(x.test) + '</div></div>';
      }).join('') +
      mineFabBlocks() +
      '<p class="mat-src">' + t('ch5') + ' · ' + t('ch6') + '</p></div>';

    /* what to check when the roll arrives (chapters 6 and 13) */
    h += '<div class="card"><h3>' + t('roll_h') + '</h3><p class="mat-note">' + t('roll_lead') + '</p>' +
      '<table class="tight"><tr><th>' + t('col_item') + '</th><th>' + t('col_how') + '</th></tr>' +
      ROLL.map(function (x) { return '<tr><td><b>' + L(x.h) + '</b></td><td>' + L(x) + '</td></tr>'; }).join('') +
      '</table><p class="mat-src">' + t('ch6') + ' · ' + t('ch13') + '</p></div>';

    /* what to ask the fabric supplier (chapter 10 and 13) */
    h += '<div class="card"><h3>' + t('ask_h') + '</h3><p class="mat-note">' + t('ask_lead') + '</p>' +
      '<table class="tight"><tr><th>' + t('col_q') + '</th><th>' + t('col_why') + '</th></tr>' +
      ASK.map(function (x) { return '<tr><td><b>' + L(x.q) + '</b></td><td>' + L(x) + '</td></tr>'; }).join('') +
      '</table><p class="mat-src">' + t('ch10') + ' · ' + t('ch13') + '</p></div>';

    /* blends */
    h += '<div class="card"><h3>' + t('blend_h') + '</h3><p class="mat-note">' + t('blend_lead') + '</p>' +
      '<table class="tight"><tr><th>' + t('col_item') + '</th><th>' + t('col_meaning') + '</th></tr>' +
      BLENDS.map(function (b) { return '<tr><td><b>' + L(b.b) + '</b></td><td>' + L(b) + '</td></tr>'; }).join('') + '</table>' +
      '<p class="mat-src">' + t('ch5') + '</p></div>';

    /* finishing */
    h += '<div class="card"><h3>' + t('fin_h') + '</h3><p class="mat-note">' + t('fin_lead') + '</p>' +
      '<table class="tight"><tr><th>' + t('col_finish') + '</th><th>' + t('col_meaning') + '</th></tr>' +
      FINS.map(function (x) { return '<tr><td><b>' + L(x.f) + '</b></td><td>' + L(x) + '</td></tr>'; }).join('') + '</table>' +
      '<p class="mat-src">' + t('ch6') + '</p></div>';

    /* tests */
    h += '<div class="card"><h3>' + t('test_h') + '</h3><p class="mat-note">' + t('test_lead') + '</p>' +
      TESTS.map(function (x) { return '<div class="mat-test"><b>' + L(x.h) + '</b><br>' + L(x) + '</div>'; }).join('') +
      '<p class="mat-src">' + t('ch6') + ' · ' + t('ch15') + '</p></div>';

    /* trims */
    h += '<div class="card"><h3>' + t('trim_h') + '</h3><p class="mat-note">' + t('trim_lead') + '</p>' +
      '<table class="tight"><tr><th>' + t('col_trim') + '</th><th>' + t('col_demand') + '</th></tr>' +
      TRIMS.map(function (x) { return '<tr><td><b>' + L(x.tr) + '</b></td><td>' + L(x.d) + '</td></tr>'; }).join('') + '</table>' +
      '<p class="mat-src">' + t('ch7') + '</p></div>';

    h += '</div>';
    return h;
  }

  function css() {
    if (document.getElementById('matCss')) return;
    var st = document.createElement('style');
    st.id = 'matCss';
    st.textContent =
      '#mat .mat-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 6px}' +
      '#mat .mat-note{font-size:12px;opacity:.78;margin:6px 0 12px}' +
      '#mat .mat-defs{margin:12px 0 0;border-top:1px solid var(--line);padding-top:8px}' +
      '#mat .mat-defs p{font-size:12px;opacity:.75;margin:0 0 6px;line-height:1.4}' +
      '#mat .mat-defs b{opacity:1}' +
      '#mat .mat-src{font-size:11px;opacity:.6;margin:10px 0 0}' +
      '#mat .mat-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}' +
      '#mat .mat-form label{display:grid;grid-template-rows:1fr auto;align-items:end;gap:4px;font-size:12px;opacity:.85;height:100%}' +
      '#mat .mat-form input,#mat .mat-form select{margin:0;width:100%;height:34px;box-sizing:border-box}' +
      '#mat .mat-wide{grid-column:1/-1}' +
      '#mat .mat-wide select{width:100%;height:34px;box-sizing:border-box}' +
      '#mat .mat-krow{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:12px}' +
      '#mat .mat-kpi{display:flex;flex-direction:column;justify-content:flex-end}' +
      '#mat .mat-kpi h3{font-size:12px;opacity:.75;margin:0 0 4px;font-family:system-ui,sans-serif;font-weight:600;min-height:2.6em}' +
      '#mat .mat-big{font:600 22px Georgia,serif;line-height:1.15}' +
      '#mat .mat-kpi small{font-size:11px;opacity:.7}' +
      '#mat .mat-warn{border-color:#b8892f}' +
      '#mat .mat-warn ul{margin:0;padding-inline-start:18px}' +
      '#mat .mat-warn li{margin:0 0 6px;font-size:13px}' +
      '#mat .mat-good{font-size:13px}' +
      '#mat .mat-sentence{width:100%;padding:9px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);font:inherit;resize:vertical}' +
      '#mat .mat-fab{font-size:13px;margin:0 0 12px;padding-bottom:12px;border-bottom:1px solid var(--line)}' +
      '#mat .mat-fab:last-of-type{border-bottom:0;padding-bottom:0;margin-bottom:0}' +
      '#mat .mat-fabrow{display:grid;grid-template-columns:84px 1fr;gap:6px;margin-top:3px;font-size:12.5px}' +
      '#mat .mat-fabrow span{opacity:.62}' +
      '#mat .mat-test{font-size:13px;margin:0 0 10px;padding-bottom:10px;border-bottom:1px solid var(--line)}' +
      '#mat .mat-test:last-of-type{border-bottom:0;padding-bottom:0}' +
      '#mat[dir=rtl] table th,#mat[dir=rtl] table td{text-align:right}' +
      '@media(max-width:560px){#mat .mat-krow{grid-template-columns:repeat(2,1fr)}#mat .mat-big{font-size:19px}#mat .mat-form{grid-template-columns:repeat(2,1fr)}}';
    document.head.appendChild(st);
  }

  function paint() {
    var out = document.getElementById('matOut');
    if (out) out.innerHTML = result();
  }

  function read() {
    var g = function (id) { var el = document.getElementById(id); return el ? el.value : null; };
    if (g('matGsm') != null) S.gsm = Number(g('matGsm')) || 0;
    if (g('matWidth') != null) S.width = Number(g('matWidth')) || 0;
    if (g('matCons') != null) S.cons = Number(g('matCons')) || 0;
    if (g('matPrice') != null) S.price = Number(g('matPrice')) || 0;
    if (g('matUnit')) S.unit = g('matUnit') === 'kg' ? 'kg' : 'm';
    if (g('matQty') != null) S.qty = Math.max(0, Math.round(Number(g('matQty')) || 0));
    if (g('matEff') != null) S.eff = Math.min(100, Math.max(1, Number(g('matEff')) || 85));
    if (g('matFab')) S.fab = g('matFab');
  }

  function wire() {
    var root = document.getElementById('mat');
    if (!root || root.dataset.wired) return;
    root.dataset.wired = '1';
    root.addEventListener('click', async function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-mat]') : null;
      if (!b) return;
      e.preventDefault();
      var p = String(b.getAttribute('data-mat')).split('|'), act = p[0];
      if (act === 'save') {
        var o = mineReadForm();
        if (!o.en && !o.ar) { alert(t('mine_need_name')); return; }
        if (EDIT) { for (var i = 0; i < MINE.length; i++) if (MINE[i].id === EDIT) MINE[i] = o; EDIT = null; }
        else MINE.push(o);
        await mineSave();
        var r0 = document.getElementById('mat'); if (r0) { r0.outerHTML = html(); wire(); }
        return;
      }
      if (act === 'cancel') { EDIT = null; var r1 = document.getElementById('mat'); if (r1) { r1.outerHTML = html(); wire(); } return; }
      if (act === 'edit') { EDIT = p[1]; var r2 = document.getElementById('mat'); if (r2) { r2.outerHTML = html(); wire(); var f = document.getElementById('matNEn'); if (f) f.scrollIntoView({ block: 'center' }); } return; }
      if (act === 'retire' || act === 'restore') {
        var m = mineById(p[1]); if (!m) return;
        m.retired = act === 'retire';
        if (m.retired && S.fab === m.id) S.fab = 'jersey';
        await mineSave();
        var r3 = document.getElementById('mat'); if (r3) { r3.outerHTML = html(); wire(); }
        return;
      }
    });
    root.addEventListener('input', function (e) {
      if (!e.target || !e.target.id || e.target.id === 'matLang' || e.target.id === 'matFab') return;
      if (e.target.id.indexOf('mat') !== 0) return;
      read(); save(); paint();
    });
    root.addEventListener('change', function (e) {
      var el = e.target; if (!el || !el.id) return;
      if (el.id === 'matLang') {
        try { localStorage.setItem(LK, el.value); } catch (err) { }
        var r = document.getElementById('mat'); if (r) { r.outerHTML = html(); wire(); }
        return;
      }
      if (el.id === 'matFab') {
        S.fab = el.value;
        var f = fab(S.fab), g = document.getElementById('matGsm'), w = document.getElementById('matWidth'), pr = document.getElementById('matPrice'), un = document.getElementById('matUnit');
        if (g && f.gsm) g.value = f.gsm;
        if (f.mine) {
          if (w && f.width) w.value = f.width;
          if (pr && f.priceKg) pr.value = f.priceKg;
          if (un && f.priceKg) un.value = 'kg';
        }
        read(); save(); paint(); return;
      }
      if (el.id.indexOf('mat') === 0) { read(); save(); paint(); }
    });
  }

  /* what the PDF needs: the numbers on the tab and the book's own tables, nothing new */
  function pdfData() {
    var c = calc();
    return { S: JSON.parse(JSON.stringify(S)), c: c, warns: warnings(c), sentence: sentence(), fab: fab(S.fab),
      FAB: FAB, MINE: MINE.map(asFab), ROLL: ROLL, ASK: ASK, WEIGHTS: WEIGHTS, YARNS: YARNS, SPINS: SPINS, BLENDS: BLENDS, FINS: FINS, TESTS: TESTS, TRIMS: TRIMS };
  }
  /* the names a pattern maker can pick from: the book's and his own */
  function fabricNames() { return allFab().filter(function (x) { return !x.retired; }).map(function (x) { return L(x); }); }
  return { render: async function () { css(); if (!mineLoaded) await mineLoad(); return html(); }, wire: wire, pdfData: pdfData, fabricNames: fabricNames, allFab: allFab, reload: async function () { mineLoaded = false; await mineLoad(); } };
})();
