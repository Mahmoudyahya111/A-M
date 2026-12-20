-- Undo for #332: drop the three-state column and its check. tax_invoice (the #328 flag) is untouched,
-- so every entry that had an invoice on file still reads that way. What is lost is the recorded
-- 'none': those entries go back to looking unmarked, which is what they looked like before.
alter table public.ledger drop constraint if exists ledger_invoice_state_chk;
alter table public.ledger drop column if exists invoice_state;
