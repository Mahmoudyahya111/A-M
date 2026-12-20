# Manufacturer and fabric spend in the tax working - design notes

Not built. This is the groundwork for the run that does it.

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
