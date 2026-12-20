# Manufacturer and fabric spend in the tax working - design notes

Built in #328. Kept as the record of what was decided and what was left out.

## What exists today
- `ledger`: id, entry_date, kind ('purchase' | 'expense'), category, description, supplier, amount,
  created_at. Two rows live: one purchase of 8,000 and one expense of 2,500.
- The Tax tab already sums `kind='purchase'` as purchases and `kind='expense'` as expenses, and takes
  the cost of the shirts sold either from the Cost and price sheet (per piece x units sold) or from a
  number he types in (`tax_cfg.cogs`).
- `tax_cfg.suppliers_invoice` is a single yes/no for all suppliers, which is the placeholder to replace.

## What it has to become
1. Per purchase, a flag: does this purchase come with a supplier tax invoice that carries the
   supplier's registration number? That is the only thing that makes its VAT reclaimable (VAT Law
   67/2016, input tax; the invoice must carry the supplier's name, address and registration number).
   Needs a new nullable column on `ledger`, e.g. `tax_invoice boolean`, plus a supplier TRN field
   (`supplier_trn text`) so the number is on the record. Additive, no rewrite of existing rows; the
   two existing rows stay NULL and are treated as "no invoice on file".
2. Income tax: every purchase and expense already reduces profit. Keep that, but show the split in
   the Income tax sub-tab: purchases with an invoice, purchases without, expenses, and the profit line
   they produce, so the manufacturer and fabric money is visibly in the working rather than a total.
3. VAT: once registered, reclaimable VAT = sum over purchases with a valid invoice of
   amount x 14/114 (the price already includes VAT). Purchases without an invoice reclaim nothing.
   Show the difference in money: "the same purchase without an invoice costs you X more".
4. Replace `tax_cfg.suppliers_invoice` with the per-purchase reality, keeping the old key readable so
   nothing breaks if it is set.

## Where it goes
- Admin > Accounting already records the ledger; the flag belongs on the entry form there (one
  checkbox, one supplier-TRN box), not in the Tax tab. The Tax tab then reads it.
- The Tax tab's VAT sub-tab shows: VAT reclaimable, VAT lost to missing invoices, and the per-purchase
  list with the flag.
- Arabic and English, phone width, same cards as the rest of the tab.

## Rules to keep
- Empty means nothing printed: a purchase with no flag shows no invoice line, not "no".
- Nothing here files anything; the tab still says an accountant signs the return.
- One commit, CHANGES.md row, revert line, version tags bumped.

## Verify before building
- The exact article for input tax deduction and what the supplier invoice must carry (VAT Law 67/2016,
  arts 22-23 as amended by Law 149/2026 - read the text, do not assume).
- Whether the Executive Regulations (MoF Decree 639/2026) changed anything about input tax on
  purchases from unregistered suppliers.

## What was built (#328), and what the text actually says
- `ledger.tax_invoice boolean` and `ledger.supplier_trn text`, both nullable, marked on the entry form in
  Accounting. `sql/ledger-supplier-invoice.sql`, undo beside it.
- VAT: reclaim = 14/114 of the entries marked, per entry and in total; the entries not marked are shown with
  what they would have given back, so the missing invoice is a number rather than a scolding.
- Income tax: purchases split into with-invoice and without, in the same working.
- `tax_cfg.suppliers_invoice` still applies while no entry carries a flag; the Settings tab explains that the
  flag moved to the entry.
- Law read before writing the words: art 22 of Law 67/2016 allows the deduction within the limits the
  Executive Regulations set, and refuses it for (a) tax already included in the cost, (b) exempted goods and
  services, (c) cases registered under the simplified supplier system (art 17 para 1). Law 149/2026 amended
  arts 3, 5, 28 bis and 30, so art 22 itself is unamended and was cited as it stands.
- The old art 12 of the law (invoice must carry the seller's registration number) was repealed by Law
  206/2020, and ER arts 13-16 by MoF Decree 286/2021, so the page does not cite them: it says what the
  invoice must carry in plain words and cites art 22 for the deduction itself.
- Not done, deliberately: a third state for "invoice from a supplier on the simplified system". It is one
  sentence on the page instead of another field, because he has no such supplier yet.

## Three states (#332)
He asked for the no-invoice case to be something he records on purpose, per supplier and with the amount,
so the VAT on it is settled as a cost instead of sitting in a chase list. So `ledger.invoice_state`:
`'have'` (the invoice is on file, `supplier_trn` carries their number), `'none'` (this supplier gave no tax
invoice: the VAT inside the price is a cost), and empty (not marked yet, still to chase). `tax_invoice`
from #328 is kept and still written for `'have'`; readers use `invoice_state` first and fall back to the
old flag, so nothing marked before this reads as unmarked.

The Tax tab separates the three: reclaimable, not reclaimable because the supplier gave none, and still to
chase, then lists the suppliers who gave none with the VAT each one cost him and a total. The income tax
purchases line splits the same way. The entry's own row in Accounting shows which of the three it is.
