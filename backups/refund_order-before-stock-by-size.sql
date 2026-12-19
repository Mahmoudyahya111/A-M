CREATE OR REPLACE FUNCTION public.refund_order(p_order bigint, p_amount numeric, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o orders;
begin
  if my_role() <> 'owner' then raise exception 'Only the owner can refund'; end if;
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.refund_status = 'refunded' then raise exception 'This order is already refunded'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > o.total then raise exception 'Refund must be between 1 and the order total (% EGP)', o.total; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please write a short note for the refund'; end if;
  update orders set refund_status = 'refunded', refund_amount = p_amount, refund_reason = left(trim(p_reason), 500), refunded_at = now() where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'refunded', 'owner');
end $function$

