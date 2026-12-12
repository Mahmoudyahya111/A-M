-- Discount codes for TELEGANT (12 Dec 2026)
-- What this does:
--   1. New table public.discount_codes: one row per code the owner generates in the admin.
--      kind = 'percent' (value = % off the items) or 'amount' (value = EGP off the items).
--      expires_on = last day the code works (null = never expires).
--      max_uses = how many orders may use it (null = unlimited). Uses are counted from the
--      orders table itself, so cancelling an order gives the use back and the count cannot drift.
--      active = off switch. Codes are stored upper-case; the store compares upper-case.
--   2. Two new nullable columns on public.orders: discount_code, discount_amount.
--      Existing rows stay exactly as they are (null / 0). Nothing else on orders changes.
--   3. public.check_discount(code, subtotal): read-only check the checkout calls when the
--      customer presses Apply. Returns {ok:true, code, kind, value, discount} or
--      {ok:false, reason:'not_found'|'inactive'|'expired'|'used_up'|'empty'}.
--      Safe for signed-out visitors: it only answers about a code they typed.
--   4. public.place_order: same function as today plus the discount. The server looks the code
--      up again, checks it again, and works out the amount itself; the browser cannot send a
--      discount. total = subtotal - discount + delivery fee. An invalid, expired, inactive or
--      used-up code stops the order with a clear message, and because the whole call is one
--      transaction the stock it took is given back.
--
-- How to apply: Supabase dashboard -> SQL editor -> paste this whole file -> Run. Safe to re-run.
-- The store keeps working while this is applied: the old checkout sends no code, and the new
-- checkout only sends one when the customer typed one.

-- 1) the codes ------------------------------------------------------------------------------
create table if not exists public.discount_codes (
  id          bigserial primary key,
  code        text not null unique,
  kind        text not null check (kind in ('percent', 'amount')),
  value       numeric not null check (value > 0),
  expires_on  date,
  max_uses    integer check (max_uses is null or max_uses > 0),
  active      boolean not null default true,
  note        text,
  created_at  timestamptz not null default now(),
  created_by  uuid default auth.uid(),
  constraint discount_codes_code_shape check (code = upper(btrim(code)) and code ~ '^[A-Z0-9-]{3,32}$'),
  constraint discount_codes_percent_max check (kind <> 'percent' or value <= 100)
);

comment on table public.discount_codes is 'Owner-generated discount codes. Read/written by the owner only; the checkout checks a code through check_discount().';

alter table public.discount_codes enable row level security;

drop policy if exists "owner manages discount codes" on public.discount_codes;
create policy "owner manages discount codes" on public.discount_codes
  for all to public using (is_owner()) with check (is_owner());

-- nobody but the owner (and the two functions below) may touch this table
revoke all on public.discount_codes from anon;

-- 2) the order record -----------------------------------------------------------------------
alter table public.orders add column if not exists discount_code text;
alter table public.orders add column if not exists discount_amount numeric not null default 0;
create index if not exists orders_discount_code_idx on public.orders (upper(discount_code));

-- 3) the check the checkout calls ------------------------------------------------------------
create or replace function public.check_discount(p_code text, p_subtotal numeric default 0)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.discount_codes; sub numeric := greatest(coalesce(p_subtotal, 0), 0); used int; disc numeric;
begin
  if nullif(btrim(coalesce(p_code, '')), '') is null then return jsonb_build_object('ok', false, 'reason', 'empty'); end if;
  select * into c from discount_codes where code = upper(btrim(p_code));
  if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
  if not c.active then return jsonb_build_object('ok', false, 'reason', 'inactive'); end if;
  if c.expires_on is not null and c.expires_on < current_date then
    return jsonb_build_object('ok', false, 'reason', 'expired', 'expires_on', c.expires_on);
  end if;
  if c.max_uses is not null then
    select count(*) into used from orders
     where upper(coalesce(discount_code, '')) = c.code and cancelled_at is null;
    if used >= c.max_uses then return jsonb_build_object('ok', false, 'reason', 'used_up'); end if;
  end if;
  disc := case when c.kind = 'percent' then round(sub * c.value / 100.0, 2) else least(c.value, sub) end;
  if disc > sub then disc := sub; end if;
  return jsonb_build_object('ok', true, 'code', c.code, 'kind', c.kind, 'value', c.value, 'discount', disc);
end $$;

revoke all on function public.check_discount(text, numeric) from public;
grant execute on function public.check_discount(text, numeric) to anon, authenticated;

-- 4) place_order, with the discount worked out on the server ---------------------------------
create or replace function public.place_order(p jsonb) returns text
language plpgsql security definer set search_path = public as $$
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
end $$;

-- --------------------------------------------------------------------------------------------
-- Undo (run in the SQL editor, in this order):
--   drop function if exists public.check_discount(text, numeric);
--   alter table public.orders drop column if exists discount_amount;
--   alter table public.orders drop column if exists discount_code;
--   drop table if exists public.discount_codes;
--   -- then put the old place_order back:
--   --   the body is in backups/place_order-before-discount.sql in the repo
-- The two dropped columns are the only thing that touches existing data: any order that used a
-- code keeps its correct total, but loses the record of which code it was. Export those rows
-- first if you want to keep them:
--   select order_number, discount_code, discount_amount from public.orders where discount_amount > 0;
