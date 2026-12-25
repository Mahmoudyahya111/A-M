/* TELEGANT - branded documents. Admin tab "Documents": contracts, invoices and any other document,
   in Arabic or English, with the logo on every page. Built in the browser: no server, no database,
   nothing is uploaded, and the details are remembered on this device so they need typing once.

   TGDocs.render()  the tab
   TGDocs.wire()    hooks the buttons
   TGDocs.build(spec) -> jsPDF document (also used by the tests)
*/
window.TGDocs = (function () {
  var F1 = 'https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-naskh-arabic@0.4.5/400Regular/NotoNaskhArabic_400Regular.ttf';
  var F2 = 'https://cdn.jsdelivr.net/npm/@expo-google-fonts/noto-naskh-arabic@0.4.5/700Bold/NotoNaskhArabic_700Bold.ttf';
  var LIB = { j: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', a: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js' };
  var GOLD = [201, 162, 75], INK = [30, 24, 16], LINE = [226, 219, 204], MUT = [122, 113, 97], PALE = [250, 247, 240];
  var A4 = { w: 210, h: 297 }, M = 16, CW = A4.w - 2 * M, TOP = 34, BOT = 20;

  /* ---------- loading ---------- */
  var P = {};
  function load(k) { return P[k] || (P[k] = (k === 'a' ? load('j') : Promise.resolve()).then(function () {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = LIB[k];
      s.onload = res; s.onerror = function () { rej(new Error('Could not load the document library. Check the internet connection.')); }; document.head.appendChild(s); }); })); }
  function b64(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error('Could not load the Arabic font. Check the internet connection.'); return r.arrayBuffer(); })
    .then(function (b) { var a = new Uint8Array(b), s = '', i; for (i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); }); }
  var FP, LP;
  function fonts() { return FP || (FP = Promise.all([b64(F1), b64(F2)]).catch(function (e) { FP = null; throw e; })); }
  function logo() { return LP || (LP = fetch('MEBG-GOLDEN.png').then(function (r) { return r.blob(); }).then(function (b) {
    return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { var im = new Image();
      im.onload = function () { res({ data: fr.result, w: im.width, h: im.height }); }; im.onerror = rej; im.src = fr.result; }; fr.onerror = rej; fr.readAsDataURL(b); }); })
    .catch(function () { return null; })); }

  /* ---------- Arabic text for the PDF ----------
     jsPDF lays an Arabic line out right to left by itself, so the text goes in in its normal order.
     Two things it gets wrong and are corrected here: a bracket that touches Arabic comes out pointing
     the wrong way, and a percentage puts its sign on the wrong side of the number. */
  var AR = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  var LAT = /[A-Za-z]/;
  var MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<' };
  function hasAr(s) { return AR.test(String(s || '')); }
  function shape(s) {
    s = String(s == null ? '' : s);
    if (!hasAr(s)) return s;
    return s.split(' ').map(function (w) {
      /* a run of digits and brackets (like "(4)") is turned round by the bidi pass, so its brackets
         are mirrored here; Arabic words and Latin words are left exactly as written. */
      if (hasAr(w)) return w.replace(/\((\d+)\)/g, ')$1(');   /* a number in brackets inside Arabic text */
      if (LAT.test(w)) return w;
      return w.replace(/[()\[\]{}<>]/g, function (c) { return MIRROR[c]; });
    }).join(' ').replace(/(\d+)%/g, '%$1');
  }
  function quotes(s) {                              /* straight double quotes become Arabic guillemets */
    var n = 0;
    return String(s == null ? '' : s).replace(/"/g, function () { return (n++ % 2) ? '\u00bb' : '\u00ab'; });
  }
  function draw(doc, t, x, y, o, ar) {
    var s = String(t == null ? '' : t);
    if (!ar) { doc.text(s, x, y, o); return; }
    /* a closing bracket at the very end of the line has nothing after it for the bidi pass to lean on,
       so it comes out flipped and jumps to the other end. Draw the head, then the closing punctuation
       in reading order at the head's left edge. */
    /* a bracketed number at the very start of a line is left alone by the bidi pass and would come out
       as ")7("; draw it as plain left-to-right text beside the rest of the line instead */
    var m0 = /^([(\[]\d{1,6}[)\]])[\s.\u060c,]+/.exec(s);
    if (m0) {
      var tok = m0[1], rest = s.slice(m0[0].length);
      if (rest) {
        var al0 = (o && o.align) || 'left';
        doc.text(shape(rest), x, y, o);
        var w0 = width(doc, rest, ar);
        var right0 = al0 === 'right' ? x : (al0 === 'center' ? x + w0 / 2 : x + w0);
        doc.text(tok, right0 + 0.4, y, { align: 'left' });
        return;
      }
    }
    var m = /[)\]\u00bb]+[.\u060c,]?$/.exec(s);
    if (m && m.index > 0 && AR.test(s.charAt(m.index - 1))) {
      var head = s.slice(0, m.index).replace(/\s+$/, ''), tail = s.slice(m.index);
      doc.text(shape(head), x, y, o);
      var al = (o && o.align) || 'left', w = width(doc, head, ar);
      var left = al === 'right' ? x - w : (al === 'center' ? x - w / 2 : x);
      var opt = { align: 'left' }; if (o && o.angle != null) opt.angle = o.angle;
      doc.text(tail.split('').reverse().join(''), left, y, opt);
      return;
    }
    doc.text(shape(s), x, y, o);
  }
  function width(doc, t, ar) {
    var s = String(t == null ? '' : t);
    if (ar && doc.processArabic) { try { s = doc.processArabic(s); } catch (e) { } }
    return doc.getTextWidth(s);
  }

  /* ---------- the page furniture ---------- */
  function painter(doc, spec) {
    var ar = spec.lang === 'ar', FN = ar ? 'Naskh' : 'helvetica', lg = spec.logo, st = { y: 0, page: 1 };
    var P2 = {
      ar: ar, fn: FN, doc: doc, st: st,
      set: function (size, bold, colour) { doc.setFont(FN, bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor.apply(doc, colour || INK); },
      band: function () {
        doc.setFillColor(17, 17, 17); doc.rect(0, 0, A4.w, 3, 'F');
        if (lg) { var h = 13, w = h * lg.w / lg.h; doc.addImage(lg.data, 'PNG', ar ? A4.w - M - w : M, 9, w, h); }
        doc.setFont(FN, 'bold'); doc.setFontSize(13); doc.setTextColor.apply(doc, GOLD);
        doc.text('TELEGANT', ar ? M : A4.w - M, 15, { align: ar ? 'left' : 'right' });
        doc.setFont(FN, 'normal'); doc.setFontSize(6.6); doc.setTextColor.apply(doc, MUT);
        doc.text(spec.tagline || (ar ? 'محدد بالأناقة' : 'DEFINED BY ELEGANCE'), ar ? M : A4.w - M, 19.4, { align: ar ? 'left' : 'right' });
        doc.setDrawColor.apply(doc, GOLD); doc.setLineWidth(0.5); doc.line(M, 26, A4.w - M, 26);
      },
      head: function () { P2.band(); st.y = TOP; },
      foot: function () { },
      foots: function () {
        var n = doc.getNumberOfPages(), gen = new Date().toISOString().slice(0, 10);
        for (var i = 1; i <= n; i++) {
          doc.setPage(i);
          if (i > 1) P2.band();   /* every page carries the masthead, whichever path made the page */
          doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.2); doc.line(M, A4.h - 14, A4.w - M, A4.h - 14);
          doc.setFont(FN, 'normal'); doc.setFontSize(7); doc.setTextColor.apply(doc, MUT);
          var pg = ar ? 'صفحة ' + i + ' من ' + n : 'Page ' + i + ' of ' + n;
          doc.text(spec.fileLabel || 'TELEGANT', ar ? A4.w - M : M, A4.h - 9, { align: ar ? 'right' : 'left' });
          doc.text(ar ? 'أُنشئ في ' + gen : 'Generated ' + gen, A4.w / 2, A4.h - 9, { align: 'center' });
          doc.text(pg, ar ? M : A4.w - M, A4.h - 9, { align: ar ? 'left' : 'right' });
        }
      },
      page: function () { doc.addPage(); st.page++; P2.head(); },
      need: function (h) { if (st.y + h > A4.h - BOT) P2.page(); }
    };
    return P2;
  }

  /* ---------- blocks ---------- */
  function wrapLines(doc, text, maxW, ar) {
    var raw = String(text == null ? '' : text).split(/\s+/).filter(Boolean), words = [], k;
    for (k = 0; k < raw.length; k++) {              /* a bracketed or quoted group stays on one line */
      var w = raw[k], joined = 0;
      if (/^[(\[\u00ab"]/.test(w) && !/[)\]\u00bb"]$/.test(w)) {
        while (k + 1 < raw.length && joined < 5 && !/[)\]\u00bb"]$/.test(raw[k + 1])) { w += ' ' + raw[++k]; joined++; }
        if (k + 1 < raw.length && joined < 5 && /[)\]\u00bb"]$/.test(raw[k + 1])) w += ' ' + raw[++k];
      }
      words.push(w);
    }
    /* a bracketed number stays with the word it counts: "(7) days", never a line that ends on "(7)" */
    for (k = 0; k < words.length - 1; k++) {
      if (/^[\(\[][^)\]\s]{1,6}[)\]][.\u060c,]?$/.test(words[k]) && !/^[\(\[]/.test(words[k + 1])) {
        words[k] = words[k] + ' ' + words[k + 1]; words.splice(k + 1, 1); k--;
      }
    }
    var lines = [], line = [];
    for (var i = 0; i < words.length; i++) {
      var test = line.concat([words[i]]).join(' ');
      if (line.length && width(doc, test, ar) > maxW) { lines.push(line.join(' ')); line = [words[i]]; }
      else line.push(words[i]);
    }
    if (line.length) lines.push(line.join(' '));
    return lines.length ? lines : [''];
  }

  function render(doc, spec) {
    var ar = spec.lang === 'ar', p = painter(doc, spec), blocks = spec.blocks || [];
    doc.setFont(ar ? 'Naskh' : 'helvetica', 'normal');
    p.head();
    blocks.forEach(function (b) {
      var ax = ar ? A4.w - M : M, al = ar ? 'right' : 'left';
      if (ar && b.text) b.text = quotes(b.text);
      /* a small word in the outer margin, level with the block's first line: where the clause came from.
         Kept out of the string because the Arabic bidi pass re-orders a bracketed word that shares a line
         with Latin or digits. */
      function sideTag(y, txt) {
        if (!txt) return;
        doc.setFont(p.fn, 'normal'); doc.setFontSize(6.5); doc.setTextColor(150, 140, 120);
        draw(doc, txt, ar ? 3.5 : A4.w - 3.5, y, { align: ar ? 'left' : 'right' }, ar);
      }
      switch (b.t) {
        case 'pagebreak': p.page(); break;
        case 'title': {
          var sz = b.size || 15, lh = sz * 0.3528 * 1.35;
          p.set(sz, true, INK); var lines = wrapLines(doc, b.text, CW, ar);
          p.need(lines.length * lh + 6); p.st.y += 2;
          lines.forEach(function (l) { draw(doc, l, A4.w / 2, p.st.y, { align: 'center' }, ar); p.st.y += lh; });
          p.st.y += 1.5;
          if (b.rule !== false) { doc.setDrawColor.apply(doc, GOLD); doc.setLineWidth(0.4); doc.line(A4.w / 2 - 18, p.st.y, A4.w / 2 + 18, p.st.y); p.st.y += 4.5; }
          break; }
        case 'sub': {
          var lh2 = 9 * 0.3528 * 1.4; p.set(9, false, MUT);
          var ls = wrapLines(doc, b.text, CW, ar);
          p.need(ls.length * lh2 + 2);
          ls.forEach(function (l) { draw(doc, l, A4.w / 2, p.st.y, { align: 'center' }, ar); p.st.y += lh2; });
          p.st.y += 2; break; }
        case 'meta': {
          p.set(9.5, false, INK); var lm = wrapLines(doc, b.text, CW, ar);
          lm.forEach(function (l) { p.need(6); draw(doc, l, ax, p.st.y, { align: al }, ar); p.st.y += 5.4; });
          p.st.y += 1.5; break; }
        case 'h': {
          var lh3 = (b.size || 11) * 0.3528 * 1.45;
          p.set(b.size || 11, true, b.colour || INK);
          p.need(lh3 + 12); p.st.y += 3.5;
          var lh4 = wrapLines(doc, b.text, CW - 4, ar);
          lh4.forEach(function (l, i) { draw(doc, l, ar ? A4.w - M - 4 : M + 4, p.st.y, { align: al }, ar); if (i === 0) sideTag(p.st.y, b.srcTxt); p.st.y += lh3; });
          p.st.y += 1.8; break; }
        case 'p': {
          var sz2 = b.size || 10, lh5 = sz2 * 0.3528 * 1.5, ind = b.indent || 0;
          p.set(sz2, !!b.bold, b.colour || INK);
          var lw = CW - ind - (b.hang || 0), lines2 = wrapLines(doc, b.text, lw, ar);
          lines2.forEach(function (l, i) {
            p.need(lh5);
            var x = ar ? A4.w - M - ind : M + ind;
            if (i === 0 && b.hang) { draw(doc, l, ar ? x - b.hang : x + b.hang, p.st.y, { align: al }, ar); }
            else draw(doc, l, x, p.st.y, { align: al }, ar);
            if (i === 0) sideTag(p.st.y, b.srcTxt);
            p.st.y += lh5;
          });
          p.st.y += (b.gap == null ? 1.2 : b.gap); break; }
        case 'bullet': {
          var sz3 = b.size || 10, lh6 = sz3 * 0.3528 * 1.5;
          p.set(sz3, !!b.bold, b.colour || INK);
          var bl = wrapLines(doc, b.text, CW - 7, ar);
          bl.forEach(function (l, i) {
            p.need(lh6);
            if (i === 0) { doc.setFillColor.apply(doc, GOLD); doc.circle(ar ? A4.w - M - 2.2 : M + 2.2, p.st.y - 1.2, 0.9, 'F'); }
            draw(doc, l, ar ? A4.w - M - 7 : M + 7, p.st.y, { align: al }, ar);
            if (i === 0) sideTag(p.st.y, b.srcTxt);
            p.st.y += lh6;
          });
          p.st.y += 0.8; break; }
        case 'kv': {
          var rows = b.rows || [], lh7 = 6.4;
          p.need(rows.length * lh7 + 4);
          rows.forEach(function (r) {
            var y0 = p.st.y;
            p.set(8, false, MUT); draw(doc, r[0], ax, y0, { align: al }, ar);
            var off = width(doc, r[0], ar) + 3;
            p.set(9.5, true, INK); draw(doc, r[1] || '-', ar ? ax - off : ax + off, y0, { align: al }, ar);
            p.st.y += lh7;
          });
          p.st.y += 2; break; }
        case 'num': {
          var sz6 = b.size || 10, lh8 = sz6 * 0.3528 * 1.5, num = String(b.n == null ? '' : b.n) + '.';
          p.set(sz6, !!b.bold, b.colour || INK);
          var lines6 = wrapLines(doc, b.text, CW - 7, ar);
          lines6.forEach(function (l, i) {
            p.need(lh8);
            if (i === 0) draw(doc, num, ar ? A4.w - M : M, p.st.y, { align: ar ? 'right' : 'left' }, ar);
            draw(doc, l, ar ? A4.w - M - 7 : M + 7, p.st.y, { align: al }, ar);
            if (i === 0) sideTag(p.st.y, b.srcTxt);
            p.st.y += lh8;
          });
          p.st.y += 0.8; break; }
        case 'table': {
          var head = b.head.slice(), rows2 = b.rows.map(function (r) { return r.slice(); });
          var foot = null;
          if (b.foot) { foot = b.foot.slice(); if (ar) foot.reverse(); }
          if (ar) { head.reverse(); rows2 = rows2.map(function (r) { return r.reverse(); }); }
          var widths = b.widths ? (ar ? b.widths.slice().reverse() : b.widths) : null;
          doc.autoTable({
            startY: p.st.y, margin: { left: M, right: M, top: TOP, bottom: BOT + (b.reserve || 0) },
            head: [head],
            body: rows2,
            foot: foot ? [foot.map(function (c) { return { content: c.v, colSpan: c.span || 1 }; })] : undefined,
            footStyles: { fillColor: [17, 17, 17], textColor: [201, 162, 75], fontStyle: 'bold', halign: ar ? 'right' : 'left' },
            styles: { font: ar ? 'Naskh' : 'helvetica', fontSize: b.size || 8, cellPadding: 2, lineColor: LINE, lineWidth: 0.15,
              textColor: INK, halign: ar ? 'right' : 'left', valign: 'middle', overflow: 'linebreak' },
            headStyles: { fillColor: GOLD, textColor: [17, 17, 17], fontStyle: 'bold', halign: ar ? 'right' : 'left' },
            alternateRowStyles: { fillColor: PALE },
            columnStyles: widths ? widths.reduce(function (o, w, i) { o[i] = { cellWidth: w }; return o; }, {}) : {},
            didDrawPage: function (d) { if (d.pageNumber > p.st.page) { p.st.page = d.pageNumber; p.head(); } }
          });
          p.st.y = doc.lastAutoTable.finalY + 5;
          break; }
        case 'note': {
          var sz5 = 8.5; p.set(sz5, false, INK);
          var nl = wrapLines(doc, b.text, CW - 8, ar), h5 = nl.length * (sz5 * 0.3528 * 1.45) + 5;
          p.need(h5 + 3);
          doc.setFillColor.apply(doc, PALE); doc.setDrawColor.apply(doc, GOLD); doc.setLineWidth(0.2);
          doc.roundedRect(M, p.st.y - 3.5, CW, h5, 1.6, 1.6, 'FD');
          p.set(sz5, false, INK);
          var yy = p.st.y + 0.6;
          nl.forEach(function (l) { draw(doc, l, ar ? A4.w - M - 4 : M + 4, yy, { align: ar ? 'right' : 'left' }, ar); yy += sz5 * 0.3528 * 1.45; });
          p.st.y += h5 + 2.5; break; }
        case 'sig': {
          var ps = (b.parties || []).slice(0, 2), gap = 12, bw = (CW - gap) / 2, lh9 = 4.6;
          var cells = ps.map(function (s, i) {
            var al2 = (ar || i === 1) ? 'right' : 'left';
            var bx2 = ar ? A4.w - M - bw - i * (bw + gap) : M + i * (bw + gap);
            var x2 = al2 === 'right' ? bx2 + bw - 6 : bx2;
            p.set(9.5, true, INK); var l1 = wrapLines(doc, s.role, bw - 8, ar);
            p.set(8.8, false, MUT);
            var l2 = s.name ? wrapLines(doc, s.name, bw - 8, ar) : [];
            var l3 = s.by ? wrapLines(doc, s.by, bw - 8, ar) : [];
            return { bx: bx2, x: x2, al: al2, l1: l1, l2: l2, l3: l3, n: l1.length + l2.length + l3.length };
          });
          var maxN = 3; cells.forEach(function (c) { if (c.n > maxN) maxN = c.n; });
          var hb = 12 + maxN * lh9 + 12;
          /* when only a sliver of page is left, tighten the block instead of pushing it to a page of
             its own with nothing above it */
          if (p.st.y + hb + 6 > A4.h - BOT) hb = 4 + maxN * lh9 + 10;
          p.need(hb + 4); p.st.y += 3;
          cells.forEach(function (c) {
            var y = p.st.y;
            p.set(9.5, true, INK);
            c.l1.forEach(function (l) { draw(doc, l, c.x, y, { align: c.al }, ar); y += 5.0; });
            p.set(8.8, false, MUT);
            c.l2.forEach(function (l) { draw(doc, l, c.x, y, { align: c.al }, ar); y += 4.4; });
            c.l3.forEach(function (l) { draw(doc, l, c.x, y, { align: c.al }, ar); y += 4.4; });
            doc.setDrawColor.apply(doc, MUT); doc.setLineWidth(0.25);
            doc.line(c.bx, p.st.y + hb - 15, c.bx + bw - 6, p.st.y + hb - 15);
            p.set(7, false, MUT); draw(doc, b.signLabel || (ar ? 'التوقيع' : 'Signature'), c.x, p.st.y + hb - 11, { align: c.al }, ar);
          });
          p.st.y += hb; break; }
        case 'space': p.st.y += b.h || 4; break;
        case 'fit': p.need(b.h || 0); break;
        default: break;
      }
    });
    p.foots();
    return doc;
  }

  async function build(spec) {
    var ar = spec.lang === 'ar';
    await Promise.all([load('j'), load('a')]);
    if (ar) await fonts();
    var lg = await logo();
    var doc = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    if (ar) { var f = await fonts(); doc.addFileToVFS('Naskh-r.ttf', f[0]); doc.addFont('Naskh-r.ttf', 'Naskh', 'normal');
      doc.addFileToVFS('Naskh-b.ttf', f[1]); doc.addFont('Naskh-b.ttf', 'Naskh', 'bold'); }
    doc.setProperties({ title: spec.title || 'TELEGANT', subject: spec.subject || '', author: 'TELEGANT', creator: 'TELEGANT admin' });
    return render(doc, { lang: spec.lang, blocks: spec.blocks, logo: lg, fileLabel: spec.fileLabel, tagline: spec.tagline });
  }

  return { build: build, shape: shape, hasAr: hasAr, _lib: { load: load, fonts: fonts, logo: logo } };
})();

