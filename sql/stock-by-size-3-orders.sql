-- TELEGANT - stock per size. Step 3: placing, cancelling and refunding an order take and return
-- the size that was actually ordered. Run once in Supabase > SQL Editor, after step 2.
-- The rest of place_order (prices, discounts, InstaPay fee, transfer proof, attribution) is
-- unchanged, character for character, apart from the stock lines marked below.

create or replace function public.place_order(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare n text; it jsonb; pr public.products; q int; unit numeric; tot numeric := 0; fee numeric; ex boolean; items jsonb := '[]'::jsonb;
        dcode text; dc public.discount_codes; disc numeric := 0; dused int;
        pm text := p->>'payment_method'; pref text; proof text;
        base numeric; ifd numeric := 0;
        sz text; left_n int;
begin
  if auth.uid() is null and nullif(p->>'email','') is null then raise exception 'An email address is required to place an order'; end if;
  if jsonb_array_length(coalesce(p->'items','[]'::jsonb)) = 0 then raise exception 'Your cart is empty'; end if;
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

create or replace function public.cancel_order(p_order bigint, p_reason text)
returns text language plpgsql security definer set search_path = public as $$
declare o orders; r text := my_role(); it jsonb; q int; sz text;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status = 'cancelled' then raise exception 'This order is already cancelled'; end if;
  if o.status = 'delivered' then raise exception 'A delivered order cannot be cancelled. Use a refund instead.'; end if;
  if r = 'owner' then null;
  elsif o.user_id = auth.uid() then
    if o.status not in ('new', 'obtaining material') then raise exception 'This order can no longer be cancelled because we have started making it. Please contact us.'; end if;
  else raise exception 'Not allowed'; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please write a short reason for the cancellation'; end if;
  -- STOCK BY SIZE: put the stock back on the size that was taken, not on the product as a whole
  for it in select value from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) loop
    q := greatest(coalesce((it->>'qty')::int, 1), 1);
    sz := lower(btrim(coalesce(it->>'size', '')));
    if sz <> '' and sz <> 'custom' then
      update product_sizes s set stock = s.stock + q
        from products p
       where p.id = s.product_id and p.slug = it->>'color' and s.size = sz;
    end if;
  end loop;
  update orders set status = 'cancelled', cancel_reason = left(trim(p_reason), 500), cancelled_by = case when r = 'owner' then 'owner' else 'customer' end,
         cancelled_at = now(), refund_status = case when payment_status = 'received' then 'due' else 'none' end where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'cancelled', coalesce(r, 'customer'));
  return o.order_number;
end $$;

create or replace function public.refund_order(p_order bigint, p_amount numeric, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare o orders; it jsonb; q int; sz text;
begin
  if my_role() <> 'owner' then raise exception 'Only the owner can refund'; end if;
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.refund_status = 'refunded' then raise exception 'This order is already refunded'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > o.total then raise exception 'Refund must be between 1 and the order total (% EGP)', o.total; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please write a short note for the refund'; end if;
  -- STOCK BY SIZE: a refunded order comes back into stock, on the size that went out. An order
  -- that was already cancelled put its stock back then, so it is not counted twice.
  if o.status <> 'cancelled' then
    for it in select value from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) loop
      q := greatest(coalesce((it->>'qty')::int, 1), 1);
      sz := lower(btrim(coalesce(it->>'size', '')));
      if sz <> '' and sz <> 'custom' then
        update product_sizes s set stock = s.stock + q
          from products p
         where p.id = s.product_id and p.slug = it->>'color' and s.size = sz;
      end if;
    end loop;
  end if;
  update orders set refund_status = 'refunded', refund_amount = p_amount, refund_reason = left(trim(p_reason), 500), refunded_at = now() where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'refunded', 'owner');
end $$;
