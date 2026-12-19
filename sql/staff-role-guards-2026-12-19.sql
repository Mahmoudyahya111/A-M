-- TELEGANT - two staff functions had a null-role hole, 19 Dec 2026
--
-- Found in the second security pass of 19 Dec 2026 (staff role boundaries). my_role() returns the
-- role only for an APPROVED profile, so it is null for anyone who signed up and is still waiting for
-- the owner to approve them - and in SQL 'null in (...)' and 'null not in (...)' are null, which an
-- IF treats as false. Two functions tested the role that way and so skipped their own check for an
-- unapproved account:
--
--   set_order_photo  - 'if not (my_role() in ('manufacturer','owner') or ...)' skipped, so a pending
--                      account could set the photo on any order.
--   confirm_delivery - 'if r not in ('delivery','owner')' skipped, so a pending account reached the
--                      delivery code check (it still needed the order to be at the customer and the
--                      six-digit code, which is why this one was not exploitable on its own).
--
-- Both now coalesce the role to '' before comparing. Every other function already used
-- 'is distinct from', 'coalesce' or admin_tab_edit(), which fail closed; they are unchanged.
--
-- Run once in Supabase > SQL Editor. Safe to re-run. No data is touched.

CREATE OR REPLACE FUNCTION public.set_order_photo(p_order bigint, p_url text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  -- coalesce: my_role() is null for an account that is not approved yet, and 'null in (...)' is null,
  -- which an IF treats as false. Without the coalesce an unapproved account skipped this check entirely.
  if not (coalesce(my_role(), '') in ('manufacturer','owner') or public.admin_tab_edit('Orders')) then raise exception 'Not allowed'; end if;
  update orders set product_photo = p_url where id = p_order;
end $function$


CREATE OR REPLACE FUNCTION public.confirm_delivery(p_order bigint, p_code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r text := my_role(); s public.order_secrets; cur text;
begin
  -- coalesce: same null-role hole as set_order_photo - an unapproved account has a null role, and
  -- 'null not in (...)' is null, so the IF was skipped instead of raising.
  if coalesce(r, '') not in ('delivery','owner') then raise exception 'Not allowed'; end if;
  select status into cur from orders where id = p_order;
  if cur is distinct from 'arrived at customer' then raise exception 'Order is not at the customer yet'; end if;
  select * into s from order_secrets where order_id = p_order;
  if s.attempts >= 5 then return 'locked'; end if;
  if s.delivery_code <> trim(p_code) then update order_secrets set attempts = attempts + 1 where order_id = p_order; return 'wrong'; end if;
  update orders set status = 'delivered' where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'delivered', r);
  return 'ok';
end $function$


-- UNDO: put the two old bodies back by removing the coalesce from the two IF lines:
--   set_order_photo: if not (my_role() in ('manufacturer','owner') or public.admin_tab_edit('Orders')) then
--   confirm_delivery: if r not in ('delivery','owner') then
-- and re-run this file without the new lines. Nothing else in either function changed.