/* ================= the manufacturing contract (CM) ================= */
(function () {
  var DOTS = '..........................';
  function f(v) { v = (v == null ? '' : String(v)).trim(); return v || DOTS; }
  function money(n) { n = Number(String(n).replace(/[^\d.-]/g, '')); return isFinite(n) && n ? n.toLocaleString('en-US') : ''; }
  function dateEn(iso) { if (!iso) return ''; var p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }

  function contractBlocks(v, lang) {
    var ar = lang === 'ar', B = [], po = v.po || [], fab = v.fabric || [], acc = v.acc || [];
    var poRows = po.filter(function (r) { return r && (r.code || r.desc || r.qty || r.price); });
    var fabRows = fab.filter(function (r) { return r && (r.kind || r.qty); });
    var accRows = acc.filter(function (r) { return r && (r.item || r.qty); });
    var poTotal = poRows.reduce(function (s, r) { return s + (Number(r.qty) || 0) * (Number(r.price) || 0); }, 0);
    var poQty = poRows.reduce(function (s, r) { return s + (Number(r.qty) || 0); }, 0);

    var T = ar ? {
      title: 'عقد توريد وتصنيع ملابس جاهزة (نظام التشغيل CM)',
      no: 'رقم العقد', day: 'إنه في يوم', dated: 'الموافق', on: 'م',
      parties: 'تحرر هذا العقد بين كل من:',
      p1: 'أولاً: شركة / براند', rep: 'ويمثلها في هذا العقد السيد /', cap: 'بصفته', md: 'المدير المسئول', first: '(طرف أول – صاحب العلامة التجارية)',
      p2: 'ثانياً: السادة / مصنع', rep2: 'ويمثله في هذا العقد السيد /', second: '(طرف ثاني – المصنّع)',
      pre: 'تمهيد',
      pre1: 'حيث أن الطرف الأول يمتلك التصاميم والخامات ويرغب في تشغيلها لدى الطرف الثاني، وحيث أن الطرف الثاني لديه الخبرة الفنية والمعدات اللازمة لتنفيذ الإنتاج بمواصفات الجودة المطلوبة، فقد اتفق الطرفان على الآتي:',
      pre2: 'يعتبر هذا التمهيد، وجداول المنتجات والمقاسات، وقائمة فحص القماش الموقعة من الطرفين جزءاً لا يتجزأ من العقد ومكملاً لكافة بنوده.',
      addr: 'العنوان', phone: 'الهاتف', email: 'البريد الإلكتروني',
      c1: 'البند الأول: موضوع التعاقد والكميات', c1t: 'يقوم الطرف الثاني بتصنيع وتوريد الملابس الجاهزة وفق الأوصاف والكميات والأسعار المحددة بالجدول الملحق بهذا العقد.',
      c2: 'البند الثاني: توريد القماش والمسئولية القانونية',
      c2a: 'يلتزم الطرف الأول بتوفير القماش على نفقته الخاصة ويسلمه للطرف الثاني خلال (4) أيام من تاريخ التعاقد.',
      c2b: 'بمجرد استلام الطرف الثاني للقماش، يصبح مسئولاً مسئولية كاملة عن سلامته من الهلاك أو التلف أو الحريق.',
      c2c: 'في حالة حدوث أي تلف للقماش أو المنتج النهائي، يلتزم الطرف الثاني بسداد كامل ثمن القماش الموضح بالملف المرفق فوراً.',
      c3: 'البند الثالث: اعتماد العينات (PPS) والبدء في الإنتاج',
      c3a: 'يلتزم الطرف الثاني بإرسال عينات مبدئية لتدوين الملاحظات الفنية عليها.',
      c3b: 'يلتزم الطرف الثاني بإرسال (3) عينات كاملة (بثلاثة مقاسات مختلفة) كمنتج تام المواصفات واللون والإكسسوار للاعتماد النهائي خلال (7) أيام من تاريخ التعاقد.',
      c3c: 'لا يجوز للطرف الثاني البدء في قص الأقمشة أو الإنتاج إلا بعد الحصول على "إذن كتابي" صريح أو بوجود مسئول الجودة لدى الطرف الأول.',
      c3d: 'يجب الالتزام بكمية القص بنسبة 95% - 105%، ويُحظر أي نقص أو زيادة دون إبلاغ الشركة.',
      c4: 'البند الرابع: معايير الجودة والرقابة الفنية',
      c4a: 'يلتزم الطرف الثاني بأن يكون الإنتاج مطابقاً تماماً لعينة ما قبل الإنتاج المعتمدة.',
      c4b: 'يُحظر وجود عيوب تشطيب (خيوط غير مقصوصة، بهتان في الإكسسوارات، عيوب في الأزرار أو السحاب).',
      c4c: 'يلتزم المصنع بفحص القماش واستبعاد العيوب؛ فإذا زادت العيوب عن 3% يتم إيقاف الإنتاج فوراً وإبلاغ الطرف الأول.',
      c4d: 'يجب فحص الإكسسوارات (الصدأ، قوة التماسك)؛ وفي حال ظهور عيب لاحقاً وارتجاع المنتج من العميل، يتحمل المصنع سعر بيع القطعة بالكامل.',
      c4e: 'يلتزم المصنع بتقديم "خطة إنتاج" وتحديثها أسبوعياً مع الطرف الأول.',
      c5: 'البند الخامس: حماية الموديلات والسرية التجارية',
      c5a: 'لا يجوز للطرف الثاني الاحتفاظ بأي جزء من الموديل أو بيعه في السوق المصري أو العالمي.',
      c5b: 'في حالة ثبوت بيع أي قطعة، يحق للطرف الأول فرض غرامة مالية تعادل "كامل قيمة العقد الإجمالية".',
      c5c: 'يُحظر تماماً إسناد العقد "من الباطن" لمصانع أخرى دون موافقة كتابية؛ وفي حال المخالفة تطبق غرامة 100% من قيمة العقد.',
      c6: 'البند السادس: الشروط المالية وطريقة السداد',
      c6a: 'القيمة الإجمالية لهذا التعاقد هي: [V] جنيهاً مصرياً.',
      c6b: 'يتم سداد الدفعات وفق الجدول الملحق، على أن يُحتجز مبلغ لا يقل عن (25%) من قيمة العقد لا يُصرف إلا بعد:',
      c6b1: 'الفحص النهائي الشامل وصدور تقرير مسئول الجودة.',
      c6b2: 'تسليم كافة المتبقي من الأقمشة والإكسسوارات والعينات الأصلية.',
      c6c: 'السعر يشمل (القص، التشغيل، المكواة، التعبئة).',
      c6d: 'لا يحق للطرف الثاني المطالبة بأي زيادة في الأسعار طوال مدة التعاقد.',
      c7: 'البند السابع: التسليم والجدول الزمني',
      c7a: 'مدة التعاقد [D] يوماً تبدأ من تاريخ إبرام العقد.',
      c7b: 'ميعاد التسليم النهائي للمنتجات هو: [DD] م.',
      c7c: 'يلتزم الطرف الثاني بتوفير قائمة تعبئة (Packing List) تشمل (الموديل، الكود، الكمية، المقاس، اللون) قبل التسليم.',
      c8: 'البند الثامن: غرامات التأخير والمخالفات',
      c8a: 'غرامة التأخير: تُفرض غرامة يومية قدرها (1%) من القيمة الإجمالية للموديل المتأخر، وبحد أقصى 50% من القيمة، دون حاجة لإنذار أو أعذار.',
      c8b: 'أخطاء التعبئة: للطرف الأول الحق في رفض المنتج أو قبوله مع خصم 20% من قيمته في حال مخالفة نسب التعبئة المتفق عليها.',
      c8c: 'منتجات الدرجة الثانية: تُسدد بنسبة 50% فقط من قيمتها، بشرط ألا تتعدى 5% من إجمالي الكمية.',
      c9: 'البند التاسع: إنهاء التعاقد والتعويض الاتفاقي',
      c9t: 'يحق للطرف الأول إنهاء العقد فوراً مع استحقاق تعويض اتفاقي قدره 50% من القيمة الإجمالية للمنتج في حالات: (تأخر التسليم، عدم مطابقة العينات، سوء التعبئة لغالبية المنتجات).',
      c10: 'البند العاشر: المراسلات والموطن القانوني',
      c10t: 'تعتبر العناوين المذكورة في صدر العقد هي الموطن القانوني للمراسلات. كما يعتد بالمراسلات والاعتمادات الرسمية التي تتم عبر (البريد الإلكتروني أو الواتساب الرسمي) كدليل قانوني معتبر بين الطرفين لتسريع وتيرة العمل.',
      signTitle: 'توقيع واعتماد الطرفين:', firstP: 'الطرف الأول (الشركة)', secondP: 'الطرف الثاني (المصنع)', sign: 'التوقيع والختم',
      a1: 'ملحق رقم (1): جدول مواصفات المنتجات والكميات والأسعار',
      a1sub: 'تابع للعقد رقم [NO] بتاريخ [DT]',
      a1note: 'يعتبر هذا الجدول هو المرجع النهائي للكميات والأسعار المتفق عليها بين الطرفين، ولا يجوز تعديله إلا بملحق كتابي إضافي.',
      poH: 'أولاً: تفاصيل أمر التوريد (Purchase Order Details)',
      poHead: ['م', 'كود الموديل', 'وصف المنتج', 'الألوان', 'المقاسات', 'الكمية (قطعة)', 'سعر تصنيع القطعة', 'إجمالي القيمة'],
      poTot: ['إجمالي الكمية', '', '', '', '', '', 'إجمالي العقد', ''],
      payH: 'ثانياً: تفاصيل الدفعات المالية (Payment Terms)',
      payIntro: 'بناءً على البند السادس من العقد الأساسي، يتم توزيع القيمة الإجمالية كالتالي:',
      pay1: 'دفعة مقدمة (اختياري): قدرها [X] ج.م، تُسدد عند توقيع العقد.',
      pay2: 'دفعة بعد الفحص الأول: قدرها [X] ج.م، تُسدد بعد اعتماد عينة ما قبل الإنتاج (PPS).',
      pay3: 'الدفعة النهائية (25% كحد أدنى): قدرها [X] ج.م، لا تُصرف إلا بعد الفحص النهائي التام، واستلام تقرير الجودة، ومرتجع كافة الخامات الزائدة.',
      techH: 'ثالثاً: ملاحظات فنية إضافية',
      tech1: 'سعر القطعة يشمل: القص، التشغيل، المكواة، التعبئة، والشحن للمخازن.',
      tech2: 'منتجات الدرجة الثانية: تُحاسب بنسبة 50% من السعر المذكور أعلاه بشرط ألا تتعدى النسبة المتفق عليها.',
      tech3: 'قائمة التعبئة (Packing List): يلتزم المصنع بتسليم قائمة تفصيلية مطابقة لهذا الجدول عند التوريد.',
      a2: 'ملحق رقم (2): بيان استلام القماش والمستلزمات',
      a2intro: 'نقر نحن "الطرف الثاني - المصنع" بأننا قد استلمنا من "الطرف الأول - الشركة" الخامات والمستلزمات الموضحة أدناه بحالة جيدة، وتعتبر في عهدتنا وتحت مسؤوليتنا الكاملة منذ تاريخ التوقيع.',
      fabH: 'أولاً: جدول تفاصيل الأقمشة والخامات',
      fabHead: ['م', 'نوع القماش', 'اللون / Lot', 'الكمية (متر/كيلو)', 'سعر الوحدة التقديري', 'إجمالي القيمة', 'ملاحظات المعاينة'],
      accH: 'ثانياً: جدول الإكسسوارات والمستلزمات (Accessories)',
      accHead: ['م', 'الصنف (أزرار / سوست / خيوط)', 'اللون / المقاس', 'الكمية المسلمة', 'حالة العينة المعتمدة'],
      declH: 'ثالثاً: الإقرارات الفنية والقانونية',
      d1: 'مسؤولية العهدة: يعتبر الطرف الثاني مسؤولاً مسؤولية كاملة عن القماش بمجرد استلامه، وفي حالة حدوث أي تلف أو هلاك (كلي أو جزئي) يلتزم الطرف الثاني بسداد كامل القيمة الموضحة بالجدول أعلاه.',
      d2: 'فحص العيوب: يلتزم الطرف الثاني بفحص القماش قبل القص؛ وفي حالة وجود عيوب تزيد عن 3%، يجب إيقاف العمل وإبلاغ الطرف الأول فوراً.',
      d3: 'هلاك القص والمرتجعات: يلتزم الطرف الثاني برد كافة الخامات الزائدة (الأقمشة والإكسسوارات) بعد انتهاء الإنتاج، ولا يتم صرف المستحقات النهائية إلا بعد تسليم المرتجع والعينات الأصلية.',
      d4: 'المطابقة: يُقر الطرف الثاني بأن كافة المستلزمات المستلمة تطابق المواصفات المطلوبة للتصنيع ولا يحق له الاعتراض عليها بعد البدء في التشغيل.',
      a3: 'ملحق رقم (3): وثيقة معايير الجودة والرقابة الفنية (Quality Annex)',
      a3intro: 'تعتبر هذه الوثيقة جزءاً أصيلاً من العقد المبرم، ويلتزم الطرف الثاني (المصنع) بتطبيق كافة المعايير المذكورة أدناه لضمان قبول الإنتاج.',
      qH: 'جدول معايير الجودة والجزاءات الفنية',
      qHead: ['م', 'معيار الجودة / المرحلة', 'المتطلبات الفنية الواجبة', 'الإجراء المتبع / الغرامة عند المخالفة'],
      qRows: [
        ['1', 'فحص القماش', 'فحص القماش واستبعاد العيوب حتى نسبة 3% قبل بدء القص.', 'إذا زادت العيوب عن ذلك، يتم إيقاف الإنتاج فوراً وإبلاغ الشركة.'],
        ['2', 'التعاقد من الباطن', 'يُحظر تماماً تنفيذ أي مرحلة إنتاج خارج المصنع دون إذن كتابي.', 'غرامة مالية تصل إلى 100% من قيمة العقد الإجمالية.'],
        ['3', 'اعتماد الألوان', 'تقديم عينة من كل لون كمنتج تام يشمل كافة الإكسسوارات.', 'لا يبدأ الإنتاج إلا بعد الاعتماد الكتابي الصريح.'],
        ['4', 'خطة الإنتاج', 'تقديم جدول زمني للإنتاج وتحديثه أسبوعياً مع الطرف الأول.', 'الالتزام بالخطة شرط أساسي لتفادي غرامات التأخير اليومية.'],
        ['5', 'فحص الإكسسوار', 'التأكد من جودة الأزرار والسوست والبرشام ضد الصدأ والكسر في حالة التوريد من طرف المصنع.', 'في حال ارتجاع منتج من عميل لعيب إكسسوار، يغرم المصنع ثمن البيع كاملاً.'],
        ['6', 'خيوط الحياكة', 'الالتزام بنوع ولون وسمك الخيوط المعتمدة من الجودة.', 'يُحظر التغيير أو التغاضي عن المواصفة دون إذن رسمي.'],
        ['7', 'منتجات الدرجة الثانية', 'يجب ألا تتجاوز منتجات الدرجة الثانية نسبة 5% من إجمالي الكمية.', 'يُسدد فقط 50% من قيمة القطعة ولا تُقبل الزيادة عن النسبة إلا بموافقة.'],
        ['8', 'نسب التعبئة', 'الالتزام بالحصص والمقاسات والألوان المتفق عليها في التعبئة.', 'قبول المنتج المخالف يعطي الحق للشركة في خصم 20% من قيمته.']
      ],
      moreH: 'إقرارات إضافية:',
      m1: 'تغيير المواصفات: لا يجوز اتخاذ أي قرار بتغيير في المنتج أو المواصفات دون موافقة رسمية، وفي حال عدم وضوح أي معلومة يجب الرجوع لإدارة الجودة.',
      m2: 'سرية الموديلات: يُحظر تماماً عرض أو بيع أو تسريب الموديلات في السوق، وفي حال الثبوت يحق للشركة فرض غرامة بقيمة العقد.',
      m3: 'الفحص الميداني: للشركة الحق في فحص المنتج منذ بداية القص وحتى التعبئة النهائية دون أدنى اعتراض من المصنع.',
      egypt: 'ج.م', piece: 'قطعة'
    } : {
      title: 'Ready-made Garment Supply and Manufacturing Agreement (CM System)',
      no: 'Contract number', day: 'On the day of', dated: 'corresponding to', on: '',
      parties: 'This agreement is made between:',
      p1: 'First: the company / brand', rep: 'represented in this agreement by Mr.', cap: 'in his capacity as', md: 'Managing Director', first: '(First party - owner of the trademark)',
      p2: 'Second: the factory', rep2: 'represented in this agreement by Mr.', second: '(Second party - the manufacturer)',
      pre: 'Preamble',
      pre1: 'Whereas the first party owns the designs and the materials and wishes to have them manufactured by the second party, and whereas the second party has the technical experience and the equipment needed to carry out production to the required quality standard, the two parties have agreed as follows:',
      pre2: 'This preamble, the product and size schedules, and the fabric inspection list signed by both parties form an integral part of this agreement and complete all of its clauses.',
      addr: 'Address', phone: 'Phone', email: 'Email',
      c1: 'Clause 1: Subject of the agreement and quantities', c1t: 'The second party shall manufacture and supply the ready-made garments according to the descriptions, quantities and prices set out in the schedule annexed to this agreement.',
      c2: 'Clause 2: Supply of fabric and legal responsibility',
      c2a: 'The first party shall provide the fabric at its own expense and deliver it to the second party within (4) days of the date of this agreement.',
      c2b: 'As soon as the second party receives the fabric it becomes fully responsible for it, including loss, damage or fire.',
      c2c: 'If any damage occurs to the fabric or to the finished product, the second party shall immediately pay the full price of the fabric shown in the attached file.',
      c3: 'Clause 3: Pre-production sample approval (PPS) and start of production',
      c3a: 'The second party shall send initial samples for technical comments to be recorded on them.',
      c3b: 'The second party shall send (3) complete samples (in three different sizes) as a finished product in the agreed specification, colour and trims, for final approval within (7) days of the date of this agreement.',
      c3c: 'The second party may not start cutting the fabric or production except after an explicit "written permission" or in the presence of the first party\'s quality officer.',
      c3d: 'Cutting quantity must stay within 95% - 105%; any shortfall or excess without informing the company is prohibited.',
      c4: 'Clause 4: Quality standards and technical control',
      c4a: 'The second party shall ensure production matches the approved pre-production sample exactly.',
      c4b: 'Finishing defects are prohibited (uncut threads, faded trims, defects in buttons or zips).',
      c4c: 'The factory shall inspect the fabric and reject defective pieces; if defects exceed 3% production stops at once and the first party is informed.',
      c4d: 'Trims must be inspected (rust, holding strength); if a defect appears later and a customer returns the product, the factory bears the full retail price of the piece.',
      c4e: 'The factory shall provide a production plan and update it weekly with the first party.',
      c5: 'Clause 5: Protection of designs and commercial confidentiality',
      c5a: 'The second party may not keep any part of the design or sell it in the Egyptian or the international market.',
      c5b: 'If the sale of any piece is proven, the first party may impose a penalty equal to the full total value of the agreement.',
      c5c: 'Subcontracting the agreement to other factories without written approval is entirely prohibited; a breach carries a penalty of 100% of the agreement value.',
      c6: 'Clause 6: Financial terms and method of payment',
      c6a: 'The total value of this agreement is: [V] Egyptian pounds.',
      c6b: 'Payments are made according to the annexed schedule, and no less than (25%) of the agreement value is withheld and paid only after:',
      c6b1: 'the full final inspection and the issue of the quality officer\'s report;',
      c6b2: 'delivery of all remaining fabric, trims and the original samples.',
      c6c: 'The price includes (cutting, making, pressing, packing).',
      c6d: 'The second party may not claim any increase in prices for the whole term of the agreement.',
      c7: 'Clause 7: Delivery and timetable',
      c7a: 'The term of the agreement is [D] days starting from the date of signing.',
      c7b: 'The final delivery date for the products is: [DD].',
      c7c: 'The second party shall provide a packing list covering (model, code, quantity, size, colour) before delivery.',
      c8: 'Clause 8: Late delivery and other penalties',
      c8a: 'Late delivery: a daily penalty of (1%) of the total value of the late model, up to a maximum of 50% of that value, with no notice or excuse required.',
      c8b: 'Packing errors: the first party may reject the product or accept it with 20% deducted from its value where the agreed packing ratios are not met.',
      c8c: 'Second-grade products: paid at only 50% of their value, provided they do not exceed 5% of the total quantity.',
      c9: 'Clause 9: Termination and agreed compensation',
      c9t: 'The first party may terminate the agreement immediately with agreed compensation of 50% of the total product value in the following cases: (late delivery, samples not matching, poor packing of most of the products).',
      c10: 'Clause 10: Correspondence and legal domicile',
      c10t: 'The addresses stated at the head of this agreement are the legal domicile for correspondence. Correspondence and official approvals made by (email or the official WhatsApp) are also valid legal evidence between the two parties, to speed up the work.',
      signTitle: 'Signed and approved by both parties:', firstP: 'First party (the company)', secondP: 'Second party (the factory)', sign: 'Signature and stamp',
      a1: 'Annex (1): Product specification, quantity and price schedule',
      a1sub: 'Attached to contract no. [NO] dated [DT]',
      a1note: 'This schedule is the final reference for the quantities and prices agreed between the two parties and may not be amended except by a further written annex.',
      poH: 'First: Purchase order details',
      poHead: ['No.', 'Model code', 'Product description', 'Colours', 'Sizes', 'Quantity (pcs)', 'Making price per piece', 'Total value'],
      poTot: ['Total quantity', '', '', '', '', '', 'Total of the agreement', ''],
      payH: 'Second: Payment terms',
      payIntro: 'Based on clause 6 of the main agreement, the total value is distributed as follows:',
      pay1: 'Advance payment (optional): [X] EGP, paid on signing the agreement.',
      pay2: 'Payment after the first inspection: [X] EGP, paid after the pre-production sample (PPS) is approved.',
      pay3: 'Final payment (25% minimum): [X] EGP, paid only after the full final inspection, receipt of the quality report, and the return of all surplus materials.',
      techH: 'Third: Additional technical notes',
      tech1: 'The piece price includes: cutting, making, pressing, packing and transport to the warehouse.',
      tech2: 'Second-grade products: charged at 50% of the price above, provided the agreed ratio is not exceeded.',
      tech3: 'Packing list: the factory shall deliver a detailed list matching this schedule on supply.',
      a2: 'Annex (2): Receipt of fabric and trims',
      a2intro: 'We, the "second party - the factory", acknowledge that we have received from the "first party - the company" the materials and trims described below in good condition, and that they are in our custody and under our full responsibility from the date of signature.',
      fabH: 'First: Fabric and material details',
      fabHead: ['No.', 'Fabric type', 'Colour / Lot', 'Quantity (m/kg)', 'Estimated unit price', 'Total value', 'Inspection notes'],
      accH: 'Second: Trims and accessories',
      accHead: ['No.', 'Item (buttons / zips / thread)', 'Colour / size', 'Quantity delivered', 'Approved sample condition'],
      declH: 'Third: Technical and legal declarations',
      d1: 'Custody: the second party is fully responsible for the fabric as soon as it is received; in the event of any damage or loss (total or partial) the second party shall pay the full value shown in the table above.',
      d2: 'Defect inspection: the second party shall inspect the fabric before cutting; where defects exceed 3%, work must stop and the first party be informed at once.',
      d3: 'Cutting loss and returns: the second party shall return all surplus materials (fabric and trims) after production ends, and the final dues are paid only after the return and the original samples are delivered.',
      d4: 'Conformity: the second party confirms that all materials received match the specification required for manufacturing and may not object to them once work has started.',
      a3: 'Annex (3): Quality standards and technical control (Quality Annex)',
      a3intro: 'This document is an integral part of the agreement, and the second party (the factory) shall apply all the standards below to ensure the production is accepted.',
      qH: 'Quality standards and technical penalties',
      qHead: ['No.', 'Quality standard / stage', 'Technical requirement', 'Action / penalty on breach'],
      qRows: [
        ['1', 'Fabric inspection', 'Inspect the fabric and reject defects up to 3% before cutting starts.', 'If defects exceed that, production stops at once and the company is informed.'],
        ['2', 'Subcontracting', 'Carrying out any production stage outside the factory without written permission is entirely prohibited.', 'A penalty of up to 100% of the total agreement value.'],
        ['3', 'Colour approval', 'Present a sample of every colour as a finished product including all trims.', 'Production starts only after explicit written approval.'],
        ['4', 'Production plan', 'Provide a production timetable and update it weekly with the first party.', 'Following the plan is a condition for avoiding the daily late penalties.'],
        ['5', 'Trim inspection', 'Check the quality of buttons, zips and rivets against rust and breakage where supplied by the factory.', 'If a customer returns a product for a trim defect, the factory pays the full retail price.'],
        ['6', 'Sewing thread', 'Use the thread type, colour and thickness approved by quality.', 'Changing or ignoring the specification without official permission is prohibited.'],
        ['7', 'Second-grade products', 'Second-grade products must not exceed 5% of the total quantity.', 'Only 50% of the piece value is paid and no excess over the ratio is accepted without approval.'],
        ['8', 'Packing ratios', 'Follow the agreed shares, sizes and colours in packing.', 'Accepting a non-conforming product entitles the company to deduct 20% of its value.']
      ],
      moreH: 'Further declarations:',
      m1: 'Changing the specification: no decision to change the product or specification may be taken without official approval, and where any information is unclear the quality department must be consulted.',
      m2: 'Confidentiality of designs: showing, selling or leaking the designs in the market is entirely prohibited, and where proven the company may impose a penalty equal to the value of the agreement.',
      m3: 'Site inspection: the company has the right to inspect the product from the start of cutting to final packing without any objection from the factory.',
      egypt: 'EGP', piece: 'pcs'
    };

    /* the book's own terms (chapter 11, negotiation and contracts). Same keys as the template above, so a
       clause can come from either set; anything the book does not cover stays his template's wording. */
    var BKT = ar ? {
      b4a: 'يلتزم الطرف الثاني بأن يكون الإنتاج مطابقاً تماماً للعينة الذهبية الموقعة من الطرفين (Golden Sample) في اللون والمقاس وجودة الحياكة.',
      b4b: 'أي اختلاف في اللون أو المقاس أو جودة الحياكة يُعاد تصنيعه على حساب الطرف الثاني دون أي مقابل.',
      b4c: 'المواصفة المطلوبة عند هذا السعر: (12) غرزة في البوصة، حياكة نظيفة، والتسليم في الموعد.',
      b6b: 'يُسدد 50% من قيمة العقد دفعة مقدمة عند توقيع العقد، ويُسدد الـ50% الباقي عند التسليم بعد اجتياز الفحص النهائي للجودة.',
      b8a: 'غرامة التأخير: تُفرض غرامة يومية قدرها (1%) من إجمالي قيمة الفاتورة، وبحد أقصى 20% من إجمالي قيمة الفاتورة، دون حاجة لإنذار أو أعذار.',
      b8b: 'إذا تجاوز التأخير 20 يوماً، يحق للطرف الأول إلغاء العقد واسترداد الدفعة المقدمة كاملة.',
      c9t: 'يحق للطرف الأول إنهاء العقد فوراً مع استرداد الدفعة المقدمة كاملة في حالات: (تجاوز التأخير 20 يوماً، عدم مطابقة العينات، سوء التعبئة لغالبية المنتجات).',
      pay1: 'دفعة مقدمة 50%: قدرها [X] ج.م، تُسدد عند توقيع العقد.',
      pay2: 'الدفعة الباقية 50%: قدرها [X] ج.م، تُسدد عند التسليم بعد اجتياز الفحص النهائي للجودة.'
    } : {
      b4a: 'The second party shall ensure the production matches the signed golden sample (Golden Sample) exactly in colour, size and stitching quality.',
      b4b: 'Any deviation in colour, size or stitching quality is remade at the second party\'s own cost, with nothing charged to the first party.',
      b4c: 'The specification required at this price: (12) stitches per inch, clean stitching, and delivery on time.',
      b6b: '50% of the agreement value is paid in advance on signature, and the remaining 50% on delivery after the goods pass the final quality inspection.',
      b8a: 'Late delivery: a daily penalty of (1%) of the total invoice value, capped at 20% of the total invoice value, with no notice or excuse required.',
      b8b: 'If the delay passes 20 days, the first party may cancel the agreement and recover the advance payment in full.',
      c9t: 'The first party may terminate the agreement immediately with the advance payment recovered in full in these cases: (delay past 20 days, samples not matching, poor packing of most of the products).',
      pay1: 'Advance payment, 50%: [X] EGP, paid on signature of the agreement.',
      pay2: 'Remaining 50%: [X] EGP, paid on delivery after the goods pass the final quality inspection.'
    };
    var terms = v.terms === 'template' ? 'template' : 'book';   /* the book's terms are the default */
    var showSrc = v.showSrc !== false;
    function pick(k) { var bk = BKT[k]; return (terms === 'book' && bk) ? { t: bk, s: 'B' } : { t: T[k], s: 'T' }; }
    var TAG = ar ? { B: 'كتاب', T: 'قالب' } : { B: 'Book', T: 'Template' };
    function mk(k) { return pick(k).t; }
    function st(k) { return showSrc ? TAG[pick(k).s] : ''; }

    B.push({ t: 'title', text: T.title });
    B.push({ t: 'sub', text: T.no + ': ' + f(v.no) });
    B.push({ t: 'sub', text: T.day + ' ' + f(v.day) + ' ' + T.dated + ': ' + f(dateEn(v.date) || v.date) });
    B.push({ t: 'h', text: T.parties, size: 10.5 });
    B.push({ t: 'p', text: T.p1 + ': ' + f(v.company), bold: true, gap: 0.4 });
    B.push({ t: 'p', text: T.rep + ' ' + f(v.companyRep) + ' ' + T.cap + ': ' + f(v.companyTitle || T.md), gap: 0.4 });
    B.push({ t: 'p', text: T.first, size: 8.5, colour: [122, 113, 97], gap: 3 });
    B.push({ t: 'p', text: T.p2 + ': ' + f(v.factory), bold: true, gap: 0.4 });
    B.push({ t: 'p', text: T.rep2 + ' ' + f(v.factoryRep) + ' ' + T.cap + ': ' + f(v.factoryTitle), gap: 0.4 });
    B.push({ t: 'p', text: T.second, size: 8.5, colour: [122, 113, 97], gap: 3 });
    var contact = [];
    if (v.companyAddr || v.factoryAddr || v.companyPhone || v.factoryPhone) {
      contact.push([T.addr, f(v.companyAddr)]);
      contact.push([T.phone, f(v.companyPhone)]);
      if (v.factoryAddr || v.factoryPhone) { contact.push([T.addr + ' (' + (ar ? 'المصنع' : 'factory') + ')', f(v.factoryAddr)]); contact.push([T.phone + ' (' + (ar ? 'المصنع' : 'factory') + ')', f(v.factoryPhone)]); }
    }
    if (contact.length) B.push({ t: 'kv', rows: contact });
    if (showSrc) B.push({ t: 'p', size: 8, colour: [122, 113, 97], text: ar
      ? 'بجانب كل بند، في الهامش، كلمة تقول من أين جاء: كتاب = من الكتاب، الفصل الحادي عشر. قالب = من قالبك الذي أرسلته.'
      : 'Beside each clause, in the margin, a word says where it came from: Book = the book, chapter 11. Template = the template you sent.' });

    B.push({ t: 'h', text: T.pre, size: 10.5 });
    B.push({ t: 'p', text: T.pre1 });
    B.push({ t: 'bullet', text: T.pre2 });

    var H = function (k) { B.push({ t: 'h', text: mk(k), srcTxt: st(k) }); };
    var P_ = function (k) { B.push({ t: 'p', text: mk(k), srcTxt: st(k) }); };
    var nums = function (keys) { keys.forEach(function (k, i) { B.push({ t: 'num', n: i + 1, text: mk(k), srcTxt: st(k) }); }); };
    var bul = function (k) { B.push({ t: 'bullet', text: mk(k), srcTxt: st(k) }); };
    H('c1'); P_('c1t');
    H('c2'); nums(['c2a', 'c2b', 'c2c']);
    H('c3'); nums(['c3a', 'c3b', 'c3c', 'c3d']);
    H('c4');
    nums(terms === 'book' ? ['b4a', 'b4b', 'b4c', 'c4b', 'c4c', 'c4d', 'c4e'] : ['c4a', 'c4b', 'c4c', 'c4d', 'c4e']);
    H('c5'); nums(['c5a', 'c5b', 'c5c']);
    H('c6');
    B.push({ t: 'num', n: 1, text: mk('c6a').replace('[V]', f(money(v.value) || v.value)), srcTxt: st('c6a') });
    if (terms === 'book') {
      B.push({ t: 'num', n: 2, text: mk('b6b'), srcTxt: st('b6b') });
      B.push({ t: 'num', n: 3, text: mk('c6c'), srcTxt: st('c6c') });
      B.push({ t: 'num', n: 4, text: mk('c6d'), srcTxt: st('c6d') });
    } else {
      B.push({ t: 'num', n: 2, text: mk('c6b'), srcTxt: st('c6b') });
      bul('c6b1'); bul('c6b2');
      B.push({ t: 'num', n: 3, text: mk('c6c'), srcTxt: st('c6c') });
      B.push({ t: 'num', n: 4, text: mk('c6d'), srcTxt: st('c6d') });
    }
    H('c7');
    B.push({ t: 'num', n: 1, text: mk('c7a').replace('[D]', f(v.days)), srcTxt: st('c7a') });
    B.push({ t: 'num', n: 2, text: mk('c7b').replace('[DD]', f(dateEn(v.deliveryDate) || v.deliveryDate)), srcTxt: st('c7b') });
    B.push({ t: 'num', n: 3, text: mk('c7c'), srcTxt: st('c7c') });
    H('c8');
    nums(terms === 'book' ? ['b8a', 'b8b', 'c8b', 'c8c'] : ['c8a', 'c8b', 'c8c']);
    /* the closing clauses and the signature travel together: a signature alone on a page is worse than a
       shorter page before it */
    B.push({ t: 'fit', h: 80 });
    H('c9'); P_('c9t');
    H('c10'); P_('c10t');

    B.push({ t: 'space', h: 3 });
    B.push({ t: 'sig', signLabel: T.sign, parties: [
      { role: T.firstP + (v.company ? ' - ' + v.company : ''), name: v.companyRep || '', by: v.companyTitle || '' },
      { role: T.secondP + (v.factory ? ' - ' + v.factory : ''), name: v.factoryRep || '', by: v.factoryTitle || '' }
    ] });

    if (v.annexes !== false) {
      /* annex 1 */
      B.push({ t: 'pagebreak' });
      B.push({ t: 'title', text: T.a1, size: 13 });
      B.push({ t: 'sub', text: T.a1sub.replace('[NO]', f(v.no)).replace('[DT]', f(dateEn(v.date) || v.date)) });
      B.push({ t: 'p', text: T.a1note, size: 9 });
      B.push({ t: 'h', text: T.poH, size: 10.5 });
      var poBody = (poRows.length ? poRows : [{}, {}, {}]).map(function (r, i) {
        return [String(i + 1), r.code || '', r.desc || '', r.colors || '', r.sizes || '', r.qty ? money(r.qty) : '', r.price ? money(r.price) : '', (Number(r.qty) && Number(r.price)) ? money(Number(r.qty) * Number(r.price)) : ''];
      });
      B.push({ t: 'table', head: T.poHead, rows: poBody, widths: [9, 21, 34, 19, 26, 17, 21, 22], size: 7.5,
        foot: [{ v: T.poTot[0] + ': ' + (poQty ? money(poQty) + ' ' + T.piece : '-'), span: 5 }, { v: T.poTot[6] + ': ' + (poTotal ? money(poTotal) + ' ' + T.egypt : '-'), span: 3 }] });
      B.push({ t: 'h', text: T.payH, size: 10.5 });
      B.push({ t: 'p', text: T.payIntro, size: 9 });
      (terms === 'book' ? ['pay1', 'pay2'] : ['pay1', 'pay2', 'pay3']).forEach(function (k, i) {
        var val = [v.pay1, v.pay2, v.pay3][i];
        B.push({ t: 'num', n: i + 1, size: 9.5, text: mk(k).replace('[X]', f(money(val) || val)), srcTxt: st(k) });
      });
      B.push({ t: 'h', text: T.techH, size: 10.5 });
      [T.tech1, T.tech2, T.tech3].forEach(function (x) { B.push({ t: 'bullet', text: x, size: 9.5 }); });
      B.push({ t: 'space', h: 4 });
      B.push({ t: 'sig', signLabel: T.sign, parties: [
        { role: T.firstP + (v.company ? ' - ' + v.company : ''), name: v.companyRep || '', by: v.companyTitle || '' },
        { role: T.secondP + (v.factory ? ' - ' + v.factory : ''), name: v.factoryRep || '', by: v.factoryTitle || '' }
      ] });

      /* annex 2 */
      B.push({ t: 'pagebreak' });
      B.push({ t: 'title', text: T.a2, size: 13 });
      B.push({ t: 'sub', text: T.a1sub.replace('[NO]', f(v.no)).replace('[DT]', f(dateEn(v.date) || v.date)) });
      B.push({ t: 'p', text: T.a2intro, size: 9 });
      B.push({ t: 'h', text: T.fabH, size: 10.5 });
      var fabBody = (fabRows.length ? fabRows : [{}, {}, {}]).map(function (r, i) {
        var tot = (Number(r.qty) && Number(r.unit)) ? Number(r.qty) * Number(r.unit) : '';
        return [String(i + 1), r.kind || '', r.color || '', r.qty ? money(r.qty) : '', r.unit ? money(r.unit) : '', tot ? money(tot) : '', r.notes || ''];
      });
      B.push({ t: 'table', head: T.fabHead, rows: fabBody, widths: [10, 30, 26, 24, 24, 24, 30], size: 7.5 });
      B.push({ t: 'h', text: T.accH, size: 10.5 });
      var accBody = (accRows.length ? accRows : [{}, {}, {}]).map(function (r, i) {
        return [String(i + 1), r.item || '', r.color || '', r.qty ? money(r.qty) : '', r.state || ''];
      });
      B.push({ t: 'table', head: T.accHead, rows: accBody, widths: [10, 44, 34, 34, 46], size: 7.5 });
      B.push({ t: 'h', text: T.declH, size: 10.5 });
      [T.d1, T.d2, T.d3, T.d4].forEach(function (x) { B.push({ t: 'bullet', text: x, size: 9 }); });
      B.push({ t: 'space', h: 4 });
      B.push({ t: 'sig', signLabel: T.sign, parties: [
        { role: ar ? 'الطرف الأول (المستلم)' : 'First party (receiving)', name: v.companyRep || '', by: '' },
        { role: ar ? 'الطرف الثاني (ختم وتوقيع المصنع)' : 'Second party (factory stamp and signature)', name: v.factoryRep || '', by: '' }
      ] });

      /* annex 3 */
      B.push({ t: 'pagebreak' });
      B.push({ t: 'title', text: T.a3, size: 13 });
      B.push({ t: 'sub', text: T.a1sub.replace('[NO]', f(v.no)).replace('[DT]', f(dateEn(v.date) || v.date)) });
      B.push({ t: 'p', text: T.a3intro, size: 9 });
      B.push({ t: 'h', text: T.qH, size: 10.5 });
      B.push({ t: 'table', head: T.qHead, rows: T.qRows, widths: [10, 34, 68, 56], size: 7.5 });
      B.push({ t: 'h', text: T.moreH, size: 10.5 });
      [T.m1, T.m2, T.m3].forEach(function (x) { B.push({ t: 'bullet', text: x, size: 9 }); });
      B.push({ t: 'space', h: 4 });
      B.push({ t: 'sig', signLabel: T.sign, parties: [
        { role: T.firstP + (v.company ? ' - ' + v.company : ''), name: v.companyRep || '', by: v.companyTitle || '' },
        { role: T.secondP + (v.factory ? ' - ' + v.factory : ''), name: v.factoryRep || '', by: v.factoryTitle || '' }
      ] });
    }
    return B;
  }
  window.TGDocs._contract = contractBlocks;
})();

