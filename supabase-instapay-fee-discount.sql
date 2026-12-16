-- InstaPay fee discount (16 Dec 2026)
--
-- The owner's rule: whoever pays by InstaPay has the transfer fee cancelled out, shown as its own
-- line called "InstaPay fee discount". The fee is charged by the customer's own bank to the
-- customer (the store receives the full transferred amount), so this line is the store covering it,
-- not a discount from InstaPay.
--
-- The arithmetic he decided (16 Dec 2026): straight 0.1% of the order amount, rounded to two
-- decimals, capped at 20 EGP, with no minimum and no rounding up to the pound.
--   600 EGP order   -> 0.60 covered, customer transfers 599.40
--   1,200 EGP order -> 1.20 covered, customer transfers 1,198.80
--   25,000 EGP      -> capped at 20.00
--
-- WHAT THE FEE IS WORKED OUT ON (one rule, used by the cart and by the server):
--   the order amount before this line = items (after any discount code) + the delivery fee.
--   That is the amount the customer would otherwise transfer, so it is the amount the bank charges
--   its 0.1% on. It is computed on the server; the browser never sends a number.
--
-- What this file adds:
--   1. public.instapay_fee(amount): the rule in one place, so the checkout can show exactly the
--      number place_order will use. Read-only, safe for signed-out visitors.
--   2. orders.instapay_fee_discount: the amount covered, stored on the order. Existing orders stay
--      at 0 - they were placed before this rule and are not rewritten.
--   3. public.place_order: same function as today plus the line. It applies only to the two InstaPay
--      methods (instapay_now, instapay_delivery); cash on delivery keeps the full total. total is
--      what the customer pays the store, so total = items - code discount + delivery - InstaPay fee,
--      and every screen that already reads total (admin, staff, accounting, emails) stays correct.
--      The code discount is worked out first and is unchanged; the two lines add up, neither
--      overwrites the other.
--
-- How to apply: Supabase dashboard -> SQL editor -> paste this whole file -> Run. Safe to re-run.
-- The store keeps working while this is applied: an old browser tab shows the old total, and the
-- server still records the correct one.

-- 1) the rule, in one place ----------------------------------------------------------------
create or replace function public.instapay_fee(p_amount numeric)
returns numeric
language sql
immutable
set search_path = public
as $$
  select case
    when coalesce(p_amount, 0) <= 0 then 0::numeric
    else least(round(p_amount * 0.001, 2), 20::numeric)   -- 0.1%, two decimals, capped at 20
  end
$$;

comment on function public.instapay_fee(numeric) is
  'The InstaPay transfer fee the store covers: 0.1% of the amount, 2 decimals, max 20 EGP, no minimum.';

revoke all on function public.instapay_fee(numeric) from public;
grant execute on function public.instapay_fee(numeric) to anon, authenticated;

-- 2) the order record -----------------------------------------------------------------------
alter table public.orders add column if not exists instapay_fee_discount numeric not null default 0;

comment on column public.orders.instapay_fee_discount is
  'InstaPay transfer fee the store covered on this order (0 for cash on delivery and for orders placed before 16 Dec 2026).';

-- 3) place_order, with the line worked out on the server -------------------------------------
create or replace function public.place_order(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare n text; it jsonb; pr public.products; q int; unit numeric; tot numeric := 0; fee numeric; ex boolean; items jsonb := '[]'::jsonb;
        dcode text; dc public.discount_codes; disc numeric := 0; dused int;
        pm text := p->>'payment_method'; pref text; proof text;
        base numeric; ifd numeric := 0;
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

  -- the InstaPay line: 0.1% of what the customer would otherwise transfer, capped at 20.
  -- Cash on delivery is untouched, and the fee can never be more than the order itself.
  base := tot - disc + fee;
  if pm in ('instapay_now', 'instapay_delivery') and base > 0 then
    ifd := least(instapay_fee(base), base);
  end if;

  insert into orders(user_id,customer_name,phone,email,address,payment_method,items,subtotal,express,delivery_fee,total,delivery_date,payment_status,attribution,discount_code,discount_amount,payment_ref,payment_proof,instapay_fee_discount)
  values (auth.uid(), p->>'customer_name', p->>'phone',
          coalesce(nullif(p->>'email',''), (select email from auth.users where id = auth.uid())),
          p->>'address', pm, items, tot, ex, fee, base - ifd, nullif(p->>'delivery_date','')::date,
          case when pm = 'instapay_now' then 'awaiting' else 'cod' end,
          case when jsonb_typeof(p->'attribution')='object' and length((p->'attribution')::text)<800 then p->'attribution' end,
          dcode, disc, pref, proof, ifd)
  returning order_number into n;
  insert into order_events(order_id, status, by_role) select id, 'new', 'customer' from orders where order_number = n;
  return n;
end $$;

-- --------------------------------------------------------------------------------------------
-- Undo (run in the SQL editor, in this order):
--   alter table public.orders drop column if exists instapay_fee_discount;
--   drop function if exists public.instapay_fee(numeric);
--   -- then put the old place_order back:
--   --   the body is in backups/place_order-before-instapay-fee.sql in the repo
-- The dropped column is the only thing that touches existing data: an order that got the line keeps
-- its correct total, but loses the record of how much of it was the covered fee. Export first:
--   select order_number, total, instapay_fee_discount from public.orders where instapay_fee_discount > 0;
