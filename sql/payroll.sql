-- TELEGANT - payroll
-- Applied: no. Written 22 Dec 2026. Depends on sql/books-core.sql. Undo: sql/payroll-undo.sql
--
-- What this adds:
--   pay_people   the people he pays, added and edited by him, nothing hard-coded
--   pay_runs     one run for a month: draft -> approved -> paid (or reversed)
--   pay_lines    one line per person in that run, frozen the moment it is approved
--
-- The rules:
--   - nothing is invented. A person with no rate, or a counted basis with no count,
--     makes the line incomplete with the reason, and the run cannot be approved.
--   - deductions are his. Social insurance is worked out only when he marks the person
--     insured and gives an insured wage; payroll tax only when he marks them registered.
--     Otherwise gross equals net.
--   - approving a run posts one balanced entry to the books; the numbers in the run and
--     the numbers in the journal are the same numbers.
--   - an approved run is frozen: a correction is a reversal plus a new run, so a payslip
--     reprinted for a past month always shows what was actually paid.

-- ============================================================ accounts payroll needs
insert into public.book_accounts (code,name_en,name_ar,type,pot,is_system,sort) values
  ('1250','Advances to staff','سلف للعاملين','asset',false,true,22),
  ('4050','Deductions from pay','خصومات من المرتبات','income',false,true,65)
on conflict (code) do nothing;

-- ============================================================ the law's figures, with the date they took effect
-- Every rate the payroll uses lives here, not in code. When a figure changes, a new row is added
-- with the date it applies from; the payroll of a past month keeps using the row that was in force
-- then, so a reprint of an old payslip never changes because a rate moved.
create table if not exists public.pay_rates (
  effective_from date primary key,
  si_employee    numeric(6,4) not null,   -- the worker's share of social insurance
  si_employer    numeric(6,4) not null,   -- the employer's share
  si_floor       numeric(12,2) not null,  -- lowest insurable wage
  si_cap         numeric(12,2) not null,  -- highest insurable wage
  exemption      numeric(12,2) not null default 0,  -- annual personal exemption applied before the bands
  bands          jsonb not null,          -- [[up to, rate], ..., [null, top rate]] on annual taxable pay
  note           text
);

insert into public.pay_rates (effective_from, si_employee, si_employer, si_floor, si_cap, exemption, bands, note) values
  ('2026-01-01', 0.11, 0.1875, 2700, 16700, 0,
   '[[40000,0],[55000,0.10],[70000,0.15],[200000,0.20],[400000,0.225],[1200000,0.25],[null,0.275]]',
   'Social Insurance Law 148/2019: 11% worker, 18.75% employer, on the insured wage inside the 2,700 to 16,700 band (2026). Salary income tax on the annual slices of Income Tax Law 91/2005 art 8 as amended by Law 7/2024. The first slice up to 40,000 is nil, which is where the personal exemption sits in the amended schedule, so the exemption column is 0 and it is not counted twice.')
on conflict (effective_from) do nothing;

comment on table public.pay_rates is 'Payroll rates with the date each set took effect. A payslip for a past month uses the row in force in that month.';

create or replace function public.pay_rates_for(p_period text) returns public.pay_rates
language sql stable security definer set search_path = public as $$
  select * from pay_rates where effective_from <= (p_period || '-01')::date
  order by effective_from desc limit 1
$$;

create or replace function public.pay_progressive(p_amount numeric, p_bands jsonb) returns numeric
language plpgsql immutable as $$
declare tax numeric := 0; lo numeric := 0; b jsonb; hi numeric; rate numeric; i int;
begin
  if p_amount is null or p_amount <= 0 then return 0; end if;
  for i in 0 .. jsonb_array_length(p_bands) - 1 loop
    b := p_bands->i;
    hi := nullif(b->>0,'')::numeric;
    rate := coalesce((b->>1)::numeric, 0);
    if p_amount > lo then
      tax := tax + (least(p_amount, coalesce(hi, p_amount)) - lo) * rate;
    end if;
    exit when hi is null or p_amount <= hi;
    lo := hi;
  end loop;
  return greatest(tax, 0);
end $$;

-- ============================================================ people
create table if not exists public.pay_people (
  id            bigint generated always as identity primary key,
  name_en       text not null,
  name_ar       text,
  kind          text not null default 'employee' check (kind in ('employee','freelance')),
  pay_basis     text not null default 'monthly' check (pay_basis in ('monthly','per_piece','per_delivery','per_day')),
  rate          numeric(12,2) check (rate is null or rate >= 0),
  pay_method    text check (pay_method in ('cash','instapay','bank','wallet')),
  start_date    date,
  end_date      date,
  profile_id    uuid references public.profiles(id) on delete set null,
  si_insured    boolean not null default false,
  si_wage       numeric(12,2) check (si_wage is null or si_wage >= 0),
  tax_registered boolean not null default false,
  active        boolean not null default true,
  notes         text,
  created_at    timestamptz not null default now()
);

