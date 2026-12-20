-- #332 A supplier who gave no tax invoice is recorded as that, not left looking unmarked
--    #328 put one flag on each ledger entry, tax_invoice, true when the supplier's invoice is on file.
--    Everything else read the same, so a supplier who refused a tax invoice and a purchase whose
--    paperwork is still in a drawer looked identical. The entry now says which it is, in one column,
--    three states:
--      'have'  the supplier's tax invoice is on file, and supplier_trn carries their number
--      'none'  this supplier gave no tax invoice: the VAT inside the price is a cost, settled
--      NULL    not marked yet, which is what still has to be chased
--    tax_invoice (#328) is left in place and is still written for 'have', so a page from cache keeps
--    working and the undo keeps the invoices-on-file fact. Readers prefer invoice_state.
--    Undo: sql/ledger-invoice-state-undo.sql
alter table public.ledger add column if not exists invoice_state text;
alter table public.ledger drop constraint if exists ledger_invoice_state_chk;
alter table public.ledger add constraint ledger_invoice_state_chk
  check (invoice_state is null or invoice_state in ('have', 'none'));
update public.ledger set invoice_state = 'have' where tax_invoice is true and invoice_state is null;
comment on column public.ledger.invoice_state is 'have = the supplier''s tax invoice is on file (their number is in supplier_trn); none = this supplier gave no tax invoice, so the VAT inside the price is a cost; NULL = not marked yet, still to chase.';
select invoice_state, count(*) as entries from public.ledger group by 1 order by 1;
