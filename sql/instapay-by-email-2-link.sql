-- InstaPay: a private, expiring link per order for the transfer confirmation (19 Dec 2026)
--
-- The flow this supports: the owner presses "Email transfer instructions" on an InstaPay order.
-- The instapay-receipt edge function mails the customer the number to transfer to, the amount, the
-- order number and a link. The link opens a page with no sign-in that shows that one order and takes
-- a photo or PDF of the transfer. What lands is stored in the existing private payment-proofs bucket
-- and written to orders.payment_proof, which is where the admin already shows the proof. Only the
-- owner's "Confirm payment received" releases the order to manufacturing (unchanged).
--
-- Why a table rather than a column on orders: a link must be revocable, expirable, replaceable and
-- countable on its own, and a row here keeps that history without touching the order. The token
-- itself is never stored: the row holds its SHA-256, so a database read cannot rebuild a working link.
--
-- Nothing here is reachable by a visitor: row level security is on, the owner is the only reader,
-- and every write is made by the edge function with the service role. No anon policy exists at all.
--
-- How to apply: Supabase dashboard -> SQL editor -> paste this whole file -> Run. Safe to re-run.

create table if not exists public.instapay_links (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  created_by uuid,
  expires_at timestamptz not null,
  sent_at timestamptz,
  sent_to text,
  uploads int not null default 0,
  last_upload_at timestamptz
);

create index if not exists instapay_links_order_idx on public.instapay_links (order_id);

alter table public.instapay_links enable row level security;

drop policy if exists "owner reads instapay links" on public.instapay_links;
create policy "owner reads instapay links" on public.instapay_links
  for select to public
  using (coalesce(public.is_owner(), false));

-- the private bucket also takes a PDF receipt, not only a photo
update storage.buckets
   set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf']
 where id = 'payment-proofs';

-- -------------------------------------------------------------------------------------------
-- Undo (SQL editor):
--   drop table if exists public.instapay_links;
--   update storage.buckets
--      set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif']
--    where id = 'payment-proofs';
-- Receipts already uploaded stay in the payment-proofs bucket; list them with:
--   select name from storage.objects where bucket_id = 'payment-proofs' and name like 'instapay/%';
