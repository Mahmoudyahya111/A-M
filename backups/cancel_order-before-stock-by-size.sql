CREATE OR REPLACE FUNCTION public.cancel_order(p_order bigint, p_reason text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o orders; r text := my_role(); it jsonb;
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
  for it in select value from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) loop           -- put the stock back
    update products set stock = stock + greatest(coalesce((it->>'qty')::int, 1), 1) where slug = it->>'color';
  end loop;
  update orders set status = 'cancelled', cancel_reason = left(trim(p_reason), 500), cancelled_by = case when r = 'owner' then 'owner' else 'customer' end,
         cancelled_at = now(), refund_status = case when payment_status = 'received' then 'due' else 'none' end where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'cancelled', coalesce(r, 'customer'));
  return o.order_number;
end $function$

