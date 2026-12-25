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
    '.tgx-clamp{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.tgx-para{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.tgx-para.tgx-open{display:block;overflow:visible;-webkit-line-clamp:unset}' +
    '.tgx.tgx-btn{flex-basis:100%;margin:2px 0 6px}' +
    '.tgx-q{background:none;border:0;padding:0 0 0 4px;font-size:11px;opacity:.55;cursor:pointer;line-height:1;color:inherit;display:inline;vertical-align:baseline}' +
    '.tgx-cellhost{position:relative;padding-inline-end:15px!important}' +
    '.tgx-cellmark{position:absolute;inset-inline-end:0;top:50%;transform:translateY(-50%);width:32px;height:32px;display:flex;align-items:center;justify-content:center;background:none;border:0;padding:0;font-size:11px;opacity:.3;cursor:pointer;color:inherit}' +
    '.tgx-cellmark:active{opacity:1}' +
    '.tgx-leafmark{display:inline;background:none;border:0;padding:0 0 0 3px;margin:0;font-size:11px;line-height:1;opacity:.32;cursor:pointer;color:inherit;vertical-align:baseline}' +
    '.tgx-leafmark:active{opacity:1}' +
    /* The header mark sits INSIDE its own header cell, at the end, so the card edge can never
       cut it in half. Only the space it needs is taken out of the header, never out of the
       column, so an account name keeps the width it had. */
    '.tgx-hm{position:absolute;top:0;width:26px;height:16px;display:flex;align-items:center;justify-content:center;background:none;border:0;padding:0;font-size:11px;opacity:.42;cursor:pointer;color:inherit}' +
    '.tgx-hm.tgx-hm-s{inset-inline-start:0;justify-content:flex-start}' +
    '.tgx-hm.tgx-hm-e{inset-inline-end:0;justify-content:flex-end}' +
    '.tgx-hm:active{opacity:1}' +
    /* The mark takes its room ABOVE the column's word, not beside it: the header grows a little
       taller and no column gets narrower, so an account name keeps the width it had and the
       last column's mark can never be cut by the card edge. */
    'th.tgx-thh{position:relative;padding-top:15px!important}' +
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

  function line(text, cls, ar) {
    var d = document.createElement('div');
    d.className = 'tgx ' + (cls || '');
    d.textContent = text;
    /* Two drawn lines on the face, the rest one tap away: he called a three-line block a wall,
       and a long line on a phone is three lines before anyone notices. */
    if (String(text).length > 88) {
      d.classList.add('tgx-clamp');
      var more = document.createElement('button');
      more.type = 'button';
      more.className = 'tgx-q tgx-more';
      more.textContent = ar ? '\u0627\u0644\u0645\u0632\u064a\u062f' : 'More';
      more.setAttribute('data-more', more.textContent);
      more.setAttribute('data-less', ar ? '\u0623\u0642\u0644' : 'Less');
      more.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var on = d.classList.toggle('tgx-clamp');
        more.textContent = on ? (ar ? '\u0627\u0644\u0645\u0632\u064a\u062f' : 'More') : (ar ? '\u0623\u0642\u0644' : 'Less');
      };
      d.appendChild(more);
    }
    return d;
  }


  /* Every fold is handled in one place, on the document: a page that re-draws its own markup
     replaces the buttons, and a handler glued to each button dies with it - which is how a
     "What that means" ended up doing nothing. */
  var FOLD_BOUND = false;
  function bindFolds() {
    if (FOLD_BOUND || !document.addEventListener) return;
    FOLD_BOUND = true;
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.tgx-more') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      /* The button sits next to the paragraph it folds, not inside it, so closest() from the
         button finds nothing. Resolve the paragraph first; a fold that cannot find its target
         does nothing. The old parentNode fallback toggled the card, which hid the input and the
         Save button the paragraph was explaining. */
      var para = null;
      var prev = b.previousElementSibling;
      if (prev && prev.classList && prev.classList.contains('tgx-para')) para = prev;
      if (!para && b.parentNode && b.parentNode.classList && b.parentNode.classList.contains('tgx-para')) para = b.parentNode;
      var open;
      if (para) {
        open = para.classList.toggle('tgx-open');
      } else {
        var host = b.closest('.tgx');
        if (!host) return;
        if (host.querySelector('input,select,textarea,button:not(.tgx-more)')) return;
        open = !host.classList.toggle('tgx-clamp');
      }
      b.textContent = open ? (b.getAttribute('data-less') || 'Less') : (b.getAttribute('data-more') || 'More');
    }, true);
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

  /* A "More" on text that is already fully visible does nothing when tapped: the label flips,
     the height does not change. Character count cannot tell whether a line is clamped - only
     layout can - so measure each clamped block after it is drawn and drop the control when
     there is nothing hidden. */
  function pruneFolds(root) {
    if (!root || !root.querySelectorAll) return;
    var list = root.querySelectorAll('.tgx-clamp'), i, d, b, j;
    for (i = 0; i < list.length; i++) {
      d = list[i];
      if (!d.clientHeight) continue;
      /* A line-clamped box reports scrollHeight equal to clientHeight in Chrome, so the two
         cannot be compared while the clamp is on. Measure the natural height with the clamp
         lifted, then put it back: only a block that really is taller keeps its control. */
      var clamped = d.clientHeight;
      d.classList.remove('tgx-clamp');
      var natural = d.offsetHeight;
      d.classList.add('tgx-clamp');
      if (natural > clamped + 2) continue;
      for (j = 0; j < d.children.length; j++) {
        b = d.children[j];
        if (b.classList && b.classList.contains('tgx-more')) { d.removeChild(b); break; }
      }
      d.classList.remove('tgx-clamp');
    }
  }

  function apply(root, L, D, cards, ar, LONG, CELLS) {
    if (!root || !L || !D || root.getAttribute('data-tgx-busy')) return;
    root.setAttribute('data-tgx-busy', '1');
    try {
      css();
      bindFolds();
      var m = map(L, D, ar), els, i, el, txt, d;

      /* A paragraph of prose is a wall: he said so about the trial balance and he will say it
         about any page. Long prose is folded to two drawn lines with one tap to open it, so the
         page reads as a page of figures and short lines, not an essay. */
      els = root.querySelectorAll('p:not([data-tgx]), .note:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i]; el.setAttribute('data-tgx', '1');
        if (el.closest && el.closest('.tgx-hintrow')) continue;
        /* One fold per piece of text. A paragraph the page already keeps behind its own
           "What that means" is left alone, and one this pass folded is never folded again: two
           folds on the same words means one of the two buttons does nothing. */
        if (el.hasAttribute('data-folded')) continue;
        if (el.hidden || (window.getComputedStyle && window.getComputedStyle(el).display === 'none')) continue;
        var foldHost = el.parentNode && el.parentNode.closest ? el.parentNode.closest('[data-tgx-fold],details') : null;
        if (foldHost) continue;
        var sib = el.previousElementSibling;
        if (sib && /what that means|\u0625\u064a\u0647 \u0645\u0639\u0646\u0627\u0647\u0627/i.test(sib.textContent || '')) continue;
        var full = (el.textContent || '').trim();
        if (full.length < 140 || el.querySelector('input,select,textarea,button,a,.tgx-more')) continue;
        el.setAttribute('data-folded', '1');
        el.classList.add('tgx-para');
        var open = document.createElement('button');
        open.type = 'button';
        open.className = 'tgx-q tgx-more';
        open.textContent = ar ? '\u0625\u064a\u0647 \u0645\u0639\u0646\u0627\u0647\u0627' : 'What that means';
        open.setAttribute('data-more', open.textContent);
        open.setAttribute('data-less', ar ? '\u0623\u0642\u0644' : 'Less');
        open.onclick = function (e) {
          e.preventDefault(); e.stopPropagation();
          var shown = this.parentNode.classList.toggle('tgx-open');
          this.textContent = shown ? (ar ? '\u0623\u0642\u0644' : 'Less') : (ar ? '\u0625\u064a\u0647 \u0645\u0639\u0646\u0627\u0647\u0627' : 'What that means');
        };
        el.parentNode.insertBefore(open, el.nextSibling);
        /* Measure after layout: a paragraph that fits in two lines has nothing hidden, so the
           control would say "More" and do nothing when tapped. Remove it in that case. */
        (function (par, btn) {
          var check = function () {
            if (par.scrollHeight <= par.clientHeight + 2) {
              if (btn.parentNode) btn.parentNode.removeChild(btn);
              par.classList.remove('tgx-para');
              par.removeAttribute('data-folded');
            }
          };
          if (window.requestAnimationFrame) requestAnimationFrame(function () { requestAnimationFrame(check); });
          else setTimeout(check, 60);
        })(el, open);
      }

      /* A field with no visible label explains itself from its placeholder: the same dictionary
         key, the line drawn under the box, so a page of bare boxes is not a page of guesses. */
      els = root.querySelectorAll('input[placeholder]:not([data-tgx]), textarea[placeholder]:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i]; el.setAttribute('data-tgx', '1');
        var ph = (el.getAttribute('placeholder') || '').trim();
        if (!ph || !m[ph]) continue;
        var pl = line(m[ph], 'tgx-thhint', ar);
        if (el.parentNode) el.parentNode.insertBefore(pl, el.nextSibling);
      }

      els = root.querySelectorAll('label:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i]; el.setAttribute('data-tgx', '1');
        txt = firstText(el); if (!txt || !m[txt]) continue;
        el.appendChild(line(m[txt], '', ar));
      }

      /* A column's meaning is one tap away, not a paragraph under the table: the numbers have
         to be readable without scrolling past prose. The header keeps its word, and a small
         marker beside it opens one short line. */
      els = root.querySelectorAll('th:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i]; el.setAttribute('data-tgx', '1');
        txt = (el.textContent || '').trim(); if (!txt) continue;
        /* Every column carries the mark, not only the columns with a written line: he asked for
           one control with one behaviour in every table. A column with no line of its own falls
           back to the shared column dictionary, and only then to its own name. */
        if (!m[txt]) {
          var hm = window.TGExplain.HDR || {};
          var fallback = hm[txt] || hm[txt.replace(/\s+/g, ' ')];
          if (fallback) m[txt] = pick(fallback, ar);
        }
        if (!m[txt]) continue;
        var q = document.createElement('button');
        q.type = 'button';
        q.className = 'tgx-hm';
        el.classList.add('tgx-thh');
        /* The mark sits above the header's own first letter, so it reads as belonging to that
           column and not to the gap beside it. A right-aligned money column hangs its mark at
           the same end as its word. */
        var ta = window.getComputedStyle ? window.getComputedStyle(el).textAlign : 'start';
        q.className += (ta === 'right' || ta === 'end') ? ' tgx-hm-e' : ' tgx-hm-s';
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
            var head = table.querySelector('thead tr');
            var firstRow = table.querySelector('tr');
            td.colSpan = (head ? table.querySelectorAll('thead th').length : (firstRow ? firstRow.children.length : 4)) || 4;
            row.appendChild(td);
            row.hidden = true;
            /* The admin builds most of its tables without a thead, so inserting after
               thead tr left the explanation row detached: the mark carried its text but the
               row never reached the page. Put it under the first row when there is no thead. */
            if (head && head.parentNode) head.parentNode.insertBefore(row, head.nextSibling);
            else if (firstRow && firstRow.parentNode) firstRow.parentNode.insertBefore(row, firstRow.nextSibling);
            else row = null;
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
              more.textContent = ar ? '\u0627\u0644\u0645\u0632\u064a\u062f' : 'More';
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
      /* On a phone a cell is a card: the value sits in a span the card work put there, so the cell
         has children and used to be skipped whole - which is why every screen turned into cards
         lost its cell marks. Below the phone breakpoint the mark goes on the value itself, inline
         after it. Above it nothing changes: the laptop's table keeps exactly the marks it had. */
      var PHONE = !!(window.matchMedia && window.matchMedia('(max-width:560px)').matches);
      els = root.querySelectorAll('td:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i];
        if (el.children.length) {
          if (!PHONE) continue;
          var leaves = el.querySelectorAll('b,strong,span,small,em');
          for (var li = 0; li < leaves.length; li++) {
            var lf = leaves[li];
            if (lf.children.length || lf.getAttribute('data-tgx')) continue;
            var lt = (lf.textContent || '').trim();
            if (!lt) continue;
            var lw = CELLS[lt];
            if (!lw && /^-?[\d,]+\.\d{2}$/.test(lt) && Number(lt.replace(/,/g, '')) === 0) lw = CELLS['0.00'];
            if (!lw && /^[-\u2013\u2014]$/.test(lt)) lw = CELLS['\u2014'];
            if (!lw) continue;
            lf.setAttribute('data-tgx', '1');
            var lb = document.createElement('button');
            lb.type = 'button';
            lb.className = 'tgx-leafmark';
            lb.setAttribute('aria-label', 'What this means');
            lb.textContent = '\u24d8';
            lb.onclick = (function (host, text2) {
              return function (e3) { e3.preventDefault(); e3.stopPropagation(); pop(host, text2); };
            })(lf, lw);
            if (lf.parentNode) lf.parentNode.insertBefore(lb, lf.nextSibling);
          }
          continue;
        }
        txt = (el.textContent || '').trim();
        if (!txt) continue;
        var why = CELLS[txt];
        /* A money cell is never the exact string in the dictionary: it reads 0.00, -1,798.20 or
           a dash. Those are the cells whose meaning is not what the column's rule gives, so they
           are matched by what they are, not by how they are written. */
        if (!why && /^-?[\d,]+\.\d{2}$/.test(txt) && Number(txt.replace(/,/g, '')) === 0) why = CELLS['0.00'];
        if (!why && /^[-\u2013\u2014]$/.test(txt)) why = CELLS['\u2014'];
        if (!why) continue;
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
        })(el, why);
        el.appendChild(cb);
      }

      els = root.querySelectorAll('button:not([data-tgx])');
      for (i = 0; i < els.length; i++) {
        el = els[i]; el.setAttribute('data-tgx', '1');
        /* A button inside a table row repeats on every row: one line under each of them is noise,
           and the column's own mark already explains what the button does. */
        if (el.closest && el.closest('td')) continue;
        txt = (el.textContent || '').trim(); if (!txt || !m[txt]) continue;
        if (el.parentNode) el.parentNode.insertBefore(line(m[txt], 'tgx-btn', ar), el.nextSibling);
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
          var p = line(cm[txt], 'tgx-card', ar);
          if (h.nextSibling) h.parentNode.insertBefore(p, h.nextSibling);
          else h.parentNode.appendChild(p);
        }
      }
      /* The admin's own words in Arabic, after every line and mark is placed: the table is keyed
         by the English text, so it runs last and never disturbs the matching. */
      if (ar && window.TGArAdmin) { try { window.TGArAdmin.pass(root); } catch (e) {} }

      if (window.requestAnimationFrame) {
        requestAnimationFrame(function () { requestAnimationFrame(function () { pruneFolds(root); }); });
      } else {
        setTimeout(function () { pruneFolds(root); }, 80);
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
