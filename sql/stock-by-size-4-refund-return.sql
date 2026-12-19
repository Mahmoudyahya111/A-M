-- TELEGANT - stock per size. Step 4: a refund asks whether the item came back.
-- Run once in Supabase > SQL Editor, after step 3.
--
-- The owner makes the choice at the moment of refunding, per order:
--   p_returned = true   the shirt is back, so the size goes back into stock
--   p_returned = false  the customer keeps it, so stock is left exactly as it is
-- An order that was cancelled already had its stock put back by cancel_order, so a refund of it
-- never returns the stock a second time, whichever way this is answered.
--
-- The 3-argument version is dropped so there is only one refund_order to call; an old call that
-- leaves the choice out gets "not returned", which can never invent stock.

drop function if exists public.refund_order(bigint, numeric, text);

create or replace function public.refund_order(p_order bigint, p_amount numeric, p_reason text, p_returned boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare o orders; it jsonb; q int; sz text;
begin
  if my_role() <> 'owner' then raise exception 'Only the owner can refund'; end if;
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'Order not found'; end if;
  if o.refund_status = 'refunded' then raise exception 'This order is already refunded'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > o.total then raise exception 'Refund must be between 1 and the order total (% EGP)', o.total; end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'Please write a short note for the refund'; end if;
  -- STOCK BY SIZE: only when the owner says the item came back, and only when cancelling has not
  -- already returned it. Each line goes back on the size that was taken.
  if coalesce(p_returned, false) and o.status <> 'cancelled' then
    for it in select value from jsonb_array_elements(coalesce(o.items, '[]'::jsonb)) loop
      q := greatest(coalesce((it->>'qty')::int, 1), 1);
      sz := lower(btrim(coalesce(it->>'size', '')));
      if sz <> '' and sz <> 'custom' then
        update product_sizes s set stock = s.stock + q
          from products p
         where p.id = s.product_id and p.slug = it->>'color' and s.size = sz;
      end if;
    end loop;
  end if;
  update orders set refund_status = 'refunded', refund_amount = p_amount, refund_reason = left(trim(p_reason), 500), refunded_at = now() where id = p_order;
  insert into order_events(order_id, status, by_role) values (p_order, 'refunded', 'owner');
end $$;
grant execute on function public.refund_order(bigint, numeric, text, boolean) to anon, authenticated;
