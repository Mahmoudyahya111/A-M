-- TELEGANT - checkout guards: payment method, line data, text lengths, delivery date, 19 Dec 2026
--
-- Found in the second security pass of 19 Dec 2026 (price and total tampering). The money side was
-- already sound: the server works out every line price, the subtotal, the delivery fee, the discount
-- and the InstaPay fee itself and ignores whatever the browser sends for them (verified: an order
-- sent with price 1, total 1 and subtotal 1 was stored at 600). Two things were not sound:
--
-- 1. payment_method was stored exactly as the browser sent it. Anything that was not
--    'instapay_now' was recorded as cash on delivery, so a crafted checkout could send
--    'free', 'paid', 'x' - any string - and the order went straight into the manufacturing queue
--    with the delivery screen showing "no cash to collect". Only the three methods the checkout
--    offers are accepted now.
-- 2. The order line was stored as the browser's own JSON with the server's price dropped in, so any
--    extra keys travelled with it into the admin, the staff screens and the exports. The line is now
--    rebuilt from the server's facts (product name, slug, price, size, qty, size detail) and the
--    text the customer does own is cut to a sane length. Customer name, phone, address, email and
--    transfer reference are cut to a sane length too, and a delivery date before today is stored as
--    no date rather than as a date that cannot be met.
--
-- Run once in Supabase > SQL Editor. Safe to re-run. No table data is touched and every existing
-- order keeps exactly the values it already has; only new orders are affected.

CREATE OR REPLACE FUNCTION public.place_order(p jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n text; it jsonb; pr public.products; q int; unit numeric; tot numeric := 0; fee numeric; ex boolean; items jsonb := '[]'::jsonb;
        dcode text; dc public.discount_codes; disc numeric := 0; dused int;
        pm text := p->>'payment_method'; pref text; proof text;
        base numeric; ifd numeric := 0;
        sz text; left_n int;
begin
  if auth.uid() is null and nullif(p->>'email','') is null then raise exception 'An email address is required to place an order'; end if;
  if jsonb_array_length(coalesce(p->'items','[]'::jsonb)) = 0 then raise exception 'Your cart is empty'; end if;
  -- the payment method is the customer's choice, but only from the three the checkout offers.
  -- Anything else used to be stored as given and treated as cash on delivery by the staff screens,
  -- which let a crafted checkout send an order into making with no money to collect.
  if coalesce(pm,'') not in ('cod','instapay_now','instapay_delivery') then raise exception 'Please choose how you want to pay'; end if;
  for it in select value from jsonb_array_elements(p->'items') loop
    q := greatest(coalesce((it->>'qty')::int, 1), 1);
    select * into pr from products where slug = it->>'color' for update;
    if not found or pr.archived then raise exception 'Sorry, % is no longer available', coalesce(it->>'name','an item'); end if;
    -- STOCK BY SIZE: the size on this line is the one that has to have the stock, and the one
    -- that is taken. A custom size is cut to measure, so it takes nothing from the size rows.
    sz := lower(btrim(coalesce(it->>'size', '')));
    if sz = '' then raise exception 'Please choose a size for %', pr.name_en; end if;
    if sz <> 'custom' then
      select s.stock into left_n from product_sizes s where s.product_id = pr.id and s.size = sz for update;
      if not found then raise exception 'Sorry, % is not made in size %', pr.name_en, upper(sz); end if;
      if left_n < q then raise exception 'Sorry, % in size % is out of stock', pr.name_en, upper(sz); end if;
      update product_sizes set stock = stock - q where product_id = pr.id and size = sz;
    end if;
    unit := case when pr.sale_price is not null and (pr.offer_ends_at is null or pr.offer_ends_at >= current_date) then pr.sale_price else pr.price end;
    tot := tot + unit * q;
    -- the stored line is rebuilt from the server's own facts: the price and the product come from
    -- products, the size and quantity from the validated line. The client's other keys are not kept,
    -- and the text it does own (name, size detail) is cut to a sane length.
    items := items || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'name', left(coalesce(nullif(it->>'name',''), pr.name_en), 120),
      'color', pr.slug,
      'size', left(coalesce(it->>'size',''), 40),
      'qty', q,
      'price', unit,
      'sizeDetail', case when jsonb_typeof(it->'sizeDetail') = 'object' then jsonb_strip_nulls(jsonb_build_object(
          'label', left(it->'sizeDetail'->>'label', 40),
          'chest', it->'sizeDetail'->'chest',
          'length', it->'sizeDetail'->'length',
          'shoulder', it->'sizeDetail'->'shoulder')) end)));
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
  pref := left(nullif(trim(p->>'payment_ref'), ''), 120);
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

  -- every text the customer types is cut to a sane length here, so one order cannot carry a
  -- megabyte of it into the database, the staff screens and the emails.
  -- a delivery date before today is dropped rather than stored: it cannot be delivered by then.
  insert into orders(user_id,customer_name,phone,email,address,payment_method,items,subtotal,express,delivery_fee,total,delivery_date,payment_status,attribution,discount_code,discount_amount,payment_ref,payment_proof,instapay_fee_discount)
  values (auth.uid(), left(coalesce(p->>'customer_name',''), 120), left(coalesce(p->>'phone',''), 40),
          left(coalesce(nullif(p->>'email',''), (select email from auth.users where id = auth.uid())), 200),
          left(coalesce(p->>'address',''), 500), pm, items, tot, ex, fee, base - ifd,
          case when nullif(p->>'delivery_date','')::date >= current_date then nullif(p->>'delivery_date','')::date end,
          case when pm = 'instapay_now' then 'awaiting' else 'cod' end,
          case when jsonb_typeof(p->'attribution')='object' and length((p->'attribution')::text)<800 then p->'attribution' end,
          dcode, disc, pref, proof, ifd)
  returning order_number into n;
  insert into order_events(order_id, status, by_role) select id, 'new', 'customer' from orders where order_number = n;
  return n;
