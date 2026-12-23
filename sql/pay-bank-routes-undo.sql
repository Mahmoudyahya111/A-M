-- Undo for sql/pay-bank-routes.sql. Drops the two tables and the policies on them.
-- Nothing else in the books refers to them, so nothing else has to change.

drop table if exists public.pay_salary_map cascade;
drop table if exists public.pay_bank_field cascade;
