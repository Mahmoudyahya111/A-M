/* TELEGANT - the KYB documents card in Money > Tax > Settings.
   The company papers (commercial register extract, tax card, VAT certificate) kept in the private
   bucket 'kyb-docs'. This file only draws the card and talks to the `kyb-docs` function: the browser
   has no rule that lets it write to that bucket, so every upload, link and delete goes through the
   function, which checks on the server that the caller is the owner. Links are signed for 60 seconds,
   so nothing here is a permanent address and a forwarded link dies.

   Loaded after tg-tax.js; tg-tax.js calls TGKyb.card() inside a try, so a problem here cannot take the
   Tax tab down. */
window.TGKyb = (function () {
  'use strict';

  var L = {
    title: ['Company documents (KYB)', 'مستندات الشركة (KYB)'],
    note: ['Your company papers kept privately: the commercial register extract, the tax card, the VAT certificate, whatever a bank or a supplier asks to see. Only your owner account can open them, nothing here has a public address, and a link you open stops working after a minute. Upload a PDF, a JPG or a PNG up to 5 MB.', 'أوراق شركتك محفوظة بخصوصية: مستخرج السجل التجاري، والبطاقة الضريبية، وشهادة القيمة المضافة، وكل ما يطلبه بنك أو مورد. لا يفتحها إلا حساب المالك، ولا شيء هنا له عنوان عام، والرابط الذي تفتحه يتوقف بعد دقيقة. ارفع PDF أو JPG أو PNG حتى 5 ميجابايت.'],
    pick: ['Choose a file', 'اختر ملفاً'], upload: ['Upload', 'رفع'], none: ['No documents yet.', 'لا مستندات بعد.'],
    open: ['Open', 'فتح'], del: ['Delete', 'حذف'], loading: ['Loading...', 'جارٍ التحميل...'],
    up_ok: ['Uploaded.', 'تم الرفع.'], bad: ['Only PDF, JPG or PNG, up to 5 MB.', 'PDF أو JPG أو PNG فقط، حتى 5 ميجابايت.'],
    confirm_del: ['Delete this document? It cannot be undone.', 'حذف هذا المستند؟ لا يمكن التراجع.']
  };
  function lang() { try { return localStorage.getItem('tg_tax_lang') === 'ar' ? 'ar' : 'en'; } catch (e) { return 'en'; } }
  function t(k) { var v = L[k]; return lang() === 'ar' ? v[1] : v[0]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function kb(n) { return n == null ? '' : (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'); }
  function call(body) { return window.TG.sb.functions.invoke('kyb-docs', { body: body }).then(function (r) { return r.data || {}; }); }

  function card() {
    var ar = lang() === 'ar';
    return '<div class="card" id="kybCard" dir="' + (ar ? 'rtl' : 'ltr') + '">' +
      '<h3 style="margin:0 0 8px">' + t('title') + '</h3>' +
      '<p style="font-size:12px;opacity:.78;margin:0 0 10px">' + t('note') + '</p>' +
      '<div class="row" style="align-items:flex-end;gap:8px;flex-wrap:wrap">' +
      '<input id="kybFile" type="file" accept="application/pdf,image/jpeg,image/png" style="flex:1;min-width:180px">' +
      '<button class="b p" data-kyb="up">' + t('upload') + '</button></div>' +
      '<div id="kybList" style="margin-top:10px;font-size:13px;opacity:.8">' + t('loading') + '</div></div>';
  }

  function paintList() {
    var el = document.getElementById('kybList');
    if (!el) return;
    call({ action: 'list' }).then(function (d) {
      var files = (d && d.files) || [];
      if (!d || d.ok === false) {
        /* not the owner: the card does not exist for them at all */
        var c = document.getElementById('kybCard'); if (c && c.parentNode) c.parentNode.removeChild(c);
        return;
      }
      if (!files.length) { el.textContent = t('none'); return; }
      el.innerHTML = files.map(function (f) {
        /* One line, never broken mid-word, and the extension always readable: the name is split at
           its last dot, the part before it is the only part allowed to shrink (CSS ellipsis), and the
           extension is pinned after it, so a narrow phone shortens the middle and keeps ".pdf".
           The whole name sits in the title, for a long press or a hover. */
        var full = f.name.replace(/-\d{13}(\.[^.]+)$/, '$1');
        var dot = full.lastIndexOf('.'), ext = dot > 0 ? full.slice(dot) : '', base = dot > 0 ? full.slice(0, dot) : full;
        return '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding:7px 0">' +
          '<span style="flex:1;min-width:0" title="' + esc(full) + '">' +
          '<span style="display:flex;min-width:0;align-items:baseline">' +
          '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0">' + esc(base) + '</span>' +
          (ext ? '<span style="white-space:nowrap;flex:none">' + esc(ext) + '</span>' : '') + '</span>' +
          '<small style="opacity:.65">' + kb(f.size) + '</small></span>' +
          '<span style="white-space:nowrap"><button class="b" data-kyb="open" data-path="' + esc(f.name) + '">' + t('open') + '</button> ' +
          '<button class="b" data-kyb="del" data-path="' + esc(f.name) + '">' + t('del') + '</button></span></div>';
      }).join('');
    }).catch(function (e) { el.textContent = (e && e.message) || ''; });
  }

  function upload() {
    var inp = document.getElementById('kybFile');
    var f = inp && inp.files && inp.files[0];
    if (!f) return;
    var ok = ['application/pdf', 'image/jpeg', 'image/png'].indexOf(f.type) >= 0 && f.size <= 5 * 1024 * 1024;
    if (!ok) { alert(t('bad')); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var b64 = String(fr.result || '').split(',')[1] || '';
      call({ action: 'upload', name: f.name, type: f.type, data: b64 }).then(function (d) {
        if (d && d.ok) { inp.value = ''; paintList(); } else { alert((d && d.error) || t('bad')); }
      });
    };
    fr.readAsDataURL(f);
  }

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-kyb]') : null;
    if (!el) return;
    var v = el.getAttribute('data-kyb');
    if (v === 'up') { e.preventDefault(); upload(); return; }
    if (v === 'open') {
      e.preventDefault();
      call({ action: 'link', path: el.getAttribute('data-path') }).then(function (d) {
        /* a real link click, so the browser treats it as the owner opening the file and not a popup */
        if (d && d.url) {
          var a = document.createElement('a');
          a.href = d.url; a.target = '_blank'; a.rel = 'noopener';
          document.body.appendChild(a); a.click(); a.remove();
        } else alert((d && d.error) || '');
      });
      return;
    }
    if (v === 'del') {
      e.preventDefault();
      if (!confirm(t('confirm_del'))) return;
      call({ action: 'delete', path: el.getAttribute('data-path') }).then(function () { paintList(); });
    }
  });

  /* the card is drawn by tg-tax.js; the list loads once it is in the page */
  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (document.getElementById('kybList')) { clearInterval(timer); paintList(); }
    else if (tries > 40) clearInterval(timer);
  }, 500);

  return { card: card };
})();
