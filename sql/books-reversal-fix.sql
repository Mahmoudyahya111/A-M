-- TELEGANT - a reversed entry must leave every report, not half of it.
--
-- The defect he reported: he deleted/reversed test items and the numbers stayed in the books
-- and in the later papers. What was happening:
--
--   book_reverse() marks the original entry void AND writes a separate entry with source
--   'reversal'. Every report filtered "not void", so it dropped the original and kept the
--   reversal. The reversal carries the opposite side, so a wage cost of 15,000 came back out
--   of the reports as MINUS 15,000, which the profit and loss reads as income: December showed
--   a profit of 15,506.25 with no sales at all. The pair also lands in two different periods,
--   because the reversal is dated the day it was made while the payroll entry is dated the last
--   day of its month, so the two halves never cancel inside one period either.
--
-- The fix: a reversal pair is one act. Reports keep the original's own void test and drop the
-- reversal entry that goes with it, so the pair cancels in every period and in every report -
-- trial balance, profit and loss, balance sheet, account, VAT, and what is waiting to post.
-- Nothing is deleted and no entry of his is rewritten: both rows stay in the journal as the
-- record that it happened.
--
-- Applied live 2026-12-22. Undo: sql/books-reversal-fix-undo.sql
--
-- After it: book_pnl('2026-12-01','2026-12-22') wages 0, employer_si 0, net_profit 0;
-- book_trial_balance for the same dates 0.00 / 0.00; book_balance_sheet difference 0.00.

select set_config('request.jwt.claims', json_build_object('sub', (select id::text from profiles where role='owner' and status='approved' order by id limit 1), 'email', 'books-verify@instinct')::text, false) as claims_set;

do $$
declare r record; src text; n int := 0;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
     where ns.nspname = 'public'
       and p.proname in ('book_pnl','book_trial_balance','book_balance_sheet','book_gl','book_vat','book_pending','book_revenue_lines','book_expense_lines')
  loop
    src := pg_get_functiondef(r.oid);
    if position('(not j.void or j.source = ''reversal'')' in src) > 0 then
      src := replace(src, '(not j.void or j.source = ''reversal'')', '(not j.void and j.source <> ''reversal'')');
      execute src; n := n + 1;
    elsif position('not j.void' in src) > 0 then
      src := replace(src, 'not j.void', '(not j.void and j.source <> ''reversal'')');
      execute src; n := n + 1;
    end if;
  end loop;
  raise notice 'rewritten % functions', n;
end $$;
