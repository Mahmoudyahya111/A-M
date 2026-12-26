-- Refunds of soft-deleted orders stay out of the books.
--
-- His rule: a soft-deleted order counts for nothing - not in the statement, not in the
-- profit and loss. The refund path was the one place that ignored it: a refund posted
-- before the order was deleted stayed in the P&L, and because the order was deleted the
-- posting check could not see it had ever been posted, so every "post what is waiting"
-- posted it again. Two December refunds were sitting in the P&L that way:


--
-- This file: 1) refuses to post a refund for a soft-deleted order, 2) stops the pending
-- list from offering one, 3) once, voids any refund entry already sitting in the books
-- for an order that is now soft-deleted. Nothing is deleted: the refund rows on the
-- orders and the journal rows themselves all stay where they are.

-- ============================================================ 11. posting: a refund
create or replace function public.book_post_refund(p_id bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare o record; jid bigint; amt numeric(12,2); pot int;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into o from orders where id = p_id;
  if o is null then raise exception 'No order %', p_id; end if;
  -- A soft-deleted order counts for nothing anywhere else, so its refund is not posted either.
  if o.deleted_at is not null then return null; end if;
  if coalesce(o.refund_status,'') <> 'refunded' then raise exception 'Order % has no refund', o.order_number; end if;
  if exists (select 1 from book_journal where source='refund' and source_id = p_id::text and not void) then
    return null;
  end if;
  amt := round(coalesce(o.refund_amount,0)::numeric, 2);
  if amt <= 0 then raise exception 'Order % has no refund amount', o.order_number; end if;
  pot := case when o.payment_method = 'cod' then book_account_id('1000') else book_account_id('1010') end;

  insert into book_journal (entry_date, period, memo, source, source_id, created_by)
  values (coalesce(o.refunded_at, now())::date, to_char(coalesce(o.refunded_at, now()),'YYYY-MM'),
          'Refund on '||o.order_number||coalesce(' · '||o.refund_reason,''), 'refund', p_id::text,
          coalesce(auth.jwt()->>'email',''))
  returning id into jid;

  insert into book_lines (journal_id, account_id, debit, credit, memo, partner) values
    (jid, book_account_id('4035'), amt, 0, 'Refund', o.customer_name),
    (jid, pot, 0, amt, 'Refund paid back', o.customer_name);
  return jid;
end $$;

-- ============================================================ 15. post everything that is waiting
create or replace function public.book_post_pending() returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_o int := 0; n_r int := 0; n_l int := 0; r record;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  for r in select id from ledger l
           where not exists (select 1 from book_journal j where j.source='ledger' and j.source_id = l.id::text and not j.void)
           order by entry_date loop
    perform book_post_ledger(r.id); n_l := n_l + 1;
  end loop;
  for r in select id from orders o
           where o.status='delivered' and o.deleted_at is null
             and not exists (select 1 from book_journal j where j.source='order' and j.source_id = o.id::text and not j.void)
           order by coalesce(delivered_at, created_at) loop
    perform book_post_order(r.id); n_o := n_o + 1;
  end loop;
  for r in select id from orders o
           where o.refund_status='refunded' and coalesce(o.refund_amount,0) > 0
             and o.deleted_at is null
             and not exists (select 1 from book_journal j where j.source='refund' and j.source_id = o.id::text and not j.void)
           order by refunded_at loop
    perform book_post_refund(r.id); n_r := n_r + 1;
  end loop;
  return jsonb_build_object('ledger', n_l, 'orders', n_o, 'refunds', n_r);
end $$;

-- Once: any refund entry already in the books for an order that is now soft-deleted stops counting.
update book_journal j set void = true
 where j.source = 'refund' and not j.void
   and exists (select 1 from orders o where o.id::text = j.source_id and o.deleted_at is not null);
