-- InstaPay: the number comes off the site, and an order no longer waits for a transfer reference
-- (19 Dec 2026)
--
-- Why this file exists:
--   1. The InstaPay number sat in site_settings key 'instapay', and the public read policy on that
--      table listed 'instapay' among the keys anyone may read. So the number was not only printed on
--      the cart page: any visitor holding the store's public key could read it straight from the API.
--      The owner asked for it to stop being shown to customers. The setting itself stays (the owner
--      still edits it in the admin), and the owner still reads it; the public policy no longer
--      includes it.
--   2. place_order() refused an InstaPay "pay now" order unless the customer had already typed a
--      transfer reference. Under the new flow the customer cannot have one: the number reaches them
--      by email after they order. The requirement is removed; everything else in the function is
--      exactly as it was (prices, stock, discount, attribution, the InstaPay fee, the events row).
--      payment_ref and payment_proof are still accepted and stored when they are given (the private
--      upload page sets them later).
--
-- How to apply: Supabase dashboard -> SQL editor -> paste this whole file -> Run. Safe to re-run.

-- 1) the number is no longer a public setting ------------------------------------------------
drop policy if exists "anyone reads public settings" on public.site_settings;
create policy "anyone reads public settings" on public.site_settings
  for select to public
  using (
    key = any (array['pixel', 'chat_enabled', 'chat_schedule'])
    or coalesce(public.is_owner(), false)
  );

-- 2) an InstaPay order no longer needs a transfer reference up front -------------------------
create or replace function public.place_order(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare n text; it jsonb; pr public.products; q int; unit numeric; tot numeric := 0; fee numeric; ex boolean; items jsonb := '[]'::jsonb;
        dcode text; dc public.discount_codes; disc numeric := 0; dused int;
        pm text := p->>'payment_method'; pref text; proof text;
        base numeric; ifd numeric := 0;
begin
  if auth.uid() is null and nullif(p->>'email','') is null then raise exception 'An email address is required to place an order'; end if;
  if jsonb_array_length(coalesce(p->'items','[]'::jsonb)) = 0 then raise exception 'Your cart is empty'; end if;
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

-- -------------------------------------------------------------------------------------------
-- Undo (SQL editor), in this order:
--   drop policy if exists "anyone reads public settings" on public.site_settings;
--   create policy "anyone reads public settings" on public.site_settings for select to public
--     using (key = any (array['pixel','instapay','chat_enabled','chat_schedule']) or coalesce(public.is_owner(), false));
--   -- and put the previous place_order back, which refuses an InstaPay order with no reference:
--   --   paste the definition from sql/instapay-by-email-1-undo-place_order.sql (kept beside this file)
-- Nothing is deleted: the setting and every order stay where they are.
