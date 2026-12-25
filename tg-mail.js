/* TELEGANT – Messages: the emails the owner writes to a customer himself.
   One place for the measurement sheet, a written message and a reply, so a customer's history and
   an order's history are the same list. Nothing is sent by itself: every send shows the exact email
   first, built by the function that sends it, so the preview cannot drift from what goes out. */
window.TGMail = (function () {
  var SEL = null;      /* who it goes to: {email,name,order_id,order_number,size_request_id} */
  var ATT = null;      /* the file: {name,type,data} with data as base64 */
  var LANG = 'en';
  var MAX = 6000000;   /* base64 characters, the same limit the function enforces */

  function when(ts) { try { return new Date(ts).toLocaleString('en-GB', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return String(ts || ''); } }
  function kb(n) { n = +n || 0; return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function clean(s) { return String(s || '').replace(/[,()%*]/g, ' ').trim(); }

  /* ---------------- the preview: the exact email, before it goes ---------------- */
  function preview(o) {
    return new Promise(function (res) {
      var d = document.createElement('div');
      d.style.cssText = 'position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:rgba(8,6,3,.72);padding:16px';
      d.innerHTML =
        '<div style="background:var(--card);border:1px solid var(--line);border-radius:14px;width:min(720px,96vw);max-height:92vh;display:flex;flex-direction:column;overflow:hidden">' +
        '<div style="padding:14px 16px;border-bottom:1px solid var(--line)">' +
        '<div style="font:600 15px Georgia,serif;margin-bottom:6px">This is the email the customer receives</div>' +
        '<div style="font-size:12.5px;line-height:1.6"><b>To:</b> <span dir="ltr"></span><br><b>Subject:</b> <span class="sbj"></span><br><b>Attachment:</b> <span class="att">none</span></div></div>' +
        '<iframe style="flex:1;width:100%;min-height:320px;border:0;background:#f4efe3" sandbox></iframe>' +
        '<div style="padding:12px 16px;border-top:1px solid var(--line);display:flex;gap:10px;justify-content:flex-end">' +
        '<button class="b" data-c>Cancel</button><button class="b p" data-s>Send it now</button></div></div>';
      d.querySelector('[dir=ltr]').textContent = o.to || '';
      d.querySelector('.sbj').textContent = o.subject || '';
      d.querySelector('.att').textContent = o.attachment || 'none';
      d.querySelector('iframe').srcdoc = o.html || '';
      var close = function (v) { d.remove(); res(v); };
      d.querySelector('[data-c]').onclick = function () { close(false); };
      d.querySelector('[data-s]').onclick = function () { close(true); };
      d.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(false); });
      d.tabIndex = -1;
      d.onclick = function (e) { if (e.target === d) close(false); };
      document.body.appendChild(d); d.focus();
    });
  }

  async function call(body) {
    var r = await sb.functions.invoke('customer-mail', { body: body });
    var d = r && r.data;
    if (d && d.ok) return d;
    return { ok: false, error: (d && d.error) || (r && r.error && r.error.message) || 'The admin could not reach the mail function.' };
  }

  /* ---------------- the measurement sheet, sent from the Size tab ---------------- */
  /* One send at a time per request: a double tap on "Preview and send" used to build two emails, and the
     second one only showed up as a duplicate in the customer's inbox. */
  var SENDING = {};
  async function sendSheet(o) {
    if (SENDING[o.id]) return { ok: false, error: 'This sheet is already being sent. Wait for it to finish.' };
    SENDING[o.id] = 1;
    try {
      /* the preview is built from the same size and numbers the send will use, so the sheet the owner
         reads before pressing Send carries the size and the four measurements the customer will get */
      var p = await call({ action: 'preview', kind: 'size', id: o.id, size: o.size || '', measures: o.measures || null });
      if (!p.ok) return p;
      var go = await preview({ to: p.to, subject: p.subject, html: p.html, attachment: o.filename });
      if (!go) return { cancelled: true };
      var s = await call({ action: 'size', id: o.id, pdf: o.pdf, filename: o.filename, size: o.size || '', measures: o.measures || null });
      return s.ok ? { ok: true, to: s.to, at: when(s.at) } : s;
    } finally {
      delete SENDING[o.id];
    }
  }

  /* ---------------- the Messages tab ---------------- */
  async function toLine() {
    var el = document.getElementById('mTo'); if (!el) return;
    if (!SEL) { el.innerHTML = '<p class="note" style="margin:6px 0">No one chosen yet. Search above, or pick an order.</p>'; return; }
    el.innerHTML = '<div class="card" style="margin:8px 0 12px"><div class="row" style="gap:10px;align-items:flex-start">' +
      '<div style="flex:1;min-width:200px"><small>To</small><div><b dir="ltr">' + esc(SEL.email) + '</b></div>' +
      (SEL.name ? '<div><small>' + esc(SEL.name) + '</small></div>' : '') +
      (SEL.order_number ? '<div><small>About order <b dir="ltr">' + esc(SEL.order_number) + '</b></small></div>' : '') +
      (SEL.typed ? '<div><small>Typed address, not tied to an order' + (SEL.known_order ? ' · customer\'s last order <b dir="ltr">' + esc(SEL.known_order) + '</b>' : '') + '</small></div>' : '') +
      (SEL.size_request_id ? '<div><small>About a size request</small></div>' : '') +
      '</div><button class="b" id="mClear">Change</button></div><div id="mHist"></div></div>';
    var c = document.getElementById('mClear'); if (c) c.onclick = function () { SEL = null; toLine(); };
    if (!SEL.order_id) return;
    var h = await sb.from('customer_messages').select('*').eq('order_id', SEL.order_id).order('created_at', { ascending: false }).limit(10);
    var box = document.getElementById('mHist'); if (!box) return;
    var rows = h.data || [];
    box.innerHTML = '<div style="border-top:1px solid var(--line);padding-top:8px;margin-top:6px"><small><b>Already sent about this order</b></small>' +
      (rows.length ? rows.map(function (m) {
        return '<div style="padding:3px 0"><small>' + when(m.sent_at || m.created_at) + ' · ' + esc(m.subject) + (m.status === 'failed' ? ' <span style="color:#c0392b">(did not go)</span>' : '') + '</small></div>';
      }).join('') : '<div><small>Nothing yet.</small></div>') + '</div>';
  }

  function results(rows) {
    var el = document.getElementById('mqRes'); if (!el) return;
    if (!rows.length) { el.innerHTML = '<p class="note">No customer or order matches that.</p>'; return; }
    el.innerHTML = '<div class="card" style="margin:8px 0 12px">' + rows.map(function (x) {
      return '<div class="row" style="gap:10px;border-top:1px solid var(--line);padding:8px 0"><div style="flex:1;min-width:200px">' +
        (x.order_number ? '<b dir="ltr">' + esc(x.order_number) + '</b> · ' : '') +
        (x.name ? esc(x.name) + ' · ' : '') + '<span dir="ltr">' + esc(x.email || '(no email)') + '</span>' +
        (x.note ? '<br><small>' + esc(x.note) + '</small>' : '') + '</div>' +
        (x.email ? '<button class="b" data-pick="' + x.i + '">Use this</button>' : '<small>No address on this one</small>') + '</div>';
    }).join('') + '</div>';
    el.querySelectorAll('[data-pick]').forEach(function (b) { b.onclick = function () { pick(rows[+b.dataset.pick]); }; });
  }

  /* an address he types himself: no order behind it, so nothing about an order goes in the email.
     If the address belongs to a customer, the record still shows who it was. */
  async function useFree() {
    var msg = document.getElementById('mMsg');
    var say = function (t) { if (msg) msg.textContent = t; };
    var to = String(document.getElementById('mFreeTo').value || '').trim();
    var nm = String(document.getElementById('mFreeName').value || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(to)) { say('That is not an email address.'); return; }
    var known = '';
    var r = await sb.from('orders').select('id,order_number,customer_name').ilike('email', to).order('created_at', { ascending: false }).limit(1);
    var o = (r.data || [])[0];
    if (o && o.customer_name) known = o.customer_name;
    SEL = { email: to, name: nm || known || '', order_id: null, order_number: null, size_request_id: null, typed: true, known_order: o ? o.order_number : '' };
    document.getElementById('mqRes').innerHTML = '';
    toLine();
    var f = document.getElementById('mForm'); if (f) f.style.display = '';
    var s = document.getElementById('mSubj'); if (s && !s.value) s.value = '';
    say(o ? 'This address belongs to ' + (known || 'a customer') + ' (last order ' + o.order_number + ').' : '');
  }

  function pick(x) {
    SEL = { email: x.email, name: x.name || '', order_id: x.order_id || null, order_number: x.order_number || null, size_request_id: x.size_request_id || null };
    document.getElementById('mqRes').innerHTML = '';
    toLine();
    var f = document.getElementById('mForm'); if (f) f.style.display = '';
    var s = document.getElementById('mSubj');
    /* a subject left over from the last order is replaced, so it can never name the wrong order */
    if (s && (!s.value || /^About your order TG-/.test(s.value))) s.value = x.order_number ? 'About your order ' + x.order_number : '';
    var m = document.getElementById('mMsg'); if (m) m.textContent = '';
  }

  async function find() {
    var q = clean(document.getElementById('mq').value);
    var el = document.getElementById('mqRes');
    if (!q) { el.innerHTML = '<p class="note">Type a name, an email, a phone number or an order number.</p>'; return; }
    el.innerHTML = '<p class="note">Searching…</p>';
    var like = '%' + q + '%', rows = [];
    var o = await sb.from('orders').select('id,order_number,customer_name,email,phone,created_at,status')
      .or('customer_name.ilike.' + like + ',email.ilike.' + like + ',phone.ilike.' + like + ',order_number.ilike.' + like)
      .order('created_at', { ascending: false }).limit(8);
    (o.data || []).forEach(function (r) {
      rows.push({ i: rows.length, email: r.email || '', name: r.customer_name || '', order_id: r.id, order_number: r.order_number, note: when(r.created_at) + ' · ' + (r.status || '') });
    });
    var s = await sb.from('pattern_measures').select('id,email,created_at,status').ilike('email', like).order('created_at', { ascending: false }).limit(5);
    (s.data || []).forEach(function (r) {
      if (rows.some(function (x) { return (x.email || '').toLowerCase() === String(r.email).toLowerCase(); })) return;
      rows.push({ i: rows.length, email: r.email || '', name: '', size_request_id: r.id, note: 'size request · ' + when(r.created_at) });
    });
    /* a customer who wrote in but has no order: the address itself can be used */
    if (/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(q) && !rows.some(function (x) { return (x.email || '').toLowerCase() === q.toLowerCase(); })) {
      rows.push({ i: rows.length, email: q, name: '', note: 'typed address, not on any order' });
    }
    results(rows);
  }

  function readFile(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { var s = String(fr.result || ''), b = s.split(',')[1] || ''; res({ name: file.name, type: file.type || 'application/octet-stream', data: b, size: b.length }); };
      fr.onerror = function () { rej(new Error('The file could not be read.')); };
      fr.readAsDataURL(file);
    });
  }

  async function send() {
    var msg = document.getElementById('mMsg');
    var say = function (t) { if (msg) msg.textContent = t; };
    if (!SEL) { say('Choose who it goes to first.'); return; }
    var subject = document.getElementById('mSubj').value.trim(), body = document.getElementById('mBody').value.trim();
    if (!subject || !body) { say('Write a subject and a message.'); return; }
    var btn = document.getElementById('mSend');
    /* A disabled button still reading "Send the email" is what a stuck screen looks like. While the
       preview is open the button says what is actually happening, and it is put back whether the
       preview is sent or cancelled. */
    /* the admin's language, not the email's: TG.lang() reports the email language and reads 'en' on an
       Arabic admin, and the admin sets no lang attribute - it stores its choice */
    var idle = btn.textContent, arUI = (function () {
      try {
        if ((document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('ar') === 0) return true;
        return localStorage.getItem('tg_adm_lang') === 'ar';
      } catch (e) { return false; }
    })();
    btn.disabled = true;
    btn.textContent = arUI ? '\u0627\u0644\u0645\u0631\u0627\u062c\u0639\u0629 \u0645\u0641\u062a\u0648\u062d\u0629 \u0641\u0648\u0642' : 'Preview open above';
    say(arUI ? '\u0631\u0627\u062c\u0639 \u0627\u0644\u0625\u064a\u0645\u064a\u0644 \u0641\u0648\u0642: \u0627\u0628\u0639\u062a\u0647 \u0623\u0648 \u0627\u0644\u063a\u064a\u0647 \u0645\u0646 \u0647\u0646\u0627\u0643.' : 'Check the email above: send it or cancel there.');
    try {
      var p = await call({ action: 'preview', to: SEL.email, order_id: SEL.order_id || null, subject: subject, body: body, lang: LANG, attachment: ATT ? { name: ATT.name, type: ATT.type } : null });
      if (!p.ok) { say(p.error); return; }
      var go = await preview({ to: p.to, subject: p.subject, html: p.html, attachment: ATT ? ATT.name + ' (' + kb(ATT.size * 3 / 4) + ')' : null });
      if (!go) { say('Nothing was sent.'); return; }
      say('Sending…');
      var s = await call({ action: 'compose', to: SEL.email, customer_name: SEL.name || '', order_id: SEL.order_id || null, size_request_id: SEL.size_request_id || null, subject: subject, body: body, lang: LANG, attachment: ATT ? { name: ATT.name, type: ATT.type, data: ATT.data } : null });
      if (!s.ok) { say(s.error); return; }
      say('Sent to ' + s.to + ' at ' + when(s.at) + '.');
      document.getElementById('mBody').value = '';
      /* the address and the name are cleared too, so the next message cannot carry the last
         customer's name onto a different address */
      var ft = document.getElementById('mFreeTo'), fn = document.getElementById('mFreeName');
      if (ft) ft.value = ''; if (fn) fn.value = '';
      document.getElementById('mFile').value = '';
      ATT = null; document.getElementById('mFileName').textContent = '';
      await log();
    } catch (e) {
      say(e.message || String(e));
    } finally {
      btn.disabled = false; btn.textContent = idle;
    }
  }

  var mtbl = function (h, r) {
    return '<div class="card"><table class="mtbl"><tr>' + h.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>' +
      r.map(function (x) { return '<tr>' + x.map(function (c, i) { return '<td data-label="' + esc(h[i] || '') + '">' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
      (r.length ? '' : '<tr><td colspan="' + h.length + '">Nothing yet.</td></tr>') + '</table></div>';
  };
  async function log() {
    var box = document.getElementById('mLog'); if (!box) return;
    var r = await sb.from('customer_messages').select('*').order('created_at', { ascending: false }).limit(60);
    if (r.error) { box.innerHTML = '<div class="card">' + esc(r.error.message) + '</div>'; return; }
    var rows = r.data || [];
    if (!rows.length) { box.innerHTML = '<div class="card"><p style="margin:0">Nothing sent yet. Every email you send from here is listed with what went and when.</p></div>'; return; }
    /* On a phone each sent email is a card (see the .mtbl rules in admin.html): who it went to
       and what about on the card, the order, the file and who sent it behind Open. Above 560px
       the same markup is the table it always was. */
    box.innerHTML = mtbl(['When', 'To', 'About', 'Subject', 'File', 'Sent by', ''],
      rows.map(function (m) {
        return ['<span class="m-when">' + when(m.sent_at || m.created_at) + '</span>',
          '<span class="m-to" dir="ltr">' + esc(m.email) + '</span>',
          '<span class="m-d" data-label="About"><span class="m-l">About</span>' + esc(m.order_number || (m.size_request_id ? 'size request' : '-')) + '</span>',
          '<span class="m-sub">' + esc(m.subject) + (m.status === 'failed' ? '<br><small style="color:#c0392b">did not go: ' + esc(m.error || '') + '</small>' : '') + '</span>',
          '<span class="m-d" data-label="File"><span class="m-l">File</span>' + (m.attachment_name ? esc(m.attachment_name) + '<br><small>' + kb(m.attachment_bytes) + '</small>' : '-') + '</span>',
          '<span class="m-d" data-label="Sent by"><span class="m-l">Sent by</span>' + esc(m.sent_by_email || '') + '</span>',
          '<span class="m-acts"><button class="b p m-open" type="button" data-mo="1" aria-expanded="false">Open</button><button class="b" data-read="' + m.id + '">Read</button></span>'];
      }));
    box.querySelectorAll('[data-mo]').forEach(function (b) {
      b.onclick = function () {
        var tr = b.closest('tr'); if (!tr) return;
        var open = tr.classList.toggle('open');
        b.textContent = open ? 'Close' : 'Open';
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
    });
    box.querySelectorAll('[data-read]').forEach(function (b) {
      b.onclick = function () {
        var m = rows.filter(function (x) { return String(x.id) === b.dataset.read; })[0];
        if (m) preview({ to: m.email, subject: m.subject, html: '<div style="background:#fff;padding:20px;font:15px/1.6 system-ui,sans-serif;white-space:pre-line">' + esc(m.body || '') + '</div>', attachment: m.attachment_name || null });
      };
    });
  }

  function tab() {
    return '<div class="card"><h3>Write to a customer</h3>' +
      '<p class="note" style="margin-top:0">Write to any address, or find a customer or an order below to write about it. You see the exact email before it goes, and nothing is sent by itself.</p>' +
      '<div class="mform">' +
        '<label>To any address<input id="mFreeTo" type="email" dir="ltr" placeholder="name@mail.com"></label>' +
        '<label>Their name (optional)<input id="mFreeName" placeholder="Name"></label>' +
        '<button class="b p" id="mFreeGo">Use this address</button>' +
      '</div>' +
      '<p class="note" style="margin:16px 0 6px">Or find a customer or an order, to write about it.</p>' +
      '<div class="mform">' +
        '<label>Find a customer or an order<input id="mq" placeholder="Name, email, phone or order number"></label>' +
        '<button class="b" id="mqGo">Find</button>' +
      '</div>' +
      '<div id="mqRes"></div><div id="mTo"></div>' +
      '<div id="mForm" style="display:none">' +
        '<div class="mform">' +
          '<label>Subject<input id="mSubj" maxlength="150"></label>' +
          '<label>Language<select id="mLang"><option value="en">English</option><option value="ar">العربية</option></select></label>' +
          '<label>Message<textarea id="mBody" rows="8" dir="ltr" placeholder="What you want to tell them."></textarea></label>' +
          '<label>Attach a file (optional, about 4 MB at most)<input type="file" id="mFile"></label>' +
          '<div class="note" id="mFileName"></div>' +
          '<button class="b p" id="mSend">Send the email</button>' +
          '<div class="note" id="mMsg"></div>' +
        '</div>' +
      '</div></div>' +
      '<h3 style="margin:18px 0 6px">Sent to customers</h3><div id="mLog">Loading…</div>';
  }

  function wire() {
    toLine();
    var go = document.getElementById('mqGo'); if (go) go.onclick = find;
    var fg = document.getElementById('mFreeGo'); if (fg) fg.onclick = useFree;
    var q = document.getElementById('mq'); if (q) q.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); find(); } };
    var l = document.getElementById('mLang');
    if (l) l.onchange = function () { LANG = l.value; var b = document.getElementById('mBody'); if (b) { b.dir = LANG === 'ar' ? 'rtl' : 'ltr'; } };
    var f = document.getElementById('mFile');
    if (f) f.onchange = async function () {
      var file = f.files && f.files[0]; var nm = document.getElementById('mFileName');
      ATT = null; if (nm) nm.textContent = '';
      if (!file) return;
      if (file.size > 4400000) { if (nm) nm.textContent = 'That file is too large to email (about 4 MB is the limit).'; f.value = ''; return; }
      try { ATT = await readFile(file); if (ATT.size > MAX) { ATT = null; f.value = ''; if (nm) nm.textContent = 'That file is too large to email.'; return; } if (nm) nm.textContent = file.name + ' · ' + kb(file.size); }
      catch (e) { if (nm) nm.textContent = e.message; }
    };
    var s = document.getElementById('mSend'); if (s) s.onclick = send;
    var form = document.getElementById('mForm'), sbj = document.getElementById('mSubj');
    if (SEL && form) {
      form.style.display = '';
      if (sbj && !sbj.value && SEL.order_number) sbj.value = 'About your order ' + SEL.order_number;
    }
    log();
  }

  /* From the Orders tab: open Messages with that order already chosen. */
  function composeFor(o) {
    if (!o) return;
    SEL = { email: o.email || '', name: o.customer_name || '', order_id: o.id, order_number: o.order_number, size_request_id: null };
    LANG = 'en';
  }

  /* From the Customers tab: what this address has already received, and a way to write again. */
  async function customerBlock(email) {
    var box = document.getElementById('clmail'); if (!box) return;
    if (!email || email.indexOf('@') < 0) { box.innerHTML = ''; return; }
    var r = await sb.from('customer_messages').select('*').ilike('email', email).order('created_at', { ascending: false }).limit(8);
    var rows = r.data || [];
    box.innerHTML = '<div class="card"><h3>Emails to this customer</h3>' +
      '<p style="margin:0 0 8px"><button class="b" id="clMailNew">Write to this customer</button></p>' +
      (rows.length ? rows.map(function (m) {
        return '<div style="border-top:1px solid var(--line);padding:6px 0"><small>' + when(m.sent_at || m.created_at) + ' · ' + esc(m.subject) + '</small>' +
          (m.status === 'failed' ? ' <small style="color:#c0392b">did not go</small>' : '') + '</div>';
      }).join('') : '<p class="note" style="margin:0">Nothing sent to this address yet.</p>') + '</div>';
    var b = document.getElementById('clMailNew');
    if (b) b.onclick = function () {
      SEL = { email: email, name: '', order_id: null, order_number: null, size_request_id: null };
      show('Messages');
    };
  }

  return { tab: tab, wire: wire, composeFor: composeFor, customerBlock: customerBlock, sendSheet: sendSheet };
})();
