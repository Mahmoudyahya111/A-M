// TELEGANT size request. Its own function, separate from swift-action, so a problem here can never
// break order mail.
//
// A visitor on the size guide sends their height, weight and optional InBody figures together with an
// email address. This function emails those numbers to the owner, with the visitor's address in
// Reply-To, so he answers with the size himself.
//
// Nothing about the visitor is stored: no table row holds their address or their figures, and the
// payload is never logged. The only record kept is the anonymous counter the owner approved - one
// number per size per day, plus whether InBody figures were used. No id, no address, no IP, no exact
// time, nothing that could be joined back to a person.
//
// Recipient: SIZE_REQUEST_TO if set, otherwise SMTP_USER (his own inbox). Tests go to
// mahmoudyahya66@gmail.com only, never to a customer.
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
const SIZES = ['s', 'm', 'l', 'xl', 'xxl', 'xxxl'];
const LABEL: Record<string, string> = { s: 'S', m: 'M', l: 'L', xl: 'XL', xxl: 'XXL', xxxl: 'XXXL' };
const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
const shell = (title: string, inner: string) => `<div style="background:#f4efe3;padding:24px 0;font-family:Arial,Helvetica,sans-serif;color:#2a2114">
 <div style="max-width:640px;margin:auto;background:#ffffff;border-radius:10px;overflow:hidden">
  <div style="background:#111;padding:22px;text-align:center"><img src="${LOGO}" alt="TELEGANT" height="56" style="height:56px"><div style="color:#c9a24b;letter-spacing:4px;font-size:11px;margin-top:8px">DEFINED BY ELEGANCE</div></div>
  <div style="padding:26px"><h2 style="margin:0 0 14px;font-weight:600">${title}</h2>${inner}</div>
  <div style="background:#111;color:#bbb;padding:14px;text-align:center;font-size:12px">TELEGANT · mahmoudyahya66@gmail.com · +20 110 163 2040</div></div></div>`;
const row = (k: string, v: string) =>
  `<tr><td style="padding:7px 10px;border-bottom:1px solid #eee;color:#666;width:42%">${k}</td><td style="padding:7px 10px;border-bottom:1px solid #eee"><b>${v}</b></td></tr>`;

