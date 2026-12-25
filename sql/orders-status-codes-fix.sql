-- TELEGANT - orders.status holds codes only, with every live guard kept
-- Applied live 25 Dec 2026. Undo: sql/orders-status-codes-fix-undo.sql
--
-- Proved against the live database after applying, as the owner:
--   set_order_status(3, 'في الطريق للعميل')  -> the row read 'on the way to customer', then put back to 'delivered'
--   set_order_status(3, 'bogus status')      -> 'Unknown order status: bogus status. Nothing was changed.', row unchanged
--   update orders set status = 'في الطريق للعميل' -> refused: new row for relation "orders" violates check constraint "orders_status_is_code"
--   and the applied body still reads the two guards: public.mfa_ok() and public.admin_tab_edit('Orders')
--
-- Why this file and not sql/orders-status-codes.sql as written: that file rebuilds
-- set_order_status from an older version of the function and drops two guards that are live today -
--   * the two-factor gate  `if not public.mfa_ok() then raise exception 'Two-factor sign-in required'`
--   * the per-tab access check `public.admin_tab_edit('Orders')`, replaced by `r = 'owner'`, which
--     would take status changes away from anyone granted edit on the Orders tab
-- Applying it as written would have removed both. This file is the live function, unchanged except
-- for the label mapping and the refusal of an unknown status, plus the same check constraint.
--
-- Run the scan first; it must print only codes:
--   select status, count(*) from public.orders group by 1 order by 2 desc;

CREATE OR REPLACE FUNCTION public.set_order_status(p_order bigint, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r text := my_role(); f text[] := order_flow(); cur text; photo text; pay text; i int; c int; norm text;
begin if not public.mfa_ok() then raise exception 'Two-factor sign-in required' using errcode = '28000'; end if; 

  /* a status arrives as a code. A label - what a customer reads, in Arabic or English - is turned
     back into its code here, so a stale page can never put a word in the column. */
  select t.c into norm
    from (values
      ('new','new'), ('جديد','new'),
      ('obtaining material','obtaining material'), ('جمع الخامة','obtaining material'),
      ('cutting','cutting'), ('القص','cutting'),
      ('assembling','assembling'), ('التجميع','assembling'),
      ('adding product photo','adding product photo'), ('تصوير المنتج','adding product photo'),
      ('ready for pickup','ready for pickup'), ('جاهز للاستلام','ready for pickup'),
      ('on the way to manufacturer','on the way to manufacturer'), ('في الطريق للمصنع','on the way to manufacturer'),
      ('picked up','picked up'), ('اتاخد','picked up'),
      ('on the way to customer','on the way to customer'), ('في الطريق للعميل','on the way to customer'),
      ('arrived at customer','arrived at customer'), ('وصل للعميل','arrived at customer'),
      ('delivered','delivered'), ('اتسلّم','delivered'),
      ('cancelled','cancelled'), ('اتلغى','cancelled')
    ) as t(label, c)
   where lower(trim(t.label)) = lower(trim(coalesce(p_status, '')));
  if norm is null then
    raise exception 'Unknown order status: %. Nothing was changed.', coalesce(p_status, '');
  end if;
  p_status := norm;
  select status, product_photo, payment_status into cur, photo, pay from orders where id = p_order;
  if cur is null then raise exception 'Order not found'; end if;
  if cur = 'cancelled' then raise exception 'This order is cancelled'; end if;
  if pay = 'awaiting' and p_status <> 'cancelled' and p_status is distinct from cur then
    raise exception 'This InstaPay transfer is not confirmed yet. Nothing goes to manufacturing or delivery until you press "Confirm payment received" on this order.';
  end if;
  i := array_position(f, p_status); c := coalesce(array_position(f, cur), 0);
  if public.admin_tab_edit('Orders') then null;
  elsif r = 'manufacturer' and i between 2 and 6 and i = c + 1 then null;
  elsif r = 'delivery'     and i between 7 and 9 and i = c + 1 then null;
  else raise exception 'This step is not allowed from the current status (%).', cur; end if;
  if p_status = 'ready for pickup' and photo is null and not public.admin_tab_edit('Orders') then raise exception 'Upload the product photo first'; end if;
  update orders set status = p_status where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, p_status, r);
end $function$;


alter table public.orders drop constraint if exists orders_status_is_code;
alter table public.orders add constraint orders_status_is_code check (
  status in ('new','obtaining material','cutting','assembling','adding product photo',
             'ready for pickup','on the way to manufacturer','picked up','on the way to customer',
             'arrived at customer','delivered','cancelled')
);
