-- Undo for #328: drop the two columns. The ledger rows themselves are untouched; only the
-- per-entry invoice flag and the supplier registration number go.
alter table public.ledger drop column if exists supplier_trn;
alter table public.ledger drop column if exists tax_invoice;