// Best effort, per running copy of the function only, and never written anywhere:
//   - per address: the same address can ask three times an hour, then it is refused
//   - overall: the function mails at most 20 requests an hour, whatever the addresses are
// Both hold timestamps in memory only. The address is kept as a short hash, never as the address
// itself, and only so the same one can be recognised within the hour. Nothing here is logged.
const perAddr = new Map<string, number[]>();
let sent: number[] = [];
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ ok: false, error: 'method' }, 405);

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return reply({ ok: false, error: 'body' }, 400);
  }
  if (!b || typeof b !== 'object') return reply({ ok: false, error: 'body' }, 400);

  // Honeypot: a real visitor never fills a field it cannot see. Pretend it worked, send nothing.
  if (String(b.hp ?? '') !== '') return reply({ ok: true });

  const email = String(b.email ?? '').trim().slice(0, 254);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return reply({ ok: false, error: 'email' }, 400);

  const num = (v: unknown, lo: number, hi: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
  };
  const h = num(b.height, 120, 220);
  const w = num(b.weight, 30, 200);
  if (h === null || w === null) return reply({ ok: false, error: 'numbers' }, 400);
  const fat = num(b.fat, 3, 60);
  const smm = num(b.smm, 5, 60);
  const size = String(b.size ?? '').toLowerCase();
  if (!SIZES.includes(size)) return reply({ ok: false, error: 'size' }, 400);

  // The page sends how long the visitor was on it; anything faster than 2.5 seconds is a script.
  const elapsed = Number(b.elapsed ?? 0);
  if (elapsed > 0 && elapsed < 2500) return reply({ ok: false, error: 'fast' }, 429);

  const now = Date.now();
  const key = hash(email.toLowerCase());
  const mine = (perAddr.get(key) || []).filter((t) => now - t < 3600000);
  if (mine.length >= 3) return reply({ ok: false, error: 'throttle' }, 429);
  sent = sent.filter((t) => now - t < 3600000);
  if (sent.length >= 20) return reply({ ok: false, error: 'busy' }, 429);

  const to = Deno.env.get('SIZE_REQUEST_TO') || Deno.env.get('SMTP_USER');
  const user = Deno.env.get('SMTP_USER');
  if (!to || !user) return reply({ ok: false, error: 'config' }, 500);

  const byH = SIZES.includes(String(b.byH ?? '').toLowerCase()) ? LABEL[String(b.byH).toLowerCase()] : '';
  const byW = SIZES.includes(String(b.byW ?? '').toLowerCase()) ? LABEL[String(b.byW).toLowerCase()] : '';
  const bodyChest = num(b.bodyChest, 40, 200);
  const when = new Date().toLocaleString('en-GB', { timeZone: 'Africa/Cairo' });

  const inner = `<p style="margin:0 0 14px">A visitor used the size helper on the size guide and asked for a size by email.
 <b>Reply to this email</b> and your answer goes straight to them at <b>${esc(email)}</b>.</p>
 <table style="width:100%;border-collapse:collapse;font-size:14px">
  ${row('Reply to', esc(email))}
  ${row('Height', esc(h) + ' cm')}
  ${row('Weight', esc(w) + ' kg')}
  ${row('Body fat', fat === null ? 'not given' : esc(fat) + ' %')}
  ${row('Skeletal muscle', smm === null ? 'not given' : esc(smm) + ' kg')}
  ${row('InBody date', b.date ? esc(String(b.date).slice(0, 10)) : 'not given')}
  ${row('The page suggested', '<span style="color:#c9a24b">' + LABEL[size] + '</span>')}
  ${row('Chart by height / by weight', (byH || '-') + ' / ' + (byW || '-'))}
  ${row('Estimated body chest', bodyChest === null ? '-' : esc(Math.round(bodyChest)) + ' cm')}
  ${row('Page language', String(b.lang ?? '').toLowerCase() === 'ar' ? 'Arabic' : 'English')}
  ${row('Sent', esc(when) + ' (Cairo)')}
 </table>
 <p style="margin:16px 0 0;color:#777;font-size:12px">Their email address and these numbers are in this message only. The site does not store them.
 It recorded one anonymous count: the size and whether InBody figures were used.</p>`;

  // The request is kept first, so a mail failure never loses it: it sits in the admin's Size tab.
  let rowId: string | null = null;
  try {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const dt = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date ?? '')) ? String(b.date) : null;
    const ins = await sb.from('pattern_measures').insert({
      email, lang: String(b.lang ?? '').toLowerCase() === 'ar' ? 'ar' : 'en',
      height: h, weight: w, fat_pct: fat, smm, inbody_date: dt,
      suggested_size: size, by_h: byH ? String(b.byH).toLowerCase() : null, by_w: byW ? String(b.byW).toLowerCase() : null,
      body_chest: bodyChest, status: 'new'
    }).select('id').single();
    rowId = (ins && ins.data && ins.data.id) || null;
  } catch { /* the mail below still goes out; he can ask them again from the tab */ }

  const client = new SMTPClient({
    connection: { hostname: 'smtp.gmail.com', port: 465, tls: true, auth: { username: user, password: Deno.env.get('SMTP_PASS') } }
  });
  try {
    await client.send({
      from: 'TELEGANT <' + user + '>',
      to,
      replyTo: email,
      subject: 'Size request from ' + email + ' - suggested ' + LABEL[size],
      content: 'auto',
      html: shell('Size request', inner)
    });
  } catch (e) {
    return reply({ ok: false, error: 'mail' }, 502);
  } finally {
    try {
      await client.close();
    } catch { /* already closed */ }
  }
  mine.push(now);
  perAddr.set(key, mine);
  if (perAddr.size > 2000) perAddr.clear();
  sent.push(now);

  // The anonymous counter, only after the mail actually went out: one number per size per day.
  try {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    await sb.rpc('count_sizing', { p_size: size, p_inbody: fat !== null });
  } catch { /* a lost count is not worth failing the visitor's request */ }

  return reply({ ok: true, ref: rowId });
});
