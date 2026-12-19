/* tg-date.js - one date control for the whole admin.
   A plain box he types into, day/month/year, Arabic-Indic digits accepted.
   Tapping the box opens the calendar itself: no Calendar or Today buttons anywhere, nothing
   laid over the page. A second tap puts the cursor in the box for whoever prefers typing.
   The real value is kept as YYYY-MM-DD in a hidden date input that keeps its original id, name
   and class, so every screen that reads it keeps working unchanged. */
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function inject() {
    if (document.getElementById('tgDateCss')) return;
    var st = document.createElement('style'); st.id = 'tgDateCss';
    st.textContent = [
      '.tgd{position:relative;display:inline-block;vertical-align:middle;min-width:132px;max-width:100%}',
      '.tgd>.tgd-in{width:100%;box-sizing:border-box;min-height:38px;direction:ltr;text-align:start;cursor:pointer}',
      '.tgd>.tgd-iso{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px;inset-inline-start:0;top:0;border:0;padding:0;margin:0}',
      '.tgd.bad>.tgd-in{border-color:#c0392b}'
    ].join('');
    document.head.appendChild(st);
  }

  function latin(v) {
    return String(v == null ? '' : v).replace(/[\u0660-\u0669\u06f0-\u06f9]/g, function (c) {
      var n = c.charCodeAt(0); return String(n >= 0x06f0 ? n - 0x06f0 : n - 0x0660);
    });
  }
  function make(y, mm, dd) {
    y = String(y); if (y.length === 2) y = '20' + y;
    mm = ('0' + String(mm)).slice(-2); dd = ('0' + String(dd)).slice(-2);
    var d = new Date(+y, +mm - 1, +dd);
    if (d.getFullYear() !== +y || d.getMonth() !== +mm - 1 || d.getDate() !== +dd) return '';
    return y + '-' + mm + '-' + dd;
  }
  /* accepts 17/12/2026, 17-12-2026, 17.12.2026, 17/12/26, 17/12, 2026-12-17, and Arabic-Indic digits */
  function parse(v) {
    var t = latin(v).trim().replace(/\s+/g, '');
    if (!t) return '';
    var m = t.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/);
    if (m) return make(m[1], m[2], m[3]);
    m = t.match(/^(\d{1,2})[-\/.](\d{1,2})(?:[-\/.](\d{2,4}))?$/);
    if (m) return make(m[3] || String(new Date().getFullYear()), m[2], m[1]);
    return '';
  }
  function disp(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : (iso || '');
  }
  function todayIso() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  /* o = {id, name, cls, value (any of the accepted forms or ISO), width, attrs, lang:'ar', req:true} */
  function html(o) {
    o = o || {};
    inject();
    var iso = /^\d{4}-\d{2}-\d{2}$/.test(o.value || '') ? o.value : parse(o.value);
    var id = o.id ? ' id="' + esc(o.id) + '"' : '';
    var nm = o.name ? ' name="' + esc(o.name) + '"' : '';
    var cls = o.cls ? ' ' + esc(o.cls) : '';
    var at = o.attrs ? ' ' + o.attrs : '';
    var stl = o.width ? ' style="width:' + esc(o.width) + '"' : '';
    return '<span class="tgd" data-tgd' + stl + '>' +
      '<input class="tgd-in" type="text" dir="ltr" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="DD/MM/YYYY"' + (o.req ? ' required' : '') + ' value="' + esc(disp(iso)) + '">' +
      '<input class="tgd-iso' + cls + '" type="date"' + id + nm + ' tabindex="-1" aria-hidden="true" value="' + esc(iso) + '"' + at + '>' +
      '</span>';
  }

  function fire(nat, kind) {
    try { nat.dispatchEvent(new Event(kind, { bubbles: true })); } catch (e) { }
  }
  function openPicker(nat) {
    if (!nat) return;
    try { if (nat.showPicker) { nat.showPicker(); return; } } catch (e) { }
    try {
      nat.style.position = 'static'; nat.style.opacity = '1'; nat.style.pointerEvents = 'auto';
      nat.style.width = 'auto'; nat.style.height = 'auto';
      nat.focus(); nat.click();
    } catch (e2) { }
  }
  function set(id, iso) {
    var nat = document.getElementById(id);
    if (!nat) return;
    var wrap = nat.closest('.tgd'), inp = wrap && wrap.querySelector('.tgd-in');
    nat.value = iso || '';
    if (inp) { inp.value = disp(iso); wrap.classList.remove('bad'); }
  }
  function isoOf(el) {
    var nat = el && el.classList && el.classList.contains('tgd-in') ? el.parentNode.querySelector('.tgd-iso') : el;
    return nat ? (nat.value || '') : '';
  }

  var wired = false;
  function wire(root) {
    root = root || document;
    if (root.__tgdWired) return; root.__tgdWired = true;
    inject();
    /* the box itself is the calendar: the first tap opens the phone's own picker,
       and a tap while the box already has the cursor leaves it free for typing */
    root.addEventListener('click', function (e) {
      var inp = e.target;
      if (!inp.classList || !inp.classList.contains('tgd-in')) return;
      if (document.activeElement === inp && inp.dataset.tgdTapped === '1') { inp.dataset.tgdTapped = ''; return; }
      inp.dataset.tgdTapped = '1';
      var nat = inp.parentNode.querySelector('.tgd-iso');
      if (nat) openPicker(nat);
    }, true);
    root.addEventListener('input', function (e) {
      var inp = e.target;
      if (!inp.classList || !inp.classList.contains('tgd-in')) return;
      inp.dataset.tgdTapped = '';
      var w = inp.closest('.tgd'), nat = w.querySelector('.tgd-iso');
      var iso = parse(inp.value);
      if (iso) { nat.value = iso; w.classList.remove('bad'); }
    }, true);
    root.addEventListener('change', function (e) {
      var el = e.target;
      if (el.classList && el.classList.contains('tgd-in')) {
        var w = el.closest('.tgd'), nat = w.querySelector('.tgd-iso'), iso = parse(el.value);
        if (iso) {
          el.value = disp(iso); nat.value = iso; w.classList.remove('bad');
          fire(nat, 'input'); fire(nat, 'change');
        } else if (!el.value.trim()) {
          nat.value = ''; w.classList.remove('bad'); fire(nat, 'input'); fire(nat, 'change');
        } else { w.classList.add('bad'); }
        return;
      }
      if (el.classList && el.classList.contains('tgd-iso')) {
        var w2 = el.closest('.tgd'), i3 = w2 && w2.querySelector('.tgd-in');
        if (i3) { i3.value = disp(el.value); w2.classList.remove('bad'); }
      }
    }, true);
    root.addEventListener('submit', function (e) {
      var wraps = e.target.querySelectorAll ? e.target.querySelectorAll('.tgd') : [];
      for (var i = 0; i < wraps.length; i++) {
        var inp = wraps[i].querySelector('.tgd-in');
        if (inp && inp.value.trim() && !parse(inp.value)) {
          wraps[i].classList.add('bad'); e.preventDefault(); inp.focus(); return;
        }
      }
    }, true);
  }

  window.TGDate = { html: html, wire: wire, parse: parse, disp: disp, todayIso: todayIso, set: set, iso: isoOf };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { wire(document); });
  else wire(document);
})();
