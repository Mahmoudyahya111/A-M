/* TELEGANT - the registration numbers in the footer.
   One source: the boxes the owner fills in Admin > Money > Tax > Settings. Saving them writes
   site_settings 'seller_legal' (readable by visitors, which is why it is its own key and not the
   tax settings themselves). This prints the commercial register, the tax registration and the VAT
   registration number in the footer, and prints NOTHING when a box is empty: no label, no dash,
   no blank line. A visitor with no numbers entered sees exactly the footer that was there before.

   Load after tg-core.js. It adds one line inside the existing .footer-bottom row, in that row's
   own colour and size, and it follows the language button. */
(function () {
  var KEY = 'seller_legal';
  var LBL = {
    en: { crn: 'Commercial register', trn: 'Tax registration', vat: 'VAT registration' },
    ar: { crn: 'سجل تجاري', trn: 'تسجيل ضريبي', vat: 'تسجيل القيمة المضافة' }
  };
  var DATA = null;

  function lang() {
    var l = (document.documentElement.getAttribute('lang') || '').toLowerCase();
    if (l.indexOf('ar') === 0) return 'ar';
    try { if (localStorage.getItem('telegant-lang') === 'ar') return 'ar'; } catch (e) {}
    return 'en';
  }
  function clean(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }

  /* the three items, in the order they are printed, only the ones that have a number. The label and
     the number stay apart so the number can be isolated: inside Arabic text a number like 100-200-300
     is otherwise re-ordered right to left and reads backwards. */
  function parts(d) {
    var l = LBL[lang()], out = [];
    if (clean(d.crn)) out.push([l.crn, clean(d.crn)]);
    if (clean(d.trn)) out.push([l.trn, clean(d.trn)]);
    if (clean(d.vat_no)) out.push([l.vat, clean(d.vat_no)]);
    return out;
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function paint() {
    var foot = document.querySelector('.footer-bottom');
    if (!foot) return;
    var old = foot.querySelector('.footer-legal');
    if (old) old.parentNode.removeChild(old);
    if (!DATA) return;
    var p = parts(DATA);
    /* the address carries an Arabic and an English value; the footer takes the one for its language,
       and falls back to the other rather than printing a gap */
    var addr = clean(lang() === 'ar' ? (DATA.addr_ar || DATA.addr) : (DATA.addr || DATA.addr_ar));
    if (!p.length && !addr) return;
    var el = document.createElement('div');
    el.className = 'footer-legal';
    /* one span per item, so a phone wraps between the numbers and never inside one; the number is
       isolated and left to right, so it reads the same in Arabic and in English. The address, when he
       has one, sits on its own line under the numbers, in the same type. */
    el.innerHTML = (p.length ? '<span style="display:block">' + p.map(function (x) {
      return '<span style="display:inline-block;white-space:nowrap">' + esc(x[0]) + ' <span dir="ltr" style="unicode-bidi:isolate">' + esc(x[1]) + '</span></span>';
    }).join(' <span aria-hidden="true">·</span> ') + '</span>' : '')
      + (addr ? '<span dir="auto" style="display:block">' + esc(addr) + '</span>' : '');
    foot.appendChild(el);
  }

  function css() {
    if (document.getElementById('tgLegalCss')) return;
    var st = document.createElement('style');
    st.id = 'tgLegalCss';
    /* the footer's own colour and size, on its own line inside the existing bottom row */
    st.textContent = '.footer-legal{flex-basis:100%;text-align:center;color:var(--text-faint);font-size:.8rem;line-height:1.6;margin-top:2px}'
      + '[dir="rtl"] .footer-legal{direction:rtl}';
    document.head.appendChild(st);
  }

  function start() {
    css();
    paint();
    /* the language button flips <html lang> and re-translates the page; this line follows it */
    var last = document.documentElement.getAttribute('lang');
    new MutationObserver(function () {
      var now = document.documentElement.getAttribute('lang');
      if (now === last) return;
      last = now;
      paint();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  function load() {
    var TG = window.TG;
    if (!TG || !TG.sb) return;
    TG.sb.from('site_settings').select('value').eq('key', KEY).maybeSingle().then(function (r) {
      if (r && r.data && r.data.value && typeof r.data.value === 'object') DATA = r.data.value;
      paint();
    }).catch(function () { /* no numbers, no line: the footer stays exactly as it is */ });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { start(); load(); });
  } else { start(); load(); }
})();
