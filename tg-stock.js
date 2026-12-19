/* TELEGANT - which sizes are actually in stock.
   Stock is counted per size in the database (product_sizes, one row per product and size), so the
   shop can say "M is gone" instead of only "this product is gone". A size with none left is shown
   struck through and cannot be picked; a Custom size is cut to measure, so it is always offered.
   Load AFTER tg-core.js on shop.html and catalog.html. */
(function () {
  var TG = window.TG; if (!TG || TG.stockOn) return; TG.stockOn = 1;

  var cache = null, at = 0, loading = null;
  var TTL = 60000;                                  // one minute: the same tab does not re-ask on every card

  function lang() { return (TG.lang ? TG.lang() : document.documentElement.lang) === 'ar' ? 'ar' : 'en'; }
  function txt(k) {
    var L = {
      out: { en: 'Sold out', ar: 'نفد المخزون' },
      out_msg: { en: 'That size is sold out. Please choose another size.', ar: 'هذا المقاس نفد من المخزون. يرجى اختيار مقاس آخر.' }
    };
    return L[k][lang()];
  }

  /* {slug: {s: 3, m: 0, ...}} - null when the answer could not be had, so the shop never blocks
     a customer because a request failed: the server refuses a sold-out size anyway. */
  TG.sizeStock = async function (force) {
    if (!force && cache && Date.now() - at < TTL) return cache;
    if (loading) return loading;
    loading = (async function () {
      try {
        var r = await TG.sb.from('product_sizes').select('size,stock,products!inner(slug)');
        if (r.error) throw r.error;
        var by = {};
        (r.data || []).forEach(function (x) {
          var s = x.products && x.products.slug; if (!s) return;
          (by[s] = by[s] || {})[x.size] = Number(x.stock) || 0;
        });
        cache = by; at = Date.now();
      } catch (e) {
        cache = cache || null;                        // keep whatever we had; do not invent numbers
      }
      loading = null;
      return cache;
    })();
    return loading;
  };

  TG.stockFor = async function (slug) {
    var all = await TG.sizeStock(); if (!all || !slug) return null;
    return all[slug] || null;
  };

  /* how many are left of one size; null when we do not know (no rows, or the answer failed) */
  TG.stockLeft = function (sizes, key) {
    if (!sizes) return null;
    if (!Object.prototype.hasOwnProperty.call(sizes, key)) return null;
    return Number(sizes[key]) || 0;
  };

  function css() {
    if (document.getElementById('tg-stock-css')) return;
    var st = document.createElement('style'); st.id = 'tg-stock-css';
    st.textContent =
      '.size-option.tg-out{opacity:.42;cursor:not-allowed}' +
      '.size-option.tg-out strong{text-decoration:line-through}' +
      '.size-option.tg-out:active{transform:none;border-color:var(--border);color:inherit}' +
      '.size-option .tg-out-tag{display:block;font-size:.62em;letter-spacing:.03em;margin-top:1px;opacity:.95}';
    document.head.appendChild(st);
  }

  /* paint the size chips for one product. grid = the #size-options element,
     chart = TGSizes.chart (key -> {label}), sizes = {s: n, ...} or null when unknown. */
  var last = null;
  TG.stockPaint = function (grid, sizes, chart) {
    if (!grid || !chart) return;
    css();
    last = { grid: grid, sizes: sizes, chart: chart };
    Object.keys(chart).forEach(function (key) {
      var el = grid.querySelector('.size-option[data-size="' + key + '"]'); if (!el) return;
      var left = TG.stockLeft(sizes, key);
      var out = left !== null && left <= 0;
      el.classList.toggle('tg-out', out);
      el.setAttribute('aria-disabled', out ? 'true' : 'false');
      var inp = el.querySelector('input'); if (inp) { inp.disabled = out; if (out) inp.checked = false; }
      var tag = el.querySelector('.tg-out-tag');
      if (out && !tag) { tag = document.createElement('span'); tag.className = 'tg-out-tag'; el.appendChild(tag); }
      if (tag) { if (out) tag.textContent = txt('out'); else tag.remove(); }
      if (out) el.classList.remove('selected');
    });
  };

  /* the language can change while the picker is open: the tag follows it */
  try {
    new MutationObserver(function () { if (last) TG.stockPaint(last.grid, last.sizes, last.chart); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  } catch (e) { }

  TG.stockOutMsg = function () { return txt('out_msg'); };
})();
