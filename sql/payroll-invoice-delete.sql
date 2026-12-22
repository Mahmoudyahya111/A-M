-- TELEGANT - an invoice number for every person in a run, and a safe way to remove a person
-- Applied: no (run after sql/payroll.sql). Undo: sql/payroll-invoice-delete-undo.sql
--
-- 1. pay_lines.invoice_no: one number per person per month, given when the run is approved and
--    stored, so a past invoice reprints with the same number. Format PAY-<period>-<sequence>.
-- 2. pay_remove_person: deletes a person who has no payroll history, archives one who has, and
--    never touches a journal entry that was already posted.
-- 3. pay_restore_person: brings an archived person back.
-- 4. pay_delete_person: the owner's deliberate erase, needing the person's name typed, for
--    someone with history. It removes the payroll lines and the person and leaves the books alone.

alter table public.pay_lines add column if not exists invoice_no text;
comment on column public.pay_lines.invoice_no is 'The number printed on that person''s invoice for that month. Set once when the run is approved; a reprint reads it, never recomputes it.';

create or replace function public.pay_number_invoices(p_run bigint) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from pay_runs where id = p_run;
  if r is null then return; end if;
  update pay_lines l
     set invoice_no = 'PAY-' || r.period || '-' || lpad(x.rn::text, 3, '0')
    from (select id, row_number() over (order by name_en, id) rn from pay_lines where run_id = p_run) x
   where l.id = x.id and l.invoice_no is null;
end $$;

create or replace function public.pay_remove_person(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p record; n int;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into p from pay_people where id = p_id;
  if p is null then raise exception 'No such person'; end if;
  select count(*) into n from pay_lines where person_id = p_id;
  if n > 0 then
    update pay_people set active = false, end_date = coalesce(end_date, current_date) where id = p_id;
    return jsonb_build_object('action','archived','lines',n);
  end if;
  delete from pay_people where id = p_id;
  return jsonb_build_object('action','deleted','lines',0);
end $$;

create or replace function public.pay_restore_person(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  update pay_people set active = true, end_date = null where id = p_id;
end $$;

create or replace function public.pay_delete_person(p_id bigint, p_typed text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into p from pay_people where id = p_id;
  if p is null then raise exception 'No such person'; end if;
  if coalesce(trim(p_typed),'') <> p.name_en then
    raise exception 'Type the person''s name exactly to erase them';
  end if;
  delete from pay_lines where person_id = p_id;
  delete from pay_people where id = p_id;
  return jsonb_build_object('deleted', true, 'journal_kept', true);
end $$;

revoke execute on function public.pay_remove_person(bigint) from anon;
revoke execute on function public.pay_restore_person(bigint) from anon;
revoke execute on function public.pay_delete_person(bigint,text) from anon;
revoke execute on function public.pay_number_invoices(bigint) from anon;

-- 5. A role per person: what they do, printed on the invoice, and used to group a run.
--    Where the person also has a staff login, the record already points at it (profile_id);
--    the role here is a label for the payroll and never changes what that login can open.
alter table public.pay_people add column if not exists job_role text;
alter table public.pay_lines  add column if not exists job_role text;
comment on column public.pay_people.job_role is 'What this person does: pattern maker, manufacturing, delivery, admin, chat support. A label for the payroll only; it never changes a staff login''s access.';

-- 6. A testing reset for payroll only: every person, run, line, invoice and the wage journals
--    those runs posted. It is deliberately narrow - it cannot touch orders, customers or the
--    rest of the books - and it needs the phrase typed, because this one really does delete.
create or replace function public.pay_clear_test_data(p_typed text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_people int; n_runs int; n_lines int; n_journals int;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_typed),'') <> 'CLEAR PAYROLL' then
    raise exception 'Type CLEAR PAYROLL to confirm';
  end if;
  select count(*) into n_people from pay_people;
  select count(*) into n_runs from pay_runs;
  select count(*) into n_lines from pay_lines;
  select count(*) into n_journals from book_journal where source in ('payroll','payroll_paid');
  /* Owners are never removed, by the query itself rather than by anything on the page: a person
     whose staff login belongs to an owner account stays, and so do their lines. */
  delete from pay_lines where person_id not in (
    select pp.id from pay_people pp join profiles pr on pr.id = pp.profile_id
    where pr.role = 'owner');
  delete from pay_runs where not exists (select 1 from pay_lines l where l.run_id = pay_runs.id);
  delete from book_journal where source in ('payroll','payroll_paid')
    and source_id not in (select id::text from pay_runs);
  delete from pay_people pp where not exists (
    select 1 from profiles pr where pr.id = pp.profile_id and pr.role = 'owner');
  return jsonb_build_object('people', n_people, 'runs', n_runs, 'lines', n_lines, 'journals', n_journals,
    'journal_total_after', (select count(*) from book_journal));
end $$;

revoke execute on function public.pay_clear_test_data(text) from anon;
