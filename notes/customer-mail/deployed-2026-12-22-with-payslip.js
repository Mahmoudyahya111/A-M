// TELEGANT customer mail: the emails the owner writes to a customer himself.
//
// Two callers, one function, because both need the same thing: the store's own sender, an optional
// attachment, and a record of what went out.
//   - the Size tab, sending the measurement sheet as a PDF
//   - the Messages tab, a written message to a customer or about an order
//
// Its own function, separate from swift-action, so a problem here can never break order mail.
//
// Who may call it: the owner, and an account the owner gave the Size tab to, and that account only
// for the sheet. Nothing is sent by itself: every send is one press in the admin, the admin first
// asks this function for a preview, and what is previewed is built by the same code that sends.
//
// Sending uses the same setup as order mail: order_mail_cfg (provider, sender name, Resend address)
// and the same SMTP secrets, so there is no second sender to configure or keep alive.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const reply = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const SITE = 'https://mahmoudyahya111.github.io/A-M/';
const LOGO = SITE + 'MEBG-GOLDEN.png';
const MAX_ATTACHMENT = 6_000_000; // base64 characters, about 4.4 MB of file
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

// The branded wrapper, the same one order mail uses, with the reading direction of the message.
const shell = (title: string, inner: string, ar: boolean) => `<div dir="${ar ? 'rtl' : 'ltr'}" style="background:#f4efe3;padding:24px 0;font-family:Arial,Helvetica,sans-serif;color:#2a2114">
 <div style="max-width:640px;margin:auto;background:#ffffff;border-radius:10px;overflow:hidden">
  <div style="background:#111;padding:24px;text-align:center"><img src="${LOGO}" alt="TELEGANT" height="64" style="height:64px"><div style="color:#c9a24b;letter-spacing:4px;font-size:11px;margin-top:8px">DEFINED BY ELEGANCE</div></div>
  <div style="padding:28px;text-align:${ar ? 'right' : 'left'}"><h2 style="margin:0 0 16px;font-weight:600">${title}</h2>${inner}</div>
  <div style="background:#111;color:#bbb;padding:14px;text-align:center;font-size:12px" dir="ltr">TELEGANT · mahmoudyahya66@gmail.com · +20 110 163 2040</div></div></div>`;

type Att = { filename: string; content: string; contentType: string } | null;

/* The plain-text half is the words themselves, never derived from the HTML: stripping tags leaves a
   space at the end of every line the writer typed, and the mail server encodes that space as "=20". */
async function send(to: string, subject: string, html: string, text: string, att: Att) {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: cf } = await db.from('order_mail_cfg').select('*').eq('id', 1).maybeSingle();
  const cfg = cf || { provider: 'gmail', from_name: 'TELEGANT', from_email: '' };
  const name = String(cfg.from_name || 'TELEGANT').replace(/[<>"\r\n]/g, '').slice(0, 60) || 'TELEGANT';

  if (cfg.provider === 'resend' && Deno.env.get('RESEND_API_KEY') && cfg.from_email) {
    const body: Record<string, unknown> = { from: `${name} <${cfg.from_email}>`, to: [to], subject, html, text };
    if (att) body.attachments = [{ filename: att.filename, content: att.content }];
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + Deno.env.get('RESEND_API_KEY'), 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      throw new Error('Resend refused the message (' + r.status + ')' + (t ? ': ' + t.slice(0, 200) : ''));
    }
    return;
  }

  const user = Deno.env.get('SMTP_USER');
  if (!user) throw new Error('No sending account is set up yet: add SMTP_USER and SMTP_PASS to the function secrets.');
  const c = new SMTPClient({
    connection: { hostname: 'smtp.gmail.com', port: 465, tls: true, auth: { username: user, password: Deno.env.get('SMTP_PASS') } }
  });
  try {
    await c.send({
      from: `${name} <${user}>`,
      to,
      subject,
      content: text,
      html,
      ...(att
        ? { attachments: [{ filename: att.filename, content: att.content, contentType: att.contentType, encoding: 'base64' as const }] }
        : {})
    });
  } finally {
    try {
      await c.close();
    } catch { /* already closed */ }
  }
}

/* The sheet email, in the customer's own language. The words live here and nowhere else, so what
   the admin previews is exactly what the customer receives.

   This is the wording he approved on 17 Dec 2026: the size he is making and the four measurements
   the customer can check at a glance are printed in the message itself, not only inside the PDF, so
   the email answers "what size am I" without the attachment being opened. The Arabic is the same
   message in his voice, right to left. */
