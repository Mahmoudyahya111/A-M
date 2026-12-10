-- TELEGANT: track_order must fail closed for a signed-out caller.
--
-- The guard used to read:
--   if not (o.user_id is not null and o.user_id = auth.uid())
--      and (nullif(trim(p_email),'') is null or lower(coalesce(o.email,'')) <> lower(trim(p_email)))
-- For a signed-out caller auth.uid() is NULL, so `o.user_id = auth.uid()` is NULL and the
-- whole first half evaluates to NULL. `NULL AND <true>` is NULL, which the IF treats as
-- false, so the email check was skipped and any order that belongs to an account could be
-- read by order number alone (the numbers are sequential).
--
-- coalesce(..., false) makes a signed-out caller fail closed. A signed-in owner of the order
-- is still let in, a guest order behaves exactly as it did, and the returned shape is
-- unchanged.

CREATE OR REPLACE FUNCTION public.track_order(p_order_number text, p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    'cancelled_by', o.cancelled_by, 'cancel_reason', o.cancel_reason,
    'refund_status', o.refund_status, 'refund_amount', o.refund_amount, 'refund_reason', o.refund_reason);
end $function$;
