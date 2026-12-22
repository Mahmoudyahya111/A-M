/* TELEGANT - one line of plain words under everything in Books and Payroll.
   He asked for it twice: "Also i need descriptions on everything to understand."
   Nothing here relies on a tooltip or a placeholder: each line is drawn on the page,
   keyed to the same label keys the two tabs already use, so a label and its meaning
   can never drift apart. Arabic is shown when the tab is in Arabic. */
window.TGExplain = (function () {
  'use strict';

  var CSS = '#tgxStyle{}' +
    '.tgx{font-size:11px;line-height:1.35;opacity:.62;margin:3px 0 0;font-weight:400}' +
    '.tgx.tgx-thhint{display:block;margin-top:3px;font-size:11px;opacity:.7;font-weight:400;white-space:normal}' +
    '.tgx-thhint[hidden]{display:none!important}' +
    '.tgx.tgx-card{font-size:12px;opacity:.75;margin:0 0 8px}' +
    '.tgx.tgx-btn{flex-basis:100%;margin:2px 0 6px}' +
    '.tgx-q{background:none;border:0;padding:0 0 0 4px;font-size:11px;opacity:.55;cursor:pointer;line-height:1;color:inherit;display:inline;vertical-align:baseline}' +
    '.tgx-cellhost{position:relative;padding-inline-end:26px!important}' +
    '.tgx-cellmark{position:absolute;inset-inline-end:0;top:50%;transform:translateY(-50%);width:32px;height:32px;display:flex;align-items:center;justify-content:center;background:none;border:0;padding:0;font-size:11px;opacity:.3;cursor:pointer;color:inherit}' +
    '.tgx-cellmark:active{opacity:1}' +
    '.tgx-pop{position:fixed;z-index:9999;background:#1b1a17;color:#f6efe0;border:1px solid rgba(232,207,134,.5);border-radius:10px;padding:10px 12px;font-size:12.5px;line-height:1.45;box-shadow:0 8px 24px rgba(0,0,0,.35)}' +
    '.tgx-hintrow td{padding:6px 8px;font-size:11.5px;line-height:1.4;opacity:.8;text-align:start;white-space:normal}' +
    '.tgx-more{opacity:.8;text-decoration:underline;font-size:11.5px}' +
    'th{white-space:nowrap}';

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

  var openPop = null;
  function closePop() { if (openPop && openPop.parentNode) openPop.parentNode.removeChild(openPop); openPop = null; }
  function pop(host, text) {
    closePop();
    var d = document.createElement('div');
    d.className = 'tgx-pop';
    d.textContent = text;
    document.body.appendChild(d);
    var r = host.getBoundingClientRect();
    var w = Math.min(280, Math.max(200, window.innerWidth - 24));
    d.style.width = w + 'px';
    var left = Math.min(Math.max(12, r.left), window.innerWidth - w - 12);
    var top = r.bottom + 6;
    if (top + d.offsetHeight > window.innerHeight - 12) top = Math.max(12, r.top - d.offsetHeight - 6);
    d.style.left = left + 'px';
    d.style.top = top + 'px';
    openPop = d;
    setTimeout(function () {
      document.addEventListener('click', closePop, { once: true });
      window.addEventListener('scroll', closePop, { once: true });
    }, 0);
  }

  function apply(root, L, D, cards, ar, LONG, CELLS) {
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

      /* A column's meaning is one tap away, not a paragraph under the table: the numbers have
         to be readable without scrolling past prose. The header keeps its word, and a small
         marker beside it opens one short line. */
      els = root.querySelectorAll('th:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i]; el.setAttribute('data-tgx', '1');
        txt = (el.textContent || '').trim(); if (!txt || !m[txt]) continue;
        var q = document.createElement('button');
        q.type = 'button';
        q.className = 'tgx-q';
        q.setAttribute('aria-label', 'What this column means');
        q.textContent = '\u24d8';
        var lk = null, kk;
        for (kk in L) { if (L[kk] && pick(L[kk], ar) === txt) { lk = kk; break; } }
        var body = m[txt] + (LONG && lk && LONG[lk] ? ' ' + pick(LONG[lk], ar) : '');
        /* The explanation opens as a full-width row under the header, never inside the header
           cell: inside a narrow column the words stack one per line and the header grows taller
           than the table, which is the fault he saw. */
        var table = el.closest ? el.closest('table') : null;
        var row = null;
        if (table) {
          if (!table.__tgxRow) {
            row = document.createElement('tr');
            row.className = 'tgx-hintrow';
            var td = document.createElement('td');
            td.colSpan = table.querySelectorAll('thead th').length || 4;
            row.appendChild(td);
            row.hidden = true;
            var head = table.querySelector('thead tr');
            if (head && head.parentNode) head.parentNode.insertBefore(row, head.nextSibling);
            table.__tgxRow = row;
          }
          row = table.__tgxRow;
        }
        q.onclick = (function (rw, txt2, body2) {
          return function (e2) {
            e2.preventDefault(); e2.stopPropagation();
            if (!rw) return;
            var cell = rw.firstChild;
            if (!rw.hidden) { rw.hidden = true; return; }
            /* Two lines at most, about twenty-five words: he called a three-line block a wall.
               The rest is one tap away rather than gone. */
            var words = String(body2).split(/\s+/);
            /* Cut to what the screen actually shows: two drawn lines at this width, measured
               after render, not counted in words. He reads the screen, not the character count. */
            var lh = parseFloat(getComputedStyle(cell).lineHeight) || 16;
            var maxH = lh * 2 + 1;
            var keep = words.slice();
            cell.textContent = txt2 + ': ' + keep.join(' ');
            rw.hidden = false;
            while (keep.length > 3 && cell.scrollHeight > maxH) {
              keep.pop();
              cell.textContent = txt2 + ': ' + keep.join(' ') + '\u2026';
            }
            var cut = keep.length < words.length;
            cell.textContent = txt2 + ': ' + keep.join(' ') + (cut ? '\u2026' : '') + ' ';
            if (cut) {
              var rest = document.createElement('span');
              rest.className = 'tgx-rest';
              rest.hidden = true;
              rest.textContent = ' ' + words.slice(keep.length).join(' ');
              var more = document.createElement('button');
              more.type = 'button';
              more.className = 'tgx-q tgx-more';
              more.textContent = 'More';
              more.onclick = function (e3) {
                e3.preventDefault(); e3.stopPropagation();
                rest.hidden = !rest.hidden;
                more.textContent = rest.hidden ? 'More' : 'Less';
              };
              cell.appendChild(more);
              cell.appendChild(rest);
            }
          };
        })(row, txt, body);
        el.appendChild(q);
      }

      /* A cell whose value means something its neighbours do not (a status, a dash, a red figure)
         gets the same small mark as a header. The space for it is reserved on the cell so adding
         it never widens the column or moves a digit, and only one popup is open at a time. */
      els = root.querySelectorAll('td:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i];
        if (el.children.length) continue;
        txt = (el.textContent || '').trim();
        if (!txt || !CELLS[txt]) continue;
        el.setAttribute('data-tgx', '1');
        el.classList.add('tgx-cellhost');
        var cb = document.createElement('button');
        cb.type = 'button';
        cb.className = 'tgx-cellmark';
        cb.setAttribute('aria-label', 'What this means');
        cb.textContent = '\u24d8';
        cb.onclick = (function (host, text2) {
          return function (e3) {
            e3.preventDefault(); e3.stopPropagation();
            pop(host, text2);
          };
        })(el, CELLS[txt]);
        el.appendChild(cb);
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
      apply(box, g.L, g.D, g.cards, g.lang === 'ar', window.TGExplain.LONG, g.CELLS || {});
    };
    run();
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { setTimeout(run, 0); });
      mo.observe(box, { childList: true, subtree: true });
    } else {
      setInterval(run, 800);
    }
  }

  return { apply: apply, watch: watch, close: closePop };
})();
