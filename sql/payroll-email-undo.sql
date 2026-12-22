-- Undo of sql/payroll-email.sql. Drops only the column that change added; every person, rate,
-- month and posting stays exactly as it is.
alter table public.pay_people drop column if exists email;

-- Undo of the send record. The emails already sent stay sent; only the record of them goes.
drop table if exists public.pay_slip_sends;