const SHEET = {
  en: {
    subject: 'Your measurements - TELEGANT',
    title: 'Your measurements',
    hello: 'Hello,',
    intro: 'Thank you for asking us for your size. Your measurements are in the attached sheet, and this is the size we are making for you.',
    size: 'Size',
    rows: [['chest', 'Chest width (flat)'], ['length', 'Body length'], ['shoulder', 'Shoulder'], ['sleeve', 'Sleeve']],
    cut: 'Every piece is cut and sewn to these numbers, with a tolerance of 1 cm either way.',
    fix: 'If anything looks wrong, reply to this email and we will fix it before we cut.'
  },
  ar: {
    subject: 'مقاساتك - TELEGANT',
    title: 'مقاساتك',
    hello: 'أهلاً بك،',
    intro: 'شكراً لطلب مقاسك. مقاساتك في الورقة المرفقة، وهذا هو المقاس الذي نصنعه لك.',
    size: 'المقاس',
    rows: [['chest', 'عرض الصدر (مسطح)'], ['length', 'طول الجسم'], ['shoulder', 'عرض الكتف'], ['sleeve', 'طول الكم']],
    cut: 'كل قطعة تُقص وتُخاط على هذه الأرقام، بتفاوت 1 سم زيادة أو نقصان.',
    fix: 'لو أي رقم غير صحيح، رد على هذه الرسالة وسنصلحه قبل القص.'
  }
};
const sheetMail = (ar: boolean, size: string, m: Record<string, unknown>) => {
  const t = SHEET[ar ? 'ar' : 'en'];
  /* only the numbers that exist are printed: a request saved with a gap never prints "undefined cm" */
  const rows: Array<[string, string]> = [];
  if (size) rows.push([t.size, size]);
  for (const [k, label] of t.rows) {
    const v = Number((m || {})[k]);
    if (Number.isFinite(v) && v > 0) rows.push([label, v + ' cm']);
  }
  const table = rows.length
    ? '<table style="border-collapse:collapse;margin:0 0 14px;font-size:15px">' +
      rows.map(([k, v]) => `<tr><td style="padding:4px 14px 4px 0;color:#6b5b3a">${esc(k)}</td><td style="padding:4px 0"><b dir="ltr">${esc(v)}</b></td></tr>`).join('') +
      '</table>'
    : '';
  return {
    subject: t.subject,
    html: shell(
      esc(t.title),
      `<p style="margin:0 0 12px">${esc(t.hello)}</p><p style="margin:0 0 14px">${esc(t.intro)}</p>${table}` +
        `<p style="margin:0 0 12px">${esc(t.cut)}</p><p style="margin:0">${esc(t.fix)}</p>`,
      ar
    ),
    text: [t.hello, '', t.intro, '', ...rows.map(([k, v]) => k + ': ' + v), '', t.cut, '', t.fix].join('\n')
  };
};

