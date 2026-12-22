-- TELEGANT payroll: where a person's payslip email goes.
-- Additive only: one nullable column. Nothing existing changes, no row is touched, and the
-- payroll works exactly as before for anyone without an email.
-- Undo: sql/payroll-email-undo.sql

alter table public.pay_people add column if not exists email text;

comment on column public.pay_people.email is
  'Where his payslip email goes. Nothing is ever sent from the admin: the owner previews it, the payslip downloads, and his own mail app opens with the message ready.';
