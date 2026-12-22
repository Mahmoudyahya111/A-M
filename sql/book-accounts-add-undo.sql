-- TELEGANT - undo for sql/book-accounts-add.sql
begin;
drop function if exists public.book_add_account(text,text,text,text,numeric,text);
delete from book_accounts where code = '3000' and not exists (select 1 from book_lines l where l.account_id = book_accounts.id);
commit;
