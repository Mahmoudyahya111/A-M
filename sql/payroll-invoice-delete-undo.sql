-- Undo for sql/payroll-invoice-delete.sql
begin;
drop function if exists public.pay_delete_person(bigint,text);
drop function if exists public.pay_restore_person(bigint);
drop function if exists public.pay_remove_person(bigint);
drop function if exists public.pay_number_invoices(bigint);
alter table public.pay_lines drop column if exists invoice_no;
commit;