end $function$


-- UNDO: run the commented function below as it is (remove the leading "-- " from every line).
-- It is the exact body that was live before this file, so the old behaviour comes back.
-- CREATE OR REPLACE FUNCTION public.place_order(p jsonb)
--  RETURNS text
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'public'
-- AS $function$
-- declare n text; it jsonb; pr public.products; q int; unit numeric; tot numeric := 0; fee numeric; ex boolean; items jsonb := '[]'::jsonb;
--         dcode text; dc public.discount_codes; disc numeric := 0; dused int;
--         pm text := p->>'payment_method'; pref text; proof text;
--         base numeric; ifd numeric := 0;
--         sz text; left_n int;
-- begin
--   if auth.uid() is null and nullif(p->>'email','') is null then raise exception 'An email address is required to place an order'; end if;
--   if jsonb_array_length(coalesce(p->'items','[]'::jsonb)) = 0 then raise exception 'Your cart is empty'; end if;
--   for it in select value from jsonb_array_elements(p->'items') loop
--     q := greatest(coalesce((it->>'qty')::int, 1), 1);
--     select * into pr from products where slug = it->>'color' for update;
--     if not found or pr.archived then raise exception 'Sorry, % is no longer available', coalesce(it->>'name','an item'); end if;
--     -- STOCK BY SIZE: the size on this line is the one that has to have the stock, and the one
--     -- that is taken. A custom size is cut to measure, so it takes nothing from the size rows.
--     sz := lower(btrim(coalesce(it->>'size', '')));
--     if sz = '' then raise exception 'Please choose a size for %', pr.name_en; end if;
--     if sz <> 'custom' then
--       select s.stock into left_n from product_sizes s where s.product_id = pr.id and s.size = sz for update;
--       if not found then raise exception 'Sorry, % is not made in size %', pr.name_en, upper(sz); end if;
--       if left_n < q then raise exception 'Sorry, % in size % is out of stock', pr.name_en, upper(sz); end if;
--       update product_sizes set stock = stock - q where product_id = pr.id and size = sz;
--     end if;
--     unit := case when pr.sale_price is not null and (pr.offer_ends_at is null or pr.offer_ends_at >= current_date) then pr.sale_price else pr.price end;
--     tot := tot + unit * q;
--     items := items || jsonb_build_array(it || jsonb_build_object('price', unit, 'qty', q));
--   end loop;
-- 
--   -- discount: looked up and checked again here, amount worked out here
--   if nullif(btrim(coalesce(p->>'discount_code','')), '') is not null then
--     dcode := upper(btrim(p->>'discount_code'));
--     select * into dc from discount_codes where code = dcode for update;
--     if not found then raise exception 'Discount code % is not valid', dcode; end if;
--     if not dc.active then raise exception 'Discount code % is no longer active', dcode; end if;
--     if dc.expires_on is not null and dc.expires_on < current_date then
--       raise exception 'Discount code % expired on %', dcode, to_char(dc.expires_on, 'DD Mon YYYY');
--     end if;
--     if dc.max_uses is not null then
--       select count(*) into dused from orders where upper(coalesce(discount_code,'')) = dc.code and cancelled_at is null;
--       if dused >= dc.max_uses then raise exception 'Discount code % has reached its usage limit', dcode; end if;
--     end if;
--     disc := case when dc.kind = 'percent' then round(tot * dc.value / 100.0, 2) else least(dc.value, tot) end;
--     if disc > tot then disc := tot; end if;
--   end if;
-- 
--   -- the transfer reference and the screenshot: only the caller's own upload is accepted
--   pref := nullif(trim(p->>'payment_ref'), '');
--   proof := nullif(trim(p->>'payment_proof'), '');
--   if proof is not null then
--     if not ( (auth.uid() is not null and proof like (auth.uid())::text || '/%')
--              or (auth.uid() is null and proof like 'guest/%') ) then
--       proof := null;
--     elsif not exists (select 1 from storage.objects where bucket_id = 'payment-proofs' and name = proof) then
--       proof := null;
--     end if;
--   end if;
-- 
--   ex := coalesce((p->>'express')::boolean, false); fee := case when ex then 100 else 0 end;
-- 
--   -- the InstaPay line: 0.1% of what the customer would otherwise transfer, capped at 20.
--   -- Cash on delivery is untouched, and the fee can never be more than the order itself.
--   base := tot - disc + fee;
--   if pm in ('instapay_now', 'instapay_delivery') and base > 0 then
--     ifd := least(instapay_fee(base), base);
--   end if;
-- 
--   insert into orders(user_id,customer_name,phone,email,address,payment_method,items,subtotal,express,delivery_fee,total,delivery_date,payment_status,attribution,discount_code,discount_amount,payment_ref,payment_proof,instapay_fee_discount)
--   values (auth.uid(), p->>'customer_name', p->>'phone',
--           coalesce(nullif(p->>'email',''), (select email from auth.users where id = auth.uid())),
--           p->>'address', pm, items, tot, ex, fee, base - ifd, nullif(p->>'delivery_date','')::date,
--           case when pm = 'instapay_now' then 'awaiting' else 'cod' end,
--           case when jsonb_typeof(p->'attribution')='object' and length((p->'attribution')::text)<800 then p->'attribution' end,
--           dcode, disc, pref, proof, ifd)
--   returning order_number into n;
--   insert into order_events(order_id, status, by_role) select id, 'new', 'customer' from orders where order_number = n;
--   return n;
-- end $function$
