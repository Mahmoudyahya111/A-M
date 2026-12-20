/* TELEGANT - the "Tools and rescue" tab in admin.html.
   Built from Mahmoud's book (براند ملابس لا يخسر, Mohamed El-Sheat):
   - chapter 9 (جدول المقاسات والتدريج): the tech pack, its five pages, the tool ladder
     (Excel / Sheets -> Illustrator -> Techpacker / CLO3D), the file's four versions, the
     pre-send checklist, the logo rule and the Pantone rule.
   - chapter 16 (سيناريوهات الكوارث والإنقاذ): the cleaning gun, the dry cleaning spray,
     invisible mending, the cover-up, the fox tactic with the partial withdrawal, the
     unannounced visit, splitting the order, the woven label count and the pattern puzzle.
   Every step carries three lines: what to do next, what to check, and what goes wrong if it is
   skipped. A line the book does not support starts with "Not from the book". It writes nothing:
   it is a page to read before the file is sent and when the goods arrive wrong. */
window.TGTools = (function () {
  'use strict';

  var OVR = null;   /* the PDF and Excel exports ask for one language, whatever the admin is set to */
  function lang() { if (OVR === 'ar' || OVR === 'en') return OVR; try { var l = localStorage.getItem('tg_adm_lang'); if (l === 'ar' || l === 'en') return l; } catch (e) { } return 'en'; }
  function L(a) { return a ? (lang() === 'ar' ? a[1] : a[0]) : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var UI = {
    en: {
      title: 'Tools and fixes for the factory file',
      lead: 'Everything on this page comes from your book: chapter 9 for the factory file and the checklist, chapter 16 for the rescue tools and the factory tactics. Every step says what to do next, what to check, and what goes wrong if you skip it. Where the book is silent, the line says so.',
      next: 'Do next', check: 'Check', skip: 'If you skip it',
      when: 'When the next level is worth paying for',
      where: 'Where it stands in your admin',
      src: 'Source',
      jump: 'Jump to',
      nb: 'Not from the book:'
    },
    ar: {
      title: 'أدوات وإصلاحات ملف المصنع',
      lead: 'كل حاجة في الصفحة دي من كتابك: فصل 9 لملف المصنع وقائمة المراجعة، وفصل 16 لأدوات الإنقاذ وتكتيكات المصنع. كل خطوة بتقول تعمل إيه بعدها، وتراجع إيه، وإيه اللي بيبوظ لو فوّتتها. وأي سطر الكتاب ساكت عنه مكتوب عليه.',
      next: 'الخطوة اللي بعدها', check: 'راجع', skip: 'لو فوّتتها',
      when: 'امتى يستاهل تدفع للمستوى اللي بعده',
      where: 'مكانها في الأدمن دلوقتي',
      src: 'المصدر',
      jump: 'روح على',
      nb: 'مش من الكتاب:'
    }
  };
  function u(k) { return UI[lang()][k] || ''; }

  var SECS = [
    {
      id: 'ladder',
      h: ['Which file to send: the three levels', 'تبعته إزاي: المستويات الثلاثة للملف'],
      lead: ['The book gives three levels for the factory file and starts you at the cheapest. Its own words: you are not obliged to buy programs that cost thousands of dollars. What decides is what the factory can open and what you can already draw.',
        'الكتاب بيدّي ثلاث مستويات لملف المصنع وبيبدأك من الأرخص. كلامه: مش مضطر تشتري برامج بآلاف الدولارات. اللي بيحدد هو المصنع بيفتح إيه وانت بتعرف ترسم إيه.'],
      src: ['chapter 9, the tech pack tools (pages 46-47)', 'فصل 9، أدوات ملف التصنيع (صفحة 46-47)'],
      items: [
        {
          n: '1', t: ['Excel or Sheets', 'إكسل أو شيتس'],
          d: ['A sheet for every page of the file, with the photos and the drawings dropped inside the cells. 90% of factories accept an Excel file, and the book calls it the cheapest and the easiest to correct.',
            'شيت لكل صفحة في الملف، والصور والرسومات جوّه الخلايا. 90% من المصانع بتقبل ملف إكسل، والكتاب بيسميه الأوفر والأسهل في التعديل.'],
          nx: ['Book: one sheet for each page, and the pictures inside the cells, not as separate files beside it.',
            'الكتاب: شيت لكل صفحة، والصور جوّه الخلايا، مش ملفات منفصلة جنبه.'],
          ck: ['Not from the book: open the file on a phone before you send it. A cell the factory cannot read on its phone is a cell it will guess.',
            'مش من الكتاب: افتح الملف على الموبايل قبل ما تبعته. الخانة اللي المصنع مش هيقراها على تليفونه هي خانة هيخمّنها.'],
          sk: ['Chapter 9: without the file the factory guesses, and when the factory guesses you lose the money.',
            'فصل 9: من غير الملف المصنع بيخمّن، ولما المصنع يخمّن انت اللي بتخسر الفلوس.'],
          wn: ['Not from the book: this level is enough to send the first order. 90% of factories accept it, so nothing above it is needed to be understood.',
            'مش من الكتاب: المستوى ده كفاية لتبعت أول طلبية. 90% من المصانع بتقبله، يعني مفيش حاجة فوقه محتاجة عشان المصنع يفهمك.']
        },
        {
          n: '2', t: ['Illustrator flat sketch', 'رسمة فلات على إليستريتور'],
          d: ['If you can design, this is the middle level: draw the flat sketch in Illustrator and put it in a PDF. Page 1 of the file is that drawing, flat, front and back, in black and white, with an arrow and a note on every detail.',
            'لو بتعرف تصمّم، ده المستوى المتوسط: ارسم الفلات سكتش على إليستريتور وحطّه في PDF. صفحة 1 في الملف هي الرسمة دي، مسطّحة، أمام وخلف، أبيض وأسود، وسهم وملاحظة على كل تفصيلة.'],
          nx: ['Book: the front and the back only, no model and no pose. The book calls this an engineering drawing, not a fashion sketch.',
            'الكتاب: الأمام والخلف بس، من غير موديل ولا حركة. الكتاب بيسميها رسمة هندسية مش رسمة فاشون.'],
          ck: ['Book: every detail carries its arrow and its note - pocket, collar, side slit, print or embroidery.',
            'الكتاب: كل تفصيلة عليها سهمها وملاحظتها - الجيب، الياقة، الفتحة الجانبية، الطبعة أو التطريز.'],
          sk: ['Not from the book: a drawing with no arrows leaves the detail to the factory\'s taste.',
            'مش من الكتاب: رسمة من غير أسهم بتسيب التفصيلة لذوق المصنع.'],
          wn: ['Not from the book: the book\'s only condition for this level is that you can design. If you cannot draw the sketch yourself, paying for it buys nothing; the Excel sheet still carries the sizes and the materials.',
            'مش من الكتاب: شرط الكتاب الوحيد للمستوى ده إنك بتعرف تصمّم. لو مش هتقدر ترسمها بنفسك، الدفع مش بيجيب حاجة؛ شيت الإكسل لسه شايل المقاسات والخامات.']
        },
        {
          n: '3', t: ['Techpacker or CLO3D', 'تيك باكر أو CLO3D'],
          d: ['Online platforms that build the file by drag and drop, for a monthly subscription. The book puts this at the top and says no more than that about it.',
            'منصات أونلاين بتبني الملف بالسحب والإفلات، باشتراك شهري. الكتاب بيحطها في الأعلى ومبيقلكش أكتر من كده عنها.'],
          nx: ['Book: this is the professional level, and it is a paid monthly subscription.',
            'الكتاب: ده المستوى المحترف، واشتراك شهري مدفوع.'],
          ck: ['Not from the book: before paying, check that what it produces can be exported as a PDF, because the PDF is what the factory is sent.',
            'مش من الكتاب: قبل ما تدفع، اتأكد إن اللي بتطلعه بيتصدّر PDF، لأن الـ PDF هو اللي بيتبعت للمصنع.'],
          sk: ['Not from the book: paying for this level while the Excel sheet is still half empty changes nothing. The file is the work, not the tool.',
            'مش من الكتاب: تدفع للمستوى ده وشيت الإكسل لسه نصه فاضي مش بيغيّر حاجة. الملف هو الشغل، مش الأداة.'],
          wn: ['The book stops here: you are not obliged to buy programs that cost thousands of dollars.',
            'الكتاب بيقف هنا: مش مضطر تشتري برامج بآلاف الدولارات.']
        }
      ]
    },
    {
      id: 'life',
      h: ['The file is alive: four versions', 'الملف كائن حي: أربع نسخ'],
      lead: ['The book calls the file a living thing, not a fixed document: version 1 goes to the factory, the sample comes back, the comments go into the file, version 2 is worked on, and the final file is signed by both sides before mass production.',
        'الكتاب بيسمي الملف كائن حي مش وثيقة ثابتة: النسخة 1 تروح للمصنع، العينة ترجع، التعليقات تدخل الملف، النسخة 2 المصنع يشتغل عليها، والملف النهائي يتوقّع من الطرفين قبل الإنتاج الكمي.'],
      src: ['chapter 9, the file\'s life (page 47)', 'فصل 9، دورة حياة الملف (صفحة 47)'],
      items: [
        {
          n: '1', t: ['V1 to the factory', 'النسخة 1 للمصنع'],
          d: ['The first version is what the factory works from to make the proto sample.', 'النسخة الأولى هي اللي المصنع بيشتغل منها عشان يعمل العينة الأولى.'],
          nx: ['Not from the book: send the whole file, not only the drawing. The size table and the materials list are what the sample gets judged on.',
            'مش من الكتاب: ابعت الملف كله مش الرسمة بس. جدول المقاسات وقائمة الخامات هما اللي العينة بتتحاكم عليهم.'],
          ck: ['Not from the book: put the version number and the date in the file name, so the factory and you are looking at the same page.',
            'مش من الكتاب: حط رقم النسخة والتاريخ في اسم الملف، عشان المصنع وانت تبصّوا على نفس الصفحة.'],
          sk: ['Not from the book: a sample made from half a file is measured against nothing, and the argument is yours to lose.',
            'مش من الكتاب: عينة اتعملت من نص ملف بتتقاس على ولا حاجة، والخناقة بتخسرها انت.']
        },
        {
          n: '2', t: ['Fit comments', 'تعليقات القياس'],
          d: ['When the sample arrives you write the correction into the file itself. The book\'s example: "correction: shorten the sleeve 2 cm".',
            'لما العينة توصل بتكتب التعديل جوّه الملف نفسه. مثال الكتاب: "تعديل: تقصير الكم 2 سم".'],
          nx: ['Not from the book: write it as a number and a direction. "The sleeve feels long" cannot be made twice the same way.',
            'مش من الكتاب: اكتبها رقم واتجاه. "الكم حاسه طويل" مش هتتنفذ مرتين بنفس الشكل.'],
          ck: ['Book: the comments go in the file, so the next sample is made from the correction and not from memory.',
            'الكتاب: التعليقات بتدخل الملف، عشان العينة اللي بعدها تتعمل من التعديل مش من الذاكرة.'],
          sk: ['Not from the book: a correction said on the phone is the correction the factory remembers differently.',
            'مش من الكتاب: تعديل في التليفون، المصنع هيفتكره بشكل تاني.']
        },
        {
          n: '3', t: ['V2', 'النسخة 2'],
          d: ['The factory works on the second version, with the comments inside it.', 'المصنع بيشتغل على النسخة الثانية، والتعليقات جوّاها.'],
          nx: ['Book: the second sample is checked against the file that now carries the corrections.', 'الكتاب: العينة الثانية بتتراجع على الملف اللي بقى فيه التعديلات.'],
          ck: ['Not from the book: check that the factory corrected the file too, not the sample only.', 'مش من الكتاب: اتأكد إن المصنع عدّل الملف كمان، مش العينة بس.'],
          sk: ['Not from the book: if the file is not updated, the next sample comes back with the same fault.', 'مش من الكتاب: لو الملف ماتعدلش، العينة اللي بعدها ترجع بنفس العيب.']
        },
        {
          n: '4', t: ['The final file, signed', 'الملف النهائي الموقّع'],
          d: ['The approved version both sides sign before mass production.', 'النسخة المعتمدة اللي الطرفين بيوقّعوها قبل الإنتاج الكمي.'],
          nx: ['Book: sign the final file before the bulk order and keep a copy.', 'الكتاب: وقّع الملف النهائي قبل الطلبية الكبيرة واحتفظ بنسخة.'],
          ck: ['Not from the book: the signed file is what the golden sample on the Factory and receiving tab is measured against.', 'مش من الكتاب: الملف الموقّع هو اللي العينة الذهبية في تاب المصانع والاستلام بتتقاس عليه.'],
          sk: ['Chapter 9: if the factory goes against the file it remakes at its own cost. If there is no file, the mistake is yours.',
            'فصل 9: لو المصنع خالف الملف بيعيد التصنيع على حسابه. لو مفيش ملف، الغلط غلطك.']
        }
      ]
    }
  ];
  SECS.push({
    id: 'rescue',
    h: ['If the goods arrive damaged', 'لو البضاعة وصلت فيها عيب'],
    lead: ['The book\'s survival kit for the pieces you were about to write off: the oil spots ordinary washing will not take out, the needle holes, and the four ways it gives to save the piece instead of burning it.',
      'عدة النجاة في الكتاب للقطع اللي كنت هتشطبها: نقط الزيت اللي الغسيل العادي مش بيشيلها، وثقوب الإبرة، والأربع طرق اللي بيديها عشان تنقذ القطعة بدل ما تحرقها.'],
    src: ['chapter 16, scenarios 3 and 4 (pages 75-76)', 'فصل 16، السيناريو الثالث والرابع (صفحة 75-76)'],
    items: [
      {
        n: '1', t: ['The cleaning gun', 'مسدس الآتش'],
        d: ['A device like a drill that sprays a chemical (trichloroethylene or a newer substitute) at high pressure. You put the nozzle behind the stain and press: the chemical breaks the oil and blows it into the air.',
          'جهاز شبه الدريل بيرش مادة كيميائية (ترايكلورو إيثيلين أو بدائل أحدث) بضغط عالي. بتحط فوهة المسدس ورا البقعة وتضغط: المادة بتفتّت الزيت وتطيّره في الهوا.'],
        nx: ['Book: the nozzle goes behind the stain, not on top of it.', 'الكتاب: الفوهة ورا البقعة، مش عليها.'],
        ck: ['Book\'s warning: very good ventilation, and a white cloth behind the piece to absorb the oil it pushes out.',
          'تحذير الكتاب: تهوية كويسة جداً، وقماشة بيضا ورا القطعة تمتص الزيت اللي بيتطرد.'],
        sk: ['Chapter 16: ordinary washing does not remove these spots; without the gun the piece is a loss.',
          'فصل 16: الغسيل العادي مش بيشيل البقع دي؛ من غير المسدس القطعة خسارة.']
      },
      {
        n: '2', t: ['The dry cleaning spray', 'سبري التنظيف الجاف'],
        d: ['A spray can: you spray it on the stain, it turns into a white powder that absorbs the oil, then you brush it off. The book calls it excellent for light stains.',
          'عبوة رش: بترشها على البقعة، بتتحول لبودرة بيضا بتمتص الزيت، وبعدها بتنفضها بفرشاة. الكتاب بيقولها ممتازة للبقع الخفيفة.'],
        nx: ['Book: spray, let it turn to powder, then brush.', 'الكتاب: رش، سيبه يتحول بودرة، وبعدين افرش.'],
        ck: ['Not from the book: try it on the inside hem first when the shirt is white.', 'مش من الكتاب: جرّبها على الحافة من جوه الأول لما القميص أبيض.'],
        sk: ['Not from the book: on a heavy stain it spreads the oil instead of taking it out.', 'مش من الكتاب: في البقعة التقيلة بتفرّش الزيت بدل ما تشيله.']
      },
      {
        n: '3', t: ['Invisible mending', 'الرفا'],
        d: ['A workshop that does mending pulls a thread out of the same fabric and weaves the hole by hand. 10 to 20 EGP a piece, against a shirt that sells for 300.',
          'ورشة متخصصة في الرفا بتسحب خيط من نفس القماش وتنسج مكان الخرم بإيدها. من 10 لـ20 جنيه للقطعة، في مقابل قميص بيتباع بـ300.'],
        nx: ['Book: look for a workshop that specialises in mending, not a tailor.', 'الكتاب: دوّر على ورشة متخصصة في الرفا، مش ترزي.'],
        ck: ['Not from the book: ask for a thread pulled from the same fabric, and look at the repair in daylight before you pay.',
          'مش من الكتاب: اطلب خيط مسحوب من نفس القماش، واتفرج على الرفا في نور النهار قبل ما تدفع.'],
        sk: ['Chapter 16: a piece with needle holes is not first grade, and throwing it away is a straight loss.',
          'فصل 16: القطعة اللي فيها ثقوب إبرة مش فرز أول، ورميها خسارة مباشرة.']
      },
      {
        n: '4', t: ['The cover-up: embroidery or heat transfer', 'التغطية: تطريز أو طبعة حرارية'],
        d: ['If the hole is in a good place, the chest or the sleeve, put a small embroidery (an icon) or a small heat-transfer logo over it. The book: the disaster becomes a new design.',
          'لو الخرم في مكان مناسب، الصدر أو الكم، اعمل تطريز صغير (أيقونة) أو اطبع لوجو صغير حراري فوقه. الكتاب: الكارثة تتحول لتصميم جديد.'],
        nx: ['Book: only on the chest or the sleeve, where a logo belongs.', 'الكتاب: على الصدر أو الكم بس، حيث اللوجو مسموح.'],
        ck: ['Not from the book: check the hole is fully covered with two or three millimetres to spare, so it does not show at the edge.',
          'مش من الكتاب: اتأكد إن الخرم متغطي بالكامل وفاضل 2-3 مم، عشان مايبانش على الحرف.'],
        sk: ['Not from the book: a cover that is too small shows the hole again at the first wash.', 'مش من الكتاب: التغطية الصغيرة بتبيّن الخرم تاني عند أول غسلة.']
      }
    ]
  });

  SECS.push({
    id: 'tactics',
    h: ['When the factory plays you', 'لما المصنع يلعبها عليك'],
    lead: ['Chapter 16\'s three traps: the price rise at the door once your goods are finished, the night shift that copies you, and the work quietly sent to another workshop. Each one has the book\'s move and its warning.',
      'تلات مصايد من فصل 16: زيادة السعر على الباب بعد ما بضاعتك تخلص، والوردية الليلية اللي بتقلدك، والشغل اللي بيتحوّل في السر لورشة تانية. كل واحدة ليها حركة الكتاب وتحذيره.'],
    src: ['chapter 16, scenarios 1, 2 and 5 (pages 73-76)', 'فصل 16، السيناريو الأول والتاني والخامس (صفحة 73-76)'],
    items: [
      {
        n: '1', t: ['The hostage price rise: do not argue on the phone', 'ابتزاز السعر: ماتتخانقش في التليفون'],
        d: ['The goods are finished, the season has started, and the owner calls: the materials went up and the electricity went up, he needs 20% more or the goods do not leave. The book calls this the hostage situation.',
          'البضاعة خلصت والموسم بدأ، وصاحب المصنع بيتصل: الخامات غليت والكهربا غليت، عايز 20% زيادة وإلا البضاعة مش هتخرج. الكتاب بيسميها عملية الاختطاف.'],
        nx: ['Book: containment. Do not argue on the phone; go to the factory at once, with a cold smile.',
          'الكتاب: الاحتواء. ماتتخانقش في التليفون؛ روح للمصنع فوراً بابتسامة باردة.'],
        ck: ['Not from the book: go in person, so the price is said to your face and not down a phone line.',
          'مش من الكتاب: روح بنفسك، عشان السعر يتقال في وشك مش في التليفون.'],
        sk: ['Not from the book: a phone argument leaves you with a finished order you cannot move and no meeting.',
          'مش من الكتاب: خناقة التليفون بتسيبك بطلبية جاهزة مش قادر تحركها ومن غير قعدة.']
      },
      {
        n: '2', t: ['The partial withdrawal', 'القطمة: تسحب جزء'],
        d: ['Tell him: I appreciate your circumstances, but my liquidity right now covers only getting 30% of the work out, to sell it and pay you. Your aim is the best sellers out of the factory door at any price, so selling starts.',
          'قوله: أنا مقدّر ظروفك، لكن السيولة معايا دلوقتي تكفي بس إني أخرج 30% من الشغل، أبيعهم وأسدّدك. هدفك إن أكتر الموديلات مبيعاً تخرج من باب المصنع بأي ثمن، عشان البيع يبدأ.'],
        nx: ['Book: name the percentage you can pay now and take the best sellers first.', 'الكتاب: حدد النسبة اللي تقدر تدفعها دلوقتي وخد الأكثر مبيعاً الأول.'],
        ck: ['Not from the book: take the best sellers, not the easiest pieces to hand.', 'مش من الكتاب: خد الأكثر مبيعاً، مش أسهل قطع في الإيد.'],
        sk: ['Chapter 16: with nothing out of the door you have no sales and no leverage either.',
          'فصل 16: من غير ما حاجة تخرج من الباب، مفيش بيع ومفيش ورقة ضغط كمان.']
      },
      {
        n: '3', t: ['The legal leverage', 'ورقة العقد'],
        d: ['Once part of the goods is out, wave the contract (chapter 11) and its penalty clause: the increase you are asking for will be eaten by the late penalty written here. Do you want to settle by paper and pen? The book says he usually backs down, because he knows he loses legally.',
          'أول ما جزء من البضاعة يخرج، لوّح بالعقد (فصل 11) وشرطه الجزائي: الزيادة اللي بتطلبها غرامة التأخير المكتوبة هنا هتاكلها. تحب نتحاسب بالورقة والقلم؟ الكتاب بيقول إنه غالباً بيتراجع، لأنه عارف إنه خاسر قانوناً.'],
        nx: ['Book: wave the contract after part of the goods is out, not before.', 'الكتاب: لوّح بالعقد بعد ما جزء يخرج، مش قبله.'],
        ck: ['Not from the book: the contract\'s late penalty is the one on the Factory and receiving tab (chapter 11), so check the number before you quote it.',
          'مش من الكتاب: غرامة التأخير هي اللي في تاب المصانع والاستلام (فصل 11)، فشوف الرقم قبل ما تقوله.'],
        sk: ['Not from the book: a threat with no number behind it is a threat he will test.', 'مش من الكتاب: تهديد من غير رقم وراه تهديد هيجربه.']
      },
      {
        n: '4', t: ['Split a big order across two factories', 'قسّم الطلبية الكبيرة على مصنعين'],
        d: ['The book\'s lesson from the same scenario: do not put all the eggs in one basket. If the order is big, split it across two factories; if one stops, the other keeps working.',
          'درس الكتاب من نفس السيناريو: ماتحطش كل البيض في سلة واحدة. لو الطلبية كبيرة، وزّعها على مصنعين؛ لو واحد وقف، التاني بيكمل.'],
        nx: ['Book: split the order across two factories before the season, not after a problem.',
          'الكتاب: قسّم الطلبية على مصنعين قبل الموسم، مش بعد ما تحصل مشكلة.'],
        ck: ['Not from the book: give each factory the same signed file and the same golden sample, so the two runs match.',
          'مش من الكتاب: ادّي كل مصنع نفس الملف الموقّع ونفس العينة الذهبية، عشان الشغلتين يتطابقوا.'],
        sk: ['Chapter 16: one factory stopping takes the whole season with it.', 'فصل 16: مصنع واحد يقف، ياخد الموسم كله معاه.']
      },
      {
        n: '5', t: ['The unannounced visit', 'الزيارة المفاجئة'],
        d: ['During production, go to the factory suddenly: "I was nearby, so I thought I would drink coffee with you." Ask to enter the hall, and look for your fabric and your colour on the machines. If it is not there and he says "we cut ours yesterday", the book calls that a famous lie; ask to see the pieces at once.',
          'وانت في الإنتاج، روح للمصنع فجأة: "كنت قريب فقلت أشرب معاك القهوة". اطلب تدخل الصالة، ودوّر على قماشك ولونك على الماكينات. لو مش موجود وقال "أصلنا شطبنا امبارح"، الكتاب بيسميها كذبة مشهورة؛ اطلب تشوف القطع فوراً.'],
        nx: ['Book: if he stumbles, your fabric is in another workshop. Threaten to cancel and pull the fabric out of that workshop at once, or deduct 50% of the making price.',
          'الكتاب: لو تلعّم، يبقى قماشك في ورشة تانية. هدده بفسخ العقد وسحب القماش من الورشة فوراً، أو خصم 50% من المصنعية.'],
        ck: ['Book: your fabric and your colour, on his machines.', 'الكتاب: قماشك ولونك، على ماكيناته.'],
        sk: ['Chapter 16: otherwise you learn the quality is not his factory\'s quality when the boxes arrive.',
          'فصل 16: غير كده بتعرف إن الجودة مش جودة مصنعه لما الكراتين توصل.']
      },
      {
        n: '6', t: ['The woven label count: 1,050 for 1,000', 'عدد التيكت المنسوج: 1050 لـ1000'],
        d: ['The factory can buy fabric, but it cannot forge your woven label. The rule: do not send 5,000 labels for 1,000 pieces. Send 1,050, fifty for waste, and ask for the empties back.',
          'المصنع يقدر يشتري قماش، لكنه مش هيقدر يزوّر التيكت المنسوج بتاعك. القاعدة: ماتبعتش 5000 تيكت وأنت بتعمل 1000 قطعة. ابعت 1050 بس، خمسين للهالك، واطلب استلام الفوارغ.'],
        nx: ['Book: ask for the leftover and the damaged labels back with the delivery.',
          'الكتاب: اطلب استلام التيكت الفاضل والتالف مع التسليم.'],
        ck: ['Not from the book: count the labels that come back against the pieces delivered.', 'مش من الكتاب: عُدّ التيكت اللي رجع مقابل القطع اللي استلمتها.'],
        sk: ['Book: with no label he cannot sell the piece under your name.', 'الكتاب: من غير تيكت مايقدرش يبيع القطعة باسمك.']
      },
      {
        n: '7', t: ['The pattern puzzle', 'لغز الباترون'],
        d: ['Put one complex detail in the design: a particular embroidery, or a hidden pocket. Copiers, the factory itself included, tend to simplify and will drop it to cut the cost.',
          'حط في التصميم تفصيلة معقدة: تطريز معين، أو جيب مخفي. المقلدين، وحتى المصنع نفسه، بيميلوا للتبسيط وهيشيلوا التفصيلة عشان يقللوا التكلفة.'],
        nx: ['Not from the book: pick a detail the factory can make without slowing the line, so it does not come back as a price increase.',
          'مش من الكتاب: اختار تفصيلة المصنع يقدر يعملها من غير ما يبطّأ الخط، عشان ماترجعش كزيادة سعر.'],
        ck: ['Book: the detail is what shows your customers which piece is yours: the original has the pocket, the copy does not.',
          'الكتاب: التفصيلة هي اللي بتفرّق لعملائك القطعة الأصلية: الأصل فيه الجيب، والتقليد مفيهوش.'],
        sk: ['Not from the book: without it the copy and yours look the same on a phone screen.',
          'مش من الكتاب: من غيرها التقليد وبتاعك شبه بعض على شاشة الموبايل.']
      }
    ]
  });

  SECS.push({
    id: 'checklist',
    h: ['Before you press send: the checklist', 'قبل ما تدوس إرسال: قائمة المراجعة'],
    lead: ['The book\'s own pre-send checklist, plus the two rules on page 5 that the checklist leaves out: the logo\'s place and size, and the Pantone codes. Each line says where it stands in your admin today, so nothing is done twice.',
      'قائمة المراجعة اللي في الكتاب، ومعاها القاعدتين اللي في صفحة 5 واللي القائمة مش ذاكراها: مكان وحجم اللوجو، وأكواد البانتون. وكل سطر بيقول مكانه في الأدمن دلوقتي، عشان مفيش حاجة تتعمل مرتين.'],
    src: ['chapter 9, the pre-send checklist (page 48) and page 5 of the file (page 47)', 'فصل 9، قائمة المراجعة قبل الإرسال (صفحة 48) وصفحة 5 من الملف (صفحة 47)'],
    items: [
      {
        n: '1', t: ['Technical drawing, front and back', 'الرسم التقني، أمام وخلف'],
        d: ['Page 1 of the file: the piece flat, front and back, in black and white so the stitching lines read, with an arrow and a note on every detail. The book is explicit that this is not a fashion sketch.',
          'صفحة 1 في الملف: القطعة مسطّحة، أمام وخلف، أبيض وأسود عشان خطوط الخياطة تبان، وسهم وملاحظة على كل تفصيلة. والكتاب واضح إنها مش رسمة فاشون.'],
        wh: ['The Pattern maker\'s PDF prints the front and back pieces with their measurements and the construction notes. That is the pattern; a flat sketch of the finished shirt with an arrow on every detail is not on any tab yet, and it is the Illustrator level above.',
          'الـ PDF بتاع باني الباترون بيطبع قطع الأمام والخلف بمقاساتها وملاحظات التجميع. ده الباترون؛ أما رسمة مسطّحة للقميص النهائي وعليها سهم على كل تفصيلة فمش موجودة في أي تاب لسه، وهي مستوى إليستريتور اللي فوق.'],
        nx: ['Book: front and back on the same page, the note next to the arrow and not in a list at the end.',
          'الكتاب: الأمام والخلف في نفس الصفحة، والملاحظة جنب السهم مش في قائمة في الآخر.'],
        ck: ['Book: black and white only, so the stitching lines are visible.',
          'الكتاب: أبيض وأسود بس، عشان خطوط الخياطة تبان.'],
        sk: ['Not from the book: the factory then decides where the pocket, the slit and the print sit.',
          'مش من الكتاب: المصنع بعدها بيقرر الجيب والفتحة والطبعة مكانهم فين.']
      },
      {
        n: '2', t: ['The full size table with tolerance', 'جدول المقاسات الكامل بالسماحية'],
        d: ['Every size, every point of measure, and a tolerance column beside it. The book\'s own table: chest half 52/54/56/58/60, length 70/72/74/76/77, shoulder 44/46/48/50/52, sleeve 21/22/23/24/25, neck 17/17.5/18/18.5/19. Tolerance 1.5 cm on chest and length, 1 cm on shoulder and sleeve, 0.5 cm on the neck.',
          'كل مقاس، وكل نقطة قياس، وعمود سماحية جنبها. جدول الكتاب نفسه: الصدر نصفه 52/54/56/58/60، والطول 70/72/74/76/77، والكتف 44/46/48/50/52، والكم 21/22/23/24/25، والرقبة 17/17.5/18/18.5/19. والسماحية 1.5 سم في الصدر والطول، و1 سم في الكتف والكم، و0.5 سم في الرقبة.'],
        wh: ['Done, on the Pattern maker tab: the spec sheet and the graded chart are built from the size you measured, with the tolerance beside each point (chapter 9).',
          'خلاص موجود في تاب باني الباترون: ورقة المواصفات والجدول المتدرّج بيتبنوا من المقاس اللي قسته، والسماحية جنب كل نقطة (فصل 9).'],
        nx: ['Book: grade every size from the master size you measured, not from a guess.',
          'الكتاب: درّج كل مقاس من المقاس اللي قسته، مش من تخمين.'],
        ck: ['Book: anything outside the tolerance is a defect and you refuse the delivery.',
          'الكتاب: أي حاجة بره السماحية تبقى عيب وترفض الاستلام.'],
        sk: ['Chapter 9: without the tolerance column the factory decides what "close enough" means when the boxes arrive.',
          'فصل 9: من غير عمود السماحية المصنع هو اللي بيقرر "قريب كفاية" معناها إيه لما الكراتين توصل.']
      },
      {
        n: '3', t: ['The materials list (BOM)', 'قائمة الخامات (BOM)'],
        d: ['Page 2: the shell fabric (type, weight in gsm, colour, Pantone, supplier), the second fabric for the lining or the collar rib, the thread (type, colour, and whether it is the thick 30/3 or the thin 40/2), and the trims: buttons 14 mm with 4 holes, laser engraved; a zipper, YKK, metal or plastic, 15 cm; the neck label, the wash label and the price card.',
          'صفحة 2: القماش الأساسي (النوع، الوزن بالجرام، اللون، البانتون، المورد)، والقماش الثاني للبطانة أو ريب الياقة، والخيط (نوعه، لونه، وهو سميك 30/3 ولا رفيع 40/2)، والإكسسوارات: أزرار 14 مم بـ4 ثقوب ومحفورة بالليزر؛ وسوستة YKK معدن أو بلاستيك 15 سم؛ وتيكت الرقبة وتيكت الغسيل وكارت السعر.'],
        wh: ['The fabric and thread weights live on the Fabrics tab. The list itself is on no tab: this card is the list to copy into the file.',
          'أوزان القماش والخيط موجودة في تاب الخامات والخيوط. أما القائمة نفسها فمش في أي تاب: الكارت ده هو القائمة اللي تنسخها في الملف.'],
        nx: ['Book: write the weight in gsm and the thread count, not "cotton" and "normal thread".',
          'الكتاب: اكتب الوزن بالجرام ورقم الخيط، مش "قطن" و"خيط عادي".'],
        ck: ['Book: the buttons\' size and holes, and the zipper\'s brand and length, belong in the list, because they are what the factory substitutes.',
          'الكتاب: مقاس الأزرار وثقوبها، وماركة السوستة وطولها، جزء من القائمة، لأنها اللي المصنع بيبدّلها.'],
        sk: ['Not from the book: the factory fills every gap with the cheapest thing in its store.',
          'مش من الكتاب: المصنع بيسدّ كل فراغ بأرخص حاجة عنده.']
      },
      {
        n: '4', t: ['Print and embroidery placement', 'مكان الطبعة والتطريز'],
        d: ['Where every print or embroidery sits, in centimetres, and how big it is. The book\'s rule for the chest logo is the next line.',
          'كل طبعة أو تطريز مكانه فين بالسنتيمتر، وحجمه قد إيه. وقاعدة الكتاب للوجو على الصدر هي السطر اللي بعده.'],
        wh: ['Not on any tab. Write it on page 5 of the file beside the artwork.',
          'مش في أي تاب. اكتبها في صفحة 5 من الملف جنب الرسمة.'],
        nx: ['Book: a placement without a number is a placement the factory puts by eye.',
          'الكتاب: مكان من غير رقم هو مكان المصنع بيحطه بالعين.'],
        ck: ['Not from the book: measure from a fixed point - the shoulder seam, the centre - and write that point down.',
          'مش من الكتاب: قيس من نقطة ثابتة - درزة الكتف، المنتصف - واكتب النقطة دي.'],
        sk: ['Not from the book: the logo arrives 3 cm off, and the whole run is off with it.',
          'مش من الكتاب: اللوجو يوصل بعيد 3 سم، والطلبية كلها بعيدة معاه.']
      },
      {
        n: '5', t: ['The logo rule: 5 by 3, 15 and 20', 'قاعدة اللوجو: 5 × 3، و15 و20'],
        d: ['Left chest, 15 cm from the shoulder point and 20 cm from the centre of the chest. The logo itself 5 cm wide by 3 cm high.',
          'على الصدر اليسار، يبعد 15 سم من نقطة الكتف و20 سم من منتصف الصدر. واللوجو نفسه عرض 5 سم × ارتفاع 3 سم.'],
        wh: ['Not on any tab; it is on this card.', 'مش في أي تاب؛ موجودة في الكارت ده.'],
        nx: ['Book: write the three numbers on page 5 next to the artwork.', 'الكتاب: اكتب التلات أرقام في صفحة 5 جنب الرسمة.'],
        ck: ['Not from the book: measure the first sample with a tape against those three numbers before you approve it.',
          'مش من الكتاب: قيس أول عينة بالمازورة على التلات أرقام قبل ما تعتمدها.'],
        sk: ['Not from the book: without the numbers the factory centres the logo, or puts it wherever it fits.',
          'مش من الكتاب: من غير الأرقام المصنع بيوسّط اللوجو، أو بيحطه حيث ما يركب.']
      },
      {
        n: '6', t: ['Pantone codes, not colour words', 'أكواد بانتون، مش أسماء ألوان'],
        d: ['For anything printed, the colour is a Pantone code. The book: do not say red, say Pantone 18-1662 TPX.',
          'أي حاجة مطبوعة، لونها كود بانتون. الكتاب: ماتقولش أحمر، قول Pantone 18-1662 TPX.'],
        wh: ['Not on any tab. The Fabrics tab holds the fabric\'s colour, not a Pantone code.',
          'مش في أي تاب. تاب الخامات فيه لون القماش، مش كود بانتون.'],
        nx: ['Book: one Pantone code per printed colour, written beside the artwork.',
          'الكتاب: كود بانتون لكل لون مطبوع، مكتوب جنب الرسمة.'],
        ck: ['Not from the book: ask the printer to match the code on the fabric you approved, not on a screen.',
          'مش من الكتاب: اطلب من المطبعة تطابق الكود على القماش اللي اعتمدته، مش على شاشة.'],
        sk: ['Book: "red" is a different red in every print shop.', 'الكتاب: "أحمر" لون مختلف في كل مطبعة.']
      },
      {
        n: '7', t: ['Care and wash instructions', 'تعليمات العناية والغسيل'],
        d: ['The washing and care instructions that go on the inner label, decided before the order and not after.',
          'تعليمات الغسيل والعناية اللي بتتحط على التيكت الداخلي، تتقرر قبل الطلبية مش بعدها.'],
        wh: ['Not on any tab.', 'مش في أي تاب.'],
        nx: ['Not from the book: write them once and reuse them on every model, so the label does not change between orders.',
          'مش من الكتاب: اكتبها مرة واستخدمها في كل موديل، عشان التيكت مايتغيرش بين طلبية وطلبية.'],
        ck: ['Not from the book: the wash test on the golden sample is what tells you what the label must say about shrinkage.',
          'مش من الكتاب: اختبار الغسيل على العينة الذهبية هو اللي بيقولك التيكت لازم يقول إيه عن الانكماش.'],
        sk: ['Not from the book: a missing care label is the first thing a customer reads when the shirt shrinks.',
          'مش من الكتاب: التيكت الناقص هو أول حاجة العميل يقراها لما القميص ينكمش.']
      }
    ]
  });



  SECS.push({
    id: 'forgot',
    h: ['Three things the book says even experts forget', 'تلات حاجات الكتاب بيقول حتى الخبراء بينسوها'],
    lead: ['Chapter 9 lists three things the file must decide and most files leave out. Each one is cheap to write now and expensive to discover after the first wash.',
      'فصل 9 بيعدّد تلات حاجات الملف لازم يقررها وأغلب الملفات بتسيبها. كل واحدة رخيصة تكتبها دلوقتي وغالية تكتشفها بعد أول غسلة.'],
    src: ['chapter 9, the mistakes experts overlook (page 47)', 'فصل 9، أخطاء يغفل عنها حتى الخبراء (صفحة 47)'],
    items: [
      {
        n: '1', t: ['The grain line', 'اتجاه النسيج'],
        d: ['If the grain direction is not marked for cutting, the piece can twist after washing. The file carries an arrow showing the lengthwise grain.',
          'لو اتجاه النسيج مش متحدد في القص، القطعة ممكن تتلوي بعد الغسيل. الملف بيشيل سهم بيوضح اتجاه النسيج الطولي.'],
        nx: ['Book: an arrow on the drawing showing the lengthwise grain.', 'الكتاب: سهم على الرسمة يوضح اتجاه النسيج الطولي.'],
        ck: ['Not from the book: the arrow runs the same way on the front and the back, and the sleeve arrow is not turned across it.',
          'مش من الكتاب: السهم ماشي في نفس الاتجاه في الأمام والخلف، وسهم الكم مش مقلوب عليه.'],
        sk: ['Book: the piece twists after washing.', 'الكتاب: القطعة تتلوي بعد الغسيل.']
      },
      {
        n: '2', t: ['The interlining', 'الحشو (الفازلين)'],
        d: ['In shirts the inner interlining is what gives the collar its stand. The book: write its weight and its type, or the factory uses the cheapest one and the collar wilts after a single wash.',
          'في القمصان الحشو الداخلي هو اللي بيدي الياقة وقفتها. الكتاب: اكتب وزنه ونوعه، وإلا المصنع بيستخدم أرخص نوع والياقة تذبل بعد غسلة واحدة.'],
        nx: ['Book: the interlining\'s weight and type go in the file.', 'الكتاب: وزن الحشو ونوعه في الملف.'],
        ck: ['Not from the book: look at the collar on the golden sample after the wash test, not before it.',
          'مش من الكتاب: بص على الياقة في العينة الذهبية بعد اختبار الغسيل، مش قبله.'],
        sk: ['Book: the factory uses the cheapest type and the collar wilts after one wash.', 'الكتاب: المصنع يستخدم أرخص نوع والياقة تذبل بعد غسلة.']
      },
      {
        n: '3', t: ['The overlock thread colour', 'لون خيط الأوفرلوك'],
        d: ['The thread that cleans the inside seam. The book: decide whether it matches the fabric or is a contrast colour for the inside, or the factory uses whatever it has.',
          'الخيط اللي بينظّف الدرزة من جوه. الكتاب: قرر هو بنفس لون القماش ولا لون مخالف للداخل، وإلا المصنع يستخدم اللي عنده.'],
        nx: ['Book: name the colour in the file.', 'الكتاب: سمّي اللون في الملف.'],
        ck: ['Not from the book: look inside the sample, not only at the outside.', 'مش من الكتاب: بص جوّه العينة، مش على البره بس.'],
        sk: ['Book: the factory uses the thread it has in stock.', 'الكتاب: المصنع يستخدم الخيط الموجود عنده.']
      }
    ]
  });
  /* the order the page reads in, whatever order the blocks were added in the file */
  var ORDER = ['ladder', 'life', 'checklist', 'forgot', 'rescue', 'tactics'];
  SECS.sort(function (a, b) { return ORDER.indexOf(a.id) - ORDER.indexOf(b.id); });
  /* short labels for the jump row: the full headings are too long for a phone */
  var JUMP = {
    ladder: ['The three levels', 'المستويات الثلاثة'],
    life: ['Four versions', 'أربع نسخ'],
    checklist: ['The checklist', 'قائمة المراجعة'],
    forgot: ['Three forgotten things', 'تلات حاجات منسية'],
    rescue: ['Rescue tools', 'أدوات الإنقاذ'],
    tactics: ['Factory tactics', 'تكتيكات المصنع']
  };

  function css() {
    if (document.getElementById('tlbCss')) return;
    var st = document.createElement('style'); st.id = 'tlbCss';
    st.textContent =
      '#tlb .tlb-lead{font-size:13px;opacity:.8;margin:6px 0 12px;line-height:1.55}' +
      '#tlb .tlb-jump{flex-wrap:wrap;gap:6px;margin:0 0 12px}' +
      '#tlb .tlb-it{display:grid;grid-template-columns:34px 1fr;gap:10px;padding:14px 0;border-top:1px solid var(--line)}' +
      '#tlb .tlb-it:first-of-type{border-top:0;padding-top:4px}' +
      '#tlb .tlb-n{width:28px;height:28px;border-radius:50%;background:var(--gold);color:#111;font:600 13px/28px Georgia,serif;text-align:center}' +
      '#tlb .tlb-t{font-size:15px;display:block;margin:0 0 4px}' +
      '#tlb .tlb-d{font-size:13px;line-height:1.55;margin:0 0 8px;opacity:.92}' +
      '#tlb .tlb-wh{font-size:12.5px;line-height:1.5;margin:0 0 8px;padding:8px 10px;border-left:3px solid var(--gold);background:rgba(201,162,75,.09)}' +
      '#tlb[dir="rtl"] .tlb-wh{border-left:0;border-right:3px solid var(--gold)}' +
      '#tlb .tlb-g{display:grid;grid-template-columns:104px 1fr;gap:8px;font-size:12.5px;line-height:1.5;padding:5px 0}' +
      '#tlb .tlb-k{font-size:11px;letter-spacing:.02em;text-transform:uppercase;opacity:.62;padding-top:2px}' +
      '#tlb .tlb-src{font-size:11px;opacity:.6;margin:10px 0 0}' +
      '@media(max-width:560px){#tlb .tlb-it{grid-template-columns:26px 1fr;gap:8px;padding:12px 0}' +
      '#tlb .tlb-n{width:24px;height:24px;font-size:12px;line-height:24px}' +
      '#tlb .tlb-g{grid-template-columns:1fr;gap:2px;padding:4px 0}' +
      '#tlb .tlb-k{padding-top:4px}}';
    document.head.appendChild(st);
  }

  function item(it) {
    var h = '<div class="tlb-it"><div class="tlb-n">' + esc(it.n) + '</div><div class="tlb-b">' +
      '<b class="tlb-t">' + esc(L(it.t)) + '</b>' +
      '<p class="tlb-d">' + esc(L(it.d)) + '</p>';
    if (it.wh) h += '<p class="tlb-wh"><b>' + esc(u('where')) + ':</b> ' + esc(L(it.wh)) + '</p>';
    h += '<div class="tlb-g"><span class="tlb-k">' + esc(u('next')) + '</span><span>' + esc(L(it.nx)) + '</span></div>' +
      '<div class="tlb-g"><span class="tlb-k">' + esc(u('check')) + '</span><span>' + esc(L(it.ck)) + '</span></div>' +
      '<div class="tlb-g"><span class="tlb-k">' + esc(u('skip')) + '</span><span>' + esc(L(it.sk)) + '</span></div>';
    if (it.wn) h += '<div class="tlb-g"><span class="tlb-k">' + esc(u('when')) + '</span><span>' + esc(L(it.wn)) + '</span></div>';
    return h + '</div></div>';
  }

  function html() {
    css();
    var h = '<div id="tlb" dir="' + (lang() === 'ar' ? 'rtl' : 'ltr') + '">' +
      '<h3 style="margin:0 0 6px">' + esc(u('title')) + '</h3>' +
      '<p class="tlb-lead">' + esc(u('lead')) + '</p>';
    if (window.TGBookPdf) h += TGBookPdf.buttons('tools', lang(), 0, L(['The whole page as a PDF or Excel', 'الصفحة كلها PDF أو إكسل']));
    h += '<div class="row tlb-jump"><span class="tlb-k" style="padding-top:8px">' + esc(u('jump')) + ':</span>' +
      SECS.map(function (s) { return '<button class="b" data-tlbjump="' + esc(s.id) + '">' + esc(L(JUMP[s.id] || s.h)) + '</button>'; }).join('') + '</div>';
    SECS.forEach(function (s) {
      h += '<div class="card" id="tlb-sec-' + esc(s.id) + '"><h3>' + esc(L(s.h)) + '</h3>' +
        '<p class="tlb-lead">' + esc(L(s.lead)) + '</p>' +
        s.items.map(item).join('') +
        '<p class="tlb-src">' + esc(u('src')) + ': ' + esc(L(s.src)) + '</p></div>';
    });
    return h + '</div>';
  }

  function wire() {
    var root = document.getElementById('tlb');
    if (!root || root.dataset.wired === '1') return;
    root.dataset.wired = '1';
    root.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-tlbjump]') : null;
      if (!b) return;
      var t = document.getElementById('tlb-sec-' + b.getAttribute('data-tlbjump'));
      if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
  }

  /* the same content, resolved to one language, for the PDF and the Excel export */
  function data(lg) {
    if (lg === 'ar' || lg === 'en') OVR = lg;
    var out = {
      title: u('title'), lead: u('lead'), srcLabel: u('src'), next: u('next'), check: u('check'), skip: u('skip'), when: u('when'), where: u('where'),
      secs: SECS.map(function (s) {
        return {
          h: L(s.h), lead: L(s.lead), src: L(s.src),
          items: s.items.map(function (it) {
            return { n: it.n, t: L(it.t), d: L(it.d), wh: it.wh ? L(it.wh) : '', nx: L(it.nx), ck: L(it.ck), sk: L(it.sk), wn: it.wn ? L(it.wn) : '' };
          })
        };
      })
    };
    OVR = null;
    return out;
  }

  return { render: html, wire: wire, data: data, lang: lang };
})();
