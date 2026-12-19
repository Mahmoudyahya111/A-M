// TELEGANT InstaPay: the transfer number by email, and a private upload link for the confirmation.
// Its own function, separate from swift-action, so a problem here can never break order mail.
//
// What it does
//   1. POST {action:'send', order_id} - owner only. Mails that order's customer the InstaPay number
//      to transfer to, the amount, the order number and a private link. Never automatic: the only
//      caller is the "Email transfer instructions" button on an InstaPay order in the admin.
//   2. GET ?t=<token> - the page that link opens. No sign-in. It shows that one order only and takes
//      a photo or PDF of the transfer. An expired or used-up link says what to do instead.
//   3. POST (multipart, token in the query) - stores the receipt in the existing private
//      payment-proofs bucket and writes it to orders.payment_proof, where the admin already shows it.
//      It does not touch payment_status: only the owner's "Confirm payment received" releases the
//      order to manufacturing.
//   4. POST {action:'confirm', order_number, email} - the InstaPay order confirmation email. It is
//      sent from here rather than swift-action so it can tell the customer their transfer details
//      are coming by email. Guest rule is the same as swift-action's: the order number plus the
//      checkout email. Every other payment method still gets its confirmation from swift-action.
//
// The token is 32 random bytes as 64 hex characters. Only its SHA-256 is stored, so the database
// cannot be read back into a working link. It is tied to one order, expires after 14 days, and can
// do exactly one thing: accept a receipt for that order. It cannot read an order, list orders, or
// reach any other row.
//
// Secrets used: SMTP_USER / SMTP_PASS (already set for swift-action), optional RESEND_API_KEY.
// Tests go to mahmoudyahya66@gmail.com only, never to a customer.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const SITE = 'https://mahmoudyahya111.github.io/A-M/';
const LOGO = SITE + 'MEBG-GOLDEN.png';
const WHATSAPP = '+20 110 163 2040';
const DAYS = 14;
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
  'image/heic': 'heic', 'image/heif': 'heif', 'application/pdf': 'pdf',
};
const EXT_OK = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'pdf'];

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const money2 = (n: unknown) => {
  const v = Math.round(Number(n || 0) * 100) / 100;
  const s = v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (Number.isInteger(v) ? s.replace(/\.00$/, '') : s) + ' EGP';
};
const shell = (title: string, inner: string) => `<div style="background:#f4efe3;padding:24px 0;font-family:Arial,Helvetica,sans-serif;color:#2a2114">
 <div style="max-width:640px;margin:auto;background:#ffffff;border-radius:10px;overflow:hidden">
  <div style="background:#111;padding:24px;text-align:center"><img src="${LOGO}" alt="TELEGANT" height="64" style="height:64px"><div style="color:#c9a24b;letter-spacing:4px;font-size:11px;margin-top:8px">DEFINED BY ELEGANCE</div></div>
  <div style="padding:28px"><h2 style="margin:0 0 16px;font-weight:600">${title}</h2>${inner}</div>
  <div style="background:#111;color:#bbb;padding:14px;text-align:center;font-size:12px">TELEGANT · mahmoudyahya66@gmail.com · ${WHATSAPP}</div></div></div>`;

