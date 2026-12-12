CREATE OR REPLACE FUNCTION public.set_order_status(p_order bigint, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r text := my_role(); f text[] := order_flow(); cur text; photo text; pay text; i int; c int;
begin
  select status, product_photo, payment_status into cur, photo, pay from orders where id = p_order;
  if cur is null then raise exception 'Order not found'; end if;
  if cur = 'cancelled' then raise exception 'This order is cancelled'; end if;
  i := array_position(f, p_status); c := coalesce(array_position(f, cur), 0);
  if r = 'owner' then null;
  elsif pay = 'awaiting' then raise exception 'Waiting for the owner to confirm the payment';
  elsif r = 'manufacturer' and i between 2 and 6 and i = c + 1 then null;
  elsif r = 'delivery'     and i between 7 and 9 and i = c + 1 then null;
  else raise exception 'This step is not allowed from the current status (%).', cur; end if;
  if p_status = 'ready for pickup' and photo is null and r <> 'owner' then raise exception 'Upload the product photo first'; end if;
  update orders set status = p_status where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, p_status, r);
end $function$

