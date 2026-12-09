/* TELEGANT login: one short pulse of the aurora light after a successful sign-in.
   Presentation only - it never blocks or changes the sign-in itself.
   Revert: delete this file and the <script> tag in login.html. */
(function () {
  var root = document.documentElement;
  window.tgAurora = {
    flash: function (ms) {
      return new Promise(function (done) {
        var finished = false;
        function finish() {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          try { root.classList.remove('tg-aurora-flash'); } catch (e) {}
          done();
        }
        var timer = setTimeout(finish, ms || 500);
        try { root.classList.add('tg-aurora-flash'); } catch (e) { finish(); }
      });
    }
  };
})();
