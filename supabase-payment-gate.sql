-- InstaPay orders stay out of production until the owner confirms the money (12 Dec 2026)
--
-- The rule: an InstaPay "pay now" order is not paid until the owner presses "Confirm payment
-- received" in the admin. Nothing goes to manufacturing or delivery before that.
--
-- What already enforced it (checked, unchanged here):
--   * staff_orders() only returns orders whose payment_status is not 'awaiting', so an unconfirmed
--     InstaPay order never reaches the manufacturer or the delivery screen at all.
--   * set_order_status() already refused staff moves on an 'awaiting' order.
-- What this file adds:
--   1. set_order_status(): the same refusal now also covers the owner. Any move of an 'awaiting'
--      order to another status is refused with a message telling him to confirm the payment first.
--      Cancelling an order is still allowed, and re-picking the current status is a no-op.
--      This closes the gap where the owner could push an unconfirmed order to "cutting" and the
--      order would then appear to staff already in production the moment payment was confirmed.
--   2. track_order(): now also returns payment_method and payment_status, so the customer's track
--      page can say "we are checking your InstaPay transfer" instead of showing a bare status.
--
-- How to apply: Supabase dashboard -> SQL editor -> paste this whole file -> Run. Safe to re-run.
-- Undo: paste backups/set_order_status-before-payment-gate.sql and backups/track_order-before-payment-gate.sql.

create or replace function public.set_order_status(p_order bigint, p_status text)
returns void
language plpgsql security definer set search_path = public as $$
declare r text := my_role(); f text[] := order_flow(); cur text; photo text; pay text; i int; c int;
begin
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

create or replace function public.track_order(p_order_number text, p_email text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from orders where order_number = upper(trim(p_order_number));
  if not found then return null; end if;
  if not coalesce(o.user_id is not null and o.user_id = auth.uid(), false)
     and (nullif(trim(p_email),'') is null or lower(coalesce(o.email,'')) <> lower(trim(p_email))) then
    return null;
  end if;
  return jsonb_build_object(
    'order_number', o.order_number, 'customer_name', o.customer_name, 'delivery_date', o.delivery_date,
    'items', o.items, 'status', o.status,
    'payment_method', o.payment_method, 'payment_status', o.payment_status,
    'cancelled_by', o.cancelled_by, 'cancel_reason', o.cancel_reason,
    'refund_status', o.refund_status, 'refund_amount', o.refund_amount, 'refund_reason', o.refund_reason);
end $$;