/* ---------- tokens ---------- */
const sha256 = async (s: string) => {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
};
const newToken = () =>
  [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');

/* ---------- mail ---------- */
type Cfg = { types?: Record<string, boolean>; provider?: string; from_name?: string; from_email?: string };
async function mail(to: string, subject: string, html: string, cfg: Cfg, kind: string) {
  if (cfg.types && cfg.types[kind] === false) return false; // owner switched this type off
  const name = (cfg.from_name || 'TELEGANT').replace(/[<>"\r\n]/g, '').slice(0, 60) || 'TELEGANT';
  const user = Deno.env.get('SMTP_USER');
  if (cfg.provider === 'resend' && Deno.env.get('RESEND_API_KEY') && cfg.from_email) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + Deno.env.get('RESEND_API_KEY'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `${name} <${cfg.from_email}>`, to: [to], subject, html }),
    });
    if (!r.ok) throw new Error('Resend error ' + r.status);
    return true;
  }
  if (!user || !Deno.env.get('SMTP_PASS')) throw new Error('Mail is not configured');
  const c = new SMTPClient({
    connection: {
      hostname: 'smtp.gmail.com', port: 465, tls: true,
      auth: { username: user, password: Deno.env.get('SMTP_PASS') },
    },
  });
  await c.send({ from: `${name} <${user}>`, to, subject, content: 'auto', html, headers: { 'Reply-To': user } });
  await c.close();
  return true;
}

/* ---------- the page the link opens ---------- */
const T = {
  en: {
    dir: 'ltr', lang: 'English', other: 'العربية',
    title: 'Send your transfer confirmation',
    order: 'Order', amount: 'Amount to transfer', to: 'InstaPay number',
    ref: 'Transfer reference (optional)', file: 'Photo or PDF of the transfer (up to 5 MB)',
    send: 'Send confirmation',
    help: 'If you have not transferred yet, transfer the amount above first, then send us the confirmation here.',
    expired_h: 'This link has expired',
    expired: 'For your security the link only works for a limited time. Reply to the email we sent you, or message us on WhatsApp, and we will send you a new one.',
    done_h: 'Already confirmed',
    done: 'We have already confirmed the payment for this order. There is nothing left to do.',
    ok_h: 'Thank you, we have it',
    ok: 'We received your transfer confirmation. We will check it and start making your order. You can close this page.',
    bad_h: 'That did not go through',
    contact: 'WhatsApp', email: 'Email',
  },
  ar: {
    dir: 'rtl', lang: 'العربية', other: 'English',
    title: 'أرسل تأكيد التحويل',
    order: 'الطلب', amount: 'المبلغ المطلوب تحويله', to: 'رقم إنستاباي',
    ref: 'رقم عملية التحويل (اختياري)', file: 'صورة أو ملف PDF للتحويل (حتى ٥ ميجابايت)',
    send: 'إرسال التأكيد',
    help: 'إذا لم تكن حوّلت بعد، حوّل المبلغ أعلاه أولاً ثم أرسل لنا التأكيد من هنا.',
    expired_h: 'انتهت صلاحية هذا الرابط',
    expired: 'لأمانك، الرابط يعمل لمدة محدودة فقط. ردّ على الرسالة التي أرسلناها لك أو راسلنا على واتساب وسنرسل لك رابطاً جديداً.',
    done_h: 'تم التأكيد بالفعل',
    done: 'لقد أكدنا استلام المبلغ لهذا الطلب بالفعل، ولا يوجد شيء آخر مطلوب.',
    ok_h: 'شكراً، وصلنا',
    ok: 'استلمنا تأكيد التحويل. سنراجعه ونبدأ تصنيع طلبك. يمكنك إغلاق هذه الصفحة.',
    bad_h: 'لم يتم الإرسال',
    contact: 'واتساب', email: 'البريد',
  },
} as const;