/* ================= invoice ================= */
(function () {
  function f(v) { v = (v == null ? '' : String(v)).trim(); return v || '..........................'; }
  function num(n) { n = Number(String(n).replace(/[^\d.-]/g, '')); return isFinite(n) ? n : 0; }
  function money(n) { return num(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function dateEn(iso) { if (!iso) return ''; var p = String(iso).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }

  window.TGDocs._invoice = function (v, lang) {
    var ar = lang === 'ar', B = [];
    var items = (v.items || []).filter(function (r) { return r && (r.desc || r.qty || r.unit); });
    var sub = items.reduce(function (s, r) { return s + num(r.qty) * num(r.unit); }, 0);
    var disc = num(v.discount), taxPct = num(v.tax), taxable = Math.max(sub - disc, 0), tax = taxable * taxPct / 100, total = taxable + tax;
    var T = ar ? {
      title: 'فاتورة', no: 'رقم الفاتورة', date: 'التاريخ', due: 'تاريخ الاستحقاق',
      bill: 'إلى', name: 'الاسم', addr: 'العنوان', phone: 'الهاتف', mail: 'البريد الإلكتروني',
      h: ['م', 'الوصف', 'الكمية', 'سعر الوحدة', 'الإجمالي'],
      sub: 'الإجمالي قبل الخصم', disc: 'الخصم', tax: 'الضريبة', total: 'الإجمالي المستحق',
      notes: 'ملاحظات', terms: 'شروط الدفع', thanks: 'شكراً لتعاملكم مع TELEGANT.',
      cur: 'ج.م', blank: '..........................'
    } : {
      title: 'INVOICE', no: 'Invoice number', date: 'Date', due: 'Due date',
      bill: 'Bill to', name: 'Name', addr: 'Address', phone: 'Phone', mail: 'Email',
      h: ['No.', 'Description', 'Qty', 'Unit price', 'Amount'],
      sub: 'Subtotal', disc: 'Discount', tax: 'Tax', total: 'Total due',
      notes: 'Notes', terms: 'Payment terms', thanks: 'Thank you for working with TELEGANT.',
      cur: 'EGP', blank: '..........................'
    };
    B.push({ t: 'title', text: T.title });
    B.push({ t: 'sub', text: T.no + ': ' + f(v.no) + '   |   ' + T.date + ': ' + f(dateEn(v.date) || v.date) + (v.due ? '   |   ' + T.due + ': ' + dateEn(v.due) : '') });
    B.push({ t: 'h', text: T.bill, size: 10.5 });
    var rows = [[T.name, f(v.toName)]];
    if (v.toAddr) rows.push([T.addr, v.toAddr]);
    if (v.toPhone) rows.push([T.phone, v.toPhone]);
    if (v.toEmail) rows.push([T.mail, v.toEmail]);
    B.push({ t: 'kv', rows: rows });
    var body = (items.length ? items : [{}, {}, {}]).map(function (r, i) {
      return [String(i + 1), r.desc || '', r.qty ? money(r.qty) : '', r.unit ? money(r.unit) + ' ' + T.cur : '', (num(r.qty) && num(r.unit)) ? money(num(r.qty) * num(r.unit)) + ' ' + T.cur : ''];
    });
    B.push({ t: 'table', head: T.h, rows: body, widths: [12, 82, 20, 30, 34], size: 9 });
    var tot = [[T.sub, money(sub) + ' ' + T.cur]];
    if (disc) tot.push([T.disc, '- ' + money(disc) + ' ' + T.cur]);
    if (taxPct) tot.push([T.tax + ' (' + money(taxPct) + '%)', money(tax) + ' ' + T.cur]);
    tot.push([T.total, money(total) + ' ' + T.cur]);
    B.push({ t: 'table', head: [], rows: tot, widths: [130, 48], size: 9.5 });
    if (v.notes) { B.push({ t: 'h', text: T.notes, size: 10 }); B.push({ t: 'p', text: v.notes, size: 9.5 }); }
    if (v.terms) { B.push({ t: 'h', text: T.terms, size: 10 }); B.push({ t: 'p', text: v.terms, size: 9.5 }); }
    B.push({ t: 'space', h: 4 });
    B.push({ t: 'note', text: T.thanks });
    return B;
  };

  /* ================= any other document ================= */
  window.TGDocs._custom = function (v, lang) {
    var ar = lang === 'ar', B = [];
    var T = ar ? { to: 'إلى', date: 'التاريخ', sign: 'التوقيع', name: 'الاسم', role: 'الصفة' }
               : { to: 'To', date: 'Date', sign: 'Signature', name: 'Name', role: 'Title' };
    B.push({ t: 'title', text: v.title || (ar ? 'مستند' : 'Document') });
    var meta = [];
    if (v.to) meta.push([T.to, v.to]);
    if (v.date) meta.push([T.date, dateEn(v.date)]);
    if (v.ref) meta.push([ar ? 'المرجع' : 'Reference', v.ref]);
    if (meta.length) B.push({ t: 'kv', rows: meta });
    String(v.body || '').split(/\n{2,}/).forEach(function (para) {
      var t = para.trim(); if (!t) return;
      if (/^#\s/.test(t)) B.push({ t: 'h', text: t.replace(/^#\s*/, '') });
      else if (/^[-*]\s/.test(t)) t.split('\n').forEach(function (l) { B.push({ t: 'bullet', text: l.replace(/^[-*]\s*/, '') }); });
      else B.push({ t: 'p', text: t.replace(/\n/g, ' ') });
    });
    var its = (v.items || []).filter(function (r) { return r && (r.desc || r.qty || r.price); });
    if (its.length) {
      var rowsI = its.map(function (r, i) {
        var amt = (Number(r.qty) || 0) * (Number(r.price) || 0);
        return [String(i + 1), r.desc || '', r.qty ? money(r.qty) : '', r.price ? money(r.price) : '', amt ? money(amt) : ''];
      });
      var totI = its.reduce(function (s2, r) { return s2 + (Number(r.qty) || 0) * (Number(r.price) || 0); }, 0);
      /* keep room at the bottom of the last table page for the closing line and the signature,
         so they never land alone on a page of their own */
      var reserve = (v.closing ? 14 : 0) + (v.sig !== false ? 50 : 0);
      /* if the table, the closing and the signature cannot all fit on this page, start the table on a
         fresh page: better a shorter first page than a signature alone at the top of the next one */
      B.push({ t: 'fit', h: its.length * 7 + 16 + reserve });
      B.push({ t: 'table', head: ar ? ['م', 'البيان', 'الكمية', 'سعر الوحدة', 'الإجمالي'] : ['No', 'Description', 'Qty', 'Unit price', 'Amount'],
        rows: rowsI, widths: [12, 92, 18, 28, 28], size: 9, reserve: reserve,
        foot: [{ v: ar ? 'الإجمالي' : 'Total', span: 4 }, { v: money(totI) }] });
      B.push({ t: 'space', h: 2 });
    }
    if (v.closing) B.push({ t: 'p', text: v.closing });
    if (v.sig !== false) {
      B.push({ t: 'space', h: 8 });
      B.push({ t: 'sig', signLabel: T.sign, parties: [{ role: v.signRole || (ar ? 'الطرف الأول' : 'First party'), name: v.signName || '', by: v.signTitle || '' }] });
    }
    return B;
  };
})();

/* ================= the admin tab ================= */
(function () {
  /* the tab's copy is built here, so it asks the admin which language it is in. It has to live in
     THIS function: a helper declared in the file's first block is not in scope here, which is what
     made every render throw and left the tab on the previous screen. */
  function arUI(en, ar) { try { return ((document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('ar') === 0 || localStorage.getItem('tg_adm_lang') === 'ar') ? ar : en; } catch (e) { return en; } }
  var D = window.TGDocs;
  var S = { type: 'contract', lang: 'ar' };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = 'tg_docs_';
  function saved(type) { try { return JSON.parse(localStorage.getItem(LS + type) || '{}') || {}; } catch (e) { return {}; } }
  function keep(type, data) { try { localStorage.setItem(LS + type, JSON.stringify(data)); } catch (e) {} }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  function inp(k, label, type, ph, val, extra) {
    return '<label style="display:block;margin:0 0 8px"><span style="display:block;font-size:12px;color:#7a7161;margin:0 0 3px">' + esc(label) + '</span>' +
      '<input data-k="' + esc(k) + '" type="' + (type || 'text') + '" placeholder="' + esc(ph || '') + '" value="' + esc(val || '') + '"' + (extra || '') +
      ' style="width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:transparent;color:inherit;font:inherit"></label>';
  }
  function row(cells) { return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px">' + cells.join('') + '</div>'; }
  function sec(title, body, open) { return '<details' + (open ? ' open' : '') + ' style="border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 10px"><summary style="cursor:pointer;font-weight:600">' + esc(title) + '</summary><div style="padding:10px 0 0">' + body + '</div></details>'; }

  function contractForm(v) {
    var po = v.po || [{}, {}, {}], fab = v.fabric || [{}, {}, {}], acc = v.acc || [{}, {}, {}];
    var h = '';
    h += sec('The contract', row([inp('no', 'Contract number', 'text', 'CM-2026-001', v.no), inp('date', 'Date', 'date', '', v.date || today())]) +
      row([inp('value', 'Total value (EGP)', 'text', '150000', v.value), inp('days', 'Term (days)', 'text', '30', v.days), inp('deliveryDate', 'Final delivery date', 'date', '', v.deliveryDate)]), true);
    h += sec('Which terms go in the contract',
      '<label style="display:block;margin:0 0 8px"><span style="display:block;font-size:12px;color:#7a7161;margin:0 0 3px">Set of terms</span>' +
      '<select data-k="terms" style="width:100%;box-sizing:border-box;padding:9px;border-radius:8px;border:1px solid var(--line);background:transparent;color:inherit;font:inherit">' +
      [['book', "The book's terms (chapter 11) - the default"], ['template', 'His template, word for word']].map(function (o) {
        return '<option value="' + o[0] + '"' + ((v.terms || 'book') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
      '</select></label>' +
      '<label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" data-k="showSrc" ' + (v.showSrc === false ? '' : 'checked') + ' style="width:auto;margin-top:3px"> <span>Mark which source each clause came from, so you can see what the book changed. Turn it off before sending the contract out.</span></label>', true);
    h += sec('First party - TELEGANT (the brand)',
      row([inp('company', 'Company', 'text', 'TELEGANT', v.company || 'TELEGANT'), inp('companyRep', 'Represented by', 'text', 'Mahmoud Yahya', v.companyRep)]) +
      row([inp('companyTitle', 'Capacity', 'text', 'Managing Director', v.companyTitle || 'Managing Director'), inp('companyPhone', 'Phone', 'text', '', v.companyPhone)]) +
      row([inp('companyAddr', 'Address', 'text', '', v.companyAddr), inp('companyEmail', 'Email', 'text', '', v.companyEmail)]));
    h += sec('Second party - the factory',
      row([inp('factory', 'Factory name', 'text', '', v.factory), inp('factoryRep', 'Represented by', 'text', '', v.factoryRep)]) +
      row([inp('factoryTitle', 'Capacity', 'text', '', v.factoryTitle), inp('factoryPhone', 'Phone', 'text', '', v.factoryPhone)]) +
      row([inp('factoryAddr', 'Address', 'text', '', v.factoryAddr), inp('factoryEmail', 'Email', 'text', '', v.factoryEmail)]));
    h += sec('Payments (annex 1)',
      row([inp('pay1', 'Advance (EGP)', 'text', '', v.pay1), inp('pay2', 'After first inspection (EGP)', 'text', '', v.pay2), inp('pay3', 'Final, 25% or more (EGP)', 'text', '', v.pay3)]));
    var poH = po.map(function (r, i) {
      return '<div style="border-top:1px dashed var(--line);padding-top:8px;margin-top:8px"><b style="font-size:12px">Item ' + (i + 1) + '</b>' +
        row([inp('po.' + i + '.code', 'Model code', 'text', '', r.code), inp('po.' + i + '.desc', 'Description', 'text', '', r.desc), inp('po.' + i + '.colors', 'Colours', 'text', '', r.colors)]) +
        row([inp('po.' + i + '.sizes', 'Sizes', 'text', 'S,M,L,XL,XXL,XXXL', r.sizes), inp('po.' + i + '.qty', 'Quantity', 'text', '', r.qty), inp('po.' + i + '.price', 'Making price per piece', 'text', '', r.price)]) + '</div>';
    }).join('');
    h += sec('Order lines (annex 1, up to 3)', poH);
    var fabH = fab.map(function (r, i) {
      return '<div style="border-top:1px dashed var(--line);padding-top:8px;margin-top:8px"><b style="font-size:12px">Fabric ' + (i + 1) + '</b>' +
        row([inp('fabric.' + i + '.kind', 'Fabric type', 'text', '', r.kind), inp('fabric.' + i + '.color', 'Colour / Lot', 'text', '', r.color), inp('fabric.' + i + '.qty', 'Quantity (m/kg)', 'text', '', r.qty)]) +
        row([inp('fabric.' + i + '.unit', 'Unit price', 'text', '', r.unit), inp('fabric.' + i + '.notes', 'Inspection notes', 'text', '', r.notes)]) + '</div>';
    }).join('');
    h += sec('Fabric received (annex 2, up to 3)', fabH);
    var accH = acc.map(function (r, i) {
      return '<div style="border-top:1px dashed var(--line);padding-top:8px;margin-top:8px"><b style="font-size:12px">Trim ' + (i + 1) + '</b>' +
        row([inp('acc.' + i + '.item', 'Item (buttons / zips / thread)', 'text', '', r.item), inp('acc.' + i + '.color', 'Colour / size', 'text', '', r.color), inp('acc.' + i + '.qty', 'Quantity', 'text', '', r.qty), inp('acc.' + i + '.state', 'Sample condition', 'text', '', r.state)]) + '</div>';
    }).join('');
    h += sec('Trims (annex 2, up to 3)', accH);
    h += '<label style="display:flex;gap:8px;align-items:center;margin:4px 0 10px"><input type="checkbox" data-k="annexes" ' + (v.annexes === false ? '' : 'checked') + ' style="width:auto"> <span>Include the three annexes (specification, fabric receipt, quality)</span></label>';
    return h;
  }

  function invoiceForm(v) {
    var it = v.items || [{}, {}, {}];
    var h = sec('The invoice', row([inp('no', 'Invoice number', 'text', 'INV-2026-001', v.no), inp('date', 'Date', 'date', '', v.date || today()), inp('due', 'Due date', 'date', '', v.due)]), true);
    h += sec('Bill to', row([inp('toName', 'Name', 'text', '', v.toName)]) + row([inp('toAddr', 'Address', 'text', '', v.toAddr), inp('toPhone', 'Phone', 'text', '', v.toPhone), inp('toEmail', 'Email', 'text', '', v.toEmail)]), true);
    h += sec('Items', it.map(function (r, i) {
      return '<div style="border-top:1px dashed var(--line);padding-top:8px;margin-top:8px"><b style="font-size:12px">Item ' + (i + 1) + '</b>' +
        row([inp('items.' + i + '.desc', 'Description', 'text', '', r.desc), inp('items.' + i + '.qty', 'Qty', 'text', '', r.qty), inp('items.' + i + '.unit', 'Unit price', 'text', '', r.unit)]) + '</div>';
    }).join(''), true);
    h += sec('Totals and notes', row([inp('discount', 'Discount (EGP)', 'text', '', v.discount), inp('tax', 'Tax %', 'text', '0', v.tax)]) +
      inp('notes', 'Notes', 'text', '', v.notes) + inp('terms', 'Payment terms', 'text', '', v.terms));
    return h;
  }

  function customForm(v) {
    var h = sec('The document', row([inp('title', 'Title', 'text', 'Letter / agreement / statement', v.title), inp('date', 'Date', 'date', '', v.date || today()), inp('ref', 'Reference', 'text', '', v.ref)]) +
      inp('to', 'To (name or company)', 'text', '', v.to), true);
    h += sec('Body', '<label style="display:block"><span style="display:block;font-size:12px;color:#7a7161;margin:0 0 3px">Text. A blank line starts a new paragraph, "# " makes a heading, "- " makes a bullet.</span>' +
      '<textarea data-k="body" rows="8" style="width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:transparent;color:inherit;font:inherit">' + esc(v.body || '') + '</textarea></label>', true);
    var it = v.items || [];
    h += sec('Item lines (optional)',
      (it.length ? it.map(function (r, i) {
        return '<div style="border-top:1px dashed var(--line);padding-top:8px;margin-top:8px"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:12px">Line ' + (i + 1) + '</b>' +
          '<button type="button" class="b" data-del="' + i + '" style="padding:4px 10px">Remove</button></div>' +
          row([inp('items.' + i + '.desc', 'Description', 'text', '', r.desc), inp('items.' + i + '.qty', 'Quantity', 'text', '', r.qty), inp('items.' + i + '.price', 'Unit price', 'text', '', r.price)]) + '</div>';
      }).join('') : '<p style="margin:0"><small>No lines yet.</small></p>') +
      '<p style="margin:10px 0 0"><button type="button" class="b" id="dcAddItem">+ Add a line</button></p>');
    h += sec('Closing', '<label style="display:block"><span style="display:block;font-size:12px;color:#7a7161;margin:0 0 3px">A closing line or paragraph, printed after the body.</span>' +
      '<textarea data-k="closing" rows="3" style="width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:transparent;color:inherit;font:inherit">' + esc(v.closing || '') + '</textarea></label>');
    h += sec('Signature', row([inp('signName', 'Name', 'text', '', v.signName), inp('signTitle', 'Title', 'text', '', v.signTitle), inp('signRole', 'Block label', 'text', '', v.signRole)]) +
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" data-k="sig" ' + (v.sig === false ? '' : 'checked') + ' style="width:auto"> <span>Show the signature block</span></label>');
    return h;
  }

  function collect() {
    var out = {}, nodes = document.querySelectorAll('#dcForm [data-k]');
    Array.prototype.forEach.call(nodes, function (n) {
      var k = n.getAttribute('data-k'), v = n.type === 'checkbox' ? n.checked : n.value;
      var m = k.split('.'); if (m.length === 1) out[k] = v;
      else { out[m[0]] = out[m[0]] || []; var i = +m[1]; out[m[0]][i] = out[m[0]][i] || {}; out[m[0]][i][m[2]] = v; }
    });
    return out;
  }

  function formHtml(given) {
    var v = given || saved(S.type);
    if (S.type === 'contract') return contractForm(v);
    if (S.type === 'invoice') return invoiceForm(v);
    return customForm(v);
  }

  function render() {
    var h = '<div class="card"><h3>Documents</h3>' +
      '<p><small>Build a PDF with the TELEGANT logo on it, in Arabic or English: the manufacturing contract, an invoice, or any other document. Everything is made in this browser and nothing is uploaded. The details are kept on this device, so the next one takes a moment instead of typing.</small></p>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
      '<label style="min-width:0"><span style="display:block;font-size:12px;color:#7a7161;margin:0 0 3px">Document</span><select id="dcType" style="width:100%;box-sizing:border-box;padding:9px;border-radius:8px;border:1px solid var(--line);background:transparent;color:inherit;font:inherit">' +
      ['contract:Manufacturing contract (CM)', 'invoice:Invoice', 'custom:Any other document', 'golden:Golden sample sign-off'].map(function (o) { var p = o.split(':');
        return '<option value="' + p[0] + '"' + (S.type === p[0] ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select></label>' +
      '<label style="min-width:0"><span style="display:block;font-size:12px;color:#7a7161;margin:0 0 3px">Language</span><select id="dcLang" style="width:100%;box-sizing:border-box;padding:9px;border-radius:8px;border:1px solid var(--line);background:transparent;color:inherit;font:inherit">' +
      [['ar', 'العربية'], ['en', 'English']].map(function (o) { return '<option value="' + o[0] + '"' + (S.lang === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0 0">' +
      '<button class="b p" id="dcGo" style="padding:12px 16px;grid-column:1/-1">Download the PDF</button>' +
      '<button class="b" id="dcSave" style="padding:10px">Save the details</button>' +
      '<button class="b" id="dcClear" style="padding:10px">Clear</button></div>' +
      '<p id="dcMsg" style="margin:10px 0 0;font-size:12.5px"></p></div>' +
      logoCard() +
      (S.type === 'golden'
        ? '<div class="card" id="dcForm">' + goldenCard() + '</div>'
        : '<div class="card" id="dcForm">' + formHtml() + '</div>');
    setTimeout(wire, 0);
    return h;
  }

  /* Golden sample sign-offs: a document exists only once the check was completed, approved or rejected. */
  function goldenCard() {
    return '<h3>Golden sample sign-off</h3>' +
      '<p><small>A sample still under inspection has no document here. The moment you complete the check on Factory and receiving, approved or rejected, its signed sheet appears in this list with the measurements, the tolerances and what was agreed, ready to send to the factory in Arabic or English, as a PDF or an Excel sheet, with the TELEGANT logo.</small></p>' +
      '<div id="dcGolden"><small>Reading the sign-offs…</small></div>';
  }

  async function goldenList() {
    var box = document.getElementById('dcGolden');
    if (!box || !window.TGFactory || !TGFactory.pdfData) return;
    var d;
    try { d = await TGFactory.pdfData(); } catch (e) { box.innerHTML = '<small>' + (e && e.message ? e.message : 'Could not read the sign-offs.') + '</small>'; return; }
    var done = (d.F.samples || []).filter(function (x) { return x.status === 'approved' || x.status === 'refused'; });
    if (!done.length) { box.innerHTML = '<small>No completed sign-off yet. Fill the sample on Factory and receiving and complete the check; the sheet will appear here.</small>'; return; }
    box.innerHTML = '<table><tr><th>Factory</th><th>Date</th><th>Rev</th><th>Result</th><th>Download</th></tr>' +
      done.slice().reverse().map(function (x) {
        var fac = ((d.F.factories || []).filter(function (f) { return String(f.id) === String(x.factory); })[0] || {}).name || '-';
        var res = x.status === 'approved' ? 'Approved' : (x.decision === 'reject' ? 'Rejected' : 'Sent back with comments');
        var dt = String(x.date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return '<tr><td>' + fac + '</td><td>' + (dt ? dt[3] + '/' + dt[2] + '/' + dt[1] : (x.date || '-')) + '</td><td>' + (x.rev || '-') + '</td><td>' + res + '</td>' +
          '<td><button class="b" data-gsdoc="' + x.id + '|en|pdf">PDF EN</button> <button class="b" data-gsdoc="' + x.id + '|ar|pdf">PDF AR</button> ' +
          '<button class="b" data-gsdoc="' + x.id + '|en|xlsx">Excel EN</button> <button class="b" data-gsdoc="' + x.id + '|ar|xlsx">Excel AR</button></td></tr>';
      }).join('') + '</table>';
  }

  function msg(t, bad) { var m = document.getElementById('dcMsg'); if (m) { m.textContent = t || ''; m.style.color = bad ? '#c0392b' : '#2e7d32'; } }

  async function generate() {
    if (S.type === 'golden') { msg('Each completed sign-off has its own PDF and Excel buttons in the list above.'); return; }
    var v = collect(), btn = document.getElementById('dcGo');
    keep(S.type, v);
    btn.disabled = true; btn.textContent = 'Building…'; msg('Building the PDF…');
    try {
      var blocks = S.type === 'contract' ? D._contract(v, S.lang) : S.type === 'invoice' ? D._invoice(v, S.lang) : D._custom(v, S.lang);
      var name = S.type === 'contract' ? 'telegant-manufacturing-contract' : S.type === 'invoice' ? 'telegant-invoice' : 'telegant-document';
      var ref = (v.no || v.title || '').toString().replace(/[^\w\u0600-\u06FF-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
      var doc = await D.build({ lang: S.lang, blocks: blocks, title: name, fileLabel: 'TELEGANT' });
      doc.save(name + (ref ? '-' + ref : '') + '-' + S.lang + '.pdf');
      msg('Done. The PDF is in your downloads.');
    } catch (e) {
      msg(e && e.message ? e.message : 'Could not build the PDF. Check the internet connection and try again.', true);
    }
    btn.disabled = false; btn.textContent = 'Download the PDF';
  }


  /* ================= the TELEGANT logo on any PDF =================
     He drops a PDF, picks a corner and a size, sees it on the page before anything is written,
     and downloads a copy. The logo is drawn on top of the page as a picture: the text, the tables
     and the number of pages are not touched, and the file he gave is never changed. */
  var PST = { bytes: null, name: '', corner: 'tr', size: 'm', cover: true, base: null, pages: 0, lib: null, pj: null };
  var PLIB = 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js';
  var PJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PWK = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  function pLoad(src) { return new Promise(function (res, rej) { var s2 = document.createElement('script'); s2.src = src; s2.onload = res; s2.onerror = function () { rej(new Error('Could not load the PDF tools. Check the internet connection and try again.')); }; document.head.appendChild(s2); }); }
  function pdfLib() { return PST.lib || (PST.lib = pLoad(PLIB).then(function () { return window.PDFLib; })); }
  function pdfJs() { return PST.pj || (PST.pj = pLoad(PJS).then(function () { var L2 = window.pdfjsLib; if (L2) L2.GlobalWorkerOptions.workerSrc = PWK; return L2; })); }
  function pMsg(t, bad) { var e = document.getElementById('dcStampMsg'); if (e) { e.textContent = t || ''; e.style.color = bad ? '#a12622' : ''; } }
  function logoCard() {
    return '<div class="card" id="dcStamp"><h3>' + arUI('Put the TELEGANT logo on any PDF', 'حط لوجو TELEGANT على أي PDF') + '</h3>' +
      '<p><small>' + arUI('Drop a PDF, choose a corner, look at it, then download. The logo goes on top of the page: the words, the tables and the number of pages stay exactly as they are, and the file you drop is never changed.', 'اختار ملف PDF، واختار الركن، وشوف اللوجو على الصفحة قبل التحميل، وبعدين نزّل. اللوجو بيروح فوق الصفحة: الكلام والجداول وعدد الصفحات بيفضلوا زي ما هما، والملف اللي بتنزله مش بيتغير.') + '</small></p>' +
      '<label class="b" style="display:inline-block;padding:10px 14px;cursor:pointer">Choose a PDF<input id="dcStampFile" type="file" accept="application/pdf,.pdf" hidden></label>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:10px 0 0">' +
      '<label style="min-width:0"><span style="display:block;font-size:12px;color:#7a7161;margin:0 0 3px">Corner</span><select id="dcStampCorner" style="width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:transparent;color:inherit;font:inherit">' +
      [['tr', 'Top right'], ['tl', 'Top left'], ['br', 'Bottom right'], ['bl', 'Bottom left']].map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label style="min-width:0"><span style="display:block;font-size:12px;color:#7a7161;margin:0 0 3px">Size</span><select id="dcStampSize" style="width:100%;box-sizing:border-box;padding:9px;border:1px solid var(--line);border-radius:8px;background:transparent;color:inherit;font:inherit">' +
      [['s', 'Small (12% of the width)'], ['m', 'Medium (18%)'], ['l', 'Large (26%)']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === 'm' ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '</div>' +
      '<label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0 0"><input id="dcStampCover" type="checkbox" checked style="width:auto;margin-top:3px"> <span><small>Cover the logo the document already has: a white box over that corner, so anything printed in that corner goes with it. Look at the preview below; turn it off to only add the logo and leave everything as it was.</small></span></label>' +
      '<div id="dcStampWrap" style="margin:12px 0 0;display:none"><canvas id="dcStampCv" style="max-width:100%;border:1px solid var(--line);border-radius:8px;display:block"></canvas>' +
      '<small id="dcStampInfo" style="display:block;margin-top:6px"></small></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0 0">' +
      '<button class="b p" id="dcStampGo" style="padding:12px 16px;grid-column:1/-1" disabled>Download the PDF with the logo</button></div>' +
      '<p id="dcStampMsg" style="margin:10px 0 0;font-size:12.5px"></p></div>';
  }
  function pGeom(pageW, pageH) {
    var pct = PST.size === 's' ? 0.12 : PST.size === 'l' ? 0.26 : 0.18;
    var w = pageW * pct, h = w * (PST.ratio || 0.42), m = pageW * 0.04;
    var left = (PST.corner === 'tl' || PST.corner === 'bl'), top = (PST.corner === 'tr' || PST.corner === 'tl');
    var x = left ? m : pageW - w - m;
    var y = top ? pageH - h - m : m;
    /* the white box that hides the logo already on the page: a corner block, not just the picture */
    var pw = Math.min(pageW * 0.34, w * 2.4), ph = Math.min(pageH * 0.16, Math.max(h * 2.2, pageH * 0.15));
    var px = left ? 0 : pageW - pw, py = top ? pageH - ph : 0;
    return { x: x, y: y, w: w, h: h, m: m, px: px, py: py, pw: pw, ph: ph };
  }
  function pPaint() {
    var cv = document.getElementById('dcStampCv'); if (!cv || !PST.base) return;
    var base = PST.base, ctx = cv.getContext('2d'), H = base.height;
    cv.width = base.width; cv.height = H;
    ctx.drawImage(base, 0, 0);
    var g = pGeom(base.width, H);
    /* the canvas counts from the top, the PDF from the bottom, so every box flips here */
    if (PST.cover) { ctx.fillStyle = '#fff'; ctx.fillRect(g.px, H - (g.py + g.ph), g.pw, g.ph); }
    if (PST.img) ctx.drawImage(PST.img, g.x, H - (g.y + g.h), g.w, g.h);
  }
  async function pPreview() {
    if (!PST.bytes) return;
    pMsg('Reading the file…');
    try {
      var L2 = await pdfJs(); if (!L2) throw new Error('Could not load the PDF tools.');
      var doc = await L2.getDocument({ data: PST.bytes.slice(0) }).promise;
      PST.pages = doc.numPages;
      var page = await doc.getPage(1), vp = page.getViewport({ scale: 1 });
      var scale = Math.min(2, 620 / vp.width), v2 = page.getViewport({ scale: scale });
      var c2 = document.createElement('canvas'); c2.width = Math.round(v2.width); c2.height = Math.round(v2.height);
      await page.render({ canvasContext: c2.getContext('2d'), viewport: v2 }).promise;
      PST.base = c2;
      var lg = await window.TGDocs._lib.logo();
      if (lg && lg.data) { PST.ratio = lg.h / lg.w; await new Promise(function (res) { var im = new Image(); im.onload = function () { PST.img = im; res(); }; im.onerror = res; im.src = lg.data; }); }
      document.getElementById('dcStampWrap').style.display = 'block';
      pPaint();
      document.getElementById('dcStampInfo').textContent = 'Page 1 of ' + PST.pages + ', shown before anything is written. The same logo goes on every page when you download.';
      document.getElementById('dcStampGo').disabled = false;
      pMsg('');
    } catch (e) { pMsg(e && e.message ? e.message : 'Could not read this PDF.', true); }
  }
  async function pStamp() {
    if (!PST.bytes) return;
    var b = document.getElementById('dcStampGo'); b.disabled = true; pMsg('Writing the copy…');
    try {
      var L2 = await pdfLib(); if (!L2) throw new Error('Could not load the PDF tools.');
      var lg = await window.TGDocs._lib.logo();
      if (!lg || !lg.data) throw new Error('The logo could not be read.');
      var bin = atob(String(lg.data).split(',')[1]), arr = new Uint8Array(bin.length), i;
      for (i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var pdf = await L2.PDFDocument.load(PST.bytes, { ignoreEncryption: false });
      var img = await pdf.embedPng(arr);
      pdf.getPages().forEach(function (pg) {
        var sz = pg.getSize(), g = pGeom(sz.width, sz.height);
        if (PST.cover) pg.drawRectangle({ x: g.px, y: g.py, width: g.pw, height: g.ph, color: L2.rgb(1, 1, 1) });
        pg.drawImage(img, { x: g.x, y: g.y, width: g.w, height: g.h });
      });
      var out = await pdf.save();
      var blob = new Blob([out], { type: 'application/pdf' });
      var a = document.createElement('a'), url = URL.createObjectURL(blob);
      a.href = url; a.download = (PST.name || 'document').replace(/\.pdf$/i, '') + '-TELEGANT.pdf';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      pMsg('Done. ' + pdf.getPageCount() + ' pages, with the logo on every one. The file you dropped is untouched.');
    } catch (e) {
      var m = e && e.message ? e.message : 'Could not write the copy.';
      if (/encrypt/i.test(m)) m = 'This PDF is password protected, so it cannot be stamped here. Save a copy without the password first, then drop that.';
      pMsg(m, true);
    } finally { b.disabled = false; }
  }
  function wireStamp() {
    var f = document.getElementById('dcStampFile'); if (!f || f.dataset.wired) return; f.dataset.wired = '1';
    f.onchange = async function () {
      var fl = f.files && f.files[0]; if (!fl) return;
      if (!/\.pdf$/i.test(fl.name) && fl.type !== 'application/pdf') { pMsg('That is not a PDF. Choose a .pdf file.', true); return; }
      PST.name = fl.name; PST.base = null;
      PST.bytes = new Uint8Array(await fl.arrayBuffer());
      pPreview();
    };
    document.getElementById('dcStampCorner').onchange = function () { PST.corner = this.value; pPaint(); };
    document.getElementById('dcStampSize').onchange = function () { PST.size = this.value; pPaint(); };
    document.getElementById('dcStampCover').onchange = function () { PST.cover = this.checked; pPaint(); };
    document.getElementById('dcStampGo').onclick = pStamp;
  }

  function wire() {
    wireStamp();
    if (S.type === 'golden') {
      goldenList();
      var gb = document.getElementById('dcForm');
      if (gb && !gb.dataset.gsw) { gb.dataset.gsw = '1'; gb.addEventListener('click', function (ev) {
        var bt = ev.target && ev.target.closest ? ev.target.closest('[data-gsdoc]') : null;
        if (!bt) return;
        ev.preventDefault();
        var p = bt.getAttribute('data-gsdoc').split('|');
        if (window.TGBookPdf && TGBookPdf.goWith) TGBookPdf.goWith('golden', p[1], p[2], { id: p[0] });
      }); }
    }
    var t = document.getElementById('dcType'), l = document.getElementById('dcLang'),
      g = document.getElementById('dcGo'), s = document.getElementById('dcSave'), c = document.getElementById('dcClear');
    if (!g || g.dataset.wired) return; g.dataset.wired = '1';
    if (t) t.onchange = function () { keep(S.type, collect()); S.type = t.value; var f = document.getElementById('dcForm'); if (f) { f.innerHTML = S.type === 'golden' ? goldenCard() : formHtml(); f.dataset.gsw = ''; } wire(); };
    if (l) l.onchange = function () { S.lang = l.value; msg(S.lang === 'ar' ? 'The document will be in Arabic.' : 'The document will be in English.'); };
    g.onclick = generate;
    if (s) s.onclick = function () { keep(S.type, collect()); msg('Saved on this device.'); };
    if (c) c.onclick = function () { try { localStorage.removeItem(LS + S.type); } catch (e) {} var f = document.getElementById('dcForm'); if (f) f.innerHTML = formHtml(); msg('Cleared.'); };
    /* item lines: add and remove, keeping whatever is already typed in the other fields */
    var form = document.getElementById('dcForm');
    if (form) form.addEventListener('click', function (ev) {
      var el = ev.target, del = el && el.getAttribute ? el.getAttribute('data-del') : null;
      if (del != null) {
        var cur = collect(); cur.items = (cur.items || []).filter(Boolean);
        cur.items.splice(+del, 1); form.innerHTML = formHtml(cur); ev.preventDefault(); return;
      }
      if (el && el.id === 'dcAddItem') {
        var c2 = collect(); c2.items = (c2.items || []).filter(Boolean); c2.items.push({});
        form.innerHTML = formHtml(c2); ev.preventDefault();
      }
    });
  }

  D.render = render; D.wire = wire; D.generate = generate; D.collect = collect; D.setType = function (t, l) { S.type = t; if (l) S.lang = l; };
})();
