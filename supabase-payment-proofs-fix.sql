-- InstaPay transfer screenshots: carry them to the order, and keep them private (12 Dec 2026)
--
-- Why this file exists:
--   1. The customer could already pick a screenshot at checkout, but the order never received it,
--      and it never received the transfer reference either. The first version of place_order
--      (supabase-payments-proof.sql, 24 Nov) saved both; the guest-checkout version that replaced
--      it dropped those two columns from the insert, and every later version kept the gap. Proof:
--      all 5 InstaPay orders in the table have payment_ref empty.
--   2. A signed-out customer (guest checkout is allowed) could not upload at all: the only upload
--      policy was for signed-in users writing to their own folder, so a guest's upload failed and
--      the checkout threw the error instead of placing the order.
--
-- What this does:
--   1. payment-proofs bucket: private, 5 MB maximum, images only (enforced by storage itself).
--   2. Upload policies: a signed-in customer writes to <their user id>/..., a guest writes to
--      guest/... . Nobody but the owner can read or list anything in the bucket, and only the
--      owner can delete. No update policy, so an uploaded file cannot be replaced.
--   3. place_order stores payment_ref and payment_proof again. The proof path is only kept when
--      it starts with the caller's own user id, or with guest/ for a signed-out caller, and when
--      the file actually exists in the bucket; otherwise the order is saved without it. An InstaPay
--      "pay now" order still needs a transfer reference, as it did originally.
--   Nothing else about place_order changes: prices, stock, the discount, attribution and the order
--   events are exactly as they are now. The screenshot never sets payment_status - only the owner's
--   "Confirm payment received" does that.
--
-- How to apply: Supabase dashboard -> SQL editor -> paste this whole file -> Run. Safe to re-run.
-- Undo is at the bottom.

-- 1) the bucket: private, 5 MB, images only ------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

-- 2) who may put a file there, and who may read it -----------------------------------------
drop policy if exists "customers upload own proof" on storage.objects;
create policy "customers upload own proof" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = (auth.uid())::text);

drop policy if exists "guests upload their proof" on storage.objects;
create policy "guests upload their proof" on storage.objects
  for insert to anon
  with check (bucket_id = 'payment-proofs'
              and (storage.foldername(name))[1] = 'guest'
              and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'));

drop policy if exists "owner reads proofs" on storage.objects;
create policy "owner reads proofs" on storage.objects
  for select to public
  using (bucket_id = 'payment-proofs' and is_owner());

drop policy if exists "owner deletes proofs" on storage.objects;
create policy "owner deletes proofs" on storage.objects
  for delete to public
  using (bucket_id = 'payment-proofs' and is_owner());

-- 3) place_order keeps the reference and the screenshot -------------------------------------
create or replace function public.place_order(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare n text; it jsonb; pr public.products; q int; unit numeric; tot numeric := 0; fee numeric; ex boolean; items jsonb := '[]'::jsonb;
        dcode text; dc public.discount_codes; disc numeric := 0; dused int;
        pm text := p->>'payment_method'; pref text; proof text;
begin
  if auth.uid() is null and nullif(p->>'email','') is null then raise exception 'An email address is required to place an order'; end if;
  if jsonb_array_length(coalesce(p->'items','[]'::jsonb)) = 0 then raise exception 'Your cart is empty'; end if;
  if pm = 'instapay_now' and coalesce(trim(p->>'payment_ref'), '') = '' then
    raise exception 'Please enter your InstaPay transfer reference first';
  end if;
  for it in select value from jsonb_array_elements(p->'items') loop
    q := greatest(coalesce((it->>'qty')::int, 1), 1);
    select * into pr from products where slug = it->>'color' for update;
    if not found or pr.archived then raise exception 'Sorry, % is no longer available', coalesce(it->>'name','an item'); end if;
    if pr.stock < q then raise exception 'Sorry, % is out of stock', pr.name_en; end if;
    update products set stock = stock - q where id = pr.id;
    unit := case when pr.sale_price is not null and (pr.offer_ends_at is null or pr.offer_ends_at >= current_date) then pr.sale_price else pr.price end;
    tot := tot + unit * q;
    items := items || jsonb_build_array(it || jsonb_build_object('price', unit, 'qty', q));
  end loop;

  -- discount: looked up and checked again here, amount worked out here
  if nullif(btrim(coalesce(p->>'discount_code','')), '') is not null then
    dcode := upper(btrim(p->>'discount_code'));
    select * into dc from discount_codes where code = dcode for update;
    if not found then raise exception 'Discount code % is not valid', dcode; end if;
    if not dc.active then raise exception 'Discount code % is no longer active', dcode; end if;
    if dc.expires_on is not null and dc.expires_on < current_date then
      raise exception 'Discount code % expired on %', dcode, to_char(dc.expires_on, 'DD Mon YYYY');
    end if;
    if dc.max_uses is not null then
      select count(*) into dused from orders where upper(coalesce(discount_code,'')) = dc.code and cancelled_at is null;
      if dused >= dc.max_uses then raise exception 'Discount code % has reached its usage limit', dcode; end if;
    end if;
    disc := case when dc.kind = 'percent' then round(tot * dc.value / 100.0, 2) else least(dc.value, tot) end;
    if disc > tot then disc := tot; end if;
  end if;

  -- the transfer reference and the screenshot: only the caller's own upload is accepted
  pref := nullif(trim(p->>'payment_ref'), '');
  proof := nullif(trim(p->>'payment_proof'), '');
  if proof is not null then
    if not ( (auth.uid() is not null and proof like (auth.uid())::text || '/%')
             or (auth.uid() is null and proof like 'guest/%') ) then
      proof := null;
    elsif not exists (select 1 from storage.objects where bucket_id = 'payment-proofs' and name = proof) then
      proof := null;
    end if;
  end if;

  ex := coalesce((p->>'express')::boolean, false); fee := case when ex then 100 else 0 end;
  insert into orders(user_id,customer_name,phone,email,address,payment_method,items,subtotal,express,delivery_fee,total,delivery_date,payment_status,attribution,discount_code,discount_amount,payment_ref,payment_proof)
  values (auth.uid(), p->>'customer_name', p->>'phone',
          coalesce(nullif(p->>'email',''), (select email from auth.users where id = auth.uid())),
          p->>'address', pm, items, tot, ex, fee, tot - disc + fee, nullif(p->>'delivery_date','')::date,
          case when pm = 'instapay_now' then 'awaiting' else 'cod' end,
          case when jsonb_typeof(p->'attribution')='object' and length((p->'attribution')::text)<800 then p->'attribution' end,
          dcode, disc, pref, proof)
  returning order_number into n;
  insert into order_events(order_id, status, by_role) select id, 'new', 'customer' from orders where order_number = n;
  return n;
end $$;

-- -------------------------------------------------------------------------------------------
-- Undo (SQL editor):
--   drop policy if exists "guests upload their proof" on storage.objects;
--   drop policy if exists "owner deletes proofs" on storage.objects;
--   update storage.buckets set file_size_limit = null, allowed_mime_types = null where id = 'payment-proofs';
--   -- and put the previous place_order back (it drops the two payment columns from the insert):
--   --   paste the definition saved in backups/place_order-before-proofs.sql
-- Already uploaded screenshots stay in the bucket; delete them with:
--   select name from storage.objects where bucket_id = 'payment-proofs';