function page(lang: 'en' | 'ar', inner: string, token?: string) {
  const t = T[lang];
  const other: 'en' | 'ar' = lang === 'en' ? 'ar' : 'en';
  const toggle = token
    ? `<a href="?t=${token}&lang=${other}" style="color:#c9a24b;text-decoration:none;font-weight:bold">${t.other}</a>`
    : '';
  return `<!doctype html><html lang="${lang}" dir="${t.dir}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<title>${esc(t.title)} · TELEGANT</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#f4efe3;font-family:Arial,Helvetica,sans-serif;color:#2a2114;line-height:1.55}
  .wrap{max-width:560px;margin:0 auto;padding:0 14px 40px}
  .head{background:#111;padding:22px;text-align:center;border-radius:0 0 10px 10px}
  .head img{height:56px}
  .head .tag{color:#c9a24b;letter-spacing:4px;font-size:10px;margin-top:6px}
  .card{background:#fff;border-radius:10px;padding:20px;margin-top:16px;box-shadow:0 1px 2px rgba(0,0,0,.06)}
  h1{font-size:19px;margin:0 0 14px}
  .kv{width:100%;border-collapse:collapse;font-size:14px;margin:0 0 14px}
  .kv td{padding:7px 0;border-bottom:1px solid #eee;vertical-align:top}
  .kv td:first-child{color:#666;width:44%}
  label{display:block;font-size:13px;font-weight:600;margin:14px 0 6px}
  input[type=text]{width:100%;padding:11px 12px;border:1px solid #d9d2c2;border-radius:8px;font:inherit;font-size:15px;background:#fff}
  input[type=file]{width:100%;padding:10px;border:1px dashed #c9a24b;border-radius:8px;font:inherit;font-size:13px;background:#fff}
  button{width:100%;margin-top:18px;padding:14px;border:0;border-radius:8px;background:#c9a24b;color:#111;font:inherit;font-size:15px;font-weight:bold;cursor:pointer}
  button:active{transform:scale(.99)}
  .note{font-size:12px;color:#666;margin-top:12px}
  .err{background:#fdecea;border:1px solid #d9534f;color:#8a1c14;border-radius:8px;padding:10px 12px;font-size:13px;margin:0 0 10px}
  .foot{text-align:center;font-size:12px;color:#7a7161;margin-top:18px}
  .foot a{color:#7a7161}
  .num{font-size:20px;font-weight:bold;letter-spacing:.5px}
</style></head><body>
<div class="head"><img src="${LOGO}" alt="TELEGANT"><div class="tag">DEFINED BY ELEGANCE</div></div>
<div class="wrap"><div class="card">${inner}</div>
<div class="foot">TELEGANT · <a href="https://wa.me/201101632040">${esc(t.contact)} ${WHATSAPP}</a> · <a href="mailto:mahmoudyahya66@gmail.com">${esc(t.email)}</a>${toggle ? ' · ' + toggle : ''}</div></div>
</body></html>`;
}

function formPage(lang: 'en' | 'ar', token: string, order: { order_number: string; total: number; handle: string }, error = '') {
  const t = T[lang];
  return page(lang, `<h1>${esc(t.title)}</h1>
 ${error ? `<p class="err">${esc(error)}</p>` : ''}
 <table class="kv">
  <tr><td>${esc(t.order)}</td><td><b>${esc(order.order_number)}</b></td></tr>
  <tr><td>${esc(t.amount)}</td><td><b>${money2(order.total)}</b></td></tr>
  <tr><td>${esc(t.to)}</td><td><span class="num">${esc(order.handle)}</span></td></tr>
 </table>
 <p class="note">${esc(t.help)}</p>
 <form method="post" enctype="multipart/form-data" action="?t=${token}&lang=${lang}">
  <label for="ref">${esc(t.ref)}</label>
  <input type="text" id="ref" name="ref" maxlength="80" autocomplete="off">
  <label for="file">${esc(t.file)}</label>
  <input type="file" id="file" name="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf" required>
  <button type="submit">${esc(t.send)}</button>
 </form>`, token);
}

function messagePage(lang: 'en' | 'ar', heading: string, text: string, token?: string) {
  return page(lang, `<h1>${esc(heading)}</h1><p style="font-size:14px;margin:0">${esc(text)}</p>`, token);
}

