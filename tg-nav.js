/* TELEGANT – adds published pages marked "Show in menu" to the website menu. Loaded automatically by tg-chat.js.
   Size guide and Colour guide are written into each page's own menu markup (see CHANGES #54), so they no longer
   wait on this script, on the chat widget or on the database. This file now only adds the database pages. */
(async function () {
  var TG = window.TG; if (!TG || TG.navOn) return; TG.navOn = 1;
  var ul = document.querySelector('.navbar-links'); if (!ul) return;
  var injected = []; // {a, en, ar} so the language toggle can re-render us
  function renderLang() {
    var ar = document.documentElement.lang === 'ar';
    injected.forEach(function (x) { x.a.textContent = ar ? x.ar : x.en; });
  }
  new MutationObserver(renderLang).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  var ar = document.documentElement.lang === 'ar';
  var r = await Promise.all([
    TG.sb.from('pages').select('slug,title,title_ar,kind,target,sort').eq('in_menu', true).eq('published', true).order('sort'),
    TG.sb.from('categories').select('slug').eq('active', true)]);
  var okCat = {}; (r[1].data || []).forEach(function (c) { okCat[c.slug] = 1; });
  var here = location.pathname.split('/').pop() + location.search;
  (r[0].data || []).forEach(function (p) {
    if (p.kind === 'category' && !okCat[p.target]) return;
    var href = p.kind === 'category' ? 'catalog.html?c=' + p.target : p.kind === 'product' ? 'catalog.html?p=' + p.target : 'catalog.html?page=' + p.slug;
    var li = document.createElement('li'), a = document.createElement('a');
    a.href = href; a.textContent = (ar && p.title_ar) || p.title; if (here === href) a.className = 'active';
    li.appendChild(a); ul.appendChild(li);
    injected.push({ a: a, en: p.title, ar: p.title_ar || p.title });
  });
})();
