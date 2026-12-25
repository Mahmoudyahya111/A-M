/* Surveys he writes himself and sends to one customer at a time.
   Nothing here sends on its own: he writes the survey, picks the customer, presses Send.
   The answers come back into this tab, and a good answer can be turned into a review in one press -
   the review is created unpublished, so it waits for him exactly like every other review.
   The email goes through the same customer-mail function the Messages tab uses, so there is one
   sender and the Settings per-email switch keeps working. */
(function () {
  if (!window.TG) { console.error('tg-surveys: TG missing'); return; }

  var S = { tab: 'list', survey: null, questions: [], prefill: null, busy: false };

  var L = {
    title: ['Surveys', 'الاستبيانات'],
    lead: ['Write a survey, send it to one customer by email, and read the answers here. Nothing is sent on its own: you choose the customer and press Send.', 'اكتب استبيان، ابعته لعميل واحد بالإيميل، واقرأ الإجابات هنا. مفيش حاجة بتتبعت لوحدها: انت بتختار العميل وتضغط إرسال.'],
    new_survey: ['New survey', 'استبيان جديد'],
    no_surveys: ['No surveys yet. Write the first one with "New survey".', 'مفيش استبيانات لسه. اكتب أول واحد بـ"استبيان جديد".'],
    name: ['Survey title', 'عنوان الاستبيان'],
    name_en: ['Title (English)', 'العنوان (إنجليزي)'],
    name_ar: ['Title (Arabic)', 'العنوان (عربي)'],
    intro_en: ['Opening words (English)', 'الكلمة الأولى (إنجليزي)'],
    intro_ar: ['Opening words (Arabic)', 'الكلمة الأولى (عربي)'],
    ar_note: ['The Arabic side is what an Arabic customer sees. Leave it empty and they get the English.', 'الجانب العربي هو اللي العميل العربي بيشوفه. لو سيبته فاضي هيشوف الإنجليزي.'],
    opt_en: ['Option (English)', 'الاختيار (إنجليزي)'],
    opt_ar: ['Option (Arabic)', 'الاختيار (عربي)'],
    add_opt: ['Add an option', 'أضف اختيار'],
    name_ph: ['e.g. How was your order?', 'مثال: الأوردر كان إزاي؟'],
    intro: ['Opening words (optional)', 'كلمة في الأول (اختياري)'],
    intro_ph: ['What the customer reads above the questions.', 'اللي العميل بيقراه فوق الأسئلة.'],
    questions: ['Questions', 'الأسئلة'],
    add_q: ['Add a question', 'أضف سؤال'],
    kind: ['Type', 'النوع'],
    k_rating: ['Rating 1-5', 'تقييم 1-5'],
    k_text: ['Short text', 'نص قصير'],
    k_choice: ['One choice', 'اختيار واحد'],
    prompt_en: ['Question (English)', 'السؤال (إنجليزي)'],
    prompt_ar: ['Question (Arabic)', 'السؤال (عربي)'],
    choices: ['Choices, one per line', 'الاختيارات، كل واحد في سطر'],
    required: ['Must be answered', 'لازم يجاوب عليه'],
    save: ['Save survey', 'حفظ الاستبيان'],
    saved: ['Saved.', 'تم الحفظ.'],
    remove: ['Remove', 'امسح'],
    edit: ['Edit', 'تعديل'],
    preview: ['Preview', 'معاينة'],
    send: ['Send to a customer', 'ابعت لعميل'],
    results: ['Answers', 'الإجابات'],
    archive: ['Archive', 'أرشيف'],
    unarchive: ['Bring back', 'رجّعه'],
    q_count: ['questions', 'سؤال'],
    sent: ['sent', 'اتبعت'],
    answered: ['answered', 'الردود'],
    pick_customer: ['Customer', 'العميل'],
    pick_from_order: ['Pick from orders', 'اختار من الأوردرات'],
    or_email: ['or type an email', 'أو اكتب إيميل'],
    lang: ['Language of the email', 'لغة الإيميل'],
    send_now: ['Send the survey', 'ابعت الاستبيان'],
    sending: ['Sending...', 'بيتبعت...'],
    sent_ok: ['Sent to', 'اتبعت لـ'],
    no_questions: ['A survey needs at least one question before it can be sent.', 'الاستبيان محتاج سؤال واحد على الأقل قبل ما يتبعت.'],
    need_email: ['Choose a customer or type an email address.', 'اختار عميل أو اكتب إيميل.'],
    answers_title: ['Answers', 'الإجابات'],
    none_yet: ['Nothing has come back yet.', 'لسه مفيش إجابات.'],
    avg: ['Average rating', 'متوسط التقييم'],
    to_review: ['Turn into a review', 'حوّله لتقييم'],
    review_note: ['The review is created unpublished. Open Reviews to check the words and press Show when you are happy.', 'التقييم بيتعمل غير منشور. افتح التقييمات وراجع الكلام واضغط "اظهر" لما تكون راضي.'],
    preview_hint: ['This is what the customer sees. Nothing is sent by previewing.', 'ده اللي العميل هيشوفه. المعاينة مش بتبعت حاجة.'],
    close: ['Close', 'قفل']
  };
  function lang() { return (document.documentElement.getAttribute('data-adm-lang') === 'ar') ? 'ar' : 'en'; }
  function t(k) { var v = L[k]; return v ? (lang() === 'ar' ? v[1] : v[0]) : k; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sb() { return TG.sb; }
  function card(inner) { return '<div class="card" style="margin-bottom:12px">' + inner + '</div>'; }
  function note(s) { return '<p class="note" style="font-size:12.5px;line-height:1.5;opacity:.75;margin:6px 0 0">' + s + '</p>'; }
  function btn(label, attrs, cls) { return '<button class="b' + (cls ? ' ' + cls : '') + '" type="button" ' + attrs + '>' + label + '</button>'; }

  /* what a reader sees: their own language, and the English one when that side is empty */
  function titleOf(s) { if (!s) return ''; var ar = lang() === 'ar'; return (ar && s.title_ar) ? s.title_ar : (s.title_en || s.title || ''); }
  function introOf(s) { if (!s) return ''; var ar = lang() === 'ar'; return (ar && s.intro_ar) ? s.intro_ar : (s.intro_en || s.intro || ''); }

  function token() {
    var a = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }

  /* ------------------------------------------------------------------ the list */
  function listHtml(surveys, counts) {
    var h = card('<div class="row" style="justify-content:space-between;align-items:center;gap:10px"><div><h3 style="margin:0">' + t('title') + '</h3>' + note(t('lead')) + '</div>' + btn(t('new_survey'), 'data-sv="new"', 'p') + '</div>');
    if (!surveys.length) return h + card('<p style="margin:0">' + t('no_surveys') + '</p>');
    h += '<div class="card"><table class="tgc"><tr><th>' + t('name') + '</th><th>' + t('questions') + '</th><th>' + t('sent') + '</th><th>' + t('answered') + '</th><th></th></tr>';
    surveys.forEach(function (s) {
      var c = counts[s.id] || { sent: 0, answered: 0 };
      h += '<tr><td data-label="' + t('name') + '"><b>' + esc(titleOf(s)) + '</b>' + (s.active ? '' : ' <span class="tag">' + t('archive') + '</span>') + '</td>' +
        '<td data-label="' + t('questions') + '">' + (s.qcount || 0) + '</td>' +
        '<td data-label="' + t('sent') + '">' + c.sent + '</td>' +
        '<td data-label="' + t('answered') + '">' + c.answered + '</td>' +
        '<td data-label=""><span class="row" style="gap:6px;flex-wrap:wrap">' +
        btn(t('edit'), 'data-svedit="' + s.id + '"') + btn(t('preview'), 'data-svprev="' + s.id + '"') +
        btn(t('send'), 'data-svsend="' + s.id + '"') + btn(t('results'), 'data-svres="' + s.id + '"') +
        btn(s.active ? t('archive') : t('unarchive'), 'data-svact="' + s.id + '|' + (s.active ? 0 : 1) + '"') +
        '</span></td></tr>';
    });
    return h + '</table>' + note(lang() === 'ar' ? 'كل استبيان بيتبعت بإيدك، لعميل واحد في كل مرة.' : 'Every survey is sent by hand, one customer at a time.') + '</div>';
  }

  /* ------------------------------------------------------------------ the editor */
  function editorHtml(s) {
    var qs = S.questions;
    var h = card('<h3 style="margin:0 0 6px">' + (s && s.id ? t('edit') : t('new_survey')) + '</h3>' +
      '<div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end">' +
      '<label style="font-size:12px;flex:1 1 240px">' + t('name_en') + '<br><input id="svTitleEn" value="' + esc(s ? (s.title_en || s.title || '') : '') + '" placeholder="' + t('name_ph') + '" style="width:100%;box-sizing:border-box"></label>' +
      '<label style="font-size:12px;flex:1 1 240px">' + t('name_ar') + '<br><input id="svTitleAr" dir="rtl" value="' + esc(s ? (s.title_ar || '') : '') + '" style="width:100%;box-sizing:border-box"></label>' +
      '</div>' +
      '<div class="row" style="gap:10px;flex-wrap:wrap;margin-top:8px">' +
      '<label style="font-size:12px;flex:1 1 240px">' + t('intro_en') + '<br><textarea id="svIntroEn" rows="2" style="width:100%;box-sizing:border-box">' + esc(s ? (s.intro_en || s.intro || '') : '') + '</textarea></label>' +
      '<label style="font-size:12px;flex:1 1 240px">' + t('intro_ar') + '<br><textarea id="svIntroAr" dir="rtl" rows="2" style="width:100%;box-sizing:border-box">' + esc(s ? (s.intro_ar || '') : '') + '</textarea></label>' +
      '</div>' +
      note(t('ar_note')));
    h += '<div class="card"><h3 style="margin:0 0 8px">' + t('questions') + '</h3>';
    if (!qs.length) h += '<p class="note" style="margin:0 0 10px">' + t('no_questions') + '</p>';
    qs.forEach(function (q, i) {
      h += '<div class="card" style="border-color:var(--line);margin:0 0 10px;padding:12px">' +
        '<div class="row" style="justify-content:space-between;align-items:center"><b>' + (i + 1) + '</b>' + btn(t('remove'), 'data-svdelq="' + i + '"') + '</div>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px">' +
        '<label style="font-size:12px">' + t('kind') + '<br><select data-svqk="' + i + '">' +
        ['rating', 'text', 'choice'].map(function (k) { return '<option value="' + k + '"' + (q.kind === k ? ' selected' : '') + '>' + t('k_' + k) + '</option>'; }).join('') +
        '</select></label>' +
        '<label style="font-size:12px">' + t('required') + '<br><input type="checkbox" data-svqr="' + i + '"' + (q.required ? ' checked' : '') + '></label>' +
        '</div>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px">' +
        '<label style="font-size:12px;flex:1 1 220px">' + t('prompt_en') + '<br><input data-svqe="' + i + '" value="' + esc(q.prompt_en || '') + '" style="width:100%;box-sizing:border-box"></label>' +
        '<label style="font-size:12px;flex:1 1 220px">' + t('prompt_ar') + '<br><input data-svqa="' + i + '" dir="rtl" value="' + esc(q.prompt_ar || '') + '" style="width:100%;box-sizing:border-box"></label>' +
        '</div>' +
        (q.kind === 'choice' ? '<div style="margin-top:6px"><small>' + t('choices') + '</small>' +
          (q.choices || []).map(function (c, j) {
            var en = (c && c.en) ? c.en : (typeof c === 'string' ? c : '');
            var ar = (c && c.ar) ? c.ar : '';
            return '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">' +
              '<input data-svce="' + i + ':' + j + '" value="' + esc(en) + '" placeholder="' + t('opt_en') + '" style="flex:1 1 150px">' +
              '<input data-svca="' + i + ':' + j + '" dir="rtl" value="' + esc(ar) + '" placeholder="' + t('opt_ar') + '" style="flex:1 1 150px">' +
              btn(t('remove'), 'data-svdelo="' + i + ':' + j + '"') + '</div>';
          }).join('') +
          '<div class="row" style="margin-top:6px">' + btn(t('add_opt'), 'data-svaddo="' + i + '"') + '</div></div>' : '') +
        '</div>';
    });
    h += note(lang() === 'ar'
      ? 'التقييم: العميل بيدّي من نجمة لخمس. النص القصير: سطر بيكتبه بنفسه. الاختيار الواحد: انت بتكتب الاختيارات وهو بيختار واحد منها. السؤال اللي عليه "لازم يجاوب عليه" مش هيتقبل الاستبيان من غيره.'
      : 'Rating is one to five stars. Short text is a line the customer types. One choice gives them the list you write and they pick one. A question marked "must be answered" stops the survey being sent until it is filled.');
    h += '<div class="row" style="gap:8px;flex-wrap:wrap">' + btn(t('add_q'), 'data-svaddq="1"') + btn(t('save'), 'data-svsave="1"', 'p') + '</div></div>';
    return h;
  }

  /* ------------------------------------------------------------------ preview */
  function previewHtml(s) {
    var h = card('<h3 style="margin:0 0 4px">' + esc(titleOf(s)) + '</h3>' + (introOf(s) ? '<p style="margin:0 0 8px">' + esc(introOf(s)) + '</p>' : '') + note(t('preview_hint')));
    h += '<div class="card">';
    S.questions.forEach(function (q, i) {
      var ar = lang() === 'ar';
      var label = ar && q.prompt_ar ? q.prompt_ar : q.prompt_en;
      h += '<div style="margin:0 0 14px"><b>' + (i + 1) + '. ' + esc(label) + '</b>';
      if (q.kind === 'rating') h += '<div style="font-size:20px;letter-spacing:3px;color:var(--gold)">\u2606\u2606\u2606\u2606\u2606</div>';
      else if (q.kind === 'text') h += '<div><input disabled style="width:100%;box-sizing:border-box;margin-top:4px" placeholder="' + (ar ? 'إجابة العميل' : "the customer's answer") + '"></div>';
      else h += '<div>' + (q.choices || []).map(function (c) { return '<label style="display:block;margin-top:4px"><input type="radio" disabled> ' + esc((ar && c.ar) ? c.ar : (c.en || c)) + '</label>'; }).join('') + '</div>';
      h += '</div>';
    });
    return h + '</div>' + card('<div class="row" style="justify-content:flex-end">' + btn(t('close'), 'data-svclose="1"') + '</div>');
  }

  /* ------------------------------------------------------------------ sending */
  function sendHtml(s, orders) {
    var seen = {}, opts = '';
    (orders || []).forEach(function (o) {
      if (!o.email || seen[o.email]) return;
      seen[o.email] = 1;
      opts += '<option value="' + esc(o.email) + '" data-n="' + esc(o.customer_name || '') + '" data-o="' + o.id + '">' + esc(o.email) + ' \u00b7 ' + esc(o.customer_name || '') + ' \u00b7 ' + esc(o.order_number) + '</option>';
    });
    return card('<h3 style="margin:0 0 6px">' + t('send') + ' \u2014 ' + esc(titleOf(s)) + '</h3>' +
      '<div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end">' +
      '<label style="font-size:12px">' + t('pick_from_order') + '<br><select id="svTo"><option value="">' + t('or_email') + '</option>' + opts + '</select></label>' +
      '<label style="font-size:12px">' + t('or_email') + '<br><input id="svEmail" type="email" placeholder="name@example.com" style="min-width:220px"></label>' +
      '<label style="font-size:12px">' + t('lang') + '<br><select id="svLang"><option value="en">English</option><option value="ar">العربية</option></select></label>' +
      '</div>' +
      '<div class="row" style="margin-top:10px">' + btn(t('send_now'), 'data-svdo="1"', 'p') + '<span id="svMsg" class="note" style="margin:0 0 0 10px"></span></div>' +
      note(lang() === 'ar' ? 'الإيميل بيتبعت من نفس المرسل بتاع باقي إيميلات المتجر، وبيحترم مفتاح الإيميلات في الإعدادات.' : 'The email goes out from the same sender as the rest of the store emails, and follows the email switch in Settings.'));
  }

  /* ------------------------------------------------------------------ answers */
  function resultsHtml(s, sends, responses) {
    var answered = (responses || []).length;
    var rated = (responses || []).filter(function (r) { return r.rating_avg != null; });
    var avg = rated.length ? (rated.reduce(function (a, r) { return a + Number(r.rating_avg); }, 0) / rated.length) : null;
    var h = card('<h3 style="margin:0 0 6px">' + t('answers_title') + ' \u2014 ' + esc(titleOf(s)) + '</h3>' +
      '<div class="row" style="gap:22px;flex-wrap:wrap">' +
      '<div><small>' + t('sent') + '</small><div style="font:600 18px Georgia,serif">' + (sends || []).length + '</div></div>' +
      '<div><small>' + t('answered') + '</small><div style="font:600 18px Georgia,serif">' + answered + '</div></div>' +
      '<div><small>' + t('avg') + '</small><div style="font:600 18px Georgia,serif">' + (avg == null ? '\u2014' : avg.toFixed(1)) + '</div></div>' +
      '</div>');
    if (!answered) return h + note(t('none_yet')) + '</div>';
    var qById = {};
    S.questions.forEach(function (q) { qById[q.id] = q; });
    h += '<div class="card"><table class="tgc"><tr><th>' + t('pick_customer') + '</th><th>' + t('avg') + '</th><th>' + t('answers_title') + '</th><th></th></tr>';
    (responses || []).forEach(function (r) {
      var ans = '';
      var arUI = lang() === 'ar';
      Object.keys(r.answers || {}).forEach(function (k) {
        var q = qById[k]; if (!q) return;
        var v = r.answers[k];
        /* the question in the language this admin is being read in; the other wording, which is
           what a customer in that language saw, sits under it in small type */
        var main = (arUI && q.prompt_ar) ? q.prompt_ar : (q.prompt_en || q.prompt_ar || '');
        var other = (arUI && q.prompt_ar && q.prompt_en) ? q.prompt_en : (!arUI && q.prompt_ar ? q.prompt_ar : '');
        ans += '<div style="margin:0 0 6px"><small style="opacity:.6">' + esc(main) + '</small>' +
          (other ? '<br><small style="opacity:.38;font-size:11px">' + esc(other) + '</small>' : '') +
          '<br>' + esc(typeof v === 'object' ? JSON.stringify(v) : v) + '</div>';
      });
      h += '<tr><td data-label="' + t('pick_customer') + '">' + esc(r.email || '') + '<br><small style="opacity:.6">' + new Date(r.created_at).toLocaleString() + '</small></td>' +
        '<td data-label="' + t('avg') + '">' + (r.rating_avg == null ? '\u2014' : Number(r.rating_avg).toFixed(1)) + '</td>' +
        '<td data-label="' + t('answers_title') + '">' + ans + '</td>' +
        '<td data-label="">' + (r.review_id ? '<span class="tag">' + t('to_review') + ' \u2713</span>' : btn(t('to_review'), 'data-svrev="' + r.id + '"')) + '</td></tr>';
    });
    return h + '</table>' + note(t('review_note')) + '</div>';
  }

  /* ------------------------------------------------------------------ data */
  async function loadAll() {
    var r = await sb().from('surveys').select('*').order('created_at', { ascending: false });
    var surveys = r.data || [];
    var q = await sb().from('survey_questions').select('*').order('position');
    var qs = q.data || [];
    surveys.forEach(function (s) { s.qcount = qs.filter(function (x) { return x.survey_id === s.id; }).length; });
    var se = await sb().from('survey_sends').select('id,survey_id,submitted_at');
    var sends = se.data || [];
    var counts = {};
    sends.forEach(function (x) {
      counts[x.survey_id] = counts[x.survey_id] || { sent: 0, answered: 0 };
      counts[x.survey_id].sent++;
      if (x.submitted_at) counts[x.survey_id].answered++;
    });
    return { surveys: surveys, questions: qs, sends: sends, counts: counts };
  }

  async function render() {
    var d = await loadAll();
    var h = '';
    if (S.tab === 'edit' && S.survey) h = editorHtml(S.survey);
    else if (S.tab === 'preview' && S.survey) h = previewHtml(S.survey);
    else if (S.tab === 'send' && S.survey) {
      var o = await sb().from('orders').select('id,order_number,email,customer_name,created_at').not('email', 'is', null).order('created_at', { ascending: false }).limit(200);
      h = sendHtml(S.survey, o.data || []);
    } else if (S.tab === 'results' && S.survey) {
      var se = await sb().from('survey_sends').select('*').eq('survey_id', S.survey.id);
      var rs = await sb().from('survey_responses').select('*').eq('survey_id', S.survey.id).order('created_at', { ascending: false });
      h = resultsHtml(S.survey, se.data || [], rs.data || []);
    } else h = listHtml(d.surveys, d.counts);
    window.__svData = d;
    return h;
  }

  /* ------------------------------------------------------------------ wire */
  async function openSurvey(id) {
    var d = window.__svData || await loadAll();
    var s = (d.surveys || []).filter(function (x) { return String(x.id) === String(id); })[0] || null;
    S.survey = s;
    S.questions = (d.questions || []).filter(function (q) { return s && q.survey_id === s.id; }).map(function (q) { return JSON.parse(JSON.stringify(q)); });
    return s;
  }

  function repaint() { if (window.__svShow) window.__svShow('Surveys'); }

  var WIRED = false;
  function wire() {
    window.__svShow = window.show;
    if (WIRED) return;   /* the tab can be opened many times; the listeners are attached once */
    WIRED = true;
    document.addEventListener('click', async function (e) {
      var t2 = e.target.closest ? e.target.closest('[data-sv],[data-svedit],[data-svprev],[data-svsend],[data-svres],[data-svact],[data-svaddq],[data-svdelq],[data-svaddo],[data-svdelo],[data-svsave],[data-svdo],[data-svclose],[data-svrev]') : null;
      if (!t2) return;
      var d = t2.dataset;

      if (d.sv === 'new') { S.tab = 'edit'; S.survey = { title: '', intro: '' }; S.questions = []; repaint(); return; }
      if (d.svedit) { await openSurvey(d.svedit); S.tab = 'edit'; repaint(); return; }
      if (d.svprev) { await openSurvey(d.svprev); S.tab = 'preview'; repaint(); return; }
      if (d.svsend) { await openSurvey(d.svsend); S.tab = 'send'; repaint(); return; }
      if (d.svres) { await openSurvey(d.svres); S.tab = 'results'; repaint(); return; }
      if (d.svact) {
        var p = d.svact.split('|');
        var r = await sb().from('surveys').update({ active: p[1] === '1' }).eq('id', +p[0]);
        if (r.error) return alert(r.error.message);
        return repaint();
      }
      if (d.svclose) { S.tab = 'list'; S.survey = null; S.questions = []; return repaint(); }
      if (d.svaddq) {
        S.questions.push({ kind: 'rating', prompt_en: '', prompt_ar: '', required: true, choices: [] });
        return repaint();
      }
      if (d.svdelq) { S.questions.splice(+d.svdelq, 1); return repaint(); }
      if (d.svaddo != null) { var qq2 = S.questions[+d.svaddo]; qq2.choices = (qq2.choices || []).concat([{ en: '', ar: '' }]); return repaint(); }
      if (d.svdelo != null) { var pp = d.svdelo.split(':'); var qq3 = S.questions[+pp[0]]; if (qq3 && qq3.choices) { qq3.choices.splice(+pp[1], 1); } return repaint(); }
      if (d.svsave) {
        var tv = function (id, fallback) { var el = document.getElementById(id); return el ? el.value : (fallback || ''); };
        var titleEn = tv('svTitleEn', S.survey && (S.survey.title_en || S.survey.title));
        var titleAr = tv('svTitleAr', S.survey && S.survey.title_ar);
        var introEn = tv('svIntroEn', S.survey && (S.survey.intro_en || S.survey.intro));
        var introAr = tv('svIntroAr', S.survey && S.survey.intro_ar);
        var title = titleEn || titleAr;
        var intro = introEn || introAr;
        if (!title.trim()) return alert(t('name'));
        if (!S.questions.length) return alert(t('no_questions'));
        var s = S.survey && S.survey.id ? S.survey : null;
        var row = { title: (title || '').trim(), intro: (intro || '').trim(),
                    title_en: (titleEn || '').trim() || null, title_ar: (titleAr || '').trim() || null,
                    intro_en: (introEn || '').trim() || null, intro_ar: (introAr || '').trim() || null };
        var r1 = s ? await sb().from('surveys').update(row).eq('id', s.id)
                   : await sb().from('surveys').insert(Object.assign({ active: true }, row)).select().single();
        if (r1.error) return alert(r1.error.message);
        var sid = s ? s.id : (r1.data && r1.data.id);
        await sb().from('survey_questions').delete().eq('survey_id', sid);
        for (var i = 0; i < S.questions.length; i++) {
          var q = S.questions[i];
          var ins = await sb().from('survey_questions').insert({
            survey_id: sid, position: i, kind: q.kind, prompt_en: q.prompt_en || q.prompt_ar || ('Question ' + (i + 1)),
            prompt_ar: q.prompt_ar || null, required: !!q.required,
            choices: q.kind === 'choice' ? (q.choices || []).filter(function (c) { return (c && (c.en || c.ar)); }) : null
          });
          if (ins.error) return alert(ins.error.message);
        }
        S.tab = 'list'; S.survey = null; S.questions = [];
        return repaint();
      }
      if (d.svdo) {
        if (S.busy) return;
        var emailEl = document.getElementById('svEmail'), sel = document.getElementById('svTo'), lg = document.getElementById('svLang');
        var email = (emailEl && emailEl.value.trim()) || (sel && sel.value) || '';
        if (!email) return alert(t('need_email'));
        var nm = '', oid = null;
        if (sel && sel.value) { var op = sel.options[sel.selectedIndex]; nm = op.getAttribute('data-n') || ''; oid = op.getAttribute('data-o') ? +op.getAttribute('data-o') : null; }
        var lng = (lg && lg.value) || 'en';
        S.busy = true;
        var msg = document.getElementById('svMsg');
        if (msg) msg.textContent = t('sending');
        var tk = token();
        var w = await sb().from('survey_sends').insert({ survey_id: S.survey.id, email: email, name: nm || null, lang: lng, token: tk, order_id: oid });
        if (w.error) { S.busy = false; if (msg) msg.textContent = ''; return alert(w.error.message); }
        var base = location.origin + location.pathname.replace(/[^/]*$/, '');
        var link = base + 'customer-survey.html?t=' + tk;
        var ar = lng === 'ar';
        var subject = ar ? ('استبيان قصير من TELEGANT \u2014 ' + S.survey.title) : ('A short survey from TELEGANT \u2014 ' + S.survey.title);
        var body = ar
          ? ('أهلاً' + (nm ? ' ' + nm : '') + ',\n\n' + (S.survey.intro || '') + '\n\nمن فضلك جاوب على الاستبيان القصير ده من اللينك:\n' + link + '\n\nشكراً،\nTELEGANT')
          : ('Hello' + (nm ? ' ' + nm : '') + ',\n\n' + (S.survey.intro || '') + '\n\nPlease answer this short survey here:\n' + link + '\n\nThank you,\nTELEGANT');
        var send = await sb().functions.invoke('customer-mail', { body: { action: 'compose', to: email, customer_name: nm || '', order_id: oid, subject: subject, body: body, lang: lng } });
        S.busy = false;
        var ok = send && send.data && send.data.ok;
        if (msg) msg.textContent = ok ? (t('sent_ok') + ' ' + email) : ((send && send.data && send.data.error) || 'The mail function could not send it.');
        if (!ok) return;
        return;
      }
      if (d.svrev) {
        var rid = +d.svrev;
        var rr = await sb().from('survey_responses').select('*').eq('id', rid).maybeSingle();
        if (rr.error || !rr.data) return alert((rr.error && rr.error.message) || 'That answer could not be loaded.');
        var resp = rr.data;
        var qs = (window.__svData && window.__svData.questions) || [];
        var byId = {}; qs.forEach(function (q) { byId[q.id] = q; });
        var text = '', rating = null, name = '';
        Object.keys(resp.answers || {}).forEach(function (k) {
          var q = byId[k], v = resp.answers[k];
          if (!q) return;
          if (q.kind === 'rating' && rating == null && v) rating = +v;
          if (q.kind === 'text' && v) text = (text ? text + ' ' : '') + v;
        });
        name = (resp.email || '').split('@')[0];
        var ins2 = await sb().from('reviews').insert({ kind: 'review', author: name, rating: rating, body: text || (lang() === 'ar' ? 'استبيان' : 'Survey answer'), visible: false });
        if (ins2.error) return alert(ins2.error.message);
        var nr = await sb().from('reviews').select('id').order('id', { ascending: false }).limit(1).maybeSingle();
        var newId = nr && nr.data ? nr.data.id : null;
        if (newId) await sb().from('survey_responses').update({ review_id: newId }).eq('id', rid);
        alert(t('review_note'));
        return repaint();
      }
    }, true);

    document.addEventListener('change', function (e) {
      var t2 = e.target;
      if (t2.dataset.svqk != null) { S.questions[+t2.dataset.svqk].kind = t2.value; return repaint(); }
      if (t2.dataset.svqr != null) { S.questions[+t2.dataset.svqr].required = t2.checked; return; }
    }, true);

    document.addEventListener('input', function (e) {
      var t2 = e.target;
      /* the title and the opening words are kept as they are typed: adding or removing a question
         redraws the editor from this state, and anything only in the input would be lost */
      if (t2.id === 'svTitleEn' && S.survey) { S.survey.title_en = t2.value; return; }
      if (t2.id === 'svTitleAr' && S.survey) { S.survey.title_ar = t2.value; return; }
      if (t2.id === 'svIntroEn' && S.survey) { S.survey.intro_en = t2.value; return; }
      if (t2.id === 'svIntroAr' && S.survey) { S.survey.intro_ar = t2.value; return; }
      if (t2.dataset.svce != null || t2.dataset.svca != null) {
        var key = t2.dataset.svce != null ? t2.dataset.svce : t2.dataset.svca;
        var parts = key.split(':'), qq = S.questions[+parts[0]];
        if (qq) {
          qq.choices = qq.choices || [];
          var opt = qq.choices[+parts[1]] || { en: '', ar: '' };
          if (typeof opt === 'string') opt = { en: opt, ar: '' };
          if (t2.dataset.svce != null) opt.en = t2.value; else opt.ar = t2.value;
          qq.choices[+parts[1]] = opt;
        }
        return;
      }
      if (t2.dataset.svqe != null) { S.questions[+t2.dataset.svqe].prompt_en = t2.value; return; }
      if (t2.dataset.svqa != null) { S.questions[+t2.dataset.svqa].prompt_ar = t2.value; return; }
      if (t2.dataset.svqc != null) {
        S.questions[+t2.dataset.svqc].choices = t2.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).map(function (x) { return { en: x, ar: x }; });
        return;
      }
    }, true);
  }

  window.TGSurveys = { render: render, wire: wire };
})();