/* best effort, per running copy of the function: a token may try ten uploads an hour */
const tries = new Map<string, number[]>();

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = new URL(req.url);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const langOf = (v: string | null): 'en' | 'ar' => (String(v || '').toLowerCase() === 'ar' ? 'ar' : 'en');

  /* ================= the page the link opens ================= */
  if (req.method === 'GET') {
    const token = url.searchParams.get('t') || '';
    const lang = langOf(url.searchParams.get('lang'));
    const html = (body: string, status = 200) =>
      new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' } });
    if (!/^[a-f0-9]{64}$/.test(token)) return html(messagePage(lang, T[lang].expired_h, T[lang].expired), 404);

    const { data: link } = await db.from('instapay_links').select('*').eq('token_hash', await sha256(token)).maybeSingle();
    if (!link) return html(messagePage(lang, T[lang].expired_h, T[lang].expired), 404);

    const { data: order } = await db.from('orders').select('id,order_number,total,payment_status,deleted_at').eq('id', link.order_id).maybeSingle();
    if (!order || order.deleted_at) return html(messagePage(lang, T[lang].expired_h, T[lang].expired), 404);
    if (order.payment_status === 'received') return html(messagePage(lang, T[lang].done_h, T[lang].done));
    if (new Date(link.expires_at).getTime() < Date.now()) return html(messagePage(lang, T[lang].expired_h, T[lang].expired, token), 410);

    const { data: ip } = await db.from('site_settings').select('value').eq('key', 'instapay').maybeSingle();
    const handle = String((ip && ip.value && ip.value.handle) || '');
    return html(formPage(lang, token, { order_number: order.order_number, total: Number(order.total), handle }));
  }

  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);

  /* ================= upload from the page ================= */
  const ctype = req.headers.get('content-type') || '';
  if (ctype.includes('multipart/form-data')) {
    const token = url.searchParams.get('t') || '';
    const lang = langOf(url.searchParams.get('lang'));
    const html = (body: string, status = 200) =>
      new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' } });
    const back = async (msg: string) => {
      const { data: link } = await db.from('instapay_links').select('*').eq('token_hash', await sha256(token)).maybeSingle();
      const { data: o } = link ? await db.from('orders').select('order_number,total').eq('id', link.order_id).maybeSingle() : { data: null };
      const { data: ip } = await db.from('site_settings').select('value').eq('key', 'instapay').maybeSingle();
      return html(formPage(lang, token, { order_number: o?.order_number || '', total: Number(o?.total || 0), handle: String((ip && ip.value && ip.value.handle) || '') }, msg), 400);
    };
    if (!/^[a-f0-9]{64}$/.test(token)) return html(messagePage(lang, T[lang].expired_h, T[lang].expired), 404);

    const hash = await sha256(token);
    const { data: link } = await db.from('instapay_links').select('*').eq('token_hash', hash).maybeSingle();
    if (!link) return html(messagePage(lang, T[lang].expired_h, T[lang].expired), 404);

    const now = Date.now();
    const mine = (tries.get(hash) || []).filter((t) => now - t < 3600000);
    if (mine.length >= 10) return html(messagePage(lang, T[lang].bad_h, T[lang].expired), 429);
    mine.push(now);
    tries.set(hash, mine);

    const { data: order } = await db.from('orders').select('id,order_number,payment_status,deleted_at,payment_ref').eq('id', link.order_id).maybeSingle();
    if (!order || order.deleted_at) return html(messagePage(lang, T[lang].expired_h, T[lang].expired), 404);
    if (order.payment_status === 'received') return html(messagePage(lang, T[lang].done_h, T[lang].done));
    if (new Date(link.expires_at).getTime() < now) return html(messagePage(lang, T[lang].expired_h, T[lang].expired, token), 410);

    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      return back(lang === 'ar' ? 'لم نتمكن من قراءة الملف. حاول مرة أخرى.' : 'We could not read that file. Please try again.');
    }
    const file = form.get('file');
    const ref = String(form.get('ref') || '').trim().slice(0, 80);
    if (!(file instanceof File) || file.size === 0)
      return back(lang === 'ar' ? 'اختر صورة أو ملف PDF للتحويل.' : 'Please choose a photo or PDF of the transfer.');
    if (file.size > MAX_BYTES)
      return back(lang === 'ar' ? 'الملف أكبر من ٥ ميجابايت. اختر ملفاً أصغر.' : 'That file is larger than 5 MB. Please choose a smaller one.');

    const ext = (String(file.name || '').split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const type = (file.type || '').toLowerCase();
    if (!TYPES[type] && !EXT_OK.includes(ext))
      return back(lang === 'ar' ? 'المسموح صورة (JPG أو PNG) أو ملف PDF.' : 'Only a photo (JPG or PNG) or a PDF is accepted.');
    const useExt = TYPES[type] || (ext === 'jpeg' ? 'jpg' : ext);
    const path = `instapay/${order.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${useExt}`;

    const up = await db.storage.from('payment-proofs').upload(path, file, {
      contentType: TYPES[type] ? type : useExt === 'pdf' ? 'application/pdf' : 'image/' + useExt,
      upsert: false,
    });
    if (up.error) {
      console.error('upload failed', up.error.message);
      return back(lang === 'ar' ? 'تعذّر رفع الملف. حاول مرة أخرى بعد قليل.' : 'We could not store that file. Please try again in a moment.');
    }

    const patch: Record<string, unknown> = { payment_proof: path };
    if (ref) patch.payment_ref = ref;
    const upd = await db.from('orders').update(patch).eq('id', order.id);
    if (upd.error) {
      console.error('order update failed', upd.error.message);
      return back(lang === 'ar' ? 'وصل الملف لكن تعذّر ربطه بالطلب. راسلنا على واتساب.' : 'The file arrived but we could not attach it to the order. Please message us on WhatsApp.');
    }
    await db.from('instapay_links').update({
      uploads: (link.uploads || 0) + 1,
      last_upload_at: new Date().toISOString(),
    }).eq('id', link.id);

    return html(messagePage(lang, T[lang].ok_h, T[lang].ok + ' (' + order.order_number + ')'));
  }

  /* ================= JSON actions ================= */
  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return json({ ok: false, error: 'body' }, 400);
  }

  const { data: cf } = await db.from('order_mail_cfg').select('*').eq('id', 1).maybeSingle();
  const cfg: Cfg = cf || {};
  const action = String(b.action || '');

  /* ---- the InstaPay order confirmation ---- */
  if (action === 'confirm') {
    const num = String(b.order_number || '').trim();
    if (!num) return json({ ok: false, error: 'order_number' }, 400);
    const { data: o } = await db.from('orders').select('*').eq('order_number', num.toUpperCase()).maybeSingle();
    if (!o) return json({ ok: false, error: 'not_found' }, 404);

    const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user } } = await db.auth.getUser(token);
    if (user) {
      const { data: me } = await db.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
      if (o.user_id !== user.id && !(me?.role === 'owner' && me?.status === 'approved'))
        return json({ ok: false, error: 'not_your_order' }, 403);
    } else {
      // the guest rule swift-action uses: the order number plus the checkout email
      if (o.user_id || !b.email || String(b.email).trim().toLowerCase() !== String(o.email || '').trim().toLowerCase())
        return json({ ok: false, error: 'not_your_order' }, 403);
    }
    if (o.confirm_sent) return json({ ok: true, skipped: true });
    if (!o.email) return json({ ok: false, error: 'no_email' }, 400);

    const rows = (Array.isArray(o.items) ? o.items : []).map((x: Record<string, unknown>) => {
      const d = (x.sizeDetail || {}) as Record<string, unknown>;
      const size = x.size === 'Custom' || d.label === 'Custom'
        ? `Custom (chest ${d.chest}, length ${d.length}, shoulder ${d.shoulder} cm)`
        : String(x.size || '');
      const q = Number(x.qty || 1), p = Number(x.price || 0);
      return `<tr><td style="padding:9px 6px;border-bottom:1px solid #eee">${esc(x.name || x.color)}${size ? `<br><span style="color:#777;font-size:12px">${esc(size)}</span>` : ''}</td>
   <td style="padding:9px 6px;border-bottom:1px solid #eee;text-align:center">${q}</td><td style="padding:9px 6px;border-bottom:1px solid #eee;text-align:right">${money2(p)}</td><td style="padding:9px 6px;border-bottom:1px solid #eee;text-align:right">${money2(p * q)}</td></tr>`;
    }).join('');
    const table = `<table style="width:100%;border-collapse:collapse;font-size:14px"><tr style="background:#f4efe3"><th style="padding:8px 6px;text-align:left">Item</th><th style="padding:8px 6px">Qty</th><th style="padding:8px 6px;text-align:right">Price</th><th style="padding:8px 6px;text-align:right">Total</th></tr>${rows}</table>
 <table style="width:100%;font-size:14px;margin-top:10px"><tr><td style="text-align:right">Items</td><td style="text-align:right;width:130px">${money2(o.subtotal ?? o.total)}</td></tr>
 <tr><td style="text-align:right">Shipping${o.express ? ' (express)' : ''}</td><td style="text-align:right">${Number(o.delivery_fee) ? money2(o.delivery_fee) : 'Free'}</td></tr>
${Number(o.discount_amount) > 0 ? ` <tr><td style="text-align:right">Discount${o.discount_code ? ' (' + esc(o.discount_code) + ')' : ''}</td><td style="text-align:right">-${money2(o.discount_amount)}</td></tr>` : ''}
${Number(o.instapay_fee_discount) > 0 ? ` <tr><td style="text-align:right">InstaPay fee discount</td><td style="text-align:right">-${money2(o.instapay_fee_discount)}</td></tr>` : ''}
 <tr><td style="text-align:right;font-weight:bold;font-size:16px">Total</td><td style="text-align:right;font-weight:bold;font-size:16px">${money2(o.total)}</td></tr></table>`;

    const payLine = o.payment_status === 'awaiting'
      ? `<p style="background:#fff7e0;padding:12px;border-radius:6px"><b>Next step - InstaPay:</b> watch your inbox. We will email you the InstaPay number to transfer to, with a private link to send us your transfer confirmation. We start making your order as soon as we confirm the money arrived.</p>`
      : '';
    const sent = await mail(o.email, `Order confirmed ${o.order_number}`,
      shell('Thank you for your order!', `<p>Your order number is <b>${esc(o.order_number)}</b>. We will email you at every step.</p>${table}
         <p style="font-size:14px"><b>Payment:</b> InstaPay<br><b>Delivery date:</b> ${esc(o.delivery_date || '-')}</p>${payLine}
         <p>Track it any time: <a href="${SITE}my-orders.html">My orders</a></p>`), cfg, 'confirm');
    if (sent) await db.from('orders').update({ confirm_sent: true }).eq('id', o.id);
    return json({ ok: true, emailed: sent });
  }

  /* ---- send the transfer instructions (owner only) ---- */
  if (action !== 'send') return json({ ok: false, error: 'action' }, 400);

  const bearer = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const { data: { user } } = await db.auth.getUser(bearer);
  if (!user) return json({ ok: false, error: 'not_signed_in' }, 401);
  const { data: me } = await db.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
  if (!(me?.role === 'owner' && me?.status === 'approved')) return json({ ok: false, error: 'Only the owner can send this email' }, 403);

  const orderId = Number(b.order_id);
  if (!Number.isFinite(orderId) || orderId <= 0) return json({ ok: false, error: 'order_id' }, 400);
  const { data: o } = await db.from('orders').select('*').eq('id', orderId).maybeSingle();
  if (!o || o.deleted_at) return json({ ok: false, error: 'Order not found' });
  if (o.payment_method !== 'instapay_now') return json({ ok: false, error: 'This order does not pay by InstaPay in advance' });
  if (o.payment_status !== 'awaiting') return json({ ok: false, error: 'This order is already marked paid' });
  if (!o.email) return json({ ok: false, error: 'This order has no email address' });

  const { data: ip } = await db.from('site_settings').select('value').eq('key', 'instapay').maybeSingle();
  const handle = String((ip && ip.value && ip.value.handle) || '').trim();
  if (!handle) return json({ ok: false, error: 'No InstaPay number is saved yet. Add it at the top of the Orders tab.' });

  const token = newToken();
  const expires = new Date(Date.now() + DAYS * 86400000).toISOString();
  const ins = await db.from('instapay_links').insert({
    order_id: o.id, token_hash: await sha256(token), created_by: user.id, expires_at: expires,
  }).select('id').single();
  if (ins.error) return json({ ok: false, error: ins.error.message }, 500);

  const link = `${Deno.env.get('SUPABASE_URL')}/functions/v1/instapay-receipt?t=${token}`;
  const fee = Number(o.instapay_fee_discount) || 0;
  const inner = `<p style="margin:0 0 14px">Thank you for your order <b>${esc(o.order_number)}</b>. Please transfer <b style="font-size:17px">${money2(o.total)}</b> by InstaPay to:</p>
 <p style="margin:0 0 6px;font-size:22px;font-weight:bold;letter-spacing:.5px">${esc(handle)}</p>
 ${fee > 0 ? `<p style="margin:0 0 14px;color:#666;font-size:13px">We cover the InstaPay transfer fee of ${money2(fee)}, so send exactly ${money2(o.total)}.</p>` : ''}
 <p style="margin:16px 0 8px">Then send us your confirmation - a photo or PDF of the transfer - using your private link:</p>
 <p style="margin:0 0 16px"><a href="${link}" style="background:#c9a24b;color:#111;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:bold;display:inline-block">Send my transfer confirmation</a></p>
 <table style="width:100%;border-collapse:collapse;font-size:14px"><tr><td style="padding:7px 0;color:#666;width:42%;border-bottom:1px solid #eee">Order</td><td style="padding:7px 0;border-bottom:1px solid #eee"><b>${esc(o.order_number)}</b></td></tr>
 <tr><td style="padding:7px 0;color:#666;border-bottom:1px solid #eee">Amount to transfer</td><td style="padding:7px 0;border-bottom:1px solid #eee"><b>${money2(o.total)}</b></td></tr>
 <tr><td style="padding:7px 0;color:#666;border-bottom:1px solid #eee">InstaPay number</td><td style="padding:7px 0;border-bottom:1px solid #eee"><b>${esc(handle)}</b></td></tr></table>
 <p style="margin:16px 0 0;font-size:13px;color:#666">This link is for this order only and works for ${DAYS} days. If it expires, reply to this email and we will send a new one.</p>
 <p style="margin:10px 0 0;font-size:14px">We start making your order as soon as we confirm the money arrived.</p>`;

  try {
    const sent = await mail(o.email, `InstaPay transfer details for order ${o.order_number}`,
      shell('Your InstaPay transfer details', inner), cfg, 'confirm');
    if (!sent) {
      await db.from('instapay_links').delete().eq('id', ins.data.id);
      return json({ ok: false, error: 'The order confirmation email is switched off in Settings, so nothing was sent.' });
    }
  } catch (e) {
    await db.from('instapay_links').delete().eq('id', ins.data.id);
    console.error('send failed', (e as Error).message);
    return json({ ok: false, error: 'The email could not be sent. Try again in a moment.' }, 500);
  }

  await db.from('instapay_links').update({ sent_at: new Date().toISOString(), sent_to: o.email }).eq('id', ins.data.id);
  // the link goes back to the owner only: if the email is lost he can send it on, and a test can
  // follow the same link the customer got. It is never shown on the site and never returned to anyone else.
  return json({ ok: true, to: o.email, expires_at: expires, link });
});
