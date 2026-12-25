/* The shop's reviews, shown where a customer is looking at the clothes.
   The admin's Reviews tab writes rows into `reviews`; this reads them back for the storefront.
   Rules, and they are the whole contract:
   - only rows the admin has published (visible = true) are read, so a hidden review can never
     appear here and can never move the average;
   - the average and the count come from those published rows only;
   - if there are none, nothing renders at all - no empty five-star box, no heading with no content;
   - a review tied to a product (product_id) belongs to that product; one with no product is a
     review of the shop, and that is what the shop page and the home page show.
   The words follow the page language, and switching language redraws it. */
(function () {
  var CSS = '' +
    '.tgrev{max-width:1100px;margin:44px auto 10px;padding:0 20px}' +
    '.tgrev-h{font:600 clamp(19px,2.6vw,26px)/1.25 Georgia,"Cormorant Garamond",serif;margin:0 0 4px}' +
    '.tgrev-sub{margin:0 0 16px;font-size:13.5px;line-height:1.5;opacity:.66}' +
    '.tgrev-sum{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 16px}' +
    '.tgrev-avg{font:600 30px/1 Georgia,serif}' +
    '.tgrev-stars{position:relative;display:inline-block;color:rgba(212,175,55,.32);letter-spacing:2px;font-size:15px;white-space:nowrap}' +
    '.tgrev-stars>i{position:absolute;inset-inline-start:0;top:0;overflow:hidden;white-space:nowrap;color:#d4af37;font-style:normal}' +
    '.tgrev-count{font-size:13.5px;opacity:.72}' +
    '.tgrev-list{list-style:none;margin:0;padding:0;display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(270px,1fr))}' +
    '.tgrev-item{border:1px solid rgba(212,175,55,.26);border-radius:14px;padding:13px 15px;background:rgba(255,255,255,.03)}' +
    '.tgrev-who{display:flex;align-items:baseline;gap:10px;justify-content:space-between;margin:0 0 4px}' +
    '.tgrev-name{font-weight:600;font-size:14.5px;overflow-wrap:anywhere}' +
    '.tgrev-date{font-size:11.5px;opacity:.55;white-space:nowrap}' +
    '.tgrev-item .tgrev-stars{font-size:13px}' +
    /* a review's own stars are solid: the pale base colour belongs to the average, where the
       gold overlay is clipped to the fraction and the rest of the five stays as outline */
    '.tgrev-stars.tgrev-solid{color:#d4af37}' +
    '.tgrev-body{margin:6px 0 0;font-size:14px;line-height:1.55;opacity:.9;overflow-wrap:anywhere}' +
    'html[dir=rtl] .tgrev-who{direction:rtl}' +
    '.tgrev-badge{display:inline-flex;align-items:center;gap:5px;margin:2px 0 8px;font-size:12.5px;line-height:1.2;color:#c9a24b;font-weight:600;letter-spacing:.01em}' +
    '.tgrev-badge i{font-style:normal;font-size:13px}' +
    '@media(max-width:560px){.tgrev{margin-top:32px;padding:0 16px}.tgrev-list{grid-template-columns:1fr}.tgrev-badge{font-size:11.5px}}';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function isAr() { return document.documentElement.getAttribute('lang') === 'ar'; }
  function starsOf(n) { n = Math.max(0, Math.min(5, Math.round(n || 0))); return '\u2605\u2605\u2605\u2605\u2605'.slice(0, n) + '\u2606\u2606\u2606\u2606\u2606'.slice(0, 5 - n); }
  function style() {
    if (document.getElementById('tgRevCss')) return;
    var s = document.createElement('style'); s.id = 'tgRevCss'; s.textContent = CSS; document.head.appendChild(s);
  }

  var rows = [], host = null, productId = null;

  function draw() {
    if (!host) return;
    var ar = isAr();
    var mine = rows.filter(function (r) {
      if (productId == null) return r.product_id == null;
      return String(r.product_id) === String(productId);
    });
    if (!mine.length) { host.innerHTML = ''; host.hidden = true; return; }
    host.hidden = false;
    var rated = mine.filter(function (r) { return r.rating != null && +r.rating > 0; });
    var avg = rated.length ? rated.reduce(function (a, r) { return a + +r.rating; }, 0) / rated.length : null;
    var title = productId == null ? (ar ? '\u0622\u0631\u0627\u0621 \u0627\u0644\u0639\u0645\u0644\u0627\u0621' : 'What customers say')
                                  : (ar ? '\u0622\u0631\u0627\u0621 \u0641\u064a \u0627\u0644\u0645\u0646\u062a\u062c \u062f\u0647' : 'What customers say about this piece');
    var sub = productId == null
      ? (ar ? '\u0622\u0631\u0627\u0621 \u0641\u064a \u0627\u0644\u0645\u062a\u062c\u0631 \u0646\u0641\u0633\u0647 \u0648\u0627\u0644\u062e\u062f\u0645\u0629\u060c \u0645\u0634 \u0641\u064a \u0645\u0646\u062a\u062c \u0628\u0639\u064a\u0646\u0647.' : 'Reviews of the shop and the service, not of one product.')
      : (ar ? '\u0645\u0646 \u0639\u0645\u0644\u0627\u0621 \u0627\u0634\u062a\u0631\u0648\u0627 \u0627\u0644\u0642\u0637\u0639\u0629 \u062f\u064a.' : 'From customers who bought this piece.');
    var h = '<h2 class="tgrev-h">' + title + '</h2><p class="tgrev-sub">' + sub + '</p>';
    if (avg != null) {
      /* the stars show the fraction, not a rounded number: 4.5 must not read as five */
      var pct = Math.max(0, Math.min(100, (avg / 5) * 100)).toFixed(1);
      h += '<div class="tgrev-sum"><span class="tgrev-avg">' + avg.toFixed(1) + '</span>' +
        '<span class="tgrev-stars" aria-hidden="true"><i style="width:' + pct + '%">' + starsOf(5) + '</i>' + starsOf(5) + '</span>' +
        '<span class="tgrev-count">' + (ar ? '\u0645\u0646 5 \u00b7 ' + mine.length + ' \u062a\u0642\u064a\u064a\u0645'
                                          : 'out of 5 \u00b7 ' + mine.length + (mine.length === 1 ? ' review' : ' reviews')) + '</span></div>';
    } else {
      h += '<div class="tgrev-sum"><span class="tgrev-count">' + (ar ? mine.length + ' \u062a\u0642\u064a\u064a\u0645' : mine.length + (mine.length === 1 ? ' review' : ' reviews')) + '</span></div>';
    }
    h += '<ul class="tgrev-list">';
    mine.forEach(function (r) {
      var when = '';
      try { when = new Date(r.created_at).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { when = ''; }
      h += '<li class="tgrev-item"><div class="tgrev-who"><span class="tgrev-name">' + esc(r.author || (ar ? '\u0639\u0645\u064a\u0644' : 'Customer')) + '</span>' +
        '<span class="tgrev-date">' + esc(when) + '</span></div>' +
        (r.rating ? '<div class="tgrev-stars tgrev-solid" aria-label="' + (+r.rating) + ' / 5">' + starsOf(r.rating) + '</div>' : '') +
        (r.body ? '<p class="tgrev-body">' + esc(r.body) + '</p>' : '') + '</li>';
    });
    h += '</ul>';
    host.innerHTML = h;
  }

  async function load() {
    if (!window.TG || !TG.sb) return;
    try {
      var r = await TG.sb.from('reviews').select('*').eq('visible', true).order('created_at', { ascending: false });
      if (r.error) return;
      rows = (r.data || []).filter(function (x) { return (x.body && String(x.body).trim()) || (x.rating != null && +x.rating > 0); });
      draw();
    } catch (e) { /* the page keeps working without reviews */ }
  }

  function mount(opts) {
    opts = opts || {};
    productId = opts.productId == null ? null : opts.productId;
    if (host) { draw(); return host; }
    style();
    host = document.createElement('section');
    host.className = 'tgrev';
    host.id = 'reviews';
    host.hidden = true;
    var f = document.querySelector('footer');
    if (f && f.parentNode) f.parentNode.insertBefore(host, f); else document.body.appendChild(host);
    draw();
    if (rows.length) draw();
    return host;
  }

  /* redraw when the page language changes: the toggle sets lang/dir on <html> */
  try {
    new MutationObserver(function () { draw(); if (typeof badges === 'function') badges(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) {}

  /* Draw one product's reviews into a box that already exists - the size picker on the shop page,
     where a customer is looking at one colour. A colour in that page is a product slug, so the
     slug is resolved to the product id once and cached. Nothing renders when there is nothing
     published for it: no empty box, no heading. */
  var bySlug = {};
  async function idFor(slug) {
    if (slug in bySlug) return bySlug[slug];
    try {
      var p = await TG.sb.from('products').select('id,slug').eq('slug', slug).maybeSingle();
      bySlug[slug] = p && p.data ? p.data.id : null;
    } catch (e) { bySlug[slug] = null; }
    return bySlug[slug];
  }

  /* A piece's rating on its own card, in the page's language, so a review of a piece is visible on
     the grid itself and not only after pressing Buy Now - which is where he looked and saw nothing.
     Silent for a piece with nothing published, and it never shows a hidden review. */
  async function badges() {
    if (!window.TG || !TG.sb) return;
    var cards = [].slice.call(document.querySelectorAll('.product-card[data-color]'));
    if (!cards.length) return;
    style();
    if (!rows.length) await load();
    var ar = isAr();
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i], slug = card.dataset.color, info = card.querySelector('.product-info');
      if (!slug || !info) continue;
      var id = await idFor(slug);
      var old = info.querySelector('.tgrev-badge');
      var mine = id == null ? [] : rows.filter(function (r) { return String(r.product_id) === String(id); });
      if (!mine.length) { if (old) old.remove(); continue; }
      var rated = mine.filter(function (r) { return r.rating != null && +r.rating > 0; });
      var avg = rated.length ? rated.reduce(function (a, r) { return a + +r.rating; }, 0) / rated.length : null;
      var n = mine.length, word = ar ? (n === 1 ? '\u062a\u0642\u064a\u064a\u0645' : (n === 2 ? '\u062a\u0642\u064a\u064a\u0645\u0627\u0646' : '\u062a\u0642\u064a\u064a\u0645\u0627\u062a')) : (n === 1 ? 'review' : 'reviews');
      var html = (avg != null ? '<i>\u2605</i>' + avg.toFixed(1) + ' \u00b7 ' : '') + n + ' ' + word;
      if (!old) {
        old = document.createElement('div');
        old.className = 'tgrev-badge';
        var btn = info.querySelector('[name="buy-now"]');
        info.insertBefore(old, btn || null);
      }
      if (old.innerHTML !== html) old.innerHTML = html;
      old.title = ar ? '\u0622\u0631\u0627\u0621 \u0639\u0645\u0644\u0627\u0621 \u0627\u0634\u062a\u0631\u0648\u0627 \u0627\u0644\u0642\u0637\u0639\u0629 \u062f\u064a' : 'What customers said about this piece';
    }
  }

  async function into(el, slugOrId) {
    if (!el || !window.TG || !TG.sb) return;
    style();
    var id = slugOrId;
    if (typeof slugOrId === 'string') { id = await idFor(slugOrId); }
    if (id == null) { el.innerHTML = ''; el.hidden = true; return; }
    if (!rows.length) { await load(); }
    var mine = rows.filter(function (r) { return String(r.product_id) === String(id); });
    if (!mine.length) { el.innerHTML = ''; el.hidden = true; return; }
    var ar = isAr();
    var rated = mine.filter(function (r) { return r.rating != null && +r.rating > 0; });
    var avg = rated.length ? rated.reduce(function (a, r) { return a + +r.rating; }, 0) / rated.length : null;
    var h = '<p class="tgrev-sub" style="margin:14px 0 8px">' +
      (ar ? '\u0622\u0631\u0627\u0621 \u0641\u064a \u0627\u0644\u0642\u0637\u0639\u0629 \u062f\u064a' : 'What customers say about this piece') +
      (avg != null ? ' \u00b7 ' + avg.toFixed(1) + ' / 5' : '') + '</p><ul class="tgrev-list" style="grid-template-columns:1fr">';
    mine.forEach(function (r) {
      var when = '';
      try { when = new Date(r.created_at).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) {}
      h += '<li class="tgrev-item"><div class="tgrev-who"><span class="tgrev-name">' + esc(r.author || (ar ? '\u0639\u0645\u064a\u0644' : 'Customer')) + '</span>' +
        '<span class="tgrev-date">' + esc(when) + '</span></div>' +
        (r.rating ? '<div class="tgrev-stars tgrev-solid">' + starsOf(r.rating) + '</div>' : '') +
        (r.body ? '<p class="tgrev-body">' + esc(r.body) + '</p>' : '') + '</li>';
    });
    el.innerHTML = h + '</ul>';
    el.hidden = false;
  }

  window.TGReviews = { mount: mount, load: load, into: into, badges: badges };
  var bt = null;
  function badgesSoon() { clearTimeout(bt); bt = setTimeout(function () { badges(); }, 120); }
  document.addEventListener('DOMContentLoaded', function () { mount({ productId: null }); load().then(badgesSoon); badgesSoon(); });
  if (document.readyState !== 'loading') { mount({ productId: null }); load().then(badgesSoon); badgesSoon(); }
  /* the catalogue paints its cards in chunks as the customer scrolls, so the cards are watched
     rather than counted once at load */
  try {
    new MutationObserver(badgesSoon).observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
})();
