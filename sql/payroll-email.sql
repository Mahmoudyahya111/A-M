-- TELEGANT payroll: where a person's payslip email goes.
-- Additive only: one nullable column. Nothing existing changes, no row is touched, and the
-- payroll works exactly as before for anyone without an email.
-- Undo: sql/payroll-email-undo.sql

alter table public.pay_people add column if not exists email text;

comment on column public.pay_people.email is
  'Where his payslip email goes. Nothing is ever sent from the admin: the owner previews it, the payslip downloads, and his own mail app opens with the message ready.';

-- The record behind "sent / not sent" on a payroll month: one row per payslip email.
create table if not exists public.pay_slip_sends (
  id bigint generated always as identity primary key,
  run_id bigint not null,
  line_id bigint not null,
  person_id bigint,
  to_email text not null,
  subject text,
  status text not null default 'sent',
  error text,
  sent_by uuid,
  sent_by_email text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
comment on table public.pay_slip_sends is 'One row per payslip email: who it went to, when, and whether it went. It is the record behind the sent / not sent word on a payroll month.';
create index if not exists pay_slip_sends_run on public.pay_slip_sends (run_id, line_id);
alter table public.pay_slip_sends enable row level security;
drop policy if exists "payslip sends owner read" on public.pay_slip_sends;
create policy "payslip sends owner read" on public.pay_slip_sends for select using (is_owner());
