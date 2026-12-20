// TELEGANT supplier invoice documents: the paper behind one purchase or cost entry in Accounting.
//
// Why this is its own function and its own bucket ('ledger-invoice-docs', not the company papers in
// 'kyb-docs'): an invoice from a fabric shop and the company's commercial register are different
// kinds of secret, and keeping them apart means a mistake in one cannot expose the other.
//
// The rule this file keeps, the same one the KYB card keeps:
//   - the bucket is private, holds PDFs only, and the browser has NO insert, update or delete rule
//     on it, so the only way in is this function, which checks the caller on the server;
//   - every action re-reads the caller's role from profiles with the service key, never from the
//     request, and refuses anyone who is not the owner account;
//   - links are signed for 60 seconds; nothing here has a permanent address.
//
// The photo rule: he photographs the paper far more often than he has a PDF. So a JPEG or a PNG is
// accepted and stored as a REAL PDF (one page, the image at its full pixel resolution, embedded
// without re-encoding the JPEG), never as a photo behind a .pdf name. The conversion is here rather
// than in the page because the page cannot promise what the phone does: a Deno-side conversion runs
// the same on his Android, a borrowed laptop, or a browser that never loads the PDF library.
// A format that cannot be converted (HEIC from some phones, WebP) is refused with a reason the page
// shows, instead of storing something that will not open.
//
// Actions: upload, link, delete, delete_entry. verify_jwt is on, so a request with no session never
// reaches the owner check at all.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};
const reply = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

const BUCKET = 'ledger-invoice-docs';
const MAX_IN = 5 * 1024 * 1024;      // the file he picks: 5 MB, the rule the page states
const MAX_OUT = 10 * 1024 * 1024;    // the bucket's cap: a 5 MB photo makes a slightly larger PDF
const MAX_PIXELS = 60e6;             // refuse an image so large the page could not render it anyway

/* the page shows its own words for these codes, in the language it is in */
const fail = (code, error, s = 400) => reply({ ok: false, code, error }, s);

