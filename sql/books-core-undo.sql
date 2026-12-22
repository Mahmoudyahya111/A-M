-- TELEGANT - undo for sql/books-core.sql
-- Puts the database back exactly as it was before the books were added.
-- It does NOT touch orders, ledger rows, products or site_settings, except the
-- three nullable columns it added to ledger and the one settings key.
--
-- Run this only if the books are being removed. Any journal written is lost with it.

begin;

drop view if exists public.book_unbalanced;

drop function if exists public.book_pending();
drop function if exists public.book_vat(date,date);
drop function if exists public.book_gl(int,date,date);
drop function if exists public.book_balance_sheet(date);
drop function if exists public.book_pnl(date,date);
drop function if exists public.book_trial_balance(date,date);

drop function if exists public.book_reopen_period(text);
drop function if exists public.book_close_period(text);
drop function if exists public.book_post_pending();
drop function if exists public.book_reverse(bigint,text);
drop function if exists public.book_post_manual(date,text,jsonb,text);
drop function if exists public.book_post_transfer(date,text,text,numeric,text);
drop function if exists public.book_post_refund(bigint);
drop function if exists public.book_post_order(bigint);
drop function if exists public.book_post_ledger(bigint);

drop function if exists public.book_check_balance();
drop function if exists public.book_guard_line_period();
drop function if exists public.book_guard_period();
drop function if exists public.book_fill_period();
drop function if exists public.book_cat_mapped(text);
drop function if exists public.book_map_account(text,text);
drop function if exists public.book_account_id(text);
drop function if exists public.book_cfg();

drop table if exists public.book_issues;
drop table if exists public.book_lines;
drop table if exists public.book_journal;
drop table if exists public.book_periods;
drop table if exists public.book_cat_map;
drop table if exists public.book_accounts;

alter table public.ledger drop column if exists book_account;
alter table public.ledger drop column if exists pot;
alter table public.ledger drop column if exists owed_to_supplier;

delete from public.site_settings where key = 'books_cfg';

commit;
