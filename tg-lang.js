/* TELEGANT - which language a visitor starts in.
   A choice made with the language toggle wins and stays. Before that, the device decides:
   an Arabic device gets Arabic, everything else gets English. Load this in <head>, before
   the page paints, so an Arabic phone never flashes English first. */
(function () {
  function langFor(list) {
    list = list && list.length ? list : ['en'];
    for (var i = 0; i < list.length; i++) {
      var t = String(list[i] || '').toLowerCase();
      if (t.indexOf('ar') === 0) return 'ar';
      if (t) return 'en';
    }
    return 'en';
  }
  window.TG_langFor = langFor;
  try {
    window.TG_PREFERRED_LANG = langFor(navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]);
  } catch (e) { window.TG_PREFERRED_LANG = 'en'; }
  /* stored choice first, then the device. Never writes anything. */
  window.TG_storedLang = function () {
    try {
      var s = localStorage.getItem('telegant-lang');
      if (s === 'ar' || s === 'en') return s;
    } catch (e) {}
    return window.TG_PREFERRED_LANG || 'en';
  };
  try {
    var l = window.TG_storedLang();
    document.documentElement.lang = l;
    document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
  } catch (e) {}
})();
