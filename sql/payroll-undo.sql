-- TELEGANT - undo for sql/payroll.sql
-- Puts the database back as it was before payroll was added.
-- Run this only if payroll is being removed: every person, run and payslip goes with it.
-- The journal entries payroll posted stay unless they are reversed first; the two
-- accounts it added are left in place because the books may already use them.

begin;

drop function if exists public.pay_reverse(bigint,text);
drop function if exists public.pay_mark_paid(bigint,date);
drop function if exists public.pay_approve(bigint);
drop function if exists public.pay_recalc(bigint);
drop function if exists public.pay_set_line(bigint,numeric,numeric,numeric,text);
drop function if exists public.pay_prepare(text);
drop function if exists public.pay_suggest(bigint,text);
drop function if exists public.pay_calc(text,text,numeric,numeric,boolean,numeric,boolean,numeric,numeric,text);
drop function if exists public.pay_progressive(numeric,jsonb);
drop function if exists public.pay_rates_for(text);
drop table if exists public.pay_rates;

drop table if exists public.pay_lines;
drop table if exists public.pay_runs;
drop table if exists public.pay_people;

commit;
