-- TELEGANT - read paths that must ignore a soft-deleted order.
-- Part of the owner-only delete feature; the columns and RPCs live in supabase-order-delete.sql.
-- Applied before any screen can delete an order, so no total can ever include a hidden row.

-- 1. Accounting: revenue by month came straight from delivered orders.
create or replace view accounting_monthly as
 SELECT m,
    sum(rev) AS revenue,
    sum(cost) AS costs
   FROM ( SELECT (date_trunc('month'::text, orders.created_at))::date AS m,
            COALESCE(orders.total, (0)::numeric) AS rev,
            (0)::numeric AS cost
           FROM orders
          WHERE orders.status = 'delivered'::text AND orders.deleted_at IS NULL
        UNION ALL
         SELECT (date_trunc('month'::text, (ledger.entry_date)::timestamp with time zone))::date AS date_trunc,
            0,
            ledger.amount
           FROM ledger
          WHERE (ledger.kind = ANY (ARRAY['purchase'::text, 'expense'::text]))
        UNION ALL
         SELECT (date_trunc('month'::text, (ledger.entry_date)::timestamp with time zone))::date AS date_trunc,
            ledger.amount,
            0
           FROM ledger
          WHERE (ledger.kind = 'other_income'::text)) t
  GROUP BY m;

-- 2. The staff queues: a deleted order must not appear for the maker or the driver.
create or replace function staff_orders()
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare r text := my_role();
begin
  if r = 'manufacturer' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',id,'order_number',order_number,'status',status,'items',items,
      'delivery_date',delivery_date,'product_photo',product_photo) order by created_at) from orders
      where payment_status <> 'awaiting' and deleted_at is null
        and status in ('new','obtaining material','cutting','assembling','adding product photo','ready for pickup')), '[]');
  elsif r = 'delivery' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',id,'order_number',order_number,'status',status,'customer_name',customer_name,
      'phone',phone,'address',address,'payment_method',payment_method,'total',total,'delivery_date',delivery_date) order by created_at) from orders
      where payment_status <> 'awaiting' and deleted_at is null
        and status in ('ready for pickup','on the way to manufacturer','picked up','on the way to customer','arrived at customer')), '[]');
  end if;
  raise exception 'Not allowed';
end $fn$;

-- 3. How full each delivery day is: a deleted order frees its slot.
create or replace function delivery_counts()
returns jsonb language plpgsql security definer set search_path = public as $fn$
begin
  return (select coalesce(jsonb_object_agg(delivery_date::text, n), '{}'::jsonb) from
    (select delivery_date, count(*) n from orders
      where delivery_date >= current_date and status <> 'cancelled' and deleted_at is null
      group by delivery_date) t);
end $fn$;

-- 4. Order tracking: a deleted order is not found, for anybody.
create or replace function track_order(p_order_number text, p_email text)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare o public.orders;
begin
  select * into o from orders
    where order_number = upper(trim(p_order_number)) and deleted_at is null;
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
end $fn$;
