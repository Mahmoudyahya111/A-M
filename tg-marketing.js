/* TELEGANT admin: Marketing workspace. Templates and planning tools only. No AI service is called. */
(function () {
  if (window.TGMarketing) return;
  /* the tab has its own language choice, stored the same way the other tabs store theirs,
     and read every time a line is drawn so a change shows without a reload. */
  var LK = 'tg_mk_lang';
  function mkLang() {
    try { var s = localStorage.getItem(LK); if (s === 'ar' || s === 'en') return s; } catch (e) { }
    try { var g = localStorage.getItem('tg_adm_lang'); if (g === 'ar' || g === 'en') return g; } catch (e) { }
    try { var t = (window.TG && TG.lang && TG.lang()) || localStorage.getItem('telegant-lang'); if (t === 'ar') return 'ar'; } catch (e) { }
    return 'en';
  }
  function isAr() { return mkLang() === 'ar'; }
  var sb = TG.sb, L = function (a, e) { return isAr() ? a : e; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var money = function (n) { return Math.round(Number(n) || 0).toLocaleString('en-US') + ' EGP'; };
  var $ = function (q) { return document.querySelector(q); };
  /* the call to action is the shop's own address, never a phone number nobody confirmed */
  var SITE = (function () { try { return location.origin + location.pathname.replace(/[^\/]*$/, ''); } catch (e) { return ''; } })();
  function toast(m) { var t = document.createElement('div'); t.textContent = m; t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#16110a;color:#e8cf86;padding:10px 18px;border-radius:99px;z-index:99999;font-size:14px;border:1px solid #b8892f'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 1800); }
  var A = { modal: function (html) { var m = document.createElement('div'); m.className = 'mkmodal'; m.innerHTML = '<div class="mkbox">' + html + '</div>'; document.body.appendChild(m); return m; }, go: function () { return window.show('Marketing'); } };
  var V = {};
  var CHECKED = '2026-11-24';
  var CHANNELS = [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['whatsapp', 'WhatsApp'], ['google', 'Google / Maps'], ['youtube', 'YouTube Shorts']];
  var STAT = { idea: 'Idea', draft: 'Draft', scheduled: 'Scheduled', posted: 'Posted' };
  function copy(t) { try { navigator.clipboard.writeText(t).then(function () { toast('Copied'); }, fb); } catch (e) { fb(); } function fb() { var x = document.createElement('textarea'); x.value = t; document.body.appendChild(x); x.select(); try { document.execCommand('copy'); toast('Copied'); } catch (e) { toast('Copy manually'); } x.remove(); } }
  async function items(kind) { var r = await sb.from('marketing_items').select('*').eq('kind', kind).order('created_at', { ascending: false }); if (r.error) throw r.error; return r.data; }
  function sec(id, title, body, open) { return '<details class="mk"' + (open ? ' open' : '') + ' data-s="' + id + '"><summary>' + title + '</summary><div class="mkb">' + body + '</div></details>'; }

  /* ---- product based text templates (data comes from the real products table) ---- */
  var COL_AR = { white: 'أبيض', grey: 'رمادي', gray: 'رمادي', red: 'أحمر', black: 'أسود', navy: 'كحلي', beige: 'بيج', olive: 'زيتي', brown: 'بني', blue: 'أزرق', green: 'أخضر' };
  function colName(p) { var m = String(p.name_en || '').split(/[—\-–]/); return (m[1] || p.slug || '').trim(); }
  function pv(p, lang) { var ar = lang === 'ar', en = String(p.name_en || ''), col = colName(p), colA = COL_AR[String(col).toLowerCase()] || col;
    var nm = ar ? (p.name_ar || ('تيشيرت موك نيك ' + colA)) : en;
    var eff = (p.sale_price && Number(p.sale_price) < Number(p.price)) ? Number(p.sale_price) : Number(p.price), cur = ar ? ' ج.م' : ' EGP', f = function (n) { return Number(n).toLocaleString('en-US') + cur; };
    return { name: nm, color: ar ? colA : col, price: f(eff), old: eff < Number(p.price) ? f(p.price) : '', stock: p.stock, sizes: ar ? 'من ⁦S⁩ لـ ⁦XXL⁩، أو مقاسك بالسنتيمتر' : 'S to XXL, or your exact measurements in cm', site: SITE, siteShort: SITE.replace(/^https?:\/\//, '').replace(/\/$/, '') }; }
  var TPL = {
    launch: { ar: '✨ جديد من TELEGANT\n⁦{name}⁩\nبنفصّله على مقاسك: {sizes}\n💰 السعر: ⁦{price}⁩\n📦 وتقدر تتابع طلبك لحد باب البيت\n🌐 اطلبه من موقعنا: ⁦{siteShort}⁩', en: '✨ New from TELEGANT: {name}\nMade to your fit: {sizes}\n💰 Price: {price}\n📦 Track your order to your door\n🌐 Order from our website: {site}' },
    offer: { ar: '🔥 عرض على ⁦{name}⁩\nكان ⁦{old}⁩ وبقى ⁦{price}⁩ بس\nالعرض لفترة محدودة\n🌐 اطلبه من موقعنا: ⁦{siteShort}⁩', en: '🔥 Offer: {name}\nWas {old}, now {price}!\nLimited time\n🌐 Order from our website: {site}' },
    features: { ar: 'ليه ⁦{name}⁩؟\n✔ قماش مختار بعناية\n✔ مقاسك بالظبط: {sizes}\n✔ تقدر تتابع طلبك خطوة بخطوة\n🌐 اطلبه من موقعنا: ⁦{siteShort}⁩', en: 'Why {name}?\n✔ Premium fabric, carefully chosen\n✔ Your exact fit: {sizes}\n✔ Live order tracking\n🌐 Order from our website: {site}' },
    urgency: { ar: '⏳ فاضل ⁦{stock}⁩ قطع بس من ⁦{name}⁩\nالسعر ⁦{price}⁩\n🌐 احجزها من موقعنا قبل ما تخلص: ⁦{siteShort}⁩', en: '⏳ Only {stock} left: {name}\nPrice {price}\nReserve yours on our website: {site}' },
    story: { ar: 'من الخياطة لباب بيتك 🧵\nشوف إحنا بنجهّز ⁦{name}⁩ على مقاسك إزاي\nولو عايز تفاصيل أكتر، ابعتلنا رسالة', en: 'From the tailor to your door 🧵\nSee how we prepare {name} to your size.\nWant details? Send us a message.' },
    reviews: { ar: 'لبست ⁦{name}⁩ من TELEGANT؟ 🖤\nشاركنا صورتك وقولنا رأيك في المقاس والخامة، وهنعمل ريبوست.', en: 'Wearing {name} from TELEGANT? 🖤\nShare a photo and tell us about the fit and fabric. We will repost it.' },
    style: { ar: 'إزاي تلبس ⁦{name}⁩؟\nجرّب بنطلون بسيط وجزمة نضيفة، وخلي التيشيرت هو البطل\nبنفصّله على مقاسك: {sizes}\n🌐 اطلبه من موقعنا: ⁦{siteShort}⁩', en: 'How to wear {name}\nKeep the trousers and shoes simple and let the mock neck lead the look.\nMade to your fit: {sizes}\n🌐 Order from our website: {site}' }
  };
  function fill(t, v) { return t.replace(/\{(\w+)\}/g, function (m, k) { return v[k] == null ? '' : v[k]; }).replace(/^.*\bundefined\b.*$/mg, '').replace(/^[ \t]*[✔💰]\s*[:：]?\s*$/mg, '').replace(/\n{3,}/g, '\n\n').replace(/[ ]+\n/g, '\n').replace(/(بدل|Was)\s+،/g, '$1'); }
  function hashtags(lang) { return lang === 'ar' ? '#TELEGANT #موك_نيك #تيشيرت #ملابس_رجالي #موضة_رجالي #مصر #تفصيل #Defined_by_Elegance' : '#TELEGANT #mockneck #tshirt #menswear #mensfashion #egypt #madetomeasure #DefinedByElegance'; }
  var AD = { ar: { h: ['⁦{name}⁩ بـ ⁦{price}⁩', 'تيشيرت موك نيك على مقاسك', 'أناقة تبان في كل تفصيلة'], b: '⁦{name}⁩ بقماش مختار بعناية ومقاس بنفصّله على مقاسك. {sizes}. السعر ⁦{price}⁩. اطلبه من موقعنا وتابع طلبك لحد باب البيت.', c: 'اطلب من موقعنا' }, en: { h: ['{name} for {price}', 'Mock neck tees made to your fit', 'Elegance in every detail'], b: '{name} in carefully chosen fabric, cut to your size. {sizes}. Price {price}. Order now and follow your order to your door.', c: 'Order now' } };
  var VIDS = [
    { id: 'reel15', ar: { shots: [['0-2s', 'لقطة قريبة لياقة الموك نيك بحركة بطيئة', 'نص: {name}'], ['2-6s', 'الموديل يلف بالتيشيرت، لقطة كاملة', 'نص: على مقاسك'], ['6-10s', 'تفاصيل القماش: الخياطة والملمس', 'نص: قماش مميز'], ['10-13s', 'يد تمسك شريط القياس على الصدر', 'نص: {sizes}'], ['13-15s', 'اللوجو والسعر وطريقة الطلب', 'نص: {price} · {siteShort}']], s: 'الراوي: قابل {name}. قماش مميز وتفصيل على مقاسك بالظبط. {sizes}. السعر {price} وتتابع طلبك لحد باب البيت. اطلب من موقعنا {siteShort}.' }, t: '15s Reel: product showcase', shots: [['0-2s', 'Close-up of the mock neck collar, slow move', 'Text: {name}'], ['2-6s', 'Model turns in the shirt, full body', 'Text: Made to your fit'], ['6-10s', 'Fabric detail: stitching, texture, stretch', 'Text: Premium fabric'], ['10-13s', 'Hand holds the tape measure against the chest', 'Text: {sizes}'], ['13-15s', 'Logo, price and how to order', 'Text: {price} · {siteShort}']], s: 'Voice: Meet {name}. Premium fabric, cut to your exact fit. {sizes}. {price}, and you can track your order to your door. Order on our website {siteShort}.' },
    { id: 'fit', ar: { shots: [['0-4s', 'افتتاحية: مقاسك مش S ولا M ولا L', 'نص: ابعت مقاساتك'], ['4-12s', 'اعرض جدول المقاسات: الصدر والطول والكتف بالسنتيمتر', 'نص: ابعت السنتيمترات'], ['12-20s', 'الخياط بيقص القماش على الأرقام', 'نص: بنقص على الطلب'], ['20-25s', 'التيشيرت جاهز واللوجو وطريقة الطلب', '{price} · {siteShort}']], s: 'اللبس لازم يتفصل على الشخص مش العكس. ابعت مقاساتك وبنقص {name} على مقاسك.' }, t: '25s: how we get your fit', shots: [['0-4s', 'Hook: "Your size is not S, M or L"', ''], ['4-12s', 'Show the size guide: chest, length, shoulder in cm', 'Text: Send your cm'], ['12-20s', 'Tailor cutting the fabric to the numbers', 'Text: Cut to order'], ['20-25s', 'Finished shirt, logo, how to order', '{price} · {siteShort}']], s: 'Clothes should fit the person, not the other way around. Send your measurements and we cut {name} to your size.' },
    { id: 'colors', ar: { shots: [['0-3s', 'افتتاحية: أنهي لون يشبهك؟', ''], ['3-15s', 'لقطات سريعة لكل لون في المتجر', 'نص: لون في كل لقطة'], ['15-20s', 'لقطة قريبة على {name} والسعر والرقم', '{price} · {siteShort}']], s: 'أسود، كحلي، رمادي، أبيض، أحمر. أنهي واحد بتاعك؟ {name} بـ {price}.' }, t: '20s: pick your colour', shots: [['0-3s', 'Hook: which one are you?', ''], ['3-15s', 'Quick cuts of each colour in the store', 'Text: one colour per cut'], ['15-20s', 'Close on {name}, price and number', '{price} · {siteShort}']], s: 'Black, navy, grey, white, red. Which one is yours? {name} is {price}.' },
    { id: 'track', ar: { shots: [['0-4s', 'موبايل بيعرض صفحة تتبع الطلب', 'نص: اعرف طلبك وصل فين'], ['4-12s', 'المراحل: قص، تجميع، في الطريق، تم التسليم', 'نص: تتبع مباشر'], ['12-20s', 'وصول الطرد والعميل بيفتحه', '{site}']], s: 'من غير انتظار ولا تخمين. تابع طلبك من TELEGANT من التصنيع لحد باب بيتك.' }, t: '20s: order tracking (trust)', shots: [['0-4s', 'Phone showing the order tracking page', 'Text: Know where your order is'], ['4-12s', 'Steps: cutting, assembling, on the way, delivered', 'Text: Live tracking'], ['12-20s', 'Parcel arrives, customer opens it', '{site}']], s: 'No waiting and no guessing. Follow your TELEGANT order from production to your doorstep.' }
  ];
  var DISC = [['First-order discount', '5% for new customers. Builds trust. Keep it below your margin.'], ['Two-piece bundle', 'Small discount when someone buys two shirts (two colours). Raises the average order.'], ['Last pieces', 'Post the remaining quantity when a colour is low in stock (the Stock column in Products shows it).'], ['Restock alert', 'Ask followers to message you to be first when a sold-out colour returns.'], ['Seasons', 'Ramadan, Eid, Black Friday, back to university.'], ['Refer a friend', 'Fixed discount for both when the friend mentions the previous customer.']];
  var TOOLS = [
    ['CapCut', L('تعديل الفيديو، قوالب، ترجمة تلقائية للنصوص، مناسب للريلز وتيك توك', 'Video editing, templates, auto captions. Good for Reels and TikTok'), L('خطة مجانية متاحة (قوالب مجانية). الذكاء الاصطناعي للفيديو يُحسب بالثانية، والتفاصيل في صفحة الأسعار', 'Free plan with free templates. AI video generation is priced per second; see the pricing page'), 'https://www.capcut.com/pricing'],
    ['DaVinci Resolve', L('محرر احترافي مجاني على الكمبيوتر لمن يريد جودة أعلى', 'Free professional desktop editor for higher quality'), L('نسخة مجانية متاحة للتحميل', 'Free version available to download'), 'https://www.blackmagicdesign.com/products/davinciresolve'],
    ['Runway', L('توليد لقطات قصيرة من صورة أو نص، وأدوات تعديل بالذكاء الاصطناعي', 'Short AI clips from an image or text, plus AI editing tools'), L('مجاني: ١٢٥ رصيد مرة واحدة. خطة Standard حوالي $12 شهرياً عند الدفع السنوي ($15 شهرياً)، ٦٢٥ رصيد شهرياً', 'Free: 125 credits one time. Standard about $12/month billed yearly ($15 monthly), 625 credits/month'), 'https://runwayml.com/pricing'],
    ['Luma (Dream Machine)', L('لقطات سينمائية قصيرة من صورة', 'Cinematic short clips from an image'), L('من $30 شهرياً ($25 شهرياً عند الدفع السنوي)، ١٠٬٠٠٠ رصيد', 'From $30/month ($25 billed yearly), 10,000 credits'), 'https://lumalabs.ai/pricing'],
    ['Pika', L('مؤثرات وتحريك صور بسرعة', 'Quick effects and image animation'), L('خطط مدفوعة، مثلاً Creator بـ $35 شهرياً. راجع الصفحة لأن الخطط تتغير', 'Paid plans, e.g. Creator $35/month. Check the page, plans change'), 'https://pika.art/pricing'],
    ['invideo AI', L('فيديو من نص جاهز بقوالب ومحتوى', 'Text-to-video with templates and stock'), L('من حوالي $10 شهرياً للمقعد عند الدفع السنوي (السعر المعلن $20)', 'From about $10 per seat/month billed yearly (list $20)'), 'https://invideo.io/pricing/'],
    ['Canva', L('تصميم المنشورات والستوري وتعديل فيديو بسيط', 'Post and story design plus simple video editing'), L('لم أتمكن من قراءة صفحة الأسعار تلقائياً. راجع الرابط للسعر الحالي', 'I could not read the pricing page automatically. Check the link for current prices'), 'https://www.canva.com/pricing/']
  ];

  var TPLN = { launch: L('إطلاق منتج', 'Launch'), offer: L('عرض', 'Offer'), features: L('مميزات', 'Features'), urgency: L('آخر القطع', 'Low stock'), style: L('طريقة اللبس', 'How to wear'), story: L('كواليس', 'Behind the scenes'), reviews: L('طلب رأي', 'Ask for reviews') };
  var BMKT = [
 {
  "t_en": "Sell the story, not the shirt",
  "t_ar": "بيع الحكاية، مش التيشيرت",
  "ch": "Book, chapter 25",
  "p_en": "What the book says a clothes brand is now: a media company that sells clothes as the way it earns. This block says what to post and how, so the posts look like the platform instead of an advert.",
  "p_ar": "الكتاب بيقول إن براند الملبس بقى شركة محتوى بتبيع هدوم كوسيلة للكسب. البلوك ده بيقول تنشر إيه وإزاي، عشان البوست يبقى شبه المنصة مش إعلان.",
  "items": [
   {
    "en": "The rule: the content has to look like the platform. TikTok wants spontaneous, fast, phone-shot video with trending sound. Instagram wants a cleaner look, good light, lifestyle.",
    "ar": "القاعدة: المحتوى لازم يشبه المنصة. تيك توك عايز فيديو عفوي سريع مصور بالموبايل وموسيقى تريند. انستجرام عايز شكل أنضف وإضاءة حلوة ولايف ستايل.",
    "rule": true
   },
   {
    "en": "A designed banner saying 20% off, posted to TikTok, gets nothing. The book's reason: people open TikTok to escape adverts.",
    "ar": "بانر مصمم مكتوب عليه خصم 20% على تيك توك مش بيجيب مشاهدات. سبب الكتاب: الناس بتفتح تيك توك تهرب من الإعلانات."
   },
   {
    "en": "Do not sell the product, sell the story around it.",
    "ar": "ما تبيعش المنتج، بيع الحكاية اللي حواليه.",
    "rule": true
   },
   {
    "en": "The rule on rhythm: one video every day beats ten videos in one day and then silence.",
    "ar": "قاعدة الإيقاع: فيديو كل يوم أحسن من عشرة في يوم واحد وبعدها انقطاع.",
    "rule": true
   },
   {
    "en": "Keep it 15 to 30 seconds, change the angle every 3 to 5 seconds, and use trending sound quietly under it. Watch time is what makes it spread.",
    "ar": "خليه من 15 لـ 30 ثانية، وغيّر الزاوية كل 3 لـ 5 ثواني، وحط موسيقى تريند بصوت واطي. مدة المشاهدة هي اللي بتنشره."
   }
  ],
  "rule": false
 },
 {
  "t_en": "The three parts of a video that spreads",
  "t_ar": "تلات أجزاء لأي فيديو ينتشر",
  "ch": "Book, chapter 25",
  "p_en": "The book breaks every successful video into three parts. This block is the shape to copy when you write a script in the video planner above.",
  "p_ar": "الكتاب بيقسّم أي فيديو ناجح لتلات أجزاء. البلوك ده الشكل اللي تنسخه وانت بتكتب السيناريو في مخطط الفيديو فوق.",
  "items": [
   {
    "en": "First 3 seconds, the hook: the job is to stop the thumb. A visual hook is a sudden move, a bag being torn, the shirt thrown at the camera. A spoken hook is a line that provokes.",
    "ar": "أول 3 ثواني، الخطاف: وظيفته يوقف الإصبع. خطاف بصري زي حركة مفاجئة أو تمزيق كيس أو رمي التيشيرت على الكاميرا. وخطاف بالكلام زي جملة تستفز.",
    "rule": true
   },
   {
    "en": "The book's own examples of a spoken hook: \"Do not buy this hoodie unless...\", \"The secret brand shops hide from you\", \"I wore a 50 pound shirt and a 500 pound shirt, the result is a shock\".",
    "ar": "أمثلة الكتاب للخطاف بالكلام: \"ما تشتريش الهودي ده إلا لو...\"، \"السر اللي محلات البراندات مخبياه عنك\"، \"جربت تيشيرت بـ 50 وتيشيرت بـ 500 والنتيجة صدمة\"."
   },
   {
    "en": "The middle, the value: the content itself, fast cuts, no dead air.",
    "ar": "النص، القيمة: المحتوى نفسه، قص سريع، ومفيش وقت فاضي."
   },
   {
    "en": "The end, one clear ask: \"the link is in the bio to order\", \"send it to the friend who dresses wrong\", \"black or beige? tell us in the comments\".",
    "ar": "الآخر، طلب واحد واضح: \"الرابط في البايو للطلب\"، \"ابعتها لصاحبك اللي بيلبس غلط\"، \"أسود ولا بيج؟ اكتبلنا في الكومنتات\".",
    "rule": true
   }
  ],
  "rule": false
 },
 {
  "t_en": "The four things to film",
  "t_ar": "أربع حاجات تصورها",
  "ch": "Book, chapter 25",
  "p_en": "The book's answer to \"I have no ideas\": four subjects that cover a year of posts. Pick one per video.",
  "p_ar": "إجابة الكتاب على \"معنديش أفكار\": أربع محاور تكفي سنة بوستات. اختار واحد لكل فيديو.",
  "items": [
   {
    "en": "Behind the scenes: the fabric being cut, the logo being embroidered close up, an order being packed. It proves the quality without saying a word.",
    "ar": "كواليس: القماش وهو بيتقص، تطريز اللوجو قريب، أوردر بيتحزم. بيثبت الجودة من غير كلام."
   },
   {
    "en": "Styling and teaching: three ways to wear the same piece, how to take a look from casual to smart, the burn test that shows cotton from polyester. It makes you the expert.",
    "ar": "تنسيق وتعليم: تلات طرق تلبس بيهم نفس القطعة، إزاي تحوّل اللوك من كاجوال لسمارت، واختبار الحرق اللي يفرّق القطن من البوليستر. بيخليك الخبير."
   },
   {
    "en": "The founder's story: the factory that cheated you on the first 100 pieces and how you fixed it, the first time you saw someone in the street wearing your brand.",
    "ar": "حكاية المؤسس: المصنع اللي نصب عليك في أول 100 قطعة وإزاي حليتها، وأول مرة شفت حد في الشارع لابس البراند بتاعك."
   },
   {
    "en": "Sound and texture: the box opening, the steam of the iron on the fabric, a hand on the heavy fabric so its weight shows on screen.",
    "ar": "الصوت والملمس: فتح العلبة، بخار المكواة على القماش، وإيد بتلمس القماش التقيل عشان ثقله يبان على الشاشة."
   }
  ],
  "rule": false
 },
 {
  "t_en": "Photos: four angles, and what the book forbids",
  "t_ar": "الصور: أربع زوايا، واللي الكتاب بيمنعه",
  "ch": "Book, chapter 20",
  "p_en": "What the book requires in a product photo, and the two edits it forbids. This is what keeps a photo honest and still sells.",
  "p_ar": "اللي الكتاب بيطلبه في صورة المنتج، والتعديلين اللي بيمنعهم. ده اللي يخلي الصورة صادقة وبرضه بتبيع.",
  "items": [
   {
    "en": "Four photos per product: front, back, side while the model moves, and a macro of the fabric, the stitching or the logo. The macro is the one that answers the doubt.",
    "ar": "أربع صور لكل منتج: أمام، خلف، جانب والموديل بيتحرك، وزوم قريب على القماش أو الخياطة أو اللوجو. الزوم هو اللي بيقتل الشك.",
    "rule": true
   },
   {
    "en": "Plain background only: white, light grey or beige. No busy background.",
    "ar": "خلفية سادة بس: أبيض أو رمادي فاتح أو بيج. مفيش خلفية مشغولة.",
    "rule": true
   },
   {
    "en": "Allowed retouching: a spot on the model's face, the floor, the white balance.",
    "ar": "المسموح في التعديل: حبة في وش الموديل، الأرضية، وتوازن اللون الأبيض."
   },
   {
    "en": "Forbidden: changing the product's colour, or smoothing the fabric until it looks plastic. The book's reason: when the real piece arrives the customer calls it commercial fraud.",
    "ar": "الممنوع: تغيير لون المنتج، أو تمليس القماش لحد ما يبقى شكله بلاستيك. سبب الكتاب: لما القطعة الحقيقية توصل، العميل يعتبره غش تجاري.",
    "rule": true
   },
   {
    "en": "Before every shot: steam the piece on the model, pin the back so the front sits right, and keep the trousers and shoes plain so they do not steal the eye.",
    "ar": "قبل كل لقطة: اكوي القطعة بالبخار وهي على الموديل، دبّس الضهر عشان الأمام يظبط، وخلي البنطلون والجزمة بسيطين ما يسرقوش العين."
   }
  ],
  "rule": false
 },
 {
  "t_en": "What you may say about the fabric",
  "t_ar": "الكلام المسموح عن الخامة",
  "ch": "Book, chapter 7 and the care label chapter",
  "p_en": "The book ties what you may claim to what the fabric actually is and to what the label states. Say only what the label can back.",
  "p_ar": "الكتاب بيربط الكلام المسموح بالخامة الحقيقية وباللي التيكت بيقوله. قول بس اللي التيكت يقدر يثبته.",
  "items": [
   {
    "en": "100% cotton: comfortable, healthy, absorbs sweat. Its faults, in the book's words: it shrinks and creases fast.",
    "ar": "100% قطن: مريح وصحي وبيمتص العرق. وعيوبه بكلام الكتاب: بينكمش وبيتكرمش بسرعة."
   },
   {
    "en": "CVC blend, cotton higher, for example 60 cotton and 40 polyester: holds its shape, resists shrinking, keeps the colour. Good for uniforms and hard wear.",
    "ar": "مخلوط CVC، القطن أعلى، مثلا 60 قطن و40 بوليستر: بيثبت ويقاوم الانكماش ويحافظ على اللون. مناسب لليونيفورم والاستخدام التقيل."
   },
   {
    "en": "A blend where polyester is higher, the book calls it cheap, it causes sweat smell and feels plastic, and it says it is forbidden for a brand that wants respect.",
    "ar": "المخلوط اللي البوليستر فيه أعلى، الكتاب بيسميه رخيص، بيسبب ريحة عرق وملمسه بلاستيك، وبيقول إنه ممنوع لبراند عايز يحترم نفسه.",
    "rule": true
   },
   {
    "en": "The care label is compulsory: country of origin, fibre percentages, wash symbols. The book says without it the product may not be exported and it breaks the law in the local market.",
    "ar": "تيكت الغسيل إلزامي: بلد المنشأ، نسب الألياف، ورموز الغسيل. الكتاب بيقول من غيره المنتج ممنوع من التصدير ومخالف قانونيا في السوق المحلي.",
    "rule": true
   },
   {
    "en": "So every fabric line in a caption has to match the label. If the label says a blend, the post says a blend.",
    "ar": "يعني أي كلام عن الخامة في الكابشن لازم يطابق التيكت. لو التيكت بيقول مخلوط، البوست يقول مخلوط.",
    "rule": true
   }
  ],
  "rule": false
 },
 {
  "t_en": "Price and offers",
  "t_ar": "السعر والعروض",
  "ch": "Book, chapter 18",
  "p_en": "What the book says a price has to cover before any discount is possible. This block is here because an offer you cannot afford is a promise you cannot keep.",
  "p_ar": "الكتاب بيقول السعر لازم يغطي إيه قبل أي خصم. البلوك ده موجود لأن العرض اللي مش مقدر عليه وعد مش هتقدر توفيه.",
  "items": [
   {
    "en": "Do not price as cost plus a bit. Use a multiplier on the landed cost: fabric, making, trims and transport to the store.",
    "ar": "ما تسعّرش بطريقة التكلفة زائد مكسب. استخدم مضاعف على التكلفة الواصلة: القماش والتصنيع والإكسسوار والنقل للمخزن.",
    "rule": true
   },
   {
    "en": "x2 on a 150 pound landed cost, 300 pounds, the book calls suicide for a direct brand: nothing is left for adverts or salaries.",
    "ar": "مضاعف 2 على تكلفة 150 جنيه، يعني 300 جنيه، الكتاب بيسميه انتحار لبراند بيبيع مباشر: مفيش فلوس متبقية للإعلانات ولا المرتبات."
   },
   {
    "en": "x3, 450 pounds, is the minimum to survive, a thin 15 to 20% margin, for a brand living on volume.",
    "ar": "مضاعف 3، يعني 450 جنيه، هو الحد الأدنى للنجاة، هامش رفيع 15 لـ 20%، لبراند بيعتمد على الكمية."
   },
   {
    "en": "x4, 600 pounds, is where the book wants a brand to be: of the 600, 150 making, 150 marketing and running, 150 kept for risk and future discounts, 150 profit.",
    "ar": "مضاعف 4، يعني 600 جنيه، هو المكان اللي الكتاب عايز البراند فيه: من الـ 600، 150 تصنيع، 150 تسويق وتشغيل، 150 للمخاطر والخصومات الجاية، و150 ربح.",
    "rule": true
   },
   {
    "en": "That is why the book says a 20% Black Friday discount is safe at x4 and eats the margin below it. Check the price against the multiplier before you post an offer.",
    "ar": "عشان كده الكتاب بيقول خصم 20% في البلاك فرايداي آمن على مضاعف 4 وبياكل الهامش تحت كده. راجع السعر على المضاعف قبل ما تنشر عرض.",
    "rule": true
   },
   {
    "en": "A high price with nothing behind it is cheating, a low price with high quality is stupidity, in the book's words.",
    "ar": "السعر العالي من غير قيمة نصب، والسعر الواطي بجودة عالية غباء، بكلام الكتاب."
   }
  ],
  "rule": false
 },
 {
  "t_en": "Launching a collection",
  "t_ar": "إطلاق كوليكشن",
  "ch": "Book, chapter 26",
  "p_en": "The book's launch plan, in the order it gives it. Use it when a new piece or a new colour arrives.",
  "p_ar": "خطة الإطلاق في الكتاب، بالترتيب اللي قاله. استخدمها لما تنزل قطعة جديدة أو لون جديد.",
  "items": [
   {
    "en": "30 days before: a coming soon page that collects email and phone, with a reason to sign up, early access two hours before everyone and 10% off the first order.",
    "ar": "قبل الإطلاق بـ 30 يوم: صفحة قريبا بتجمع إيميل ورقم، ومعاها سبب يسجل عشانه: دخول مبكر ساعتين قبل الناس وخصم 10% على أول طلب.",
    "rule": true
   },
   {
    "en": "7 days before: show the lookbook, start explaining the fabric, send the influencers their boxes, and run a countdown.",
    "ar": "قبل الإطلاق بـ 7 أيام: اعرض اللوك بوك، ابدأ تشرح الخامة، ابعت بوكسات المؤثرين، وشغّل عداد تنازلي."
   },
   {
    "en": "The day: the list gets in first, then everyone, then a low stock story at night.",
    "ar": "يوم الإطلاق: القايمة تدخل الأول، وبعدها الكل، وبالليل ستوري آخر قطع."
   },
   {
    "en": "After: thank the buyers, and chase the cart that was left. The book's sequence is one hour, ten hours, twenty four hours, and the 24 hour email carries 5% off and recovers 10 to 15% of lost sales.",
    "ar": "بعد كده: اشكر اللي اشترى، واطارد السلة المتروكة. ترتيب الكتاب: بعد ساعة، بعد 10 ساعات، بعد 24 ساعة، وإيميل الـ 24 ساعة معاه خصم 5% ويرجّع 10 لـ 15% من المبيعات الضايعة."
   },
   {
    "en": "A caution on this page, not from the book: the book suggests holding stock back so the first drop sells out and looks wanted. Holding stock back is a real tactic; announcing sold out while pieces are on the shelf is a false claim and is not allowed here.",
    "ar": "تحذير على الصفحة دي، مش من الكتاب: الكتاب بيقترح تحجز كمية عشان أول دفعة تخلص وتبان مطلوبة. حجز الكمية تكتيك حقيقي؛ أما إنك تعلن نفدت والقطع موجودة على الرف، ده كلام غير صحيح ومش مسموح هنا.",
    "rule": true
   }
  ],
  "rule": false
 },
 {
  "t_en": "Paid adverts",
  "t_ar": "الإعلانات المدفوعة",
  "ch": "Book, chapter 27",
  "p_en": "The book's numbers for running adverts on Facebook and Instagram, and the ones it says to ignore.",
  "p_ar": "أرقام الكتاب في إدارة إعلانات فيسبوك وانستجرام، والأرقام اللي بيقول تجاهلها.",
  "items": [
   {
    "en": "Goal: sales only. Traffic or engagement buys clicks from people who never buy.",
    "ar": "الهدف: مبيعات بس. الترافيك أو التفاعل بيجيب ناس بتضغط وما بتشتريش.",
    "rule": true
   },
   {
    "en": "Split the budget 70% to people who do not know you, 20% to people who visited or left a cart, 10% to people who already bought.",
    "ar": "اقسم الميزانية 70% لناس ما تعرفكش، 20% لناس زارت أو سابت سلة، 10% لناس اشترت قبل كده.",
    "rule": true
   },
   {
    "en": "The numbers to watch: ROAS, what came back for every pound spent. The book's floor is 3. Break-even for clothes is about 1.8 to 2.0. A cost per order above the profit on one piece loses money.",
    "ar": "الأرقام اللي تتابعها: العائد على الإنفاق، يعني كل جنيه رجّع كام. حد الكتاب 3. نقطة التعادل في الملبس حوالي 1.8 لـ 2.0. وتكلفة الطلب لو أعلى من ربح القطعة يبقى بتخسر."
   },
   {
    "en": "Do not touch a campaign for three days, or until it has spent three times the expected cost of one sale. Early changes send the algorithm back to the start.",
    "ar": "ما تلمسش الحملة تلات أيام، أو لحد ما تصرف تلات أضعاف تكلفة البيعة المتوقعة. التدخل المبكر بيرجّع الخوارزمية من الأول.",
    "rule": true
   },
   {
    "en": "Trust the whole shop, not the platform: total site sales divided by total advert spend is the honest number when the platform under-reports.",
    "ar": "اعتمد على المتجر كله مش على المنصة: إجمالي مبيعات الموقع مقسوم على إجمالي صرف الإعلانات هو الرقم الصادق لما المنصة تبلّغ أقل."
   },
   {
    "en": "If fewer than 20 in every 100 stop on the first three seconds, the opening is the problem, not the audience.",
    "ar": "لو أقل من 20 من كل 100 وقفوا على أول تلات ثواني، المشكلة في الافتتاحية مش في الجمهور.",
    "rule": true
   }
  ],
  "rule": false
 },
 {
  "t_en": "Influencers",
  "t_ar": "المؤثرين",
  "ch": "Book, chapter 28",
  "p_en": "Who the book says to work with, how to check them before sending anything, and the deal it recommends.",
  "p_ar": "الكتاب بيقول تشتغل مع مين، وإزاي تفحصهم قبل ما تبعت حاجة، والاتفاق اللي بينصح بيه.",
  "items": [
   {
    "en": "Micro accounts, 10 thousand to 100 thousand followers, are the target: their audience trusts them like friends, the niche is clear, engagement is high, and they accept a free piece.",
    "ar": "حسابات المايكرو، من 10 آلاف لـ 100 ألف متابع، هي الهدف: جمهورهم بيثق فيهم كأصحاب، النيش واضح، التفاعل عالي، وبيقبلوا قطعة هدية.",
    "rule": true
   },
   {
    "en": "Nano accounts, under 10 thousand, are the book's hidden treasure and will work for one piece.",
    "ar": "حسابات النانو، أقل من 10 آلاف، هي الكنز المخفي في الكتاب وبتشتغل مقابل قطعة واحدة."
   },
   {
    "en": "Check before you send: engagement under 1.5% is dead or bought, look for 3% and above on a micro account. Read the comments, real people ask about size and where to buy. If 40% of the audience is outside Egypt, walk away.",
    "ar": "افحص قبل ما تبعت: تفاعل أقل من 1.5% يبقى حساب ميت أو مشترى، ودوّر على 3% وفوق في المايكرو. اقرا الكومنتات، الناس الحقيقية بتسأل عن المقاس ومنين. ولو 40% من الجمهور بره مصر، امشي.",
    "rule": true
   },
   {
    "en": "Start with a gift, no strings. Then move the ones who sold to a code: 10% off for their audience and 10% commission for them.",
    "ar": "ابدأ بهدية من غير التزامات. وبعدين اللي بيبيع منهم انقلهم لكود: خصم 10% لجمهورهم و10% عمولة لهم."
   },
   {
    "en": "Agree reuse rights for six months, so their video can run as your own advert. The book says that video beats a studio advert ten times over.",
    "ar": "اتفق على حق إعادة الاستخدام ست شهور، عشان الفيديو بتاعهم يشتغل إعلان من حسابك. الكتاب بيقول الفيديو ده أقوى من إعلان استوديو بعشر مرات.",
    "rule": true
   },
   {
    "en": "Seed thirty boxes in the same week, not one a month, so the target customer sees the brand everywhere at once.",
    "ar": "ابعت 30 بوكس في نفس الأسبوع، مش واحد كل شهر، عشان العميل المستهدف يشوف البراند في كل حتة مرة واحدة."
   }
  ],
  "rule": false
 },
 {
  "t_en": "Not in the book",
  "t_ar": "اللي مش في الكتاب",
  "ch": "What was left out, and why",
  "p_en": "So you know what you are not getting here. These subjects were looked for and the book does not cover them, so nothing was written rather than guessed.",
  "p_ar": "عشان تعرف إيه اللي مش هتلاقيه هنا. المواضيع دي اتفحصت والكتاب مش بيتكلم عنها، فمحطّيناش حاجة بدل ما نخمّن.",
  "items": [
   {
    "en": "Selling wholesale, or to shops and trade buyers: the book only covers the wholesale market as a place to buy fabric, not as a place to sell.",
    "ar": "البيع بالجملة، أو للمحلات وتجار الجملة: الكتاب بيتكلم عن سوق الجملة كمكان تشتري منه قماش، مش كمكان تبيع فيه.",
    "rule": true
   },
   {
    "en": "Email marketing beyond the abandoned cart, search adverts, and pricing by competitor: not covered.",
    "ar": "التسويق بالإيميل غير السلة المتروكة، وإعلانات البحث، والتسعير على أساس المنافس: مش موجود."
   },
   {
    "en": "Nothing on this page is invented. Every line above is the book's own advice, with its chapter.",
    "ar": "مفيش حاجة على الصفحة دي متألفة. كل سطر فوق نصيحة الكتاب نفسه، ومعاها فصله.",
    "rule": true
   }
  ],
  "rule": false
 }
];
  function bmCss() {
    if (document.getElementById('bmCss')) return;
    var st = document.createElement('style'); st.id = 'bmCss';
    st.textContent = '.bml{list-style:none;padding:0;margin:8px 0 0}' +
      '.bml>li{border-inline-start:3px solid transparent;padding:6px 0 6px 10px;margin:0 0 6px}' +
      '.bml>li.bmr{border-inline-start-color:var(--gold)}' +
      '.bmar{display:block;direction:rtl;text-align:start;opacity:.88;margin-top:2px}' +
      '.bmp{margin:0;font-size:13px;opacity:.82}' + '.cbstep{display:flex;align-items:center;gap:6px;margin:0 0 10px}.cbstep span{width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:12px;border:1px solid var(--line);opacity:.6}.cbstep span.now{background:var(--gold);color:#16110a;border-color:var(--gold);opacity:1}.cbstep span.done{background:rgba(184,137,47,.2);opacity:1}.cbstep b{margin-inline-start:6px;font:600 14px Georgia,serif}' + '.cbopt{display:block;border:1px solid var(--line);border-radius:10px;padding:6px 10px;margin:0 0 6px;cursor:pointer;font-size:12.5px;line-height:1.3}' +
      '.cbopt input{width:14px!important;height:14px!important;min-width:0;margin:0 6px 0 0;padding:0;vertical-align:-2px}' +
      '.cbopt b{font-weight:600;font-size:12.5px}' +
      '.cbopt .bmar{display:block;font-size:11px;opacity:.6;margin:1px 0 0}' +
      '.cbopt small{display:block;font-size:11px;opacity:.55;margin:1px 0 0;line-height:1.25}' +
      '.cbopt:hover{border-color:var(--gold)}.cbpost{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 12px}.cbph{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.cbcap{white-space:pre-wrap;background:rgba(184,137,47,.07);border:1px solid var(--line);border-radius:8px;padding:8px;font-size:13px;margin:4px 0 10px}.cbprompt{background:rgba(0,0,0,.04);font-family:ui-monospace,monospace;font-size:12px}.cbfile{cursor:pointer}' +
      '.cbstat{margin-inline-start:auto;font-size:11px;padding:2px 8px;border-radius:20px;border:1px solid var(--line)}' +
      '.cbstat.ok{background:rgba(45,140,80,.14);border-color:rgba(45,140,80,.5)}' +
      '.cbstat.wait{background:rgba(184,137,47,.12)}' +
      '.cbmedia{width:100%;max-width:320px;border-radius:10px;display:block;margin:6px 0;border:1px solid var(--line)}' +
      '.cbempty{max-width:320px;border:1px dashed var(--line);border-radius:10px;padding:18px;text-align:center;opacity:.65;font-size:13px;margin:6px 0}' +
      '.cbvers{margin:4px 0 8px;font-size:12px}.cbvers summary{cursor:pointer;opacity:.8}' +
      '.cbmore{margin-top:6px}.cbmore summary{cursor:pointer;font-weight:600}' +
      '.cbshots{margin:4px 0 10px;padding-inline-start:20px}.cbshots li{margin:0 0 4px}' +
      '.cbidea{margin:10px 0 6px;border-top:1px dashed var(--line);padding-top:10px}' +
      '.cbl b{display:block;font-size:13px}.cbl .bmar{font-size:12px;opacity:.8}' +
      '.cbidea textarea{width:100%;box-sizing:border-box;margin:6px 0}.cbfab{min-width:200px}' +
      '.cbgrid{display:grid;grid-template-columns:1fr;gap:10px}' +
      '@media(min-width:700px){.cbgrid{grid-template-columns:1fr 1fr}}' +
      '.cbjson{max-height:220px;overflow:auto;background:rgba(0,0,0,.05);border:1px solid var(--line);border-radius:8px;padding:8px;font-size:11.5px;white-space:pre;direction:ltr;text-align:start;margin:4px 0}';
    document.head.appendChild(st);
  }
  function bmItem(it) {
    return '<li' + (it.rule ? ' class="bmr"' : '') + '><span>' + esc(it.en) + '</span><span class="bmar" dir="rtl">' + esc(it.ar) + '</span></li>';
  }
  function bmSection() {
    bmCss();
    var intro = '<div class="note" style="margin:0 0 10px"><b>From the book.</b> ' +
      esc('What the book on clothing brands says about selling and marketing, in its own order, with the chapter for each part. Every rule is marked. Nothing here is invented, and nothing here asks you to promise what you cannot deliver.') +
      '<span class="bmar" dir="rtl">' + esc('اللي الكتاب بيقوله عن البيع والتسويق، بترتيبه، ومع كل جزء فصله. كل قاعدة معلّمة. مفيش حاجة متألفة، ومفيش حاجة بتطلب منك توعد بحاجة مش هتقدر تعملها.') + '</span></div>';
    var body = intro + BMKT.map(function (b, i) {
      var items = '<ul class="bml">' + b.items.map(bmItem).join('') + '</ul>';
      var head = '<p class="bmp"><span>' + esc(b.p_en) + '</span><span class="bmar" dir="rtl">' + esc(b.p_ar) + '</span></p>';
      var chT = isAr() ? String(b.ch || '').replace(/^Book, chapter 7 and the care label chapter$/, 'الكتاب، فصل 7 وفصل كارت العناية').replace(/^Book, chapter /, 'الكتاب، فصل ').replace(/^Book, /, 'الكتاب، ') : b.ch;
      return sec('bm' + i, L(b.t_ar || b.t_en, b.t_en) + ' <small style="opacity:.55">· ' + esc(chT) + '</small>', head + items, i === 0);
    }).join('');
    return sec('bookmkt', L('من الكتاب: البيع والتسويق', 'From the book: selling and marketing'), body, false);
  }

  /* ---------- campaign builder: four questions in, a full plan out ----------
     Written for someone who has never run a campaign. It asks four things, explains each
     choice in plain words, and builds the plan from the book's own rules: the four content
     pillars, the hook, the shots, the caption, the 70/20/10 budget split.
     It does not make video or images. It writes the prompt to paste into a generator and
     keeps the finished file on the post, and it says so on the page. */
  var CB = { step: 1, product: '', audience: '', budget: 0, start: '', end: '', plan: null, saved: null };
  var CBA = [
    ['main', 'Men 20-40 in Cairo and Giza, office and university', 'رجالة من 20 لـ 40 في القاهرة والجيزة، شغل وجامعة',
     'The book says start with one person, not everyone. This is the group your photos already speak to.', 'الكتاب بيقول ابدأ بشخص واحد مش الكل. دي الفئة اللي صورك بتتكلم معاها أصلا.'],
    ['young', 'Students and younger buyers, 18-25, streetwear', 'طلبة وصغيرين، 18 لـ 25، ستريت وير',
     'Cheaper pieces, faster trends, and the book says TikTok is where they are.', 'قطع أرخص وترند أسرع، والكتاب بيقول تيك توك هو مكانهم.'],
    ['gift', 'Gift buyers, buying for someone else', 'ناس بتشتري هدية لحد تاني',
     'The buyer is not the wearer, so size and packaging matter more than styling.', 'اللي بيشتري مش اللي هيلبس، فالمقاس والتغليف أهم من التنسيق.'],
    ['repeat', 'People who already bought from you', 'ناس اشترت منك قبل كده',
     'The book gives them 10% of the budget: the cheapest sale you will ever make.', 'الكتاب بيديهم 10% من الميزانية: أرخص بيعة هتعملها.']
  ];
  var CBHOOK = {
    launch: ['Do not buy a new shirt before you see this one', 'The shirt we made for {name}, and why it took three tries', 'A look inside the box before anyone else sees it'],
    offer: ['{name} was {old}. Today it is {price}', 'We made too many, so this is on you', 'The same shirt, a price that will not stay'],
    bts: ['This is how {name} is cut before it is sewn', 'The part of the shirt nobody photographs', 'You can hear the scissors through the phone'],
    style: ['Three ways to wear {name} without looking like you tried', 'One shirt, one week of outfits', 'Casual to smart with the same piece'],
    story: ['The factory that got our first 100 pieces wrong', 'Why we started with one shirt only', 'The first time I saw someone wearing it in the street'],
    sensory: ['Turn the sound on for this one', 'The weight of the fabric in one shot', 'Packing an order from Giza to Alexandria']
  };
  var CBSHOTS = {
    launch: ['Open on the shirt on a hanger, then cut to a hand turning it so the back shows', 'Macro of the neck and the stitching, slow', 'Model walking towards the camera, plain background', 'Close on the price card, then the logo'],
    offer: ['Show the old price crossed on screen, then the new one', 'The same piece on the model, two colours side by side', 'Quick cuts of the fabric so the quality is not in doubt', 'End on the call to action in the caption'],
    bts: ['Scissors cutting fabric, close, sound on', 'The logo being embroidered, macro', 'Folding and packing an order with the receipt', 'A finished stack of shirts, shot from above'],
    style: ['One piece, three looks: office, street, evening', 'Close on the shoes and trousers so the shirt stays the star', 'Model moving so the fabric falls naturally', 'Front, back and side in the same light'],
    story: ['You talking to the camera, phone at eye level', 'Old photos or the first sample on screen', 'A cut to today\u2019s finished shirt', 'A plain end card with the shop name'],
    sensory: ['Box opening, sound on', 'Steam from the iron over the fabric, macro', 'A hand pressing the fabric so the weight shows', 'The label and the stitching, very close']
  };
  var CBSHOTPHONE = {
    launch: ['Hang the shirt by a window in daylight. Walk round it once, slowly, ten seconds.', 'Hold the phone close to the neck and the stitching, five seconds, no zoom.', 'Lay the shirt flat and pass the phone over it once, slowly.'],
    offer: ['Put the shirt on the hanger, then on you. Ten seconds each.', 'Film the fabric in your hand: squeeze it and let it go, five seconds.', 'Film the label close up, five seconds.'],
    bts: ['Film your hands cutting or folding, phone close, twenty seconds.', 'Film the iron steaming over the fabric, ten seconds.', 'Film one order being packed, twenty seconds.'],
    style: ['Wear the shirt, then change one thing: trousers, shoes, a jacket. Ten seconds each look.', 'Walk towards the phone and turn once, ten seconds.', 'Stand still in daylight and turn slowly so the front and back both show.'],
    story: ['Sit facing a window and talk to the phone for thirty seconds about why you started.', 'Hold the first sample or the old photo up to the camera, five seconds.', 'End on the finished shirt in your hands.'],
    sensory: ['Open the box next to the phone, sound on, ten seconds.', 'Iron the shirt and let the steam cross the lens, ten seconds.', 'Press the fabric with your thumb and hold, five seconds.']
  };
  var CBPILLAR = [
    ['launch', 'Launch', 'إطلاق', 'The piece is new or has an offer, so the first post says what it is and what it costs.'],
    ['bts', 'Behind the scenes', 'كواليس', 'The book says this proves quality without saying a word.'],
    ['style', 'Styling and teaching', 'تنسيق وتعليم', 'It answers the customer\u2019s real question: what do I wear it with?'],
    ['story', 'The founder\u2019s story', 'حكاية المؤسس', 'People trust a person more than a logo.'],
    ['sensory', 'Sound and texture', 'صوت وملمس', 'Cloth is bought by touch, so give the screen the closest thing to it.']
  ];
  function cbEsc(s) { return esc(s); }
  function cbAud(id) { for (var i = 0; i < CBA.length; i++) if (CBA[i][0] === id) return CBA[i]; return CBA[0]; }
  function cbDays() {
    if (!CB.start || !CB.end) return 0;
    var a = new Date(CB.start + 'T12:00:00'), b = new Date(CB.end + 'T12:00:00');
    return Math.max(0, Math.round((b - a) / 864e5) + 1);
  }
  function cbProduct() {
    if (!CB.product) return null;
    for (var i = 0; i < (window.__mkProds || []).length; i++) if (String(window.__mkProds[i].id) === String(CB.product)) return window.__mkProds[i];
    return null;
  }
  function cbPrompt(p, pillar, lang, pv) {
    var nm = pv ? pv.name : 'the shirt';
    var base = 'Photograph the actual product, ' + nm + '. Plain light beige background, soft even light, no hard shadows. Show the fabric texture and the stitching clearly. Keep the real colour exactly as it is; do not change the colour and do not smooth the fabric until it looks plastic. No invented logos, no text on the image, no watermark. ';
    var byP = {
      launch: 'Front view, full piece, then a close macro of the neck and stitching. Vertical 4:5.',
      offer: 'The piece on a plain background with space on one side for a price card. Vertical 4:5.',
      bts: 'Documentary feel, hands at work, shallow depth of field, natural window light. Vertical 9:16.',
      style: 'One piece, three complete looks, same light in all three. Vertical 4:5.',
      story: 'A calm portrait of the founder holding the piece, plain wall behind. Vertical 4:5.',
      sensory: 'Extreme close-up of the weave and the seam, raking light so the texture shows. Vertical 9:16.'
    };
    var vid = 'For video: 15 to 30 seconds, vertical, phone-shot feel. First 3 seconds: ' + (p.hook || '') + ' Then the shots listed. Change the angle every 3 to 5 seconds. No captions burned in.';
    return base + (byP[pillar] || '') + ' ' + vid;
  }
  function cbBuild() {
    var p = cbProduct(), pvv = p ? pv(p, 'en') : { name: 'the collection', price: '', old: '', stock: '', sizes: '' };
    var days = cbDays(), n = Math.min(12, Math.max(3, Math.ceil(days / 2)));
    var sale = p && p.sale_price && Number(p.sale_price) < Number(p.price);
    var low = p && p.stock != null && Number(p.stock) > 0 && Number(p.stock) <= 10;
    var first = sale ? 'offer' : (low ? 'offer' : 'launch');
    var order = [first, 'bts', 'style', 'story', 'sensory'];
    var posts = [], i;
    for (i = 0; i < n; i++) {
      var d = new Date(CB.start + 'T12:00:00'); d.setDate(d.getDate() + Math.round(i * (days - 1) / Math.max(1, n - 1)));
      var iso = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
      var pil = order[i % order.length];
      var chans = ['instagram', 'tiktok', 'instagram', 'facebook', 'tiktok'];
      var hk = CBHOOK[pil] || CBHOOK.launch;
      var hook = fill(hk[i % hk.length], pvv);
      var tplKey = pil === 'bts' ? 'story' : pil === 'style' ? 'style' : pil === 'sensory' ? 'story' : pil === 'offer' ? 'offer' : 'launch';
      posts.push({
        date: iso, pillar: pil, channel: chans[i % chans.length], hook: hook,
        shots: (CBSHOTS[pil] || []).slice(0, 4),
        capAr: fill(TPL[tplKey].ar, pv(p || {}, 'ar')) + '\n\n' + hashtags('ar'),
        capEn: fill(TPL[tplKey].en, pv(p || {}, 'en')) + '\n\n' + hashtags('en'),
        media: null, versions: [],
        shotsPhone: (CBSHOTPHONE[pil] || []).slice(0, 3)
      });
    }
    posts.forEach(function (x) { x.prompt = cbPrompt(x, x.pillar, 'en', pvv); });
    var b = Number(CB.budget) || 0, per = days ? Math.round(b / days) : 0;
    var aud = cbAud(CB.audience);
    CB.plan = {
      product: p ? (p.name_en || p.name_ar) : 'The whole collection',
      productAr: p ? (p.name_ar || p.name_en) : 'كل الكوليكشن',
      audience: aud[1], audienceAr: aud[2], why: aud[3], whyAr: aud[4],
      budget: b, days: days, perDay: per, posts: posts,
      angle: sale ? 'The price moved, so lead with the price and prove the quality in the same post.'
        : low ? 'Few pieces left, so lead with scarcity and show the piece in detail.'
          : 'The piece is new, so lead with what it is made of and let the fabric do the selling.',
      angleAr: sale ? 'السعر اتغير، فابدأ بالسعر وأثبت الجودة في نفس البوست.'
        : low ? 'القطع قليلة، فابدأ بالإلحاح واعرض القطعة بتفصيل.'
          : 'القطعة جديدة، فابدأ بالخامة وسيب القماش يبيع.',
      split: [['Cold audience, people who do not know you', 0.7], ['Retargeting, visitors and left carts', 0.2], ['People who already bought', 0.1]]
    };
    CB.step = 5;
    return CB.plan;
  }
  function cbStepHtml() {
    var s = CB.step;
    var bar = '<div class="cbstep">' + [1, 2, 3, 4].map(function (n) {
      return '<span class="' + (s > n ? 'done' : s === n ? 'now' : '') + '">' + n + '</span>';
    }).join('') + '<b>' + (s <= 4 ? L('خطوة ' + s + ' من 4', 'Step ' + s + ' of 4') : L('خطتك', 'Your plan')) + '</b></div>';
    var h = bar;
    if (s === 1) {
      h += '<h4>' + L('١. بتبيع إيه؟', '1. What are you selling?') + '</h4><p class="help">' + L('ده اللي بيحدد الصور، والحقائق اللي في الكابشن، والوعود اللي مسموح تقولها. اختار قطعة واحدة أو الكولكشن كله.', 'This decides the photos, the facts in the caption and the claims you are allowed to make. Pick one piece, or the whole collection.') + '</p>' +
        '<select id="cbp"><option value="">' + L('الكولكشن كله', 'The whole collection') + '</option>' + (window.__mkProds || []).map(function (p) {
          return '<option value="' + p.id + '"' + (String(CB.product) === String(p.id) ? ' selected' : '') + '>' + cbEsc(p.name_en || p.name_ar) + (p.price ? ' - ' + Number(p.price) + ' EGP' : '') + '</option>';
        }).join('') + '</select>' +
        '<div class="rowf"><button class="b p" id="cbn1">' + L('التالي', 'Next') + '</button></div>';
    } else if (s === 2) {
      h += '<h4>' + L('٢. لمين؟', '2. Who is it for?') + '</h4><p class="help">' + L('الكتاب بيقول شخص واحد، مش الناس كلها. كل اختيار تحت بيغيّر القناة والافتتاحية، والسطر اللي تحته بيقول ليه.', 'The book says one person, not everyone. Each choice below changes the channel and the hook, and the line under it says why.') + '</p>' +
        CBA.map(function (a) {
          return '<label class="cbopt"><input type="radio" name="cba" value="' + a[0] + '"' + (CB.audience === a[0] ? ' checked' : '') + '> <b>' + cbEsc(a[1]) + '</b><span class="bmar" dir="rtl">' + cbEsc(a[2]) + '</span><small>' + cbEsc(a[3]) + '</small><small class="bmar" dir="rtl">' + cbEsc(a[4]) + '</small></label>';
        }).join('') +
        '<div class="rowf"><button class="b" id="cbb2">' + L('رجوع', 'Back') + '</button><button class="b p" id="cbn2">' + L('التالي', 'Next') + '</button></div>';
    } else if (s === 3) {
      h += '<h4>' + L('٣. إجمالي ميزانية الإعلان للحملة دي كام؟', '3. What is the total advert budget for this campaign?') + '</h4><p class="help">' + L('الرقم اللي تكتبه هو <b>إجمالي الحملة كلها</b>، مش شهر ومش يوم. فلوس إعلانات بس، مش التيشيرتات. الكتاب بيقسمها ٧٠٪ لناس ما تعرفكش، و٢٠٪ لناس زارت أو سابت سلة، و١٠٪ لناس اشترت قبل كده، وبيحذر إن أقل من حوالي ١٠٠ جنيه في اليوم المنصة ما بتتعلمش منها حاجة.', 'The number you type is the <b>total for the whole campaign</b>, not a month and not a day. It is only the advert money, not the shirts. The book splits it 70% to people who do not know you, 20% to people who visited or left a cart, 10% to people who already bought, and it warns that below about 100 EGP a day the platform has nothing to learn from.') + '</p>' +
        '<div class="row"><div><label>' + L('إجمالي الحملة كلها (ج.م)', 'Total for the whole campaign (EGP)') + '</label><input id="cbb" type="number" min="0" inputmode="numeric" value="' + (CB.budget || '') + '"></div></div>' +
        '<p class="help" id="cbper"></p>' +
        '<div class="rowf"><button class="b" id="cbb3">' + L('رجوع', 'Back') + '</button><button class="b p" id="cbn3">' + L('التالي', 'Next') + '</button></div>';
    } else if (s === 4) {
      h += '<h4>' + L('٤. إمتى؟', '4. When?') + '</h4><p class="help">' + L('الخطة بتحط بوست كل يومين على التواريخ دي، بحد أقصى اتناشر بوست. الحملات الأقصر بتنجح أكتر في أول تجربة.', 'The plan puts one post every two days across these dates, up to twelve. Shorter campaigns work better for a first try.') + '</p>' +
        '<div class="row"><div><label>' + L('من', 'From') + '</label>' + TGDate.html({ id: 'cbs', value: CB.start || TGDate.todayIso() }) + '</div><div><label>' + L('لحد', 'To') + '</label>' + TGDate.html({ id: 'cbe', value: CB.end || TGDate.todayIso() }) + '</div></div>' +
        '<p class="help" id="cbperday"></p>' +
        '<div class="rowf"><button class="b" id="cbb4">' + L('رجوع', 'Back') + '</button><button class="b p" id="cbbuild">' + L('اعمل الخطة', 'Build the plan') + '</button></div>';
    }
    return h;
  }
  function cbPlanHtml() {
    var P = CB.plan; if (!P) return cbStepHtml();
    var h = '<div class="cbstep"><span class="done">1</span><span class="done">2</span><span class="done">3</span><span class="done">4</span><b>Your plan</b></div>';
    h += '<div class="note okb"><b>' + cbEsc(P.product) + '</b> for <b>' + cbEsc(P.audience) + '</b>, ' + P.days + ' days, ' + P.budget + ' EGP of adverts.' +
      '<span class="bmar" dir="rtl">' + cbEsc(P.productAr) + ' لـ ' + cbEsc(P.audienceAr) + '، ' + P.days + ' يوم، و' + P.budget + ' جنيه إعلانات.</span></div>';
    h += '<h4>' + L('الزاوية', 'The angle') + '</h4><p>' + cbEsc(P.angle) + '</p><p class="bmar" dir="rtl">' + cbEsc(P.angleAr) + '</p><p class="help">' + L('ليه الجمهور ده: ', 'Why this audience: ') + cbEsc(P.why) + '</p><p class="help bmar" dir="rtl">' + cbEsc(P.whyAr) + '</p>';
    h += '<h4>' + L('الفلوس رايحة فين', 'Where the money goes') + '</h4><p><b>' + P.budget + ' ' + L('جنيه إجمالي للحملة', 'EGP in total for the campaign') + '</b>' + L('، يعني ' + P.perDay + ' جنيه في اليوم على ' + P.days + ' يوم.', ', which is ' + P.perDay + ' EGP a day over ' + P.days + ' days.') + '</p>' +
      '<p class="bmar" dir="rtl">' + P.budget + ' جنيه إجمالي للحملة، يعني ' + P.perDay + ' جنيه في اليوم على ' + P.days + ' يوم.</p>' +
      '<div class="tw"><table class="tbl"><tr><th>' + L('مين', 'Who') + '</th><th>' + L('النسبة', 'Share') + '</th><th>' + L('المبلغ (ج.م من إجمالي الحملة)', 'Amount (EGP, campaign total)') + '</th><th>' + L('بيجيب إيه', 'What it buys') + '</th></tr>' +
      P.split.map(function (r, ri) {
        /* the last line takes the remainder so the three lines add up to the campaign budget */
        var amt = (ri === P.split.length - 1) ? Math.max(0, P.budget - P.split.slice(0, ri).reduce(function (t2, x) { return t2 + Math.round(P.budget * x[1]); }, 0)) : Math.round(P.budget * r[1]);
        var buys = r[1] === 0.7 ? L('ناس جديدة. فيديوهات وصور للمنتج.', 'New people. Videos and product shots.') : r[1] === 0.2 ? L('ناس زارت وما اشترتش. رد على الاعتراض: المقاس، التوصيل، السعر.', 'People who visited and did not buy. Answer the objection: size, delivery, price.') : L('نزلة جديدة بتتعلن لناس واثقة فيك أصلاً.', 'A new drop announced to people who already trust you.');
        return '<tr><td>' + (isAr() ? ({'Cold audience, people who do not know you':'جمهور بارد، ناس ما تعرفكش','Retargeting, visitors and left carts':'ريتارجتنج، زوار وسلات متروكة','People who already bought':'ناس اشترت قبل كده'}[r[0]] || r[0]) : r[0]) + '</td><td>' + Math.round(r[1] * 100) + '%</td><td>' + amt + L(' ج.م', ' EGP') + '</td><td>' + buys + '</td></tr>';
      }).join('') + '</table></div>' +
      '<p class="help">' + L('الكتاب بيقول ما تحكمش على حملة قبل تلات أيام أو قبل ما تصرف تلاتة أضعاف تكلفة بيعة واحدة، والرقم اللي تتابعه هو اللي رجع مقابل كل جنيه: ٣ وأكتر كويس، وحوالي ١.٨ لـ ٢.٠ يعني تعادل في الملابس.', 'The book says do not judge a campaign before three days or before it has spent three times the cost of one sale, and the number to watch is what came back for every pound: 3 and above is healthy, about 1.8 to 2.0 is break-even in clothes.') + '</p>';
    var withMedia = P.posts.filter(function (x) { return !!x.media; }).length;
    h += '<h4>' + L('البوستات', 'The posts') + '</h4>' +
      '<p class="help">' + L('بوست كل يومين. كل واحد بيقول تصور إيه بالموبايل، والافتتاحية اللي تبدأ بيها، والكابشن بالعربي والإنجليزي. ارفع الصورة أو الفيديو النهائي على البوست ويفضل مع الحملة.', 'One post every two days. Each one says what to film on your phone, the hook to open with, and the caption in both languages. Attach the finished picture or video to the post and it stays with the campaign.') + '</p>' +
      '<div class="note ' + (withMedia === P.posts.length ? 'okb' : '') + '"><b>Creatives: ' + withMedia + ' of ' + P.posts.length + ' attached.</b> ' +
      (withMedia === P.posts.length ? 'Every post has a picture or a video.' : (P.posts.length - withMedia) + ' still waiting: ' + P.posts.filter(function (x) { return !x.media; }).map(function (x) { return x.date; }).join(', ') + '.') +
      '<span class="bmar" dir="rtl">الصور والفيديوهات: ' + withMedia + ' من ' + P.posts.length + ' مرفوعة.' + (withMedia === P.posts.length ? ' كل بوست معاه صورة أو فيديو.' : ' فاضل ' + (P.posts.length - withMedia) + ' لسه مستنيين.') + '</span></div>';
    h += P.posts.map(function (p, i) {
      var pil = CBPILLAR.filter(function (x) { return x[0] === p.pillar; })[0] || CBPILLAR[0];
      var isVid = p.media && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(p.media);
      var prev = p.media
        ? (isVid ? '<video class="cbmedia" src="' + cbEsc(p.media) + '" controls preload="metadata"></video>'
          : '<img class="cbmedia" alt="" src="' + cbEsc(p.media) + '">')
        : '<div class="cbempty">' + L('مفيش صورة أو فيديو لسه', 'No picture or video yet') + '</div>';
      var vers = (p.versions && p.versions.length)
        ? '<details class="cbvers"><summary>' + p.versions.length + ' earlier version' + (p.versions.length > 1 ? 's' : '') + ' kept</summary><ul>' +
          p.versions.map(function (v) { return '<li><a href="' + cbEsc(v.url) + '" target="_blank" rel="noopener">' + cbEsc(v.name || 'file') + '</a> <small>' + cbEsc((v.at || '').slice(0, 16).replace('T', ' ')) + '</small></li>'; }).join('') + '</ul></details>'
        : '';
      return '<div class="cbpost' + (p.media ? ' hasmed' : '') + '"><div class="cbph"><b>' + (i + 1) + '. ' + p.date + '</b> <span class="tag">' + p.channel + '</span> <span class="tag">' + pil[1] + '</span>' +
        '<span class="cbstat ' + (p.media ? 'ok' : 'wait') + '">' + (p.media ? L('الصورة أو الفيديو مرفوع', 'Creative attached') : L('مستني صورة أو فيديو', 'Waiting for a creative')) + '</span></div>' +
        '<p class="help">' + cbEsc(pil[3]) + '</p>' +
        prev + vers +
        '<div class="rowf"><label class="b p cbfile">' + (p.media ? L('استبدله', 'Replace it') : L('ارفع الصورة أو الفيديو', 'Attach the picture or video')) + '<input type="file" accept="image/*,video/*" data-cbfile="' + i + '" hidden></label>' +
        (p.media ? '<a class="b" href="' + cbEsc(p.media) + '" target="_blank" rel="noopener">' + L('افتحه', 'Open it') + '</a>' : '') + '</div>' +
        '<p><b>' + L('تصور إيه بالموبايل:', 'What to film on your phone:') + '</b></p><ol class="cbshots">' + (p.shotsPhone || []).map(function (x) { return '<li>' + cbEsc(x) + '</li>'; }).join('') + '</ol>' +
        '<p><b>' + L('ابدأ بـ:', 'Open with:') + '</b> ' + cbEsc(p.hook) + '</p>' +
        cbToolHint(true) +
        cbIdeaHtml(i) +
        '<details class="cbmore"><summary>' + L('الكابشن والهاشتاجات والبرومبت الاختياري', 'Caption, hashtags and the optional generator prompt') + '</summary>' +
        '<p><b>' + L('الكابشن بالعربي:', 'Caption (AR):') + '</b></p><div class="cbcap" dir="rtl">' + cbEsc(p.capAr) + '</div>' +
        '<p><b>' + L('الكابشن بالإنجليزي:', 'Caption (EN):') + '</b></p><div class="cbcap">' + cbEsc(p.capEn) + '</div>' +
        '<p><b>If you ever use an image or video generator, this is the prompt to paste. You do not need one: a picture or a clip from your phone is enough.</b></p><div class="cbcap cbprompt">' + cbEsc(p.prompt) + '</div>' +
        '<div class="rowf"><button class="b" data-cbcopy="' + i + '">' + L('انسخ البرومبت', 'Copy the prompt') + '</button><button class="b" data-cbcap="' + i + '">' + L('انسخ الكابشن', 'Copy the caption') + '</button></div>' +
        '</details></div>';
    }).join('');
    h += '<div class="note"><b>What this page does not do:</b> it does not make the video or the picture. There is no generation service connected to the store, so the prompt above is what you paste into a tool you have an account with, and the file you get back goes on the post with the button above. If you get an account with a generator later, it can be wired in here.' +
      '<span class="bmar" dir="rtl">الصفحة دي مش بتعمل الفيديو ولا الصورة. مفيش خدمة توليد متوصلة بالمتجر، فالبرومبت اللي فوق هو اللي تنسخه في أداة عندك حساب عليها، والملف اللي بيرجع تحطه على البوست بالزرار اللي فوق. ولو عملت حساب في خدمة توليد بعدين، ينفع يتوصل هنا.</span></div>';
    h += '<div class="rowf"><button class="b p" id="cbsave">' + L('ضيف البوستات للتقويم', 'Add the posts to the calendar') + '</button><button class="b" id="cbnew">' + L('ابدأ من جديد', 'Start again') + '</button></div>';
    h += '<div class="rowf" style="margin-top:8px"><button class="b" data-cbexp="pdf|en">PDF English</button><button class="b" data-cbexp="pdf|ar">PDF عربي</button><button class="b" data-cbexp="xlsx|en">Excel English</button><button class="b" data-cbexp="xlsx|ar">Excel عربي</button></div>';
    h += '<p class="help">' + L('الملف بياخد الخطة كلها باللوجو، بأي لغة، عشان تشتغل منها بعيد عن الشاشة.', 'The export carries the whole plan with the logo, in either language, so you can work from it away from the screen.') + '</p>';
    return h;
  }
  function cbDraw() {
    var box = document.getElementById('cbo'); if (!box) return;
    box.innerHTML = (CB.step === 5 && CB.plan) ? cbPlanHtml() : cbStepHtml();
    var per = document.getElementById('cbper');
    if (per) {
      var b = Number(CB.budget) || 0, d = cbDays();
      per.textContent = !b ? '' : (d > 0
        ? L('يعني ' + Math.round(b / d) + ' جنيه في اليوم على ' + d + ' يوم، من الإجمالي اللي فوق.', 'That is ' + Math.round(b / d) + ' EGP a day over ' + d + ' days, taken from the total above.')
        : L('الرقم اليومي بيتوقف على عدد الأيام. هتشوفه في الخطوة الجاية لما تحدد التواريخ.', 'The daily figure depends on how many days you run it. You will see it on the next step, once the dates are set.'));
    }
    var pd = document.getElementById('cbperday');
    if (pd) { var b2 = Number(CB.budget) || 0, d2 = cbDays(); pd.textContent = (b2 && d2) ? L(b2 + ' جنيه إجمالي على ' + d2 + ' يوم يعني ' + Math.round(b2 / d2) + ' جنيه في اليوم.', b2 + ' EGP in total over ' + d2 + ' days is ' + Math.round(b2 / d2) + ' EGP a day.') : ''; }
  }
  function cbWire() {
    var root = document.getElementById('mkroot'); if (!root || root.dataset.w === '1') return;
    root.dataset.w = '1';
    var box = document.getElementById('cbo') || root;
    root.addEventListener('click', function (e) {
      var t = e.target;
      if (t.id === 'cbn1') { var sel = document.getElementById('cbp'); CB.product = sel ? sel.value : ''; CB.step = 2; cbDraw(); return; }
      if (t.id === 'cbn2') { var r = root.querySelector('[name=cba]:checked'); if (!r) { alert('Pick one, so the plan knows who it is talking to.'); return; } CB.audience = r.value; CB.step = 3; cbDraw(); return; }
      if (t.id === 'cbn3') { var bi = document.getElementById('cbb'); CB.budget = Number(bi && bi.value) || 0; if (!CB.budget) { alert('Put a number for the advert budget, even a small one.'); return; } CB.step = 4; cbDraw(); return; }
      if (t.id === 'cbb2') { CB.step = 1; cbDraw(); return; }
      if (t.id === 'cbb3') { CB.step = 2; cbDraw(); return; }
      if (t.id === 'cbb4') { CB.step = 3; cbDraw(); return; }
      if (t.id === 'cbbuild') {
        var s = document.getElementById('cbs'), en = document.getElementById('cbe');
        CB.start = s ? s.value : ''; CB.end = en ? en.value : '';
        if (!CB.start || !CB.end) { alert('Pick the first and last day.'); return; }
        if (cbDays() < 3) { alert('Give it at least three days, so the plan has room for more than one post.'); return; }
        cbBuild(); cbDraw(); return;
      }
      if (t.id === 'cbnew') { CB = { step: 1, product: '', audience: '', budget: 0, start: '', end: '', plan: null }; cbDraw(); return; }
      if (t.id === 'cbsave') { cbSave(); return; }
      var cp = t.getAttribute && t.getAttribute('data-cbcopy');
      if (cp != null) { copy(CB.plan.posts[+cp].prompt); toast('Prompt copied'); return; }
      var cc = t.getAttribute && t.getAttribute('data-cbcap');
      if (cc != null) { var p0 = CB.plan.posts[+cc]; copy(p0.capEn + '\n\n---\n\n' + p0.capAr); toast('Caption copied'); return; }
      var mk = t.getAttribute && t.getAttribute('data-cbmake');
      if (mk != null) { cbIdeaRun(mk === '' ? null : +mk); return; }
      var cp2 = t.getAttribute && t.getAttribute('data-cbcopy2');
      if (cp2) { var q2 = cp2.split('|'); var rec = (window.__cbLast || {})[q2[1]]; if (rec) { copy(q2[0] === 'j' ? rec.json : rec.prompt); toast(q2[0] === 'j' ? 'JSON copied' : 'Prompt copied'); } return; }
      var ex = t.getAttribute && t.getAttribute('data-cbexp');
      if (ex) { var q = ex.split('|'); cbExport(q[0], q[1]); return; }
    });
    root.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'cbb') {
        var b = Number(e.target.value) || 0, d = cbDays(), per = document.getElementById('cbper');
        if (per) per.textContent = !b ? '' : (d > 0 ? 'That is ' + Math.round(b / d) + ' EGP a day over ' + d + ' days, taken from the total above.' : 'The daily figure depends on how many days you run it. You will see it on the next step, once the dates are set.');
      }
    });
    root.addEventListener('change', async function (e) {
      var i = e.target.getAttribute && e.target.getAttribute('data-cbfile');
      if (i == null) return;
      var f = e.target.files && e.target.files[0]; if (!f) return;
      if (f.size > 8 * 1024 * 1024) { alert('That file is over 8 MB. A shorter clip or a smaller picture is enough for a post.'); return; }
      try {
        var path = 'campaign/' + Date.now() + '-' + String(f.name).replace(/[^\w.-]/g, '_');
        var up = await sb.storage.from('product-images').upload(path, f);
        if (up.error) throw up.error;
        var url = sb.storage.from('product-images').getPublicUrl(path).data.publicUrl;
        var post = CB.plan.posts[+i];
        if (post.media) { post.versions = post.versions || []; post.versions.unshift({ url: post.media, name: String(f.name), at: new Date().toISOString() }); }
        post.media = url;
        cbDraw(); toast('Attached to post ' + (+i + 1));
      } catch (err) { alert('The file did not upload: ' + ((err && err.message) || err)); }
    });
  }
  async function cbSave() {
    var P = CB.plan; if (!P) return;
    var rows = P.posts.map(function (p) {
      return { kind: 'post', data: { date: p.date, channel: p.channel, status: 'idea', text: p.capAr + '\n\n' + p.capEn, hook: p.hook, pillar: p.pillar, prompt: p.prompt, media: p.media || null, versions: p.versions || [] } };
    });
    var r = await sb.from('marketing_items').insert(rows);
    if (r.error) { alert(r.error.message); return; }
    toast(rows.length + ' posts added to the calendar');
    A.go('mkt');
  }
  async function cbExport(kind, lang) {
    var P = CB.plan; if (!P) return;
    var ar = lang === 'ar';
    var spec = {
      lang: lang, file: 'telegant-campaign-' + (CB.start || '') + '-' + lang,
      title: ar ? 'خطة حملة' : 'Campaign plan',
      subtitle: (ar ? P.productAr : P.product) + ' - ' + (ar ? P.audienceAr : P.audience) + ' - ' + (CB.start || '') + ' to ' + (CB.end || ''),
      kpis: [[ar ? '\u0645\u064a\u0632\u0627\u0646\u064a\u0629 \u0627\u0644\u062d\u0645\u0644\u0629' : 'Campaign budget', P.budget + ' EGP', ar ? '\u0625\u062c\u0645\u0627\u0644\u064a \u0644\u0644\u062d\u0645\u0644\u0629' : 'total for the campaign'],
        [ar ? '\u0627\u0644\u0645\u062f\u0629' : 'Days', String(P.days), ''], [ar ? '\u0641\u064a \u0627\u0644\u064a\u0648\u0645' : 'Per day', P.perDay + ' EGP', ar ? '\u0645\u0646 \u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a' : 'from that total']],
      sections: [
        { title: ar ? 'الزاوية' : 'The angle', head: [ar ? 'الزاوية' : 'Angle', ar ? 'ليه' : 'Why'], rows: [[P.angleAr || P.angle, P.whyAr || P.why]] },
        { title: ar ? 'الميزانية' : 'Where the money goes', head: [ar ? 'الفئة' : 'Who', '%', ar ? '\u062c.\u0645 \u0645\u0646 \u0625\u062c\u0645\u0627\u0644\u064a \u0627\u0644\u062d\u0645\u0644\u0629' : 'EGP, campaign total'], rows: P.split.map(function (s, si) { return [s[0], Math.round(s[1] * 100) + '%', (si === P.split.length - 1) ? Math.max(0, P.budget - P.split.slice(0, si).reduce(function (t3, x) { return t3 + Math.round(P.budget * x[1]); }, 0)) : Math.round(P.budget * s[1])]; }) }
      ]
    };
    P.posts.forEach(function (p, i) {
      spec.sections.push({
        title: (ar ? 'بوست ' : 'Post ') + (i + 1) + ' - ' + p.date + ' - ' + p.channel,
        head: [ar ? 'البند' : 'Part', ar ? 'المحتوى' : 'Content'],
        rows: [[ar ? 'الافتتاحية' : 'Hook', p.hook], [ar ? 'اللقطات' : 'Shots', p.shots.join(' | ')],
          [ar ? 'الكابشن' : 'Caption', ar ? p.capAr : p.capEn],
          [ar ? 'برومبت للمولد' : 'Generator prompt', p.prompt],
          [ar ? 'الملف' : 'File', p.media || (ar ? 'لسه ما اترفعش' : 'not attached yet')]]
      });
    });
    try { if (kind === 'pdf') await TGReport.pdf(spec); else await TGReport.xlsx(spec); }
    catch (e) { alert('The export failed: ' + ((e && e.message) || e)); }
  }
  function cbIdeaSection() {
    var body = '<p class="help">' + L('فكرة لسه مش مربوطة ببوست. اكتبها بالعربي أو الإنجليزي، زي ما هي، واضغط الزرار. هتطلع لك برومبت تنسخه في أي أداة صور أو فيديو، ونفس الطلب بصيغة JSON للأدوات اللي بتاخدها. بيانات المنتج من المتجر، والخامة بنسيبها لكارت العناية بدل ما نألفها. ومفيش أي حاجة بتتبعت من هنا.', 'An idea that is not tied to a post yet. Write it in Arabic or English, however rough, and press the button. You get a prompt you can paste into any image or video tool, and the same request as JSON for the tools that take one. The product facts come from the store; the fabric is left to the care label rather than invented. Nothing is sent anywhere from here.') + '</p>' +
      '<p class="help bmar" dir="rtl">فكرة مش مربوطة ببوست لسه. اكتبها بالعربي أو الإنجليزي، زي ما هي، واضغط الزرار. هتطلع لك برومبت تنسخه في أي أداة صور أو فيديو، ونفس الطلب بصيغة JSON للأدوات اللي بتقبلها. بيانات المنتج جاية من المتجر، والخامة مسيبة لتيكت الغسيل مش متألفة. ومفيش حاجة بتتبعت من هنا لأي مكان.</p>' +
      '<div id="cbideag">' + cbIdeaHtml(null) + '</div>';
    return sec('idea', L('من الفكرة للبرومبت', 'Idea to prompt'), body, false);
  }
  function cbSection() {
    var body = '<p class="help">Four questions, then a plan you can work from: the angle, the posts with their dates, the hook of each one, the shots to film, the caption in Arabic and English, the hashtags, and where the budget goes. Everything follows the book, and each step says why it is asking.</p>' +
      '<p class="help bmar" dir="rtl">أربع أسئلة، وبعدها خطة تشتغل عليها: الزاوية، والبوستات بتواريخها، والافتتاحية بتاعة كل واحد، واللقطات اللي تصورها، والكابشن بالعربي والإنجليزي، والهاشتاجات، والميزانية رايحة فين. كله ماشي على الكتاب، وجنب كل خطوة مكتوب السؤال ده ليه.</p>' +
      '<div id="cbo"></div>';
    return sec('camp', L('باني الحملة: أربع أسئلة وخطة كاملة', 'Campaign builder: four questions, a full plan'), body, true);
  }

  /* ---------- idea to prompt ----------
     He writes what he wants in his own words, Arabic or English. This turns it into
     a plain prompt he can paste anywhere, and the same request as JSON for tools that
     take one. The product facts come from the store; the fabric is never invented,
     because the shop does not store it and the book forbids claiming what the label
     does not say. Nothing here is sent anywhere: it is text he copies. */
  var CBAR = /[\u0600-\u06FF]/;
  function cbHasAr(s) { return CBAR.test(String(s || '')); }
  function cbColour(p) {
    var m = String((p && p.name_en) || '').split(/[\u2014\u2013-]/);
    return (m[1] || '').trim();
  }
  function cbFacts(prod, fabric) {
    var p = prod || {};
    return {
      name: p.name_en || p.name_ar || '',
      name_ar: p.name_ar || p.name_en || '',
      colour: cbColour(p),
      price: p.sale_price && Number(p.sale_price) < Number(p.price) ? Number(p.sale_price) : (p.price != null ? Number(p.price) : null),
      stock: p.stock != null ? Number(p.stock) : null,
      photo: p.image_url || '',
      fabric: fabric || ''
    };
  }
  function cbIdeaParse(text, f) {
    var t = String(text || '').trim();
    var ar = cbHasAr(t);
    var isVid = /(\u0641\u064a\u062f\u064a\u0648|\u0631\u064a\u0644|\u0633\u062a\u0648\u0631\u064a|video|reel|clip|tiktok|story)/i.test(t);
    var ratio = /(\u0633\u062a\u0648\u0631\u064a|story|reel|tiktok|9:16)/i.test(t) ? '9:16' : '4:5';
    var dm = t.match(/(\d{1,2})\s*(\u062b\u0627\u0646\u064a\u0629|\u062b\u0648\u0627\u0646\u064a|sec|s\b|seconds)/i);
    var dur = dm ? Math.max(3, Math.min(60, +dm[1])) : (isVid ? 15 : 0);
    t = t.replace(/^(\u0639\u0627\u064a\u0632|\u0645\u062d\u062a\u0627\u062c|\u0623\u0631\u064a\u062f|I want|make|\u0627\u0639\u0645\u0644)\s*(\u0641\u064a\u062f\u064a\u0648|\u0635\u0648\u0631\u0629|video|image)?\s*\d*\s*(\u062b\u0627\u0646\u064a\u0629|\u062b\u0648\u0627\u0646\u064a|sec|seconds)?\s*:?\s*/i, '').trim() || t;
    var parts = t.split(/[\n\u061f!.;\u061b]+|\s+\u062b\u0645\s+|\s+\u0628\u0639\u062f\u064a\u0646\s+|\s+then\s+/i).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 3; });
    if (!parts.length) parts = [t];
    if (parts.length === 1) parts = [parts[0], (ar ? 'لقطة قريبة على القماش والخياطة' : 'close shot of the fabric and the stitching'), (ar ? 'لقطة أخيرة على القطعة كاملة' : 'final shot of the whole piece')];
    var scenes = parts.slice(0, 5).map(function (s, i) { return { n: i + 1, shot: s, seconds: isVid ? Math.max(2, Math.round(dur / Math.min(5, parts.length))) : 0 }; });
    var quoted = (t.match(/[\u00ab\u00bb"']([^\u00ab\u00bb"']{2,40})[\u00ab\u00bb"']/g) || []).map(function (x) { return x.replace(/[\u00ab\u00bb"']/g, '').trim(); });
    var overlays = quoted.slice(0, 3);
    if (!overlays.length) overlays = [f.name].concat(f.price ? [String(f.price) + (ar ? ' \u062c.\u0645' : ' EGP')] : []);
    var styleWords = (t.match(/(\u0646\u0647\u0627\u0631|\u0637\u0628\u064a\u0639\u064a|\u0627\u0633\u062a\u0648\u062f\u064a\u0648|\u0634\u0627\u0631\u0639|natural|studio|street|minimal|dark|\u062f\u0627\u0643\u0646|\u0641\u0627\u062a\u062d)/gi) || []);
    /* what he actually asks to be said wins over a quoted overlay: "say: ..." / "قول: ..." */
    var say = t.match(/(?:\u0642\u0648\u0644|\u0642\u0644|\u0627\u062a\u0643\u0644\u0645|\u0628\u0635\u0648\u062a|say|speak)\s*:?\s*([\s\S]+)$/i);
    var lines = [];
    if (say && say[1] && say[1].trim().length > 2) {
      lines = say[1].split(/[\n\u061f!.;\u061b]+/).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 1; }).slice(0, 2);
    }
    if (!lines.length) lines = quoted.length ? quoted.slice(0, 2) : [];
    if (!lines.length) {
      var first = parts[0].replace(/^[\s:]+/, '').trim();
      lines = [first.length > 70 ? first.slice(0, 70) : first];
    }
    var words = lines.join(' ').split(/\s+/).filter(function (x) { return x; }).length;
    var wps = ar ? 2.2 : 2.5;
    var fits = !isVid || (words / wps) <= Math.max(2, dur - 1);
    return { text: t, ar: ar, isVid: isVid, ratio: ratio, duration: dur, scenes: scenes, overlays: overlays, styleWords: styleWords, facts: f,
      speech: { lines: lines, words: words, seconds: Math.round((words / wps) * 10) / 10, wps: wps, fits: fits, room: Math.max(2, dur - 1) } };
  }
  function cbIdeaObj(p) {
    var f = p.facts, ar = p.ar;
    var style = (p.styleWords.length ? p.styleWords.join(', ') + ', ' : '') + (ar ? '\u0625\u0636\u0627\u0621\u0629 \u0637\u0628\u064a\u0639\u064a\u0629\u060c \u062e\u0644\u0641\u064a\u0629 \u0633\u0627\u062f\u0629\u060c \u0645\u0635\u0648\u0631 \u0628\u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644' : 'natural light, plain background, phone-shot feel');
    var obj = {
      type: p.isVid ? 'video' : 'image',
      aspect_ratio: p.ratio,
      duration_seconds: p.isVid ? p.duration : 0,
      style: style,
      subject: {
        product: f.name || (ar ? 'القطعة' : 'the piece'),
        product_ar: f.name_ar,
        colour: f.colour,
        fabric: f.fabric || (ar ? '\u0643\u0645\u0627 \u0647\u0648 \u0645\u0643\u062a\u0648\u0628 \u0639\u0644\u0649 \u062a\u064a\u0643\u062a \u0627\u0644\u063a\u0633\u064a\u0644 \u0648\u0644\u0627 \u062a\u062e\u062a\u0644\u0642 \u062e\u0627\u0645\u0629' : 'as stated on the care label, do not invent a fibre'),
        price_egp: f.price,
        reference_photo: f.photo || null
      },
      idea: p.text,
      scenes: p.scenes,
      audio: {
        speech: {
          on: true,
          language: ar ? 'ar-EG' : 'en',
          speaker: ar ? '\u0635\u0627\u062d\u0628 \u0627\u0644\u0628\u0631\u0627\u0646\u062f\u060c \u0628\u064a\u062a\u0643\u0644\u0645 \u0644\u0644\u0643\u0627\u0645\u064a\u0631\u0627' : 'the owner, talking to camera',
          tone: ar ? '\u0647\u0627\u062f\u064a \u0648\u0648\u062f\u0648\u062f\u060c \u0637\u0628\u064a\u0639\u064a \u0645\u0634 \u0625\u0639\u0644\u0627\u0646\u064a' : 'calm and friendly, natural, not advertorial',
          lines: p.speech.lines,
          estimated_seconds: p.speech.seconds,
          fits_duration: p.speech.fits
        },
        ambient_sound: ar ? '\u0635\u0648\u062a \u0627\u0644\u0645\u0643\u0627\u0646 \u0628\u0633\u064a\u0637\u060c \u0648\u0635\u0648\u062a \u0627\u0644\u0642\u0645\u0627\u0634 \u0644\u0648 \u0627\u062a\u062d\u0631\u0643' : 'quiet room tone, the fabric moving if it moves',
        music: { on: false, level: 'off' }
      },
      text_overlays: p.overlays,
      avoid: ar ? ['\u062a\u063a\u064a\u064a\u0631 \u0644\u0648\u0646 \u0627\u0644\u0645\u0646\u062a\u062c', '\u062a\u0645\u0644\u064a\u0633 \u0627\u0644\u0642\u0645\u0627\u0634 \u062d\u062a\u0649 \u064a\u0628\u062f\u0648 \u0628\u0644\u0627\u0633\u062a\u064a\u0643', '\u0644\u0648\u062c\u0648 \u0623\u0648 \u0634\u0639\u0627\u0631 \u0645\u062e\u062a\u0644\u0642', '\u062e\u0635\u0648\u0645\u0627\u062a \u063a\u064a\u0631 \u062d\u0642\u064a\u0642\u064a\u0629', '\u0627\u062f\u0639\u0627\u0621 \u062e\u0627\u0645\u0629 \u063a\u064a\u0631 \u0645\u0643\u062a\u0648\u0628\u0629 \u0639\u0644\u0649 \u0627\u0644\u062a\u064a\u0643\u062a', '\u0643\u0644\u0627\u0645 \u0645\u0643\u062a\u0648\u0628 \u0639\u0644\u0649 \u0627\u0644\u0635\u0648\u0631\u0629', '\u0639\u0644\u0627\u0645\u0629 \u0645\u0627\u0621']
        : ['changing the product colour', 'smoothing the fabric until it looks plastic', 'an invented logo or badge', 'a discount that is not real', 'a fibre the care label does not state', 'text burned into the image', 'a watermark']
    };
    return obj;
  }
  function cbIdeaValid(o) {
    var bad = [];
    if (!o || typeof o !== 'object') return ['not an object'];
    ['type', 'aspect_ratio', 'style', 'idea'].forEach(function (k) { if (typeof o[k] !== 'string' || !o[k]) bad.push(k); });
    if (!Array.isArray(o.scenes) || !o.scenes.length) bad.push('scenes');
    if (!Array.isArray(o.avoid) || !o.avoid.length) bad.push('avoid');
    if (!Array.isArray(o.text_overlays)) bad.push('text_overlays');
    if (!o.subject || typeof o.subject.product !== 'string') bad.push('subject.product');
    if (typeof o.duration_seconds !== 'number') bad.push('duration_seconds');
    if (!o.audio || !o.audio.speech || typeof o.audio.speech.on !== 'boolean') bad.push('audio.speech.on');
    else {
      if (!Array.isArray(o.audio.speech.lines) || !o.audio.speech.lines.length || o.audio.speech.lines.some(function (x) { return typeof x !== 'string' || !x.trim(); })) bad.push('audio.speech.lines');
      if (typeof o.audio.speech.language !== 'string' || !o.audio.speech.language) bad.push('audio.speech.language');
      if (typeof o.audio.speech.fits_duration !== 'boolean') bad.push('audio.speech.fits_duration');
    }
    if (!o.audio || typeof o.audio.ambient_sound !== 'string') bad.push('audio.ambient_sound');
    if (!o.audio || !o.audio.music || typeof o.audio.music.on !== 'boolean') bad.push('audio.music.on');
    o.scenes.forEach(function (s, i) { if (typeof s.shot !== 'string' || !s.shot) bad.push('scenes[' + i + '].shot'); });
    return bad;
  }
  function cbIdeaPrompt(p) {
    var f = p.facts, ar = p.ar, L2 = function (a, e) { return ar ? a : e; };
    var head = ar
      ? (p.isVid ? '\u0641\u064a\u062f\u064a\u0648 ' : '\u0635\u0648\u0631\u0629 ') + (p.isVid ? p.duration + ' \u062b\u0627\u0646\u064a\u0629\u060c ' : '') + '\u0645\u0642\u0627\u0633 ' + p.ratio + '\u060c '
      : (p.isVid ? 'A ' + p.duration + ' second video' : 'A picture') + ', aspect ratio ' + p.ratio + '. ';
    var subj = ar
      ? '\u0627\u0644\u0645\u0648\u0636\u0648\u0639: ' + (f.name || '\u0627\u0644\u0642\u0637\u0639\u0629') + (f.colour ? '\u060c \u0644\u0648\u0646 ' + f.colour : '') + '\u060c \u0648\u0627\u0644\u062e\u0627\u0645\u0629 ' + (f.fabric || '\u0643\u0645\u0627 \u0647\u064a \u0645\u0643\u062a\u0648\u0628\u0629 \u0639\u0644\u0649 \u062a\u064a\u0643\u062a \u0627\u0644\u063a\u0633\u064a\u0644\u060c \u0645\u0646 \u063a\u064a\u0631 \u0627\u062e\u062a\u0644\u0627\u0642') + '. '
      : 'Subject: ' + (f.name || 'the piece') + (f.colour ? ', ' + f.colour : '') + ', fabric ' + (f.fabric || 'as stated on the care label, do not invent a fibre') + '. ';
    var scenes = p.scenes.map(function (s) { return (ar ? '\u0644\u0642\u0637\u0629 ' : 'Shot ') + s.n + (s.seconds ? ' (' + s.seconds + 's)' : '') + ': ' + s.shot + '. '; }).join('');
    var overlays = p.overlays.length ? (ar ? '\u0627\u0644\u0643\u0644\u0627\u0645 \u0639\u0644\u0649 \u0627\u0644\u0634\u0627\u0634\u0629: ' : 'On-screen text: ') + p.overlays.join(' / ') + '. ' : '';
    var au = ar
      ? '\u0627\u0644\u0635\u0648\u062a: \u0642\u0648\u0644 \u0628\u0627\u0644\u062d\u0631\u0641\u060c \u0628\u0627\u0644\u0639\u0631\u0628\u064a\u0629 \u0627\u0644\u0645\u0635\u0631\u064a\u0629\u060c \u0628\u0635\u0648\u062a ' + (p.facts.speakerAr || '\u0635\u0627\u062d\u0628 \u0627\u0644\u0628\u0631\u0627\u0646\u062f') + '\u060c \u0646\u0628\u0631\u0629 \u0647\u0627\u062f\u064a\u0629 \u0648\u0637\u0628\u064a\u0639\u064a\u0629: \u00ab' + p.speech.lines.join(' \u00bb \u00ab ') + '\u00bb. ' +
        '\u0645\u0648\u0633\u064a\u0642\u0649: \u0644\u0623\u060c \u0645\u0641\u064a\u0634 \u0645\u0648\u0633\u064a\u0642\u0649. \u0635\u0648\u062a \u0627\u0644\u0645\u0643\u0627\u0646 \u0648\u0627\u0637\u064a. '
      : 'Audio: speak these lines exactly, in ' + (ar ? 'Egyptian Arabic' : 'English') + ', in the voice of the owner, calm and friendly, natural and not advertorial: "' + p.speech.lines.join('" "') + '". No music at all. Keep the room sound low. ';
    if (p.isVid && !p.speech.fits) {
      au += ar
        ? '\u0627\u0644\u0643\u0644\u0627\u0645 ' + p.speech.words + ' \u0643\u0644\u0645\u0629 \u0648\u0645\u062d\u062a\u0627\u062c \u062d\u0648\u0627\u0644\u064a ' + p.speech.seconds + ' \u062b\u0627\u0646\u064a\u0629\u060c \u0648\u0627\u0644\u0645\u0642\u0637\u0639 ' + p.duration + ' \u062b\u0627\u0646\u064a\u0629 \u0628\u0633\u060c \u0641\u0642\u0635\u0631 \u0627\u0644\u0643\u0644\u0627\u0645 \u0623\u0648 \u0637\u0648\u0651\u0644 \u0627\u0644\u0645\u0642\u0637\u0639. '
        : 'The lines are ' + p.speech.words + ' words and need about ' + p.speech.seconds + ' seconds, but the clip is ' + p.duration + ' seconds, so shorten the lines or lengthen the clip. ';
    }
    var avoid = (ar ? '\u062a\u062c\u0646\u0628: ' : 'Avoid: ') + (ar ? '\u062a\u063a\u064a\u064a\u0631 \u0644\u0648\u0646 \u0627\u0644\u0645\u0646\u062a\u062c\u060c \u0648\u062a\u0645\u0644\u064a\u0633 \u0627\u0644\u0642\u0645\u0627\u0634\u060c \u0648\u0623\u064a \u0644\u0648\u062c\u0648 \u0645\u062e\u062a\u0644\u0642\u060c \u0648\u0623\u064a \u062e\u0635\u0645 \u063a\u064a\u0631 \u062d\u0642\u064a\u0642\u064a\u060c \u0648\u0623\u064a \u062e\u0627\u0645\u0629 \u0645\u0634 \u0645\u0643\u062a\u0648\u0628\u0629 \u0639\u0644\u0649 \u0627\u0644\u062a\u064a\u0643\u062a\u060c \u0648\u0643\u0644\u0627\u0645 \u0645\u0643\u062a\u0648\u0628 \u062c\u0648\u0647 \u0627\u0644\u0635\u0648\u0631\u0629' : 'changing the product colour, smoothing the fabric, any invented logo, any discount that is not real, any fibre the care label does not state, and text burned into the picture') + '.';
    return head + subj + (ar ? '\u0627\u0644\u0637\u0631\u064a\u0642\u0629: ' : 'Look: ') + (p.styleWords.length ? p.styleWords.join(', ') + ', ' : '') + L2('\u0625\u0636\u0627\u0621\u0629 \u0637\u0628\u064a\u0639\u064a\u0629\u060c \u062e\u0644\u0641\u064a\u0629 \u0633\u0627\u062f\u0629\u060c \u0627\u0644\u0642\u0645\u0627\u0634 \u0648\u0627\u0644\u062e\u064a\u0627\u0637\u0629 \u0648\u0627\u0636\u062d\u064a\u0646. ', 'natural light, plain background, fabric and stitching clearly visible. ') + scenes + overlays + au + avoid;
  }
  function cbIdeaHtml(idx) {
    var idea = idx == null ? (window.__cbIdea || '') : ((CB.plan && CB.plan.posts[idx] && CB.plan.posts[idx].idea) || '');
    return '<div class="cbidea"><label class="cbl"><b>' + (idx == null ? 'Your idea, in your own words' : 'Your idea for this post, in your own words') + '</b>' +
      '<span class="bmar" dir="rtl">' + (idx == null ? '\u0641\u0643\u0631\u062a\u0643 \u0628\u0643\u0644\u0627\u0645\u0643' : '\u0641\u0643\u0631\u062a\u0643 \u0644\u0644\u0628\u0648\u0633\u062a \u062f\u0647 \u0628\u0643\u0644\u0627\u0645\u0643') + '</span></label>' +
      '<textarea rows="3" dir="auto" data-cbidea="' + (idx == null ? '' : idx) + '" placeholder="' + (idx == null ? 'Write it rough, Arabic or English. For example: show the navy shirt on the hanger, then me wearing it in the street, 20 seconds, and write \u00ab\u0645\u0642\u0627\u0633\u0643 \u0639\u0646\u062f\u0646\u0627\u00bb' : 'Anything you want in this post. Rough is fine.') + '">' + cbEsc(idea) + '</textarea>' +
      '<div class="rowf"><input class="cbfab" data-cbfab="' + (idx == null ? '' : idx) + '" placeholder="The fabric, if you know it (optional)"><button class="b p" data-cbmake="' + (idx == null ? '' : idx) + '">Make the prompt</button></div>' +
      '<div class="cbout" id="cbout' + (idx == null ? 'g' : idx) + '"></div></div>';
  }
  function cbIdeaRun(idx) {
    var key = idx == null ? 'g' : String(idx);
    var ta = document.querySelector('[data-cbidea="' + (idx == null ? '' : idx) + '"]');
    var fab = document.querySelector('[data-cbfab="' + (idx == null ? '' : idx) + '"]');
    var out = document.getElementById('cbout' + key);
    if (!ta || !out) return;
    var text = ta.value.trim();
    if (!text) { out.innerHTML = '<div class="note">Write your idea first, even two words.</div>'; return; }
    var prod = idx == null ? cbProduct() : cbProduct();
    var f = cbFacts(prod, fab ? fab.value.trim() : '');
    var parsed = cbIdeaParse(text, f);
    var obj = cbIdeaObj(parsed);
    var bad = cbIdeaValid(obj);
    var json;
    try { json = JSON.stringify(obj, null, 2); JSON.parse(json); } catch (e) { bad.push('json'); }
    var prompt = cbIdeaPrompt(parsed);
    if (idx != null && CB.plan && CB.plan.posts[idx]) CB.plan.posts[idx].idea = text;
    else window.__cbIdea = text;
    window.__cbLast = window.__cbLast || {};
    window.__cbLast[key] = { prompt: prompt, json: json };
    out.innerHTML = (bad.length ? '<div class="note err">The JSON did not pass the check (' + cbEsc(bad.join(', ')) + '), so it is not offered for copying.</div>' : '') +
      '<div class="cbgrid"><div><b>Prompt</b><span class="bmar" dir="rtl">\u0627\u0644\u0628\u0631\u0648\u0645\u0628\u062a</span>' +
      '<div class="cbcap" id="cbp' + key + '">' + cbEsc(prompt) + '</div><button class="b" data-cbcopy2="p|' + key + '">Copy the prompt</button>' +
      '<span class="bmar" dir="rtl">\u0627\u0646\u0633\u062e \u0627\u0644\u0628\u0631\u0648\u0645\u0628\u062a</span></div>' +
      '<div><b>JSON</b><span class="bmar" dir="rtl">\u062c\u064a\u0633\u0648\u0646</span>' +
      '<pre class="cbjson" id="cbj' + key + '">' + cbEsc(json) + '</pre><button class="b" data-cbcopy2="j|' + key + '">Copy the JSON</button>' +
      '<span class="bmar" dir="rtl">\u0627\u0646\u0633\u062e \u0627\u0644\u062c\u064a\u0633\u0648\u0646</span></div></div>' +
      '<p class="help' + (parsed.isVid && !parsed.speech.fits ? ' err' : '') + '"><b>Spoken lines: ' + parsed.speech.words + ' words, about ' + parsed.speech.seconds + ' seconds.</b> ' +
      (parsed.isVid ? (parsed.speech.fits ? 'That fits the ' + parsed.duration + ' second clip.' : 'That is longer than the ' + parsed.duration + ' second clip, so shorten the words or lengthen the clip.') : 'A still picture has no speech, but the lines are kept for the caption or a voiceover.') +
      '<span class="bmar" dir="rtl">\u0627\u0644\u0643\u0644\u0627\u0645 \u0627\u0644\u0645\u0642\u0627\u0644: ' + parsed.speech.words + ' \u0643\u0644\u0645\u0629\u060c \u062d\u0648\u0627\u0644\u064a ' + parsed.speech.seconds + ' \u062b\u0627\u0646\u064a\u0629. ' + (parsed.isVid ? (parsed.speech.fits ? '\u064a\u0638\u0628\u0637 \u0645\u0639 \u0645\u0642\u0637\u0639 ' + parsed.duration + ' \u062b\u0627\u0646\u064a\u0629.' : '\u0623\u0637\u0648\u0644 \u0645\u0646 \u0645\u0642\u0637\u0639 ' + parsed.duration + ' \u062b\u0627\u0646\u064a\u0629\u060c \u0641\u0642\u0635\u0631 \u0627\u0644\u0643\u0644\u0627\u0645 \u0623\u0648 \u0637\u0648\u0651\u0644 \u0627\u0644\u0645\u0642\u0637\u0639.') : '') + '</span></p>' +
      cbToolHint(!!parsed.isVid) +
      '<p class="help">' + L('ده نص للأداة اللي تستخدمها. الأدمن مش بيبعته لحتة.', 'This is text for whatever tool you use. Admin does not send it anywhere.') + '</p>';
  }
  var CBTOOLS = [{"k": "video", "name": "Google Flow", "url": "https://labs.google/flow", "what_en": "Turns a written prompt into short video clips.", "what_ar": "يحوّل البرومبت لمقاطع فيديو قصيرة.", "free_en": "Free: 50 credits a day, about five clips of up to eight seconds at 720p. The watermark is invisible in most countries. It can stop during peak hours, around 2 to 5 PM UTC.", "free_ar": "مجاني: 50 كريدت في اليوم، حوالي خمس مقاطع بحد أقصى ثماني ثواني بجودة 720p. العلامة المائية مش موجودة في معظم البلاد. وممكن يتوقف في وقت الذروة، حوالي 2 لـ 5 بعد الظهر بتوقيت UTC.", "lic_en": "Free tier: check the licence line before using a clip in a paid advert.", "lic_ar": "الخطة المجانية: اقرا سطر الترخيص قبل ما تستخدم مقطع في إعلان مدفوع."}, {"k": "photo", "name": "Google Pomelli", "url": "https://labs.google/pomelli", "what_en": "Reads your site and turns a product photo into studio and lifestyle shots.", "what_ar": "يقرا موقعك ويحوّل صورة المنتج لصور ستوديو ولايف ستايل.", "free_en": "Free. No credit card mentioned for the shots it makes.", "free_ar": "مجاني. مفيش كارت مذكورة للصور اللي بيعملها.", "lic_en": "Check its licence line for commercial use before you post a shot as an advert.", "lic_ar": "راجع سطر الترخيص للاستخدام التجاري قبل ما تنشر صورة كإعلان."}, {"k": "photo", "name": "Gemini and ChatGPT", "url": "https://gemini.google.com/", "what_en": "The free plans also make product images from a written request.", "what_ar": "الخطط المجانية بتعمل صور منتج من طلب مكتوب.", "free_en": "Free plans, with limits that are not published.", "free_ar": "خطط مجانية، بحدود مش منشورة.", "lic_en": "Free plans are usually personal use. Read the terms before a paid advert.", "lic_ar": "الخطط المجانية غالبا للاستخدام الشخصي. اقرا الشروط قبل إعلان مدفوع."}, {"k": "photo", "name": "Picturesque AI", "url": "https://picturesque.ai/", "what_en": "Product photos from a picture you already have.", "what_ar": "صور منتج من صورة عندك أصلا.", "free_en": "Free: 15 credits a day, no card needed.", "free_ar": "مجاني: 15 كريدت في اليوم، من غير كارت.", "lic_en": "Free tier, personal use in most cases: check before an advert.", "lic_ar": "خطة مجانية، غالبا للاستخدام الشخصي: راجع قبل الإعلان."}, {"k": "photo", "name": "Claid", "url": "https://claid.ai/", "what_en": "Cleans up product photos and makes studio versions.", "what_ar": "ينظف صور المنتج ويعمل نسخ ستوديو.", "free_en": "Free: 50 credits.", "free_ar": "مجاني: 50 كريدت.", "lic_en": "Check the licence line on the free plan before commercial use.", "lic_ar": "راجع سطر الترخيص في الخطة المجانية قبل الاستخدام التجاري."}, {"k": "photo", "name": "Krea", "url": "https://www.krea.ai/", "what_en": "Pictures and upscaling from a prompt or a photo.", "what_ar": "صور وتكبير من برومبت أو صورة.", "free_en": "Free: 100 units a day, but the commercial licence sits on its paid plan.", "free_ar": "مجاني: 100 وحدة في اليوم، لكن الترخيص التجاري في الخطة المدفوعة.", "lic_en": "Not commercially licensed on the free plan. Treat free output as a draft.", "lic_ar": "مش مرخص تجاريا في الخطة المجانية. اعتبر ناتج المجاني مسودة."}];

  function cbToolHint(isVid) {
    var v = CBTOOLS.filter(function (t) { return t.k === (isVid ? 'video' : 'photo'); });
    return '<p class="help"><b>Make it with:</b> ' + v.map(function (t) {
      return '<a href="' + t.url + '" target="_blank" rel="noopener">' + cbEsc(t.name) + '</a>';
    }).join(' · ') + ' - ' + (isVid ? 'a video tool' : 'a picture tool') + '. The free tiers and the licence line are in the tools block below.' +
      '<span class="bmar" dir="rtl">\u0627\u0639\u0645\u0644\u0647\u0627 \u0628\u0640: ' + v.map(function (t) { return cbEsc(t.name); }).join(' \u00b7 ') + ' - ' + (isVid ? '\u0623\u062f\u0627\u0629 \u0641\u064a\u062f\u064a\u0648' : '\u0623\u062f\u0627\u0629 \u0635\u0648\u0631') + '. \u0627\u0644\u062e\u0637\u0637 \u0627\u0644\u0645\u062c\u0627\u0646\u064a\u0629 \u0648\u0633\u0637\u0631 \u0627\u0644\u062a\u0631\u062e\u064a\u0635 \u0641\u064a \u0628\u0644\u0648\u0643 \u0627\u0644\u0623\u062f\u0648\u0627\u062a \u062a\u062d\u062a.</span></p>';
  }
  function cbToolsSection() {
    var rows = CBTOOLS.map(function (t) {
      return '<tr><td><b><a href="' + t.url + '" target="_blank" rel="noopener">' + cbEsc(t.name) + '</a></b><br><small>' + (t.k === 'video' ? 'Video' : 'Pictures') + ' / ' + (t.k === 'video' ? '\u0641\u064a\u062f\u064a\u0648' : '\u0635\u0648\u0631') + '</small></td>' +
        '<td>' + cbEsc(t.what_en) + '<span class="bmar" dir="rtl">' + cbEsc(t.what_ar) + '</span></td>' +
        '<td>' + cbEsc(t.free_en) + '<span class="bmar" dir="rtl">' + cbEsc(t.free_ar) + '</span></td>' +
        '<td>' + cbEsc(t.lic_en) + '<span class="bmar" dir="rtl">' + cbEsc(t.lic_ar) + '</span></td></tr>';
    }).join('');
    var body = '<p class="help">' + L('كل تطبيق بيديك إيه ببلاش، والترخيص بيسمح بإيه فعلاً. مفيش حاجة هنا مدفوعة أو متوصلة بالمتجر: انت اللي بتستخدم التطبيق وترجع ترفع الملف على البوست.', 'What each app gives you for free, and what its licence actually allows. Nothing here is paid for or connected to the store: you use the app yourself and bring the file back to the post.') + '</p>' +
      '<p class="help bmar" dir="rtl">\u0643\u0644 \u0623\u062f\u0627\u0629 \u0628\u062a\u062f\u064a \u0625\u064a\u0647 \u0645\u062c\u0627\u0646\u0627\u060c \u0648\u062a\u0631\u062e\u064a\u0635\u0647\u0627 \u0628\u064a\u0633\u0645\u062d \u0628\u0625\u064a\u0647 \u0641\u0639\u0644\u0627. \u0645\u0641\u064a\u0634 \u062d\u0627\u062c\u0629 \u0645\u062f\u0641\u0648\u0639\u0629 \u0648\u0644\u0627 \u0645\u0648\u0635\u0648\u0644\u0629 \u0628\u0627\u0644\u0645\u062a\u062c\u0631: \u0627\u0646\u062a \u0628\u062a\u0633\u062a\u062e\u062f\u0645 \u0627\u0644\u0623\u062f\u0627\u0629 \u0628\u0646\u0641\u0633\u0643 \u0648\u062a\u0631\u062c\u0639 \u0627\u0644\u0645\u0644\u0641 \u0644\u0644\u0628\u0648\u0633\u062a.</p>' +
      '<div class="tw"><table class="tbl"><tr><th>App</th><th>What it does</th><th>What is free</th><th>Licence</th></tr>' + rows + '</table></div>' +
      '<div class="note" style="margin-top:10px"><b>The licence warning, and it is not optional.</b> Most free tiers are for personal use. Using a free-tier picture as a paid advert can breach their terms. If the licence line is not clear to you, treat the output as a draft only and use your own photos for anything you pay to promote.' +
      '<span class="bmar" dir="rtl">\u062a\u062d\u0630\u064a\u0631 \u0627\u0644\u062a\u0631\u062e\u064a\u0635\u060c \u0648\u0645\u0634 \u0627\u062e\u062a\u064a\u0627\u0631\u064a: \u0645\u0639\u0638\u0645 \u0627\u0644\u062e\u0637\u0637 \u0627\u0644\u0645\u062c\u0627\u0646\u064a\u0629 \u0644\u0644\u0627\u0633\u062a\u062e\u062f\u0627\u0645 \u0627\u0644\u0634\u062e\u0635\u064a. \u0627\u0633\u062a\u062e\u062f\u0627\u0645 \u0635\u0648\u0631\u0629 \u0645\u0646 \u062e\u0637\u0629 \u0645\u062c\u0627\u0646\u064a\u0629 \u0641\u064a \u0625\u0639\u0644\u0627\u0646 \u0645\u062f\u0641\u0648\u0639 \u0645\u0645\u0643\u0646 \u064a\u062e\u0627\u0644\u0641 \u0634\u0631\u0648\u0637\u0647\u0645. \u0648\u0644\u0648 \u0633\u0637\u0631 \u0627\u0644\u062a\u0631\u062e\u064a\u0635 \u0645\u0634 \u0648\u0627\u0636\u062d \u0644\u064a\u0643\u060c \u0627\u0639\u062a\u0628\u0631 \u0627\u0644\u0646\u0627\u062a\u062c \u0645\u0633\u0648\u062f\u0629 \u0628\u0633\u060c \u0648\u0627\u0633\u062a\u062e\u062f\u0645 \u0635\u0648\u0631\u0643 \u0627\u0646\u062a \u0641\u064a \u0623\u064a \u062d\u0627\u062c\u0629 \u0628\u062a\u062f\u0641\u0639 \u0639\u0634\u0627\u0646 \u062a\u0639\u0644\u0646\u0647\u0627.</span></div>' +
      '<p class="help" style="margin-top:8px">Checked on 19 December 2026. Sources: <a href="https://www.saastrials.com/guides/free-ai-video-generators" target="_blank" rel="noopener">the free AI video comparison</a> (video facts, checked 16 December 2026) and <a href="https://adtoolbench.com/best/free-ai-product-photo-tools" target="_blank" rel="noopener">the free product photo comparison</a>. Free tiers change, so confirm on the app page before you rely on one.</p>' +
      '<p class="help bmar" dir="rtl">\u0627\u062a\u0631\u0627\u062c\u0639\u062a \u0628\u062a\u0627\u0631\u064a\u062e 19 \u062f\u064a\u0633\u0645\u0628\u0631 2026. \u0627\u0644\u0645\u0635\u0627\u062f\u0631: \u0645\u0642\u0627\u0631\u0646\u0629 \u0623\u062f\u0648\u0627\u062a \u0627\u0644\u0641\u064a\u062f\u064a\u0648 \u0627\u0644\u0645\u062c\u0627\u0646\u064a\u0629 (\u0628\u062a\u0627\u0631\u064a\u062e 16 \u062f\u064a\u0633\u0645\u0628\u0631 2026) \u0648\u0645\u0642\u0627\u0631\u0646\u0629 \u0623\u062f\u0648\u0627\u062a \u0635\u0648\u0631 \u0627\u0644\u0645\u0646\u062a\u062c. \u0627\u0644\u062e\u0637\u0637 \u0627\u0644\u0645\u062c\u0627\u0646\u064a\u0629 \u0628\u062a\u062a\u063a\u064a\u0631\u060c \u0641\u062a\u0623\u0643\u062f \u0645\u0646 \u0635\u0641\u062d\u0629 \u0627\u0644\u0623\u062f\u0627\u0629 \u0642\u0628\u0644 \u0645\u0627 \u062a\u0639\u062a\u0645\u062f \u0639\u0644\u064a\u0647\u0627.</p>';
    return sec('aitools', L('أدوات تعمل بيها الصور والفيديوهات', 'Tools to make the pictures and videos'), body, false);
  }
  V.mkt = async function () {
    var prods = (await sb.from('products').select('*').eq('archived', false).order('id')).data || [], plan = (await items('plan'))[0], posts = await items('post'), camps = await items('campaign');
    var pl = (plan && plan.data) || { goal: '', audience: '', budget: 0, channels: ['facebook', 'instagram', 'whatsapp'], notes: '' };
    var po = prods.map(function (p) { return '<option value="' + p.id + '">' + esc(isAr() ? p.name_ar : p.name_en) + '</option>'; }).join('');
    var h = '<div class="rowf" style="justify-content:flex-end;margin:0 0 10px"><label for="mkLang" style="margin:0">' + L('لغة الصفحة', 'Page language') + '</label><select id="mkLang" style="width:auto;min-width:120px"><option value="en"' + (isAr() ? '' : ' selected') + '>English</option><option value="ar"' + (isAr() ? ' selected' : '') + '>العربية</option></select></div>' +
      '<div class="note okb" style="margin-bottom:12px">' + L('الصفحة دي قوالب وأدوات تخطيط وتصميم جوّه الموقع. مش بتستخدم أي خدمة ذكاء اصطناعي ومش بتولّد فيديو. التسعير والاقتراحات قواعد عامة، مش ضمان للنتائج.', 'This page is templates plus planning and design tools that run inside the site. It does not call any AI service and cannot generate AI video. Budget splits and ideas are rules of thumb, not guaranteed results.') + '</div>' +
      cbSection() +
      cbIdeaSection() +
      cbToolsSection() +
      bmSection() +
      sec('plan', '1. ' + L('خطة التسويق', 'Marketing strategy'), '<form class="f" id="mpl"><div class="row"><div><label>' + L('الهدف (مثال: ٣٠ طلب شهرياً)', 'Goal (e.g. 30 orders a month)') + '</label><input name="goal" value="' + esc(pl.goal) + '"></div><div><label>' + L('الميزانية الشهرية (ج.م)', 'Monthly budget (EGP)') + '</label><input name="budget" type="number" min="0" inputmode="numeric" value="' + (pl.budget || '') + '"></div></div><div><label>' + L('الجمهور المستهدف', 'Target audience') + '</label><input name="audience" value="' + esc(pl.audience) + '" placeholder="' + L('مثال: عرسان، ٢٥-٤٠، القاهرة والجيزة', 'e.g. men 20-40, Cairo and Giza, office and university') + '"></div><div><label>' + L('القنوات', 'Channels') + '</label><div class="chk">' + CHANNELS.map(function (c) { return '<label><input type="checkbox" name="ch" value="' + c[0] + '" ' + (pl.channels.indexOf(c[0]) > -1 ? 'checked' : '') + '> ' + c[1] + '</label>'; }).join('') + '</div></div><div><label>' + L('ملاحظات', 'Notes') + '</label><textarea name="notes" rows="3">' + esc(pl.notes) + '</textarea></div><div id="mplo"></div><div class="rowf"><button class="b p">' + L('حفظ الخطة', 'Save plan') + '</button></div></form><div id="msug"></div>', true) +
      sec('cal', '2. ' + L('تقويم المحتوى', 'Content calendar'), '<div class="rowf"><button class="b p" id="mpn">+ ' + L('منشور', 'New post') + '</button></div><div id="mpl2"></div>') +
      sec('batch', '2b. ' + L('محتوى لعدة منشورات دفعة واحدة', 'Batch: create content for several posts'), '<div class="row"><div><label>' + L('المنتجات (من قائمة المتجر الحالية)', 'Products (live from the store, current list)') + '</label><div class="rowf"><select id="bcat"></select><label><input type="checkbox" id="bis" checked> ' + L('المتوفر فقط', 'In stock only') + '</label><button type="button" class="b" id="ball">' + L('تحديد الكل', 'Select all') + '</button><button type="button" class="b" id="bnone">' + L('إلغاء الكل', 'Clear') + '</button></div><div class="chk" id="bp"></div></div></div><div class="row"><div><label>' + L('عدد المنشورات (حتى ٣٠)', 'Number of posts (up to 30)') + '</label><input id="bn" type="number" min="1" max="30" value="7"></div><div><label>' + L('تاريخ البداية', 'Start date') + '</label>' + TGDate.html({id:'bd',value:new Date().toISOString().slice(0, 10)}) + '</div><div><label>' + L('كل', 'Every') + '</label><select id="bs"><option value="1">' + L('يوم', 'day') + '</option><option value="2">' + L('يومين', '2 days') + '</option><option value="3">' + L('٣ أيام', '3 days') + '</option><option value="7">' + L('أسبوع', 'week') + '</option></select></div></div><div class="row"><div><label>' + L('اللغة', 'Language') + '</label><select id="bl"><option value="ar">العربية</option><option value="en">English</option><option value="both">' + L('الاثنين بالتبادل', 'Both, alternating') + '</option></select></div><div><label>' + L('حجم الصورة', 'Image size') + '</label><select id="bz"><option value="1080x1350">' + L('منشور 4:5', 'Post 4:5') + '</option><option value="1080x1080">' + L('مربع 1:1', 'Square 1:1') + '</option><option value="1080x1920">' + L('ستوري 9:16', 'Story 9:16') + '</option></select></div><div><label>' + L('القناة', 'Channel') + '</label><select id="bch">' + CHANNELS.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === 'instagram' ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></div><div><label>' + L('الألوان', 'Theme') + '</label><select id="bt"><option value="mix">' + L('تبديل', 'Mix') + '</option><option value="cream">' + L('كريمي', 'Cream') + '</option><option value="taupe">' + L('داكن', 'Dark') + '</option><option value="gold">' + L('ذهبي', 'Gold') + '</option></select></div></div><label>' + L('أنواع المحتوى (تتوزع بالتناوب)', 'Content mix (rotated across the posts)') + '</label><div class="chk" id="bm">' + Object.keys(TPL).map(function (k) { return '<label><input type="checkbox" value="' + k + '" ' + (k === 'reviews' ? '' : 'checked') + '> ' + (TPLN[k] || k) + '</label>'; }).join('') + '</div><div class="rowf"><button class="b p" id="bg">' + L('إنشاء', 'Generate') + '</button></div><p class="help">' + L('بيعمل نص وصورة لكل بوست من بيانات المنتجات. عدّل أي نص أو تاريخ أو شارة، واحذف اللي مش عاجبك، وبعدين ضيف الكل للتقويم أو نزّل الصور. مفيش ذكاء اصطناعي، دي قوالب.', 'Creates a caption and an image for each post from the product data. Edit any caption, date or badge, remove what you do not want, then add all to the calendar or download the images. Templates only, no AI.') + '</p><div id="bo"></div>') +
      sec('txt', '3. ' + L('قوالب الكابشن والإعلانات', 'Caption and ad-copy templates'), '<div class="rowf"><select id="tp">' + po + '</select><select id="tl"><option value="ar">العربية</option><option value="en">English</option></select><select id="tt"><option value="launch">' + L('إطلاق منتج', 'Launch') + '</option><option value="offer">' + L('عرض', 'Offer') + '</option><option value="features">' + L('مميزات', 'Features') + '</option><option value="urgency">' + L('آخر القطع', 'Low stock') + '</option><option value="style">' + 'How to wear it' + '</option><option value="story">' + L('كواليس', 'Behind the scenes') + '</option><option value="reviews">' + L('طلب رأي', 'Ask for reviews') + '</option></select></div><textarea id="tx" rows="8" class="mkt"></textarea><div class="rowf"><button class="b" id="tc">' + L('نسخ الكابشن', 'Copy caption') + '</button><button class="b" id="tsv">' + L('حفظ في التقويم', 'Save to calendar') + '</button></div><h4>' + L('نص إعلان (فيسبوك/انستجرام)', 'Ad copy (Facebook/Instagram)') + '</h4><textarea id="ad" rows="7" class="mkt"></textarea><div class="rowf"><button class="b" id="ac">' + L('نسخ الإعلان', 'Copy ad') + '</button></div><p class="help">' + L('القوالب بتتملى لوحدها من بيانات المنتج (الاسم، السعر، الخامة، المقاسات، الضمان، المخزون). عدّلها قبل النشر، والسطور الفاضية بتتشال لوحدها لو بيانات المنتج ناقصة.', 'Templates fill from the live products (name, colour, price, sale price, stock). Fabric, fit and tracking lines come from the TELEGANT site text. Edit before posting.') + '</p>') +
      sec('img', '4. ' + L('مصمم صور المنشورات والستوري', 'Post and story image designer'), '<div class="rowf"><select id="ip">' + po + '</select><select id="is"><option value="1080x1350">' + L('منشور 4:5', 'Post 4:5') + '</option><option value="1080x1080">' + L('مربع 1:1', 'Square 1:1') + '</option><option value="1080x1920">' + L('ستوري 9:16', 'Story 9:16') + '</option></select><select id="ist"><option value="cream">' + L('كريمي', 'Cream') + '</option><option value="taupe">' + L('بني', 'Taupe') + '</option><option value="gold">' + L('ذهبي', 'Gold') + '</option></select><select id="il"><option value="ar">العربية</option><option value="en">English</option></select></div><div class="row"><div><label>' + L('نص الشارة (مثال: عرض / جديد)', 'Badge text (e.g. Offer / New)') + '</label><input id="ib"></div><div><label>' + L('سطر الدعوة للتصرف', 'Call-to-action line') + '</label><input id="ic"></div></div><div class="cvw"><canvas id="cv" width="1080" height="1350"></canvas></div><div class="rowf"><a class="b p" id="idl" download="post.png">' + L('تحميل الصورة PNG', 'Download PNG') + '</a></div><p class="help">' + L('الصورة بتستخدم صورة المنتج المرفوعة (أو الصورة المؤقتة) وشعار المتجر. على الموبايل اضغط مطوّل على الصورة عشان تحفظها لو التحميل ما بدأش.', 'Uses the product photo and the TELEGANT logo. On a phone, long-press the image to save if the download does not start.') + '</p>') +
      sec('vid', '5. ' + L('مخطط الفيديو والسيناريو', 'Video storyboard and script'), '<div class="rowf"><select id="vp">' + po + '</select><select id="vl"><option value="en">English</option><option value="ar">العربية</option></select><select id="vt">' + VIDS.map(function (v) { return '<option value="' + v.id + '">' + v.t + '</option>'; }).join('') + '</select></div><div id="vo"></div><div class="rowf"><button class="b" id="vc">' + L('نسخ السيناريو', 'Copy script') + '</button><button class="b" id="vpdf">PDF</button></div><p class="help">' + L('دي قائمة لقطات وسيناريو جاهز تصوره بالموبايل. مفيش أي فيديو بيتولّد هنا.', 'This is a shot list and script to film on your phone. No video is generated here.') + '</p>') +
      sec('cmp', '6. ' + L('متابعة الحملات', 'Campaign tracker'), '<div class="rowf"><button class="b p" id="mcn">+ ' + L('حملة', 'New campaign') + '</button></div><div id="mcl"></div><p class="help">' + L('"طلبات المتجر" بتتحسب لوحدها من الطلبات اللي بين تاريخي الحملة (كل الطلبات في الفترة، مش بالضرورة جاية من الحملة). و"طلبات منسوبة" انت اللي بتكتبها (مثلاً من سؤال العميل أو كود الخصم).', '"Store orders" is counted automatically from orders between the campaign dates (all orders in that window, not only those from the campaign). "Attributed orders" is what you enter yourself (e.g. from asking customers or a discount code).') + '</p>') +
      sec('dsc', '7. ' + L('أفكار أكواد وعروض الخصم', 'Discount and promo ideas'), '<div class="tw"><table class="tbl"><tr><th>' + L('الفكرة', 'Idea') + '</th><th>' + L('ملاحظات', 'Notes') + '</th></tr>' + DISC.map(function (d) { return '<tr><td><b>' + d[0] + '</b></td><td>' + d[1] + '</td></tr>'; }).join('') + '</table></div><div class="rowf" style="margin-top:10px"><label>' + L('هامش الربح %', 'Margin %') + '</label><input id="dm" type="number" value="30" style="width:90px"><label>' + L('أقصى خصم آمن', 'Max safe discount') + '</label><b id="dmo"></b></div><p class="help">' + L('أكواد الخصم مش مفعّلة في الدفع دلوقتي، فدي أفكار تستخدمها بإيدك (مثلاً بتنزّل السعر المقارن للمنتج).', 'Promo codes are not wired into checkout yet, so these are ideas for manual use (for example by setting a product compare-at price).') + '</p>') +
      sec('tools', '8. ' + L('أدوات فيديو رخيصة ومجانية', 'Cheap and free video tools'), '<p class="help">' + L('تم الفحص بتاريخ ', 'Checked on ') + CHECKED + L('. الأسعار تتغير، فاعتمد على صفحة الأسعار الرسمية قبل الشراء. لا توجد عمولة أو ارتباط بأي أداة.', '. Prices change, so confirm on the official page before paying. No affiliation or commission with any tool.') + '</p><div class="tw"><table class="tbl"><tr><th>' + L('الأداة', 'Tool') + '</th><th>' + L('مناسبة لـ', 'Good for') + '</th><th>' + L('السعر (من الصفحة الرسمية)', 'Price (from the official page)') + '</th><th>' + L('رابط', 'Link') + '</th></tr>' + TOOLS.map(function (t) { return '<tr><td><b>' + t[0] + '</b></td><td>' + t[1] + '</td><td>' + t[2] + '</td><td><a href="' + t[3] + '" target="_blank" rel="noopener">' + L('فتح', 'Open') + '</a></td></tr>'; }).join('') + '</table></div><div class="note" style="margin-top:10px">' + L('نصيحة صادقة للملابس: الأرخص والأكثر إقناعاً إنك تصوّر القطعة الحقيقية بالموبايل وتعدّلها في CapCut. فيديو الذكاء الاصطناعي ممكن يطلع شكل مش مطابق للمنتج الحقيقي، فاستخدمه للخلفيات والمشاهد العامة بس.', 'Honest tip for clothing: the cheapest and most convincing option is filming the real shirt on a person and editing in CapCut. AI-generated video can change the fabric, colour or fit, so use it for backgrounds and mood shots only.') + '</div>')
      + sec('pixel', '9. Facebook (Meta) Pixel and campaign links', '<p class="help">Enter your Pixel ID (digits only) from Events Manager to see whether campaigns work. It is not a secret. Once saved it loads on the store and sends PageView, ViewContent, AddToCart, InitiateCheckout, Purchase (EGP value) and Contact (WhatsApp or chat click).</p><div class="row"><div><label>Pixel ID</label><input id="pxid" inputmode="numeric" dir="ltr" placeholder="1234567890123456"></div></div><div class="rowf"><button type="button" class="b p" id="pxs">Save Pixel</button><button type="button" class="b" id="pxc">Check status</button><button type="button" class="b" id="pxr">Remove</button></div><div id="pxo"></div><div class="note"><b>How to test:</b> open Events Manager, then Test events, enter the store URL and it opens the store in a new window. Open a product and add it to the cart and the events appear within seconds.</div><div class="note" style="margin-top:8px">Visitors may need a privacy notice and consent depending on your country or your audience, because the Pixel collects browsing data. Ask a professional if unsure.</div><h4>Campaign link with UTM</h4><p class="help">Use this link in your ad. The source is saved with each order (orders.attribution) so you can measure the campaign.</p><div class="row"><div><label>utm_source</label><input id="u1" value="facebook" dir="ltr"></div><div><label>utm_medium</label><input id="u2" value="paid" dir="ltr"></div><div><label>utm_campaign</label><input id="u3" placeholder="eid-offer" dir="ltr"></div></div><input id="u4" readonly dir="ltr"><div class="rowf"><button type="button" class="b" id="u5">Copy link</button></div>');
    window.__mkProds = prods;
    $('#mkroot').innerHTML = h; $('#mkroot').setAttribute('dir', isAr() ? 'rtl' : 'ltr');
    cbWire(); cbDraw();
    (function () { var sl = document.getElementById('mkLang'); if (sl) sl.onchange = function () { try { localStorage.setItem(LK, this.value); } catch (e) { } V.mkt(); }; })();
    /* where a line exists in both languages, show only the one the page is in */
    (function () { var r = document.getElementById('mkroot'); if (!r) return; var ar = isAr();
      [].slice.call(r.querySelectorAll('.bmar')).forEach(function (el) {
        el.style.display = ar ? '' : 'none';
        var pv = el.previousElementSibling;
        if (pv && pv.classList && !pv.classList.contains('bmar')) pv.style.display = ar ? 'none' : '';
      });
    })();
    (async function () { var cur = await sb.from('site_settings').select('value').eq('key', 'pixel').maybeSingle(); if (cur.data && cur.data.value && $('#pxid')) $('#pxid').value = cur.data.value.id || ''; })();
    (function () { var base = location.href.replace(/[^\/]*$/, ''), ub = function () { $('#u4').value = base + 'index.html?utm_source=' + encodeURIComponent($('#u1').value.trim()) + '&utm_medium=' + encodeURIComponent($('#u2').value.trim()) + '&utm_campaign=' + encodeURIComponent($('#u3').value.trim()); }; ['#u1', '#u2', '#u3'].forEach(function (x) { $(x).oninput = ub; }); ub();
      $('#u5').onclick = function () { copy($('#u4').value); };
      var out = function (c, m) { $('#pxo').innerHTML = '<div class="note ' + c + '">' + m + '</div>'; };
      $('#pxs').onclick = async function () { var id = $('#pxid').value.trim(); if (!/^\d{8,20}$/.test(id)) { out('err', 'The Pixel ID must be digits only (8 to 20 digits)'); return; } var x = await sb.from('site_settings').upsert({ key: 'pixel', value: { id: id } }); out(x.error ? 'err' : 'okb', x.error ? esc(x.error.message) : 'Saved. It goes live on the store within a few minutes (page cache).'); };
      $('#pxr').onclick = async function () { var x = await sb.from('site_settings').delete().eq('key', 'pixel'); $('#pxid').value = ''; out(x.error ? 'err' : 'okb', x.error ? esc(x.error.message) : 'Pixel removed. It will no longer load on the store.'); };
      $('#pxc').onclick = function () { out('', 'Checking...'); var fr = document.createElement('iframe'); fr.style.cssText = 'position:absolute;left:-9999px;width:400px;height:300px;border:0'; fr.src = base + 'index.html?pxcheck=' + Date.now(); fr.onload = function () { setTimeout(function () { var ok = false, ids = ''; try { ok = !!fr.contentWindow.fbq; ids = fr.contentWindow.TG && fr.contentWindow.TG.px && fr.contentWindow.TG.px.id || ''; } catch (e) { } fr.remove(); out(ok ? 'okb' : '', ok ? 'Pixel is loaded on the store. ID: <b dir="ltr">' + esc(ids) + '</b>' : 'The Pixel is not loaded right now (no ID saved, or the page cache has not refreshed yet).'); }, 3500); }; document.body.appendChild(fr); };
    })();
    var pid = function (sel) { return prods.filter(function (p) { return String(p.id) === $(sel).value; })[0] || prods[0]; };
    /* strategy */
    function sug() { var f = $('#mpl'), b = +f.budget.value || 0, ch = [].map.call(f.querySelectorAll('[name=ch]:checked'), function (x) { return x.value; }); var w = { facebook: 3, instagram: 3, tiktok: 2, whatsapp: 1, google: 2, youtube: 1 }, tot = ch.reduce(function (a, c) { return a + w[c]; }, 0) || 1;
      /* the last channel takes the remainder, so the split adds up to the budget exactly instead of a pound over it */
      var amts = [], acc = 0; ch.forEach(function (c, i) { var a = (i === ch.length - 1) ? Math.max(0, b - acc) : Math.round(b * w[c] / tot); amts.push(a); acc += a; });
      $('#msug').innerHTML = '<h4>' + L('اقتراح توزيع الميزانية (قاعدة عامة)', 'Suggested budget split (rule of thumb)') + '</h4>' + (ch.length ? '<div class="tw"><table class="tbl"><tr><th>' + L('القناة', 'Channel') + '</th><th>%</th><th>' + L('المبلغ', 'Amount') + '</th></tr>' + ch.map(function (c, ci) { var pc = Math.round(100 * w[c] / tot); return '<tr><td>' + CHANNELS.filter(function (x) { return x[0] === c; })[0][1] + '</td><td>' + pc + '%</td><td>' + money(amts[ci]) + '</td></tr>'; }).join('') + '</table></div>' : '<p class="help">' + L('اختار قناة واحدة على الأقل', 'Pick at least one channel') + '</p>') + '<p class="help">' + L('خطوات مقترحة: ١) ٣ بوستات في الأسبوع بصور حقيقية. ٢) ريل أو تيك توك كل أسبوع. ٣) استخدم واتساب للرد السريع وقفل الطلب. ٤) سجّل كل حملة في المتابعة وقارن النتايج بعد ٢-٤ أسابيع.', 'Suggested steps: 1) 3 posts a week with the real model photos. 2) One Reel/TikTok a week. 3) Use WhatsApp for fast replies and closing. 4) Log each campaign in the tracker and compare after 2-4 weeks.') + '</p>'; }
    $('#mpl').onchange = $('#mpl').oninput = sug; sug();
    $('#mpl').onsubmit = async function (e) { e.preventDefault(); var f = e.target, d = { goal: f.goal.value, audience: f.audience.value, budget: +f.budget.value || 0, notes: f.notes.value, channels: [].map.call(f.querySelectorAll('[name=ch]:checked'), function (x) { return x.value; }) }; var r = plan ? await sb.from('marketing_items').update({ data: d, updated_at: new Date().toISOString() }).eq('id', plan.id).select() : await sb.from('marketing_items').insert({ kind: 'plan', data: d }).select(); $('#mplo').innerHTML = r.error ? '<div class="note err">' + esc(r.error.message) + '</div>' : '<div class="note okb">' + L('تم الحفظ', 'Saved') + '</div>'; if (!r.error && r.data && r.data[0]) plan = r.data[0]; };
    /* calendar */
    /* a stored caption that still carries the phone number is marked, and can be cleaned in one press */
    function hasPhone(t) { return /(\+?20\s?110\s?163\s?2040|201101632040|\{phone\})/.test(String(t || '')); }
    function stripPhone(t) { return String(t || '').replace(/\s*(?:للطلب|اطلبه الآن|اطلبه الان|اتصل|Order now|Call|واتساب|WhatsApp)?\s*[:：]?\s*\+?(?:20\s?)?110\s?163\s?2040/g, '').replace(/\{phone\}/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); }
    function drawPosts() { $('#mpl2').innerHTML = posts.length ? '<div class="tw"><table class="tbl kc"><tr><th>' + L('التاريخ', 'Date') + '</th><th>' + L('القناة', 'Channel') + '</th><th>' + L('الحالة', 'Status') + '</th><th>' + L('المحتوى', 'Content') + '</th><th></th></tr>' + posts.slice().sort(function (a, b) { return (a.data.date || '') < (b.data.date || '') ? -1 : 1; }).map(function (p) {
      var ph = hasPhone(p.data.text), full = String(p.data.text || '');
      /* On a phone this row is a card in the same frame as the order cards: the date on one line
         with the channel at the far end of it, the status and its chips under that, then the first
         lines of the caption, then Open. Behind Open: the whole caption and the three buttons -
         Edit, Remove number, Used - so a thumb cannot change a post by accident. Above 560px every
         wrapper here is display:contents and the Open button does not exist, so the table is the
         table it was. */
      return '<tr>' +
        '<td data-label="' + L('التاريخ', 'Date') + '"><span class="k-date">' + esc(p.data.date || '-') + '</span></td>' +
        '<td data-label="' + L('القناة', 'Channel') + '"><span class="k-chan">' + esc(p.data.channel || '') + '</span></td>' +
        '<td data-label="' + L('الحالة', 'Status') + '"><span class="k-stat"><span class="st ' + (p.data.status === 'posted' ? 'delivered' : p.data.status === 'scheduled' ? 'confirmed' : 'new') + '">' + STAT[p.data.status || 'idea'] + '</span> ' + (p.data.used ? '<span class="uchip on">' + L('اتستخدم', 'Used') + '</span>' : '') + '</span></td>' +
        '<td data-label="' + L('المحتوى', 'Content') + '" style="white-space:pre-wrap" dir="auto">' + (ph ? '<span class="uchip old">' + L('نص قديم فيه رقم تليفون', 'Old text with a phone number') + '</span> ' : '') + '<span class="k-prev">' + esc(full.slice(0, 160)) + '</span><span class="k-full">' + esc(full) + '</span></td>' +
        '<td class="acts"><span class="k-acts"><button class="b k-open" type="button" data-mopen="1" aria-expanded="false">' + L('افتح', 'Open') + '</button><span class="k-acts2"><button class="b" data-pe="' + p.id + '">' + L('تعديل', 'Edit') + '</button>' + (ph ? '<button class="b" data-pstrip="' + p.id + '">' + L('شيل الرقم', 'Remove number') + '</button>' : '') + '<button class="b" data-puse="' + p.id + '">' + (p.data.used ? L('مش مستخدم', 'Not used') : L('اتستخدم', 'Used')) + '</button></span></span></td>' +
      '</tr>'; }).join('') + '</table></div>' : '<p class="help">' + L('لا توجد منشورات بعد', 'No posts yet') + '</p>'; }
    drawPosts();
    function postModal(p, pre) { var d = (p && p.data) || pre || { date: new Date().toISOString().slice(0, 10), channel: 'instagram', status: 'idea', text: '' }; var m = A.modal('<div class="mh"><h2>' + L('منشور', 'Post') + '</h2><button class="b" data-x type="button">&times;</button></div><form class="f" id="pof" style="padding-block:12px"><div class="row"><div><label>' + L('التاريخ', 'Date') + '</label>' + TGDate.html({name:'d',value:d.date,req:true}) + '</div><div><label>' + L('القناة', 'Channel') + '</label><select name="c">' + CHANNELS.map(function (c) { return '<option value="' + c[1] + '"' + (c[1] === d.channel ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></div></div><div><label>' + L('الحالة', 'Status') + '</label><select name="s">' + Object.keys(STAT).map(function (k) { return '<option value="' + k + '"' + (k === d.status ? ' selected' : '') + '>' + STAT[k] + '</option>'; }).join('') + '</select></div><div><label>' + L('النص', 'Text') + '</label><textarea name="t" rows="8">' + esc(d.text) + '</textarea></div><div id="poe"></div><div class="rowf stickyb"><button class="b p">' + L('حفظ', 'Save') + '</button>' + (p ? '<button type="button" class="b" id="pod">' + L('حذف', 'Delete') + '</button>' : '') + '</div></form>'); m.querySelector('[data-x]').onclick = function () { m.remove(); };
      if (p) m.querySelector('#pod').onclick = async function () { if (!confirm(L('حذف المنشور؟', 'Delete this post?'))) return; await sb.from('marketing_items').delete().eq('id', p.id); m.remove(); A.go('mkt'); };
      m.querySelector('#pof').onsubmit = async function (e) { e.preventDefault(); var f = e.target, dd = { date: f.d.value, channel: f.c.value, status: f.s.value, text: f.t.value }; var r = p ? await sb.from('marketing_items').update({ data: dd, updated_at: new Date().toISOString() }).eq('id', p.id) : await sb.from('marketing_items').insert({ kind: 'post', data: dd }); if (r.error) { m.querySelector('#poe').innerHTML = '<div class="note err">' + esc(r.error.message) + '</div>'; return; } m.remove(); toast(L('تم الحفظ', 'Saved')); A.go('mkt'); }; }
    $('#mpn').onclick = function () { postModal(null); }; $('#mpl2').onclick = async function (e) {
      var op = e.target.getAttribute('data-mopen');
      if (op) { var tr = e.target.closest('tr'); if (!tr) return; var open = tr.classList.toggle('open'); e.target.textContent = open ? L('إغلاق', 'Close') : L('افتح', 'Open'); e.target.setAttribute('aria-expanded', open ? 'true' : 'false'); return; }
      var id = e.target.getAttribute('data-pe'); if (id) { postModal(posts.filter(function (p) { return String(p.id) === id; })[0]); return; }
      var sid = e.target.getAttribute('data-pstrip');
      if (sid) { var q = posts.filter(function (p) { return String(p.id) === sid; })[0]; if (!q) return; var d2 = Object.assign({}, q.data); d2.text = stripPhone(d2.text); d2.old = true; var r2 = await sb.from('marketing_items').update({ data: d2, updated_at: new Date().toISOString() }).eq('id', q.id); if (!r2.error) { q.data = d2; drawPosts(); toast(L('اتشال الرقم', 'Number removed')); } return; }
      var uid = e.target.getAttribute('data-puse');
      if (uid) { var q2 = posts.filter(function (p) { return String(p.id) === uid; })[0]; if (!q2) return; var d3 = Object.assign({}, q2.data); d3.used = !d3.used; var r3 = await sb.from('marketing_items').update({ data: d3, updated_at: new Date().toISOString() }).eq('id', q2.id); if (!r3.error) { q2.data = d3; if (d3.used) bmarkSeen(d3.text, true); drawPosts(); } return; }
    };
    /* templates */
    function txt() { var p = pid('#tp'), lang = $('#tl').value, v = pv(p, lang), t = TPL[$('#tt').value][lang]; v.material = v.material ? (lang === 'ar' ? 'الخامة: ' : 'Material: ') + v.material : ''; v.dims = v.dims ? (lang === 'ar' ? ' | المقاس: ' : ' | Size: ') + v.dims : '';
      var raw = t.replace(/\{material\}\{dims\}/, '{material}{dims}'); var out = fill(raw, v); $('#tx').value = out + '\n\n' + hashtags(lang);
      var a = AD[lang], vv = pv(p, lang); $('#ad').value = (lang === 'ar' ? 'العناوين:\n' : 'Headlines:\n') + a.h.map(function (x) { return '- ' + fill(x, vv); }).join('\n') + (lang === 'ar' ? '\n\nالنص الأساسي:\n' : '\n\nPrimary text:\n') + fill(a.b, vv).replace(/\s+/g, ' ') + (lang === 'ar' ? '\n\nزر الدعوة: ' : '\n\nCall to action: ') + a.c; }
    ['#tp', '#tl', '#tt'].forEach(function (s) { $(s).onchange = txt; }); txt();
    $('#tc').onclick = function () { copy($('#tx').value); }; $('#ac').onclick = function () { copy($('#ad').value); };
    $('#tsv').onclick = function () { postModal(null, { date: new Date().toISOString().slice(0, 10), channel: 'Instagram', status: 'draft', text: $('#tx').value }); };
    /* image designer */
    var logoImg = new Image(); logoImg.src = 'MEBG-GOLDEN.png';
    var IMC = {}; function loadImg(src) { return IMC[src] || (IMC[src] = new Promise(function (res) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; })); }
    function wrap(c, text, x, y, w, lh, maxL, align) { var words = String(text).split(/\s+/), line = '', lines = []; words.forEach(function (wd) { var t = line ? line + ' ' + wd : wd; if (c.measureText(t).width > w && line) { lines.push(line); line = wd; } else line = t; }); lines.push(line); lines.slice(0, maxL).forEach(function (l, i) { c.fillText(l, x, y + i * lh); }); return Math.min(lines.length, maxL) * lh; }
    var drawing = 0;
    async function paint(cv, p, o, my) { var sz = o.size.split('x'), W = +sz[0], H = +sz[1], st = o.style, lang = o.lang, ar = lang === 'ar', v = pv(p, lang), c = cv.getContext('2d'); cv.width = W; cv.height = H;
      var pal = { cream: ['#faf6ee', '#2a2114', '#b8892f'], taupe: ['#16110a', '#f1e9d6', '#e8cf86'], gold: ['#b8892f', '#16110a', '#ffffff'] }[st], bg = pal[0], fg = pal[1], ac = pal[2];
      c.fillStyle = bg; c.fillRect(0, 0, W, H); c.direction = ar ? 'rtl' : 'ltr'; var img = await loadImg(p.image_url || 'MEBG-GOLDEN.png'); if (my !== undefined && my !== drawing) return; var lg = await loadImg('MEBG-GOLDEN.png'); if (my !== undefined && my !== drawing) return;
      var pad = 60, ph = Math.round(H * (H > W * 1.5 ? .5 : .56)), px = pad, pw = W - 2 * pad; c.save(); c.beginPath(); c.roundRect ? c.roundRect(px, 150, pw, ph, 32) : c.rect(px, 150, pw, ph); c.clip(); c.fillStyle = '#efe6d6'; c.fillRect(px, 150, pw, ph); if (img) { var r = Math.max(pw / img.width, ph / img.height), iw = img.width * r, ih = img.height * r; c.drawImage(img, px + (pw - iw) / 2, 150 + Math.min(0, Math.max(ph - ih, (ph - ih) * 0.3)), iw, ih); } c.restore();
      if (lg) { var lh = 110, lw = lh * lg.width / lg.height; c.save(); if (st === 'taupe' || st === 'gold') { c.globalAlpha = 1; } c.drawImage(lg, ar ? W - pad - lw : pad, 20, lw, lh); c.restore(); }
      c.fillStyle = fg; c.font = '700 34px Cairo, Inter, sans-serif'; c.textAlign = ar ? 'left' : 'right'; c.fillText('TELEGANT', ar ? pad : W - pad, 88);
      var badge = o.badge; if (badge) { c.font = '800 36px Cairo, Inter, sans-serif'; var bw = c.measureText(badge).width + 56; c.fillStyle = '#b8892f'; var bx = ar ? W - pad - bw - 20 : pad + 20; c.beginPath(); c.roundRect ? c.roundRect(bx, 150 + 20, bw, 60, 30) : c.rect(bx, 170, bw, 60); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(badge, bx + bw / 2, 170 + 42); }
      var ty = 150 + ph + 70, x = ar ? W - pad : pad; c.textAlign = ar ? 'right' : 'left'; c.fillStyle = fg; c.font = '800 54px Cairo, Inter, sans-serif'; var used = wrap(c, v.name, x, ty, W - 2 * pad, 64, 2); ty += used + 14;
      c.fillStyle = ac; c.font = '800 68px Cairo, Inter, sans-serif'; c.fillText(v.price, x, ty + 30); if (v.old) { c.fillStyle = fg; c.globalAlpha = .6; c.font = '500 36px Cairo, Inter, sans-serif'; var pwid = c.measureText(v.price).width; c.save(); c.font = '800 68px Cairo, Inter, sans-serif'; pwid = c.measureText(v.price).width; c.restore(); var ox = ar ? x - pwid - 24 : x + pwid + 24; c.textAlign = ar ? 'right' : 'left'; c.fillText(v.old, ox, ty + 28); var ow = c.measureText(v.old).width; c.fillRect(ar ? ox - ow : ox, ty + 14, ow, 3); c.globalAlpha = 1; }
      ty += 80; c.fillStyle = fg; c.font = '600 36px Cairo, Inter, sans-serif'; c.textAlign = ar ? 'right' : 'left'; var cta = o.cta || (ar ? 'اطلب من موقعنا' : 'Visit our website'); wrap(c, cta, x, ty, W - 2 * pad, 46, 2);
      c.font = '500 26px Cairo, Inter, sans-serif'; c.globalAlpha = .7; c.textAlign = 'center'; c.fillText(ar ? 'مقاسك بالظبط · تتبع مباشر لطلبك' : 'Made to your fit · Live order tracking', W / 2, H - 36); c.globalAlpha = 1;
return true; }
    async function drawImg() { var my = ++drawing, p = pid('#ip'), sz = $('#is').value.split('x'), W = +sz[0], H = +sz[1], cv = $('#cv'); if (!(await paint(cv, p, { size: $('#is').value, style: $('#ist').value, lang: $('#il').value, badge: $('#ib').value.trim(), cta: $('#ic').value.trim() }, my))) return;
      cv.toBlob(function (b) { if (!b || my !== drawing) return; var a = $('#idl'); if (!a) return; if (a.href && a.href.indexOf('blob:') === 0) URL.revokeObjectURL(a.href); a.href = URL.createObjectURL(b); a.download = 'TELEGANT-' + (p.slug || p.id) + '-' + W + 'x' + H + '.png'; }, 'image/png'); }

    ['#ip', '#is', '#ist', '#il'].forEach(function (s) { $(s).onchange = drawImg; }); $('#ib').oninput = $('#ic').oninput = drawImg;
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawImg); else drawImg();
    /* ---- batch content: several posts at once ---- */
    var BADGE = { launch: ['جديد', 'New'], offer: ['عرض', 'Offer'], urgency: ['آخر القطع', 'Last pieces'] }, THEMES = ['cream', 'taupe', 'gold'], BATCH = [], bgen = 0;
    function caption(p, lang, tk) { var v = pv(p, lang), t = TPL[tk][lang]; v.material = v.material ? (lang === 'ar' ? 'الخامة: ' : 'Material: ') + v.material : ''; v.dims = v.dims ? (lang === 'ar' ? ' | المقاس: ' : ' | Size: ') + v.dims : ''; return fill(t, v) + '\n\n' + hashtags(lang); }
    function addDays(d, n) { var x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }
    function crcT() { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; }
    var CRC = crcT(); function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
    function zipBlob(files) { var parts = [], cd = [], off = 0, enc = new TextEncoder(), dt = new Date(), tm = (dt.getHours() << 11) | (dt.getMinutes() << 5) | (dt.getSeconds() >> 1), dd = ((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate();
      files.forEach(function (f) { var nm = enc.encode(f.name), cr = crc32(f.data), h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, tm, true); h.setUint16(12, dd, true); h.setUint32(14, cr, true); h.setUint32(18, f.data.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
        parts.push(h.buffer, nm, f.data); var c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, tm, true); c.setUint16(14, dd, true); c.setUint32(16, cr, true); c.setUint32(20, f.data.length, true); c.setUint32(24, f.data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true); cd.push(c.buffer, nm); off += 30 + nm.length + f.data.length; });
      var cs = cd.reduce(function (a, x) { return a + (x.byteLength || x.length); }, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true); return new Blob(parts.concat(cd, [e.buffer]), { type: 'application/zip' }); }
    function blobOf(cv) { return new Promise(function (res) { cv.toBlob(res, 'image/png'); }); }
    var cats = (await sb.from('categories').select('*')).data || [], bchk = {};
    function bprods() { var c = $('#bcat').value, ins = $('#bis').checked; [].forEach.call(document.querySelectorAll('#bp input'), function (x) { bchk[x.value] = x.checked; });
      var list = prods.filter(function (p) { return (!c || String(p.category_id) === c) && (!ins || p.stock == null || Number(p.stock) > 0); });
      $('#bp').innerHTML = list.length ? list.map(function (p) { return '<label><input type="checkbox" value="' + p.id + '" ' + (bchk[p.id] === false ? '' : 'checked') + '> ' + esc((isAr() ? p.name_ar : p.name_en) || p.name_en || p.name_ar) + (p.stock != null ? ' <small>(' + p.stock + ')</small>' : '') + '</label>'; }).join('') : '<span class="help">' + L('لا توجد منتجات مطابقة', 'No matching products') + '</span>'; }
    $('#bcat').innerHTML = '<option value="">' + L('كل الأقسام', 'All categories') + '</option>' + cats.map(function (c) { return '<option value="' + c.id + '">' + esc((isAr() ? c.name_ar : c.name_en) || c.name_en || c.name_ar) + '</option>'; }).join('');
    $('#bcat').onchange = $('#bis').onchange = bprods; bprods();
    $('#ball').onclick = function () { [].forEach.call(document.querySelectorAll('#bp input'), function (x) { x.checked = true; }); }; $('#bnone').onclick = function () { [].forEach.call(document.querySelectorAll('#bp input'), function (x) { x.checked = false; }); };
    function bsel() { return [].map.call(document.querySelectorAll('#bp input:checked'), function (x) { return x.value; }); }
    async function bimg(it) { var cv = document.createElement('canvas'); await paint(cv, it.p, { size: $('#bz').value, style: it.style, lang: it.lang, badge: it.badge, cta: '' }); var b = await blobOf(cv); if (it.url) URL.revokeObjectURL(it.url); it.blob = b; it.url = URL.createObjectURL(b); }
    function bfile(it, i) { return String(i + 1).padStart(2, '0') + '-' + it.date + '-' + (it.p.slug || it.p.id) + '.png'; }
    function bdraw() { var o = $('#bo'); if (!BATCH.length) { o.innerHTML = ''; return; }
      o.innerHTML = '<div class="rowf"><button class="b p" id="bcal">' + L('إضافة الكل للتقويم', 'Add all to calendar') + '</button><button class="b" id="bcp">' + L('نسخ كل النصوص', 'Copy all text') + '</button><button class="b" id="bzip">' + L('تحميل كل الصور (ZIP)', 'Download all images (ZIP)') + '</button></div><div id="bst" class="help"></div><div class="bgrid">' + BATCH.map(function (it, i) { return '<div class="bc' + (it.used ? ' used' : '') + '" data-i="' + i + '"><img alt="" src="' + it.url + '"><div class="help"><span class="uchip' + (it.used ? ' on' : '') + '">' + (it.used ? L('اتستخدم', 'Used') : L('مش مستخدم', 'Not used')) + '</span> ' + (i + 1) + '. ' + esc((it.lang === 'ar' ? it.p.name_ar : it.p.name_en) || it.p.name_ar || it.p.name_en || '') + ' · ' + (TPLN[it.tk] || it.tk) + '</div><label>' + L('التاريخ', 'Date') + '</label>' + TGDate.html({cls:'bdt',value:it.date}) + '<label>' + L('نص المنشور', 'Caption') + '</label><textarea class="btx" rows="7" dir="' + (it.lang === 'ar' ? 'rtl' : 'ltr') + '">' + esc(it.text) + '</textarea><label>' + L('نص الشارة', 'Badge') + '</label><input class="bbg" value="' + esc(it.badge) + '"><div class="rowf"><a class="b" download="' + bfile(it, i) + '" href="' + it.url + '">PNG</a><button class="b buse" type="button">' + (it.used ? L('رجّعه: مش مستخدم', 'Mark as not used') : L('علّمه: اتستخدم', 'Mark as used')) + '</button><button class="b brm" type="button">' + L('حذف', 'Remove') + '</button></div></div>'; }).join('') + '</div>'; }
    /* ---- what he has already been given ----
       Every caption this page produces is remembered. A new batch never repeats one: it compares on
       the words, ignoring dates, prices, numbers and punctuation, so "same caption with the date changed"
       counts as the same caption. Marking a post used also retires its caption for good. */
    var SEENK = 'tg_mk_seen';
    function bnorm(t) {
      return String(t || '').toLowerCase()
        .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
        .replace(/[\u0600-\u06FF]/g, function (c) { return c; })
        .replace(/[0-9\u0660-\u0669]+/g, ' ')
        .replace(/[^\w\u0600-\u06FF ]+/g, ' ')
        .replace(/\s+/g, ' ').trim();
    }
    function bset(t) { var o = {}, w = bnorm(t).split(' ').filter(Boolean); w.forEach(function (x) { o[x] = 1; }); return { o: o, n: w.length }; }
    function bsim(a, b) {
      var A = bset(a), B = bset(b); if (!A.n || !B.n) return 0;
      var hit = 0; for (var k in A.o) if (B.o[k]) hit++;
      return hit / (A.n + B.n - hit);
    }
    function bseen() { try { return JSON.parse(localStorage.getItem(SEENK) || '[]') || []; } catch (e) { return []; } }
    function bseenSave(list) { try { localStorage.setItem(SEENK, JSON.stringify(list.slice(-500))); } catch (e) { } }
    function bisDup(text) { var L2 = bseen(); for (var i = 0; i < L2.length; i++) if (bsim(text, L2[i].t) >= 0.8) return true; return false; }
    function bmarkSeen(text, used) { var L2 = bseen(); L2.push({ t: String(text || '').slice(0, 400), used: !!used, ts: Date.now() }); bseenSave(L2); }
    $('#bg').onclick = async function () { var sel = prods.filter(function (p) { return bsel().indexOf(String(p.id)) > -1; }), tks = [].map.call(document.querySelectorAll('#bm input:checked'), function (x) { return x.value; }), n = Math.max(1, Math.min(30, +$('#bn').value || 1)), st = +$('#bs').value, d0 = $('#bd').value, lg = $('#bl').value, th = $('#bt').value, ch = $('#bch').value, st2 = $('#bst0');
      if (!sel.length || !tks.length) { $('#bo').innerHTML = '<div class="note err">' + L('اختر منتجاً ونوع محتوى على الأقل', 'Pick at least one product and one content type') + '</div>'; return; }
      var my = ++bgen, b = this; b.disabled = true; BATCH = []; var skipped = 0;
      for (var i = 0; i < n; i++) { var p = sel[i % sel.length], tk = tks[(i + Math.floor(i / sel.length)) % tks.length], g = 0; while (g++ < tks.length && ((tk === 'offer' && !pv(p, 'en').old) || (tk === 'urgency' && (p.stock == null)))) tk = tks[(tks.indexOf(tk) + 1) % tks.length];
        if (tk === 'offer' && !pv(p, 'en').old) tk = tks.filter(function (x) { return x !== 'offer'; })[0] || 'launch'; var lang = lg === 'both' ? (i % 2 ? 'en' : 'ar') : lg;
        var txt = caption(p, lang, tk), tries = 0, alt = tk;
        while (bisDup(txt) && tries++ < tks.length + 2) { alt = tks[(tks.indexOf(alt) + 1 + tries) % tks.length]; if (alt === 'offer' && !pv(p, 'en').old) continue; if (alt === 'urgency' && p.stock == null) continue; txt = caption(p, lang, alt); }
        if (bisDup(txt)) { skipped++; continue; }
        BATCH.push({ p: p, tk: alt, lang: lang, style: th === 'mix' ? THEMES[i % 3] : th, badge: (BADGE[alt] || ['', ''])[lang === 'ar' ? 0 : 1], date: addDays(d0, i * st), text: txt, ch: ch, used: false }); }
      if (!BATCH.length) { b.disabled = false; $('#bo').innerHTML = '<div class="note">' + L('كل الكابشنات دي اتولدت قبل كده. غيّر نوع المحتوى أو المنتج، أو علّم القديم إنه اتستخدم.', 'Every caption for these choices has been generated before. Change the content type or the product, or mark the old ones used.') + '</div>'; return; }
      if (skipped) { $('#bst0') && ($('#bst0').textContent = skipped + L(' كابشن قديم اتخطى لأنك أخدته قبل كده.', ' old captions skipped because you already had them.')); }
      BATCH.forEach(function (it) { if (!bisDup(it.text)) bmarkSeen(it.text, false); });
      for (var j = 0; j < BATCH.length; j++) { $('#bo').innerHTML = '<p class="help">' + L('جاري التجهيز ', 'Preparing ') + (j + 1) + ' / ' + BATCH.length + '…</p>'; await bimg(BATCH[j]); if (my !== bgen) return; }
      b.disabled = false; bdraw(); };
    $('#bo').oninput = function (e) { var c = e.target.closest('.bc'); if (!c) return; var it = BATCH[+c.getAttribute('data-i')]; if (e.target.classList.contains('btx')) it.text = e.target.value; else if (e.target.classList.contains('bdt')) it.date = e.target.value; else if (e.target.classList.contains('bbg')) { it.badge = e.target.value; clearTimeout(it.tm); it.tm = setTimeout(async function () { await bimg(it); c.querySelector('img').src = it.url; c.querySelector('a').href = it.url; }, 500); } };
    $('#bo').onclick = async function (e) { var t = e.target, c = t.closest('.bc'); if (t.classList.contains('brm') && c) { BATCH.splice(+c.getAttribute('data-i'), 1); bdraw(); return; }
      if (t.classList.contains('buse') && c) { var it0 = BATCH[+c.getAttribute('data-i')]; it0.used = !it0.used; bmarkSeen(it0.text, it0.used); bdraw(); return; }
      if (t.id === 'bcp') { copy(BATCH.map(function (it, i) { return '#' + (i + 1) + ' (' + it.date + ')\n' + it.text; }).join('\n\n----------\n\n')); }
      if (t.id === 'bcal') { t.disabled = true; var rows = BATCH.map(function (it) { return { kind: 'post', data: { date: it.date, used: !!it.used, channel: (CHANNELS.filter(function (x) { return x[0] === it.ch; })[0] || ['', 'Instagram'])[1], status: 'draft', text: it.text } }; }); var r = await sb.from('marketing_items').insert(rows).select(); if (r.error) { $('#bst').innerHTML = '<span class="err">' + esc(r.error.message) + '</span>'; t.disabled = false; return; } (r.data || []).forEach(function (x) { posts.push(x); }); drawPosts(); $('#bst').textContent = L('تمت إضافة ', 'Added ') + rows.length + L(' منشور للتقويم كمسودات', ' posts to the calendar as drafts'); toast(L('تمت الإضافة', 'Added')); t.disabled = false; }
      if (t.id === 'bzip') { var fs = []; for (var i = 0; i < BATCH.length; i++) fs.push({ name: bfile(BATCH[i], i), data: new Uint8Array(await BATCH[i].blob.arrayBuffer()) }); var z = zipBlob(fs), u = URL.createObjectURL(z), a = document.createElement('a'); a.href = u; a.download = 'TELEGANT-posts-' + new Date().toISOString().slice(0, 10) + '.zip'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 20000); $('#bst').textContent = L('إن لم يبدأ التحميل على الهاتف، حمّل كل صورة من زر PNG', 'If the ZIP does not start on your phone, use each PNG button instead'); } };
    /* video */
    function vtxt() { var p = pid('#vp'), v0 = VIDS.filter(function (x) { return x.id === $('#vt').value; })[0], lang = $('#vl').value, v = pv(p, lang); var src = lang === 'ar' ? v0.ar : v0, rows = src.shots.map(function (s) { return [s[0], fill(s[1], v), fill(s[2], v)]; }); var sc = fill(src.s, v); return { rows: rows, script: sc, title: v0.t, name: v.name }; }
    function vdraw() { var d = vtxt(); $('#vo').innerHTML = '<div class="tw"><table class="tbl"><tr><th>' + L('الوقت', 'Time') + '</th><th>' + L('اللقطة', 'Shot') + '</th><th>' + L('نص على الشاشة', 'On-screen text') + '</th></tr>' + d.rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td></tr>'; }).join('') + '</table></div><p><b>' + L('السيناريو الصوتي', 'Voice script') + ':</b> ' + esc(d.script) + '</p>' + (($('#vl').value === 'en' && isAr()) ? '<p class="help">' + L('السيناريو ده مكتوب للإعلان الإنجليزي زي ما هو، ومش بيتترجم. لو عايز نسخة عربية، غيّر اللغة فوق لـ العربية.', 'This script is written for the English advert and is not translated. For an Arabic version, switch the language above to العربية.') + '</p>' : ''); }
    ['#vp', '#vt', '#vl'].forEach(function (s) { $(s).onchange = vdraw; }); vdraw();
    $('#vc').onclick = function () { var d = vtxt(); copy(d.title + ' - ' + d.name + '\n\n' + d.rows.map(function (r) { return r.join(' | '); }).join('\n') + '\n\n' + d.script); };
    $('#vpdf').onclick = async function () { var b = this, d = vtxt(); b.disabled = true; try { await TGReport.pdf({ lang: $('#vl').value, file: 'video-plan-' + new Date().toISOString().slice(0, 10), title: L('خطة فيديو', 'Video plan'), subtitle: d.title + ' - ' + d.name, sections: [{ title: L('قائمة اللقطات', 'Shot list'), head: [L('الوقت', 'Time'), L('اللقطة', 'Shot'), L('نص على الشاشة', 'On-screen text')], rows: d.rows }, { title: L('السيناريو', 'Script'), head: [L('النص', 'Text')], rows: [[d.script]] }] }); } catch (x) { toast(x.message); } b.disabled = false; };
    /* campaigns */
    async function cdraw() {
      var rows = []; var or_ = await sb.rpc('admin_orders_for', { p_tab: 'Marketing' }); var all = (or_ && or_.data) || [];
      var pxr = await sb.from('site_settings').select('value').eq('key', 'pixel').maybeSingle();
      var pxid = (pxr && pxr.data && pxr.data.value && String(pxr.data.value.id || '')) || '';
      var tagged = 0;
      for (var i = 0; i < camps.length; i++) {
        var d = camps[i].data, n = 0, rev = 0, tn = 0, trev = 0, tag = String(d.name || '').trim().toLowerCase();
        if (d.start && d.end) {
          var live = all.filter(function (r) { var t = String(r.created_at || '').slice(0, 10); return !r.deleted_at && r.status !== 'cancelled' && t >= d.start && t <= d.end; });
          n = live.length; rev = live.reduce(function (a, r) { return a + Number(r.total); }, 0);
        }
        /* orders that arrived on a link carrying this campaign's tag: the pixel saves the tag with the order */
        var hit = all.filter(function (r) {
          if (r.deleted_at || r.status === 'cancelled' || !r.attribution) return false;
          var c = String(r.attribution.utm_campaign || '').trim().toLowerCase();
          if (!c || !tag || c !== tag) return false;
          var t = String(r.created_at || '').slice(0, 10);
          return (!d.start || t >= d.start) && (!d.end || t <= d.end);
        });
        tn = hit.length; trev = hit.reduce(function (a, r) { return a + Number(r.total); }, 0); tagged += tn;
        rows.push({ c: camps[i], n: n, rev: rev, tn: tn, trev: trev });
      }
      var status = '<div class="note ' + (pxid ? 'okb' : '') + '">' +
        (pxid
          ? '<b>Pixel saved (' + esc(pxid) + ').</b> Every page view and every completed order reports itself to Meta with the amount in EGP, and the campaign tag on the link is saved with the order.'
          : '<b>No Pixel ID saved yet.</b> Nothing is sent to Meta, so there is no ad data to show: the orders below are counted from the store alone, and the numbers from Meta are not zeros, they do not exist. Save a Pixel ID in section 9 to switch it on.') +
        ' <b>' + tagged + '</b> order' + (tagged === 1 ? '' : 's') + ' in these campaigns came in on a tagged link.' +
        '<span class="bmar" dir="rtl">' + (pxid ? 'البيكسل متسجل (' + esc(pxid) + '). كل زيارة وكل طلب مكتمل بيتبعت لميتا بالمبلغ بالجنيه، وتاج الحملة اللي في اللينك بيتسجل مع الطلب.' : 'مفيش بيكسل متسجل لسه. مفيش حاجة بتتبعت لميتا، فمفيش بيانات إعلانات تتعرض: الطلبات تحت محسوبة من المتجر لوحده، وأرقام ميتا مش أصفار، هي مش موجودة أصلاً. سجّل رقم البيكسل في القسم 9 عشان يتشغل.') + '</span></div>';
      $('#mcl').innerHTML = status + (rows.length ? '<div class="tw"><table class="tbl"><tr><th>' + L('الحملة', 'Campaign') + '</th><th>' + L('الفترة', 'Dates') + '</th><th>' + L('الصرف', 'Spend') + '</th><th>' + L('طلبات المتجر', 'Store orders') + '</th><th>' + L('من تاج الحملة', 'From the campaign tag') + '</th><th>' + L('طلبات منسوبة يدوياً', 'Attributed, entered by you') + '</th><th>' + L('إيراد منسوب', 'Attributed revenue') + '</th><th>ROI</th><th></th></tr>' + rows.map(function (r) { var d = r.c.data, sp = +d.spend || 0, rv = +d.revenue || 0; return '<tr><td><b>' + esc(d.name) + '</b><br><small class="help">' + esc(d.channel || '') + '</small></td><td>' + esc((d.start || '') + ' → ' + (d.end || '')) + '</td><td>' + money(sp) + '</td><td>' + r.n + ' (' + money(r.rev) + ')</td><td><b>' + r.tn + '</b> (' + money(r.trev) + ')</td><td>' + (+d.orders || 0) + '</td><td>' + money(rv) + '</td><td>' + (sp ? Math.round(100 * (rv - sp) / sp) + '%' : '-') + '</td><td class="acts"><button class="b" data-ce="' + r.c.id + '">' + L('تعديل', 'Edit') + '</button></td></tr>'; }).join('') + '</table></div>' : '<p class="help">' + L('لا توجد حملات بعد', 'No campaigns yet') + '</p>');
    }
    cdraw();
    function campModal(p) { var d = (p && p.data) || { name: '', channel: 'Facebook', start: new Date().toISOString().slice(0, 10), end: new Date().toISOString().slice(0, 10), spend: 0, orders: 0, revenue: 0 }; var m = A.modal('<div class="mh"><h2>' + L('حملة', 'Campaign') + '</h2><button class="b" data-x type="button">&times;</button></div><form class="f" id="cf2" style="padding-block:12px"><div><label>' + L('اسم الحملة', 'Name') + '</label><input name="n" required value="' + esc(d.name) + '"></div><div class="row"><div><label>' + L('القناة', 'Channel') + '</label><input name="c" value="' + esc(d.channel) + '"></div><div><label>' + L('الصرف (ج.م)', 'Spend (EGP)') + '</label><input name="sp" type="number" min="0" inputmode="numeric" value="' + d.spend + '"></div></div><div class="row"><div><label>' + L('من', 'From') + '</label>' + TGDate.html({name:'s',value:d.start}) + '</div><div><label>' + L('إلى', 'To') + '</label>' + TGDate.html({name:'e',value:d.end}) + '</div></div><div class="row"><div><label>' + L('طلبات منسوبة', 'Attributed orders') + '</label><input name="o" type="number" min="0" inputmode="numeric" value="' + d.orders + '"></div><div><label>' + L('إيراد منسوب (ج.م)', 'Attributed revenue (EGP)') + '</label><input name="r" type="number" min="0" inputmode="numeric" value="' + d.revenue + '"></div></div><div id="ceo"></div><div class="rowf stickyb"><button class="b p">' + L('حفظ', 'Save') + '</button>' + (p ? '<button type="button" class="b" id="cdel">' + L('حذف', 'Delete') + '</button>' : '') + '</div></form>'); m.querySelector('[data-x]').onclick = function () { m.remove(); };
      if (p) m.querySelector('#cdel').onclick = async function () { if (!confirm(L('حذف الحملة؟', 'Delete this campaign?'))) return; await sb.from('marketing_items').delete().eq('id', p.id); m.remove(); A.go('mkt'); };
      m.querySelector('#cf2').onsubmit = async function (e) { e.preventDefault(); var f = e.target, dd = { name: f.n.value.trim(), channel: f.c.value, spend: +f.sp.value || 0, start: f.s.value, end: f.e.value, orders: +f.o.value || 0, revenue: +f.r.value || 0 }; var r = p ? await sb.from('marketing_items').update({ data: dd, updated_at: new Date().toISOString() }).eq('id', p.id) : await sb.from('marketing_items').insert({ kind: 'campaign', data: dd }); if (r.error) { m.querySelector('#ceo').innerHTML = '<div class="note err">' + esc(r.error.message) + '</div>'; return; } m.remove(); toast(L('تم الحفظ', 'Saved')); A.go('mkt'); }; }
    $('#mcn').onclick = function () { campModal(null); }; $('#mcl').onclick = function (e) { var id = e.target.getAttribute('data-ce'); if (id) campModal(camps.filter(function (c) { return String(c.id) === id; })[0]); };
    function dm() { var m = +$('#dm').value || 0; $('#dmo').textContent = Math.max(0, Math.floor(m * 0.5)) + '%'; } $('#dm').oninput = dm; dm();
  };

  var CSS = '.mk{background:var(--card);border:1px solid var(--line);border-radius:12px;margin-bottom:12px;overflow:hidden}.mk>summary{cursor:pointer;padding:14px 16px;font:600 16px Georgia,serif;list-style:none;min-height:24px;display:flex;align-items:center}.mk>summary::-webkit-details-marker{display:none}.mk>summary::after{content:"+";margin-inline-start:auto;font-size:22px;color:var(--gold)}.mk[open]>summary::after{content:"\\2212"}.mkb{padding:4px 16px 16px}' +
    '#mkroot .rowf{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0}#mkroot .row{display:flex;flex-wrap:wrap;gap:12px}#mkroot .row>div{flex:1 1 180px}#mkroot label{display:block;font-weight:600;font-size:13px;margin:6px 0 2px}#mkroot .rowf label{display:inline;margin:0 6px 0 0}' +
    '#mkroot input:not([type=checkbox]),#mkroot select,#mkroot textarea{width:100%;box-sizing:border-box;padding:10px 12px;min-height:42px;border:1px solid var(--line);border-radius:8px;background:transparent;margin:4px 0 8px;font:inherit;color:inherit}#mkroot .rowf select{width:auto;max-width:100%}#mkroot .rowf input{width:90px}' +
    '#mkroot select option{color:#2a2114;background:#fff}#mkroot .chk{display:flex;flex-wrap:wrap;gap:6px 16px}#mkroot .chk label{display:flex;gap:6px;align-items:center;margin:0}#mkroot .chk input{width:auto;min-height:0;margin:0}' +
    '#mkroot .help{font-size:13px;opacity:.75;margin:6px 0}#mkroot .note{padding:12px 14px;border:1px solid var(--line);border-radius:10px;font-size:13px}#mkroot .okb{background:rgba(184,137,47,.12)}#mkroot .err{border-color:#c0392b;color:#c0392b}' +
    '#mkroot .tw{overflow-x:auto}#mkroot .tbl{min-width:520px}#mkroot .tbl a{white-space:nowrap}#mkroot .cvw{margin:12px 0;text-align:center}#mkroot canvas{max-width:100%;height:auto;max-height:70vh;border:1px solid var(--line);border-radius:10px;background:#fff}#mkroot a.b{text-decoration:none;display:inline-block;color:var(--ink)}#mkroot a.b.p{color:#16110a}' +
    '#mkroot .st{padding:2px 8px;border-radius:99px;border:1px solid var(--line);font-size:12px}#mkroot .st.delivered{background:rgba(46,160,67,.18)}#mkroot .st.confirmed{background:rgba(184,137,47,.2)}#mkroot h4{margin:14px 0 4px}#mkroot textarea{min-height:120px}' +
    '.mkmodal{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:12px}.mkbox{background:#fffcf4;color:#2a2114;border-radius:14px;width:min(520px,100%);max-height:92vh;overflow:auto;padding:16px}html[data-tg-theme=dark] .mkbox{background:#1b150d;color:#f1e9d6}.mkbox .mh{display:flex;justify-content:space-between;align-items:center}.mkbox .mh h2{margin:0;font:600 18px Georgia,serif}.mkbox label{display:block;font-weight:600;font-size:13px;margin:6px 0 2px}.mkbox input,.mkbox select,.mkbox textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid rgba(160,120,40,.4);border-radius:8px;background:transparent;color:inherit;font:inherit;margin:0 0 8px}.mkbox .row{display:flex;gap:10px;flex-wrap:wrap}.mkbox .row>div{flex:1 1 150px}.mkbox .rowf{display:flex;gap:8px;margin-top:8px}.mkbox .err{color:#c0392b}.mkbox .b{padding:8px 14px}';
  CSS += '#mkroot .bc.used{opacity:.7}' + '#mkroot .uchip{display:inline-block;font-size:11px;padding:1px 7px;border-radius:9px;background:#eee;color:#555}' + '#mkroot .uchip.on{background:#e6f4ea;color:#1e7e34}' + '#mkroot .buse{border-color:#1e7e34;color:#1e7e34}' + '#mkroot .uchip.old{background:#fdecea;color:#a12622}' + '#mkroot .bgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;margin-top:10px}#mkroot .bc{border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--card)}#mkroot .bc img{width:100%;height:auto;border-radius:8px;display:block;margin-bottom:6px}#mkroot .bc textarea{min-height:150px}#mkroot .bc .rowf{margin:4px 0}';
  var stl = document.createElement('style'); stl.textContent = CSS; document.head.appendChild(stl);
  window.TGMarketing = { render: V.mkt };
})();
