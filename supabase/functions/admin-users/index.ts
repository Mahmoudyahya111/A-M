// TELEGANT - owner-only user management: add a person, remove a person.
//
// Adding a person never involves a password the owner could know. The account is created with no
// password at all, and the person is emailed a one-time link that lets them set their own. The
// database keeps only the hash of what they choose; nothing here stores, returns or displays a
// password. (Before this, the owner typed a password - or the server generated one and returned it
// to the page - so the owner knew every staff password.)
//
// Actions: create { email, role, full_name }  |  delete { id }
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
    if (!user) throw new Error('Not signed in');
    const { data: me } = await admin.from('profiles').select('role,status').eq('id', user.id).single();
    if (me?.role !== 'owner' || me?.status !== 'approved') throw new Error('Owner only');

    const b = await req.json();
    if (b.action === 'create') {
      if (!['manufacturer', 'delivery', 'support', 'owner'].includes(b.role)) throw new Error('Invalid role');
      const email = String(b.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email');
      const { data, error } = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { requested_role: b.role, full_name: b.full_name || '' }
      });
      if (error) throw error;
      await admin.from('profiles').update({ role: b.role, status: 'approved' }).eq('id', data.user.id);

      // the one-time link that lets them choose their own password
      const link = await admin.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo: SITE + 'login.html' } });
      if (link.error || !link.data?.properties?.action_link) {
        return reply({ ok: true, link_sent: false, warning: 'The account was created, but the email could not be sent. Use "Send set-password link" on their row to try again.' });
      }
      try {
        await mail(email, 'Set your TELEGANT password', shell('Set your password', `
          <p>An account was created for you at TELEGANT as <b>${b.role}</b>.</p>
          <p>Choose your own password with the button below. Nobody else sees it, including the store owner.</p>
          <p style="margin:22px 0"><a href="${link.data.properties.action_link}" style="background:#c9a24b;color:#111;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">Set my password</a></p>
          <p style="font-size:13px;color:#666">If the button does not work, copy this address into your browser:<br><span style="word-break:break-all">${link.data.properties.action_link}</span></p>
          <p style="font-size:13px;color:#666">If you were not expecting this, ignore this email and tell us.</p>`));
      } catch (e) {
        return reply({ ok: true, link_sent: false, warning: 'The account was created, but the email could not be sent. Use "Send set-password link" on their row to try again.' });
      }
      return reply({ ok: true, link_sent: true });
    }
    if (b.action === 'delete') {
      if (b.id === user.id) throw new Error("You can't remove yourself");
      const { error } = await admin.auth.admin.deleteUser(b.id);
      if (error) throw error;
      return reply({ ok: true });
    }
    throw new Error('Unknown action');
  } catch (e) {
    return reply({ error: String((e as Error)?.message || e) }, 400);
  }
});
