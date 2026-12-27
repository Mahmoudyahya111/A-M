-- TELEGANT - undo for sql/reconciliation-books-side.sql
-- Puts recon_balance and recon_book_rows back to the "not void" filter they had before.
-- (That filter is the wrong one: it counts a reversed entry. This file exists only so the change
-- can be reverted as a whole; running it puts the reconciliation page back out of step with the
-- Books tab.)

create or replace function public.recon_balance(p_account int, p_at date) returns numeric
language sql stable set search_path = public as $$
  select coalesce(sum(l.debit - l.credit), 0)
  from book_lines l join book_journal j on j.id = l.journal_id
  where l.account_id = p_account and j.entry_date <= p_at and not j.void
$$;

create or replace function public.recon_book_rows(p_account int, p_from date, p_to date)
returns table(journal_id bigint, entry_date date, source text, source_id text, memo text,
              memo_ar text, partner text, debit numeric, credit numeric, amount numeric, running numeric)
language sql stable set search_path = public as $$
  with r as (
    select j.id, j.entry_date, j.source, j.source_id, j.memo, j.memo_ar,
           nullif(max(coalesce(l.partner,'')),'') as partner,
           sum(l.debit)::numeric(14,2)  as debit,
           sum(l.credit)::numeric(14,2) as credit
    from book_lines l join book_journal j on j.id = l.journal_id
    where l.account_id = p_account and j.entry_date between p_from and p_to and not j.void
    group by j.id, j.entry_date, j.source, j.source_id, j.memo, j.memo_ar
  )
  select id, entry_date, source, source_id, memo, memo_ar, partner, debit, credit,
         (debit - credit)::numeric(14,2) as amount,
         sum(debit - credit) over (order by entry_date, id)::numeric(14,2) as running
  from r
  order by entry_date, id
$$;
