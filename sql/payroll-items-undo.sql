-- TELEGANT - undo for sql/payroll-items.sql
begin;
drop function if exists public.pay_del_item(bigint);
drop function if exists public.pay_add_item(bigint,text,text,numeric,text,text,boolean);
drop function if exists public.pay_line_recalc(bigint);
drop table if exists public.pay_items;
alter table public.pay_lines drop column if exists additions;
alter table public.pay_lines drop column if exists extra_deductions;
commit;
