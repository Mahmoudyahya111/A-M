-- TELEGANT - Reconciliation: read the books side exactly as the books' own reports read it
-- Applied: no. Written 27 Dec 2026. Undo: sql/reconciliation-books-side-undo.sql
--
-- What was wrong: recon_balance and recon_book_rows filtered only "not void", while every report in
-- books-core.sql filters "(not j.void and j.source <> 'reversal')". A reversed entry is kept twice in
-- the journal - the original is marked void and a reversal row carries the opposite lines - and the
-- books' reports leave BOTH out, so the pair cancels. Reading only "not void" kept the reversal and
-- dropped the original, which turned a cancelled entry into a live one: on the owner's own data the
-- InstaPay pot read 1,198.80 here while the Books tab read 6,900.60, and cash read 3,840.66 against
-- -5,800.00. A reconciliation against the wrong balance is worse than none, so this puts both
-- functions on the same filter as the rest of the books.
--
-- Nothing else changes: same columns, same order, same arguments.

create or replace function public.recon_balance(p_account int, p_at date) returns numeric
language sql stable set search_path = public as $$
  select coalesce(sum(l.debit - l.credit), 0)
  from book_lines l join book_journal j on j.id = l.journal_id
  where l.account_id = p_account and j.entry_date <= p_at
    and not j.void and j.source <> 'reversal'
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
    where l.account_id = p_account and j.entry_date between p_from and p_to
      and not j.void and j.source <> 'reversal'
    group by j.id, j.entry_date, j.source, j.source_id, j.memo, j.memo_ar
  )
  select id, entry_date, source, source_id, memo, memo_ar, partner, debit, credit,
         (debit - credit)::numeric(14,2) as amount,
         sum(debit - credit) over (order by entry_date, id)::numeric(14,2) as running
  from r
  order by entry_date, id
$$;

revoke execute on function public.recon_balance(int,date) from anon;
revoke execute on function public.recon_book_rows(int,date,date) from anon;
