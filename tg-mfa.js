/* TELEGANT - two-factor sign-in with an authenticator app, for admin and staff accounts.
   Used by login.html (the step after the password) and security.html (set it up yourself).
   A customer account never meets this: the switch only exists for owner, support, manufacturer
   and delivery accounts, and the database only gates an account whose switch is on.
   The code itself is Supabase Auth's own TOTP factor - no secret is stored by this site. */
(function () {
  if (window.TGMFA) return;
  var S = {
    en: {
      t_setup: 'Set up two-factor sign-in',
      d_setup: 'Scan this code with an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, Authy, or any app that shows 6-digit codes). From then on, signing in asks for the app code as well as the password.',
      t_scan: 'Scan the code with the app',
      t_key: 'Cannot scan? Type this key into the app instead:',
      copy: 'Copy key', copied: 'Key copied.',
      f_code: '6-digit code from the app',
      b_on: 'Turn on two-factor',
      t_ask: 'Enter your code',
      d_ask: 'Open the authenticator app on your phone and type the 6-digit code for this account.',
      b_verify: 'Check code',
      e_code: 'Type the 6 digits from the app.',
      e_wrong: 'That code is not right. Try the next code the app shows.',
      e_many: 'Too many wrong codes. You are being signed out.',
      ok_on: 'Two-factor is on. From now on, signing in asks for the app code.',
      wait: 'Checking…',
      err: 'Something went wrong. Try again.'
    },
    ar: {
      t_setup: 'إعداد التحقق بخطوتين',
      d_setup: 'امسح هذا الكود بتطبيق المصادقة على هاتفك (Google Authenticator أو Microsoft Authenticator أو Authy أو أي تطبيق يعطيك كوداً من 6 أرقام). بعد ذلك سيسألك تسجيل الدخول عن كود التطبيق مع كلمة المرور.',
      t_scan: 'امسح الكود بالتطبيق',
      t_key: 'مش قادر تمسح؟ اكتب هذا المفتاح في التطبيق:',
      copy: 'نسخ المفتاح', copied: 'تم نسخ المفتاح.',
      f_code: 'كود من 6 أرقام من التطبيق',
      b_on: 'تشغيل التحقق بخطوتين',
      t_ask: 'أدخل الكود',
      d_ask: 'افتح تطبيق المصادقة على هاتفك واكتب الكود المكوّن من 6 أرقام لهذا الحساب.',
      b_verify: 'تأكيد الكود',
      e_code: 'اكتب الأرقام الستة من التطبيق.',
      e_wrong: 'الكود غير صحيح. جرّب الكود التالي من التطبيق.',
      e_many: 'محاولات كثيرة خاطئة. جارٍ تسجيل خروجك.',
      ok_on: 'التحقق بخطوتين شغّال. من الآن تسجيل الدخول يسأل عن كود التطبيق.',
      wait: 'جارٍ التحقق…',
      err: 'حدث خطأ. حاول مرة أخرى.'
    }
  };
  function lang() { try { return localStorage.getItem('telegant-lang') === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; } }
  function T(k) { var d = S[lang()]; return (d && d[k]) || S.en[k] || k; }
  var sb = function () { return window.TG.sb; };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  async function level() {
    try { var r = await sb().auth.mfa.getAuthenticatorAssuranceLevel(); return (r && r.data && r.data.currentLevel) || 'aal1'; }
    catch (e) { return 'aal1'; }
  }
  async function factors() {
    try { var r = await sb().auth.mfa.listFactors(); return (r && r.data && r.data.totp) || []; }
    catch (e) { return []; }
  }
  async function verified() { return (await factors()).filter(function (f) { return f.status === 'verified'; }); }

  /* the page this sits on gets one card: a title, a line of plain explanation, then the control */
  function shell(el, title, desc) {
    el.innerHTML = '<h1 style="font-size:19px;margin:2px 0 8px">' + esc(title) + '</h1>' +
      '<p style="font-size:13px;line-height:1.6;margin:0 0 14px;opacity:.9">' + esc(desc) + '</p>' +
      '<div id="mfaBody"></div><p class="msg" id="mfaMsg" style="min-height:20px;margin:8px 0 0;font-size:13px;text-align:center"></p>';
    return el.querySelector('#mfaBody');
  }
  function say(el, text, bad) {
    var m = el.querySelector('#mfaMsg'); if (!m) return;
    m.textContent = text || ''; m.style.color = bad ? '#c0392b' : 'inherit';
  }
  function digits(input) {
    input.setAttribute('inputmode', 'numeric');
    input.setAttribute('autocomplete', 'one-time-code');
    input.setAttribute('maxlength', '6');
    input.style.letterSpacing = '.35em';
    input.style.textAlign = 'center';
    input.style.fontSize = '20px';
    return input;
  }

  /* ---- ask for the code from an already-enrolled phone ---- */
  async function askCode(el, o) {
    var body = shell(el, T('t_ask'), T('d_ask'));
    body.innerHTML = '<input id="mfaCode" type="text" aria-label="' + esc(T('f_code')) + '" placeholder="123456" style="width:100%;box-sizing:border-box;padding:12px;margin-bottom:10px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);font:inherit">' +
      '<button class="go" id="mfaGo" style="width:100%;padding:11px;border:0;border-radius:8px;background:var(--btn);color:var(--btnt);font:inherit;font-weight:600;cursor:pointer">' + esc(T('b_verify')) + '</button>';
    var inp = digits(body.querySelector('#mfaCode')), btn = body.querySelector('#mfaGo'), tries = 0;
    function go() {
      var code = (inp.value || '').replace(/\D/g, '');
      if (code.length !== 6) { say(el, T('e_code'), true); inp.focus(); return; }
      btn.disabled = true; say(el, T('wait'));
      sb().auth.mfa.challenge({ factorId: o.factorId }).then(function (c) {
        if (c.error) throw c.error;
        return sb().auth.mfa.verify({ factorId: o.factorId, challengeId: c.data.id, code: code });
      }).then(function (r) {
        if (r.error) throw r.error;
        say(el, '');
        if (o.onDone) o.onDone();
      }).catch(function (e) {
        btn.disabled = false; inp.value = ''; inp.focus(); tries++;
        if (tries >= 3) { say(el, T('e_many'), true); if (o.onAbort) o.onAbort(); else say(el, T('e_wrong'), true); return; }
        say(el, T('e_wrong'), true);
      });
    }
    btn.onclick = go;
    inp.onkeydown = function (e) { if (e.key === 'Enter') go(); };
    inp.focus();
  }

  /* ---- enroll a phone: the code to scan, the key to type, then confirm one code ---- */
  async function enroll(el, o) {
    var body = shell(el, T('t_setup'), T('d_setup'));
    body.innerHTML = '<p style="font-size:12.5px;margin:0 0 8px;opacity:.85">' + esc(T('t_scan')) + '</p><div id="mfaQr" style="display:grid;place-items:center;padding:8px 0 12px;font-size:13px;opacity:.8">…</div>' +
      '<p style="font-size:12px;margin:0 0 4px;opacity:.85">' + esc(T('t_key')) + '</p>' +
      '<div style="display:flex;gap:8px;align-items:center;margin:0 0 14px;flex-wrap:wrap"><code id="mfaKey" style="flex:1 1 auto;min-width:0;word-break:break-all;font-size:13px;padding:8px 10px;border:1px dashed var(--line);border-radius:8px"></code><button class="lnk" id="mfaCopy" style="margin:0;flex:0 0 auto">' + esc(T('copy')) + '</button></div>' +
      '<input id="mfaCode" type="text" aria-label="' + esc(T('f_code')) + '" placeholder="123456" style="width:100%;box-sizing:border-box;padding:12px;margin-bottom:10px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--ink);font:inherit">' +
      '<button class="go" id="mfaGo" style="width:100%;padding:11px;border:0;border-radius:8px;background:var(--btn);color:var(--btnt);font:inherit;font-weight:600;cursor:pointer">' + esc(T('b_on')) + '</button>';
    var inp = digits(body.querySelector('#mfaCode')), btn = body.querySelector('#mfaGo'), factorId = null, tries = 0;
    try {
      /* an abandoned attempt leaves an unverified factor behind; clear those so the list stays honest */
      var old = (await factors()).filter(function (f) { return f.status !== 'verified'; });
      for (var i = 0; i < old.length; i++) { try { await sb().auth.mfa.unenroll({ factorId: old[i].id }); } catch (e) { } }
      /* An abandoned attempt can leave a factor behind under the same name, and the auth service
         refuses a second one with that name. Three tries with a numbered name always get through. */
      var base = 'TELEGANT ' + (lang() === 'ar' ? 'هاتف' : 'phone'), r = null;
      for (var a = 1; a <= 3; a++) {
        r = await sb().auth.mfa.enroll({ factorType: 'totp', friendlyName: a === 1 ? base : base + ' ' + a });
        if (!r.error) break;
        if (!/already exists/i.test(r.error.message || '')) throw r.error;
      }
      if (!r || r.error) throw r.error;
      factorId = r.data.id;
      var qr = body.querySelector('#mfaQr');
      /* the code comes back as an SVG data URI that carries its own double quotes, so it is set on
         the element, never pasted into an HTML attribute (that broke the image on the live page) */
      qr.innerHTML = '';
      var im = document.createElement('img');
      im.alt = T('t_scan');
      im.style.cssText = 'width:180px;height:180px;background:#fff;padding:8px;border-radius:8px';
      im.src = r.data.totp.qr_code;
      qr.appendChild(im);
      body.querySelector('#mfaKey').textContent = r.data.totp.secret;
      body.querySelector('#mfaCopy').onclick = function () {
        var k = r.data.totp.secret;
        try { navigator.clipboard.writeText(k).then(function () { say(el, T('copied')); }, function () { }); } catch (e) { }
      };
    } catch (e) {
      say(el, (e && e.message) || T('err'), true); return;
    }
    function go() {
      var code = (inp.value || '').replace(/\D/g, '');
      if (code.length !== 6) { say(el, T('e_code'), true); inp.focus(); return; }
      btn.disabled = true; say(el, T('wait'));
      sb().auth.mfa.challenge({ factorId: factorId }).then(function (c) {
        if (c.error) throw c.error;
        return sb().auth.mfa.verify({ factorId: factorId, challengeId: c.data.id, code: code });
      }).then(function (r2) {
        if (r2.error) throw r2.error;
        say(el, T('ok_on'));
        if (o.onDone) o.onDone();
      }).catch(function () {
        btn.disabled = false; inp.value = ''; inp.focus(); tries++;
        say(el, tries >= 3 ? T('e_many') : T('e_wrong'), true);
        if (tries >= 3 && o.onAbort) o.onAbort();
      });
    }
    btn.onclick = go;
    inp.onkeydown = function (e) { if (e.key === 'Enter') go(); };
  }

  /* Start the right screen for this account: ask for a code if a phone is enrolled, otherwise
     set one up. o = {el, onDone, onAbort}. */
  async function start(o) {
    var el = o.el; if (!el) return;
    el.classList.remove('h');
    var f = await verified();
    if (f.length) return askCode(el, { factorId: f[0].id, onDone: o.onDone, onAbort: o.onAbort });
    return enroll(el, o);
  }

  window.TGMFA = { start: start, level: level, factors: factors, verified: verified, T: T, lang: lang };
})();