comment on table public.pay_people is 'Who TELEGANT pays. He adds, edits and archives these himself; nothing is seeded and no default pay exists.';
comment on column public.pay_people.si_insured is 'Only when he marks it. Until then no social insurance is taken and the payslip shows gross = net.';
comment on column public.pay_people.tax_registered is 'Only when he marks it. Until then no payroll tax is withheld.';

-- ============================================================ runs
create table if not exists public.pay_runs (
  id             bigint generated always as identity primary key,
  period         text not null check (period ~ '^[0-9]{4}-[0-9]{2}$'),
  status         text not null default 'draft' check (status in ('draft','approved','paid','reversed')),
  note           text,
  gross          numeric(12,2),
  si_employee    numeric(12,2),
  si_employer    numeric(12,2),
  payroll_tax    numeric(12,2),
  advances       numeric(12,2),
  other_deductions numeric(12,2),
  net            numeric(12,2),
  journal_id     bigint references public.book_journal(id),
  paid_journal_id bigint references public.book_journal(id),
  paid_on        date,
  approved_at    timestamptz,
  approved_by    text,
  paid_at        timestamptz,
  paid_by        text,
  created_at     timestamptz not null default now(),
  created_by     text
);

-- one live run per month; a reversed one steps aside so the month can be run again
create unique index if not exists pay_runs_one_per_month
  on public.pay_runs(period) where status in ('draft','approved','paid');

create table if not exists public.pay_lines (
  id            bigint generated always as identity primary key,
  run_id        bigint not null references public.pay_runs(id) on delete cascade,
  person_id     bigint not null references public.pay_people(id) on delete restrict,
  name_en       text not null,
  name_ar       text,
  basis         text not null,
  count         numeric(10,2),
  rate          numeric(12,2),
  gross         numeric(12,2),
  si_employee   numeric(12,2) not null default 0,
  si_employer   numeric(12,2) not null default 0,
  payroll_tax   numeric(12,2) not null default 0,
  advance       numeric(12,2) not null default 0,
  other_deduction numeric(12,2) not null default 0,
  deduction_note text,
  net           numeric(12,2),
  incomplete    text,
  paid          boolean not null default false,
  paid_at       date,
  paid_method   text
);

comment on column public.pay_lines.name_en is 'A copy of the name at the time of the run, so a payslip reprinted later shows what was issued even if the person is renamed or archived.';
comment on column public.pay_lines.incomplete is 'Set when the line cannot be paid as it stands (no rate, no count). The run refuses to approve while any line has it.';

