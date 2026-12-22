-- TELEGANT - additions and deductions on a payroll line, each with a reason of its own.
-- He asked for bonuses and for a reason on every deduction, so this is not a free-text note any
-- more: a line carries named items, each with a kind, a reason and an amount, and the payslip and
-- the invoice print them as their own rows so the worker can read why money was added or taken.
-- Nothing here invents a figure: an item exists only because he typed one.
-- Applied: no. Written 22 Dec 2026. Undo: sql/payroll-items-undo.sql
begin;

create table if not exists public.pay_items (
  id          bigserial primary key,
  line_id     bigint not null references public.pay_lines(id) on delete cascade,
  kind        text not null check (kind in ('addition','deduction')),
  code        text not null,
  label_en    text,
  label_ar    text,
  amount      numeric(12,2) not null check (amount >= 0),
  repeats     boolean not null default false,
  created_at  timestamptz not null default now(),
  created_by  text
);
create index if not exists pay_items_line_idx on public.pay_items(line_id);

alter table public.pay_lines add column if not exists additions        numeric(12,2) not null default 0;
alter table public.pay_lines add column if not exists extra_deductions numeric(12,2) not null default 0;

create or replace function public.pay_line_recalc(p_line bigint) returns void
language plpgsql security definer set search_path = public as $$
declare l record; a numeric; d numeric;
begin
  select * into l from pay_lines where id = p_line;
  if l is null then return; end if;
  select coalesce(sum(amount),0) into a from pay_items where line_id = p_line and kind = 'addition';
  select coalesce(sum(amount),0) into d from pay_items where line_id = p_line and kind = 'deduction';
  update pay_lines set
    additions = a,
    extra_deductions = d,
    net = round(coalesce(gross,0) + a - coalesce(si_employee,0) - coalesce(payroll_tax,0)
                - coalesce(advance,0) - coalesce(other_deduction,0) - d, 2)
  where id = p_line;
  perform pay_recalc(l.run_id);
end $$;

create or replace function public.pay_add_item(p_line bigint, p_kind text, p_code text,
  p_amount numeric, p_label_en text default null, p_label_ar text default null, p_repeats boolean default false)
returns bigint language plpgsql security definer set search_path = public as $$
declare jid bigint; l record; st text;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select * into l from pay_lines where id = p_line;
  if l is null then raise exception 'No such payroll line'; end if;
  /* The freeze lives on the month, not on the line: an approved or paid month is closed. */
  select status into st from pay_runs where id = l.run_id;
  if st in ('approved','paid') then raise exception 'This month is approved. Reverse it before changing a line.'; end if;
  if p_kind not in ('addition','deduction') then raise exception 'An item is either an addition or a deduction'; end if;
  if coalesce(p_amount,0) <= 0 then raise exception 'The amount has to be more than zero'; end if;
  if p_code = 'custom' and coalesce(trim(p_label_en), '') = '' then
    raise exception 'A line of your own needs a name, so the worker knows what it is for';
  end if;
  insert into pay_items (line_id, kind, code, label_en, label_ar, amount, repeats, created_by)
  values (p_line, p_kind, p_code, nullif(trim(p_label_en),''), nullif(trim(p_label_ar),''), p_amount,
          coalesce(p_repeats,false), coalesce(auth.jwt()->>'email',''))
  returning id into jid;
  perform pay_line_recalc(p_line);
  return jid;
end $$;

create or replace function public.pay_del_item(p_item bigint) returns void
language plpgsql security definer set search_path = public as $$
declare l record; st text;
begin
  if not is_owner() then raise exception 'Not allowed'; end if;
  select l2.* into l from pay_items i join pay_lines l2 on l2.id = i.line_id where i.id = p_item;
  if l is null then raise exception 'No such item'; end if;
  select status into st from pay_runs where id = l.run_id;
  if st in ('approved','paid') then raise exception 'This month is approved. Reverse it before changing a line.'; end if;
  delete from pay_items where id = p_item;
  perform pay_line_recalc(l.id);
end $$;

revoke execute on function public.pay_add_item(bigint,text,text,numeric,text,text,boolean) from anon;
revoke execute on function public.pay_del_item(bigint) from anon;
commit;
