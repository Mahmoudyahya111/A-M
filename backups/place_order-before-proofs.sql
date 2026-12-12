-- place_order as it was live before the InstaPay screenshot fix (12 Dec 2026), dumped from the database.
-- Restore with: paste this whole file into the Supabase SQL editor and Run.
CREATE OR REPLACE FUNCTION public.place_order(p jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n text; it jsonb; pr public.products; q int; unit numeric; tot numeric := 0; fee numeric; ex boolean; items jsonb := '[]'::jsonb;
        dcode text; dc public.discount_codes; disc numeric := 0; dused int;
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

  -- discount: the code is looked up and checked again here, and the amount is worked out here.
  -- The lock keeps two orders from spending the last use of the same code at the same moment.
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

  ex := coalesce((p->>'express')::boolean, false); fee := case when ex then 100 else 0 end;
  insert into orders(user_id,customer_name,phone,email,address,payment_method,items,subtotal,express,delivery_fee,total,delivery_date,payment_status,attribution,discount_code,discount_amount)
  values (auth.uid(), p->>'customer_name', p->>'phone',
          coalesce(nullif(p->>'email',''), (select email from auth.users where id = auth.uid())),
          p->>'address', p->>'payment_method', items, tot, ex, fee, tot - disc + fee, nullif(p->>'delivery_date','')::date,
          case when p->>'payment_method' = 'instapay_now' then 'awaiting' else 'cod' end,
          case when jsonb_typeof(p->'attribution')='object' and length((p->'attribution')::text)<800 then p->'attribution' end,
          dcode, disc)
  returning order_number into n;
  insert into order_events(order_id, status, by_role) select id, 'new', 'customer' from orders where order_number = n;
  return n;
end $function$