-- ============================================================ the arithmetic, in one place
-- Gross, deductions and net for one line, from the person and the count.
-- p_si_* follow Social Insurance Law 148/2019: 11% worker, 18.75% employer, on the
-- insured wage inside the 2026 band (2,700 to 16,700). Payroll tax follows the
-- annual schedule in the Tax tab, on gross minus the worker's insurance.
create or replace function public.pay_calc(p_period text, p_basis text, p_rate numeric, p_count numeric,
  p_si_insured boolean, p_si_wage numeric, p_tax_registered boolean, p_advance numeric, p_other numeric,
  p_method text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  r public.pay_rates; gross numeric(12,2) := 0; si_ee numeric(12,2) := 0; si_er numeric(12,2) := 0;
  tax numeric(12,2) := 0; net numeric(12,2); base numeric(12,2); annual numeric;
begin
  if p_method is null or p_method = '' then
    return jsonb_build_object('incomplete','No payment method is set for this person (cash, InstaPay, bank or wallet)');
  end if;
  if p_rate is null then
    return jsonb_build_object('incomplete','No rate is set for this person');
  end if;
  if p_basis <> 'monthly' and (p_count is null) then
    return jsonb_build_object('incomplete','No count for this month: how many ' ||
      case p_basis when 'per_piece' then 'pieces' when 'per_delivery' then 'deliveries' else 'days' end || '?');
  end if;

  select * into r from pay_rates_for(p_period);
  if r is null then
    return jsonb_build_object('incomplete','No payroll rates are set for this month');
  end if;

  gross := round(coalesce(p_rate,0) * case when p_basis = 'monthly' then 1 else coalesce(p_count,0) end, 2);
  if gross <= 0 then
    return jsonb_build_object('incomplete','The amount comes to zero');
  end if;

  if coalesce(p_si_insured,false) then
    if coalesce(p_si_wage,0) <= 0 then
      return jsonb_build_object('incomplete','Marked insured but no insured wage is set');
    end if;
    base := least(greatest(p_si_wage, r.si_floor), r.si_cap);
    si_ee := round(base * r.si_employee, 2);
    si_er := round(base * r.si_employer, 2);
  end if;

  if coalesce(p_tax_registered,false) then
    annual := greatest((gross - si_ee) * 12 - r.exemption, 0);
    tax := round(pay_progressive(annual, r.bands) / 12, 2);
  end if;

  net := round(gross - si_ee - tax - coalesce(p_advance,0) - coalesce(p_other,0), 2);
  if net < 0 then
    return jsonb_build_object('incomplete','The deductions come to more than the pay');
  end if;
  return jsonb_build_object('gross',gross,'si_employee',si_ee,'si_employer',si_er,
    'payroll_tax',tax,'net',net,'incomplete',null);
end $$;

-- What the store's own data says the count was, as a suggestion only.
create or replace function public.pay_suggest(p_person bigint, p_period text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p record; from_d date; to_d date; n numeric; basis text;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into p from pay_people where id = p_person;
  if p is null then raise exception 'No such person'; end if;
  from_d := (p_period || '-01')::date;
  to_d := (from_d + interval '1 month' - interval '1 day')::date;
  if p.pay_basis = 'monthly' then
    return jsonb_build_object('count', null, 'source', null);
  elsif p.pay_basis = 'per_delivery' then
    select count(*) into n from orders o
      where o.status='delivered' and o.deleted_at is null
        and coalesce(o.delivered_at,o.created_at)::date between from_d and to_d;
    return jsonb_build_object('count', n, 'source', 'delivered orders in this month');
  elsif p.pay_basis = 'per_piece' then
    select coalesce(sum((it->>'qty')::numeric),0) into n
      from orders o, jsonb_array_elements(coalesce(o.items,'[]'::jsonb)) it
      where o.status='delivered' and o.deleted_at is null
        and coalesce(o.delivered_at,o.created_at)::date between from_d and to_d;
    return jsonb_build_object('count', n, 'source', 'pieces delivered in this month');
  else
    return jsonb_build_object('count', (to_d - from_d) + 1, 'source', 'days in this month');
  end if;
end $$;

-- ============================================================ building a run
-- Creates the run if it does not exist, and fills one line per active person with
-- the suggestion the store's data gives. Nothing is approved here.
create or replace function public.pay_prepare(p_period text) returns bigint
language plpgsql security definer set search_path = public as $$
declare rid bigint; p record; s jsonb; c jsonb; cnt numeric; jid bigint;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  if p_period !~ '^[0-9]{4}-[0-9]{2}$' then raise exception 'A month looks like 2026-12'; end if;

  select id into rid from pay_runs where period = p_period and status in ('draft','approved','paid');
  if rid is null then
    insert into pay_runs (period, status, created_by) values (p_period,'draft',coalesce(auth.jwt()->>'email',''))
    returning id into rid;
  elsif exists (select 1 from pay_runs where id = rid and status <> 'draft') then
    raise exception 'That month already has a run. Reverse it first if it is wrong.';
  end if;

  delete from pay_lines where run_id = rid and paid = false;

  for p in select * from pay_people
            where active and (start_date is null or start_date <= (p_period||'-01')::date + interval '1 month' - interval '1 day')
              and (end_date is null or end_date >= (p_period||'-01')::date)
            order by name_en loop
    s := pay_suggest(p.id, p_period);
    cnt := nullif(s->>'count','')::numeric;
    c := pay_calc(p_period, p.pay_basis, p.rate, cnt, p.si_insured, p.si_wage, p.tax_registered, 0, 0, p.pay_method);
    insert into pay_lines (run_id, person_id, name_en, name_ar, basis, count, rate, gross,
      si_employee, si_employer, payroll_tax, net, incomplete, paid_method, job_role)
    values (rid, p.id, p.name_en, p.name_ar, p.pay_basis, cnt, p.rate,
      (c->>'gross')::numeric, coalesce((c->>'si_employee')::numeric,0), coalesce((c->>'si_employer')::numeric,0),
      coalesce((c->>'payroll_tax')::numeric,0), (c->>'net')::numeric, c->>'incomplete', p.pay_method, p.job_role);
  end loop;

  perform pay_recalc(rid);
  return rid;
end $$;

-- Recompute one line after he edits the count, the deductions or the rate for this run.
create or replace function public.pay_set_line(p_line bigint, p_count numeric, p_advance numeric,
  p_other numeric, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l record; p record; r record; c jsonb;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into l from pay_lines where id = p_line;
  if l is null then raise exception 'No such line'; end if;
  select * into r from pay_runs where id = l.run_id;
  if r.status <> 'draft' then raise exception 'This run is %; it cannot be edited.', r.status; end if;
  select * into p from pay_people where id = l.person_id;

  c := pay_calc(r.period, p.pay_basis, coalesce(l.rate, p.rate), coalesce(p_count, l.count),
                p.si_insured, p.si_wage, p.tax_registered, coalesce(p_advance,0), coalesce(p_other,0),
                coalesce(l.paid_method, p.pay_method));

  update pay_lines set count = coalesce(p_count, count), advance = coalesce(p_advance,0),
    other_deduction = coalesce(p_other,0), deduction_note = p_note,
    gross = (c->>'gross')::numeric,
    si_employee = coalesce((c->>'si_employee')::numeric,0),
    si_employer = coalesce((c->>'si_employer')::numeric,0),
    payroll_tax = coalesce((c->>'payroll_tax')::numeric,0),
    net = (c->>'net')::numeric,
    incomplete = c->>'incomplete'
  where id = p_line;

  perform pay_recalc(r.id);
  return c;
end $$;

create or replace function public.pay_recalc(p_run bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update pay_runs set
    gross = (select coalesce(sum(gross),0) from pay_lines where run_id = p_run),
    si_employee = (select coalesce(sum(si_employee),0) from pay_lines where run_id = p_run),
    si_employer = (select coalesce(sum(si_employer),0) from pay_lines where run_id = p_run),
    payroll_tax = (select coalesce(sum(payroll_tax),0) from pay_lines where run_id = p_run),
    advances = (select coalesce(sum(advance),0) from pay_lines where run_id = p_run),
    other_deductions = (select coalesce(sum(other_deduction),0) from pay_lines where run_id = p_run),
    net = (select coalesce(sum(net),0) from pay_lines where run_id = p_run)
  where id = p_run;
end $$;

-- ============================================================ approve and pay
create or replace function public.pay_approve(p_run bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare r record; jid bigint; bad text; add numeric := 0; extra numeric := 0;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into r from pay_runs where id = p_run;
  /* bonuses and the extra deductions carry money, so the posting has to carry them too, or the
     entry does not balance and the database rightly refuses it */
  select coalesce(sum(additions),0), coalesce(sum(extra_deductions),0) into add, extra
    from pay_lines where run_id = p_run;
  if r is null then raise exception 'No such run'; end if;
  if r.status <> 'draft' then raise exception 'This run is already %.', r.status; end if;

  select string_agg(name_en || ': ' || incomplete, '; ') into bad
    from pay_lines where run_id = p_run and incomplete is not null;
  if bad is not null then
    raise exception 'This run cannot be approved yet. %', bad;
  end if;
  if not exists (select 1 from pay_lines where run_id = p_run) then
    raise exception 'This run has nobody in it.';
  end if;
  if coalesce(r.gross,0) <= 0 then
    raise exception 'This run has no pay in it.';
  end if;

  insert into book_journal (entry_date, period, memo, memo_ar, source, source_id, created_by)
  values ((r.period||'-01')::date + interval '1 month' - interval '1 day',
          r.period, 'Payroll for ' || r.period, 'مرتبات شهر ' || r.period,
          'payroll', p_run::text, coalesce(auth.jwt()->>'email',''))
  returning id into jid;

  /* only the lines that carry money are written: a zero line is not a line, and the journal
     refuses one */
  insert into book_lines (journal_id, account_id, debit, credit, memo) values
    (jid, book_account_id('5100'), r.gross + add, 0, 'Wages for ' || r.period),
    (jid, book_account_id('2200'), 0, r.net, 'Net pay owed');
  if coalesce(r.si_employer,0) > 0 then
    insert into book_lines (journal_id, account_id, debit, credit, memo)
    values (jid, book_account_id('5110'), r.si_employer, 0, 'Employer social insurance');
  end if;
  if coalesce(r.si_employee,0) + coalesce(r.si_employer,0) > 0 then
    insert into book_lines (journal_id, account_id, debit, credit, memo)
    values (jid, book_account_id('2210'), 0, r.si_employee + r.si_employer, 'Social insurance owed');
  end if;
  if coalesce(r.payroll_tax,0) > 0 then
    insert into book_lines (journal_id, account_id, debit, credit, memo)
    values (jid, book_account_id('2220'), 0, r.payroll_tax, 'Payroll tax owed');
  end if;
  if coalesce(r.advances,0) > 0 then
    insert into book_lines (journal_id, account_id, debit, credit, memo)
    values (jid, book_account_id('1250'), 0, r.advances, 'Advances recovered');
  end if;
  if coalesce(r.other_deductions,0) + extra > 0 then
    insert into book_lines (journal_id, account_id, debit, credit, memo)
    values (jid, book_account_id('4050'), 0, coalesce(r.other_deductions,0) + extra, 'Deductions from pay');
  end if;

  /* one invoice number per person for this month, stored so a reprint keeps it */
  perform pay_number_invoices(p_run);

  update pay_runs set status = 'approved', journal_id = jid,
    approved_at = now(), approved_by = coalesce(auth.jwt()->>'email','')
  where id = p_run;

  return jid;
end $$;

-- Paying: one credit line per pot, so a run split between cash and InstaPay is right.
create or replace function public.pay_mark_paid(p_run bigint, p_on date) returns bigint
language plpgsql security definer set search_path = public as $$
declare r record; jid bigint; g record; pot int;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into r from pay_runs where id = p_run;
  if r is null then raise exception 'No such run'; end if;
  if r.status <> 'approved' then raise exception 'Only an approved run can be marked paid.'; end if;

  insert into book_journal (entry_date, period, memo, memo_ar, source, source_id, created_by)
  values (p_on, to_char(p_on,'YYYY-MM'), 'Payroll paid for ' || r.period, 'صرف مرتبات ' || r.period,
          'payroll_paid', p_run::text, coalesce(auth.jwt()->>'email',''))
  returning id into jid;

  for g in
    select paid_method m, sum(net) amt
    from pay_lines l where run_id = p_run group by 1
  loop
    pot := case g.m when 'instapay' then book_account_id('1010')
                    when 'bank' then book_account_id('1020')
                    when 'wallet' then book_account_id('1040')
                    else book_account_id('1000') end;
    insert into book_lines (journal_id, account_id, debit, credit, memo)
    values (jid, pot, 0, g.amt, 'Payroll paid · ' || g.m);
  end loop;
  if coalesce(r.net,0) > 0 then
    insert into book_lines (journal_id, account_id, debit, credit, memo)
    values (jid, book_account_id('2200'), r.net, 0, 'Net pay cleared');
  end if;

  update pay_lines set paid = true, paid_at = p_on where run_id = p_run;
  update pay_runs set status = 'paid', paid_journal_id = jid, paid_on = p_on,
    paid_at = now(), paid_by = coalesce(auth.jwt()->>'email','') where id = p_run;
  return jid;
end $$;

create or replace function public.pay_reverse(p_run bigint, p_reason text default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare r record; j1 bigint; j2 bigint;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into r from pay_runs where id = p_run;
  if r is null then raise exception 'No such run'; end if;
  if r.status not in ('approved','paid') then raise exception 'Nothing to reverse on a % run.', r.status; end if;
  if r.paid_journal_id is not null then
    j2 := book_reverse(r.paid_journal_id, coalesce(p_reason,'Payroll ' || r.period || ' reversed'));
  end if;
  j1 := book_reverse(r.journal_id, coalesce(p_reason,'Payroll ' || r.period || ' reversed'));
  update pay_runs set status = 'reversed' where id = p_run;
  return j1;
end $$;

-- ============================================================ permissions
alter table public.pay_rates  enable row level security;

drop policy if exists "pay owner all" on public.pay_rates;
create policy "pay owner all" on public.pay_rates for all using (is_owner()) with check (is_owner());
revoke execute on function public.pay_rates_for(text) from anon;

alter table public.pay_people enable row level security;
alter table public.pay_runs   enable row level security;
alter table public.pay_lines  enable row level security;

drop policy if exists "pay owner all" on public.pay_people;
create policy "pay owner all" on public.pay_people for all using (is_owner()) with check (is_owner());
drop policy if exists "pay owner read" on public.pay_runs;
create policy "pay owner read" on public.pay_runs for select using (is_owner());
drop policy if exists "pay owner read" on public.pay_lines;
create policy "pay owner read" on public.pay_lines for select using (is_owner());

revoke insert, update, delete on public.pay_runs  from anon, authenticated;
revoke insert, update, delete on public.pay_lines from anon, authenticated;
revoke execute on function public.pay_prepare(text) from anon;
revoke execute on function public.pay_set_line(bigint,numeric,numeric,numeric,text) from anon;
revoke execute on function public.pay_approve(bigint) from anon;
revoke execute on function public.pay_mark_paid(bigint,date) from anon;
revoke execute on function public.pay_reverse(bigint,text) from anon;
