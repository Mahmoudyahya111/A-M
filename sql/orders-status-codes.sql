-- One status column, one vocabulary: codes only.
--
-- The order status select sent a code since #475, but the function it calls accepted ANY text from
-- an owner and wrote it straight into orders.status. A page cached before #475 sends the Arabic
-- label as the option's value, and the row then held "في الطريق للعميل" - which every other screen
-- (Accounting, ERP, Tax, the customer's own page) compares against the English codes and so no
-- longer recognises. Proven on the live database on 25 Dec: the function stored the label without
-- an error, and the row had to be repaired by hand.
--
-- Two things here:
--   1. set_order_status now maps a label - Arabic or English - back to its code, and refuses
--      anything it does not know instead of writing it.
--   2. orders.status carries a check constraint, so no future function, script or client can put
--      anything else in the column at all.
--
-- Run the scan first; it must print only codes:
--   select status, count(*) from public.orders group by 1 order by 2 desc;
-- Undo: sql/orders-status-codes-undo.sql

create or replace function public.set_order_status(p_order bigint, p_status text)
returns void
language plpgsql security definer set search_path = public as $$
declare r text := my_role(); f text[] := order_flow(); cur text; photo text; pay text; i int; c int; norm text;
begin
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
  if r = 'owner' then null;
  elsif r = 'manufacturer' and i between 2 and 6 and i = c + 1 then null;
  elsif r = 'delivery'     and i between 7 and 9 and i = c + 1 then null;
  else raise exception 'This step is not allowed from the current status (%).', cur; end if;
  if p_status = 'ready for pickup' and photo is null and r <> 'owner' then raise exception 'Upload the product photo first'; end if;
  update orders set status = p_status where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, p_status, r);
end $$;

alter table public.orders drop constraint if exists orders_status_is_code;
alter table public.orders add constraint orders_status_is_code check (
  status in ('new','obtaining material','cutting','assembling','adding product photo',
             'ready for pickup','on the way to manufacturer','picked up','on the way to customer',
             'arrived at customer','delivered','cancelled')
);
