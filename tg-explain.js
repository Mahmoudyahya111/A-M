/* TELEGANT - one line of plain words under everything in Books and Payroll.
   He asked for it twice: "Also i need descriptions on everything to understand."
   Nothing here relies on a tooltip or a placeholder: each line is drawn on the page,
   keyed to the same label keys the two tabs already use, so a label and its meaning
   can never drift apart. Arabic is shown when the tab is in Arabic. */
window.TGExplain = (function () {
  'use strict';

  var CSS = '#tgxStyle{}' +
    '.tgx{font-size:11px;line-height:1.35;opacity:.62;margin:3px 0 0;font-weight:400}' +
    '.tgx.tgx-legend{margin:6px 0 0;opacity:.7}' +
    '.tgx.tgx-card{font-size:12px;opacity:.75;margin:0 0 8px}' +
    '.tgx.tgx-btn{flex-basis:100%;margin:2px 0 6px}';

  function css() {
    if (document.getElementById('tgxStyle')) return;
    var s = document.createElement('style');
    s.id = 'tgxStyle';
    s.textContent = CSS.replace('#tgxStyle{}', '');
    document.head.appendChild(s);
  }

  function firstText(el) {
    var n = el && el.firstChild;
    return n && n.nodeType === 3 ? String(n.nodeValue).trim() : '';
  }

  function pick(v, ar) { return v ? (ar ? v[1] : v[0]) : ''; }

  /* L is the tab's own label dictionary {key:[en,ar]}; D holds one line per key. */
  function map(L, D, ar) {
    var m = {}, k, lab;
    for (k in D) {
      if (!L[k]) continue;
      lab = pick(L[k], ar);
      if (lab) m[lab] = pick(D[k], ar);
    }
    return m;
  }

  function line(text, cls) {
    var d = document.createElement('div');
    d.className = 'tgx ' + (cls || '');
    d.textContent = text;
    return d;
  }

  function apply(root, L, D, cards, ar) {
    if (!root || !L || !D || root.getAttribute('data-tgx-busy')) return;
    root.setAttribute('data-tgx-busy', '1');
    try {
      css();
      var m = map(L, D, ar), els, i, el, txt, d;

      els = root.querySelectorAll('label:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i]; el.setAttribute('data-tgx', '1');
        txt = firstText(el); if (!txt || !m[txt]) continue;
        el.appendChild(line(m[txt]));
      }

      /* A column's meaning goes under the table as one line, never inside the header:
         a five-line header squeezes the numbers and pushes the table sideways. */
      els = root.querySelectorAll('th:not([data-tgx])');
      var legends = [];
      for (i = 0; i < els.length; i++) {
        el = els[i]; el.setAttribute('data-tgx', '1');
        txt = (el.textContent || '').trim(); if (!txt || !m[txt]) continue;
        var tb = el.closest ? el.closest('table') : null;
        if (!tb) continue;
        if (!tb.__tgxLegend) { tb.__tgxLegend = []; legends.push(tb); }
        tb.__tgxLegend.push(txt + ' = ' + m[txt]);
      }
      for (i = 0; i < legends.length; i++) {
        var t2 = legends[i];
        var lg = line(t2.__tgxLegend.join(' \u00b7 '), 'tgx-legend');
        if (t2.parentNode) t2.parentNode.insertBefore(lg, t2.nextSibling);
      }

      els = root.querySelectorAll('td:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i];
        if (el.children.length) continue;
        txt = (el.textContent || '').trim(); if (!txt || !m[txt]) continue;
        el.setAttribute('data-tgx', '1');
        el.appendChild(line(m[txt]));
      }

      els = root.querySelectorAll('button:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i]; el.setAttribute('data-tgx', '1');
        txt = (el.textContent || '').trim(); if (!txt || !m[txt]) continue;
        if (el.parentNode) el.parentNode.insertBefore(line(m[txt], 'tgx-btn'), el.nextSibling);
      }

      if (cards) {
        var cm = {}, ck, byEn = {};
        for (ck in L) { if (L[ck] && L[ck][0]) byEn[L[ck][0]] = pick(L[ck], ar); }
        for (ck in cards) { if (byEn[ck]) cm[byEn[ck]] = cards[ck]; }
        els = root.querySelectorAll('.card:not([data-tgx])');
        for (i = 0; i < els.length; i++) {
          el = els[i]; el.setAttribute('data-tgx', '1');
          var h = el.querySelector('h3'); if (!h) continue;
          txt = (h.textContent || '').trim(); if (!txt || !cm[txt]) continue;
          var p = line(cm[txt], 'tgx-card');
          if (h.nextSibling) h.parentNode.insertBefore(p, h.nextSibling);
          else h.parentNode.appendChild(p);
        }
      }
    } finally {
      root.removeAttribute('data-tgx-busy');
    }
  }

  /* The two tabs fill their body from promises, so the lines are drawn after each
     paint instead of at one moment in the code. */
  function watch(box, get) {
    if (!box || box.getAttribute('data-tgx-watch')) return;
    box.setAttribute('data-tgx-watch', '1');
    var run = function () {
      var g = get();
      apply(box, g.L, g.D, g.cards, g.lang === 'ar');
    };
    run();
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { setTimeout(run, 0); });
      mo.observe(box, { childList: true, subtree: true });
    } else {
      setInterval(run, 800);
    }
  }

  return { apply: apply, watch: watch };
})();
