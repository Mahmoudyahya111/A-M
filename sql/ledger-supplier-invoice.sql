-- #328 Manufacturer and fabric spend carries its own tax invoice
--    The single switch in the Tax settings said every supplier gave you an invoice. That is not how
--    it works: the VAT inside a purchase is only reclaimable when that purchase came with the
--    supplier's own tax invoice carrying their registration number (VAT Law 67/2016, art 22).
--    So the fact moves to the entry it belongs to. Two nullable columns, additive: existing rows
--    stay NULL and read as "no invoice on file".
--    Undo: sql/ledger-supplier-invoice-undo.sql
alter table public.ledger add column if not exists tax_invoice  boolean;
alter table public.ledger add column if not exists supplier_trn text;
comment on column public.ledger.tax_invoice is  'True when this purchase or cost came with the supplier''s tax invoice carrying their registration number. NULL means nothing is on file, which is not the same as a no the user typed.';
comment on column public.ledger.supplier_trn is 'The supplier''s tax registration number as printed on their invoice, free text, kept as typed.';
select column_name, data_type, is_nullable from information_schema.columns
 where table_schema='public' and table_name='ledger' order by ordinal_position;
