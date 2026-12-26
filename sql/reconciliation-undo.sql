-- TELEGANT - undo for sql/reconciliation.sql
-- Run this whole file to remove the Reconciliation tab's tables and functions.
-- It does not touch the journal, the orders, or any figure in the books: only the working
-- papers this feature added, and the two rule columns on book_accounts.
--
-- Before running: export anything he wants to keep from the four recon_ tables (they are only
-- imported statement lines and counted balances; nothing in the books depends on them).

drop function if exists public.recon_book_rows(int,date,date);
drop function if exists public.recon_balance(int,date);

drop table if exists public.recon_lines;
drop table if exists public.recon_statements;
drop table if exists public.recon_ignores;
drop table if exists public.recon_counts;

alter table public.book_accounts drop constraint if exists book_accounts_recon_window_chk;
alter table public.book_accounts drop constraint if exists book_accounts_recon_tol_chk;
alter table public.book_accounts drop column if exists recon_window_days;
alter table public.book_accounts drop column if exists recon_tolerance;