/* what the bytes really are, not what the browser said they were */
function sniff(b: Uint8Array): string {
  if (b.length > 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'pdf';   // %PDF
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b.length > 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {
    const brand = String.fromCharCode(b[8], b[9], b[10], b[11]);
    if (['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) return 'heic';
    if (brand === 'avif' || brand === 'avis') return 'avif';
    return 'other';
  }
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) return 'webp'; // RIFF....WEBP
  if (b.length > 4 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'gif';
  return 'other';
}

/* pdf-lib is loaded only when a photo actually arrives, so a problem with that import can never
   break uploading a PDF */
let PDFLIB: any = null;
async function pdfLib() {
  if (!PDFLIB) PDFLIB = await import('https://esm.sh/pdf-lib@1.17.1');
  return PDFLIB;
}

/* one photo becomes one page. The page is sized to the photo's own shape with its long side at A4
   (842 pt) so it reads and prints like a document; the image itself keeps every pixel it arrived
   with - drawing it smaller on the page changes the display size, never the stored resolution. */
async function imageToPdf(bytes: Uint8Array, kind: 'jpg' | 'png'): Promise<Uint8Array> {
  const { PDFDocument } = await pdfLib();
  const doc = await PDFDocument.create();
  doc.setProducer('TELEGANT');
  doc.setCreator('TELEGANT - supplier invoice document');
  const img = kind === 'jpg' ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
  const iw = img.width, ih = img.height;
  if (iw * ih > MAX_PIXELS) throw new Error('pixels');
  const scale = 842 / Math.max(iw, ih);
  const pw = Math.max(1, Math.round(iw * scale));
  const ph = Math.max(1, Math.round(ih * scale));
  const page = doc.addPage([pw, ph]);
  page.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
  return await doc.save();
}

const clean = (s: string) => String(s || '').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
const base = (s: string) => clean(String(s || '').replace(/\.[^.]+$/, '')) || 'supplier-invoice';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    const { data: { user } } = await db.auth.getUser(jwt);
    if (!user) return reply({ ok: false, code: 'auth', error: 'Sign in first' }, 401);

    /* the owner check: the role is read from the database with the service key, never from the request */
    const { data: me } = await db.from('profiles').select('role,status').eq('id', user.id).single();
    if (!me || me.role !== 'owner' || me.status !== 'approved') {
      return fail('owner', 'Owner only', 403);
    }

    const b = await req.json().catch(() => ({}));
    const action = String(b.action || '');

    if (action === 'upload') {
      const ledgerId = Number(b.ledger_id);
      if (!Number.isFinite(ledgerId)) return fail('entry', 'Unknown entry');
      const { data: entry } = await db.from('ledger').select('id').eq('id', ledgerId).maybeSingle();
      if (!entry) return fail('entry', 'That entry no longer exists');

      const raw = String(b.data || '');
      if (!raw) return fail('empty', 'The file is empty');
      let bin: string;
      try { bin = atob(raw); } catch (_) { return fail('bad64', 'The file did not arrive intact'); }
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      if (!bytes.length) return fail('empty', 'The file is empty');
      if (bytes.length > MAX_IN) return fail('big', 'Over 5 MB');

      const kind = sniff(bytes);
      if (kind === 'heic') return fail('heic', 'HEIC photo');
      if (kind === 'avif') return fail('avif', 'AVIF photo');
      if (kind === 'webp') return fail('webp', 'WebP image');
      if (kind === 'gif') return fail('gif', 'GIF image');
      if (kind !== 'pdf' && kind !== 'jpg' && kind !== 'png') return fail('type', 'Only PDF, JPG or PNG');

      let out: Uint8Array, mime = 'application/pdf';
      if (kind === 'pdf') {
        out = bytes;
      } else {
        try {
          out = await imageToPdf(bytes, kind);
        } catch (e) {
          const m = (e && e.message) || '';
          if (m === 'pixels') return fail('pixels', 'The photo is too large');
          return fail('convert', 'The photo could not be turned into a PDF');
        }
      }
      if (out.length > MAX_OUT) return fail('big', 'The document is over 10 MB');

      /* one document per entry: a new upload replaces the old file and its row */
      const { data: old } = await db.from('ledger_docs').select('id,path').eq('ledger_id', ledgerId).maybeSingle();
      if (old) {
        await db.storage.from(BUCKET).remove([old.path]);
        await db.from('ledger_docs').delete().eq('id', old.id);
      }

      const shown = base(b.name) + '.pdf';
      const path = 'entry-' + ledgerId + '/' + base(b.name) + '-' + Date.now() + '.pdf';
      const { error: upErr } = await db.storage.from(BUCKET).upload(path, out, { contentType: 'application/pdf', upsert: false });
      if (upErr) throw upErr;

      const { data: row, error: insErr } = await db.from('ledger_docs')
        .insert({ ledger_id: ledgerId, path, name: shown, size: out.length, mime })
        .select('id,ledger_id,name,size,created_at').single();
      if (insErr) { await db.storage.from(BUCKET).remove([path]); throw insErr; }

      return reply({ ok: true, doc: row, converted: kind !== 'pdf' });
    }

    if (action === 'link') {
      const id = Number(b.id);
      if (!Number.isFinite(id)) return fail('doc', 'Unknown document');
      const { data: row } = await db.from('ledger_docs').select('path,name').eq('id', id).maybeSingle();
      if (!row) return fail('doc', 'That document is not there');
      const { data, error } = await db.storage.from(BUCKET).createSignedUrl(row.path, 60);
      if (error) throw error;
      return reply({ ok: true, url: data.signedUrl, expires_in: 60, name: row.name });
    }

    if (action === 'delete') {
      const id = Number(b.id);
      if (!Number.isFinite(id)) return fail('doc', 'Unknown document');
      const { data: row } = await db.from('ledger_docs').select('path').eq('id', id).maybeSingle();
      if (!row) return reply({ ok: true });
      const { error } = await db.storage.from(BUCKET).remove([row.path]);
      if (error) throw error;
      await db.from('ledger_docs').delete().eq('id', id);
      return reply({ ok: true });
    }

    /* called by the page before it deletes the entry, so the file leaves the bucket with the row */
    if (action === 'delete_entry') {
      const ledgerId = Number(b.ledger_id);
      if (!Number.isFinite(ledgerId)) return fail('entry', 'Unknown entry');
      const prefix = 'entry-' + ledgerId;
      const { data: rows } = await db.from('ledger_docs').select('id,path').eq('ledger_id', ledgerId);
      const { data: objs } = await db.storage.from(BUCKET).list(prefix, { limit: 100 });
      const paths = new Set<string>();
      (rows || []).forEach((r: any) => paths.add(r.path));
      (objs || []).forEach((o: any) => { if (o && o.name) paths.add(prefix + '/' + o.name); });
      if (paths.size) {
        const { error } = await db.storage.from(BUCKET).remove([...paths]);
        if (error) throw error;
      }
      await db.from('ledger_docs').delete().eq('ledger_id', ledgerId);
      return reply({ ok: true, removed: paths.size });
    }

    return fail('action', 'Unknown action');
  } catch (e) {
    return reply({ ok: false, code: 'server', error: (e && e.message) || String(e) }, 400);
  }
});
