# Books and payroll: what was applied, and what the live check showed

22 Dec 2026, on project `vjnaaubbxpqlolvgtweo` (TELEGANT), through the Supabase management API.

## Before anything ran

`notes/books-schema-before-2026-12-22.json`: 37 tables, 314 columns, and the row counts at that
moment - orders 38, ledger 2, products 5, site_settings 9, profiles 11, order_events 205,
ledger_docs 0. No `book_*` or `pay_*` table existed.

## What ran

1. `sql/books-core.sql` - 201. Chart of accounts (41 rows), journal, lines, periods, issues,
   category map, the three nullable columns on `ledger`, and the posting and report functions.
2. `sql/payroll.sql` - 201. People, runs, lines, and the dated rates table seeded with the set in
   force from 2026-01-01: 11% worker, 18.75% employer, insured wage band 2,700 to 16,700, the
   salary bands of Income Tax Law 91/2005 art 8 as amended by Law 7/2024.

Settings after: `books_cfg = {start: null, vat_from: null, vat_rate: 14}`. Both dates are his to
set; neither was touched.

## The live check

Two real ledger entries and one real delivered order were posted, then a payroll month was run
with a throwaway person and removed again.

- Order TG-10021: total 400, delivery 0. Posted cash in 400, sales 400, delivery income none. Correct.
- It recorded one issue rather than inventing a cost: "no unit cost set for Mock Neck — White ×1,
  ×1, so its cost is not in the books yet". Correct: `erp_costs` holds no unit cost for that
  product, so there is no cost to post. The profit is therefore overstated until unit costs are
  entered in ERP > Costs & margin.
- Ledger entry 2 (a purchase): stock 8,000 / cash 8,000. Posted to stock, not to profit. Correct.
- Ledger entry 3 (an expense, category "Delivery Salary"): went to Other expenses, and was listed
  as an unmapped category. Correct behaviour, and a category to map or to move onto payroll.
- Trial balance: debit 10,900 = credit 10,900. Balance sheet difference 0.00. No unbalanced journal.
- Payroll, one person at 6,000 a month, insured at 6,000, paid by InstaPay: gross 6,000, worker
  insurance 660, employer insurance 1,125, net 5,340. Wages in the books 6,000; net pay owed after
  payment 0; InstaPay out 5,340. Trial balance still balanced.
- Everything test-shaped was then deleted: 0 people, 0 runs, 0 lines, 0 payroll journals, wages
  back to 0.

## What is left in the books now

Three journals: the two purchases and the one delivered order. Everything else the store has
recorded is waiting in Books > Waiting to post, for him to post when he is ready.

## Still his to decide

- The day the books start, and the VAT registration date (Books > Months > Settings).
- Unit costs per product, without which no order can carry its cost of goods sold.
- Whether the two existing ledger entries are what he wants in the books as they stand.
