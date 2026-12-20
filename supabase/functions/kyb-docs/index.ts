// TELEGANT KYB documents: the owner's company papers (commercial register extract, tax card, VAT
// certificate and the like), kept in a private bucket and reachable only through this function.
//
// The rule this file exists to keep: a leaked session, a staff login or a guessed URL must not open
// the company's papers. So:
//   - the bucket 'kyb-docs' is private, with a 5 MB cap and PDF/JPEG/PNG only;
//   - the browser has NO insert, update or delete rule on it at all (see sql/kyb-docs.sql), so the
//     only way in is this function, which checks the caller on the server;
//   - every action re-checks that the caller is the OWNER account, by reading profiles with the
//     service key rather than trusting anything the browser sent;
//   - links are signed and short-lived (60 seconds by default); nothing has a permanent URL.
//
// Actions: list, upload, link, delete. verify_jwt is on, so a request with no session never reaches
// the owner check at all.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};
const reply = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const BUCKET = 'kyb-docs';
const MAX = 5 * 1024 * 1024;
const TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'));
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user } } = await db.auth.getUser(jwt);
    if (!user) return reply({ ok: false, error: 'Sign in first' }, 401);

    /* the owner check: the role is read from the database with the service key, never from the request */
    const { data: me } = await db.from('profiles').select('role,status').eq('id', user.id).single();
    if (!me || me.role !== 'owner' || me.status !== 'approved') {
      return reply({ ok: false, error: 'Owner only' }, 403);
    }

    const b = await req.json().catch(() => ({}));
    const action = String(b.action || '');

    if (action === 'list') {
      const { data, error } = await db.storage.from(BUCKET).list('', { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
      if (error) throw error;
      const files = (data || []).filter((f) => f.name && f.name !== '.emptyFolderPlaceholder').map((f) => ({
        name: f.name,
        size: f.metadata && f.metadata.size ? f.metadata.size : null,
        updated: f.updated_at || f.created_at || null
      }));
      return reply({ ok: true, files });
    }

    if (action === 'upload') {
      const name = String(b.name || '').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
      const type = String(b.type || '');
      if (!name) return reply({ ok: false, error: 'Give the file a name' }, 400);
      if (!TYPES[type]) return reply({ ok: false, error: 'Only PDF, JPG or PNG' }, 400);
      const bin = atob(String(b.data || ''));
      if (!bin.length) return reply({ ok: false, error: 'The file is empty' }, 400);
      if (bin.length > MAX) return reply({ ok: false, error: 'Over 5 MB' }, 400);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const path = name.replace(/\.[^.]+$/, '') + '-' + Date.now() + '.' + TYPES[type];
      const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType: type, upsert: false });
      if (error) throw error;
      return reply({ ok: true, path });
    }

    if (action === 'link') {
      const path = String(b.path || '');
      if (!path || path.indexOf('/') >= 0) return reply({ ok: false, error: 'Bad path' }, 400);
      const { data, error } = await db.storage.from(BUCKET).createSignedUrl(path, 60);
      if (error) throw error;
      return reply({ ok: true, url: data.signedUrl, expires_in: 60 });
    }

    if (action === 'delete') {
      const path = String(b.path || '');
      if (!path || path.indexOf('/') >= 0) return reply({ ok: false, error: 'Bad path' }, 400);
      const { error } = await db.storage.from(BUCKET).remove([path]);
      if (error) throw error;
      return reply({ ok: true });
    }

    return reply({ ok: false, error: 'Unknown action' }, 400);
  } catch (e) {
    return reply({ ok: false, error: (e && e.message) || String(e) }, 400);
  }
});
