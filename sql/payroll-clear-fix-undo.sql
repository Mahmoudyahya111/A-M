-- TELEGANT - UNDO for sql/payroll-clear-fix.sql.
-- The previous version of pay_clear_test_data lives in sql/payroll-invoice-delete.sql; run that file
-- to restore it. It deletes journal rows and will fail again on any reversed run.
--
-- He pressed the clear button on the live admin and got:
--   update or delete on table "book_journal" violates foreign key constraint
--   "book_journal_reverses_fkey" on table "book_journal"
--
-- Cause: the clear deleted the journal rows the cleared runs had posted. A reversal row points at
-- the row it reverses through book_journal.reverses, so once a run had been reversed the original
-- could not be deleted at all, and the button failed in front of him.
--
-- The fix, and the behaviour chosen for it: the postings are REVERSED, never deleted. Each entry
-- the cleared runs posted is reversed inside the same function call, so the pair cancels in every
-- report (see sql/books-reversal-fix.sql) and the record of why a number changed stays in the
-- journal. No journal row is ever deleted, so no pointer can be left hanging.
--
-- UNDO: run sql/payroll-invoice-delete.sql again to put the deleting version back.

create or replace function public.pay_clear_test_data(p_typed text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_people int; n_runs int; n_lines int; n_journals int; n_rev int := 0; r record;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_typed),'') <> 'CLEAR PAYROLL' then
    raise exception 'Type CLEAR PAYROLL to confirm';
  end if;
  select count(*) into n_people from pay_people;
  select count(*) into n_runs from pay_runs;
  select count(*) into n_lines from pay_lines;
  select count(*) into n_journals from book_journal where source in ('payroll','payroll_paid');

  /* The postings of the runs being cleared are reversed here, before the runs go, so the pair
     cancels in every report and nothing points at a row that is gone. */
  for r in
    select j.id from book_journal j
     where j.source in ('payroll','payroll_paid')
       and not j.void
       and j.source_id in (select id::text from pay_runs)
     order by j.id
  loop
    perform book_reverse(r.id, 'Payroll test data cleared');
    n_rev := n_rev + 1;
  end loop;

  /* Owners are never removed, by the query itself rather than by anything on the page: a person
     whose staff login belongs to an owner account stays, and so do their lines. */
  delete from pay_lines where person_id not in (
    select pp.id from pay_people pp join profiles pr on pr.id = pp.profile_id
    where pr.role = 'owner');
  delete from pay_runs where not exists (select 1 from pay_lines l where l.run_id = pay_runs.id);
  delete from pay_people pp where not exists (
    select 1 from profiles pr where pr.id = pp.profile_id and pr.role = 'owner');

  return jsonb_build_object('people', n_people, 'runs', n_runs, 'lines', n_lines,
    'journals_seen', n_journals, 'journals_reversed', n_rev,
    'journal_total_after', (select count(*) from book_journal));
end $$;
revoke execute on function public.pay_clear_test_data(text) from anon;
