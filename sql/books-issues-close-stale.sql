-- TELEGANT - close the held-back notes whose entry really is posted now
-- Applied: no. Written 25 Dec 2026. Undo: sql/books-issues-close-stale-undo.sql
--
-- Each note is closed only when a live (not void) journal entry exists for the very source it
-- names. A note whose entry is missing, void, or never posted stays open.
-- Before: 19 open (ids 1-19). Expected after: 0 open.

begin;
update public.book_issues i
   set resolved = true
 where not i.resolved
   and exists (select 1 from public.book_journal j
                where j.source = i.source and j.source_id = i.source_id and not j.void);
commit;
