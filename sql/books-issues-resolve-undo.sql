-- Undo for sql/books-issues-resolve.sql
drop trigger if exists book_journal_autoresolve on public.book_journal;
drop function if exists public.book_issue_autoresolve();
drop policy if exists "books owner write issues" on public.book_issues;
