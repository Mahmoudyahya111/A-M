-- Undo for #335: the invoice documents on ledger entries.
--   Drops the record and the bucket's rules. Files already uploaded stay in the bucket (a bucket that
--   still holds files is not deleted by the statement below), so nothing he stored is destroyed by an
--   undo; if the bucket must go too, empty it first from the Supabase dashboard, then re-run the last
--   line. public.ledger is untouched: every entry keeps its three-state answer from #332.
drop policy if exists "owner reads ledger invoice docs" on public.ledger_docs;
drop policy if exists "owner reads ledger invoice files" on storage.objects;
drop policy if exists "owner deletes ledger invoice files" on storage.objects;
drop table if exists public.ledger_docs;

delete from storage.buckets b
 where b.id = 'ledger-invoice-docs'
   and not exists (select 1 from storage.objects o where o.bucket_id = 'ledger-invoice-docs');

select id from storage.buckets where id = 'ledger-invoice-docs';