const composeMail = (subject: string, text: string, ar: boolean, order: Record<string, unknown> | null) => {
  const inner =
    `<div style="white-space:pre-line;font-size:15px;line-height:1.65">${esc(text)}</div>` +
    (order
      ? `<p style="color:#777;font-size:12px;margin-top:20px">${ar ? 'بخصوص الطلب' : 'About order'} <b dir="ltr">${esc(order.order_number)}</b> · <a href="${SITE}my-orders.html">${ar ? 'تابع طلبك' : 'track it here'}</a></p>`
      : '');
  return { subject, html: shell(esc(subject), inner, ar) };
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ ok: false, error: 'method' }, 405);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const { data: { user } } = await db.auth.getUser(jwt);
  if (!user) return reply({ ok: false, error: 'Sign in again: this page is only for the owner.' }, 401);

  const { data: me } = await db.from('profiles').select('role,status,email').eq('id', user.id).maybeSingle();
  const owner = me?.role === 'owner' && me?.status === 'approved';
  let sheetOnly = false;
  if (!owner) {
    const { data: acc } = await db.from('size_tab_access').select('user_id').eq('user_id', user.id).maybeSingle();
    sheetOnly = !!acc;
  }
  if (!owner && !sheetOnly) return reply({ ok: false, error: 'Not allowed' }, 403);
  const by = String(me?.email || user.email || '');

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return reply({ ok: false, error: 'body' }, 400);
  }

  try {
    const ar = String(b.lang || 'en').toLowerCase() === 'ar';

    /* ---------- the measurement sheet ---------- */
    if (b.action === 'size' || (b.action === 'preview' && b.kind === 'size')) {
      const id = String(b.id || '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) return reply({ ok: false, error: 'No such request.' });
      const { data: r } = await db.from('pattern_measures').select('*').eq('id', id).maybeSingle();
      if (!r) return reply({ ok: false, error: 'That request could not be found. Reload the Size tab.' });
      const to = String(r.email || '').trim();
      if (!to || !EMAIL_RE.test(to)) {
        return reply({ ok: false, error: 'This request has no usable email address on it, so there is nothing to send to.' });
      }
      const filename = String(b.filename || 'telegant-measurements.pdf').replace(/[^\w.\-]+/g, '-').slice(-80);
      /* the numbers the preview and the send both read: what the admin is looking at is what goes,
         whether they are the ones just typed on the page or the ones already saved on the request */
      const meas = (b.measures && typeof b.measures === 'object')
        ? (b.measures as Record<string, unknown>)
        : ((r.measures && typeof r.measures === 'object') ? (r.measures as Record<string, unknown>) : {});
      const sizeLabel = String(b.size || r.size || r.suggested_size || '').toUpperCase();
      const mail = sheetMail(String(r.lang || 'en').toLowerCase() === 'ar', sizeLabel, meas);

      if (b.action === 'preview') return reply({ ok: true, to, subject: mail.subject, html: mail.html, filename });

      const pdf = String(b.pdf || '');
      if (!pdf || pdf.length < 1000) return reply({ ok: false, error: 'The sheet was not built. Fill the ten measurements and build it again.' });
      if (pdf.length > MAX_ATTACHMENT) return reply({ ok: false, error: 'That sheet is too large to email.' });

      let failed = '';
      try {
        await send(to, mail.subject, mail.html, mail.text + '\n\n' + filename + '\n\nTELEGANT · mahmoudyahya66@gmail.com · +20 110 163 2040', { filename, content: pdf, contentType: 'application/pdf' });
      } catch (e) {
        failed = (e as Error).message || 'The mail server refused the message.';
      }
      const now = new Date().toISOString();
      const bytes = Math.round((pdf.length * 3) / 4);
      await db.from('customer_messages').insert({
        email: to,
        size_request_id: r.id,
        kind: 'size',
        lang: String(r.lang || 'en').toLowerCase() === 'ar' ? 'ar' : 'en',
        subject: mail.subject,
        body: mail.text,
        attachment_name: filename,
        attachment_bytes: bytes,
        status: failed ? 'failed' : 'sent',
        error: failed || null,
        sent_by: user.id,
        sent_by_email: by,
        sent_at: failed ? null : now
      });
      if (failed) return reply({ ok: false, error: 'The email did not go: ' + failed });
      await db.from('pattern_measures').update({
        status: 'sent',
        status_at: now,
        status_by: user.id,
        status_by_email: by,
        sent_at: now,
        sent_to: to,
        /* the numbers that were on the sheet, kept with it: a later edit to the request must not
           rewrite the record of what the customer actually received */
        pdf: {
          name: filename,
          bytes,
          sent_at: now,
          size: String(b.size || r.size || '').toUpperCase() || null,
          measures: (b.measures && typeof b.measures === 'object') ? b.measures : (r.measures || null)
        }
      }).eq('id', r.id);
      return reply({ ok: true, to, at: now });
    }

    /* ---------- a written message ---------- */
    if (b.action === 'compose' || b.action === 'preview') {
      if (!owner) return reply({ ok: false, error: 'Only the owner can write to a customer.' });
      const subject = String(b.subject || '').trim().slice(0, 150);
      const text = String(b.body || '').trim().slice(0, 8000);
      if (!subject || !text) return reply({ ok: false, error: 'Write a subject and a message.' });

      let order: Record<string, unknown> | null = null;
      if (b.order_id) {
        const { data: o } = await db.from('orders').select('id,order_number,email,customer_name').eq('id', Number(b.order_id)).maybeSingle();
        if (!o) return reply({ ok: false, error: 'That order could not be found.' });
        order = o as Record<string, unknown>;
      }
      const to = String(b.to || order?.email || '').trim();
      if (!to || !EMAIL_RE.test(to)) return reply({ ok: false, error: 'There is no usable email address for this customer.' });
      if (order && String(order.email || '').trim().toLowerCase() !== to.toLowerCase()) {
        return reply({ ok: false, error: 'The order belongs to ' + String(order.email) + ', not ' + to + '. Check the address before sending.' });
      }

      const mail = composeMail(subject, text, ar, order);
      const plain = text +
        (order ? '\n\n' + (ar ? 'بخصوص الطلب ' : 'About order ') + String(order.order_number) + '\n' + SITE + 'my-orders.html' : '') +
        '\n\nTELEGANT · mahmoudyahya66@gmail.com · +20 110 163 2040';
      if (b.action === 'preview') return reply({ ok: true, to, subject: mail.subject, html: mail.html });

      let att: Att = null;
      if (b.attachment && typeof b.attachment === 'object') {
        const a = b.attachment as Record<string, unknown>;
        const data = String(a.data || '');
        if (!data) return reply({ ok: false, error: 'The file could not be read. Choose it again.' });
        if (data.length > MAX_ATTACHMENT) return reply({ ok: false, error: 'That file is too large to email (about 4 MB is the limit).' });
        att = {
          filename: String(a.name || 'attachment').replace(/[^\w.\-]+/g, '-').slice(-80),
          content: data,
          contentType: String(a.type || 'application/octet-stream')
        };
      }

      let failed = '';
      try {
        await send(to, mail.subject, mail.html, plain, att);
      } catch (e) {
        failed = (e as Error).message || 'The mail server refused the message.';
      }
      const now = new Date().toISOString();
      await db.from('customer_messages').insert({
        email: to,
        customer_name: order ? String(order.customer_name || '') || null : (String(b.customer_name || '').trim().slice(0, 120) || null),
        order_id: order ? Number(order.id) : null,
        order_number: order ? String(order.order_number) : null,
        size_request_id: b.size_request_id ? String(b.size_request_id) : null,
        kind: String(b.kind || 'compose') === 'reply' ? 'reply' : 'compose',
        lang: ar ? 'ar' : 'en',
        subject,
        body: text,
        attachment_name: att ? att.filename : null,
        attachment_bytes: att ? Math.round((att.content.length * 3) / 4) : null,
        status: failed ? 'failed' : 'sent',
        error: failed || null,
        sent_by: user.id,
        sent_by_email: by,
        sent_at: failed ? null : now
      });
      if (failed) return reply({ ok: false, error: 'The email did not go: ' + failed });
      return reply({ ok: true, to, at: now });
    }

    /* ---------- the payroll payslip: the invoice as a PDF, sent from the store's own sender ---------- */
    if (b.action === 'payslip') {
      const to = String(b.to || '').trim();
      if (!to || !EMAIL_RE.test(to)) return reply({ ok: false, error: 'There is no usable email address for this person. Add one in Payroll, People.' });
      const runId = Number(b.run_id || 0), lineId = Number(b.line_id || 0);
      if (!runId || !lineId) return reply({ ok: false, error: 'Which month and which person? Reload the Payroll tab.' });
      const subject = String(b.subject || '').slice(0, 200);
      const html = String(b.html || '');
      const text = String(b.text || '');
      if (!subject || !html) return reply({ ok: false, error: 'The payslip was not built. Press the button again.' });
      const { data: already } = await db.from('pay_slip_sends').select('id,to_email,sent_at').eq('run_id', runId).eq('line_id', lineId).eq('status', 'sent').maybeSingle();
      if (already && !b.resend) return reply({ ok: false, already: true, error: 'This payslip was already emailed to ' + already.to_email + ' on ' + String(already.sent_at || '').slice(0, 10) + '. Press Send again to send a second copy.' });
      const data = String(b.pdf || '');
      if (!data) return reply({ ok: false, error: 'The payslip file could not be built, so nothing was sent.' });
      if (data.length > MAX_ATTACHMENT) return reply({ ok: false, error: 'That payslip file is too large to email.' });
      const att: Att = {
        filename: String(b.filename || 'telegant-payslip.pdf').replace(/[^\w.\-]+/g, '-').slice(-80),
        content: data,
        contentType: 'application/pdf'
      };
      let failed = '';
      try {
        await send(to, subject, html, text, att);
      } catch (e) {
        failed = (e as Error).message || 'The mail server refused the message.';
      }
      const now = new Date().toISOString();
      await db.from('pay_slip_sends').insert({
        run_id: runId,
        line_id: lineId,
        person_id: b.person_id ? Number(b.person_id) : null,
        to_email: to,
        subject,
        status: failed ? 'failed' : 'sent',
        error: failed || null,
        sent_by: user.id,
        sent_by_email: by,
        sent_at: failed ? null : now
      });
      if (failed) return reply({ ok: false, error: 'The payslip did not go: ' + failed });
      return reply({ ok: true, to, at: now });
    }

    return reply({ ok: false, error: 'Unknown action.' });
  } catch (e) {
    return reply({ ok: false, error: (e as Error).message || 'Something went wrong.' });
  }
});
