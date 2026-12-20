/* TELEGANT - the supplier invoice document on a purchase or cost entry in Accounting.
   The paper behind the entry: a PDF, or a photo of the paper, which the server turns into a real PDF
   (one page, full resolution). The file lives in the private bucket 'ledger-invoice-docs' under
   entry-<ledger_id>/ and is reachable only through the `ledger-docs` function, which checks on the
   server that the caller is the owner. Links are signed for 60 seconds, so nothing here has a
   permanent address and a forwarded link dies.

   This file only draws the cell and talks to that function. admin.html puts the cell in the
   Accounting table, calls purge() before it deletes an entry, and tg-tax.js reads the rows directly
   to show an entry that says "invoice on file" with no paper behind it.

   Loaded after tg-tax.js, like tg-kyb.js. */
window.TGInvDoc = (function () {
  'use strict';

  var L = {
    attach: ['Attach invoice', 'إرفاق الفاتورة'],
    pick: ['Choose a file', 'اختر ملفاً'],
    open: ['Open', 'فتح'],
    rep: ['Replace', 'استبدال'],
    del: ['Remove', 'إزالة'],
    gap: ['Invoice on file, no document attached', 'الفاتورة موجودة والمستند غير مرفوع'],
    yes: ['Document attached', 'المستند مرفوع'],
    busy: ['Working…', 'جارٍ التنفيذ…'],
    hint: ['PDF, or a photo of the paper (JPG or PNG) up to 5 MB. A photo is stored as a PDF at its full size.', 'PDF أو صورة للورقة (JPG أو PNG) حتى 5 ميجابايت. الصورة تُحفظ PDF بحجمها الكامل.'],
    confirm_del: ['Remove this document? The entry stays, the file goes for good.', 'إزالة هذا المستند؟ القيد يبقى والملف يُحذف نهائياً.'],
    confirm_rep: ['This entry already has a document. Replace it with the new file?', 'هذا القيد له مستند بالفعل. استبداله بالملف الجديد؟'],
    up_ok: ['Saved.', 'تم الحفظ.'],
    fail: ['The file was not saved.', 'لم يُحفظ الملف.'],
    e_heic: ['This photo is HEIC, which the site cannot turn into a PDF. On the phone, set the camera to save JPEG (or screenshot the photo) and upload that.', 'الصورة بصيغة HEIC والموقع لا يحوّلها إلى PDF. اضبط الكاميرا على JPEG (أو خذ لقطة شاشة للصورة) وارفعها.'],
    e_avif: ['This photo is AVIF, which the site cannot turn into a PDF. Save it as JPG first, then upload it.', 'الصورة بصيغة AVIF والموقع لا يحوّلها إلى PDF. احفظها JPG ثم ارفعها.'],
    e_webp: ['This image is WebP, which the site cannot turn into a PDF. Save it as JPG or PNG first.', 'الصورة بصيغة WebP والموقع لا يحوّلها إلى PDF. احفظها JPG أو PNG أولاً.'],
    e_gif: ['A GIF cannot be stored as an invoice. Use a PDF, a JPG or a PNG.', 'صيغة GIF لا تُحفظ كمستند فاتورة. استخدم PDF أو JPG أو PNG.'],
    e_type: ['Only a PDF, a JPG or a PNG.', 'PDF أو JPG أو PNG فقط.'],
    e_big: ['The file is over 5 MB. Photograph the paper again with less zoom, or send it as a smaller PDF.', 'الملف أكبر من 5 ميجابايت. صوّر الورقة مرة أخرى بزوم أقل، أو ارفع PDF أصغر.'],
    e_empty: ['The file is empty.', 'الملف فارغ.'],
    e_convert: ['The photo could not be turned into a PDF. Try another photo of the paper.', 'تعذّر تحويل الصورة إلى PDF. جرّب صورة أخرى للورقة.'],
    e_pixels: ['The photo is too large to render. Photograph the paper again without zooming in.', 'الصورة أكبر من أن تُعرض. صوّر الورقة مرة أخرى بدون تكبير.'],
    e_entry: ['That entry is not there any more. Reload the page.', 'هذا القيد غير موجود. أعد تحميل الصفحة.'],
    e_owner: ['Only the owner account can open these documents.', 'هذه المستندات لحساب المالك فقط.'],
    e_auth: ['Sign in again.', 'سجّل الدخول من جديد.'],
    e_doc: ['That document is not there any more.', 'هذا المستند غير موجود.'],
    e_server: ['The document could not be read. Try again.', 'تعذّر قراءة المستند. حاول مرة أخرى.']
  };
  function ar() { try { return (window.admLang ? window.admLang() : 'en') === 'ar'; } catch (e) { return false; } }
  function t(k) { var v = L[k] || [k, k]; return ar() ? v[1] : v[0]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function kb(n) { return n == null ? '' : (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'); }
  function call(body) { return window.TG.sb.functions.invoke('ledger-docs', { body: body }).then(function (r) { return r.data || {}; }); }
  function errText(d) { var c = d && d.code; return t('e_' + (c || 'server')); }

  /* one line, never broken mid-word, the extension always readable: the name is split at its last
     dot, the part before it is the only part allowed to shrink, the extension is pinned after it.
     The whole name sits in the title, for a long press. */
  function nameHtml(full) {
    var dot = full.lastIndexOf('.'), ext = dot > 0 ? full.slice(dot) : '', base = dot > 0 ? full.slice(0, dot) : full;
    return '<span title="' + esc(full) + '" style="display:flex;min-width:0;align-items:baseline;max-width:150px">' +
      '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0">' + esc(base) + '</span>' +
      (ext ? '<span style="white-space:nowrap;flex:none">' + esc(ext) + '</span>' : '') + '</span>';
  }

  /* the cell in the Accounting row. doc is the ledger_docs row for this entry, or null.
     showGap: the entry says the invoice is on file, so a missing document is a contradiction and is
     said out loud instead of being left to look finished. */
  function cell(entryId, doc, state) {
    var id = 'invdoc-' + entryId;
    var body;
    if (doc) {
      body = '<span style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' + nameHtml(doc.name) +
        '<small style="opacity:.6">' + kb(doc.size) + '</small>' +
        '<span style="white-space:nowrap"><button class="b" data-invdoc="open" data-doc="' + esc(doc.id) + '">' + t('open') + '</button> ' +
        '<button class="b" data-invdoc="rep" data-entry="' + esc(entryId) + '">' + t('rep') + '</button> ' +
        '<button class="b" data-invdoc="del" data-doc="' + esc(doc.id) + '" data-entry="' + esc(entryId) + '">' + t('del') + '</button></span></span>';
    } else {
      body = '<button class="b" data-invdoc="pick" data-entry="' + esc(entryId) + '">' + t('attach') + '</button>' +
        (state === 'have' ? '<div style="color:#c0392b;font-size:11px;margin-top:4px;max-width:150px">' + t('gap') + '</div>' : '');
    }
    return '<span id="' + id + '" style="display:block">' + body + '</span>';
  }

  /* the file input appears in the row itself when he presses Attach: one picker, where he pressed,
     instead of 200 file boxes in a table. */
  function reveal(entryId, doc, state) {
    var el = document.getElementById('invdoc-' + entryId);
    if (!el) return;
    el.innerHTML = '<input type="file" accept="application/pdf,image/jpeg,image/png" style="width:170px;max-width:100%" data-invdocfile="' + esc(entryId) + '">' +
      '<div style="font-size:10px;opacity:.65;margin-top:3px;max-width:190px">' + t('hint') + '</div>';
    var inp = el.querySelector('input[type=file]');
    if (inp) { inp.focus(); }
  }

  function busy(entryId) {
    var el = document.getElementById('invdoc-' + entryId);
    if (el) el.innerHTML = '<small style="opacity:.7">' + t('busy') + '</small>';
  }

  function afterChange() { if (window.show) window.show('Accounting'); }

  function upload(entryId, file) {
    if (!file) return afterChange();
    var okType = ['application/pdf', 'image/jpeg', 'image/png'].indexOf(file.type) >= 0;
    if (!okType || file.size > 5 * 1024 * 1024) { alert(file.size > 5 * 1024 * 1024 ? t('e_big') : t('e_type')); return afterChange(); }
    busy(entryId);
    var fr = new FileReader();
    fr.onload = function () {
      var b64 = String(fr.result || '').split(',')[1] || '';
      call({ action: 'upload', ledger_id: entryId, name: file.name, type: file.type, data: b64 }).then(function (d) {
        if (d && d.ok) { afterChange(); return; }
        alert(errText(d)); afterChange();
      }).catch(function (e) { alert((e && e.message) || t('fail')); afterChange(); });
    };
    fr.onerror = function () { alert(t('fail')); afterChange(); };
    fr.readAsDataURL(file);
  }

  function open(id) {
    call({ action: 'link', id: id }).then(function (d) {
      /* a real link click, so the browser treats it as the owner opening the file and not a popup */
      if (d && d.url) {
        var a = document.createElement('a');
        a.href = d.url; a.target = '_blank'; a.rel = 'noopener';
        document.body.appendChild(a); a.click(); a.remove();
      } else alert(errText(d));
    });
  }

  function remove(id) {
    var ask = window.TG && TG.ask ? TG.ask(t('confirm_del')) : Promise.resolve(confirm(t('confirm_del')));
    ask.then(function (ok) {
      if (!ok) return;
      call({ action: 'delete', id: id }).then(function (d) {
        if (d && d.ok === false) alert(errText(d));
        afterChange();
      });
    });
  }

  /* called by admin.html before it deletes an entry, so the file leaves the bucket with the row */
  function purge(entryId) {
    return call({ action: 'delete_entry', ledger_id: entryId }).catch(function () { return {}; });
  }

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-invdoc]') : null;
    if (!el) return;
    var v = el.getAttribute('data-invdoc');
    if (v === 'pick') { e.preventDefault(); reveal(el.getAttribute('data-entry')); return; }
    if (v === 'rep') { e.preventDefault(); reveal(el.getAttribute('data-entry')); return; }
    if (v === 'open') { e.preventDefault(); open(el.getAttribute('data-doc')); return; }
    if (v === 'del') { e.preventDefault(); remove(el.getAttribute('data-doc')); }
  });

  document.addEventListener('change', function (e) {
    var t2 = e.target;
    if (!t2 || !t2.getAttribute || !t2.getAttribute('data-invdocfile')) return;
    upload(t2.getAttribute('data-invdocfile'), t2.files && t2.files[0]);
  });

  return { cell: cell, purge: purge, hint: t('hint'), head: function () { return ar() ? 'مستند الفاتورة' : 'Invoice document'; } };
})();
