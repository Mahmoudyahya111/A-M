// TELEGANT - owner-only "send this person a link to set their own password".
//
// The owner never chooses, sees or shares a password. This function mints a one-time recovery link
// for the person's account and emails it to them; they set their own password on the store's own
// page and only its hash is kept. Nothing here stores, returns or displays a password.
//
// Action: send_link { email }
// The service key stays on the server.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};
const reply = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const SITE = 'https://mahmoudyahya111.github.io/A-M/';
const LOGO = SITE + 'MEBG-GOLDEN.png';

async function mail(to: string, subject: string, html: string) {
  const user = Deno.env.get('SMTP_USER');
  const pass = Deno.env.get('SMTP_PASS');
  if (!user || !pass) throw new Error('The mail sender is not set up');
  const c = new SMTPClient({ connection: { hostname: 'smtp.gmail.com', port: 465, tls: true, auth: { username: user, password: pass } } });
  await c.send({ from: `TELEGANT <${user}>`, to, subject, content: 'auto', html });
  await c.close();
}

const shell = (title: string, inner: string) => `<div style="background:#f4efe3;padding:24px 0;font-family:Arial,Helvetica,sans-serif;color:#2a2114">
 <div style="max-width:640px;margin:auto;background:#ffffff;border-radius:10px;overflow:hidden">
  <div style="background:#111;padding:24px;text-align:center"><img src="${LOGO}" alt="TELEGANT" height="64" style="height:64px"><div style="color:#c9a24b;letter-spacing:4px;font-size:11px;margin-top:8px">DEFINED BY ELEGANCE</div></div>
  <div style="padding:28px"><h2 style="margin:0 0 16px;font-weight:600">${title}</h2>${inner}</div>
  <div style="background:#111;color:#bbb;padding:14px;text-align:center;font-size:12px">TELEGANT · mahmoudyahya66@gmail.com · +20 110 163 2040</div></div></div>`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'POST only' }, 405);
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: { user } } = await admin.auth.getUser(token);
    if (!user) return reply({ error: 'Not signed in' }, 401);
    const { data: me } = await admin.from('profiles').select('role,status').eq('id', user.id).maybeSingle();
    if (!me || me.role !== 'owner' || me.status !== 'approved') return reply({ error: 'Owner only' }, 403);

    let b: any;
    try { b = await req.json(); } catch { return reply({ error: 'Bad request' }, 400); }
    if (b.action !== 'send_link') return reply({ error: 'Unknown action' }, 400);

    const email = String(b.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return reply({ error: 'Enter a valid email' }, 400);
    const { data: t } = await admin.from('profiles').select('id,role,status').eq('email', email).maybeSingle();
    if (!t) return reply({ error: 'No account with this email. Add the person first.' }, 404);
    if (t.role === 'owner' && t.id !== user.id) return reply({ error: "Another owner's password can only be set by that owner" }, 403);

    const link = await admin.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo: SITE + 'login.html' } });
    if (link.error || !link.data?.properties?.action_link) return reply({ error: link.error?.message || 'Could not make the link' }, 400);

    await mail(email, 'Set your TELEGANT password', shell('Set your password', `
      <p>Use the button below to choose a new password for your TELEGANT account (${email}).</p>
      <p style="margin:22px 0"><a href="${link.data.properties.action_link}" style="background:#c9a24b;color:#111;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Set my password</a></p>
      <p style="font-size:13px;color:#666">If the button does not work, copy this address into your browser:<br><span style="word-break:break-all">${link.data.properties.action_link}</span></p>
      <p style="font-size:13px;color:#666">The link is for you alone. If you were not expecting it, ignore this email and tell us.</p>`));

    return reply({ ok: true, sent: true, to: email });
  } catch (e) {
    return reply({ error: String((e as Error)?.message || e) }, 400);
  }
});
