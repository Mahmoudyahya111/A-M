/* TELEGANT - Discount codes tab for admin.html.
   The owner makes a code here (random or typed), sets what it is worth, when it stops working and
   how many orders may use it. The customer types the code at checkout, the store checks it through
   check_discount() and shows the new total, and place_order() checks it again and works out the
   amount on the server before the order is saved.

   Nothing here can change an existing order: the table only holds the terms of each code, and the
   amount a customer paid is stored on the order itself (orders.discount_code / orders.discount_amount).

   TGDISC.render() returns the tab HTML; TGDISC.wire() attaches the listeners after admin.html
   inserts it into #v. */
window.TGDISC = (function () {
  'use strict';
  /* the admin's own language: these headers and the offer line are built here, and the DOM pass
     cannot see a phrase with a number inside it ("10% off items") */
  function arUI() { try { return (document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('ar') === 0 || localStorage.getItem('tg_adm_lang') === 'ar'; } catch (e) { return false; } }
  function DAL(en, ar) { return arUI() ? ar : en; }
  var S = { codes: [], uses: {}, err: null };

  function sb() { return window.TG && window.TG.sb; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fm(n) { return (Math.round(Number(n || 0) * 100) / 100).toLocaleString('en-US'); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  /* ---------- random code ---------- */
  var AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no I, O, 0, 1: nothing that can be misread
  function randomCode(len) {
    len = len || 8;
    var out = '', buf = new Uint32Array(len);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    for (var i = 0; i < len; i++) out += AL[buf[i] % AL.length];
    return 'TG' + out;
  }

  /* ---------- data ---------- */
  async function load() {
    S.err = null;
    var c = await sb().from('discount_codes').select('*').order('created_at', { ascending: false });
    if (c.error) { S.err = c.error.message; S.codes = []; S.uses = {}; return; }
    S.codes = c.data || [];
    var o = await sb().rpc('admin_orders_for', { p_tab: 'Discounts' });
    var u = {};
    (o.data || []).forEach(function (r) {
      if (r.cancelled_at) return;                    // a cancelled order gives the use back
      var k = String(r.discount_code || '').toUpperCase(); if (!k) return;
      var e = u[k] = u[k] || { n: 0, off: 0 };
      e.n++; e.off += Number(r.discount_amount || 0);
    });
    S.uses = u;
  }

  /* ---------- view ---------- */
  function statusOf(c) {
    if (!c.active) return ['Turned off', 'border-color:#c0392b;color:#c0392b'];
    if (c.expires_on && c.expires_on < today()) return ['Expired ' + c.expires_on, 'border-color:#c0392b;color:#c0392b'];
    var used = (S.uses[c.code] || {}).n || 0;
    if (c.max_uses != null && used >= c.max_uses) return ['Used up', 'border-color:#c0392b;color:#c0392b'];
    if (c.expires_on) return ['Active until ' + c.expires_on, ''];
    return ['Active', ''];
  }

  function codesTable() {
    if (!S.codes.length) return '<div class="card"><h3>Codes you have made</h3><p>No codes yet. Make one above and it works at checkout straight away.</p></div>';
    var rows = S.codes.map(function (c) {
      var u = S.uses[c.code] || { n: 0, off: 0 }, st = statusOf(c);
      var offer = c.kind === 'percent' ? fm(c.value) + DAL('% off items','% خصم على القطع') : fm(c.value) + ' ' + DAL('EGP off items','جنيه خصم على القطع');
      var uses = u.n + (c.max_uses != null ? ' of ' + c.max_uses : ' (no limit)') + (u.off ? '<br><small>' + fm(u.off) + ' EGP given away</small>' : '');
      return ['<b style="letter-spacing:.06em">' + esc(c.code) + '</b>' + (c.note ? '<br><small>' + esc(c.note) + '</small>' : ''),
        offer, uses,
        c.expires_on ? esc(c.expires_on) : '<small>never</small>',
        '<span class="tag" style="' + st[1] + '">' + esc(st[0]) + '</span>',
        '<button class="b" data-copy="' + esc(c.code) + '">Copy</button> ' +
        '<button class="b" data-toggle="' + c.id + '" data-on="' + (c.active ? '0' : '1') + '">' + (c.active ? 'Turn off' : 'Turn on') + '</button> ' +
        '<button class="b" data-del="' + c.id + '" data-code="' + esc(c.code) + '">Delete</button>'];
    });
    return '<div class="card"><h3>'+DAL('Codes you have made','الأكواد اللي عملتها')+'</h3><table><tr><th>'+DAL('Code','الكود')+'</th><th>'+DAL('Offer','العرض')+'</th><th>'+DAL('Used','اتستخدم')+'</th><th>'+DAL('Expires','بينتهي')+'</th><th>'+DAL('Status','الحالة')+'</th><th>'+DAL('Actions','إجراءات')+'</th></tr>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  }

  function html() {
    var err = S.err ? '<div class="card"><p style="color:#c0392b">Could not read the codes: ' + esc(S.err) + '</p><button class="b" id="discRetry">Try again</button></div>' : '';
    return err +
      '<div class="card"><h3>Make a code</h3>' +
      '<p><small>A code takes money off the items in the cart. Delivery is never discounted. It is checked again on the server when the order is placed, so a code cannot be faked from the browser, and a bad, expired or used-up code stops the order with a message instead of going through at full price.</small></p>' +
      '<div class="row">' +
      '<input id="dcCode" placeholder="Code, e.g. TGEID25" maxlength="32" style="min-width:180px;letter-spacing:.06em;text-transform:uppercase">' +
      '<button class="b" id="dcGen" type="button">Random code</button></div>' +
      '<div class="row">' +
      '<label>Offer <select id="dcKind"><option value="percent">Percent off (%)</option><option value="amount">Amount off (EGP)</option></select></label>' +
      '<input id="dcValue" type="number" min="0" step="0.01" placeholder="10" style="width:110px">' +
      '<label>Expires on ' + TGDate.html({id:'dcExp',width:'160px'}) + '</label>' +
      '<label>Usage limit <input id="dcMax" type="number" min="1" step="1" placeholder="no limit" style="width:110px"></label>' +
      '<input id="dcNote" placeholder="Note for yourself (optional)" style="min-width:220px">' +
      '<button class="b p" id="dcAdd">Create code</button></div>' +
      '<p id="dcMsg" style="margin:6px 0 0"></p></div>' +
      codesTable();
  }

  async function render() {
    await load();
    return html();
  }

  /* ---------- actions ---------- */
  function msg(text, bad) {
    var el = document.getElementById('dcMsg'); if (!el) return;
    el.textContent = text || '';
    el.style.color = bad ? '#c0392b' : '';
  }

  function genCode() {
    var i = document.getElementById('dcCode');
    if (i) { i.value = randomCode(8); msg(''); }
  }

  async function create() {
    var code = (document.getElementById('dcCode').value || '').trim().toUpperCase();
    var kind = document.getElementById('dcKind').value;
    var value = Number(document.getElementById('dcValue').value);
    var exp = document.getElementById('dcExp').value || null;
    var max = document.getElementById('dcMax').value;
    var note = (document.getElementById('dcNote').value || '').trim() || null;

    if (!/^[A-Z0-9-]{3,32}$/.test(code)) return msg('The code can use letters, numbers and dashes only (3 to 32 characters).', 1);
    if (!(value > 0)) return msg('Write how much the code is worth.', 1);
    if (kind === 'percent' && value > 100) return msg('A percentage cannot be more than 100.', 1);
    if (exp && exp < today()) return msg('That expiry date is already in the past.', 1);
    if (max !== '' && !(Number(max) >= 1)) return msg('The usage limit must be 1 or more, or leave it empty for no limit.', 1);

    var btn = document.getElementById('dcAdd'); if (btn) btn.disabled = true;
    var r = await sb().from('discount_codes').insert({
      code: code, kind: kind, value: value,
      expires_on: exp, max_uses: max === '' ? null : Math.floor(Number(max)), note: note, active: true
    });
    if (btn) btn.disabled = false;
    if (r.error) {
      return msg(r.error.code === '23505' ? 'A code with that name already exists.' : r.error.message, 1);
    }
    await window.TGDISC.reload();
    alert('Code ' + code + ' is live. Customers can use it at checkout now.');
  }

  async function reload() {
    var v = document.getElementById('v');
    if (!v) return;
    await load();
    v.innerHTML = html();
    wire();
  }

  function wire() {
    var gen = document.getElementById('dcGen'); if (gen) gen.onclick = genCode;
    var add = document.getElementById('dcAdd'); if (add) add.onclick = create;
    var retry = document.getElementById('discRetry'); if (retry) retry.onclick = reload;
    var codeIn = document.getElementById('dcCode');
    if (codeIn) codeIn.oninput = function () { this.value = this.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''); };

    document.querySelectorAll('#v [data-copy]').forEach(function (b) {
      b.onclick = function () {
        var c = b.getAttribute('data-copy');
        var done = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1500); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(c).then(done, function () { prompt('Copy the code:', c); });
        else prompt('Copy the code:', c);
      };
    });

    document.querySelectorAll('#v [data-toggle]').forEach(function (b) {
      b.onclick = async function () {
        b.disabled = true;
        var r = await sb().from('discount_codes').update({ active: b.getAttribute('data-on') === '1' }).eq('id', b.getAttribute('data-toggle'));
        if (r.error) { b.disabled = false; return alert(r.error.message); }
        reload();
      };
    });

    document.querySelectorAll('#v [data-del]').forEach(function (b) {
      b.onclick = async function () {
        var code = b.getAttribute('data-code');
        var ask = window.TG && TG.ask ? TG.ask('Delete the code ' + code + '? Orders that already used it keep their discount and their total; the code just stops working.') : Promise.resolve(confirm('Delete the code ' + code + '?'));
        if (!await ask) return;
        b.disabled = true;
        var r = await sb().from('discount_codes').delete().eq('id', b.getAttribute('data-del'));
        if (r.error) { b.disabled = false; return alert(r.error.message); }
        reload();
      };
    });
  }

  return { render: render, wire: wire, reload: reload };
})();
