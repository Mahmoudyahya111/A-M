-- TELEGANT - a held-back item can be closed once it really is posted
-- Applied: no. Written 25 Dec 2026. Undo: sql/books-issues-resolve-undo.sql
--
-- Two faults, both found live on 25 Dec 2026:
--   1. book_issues had a SELECT policy only, so the "Where money goes" screen's own
--      update({resolved:true}) silently changed 0 rows: a held-back note could never be closed.
--   2. Nothing else ever set resolved either, so the list could only grow.
--
-- This adds the missing write policy, and makes a source that posts cleanly close its own note.
-- A post that still cannot cost an order writes its note AFTER the journal row, inside the same
-- function, so a post with something missing leaves its note open; only a post with everything
-- closes it. The whole thing runs inside the posting transaction, so a failed post closes nothing.

begin;

drop policy if exists "books owner write issues" on public.book_issues;
create policy "books owner write issues" on public.book_issues
  for update using (is_owner()) with check (is_owner());

create or replace function public.book_issue_autoresolve() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.source in ('order','ledger','refund') and new.source_id is not null then
    update public.book_issues set resolved = true
     where source = new.source and source_id = new.source_id and not resolved;
  end if;
  return new;
end $$;

drop trigger if exists book_journal_autoresolve on public.book_journal;
create trigger book_journal_autoresolve after insert on public.book_journal
  for each row execute function public.book_issue_autoresolve();

commit;
