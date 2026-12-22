# TELEGANT: books and payroll — design

Status: proposed, not built. Nothing here is applied to the live database yet.
Written 22 Dec 2026. Companion to the survey sent to the owner.

## The rule everything follows

One number, one place. Orders and `ledger` stay the only two places money enters the
system; both post into a single journal, payroll posts into the same journal, and every
report (the existing Business report and Statement included) reads from it. No screen
keeps its own arithmetic beside the books.

## What is added (all additive; nothing existing is altered or dropped)

### 1. Chart of accounts — `book_accounts`

Fixed list, English and Arabic, so categories stop being free text.

| code | name EN | name AR | type |
|---|---|---|---|
| 1000 | Cash in hand | النقدية بالخزنة | asset |
| 1010 | InstaPay wallet | محفظة إنستاباي | asset |
| 1020 | Bank account | الحساب البنكي | asset |
| 1030 | Cash with courier (COD not yet handed in) | نقدية مع المندوب | asset |
| 1100 | Stock (inventory at cost) | المخزون بالتكلفة | asset |
| 1200 | Money owed by customers | مستحق على العملاء | asset |
| 1500 | Fixed assets | أصول ثابتة | asset |
| 2000 | Suppliers owed | مستحق للموردين | liability |
| 2100 | VAT on sales (output) | ضريبة القيمة المضافة على المبيعات | liability |
| 2110 | VAT on purchases (input) | ضريبة القيمة المضافة على المشتريات | asset |
| 2200 | Payroll owed (net pay) | مستحق المرتبات | liability |
| 2210 | Social insurance owed | مستحق التأمينات | liability |
| 2220 | Payroll tax owed | مستحق ضريبة المرتبات | liability |
| 2300 | Refunds owed to customers | مستحق رد للعملاء | liability |
| 3000 | Owner's capital | رأس المال | equity |
| 3100 | Owner's drawings | مسحوبات المالك | equity |
| 3200 | Retained profit | أرباح محتجزة | equity |
| 4000 | Sales | المبيعات | income |
| 4010 | Delivery charged to customers | مصاريف الشحن المحصلة | income |
| 4020 | Other income | إيرادات أخرى | income |
| 5000 | Cost of goods sold | تكلفة المبيعات | expense |
| 5010 | Delivery paid to courier | مصاريف الشحن المدفوعة | expense |
| 5020 | Payment and InstaPay fees | مصاريف الدفع وإنستاباي | expense |
| 5100 | Wages and salaries | الرواتب والأجور | expense |
| 5110 | Employer social insurance | حصة الشركة في التأمينات | expense |
| 5200 | Fabric | الأقمشة | expense |
| 5210 | Making / CMT | المصنعية | expense |
| 5220 | Trims, labels, packaging | الإكسسوارات والتيكت والتغليف | expense |
| 5300 | Advertising | الإعلان | expense |
| 5310 | Samples and photography | العينات والتصوير | expense |
| 5400 | Shipping and transport in | الشحن والانتقالات | expense |
| 5500 | Rent and utilities | الإيجار والمرافق | expense |
| 5600 | Software and subscriptions | البرامج والاشتراكات | expense |
| 5700 | Bank and transfer charges | مصاريف بنكية | expense |
| 5800 | Returns written off | مرتجعات مشطوبة | expense |
| 5900 | Other expenses | مصاريف أخرى | expense |

Rules:
- `is_system` marks the ones posting writes to; they cannot be renamed, deactivated or deleted.
- The rest he can rename, hide, and add to (a new expense account needs a code and a name).
- Existing free-text categories are mapped once to these; the old text is kept on the entry
  so nothing is lost, and future entry uses a picker.

### 2. The journal — `book_journal` + `book_lines`

`book_journal`: id, entry_date, memo, source (`order` | `ledger` | `payroll` | `manual` |
`opening` | `transfer`), source_id (order id, ledger id, run id, or null for manual),
created_by, created_at, period_id, reversed_by (id, null when live), reverses (id).

`book_lines`: id, journal_id, account_id, debit numeric(12,2), credit numeric(12,2), memo,
partner (supplier or customer name), memo_ar.

Invariants, enforced in the database, not only the page:
- every journal has at least two lines and `sum(debit) = sum(credit)` to the piastre,
  checked by a deferred constraint trigger at commit;
- `debit` and `credit` are never both non-zero and never negative;
- amounts are `numeric(12,2)`, never float;
- one source can post once: a unique index on (`source`, `source_id`) where `source_id`
  is not null, so a re-render or a double press cannot double-post;
- a line cannot be edited or deleted while its period is closed; correction is a reversing
  journal that references the original.

### 3. Periods — `book_periods`

month (`YYYY-MM`), status (`open` | `closed`), closed_at, closed_by. Closing a month is an
owner action and is logged. A closed month refuses new journals dated inside it and refuses
edits to its lines. Reopening is logged too.

### 4. Cash pots — `book_accounts` rows of type asset with a `pot` flag

Cash, InstaPay, bank, courier. Transfers post Dr destination / Cr source, so moving money
is never income or expense. A reconciliation screen lists the pot's posted lines against
the real statement (typed closing balance or an imported CSV), and records the difference
as an explicit reconciling item rather than silently adjusting the books.

### 5. Payroll

`employees`: id, name_en, name_ar, kind (`employee` | `freelance`), pay_basis
(`monthly` | `per_piece` | `per_delivery` | `per_day`), rate numeric(12,2), pay_method
(`cash` | `bank` | `instapay` | `wallet`), start_date, end_date, profile_id (optional link
to a staff login), si_insured bool default false, si_wage numeric (only when insured),
tax_registered bool default false, active, notes.

`payroll_runs`: id, period (`YYYY-MM`), status (`draft` | `approved` | `paid`), totals
(gross, deductions, net, employer_si, journal_id), approved_at/by, paid_at/by, paid_from
(account), notes.

`payroll_lines`: id, run_id, employee_id, basis, count (pieces/deliveries/days, null for a
monthly salary), rate, gross, si_employee, payroll_tax, advance, other_deduction,
deduction_note, net, si_employer, paid (bool), paid_at, paid_method, paid_ref.

Rules:
- A line is only valid when a rate exists and, for a counted basis, a count exists. If
  either is missing the line is saved as `incomplete` with the reason and the run cannot be
  approved. Nothing is defaulted: no zero, no guess, no "assume one".
- Deductions are only computed when he has set them for that person: insurance (11% of the
  insured wage, inside the law's band) only when `si_insured`, payroll tax only when
  `tax_registered` (schedule on gross minus employee insurance). Otherwise gross = net.
- Approving a run is one transaction: freeze the lines, post the journal, set status. A run
  that is approved cannot be edited; correcting it means reversing the journal and running
  it again (both stay visible, both reprintable).
- Documents are rebuilt from the stored run, never from today's rates: a payslip per person
  and a period summary, Arabic and English, TELEGANT logo, each reprintable for any past
  month, with the run's own numbers and the reversal noted if it was reversed.

Posting for a run (period P):
- On approval:
  Dr 5100 Wages (gross total)
  Dr 5110 Employer social insurance (si_employer total)
  Cr 2200 Payroll owed (net total)
  Cr 2210 Social insurance owed (employee + employer)
  Cr 2220 Payroll tax owed
  Dr/Cr 2290 Advances cleared as they are deducted (advance reduces net, not cost)
- On marking paid, per payment or as one:
  Dr 2200 / Cr the pot it left (1000/1010/1020).

## Posting rules from the existing data

Order delivered (once, keyed on the order id):
- Dr the pot or 1030 courier (COD) for `total`
- Cr 4000 Sales for the goods, Cr 4010 for the delivery fee
- Dr 5000 COGS, Cr 1100 Stock, at the product's unit cost × qty
- If a product has no unit cost set: the journal posts the revenue and posts COGS as
  `incomplete` — the entry is held and named in a "cannot post" list (product, order,
  qty). It is never posted at zero, because a zero would silently inflate profit.
- InstaPay fee covered: Dr 5020 / Cr the pot (it is a real cost, and it is already out of
  the amount received).
- Refund: Dr 2300 or 5800 / Cr the pot.

Ledger entry (purchase / expense / other income), posted when the entry is saved:
- purchase, invoice on file: Dr 1100 or 5200/5210 (per category) net of VAT, Dr 2110 input
  VAT, Cr the pot or 2000 suppliers owed.
- purchase, no invoice: the VAT inside the price is a cost, so the full amount goes to the
  expense/stock account; the entry's `invoice_state` decides, and the Tax tab keeps
  reading the same flag, so the two cannot disagree.
- expense: Dr the mapped expense account, Cr the pot.
- other income: Dr the pot, Cr 4020.
- If VAT is off (not registered), no VAT lines at all: the full amount goes to the account.

Manual journal: he picks date, memo, and lines with account/debit/credit; save is refused
unless it balances. Optional partner and a link to a supplier. It posts like any other
journal, so reports pick it up and reconciliation still ties.

## Reports

- **Trial balance** for any range: account, debit, credit, balance. Proves the journal
  balances; a red line if it does not.
- **Profit and loss**: sales, delivery income, cost of goods sold, gross profit, wages,
  employer insurance, then expenses by account, net profit. Month by month and for the
  range.
- **Balance sheet** at a date: pots, stock, receivables, fixed assets; suppliers owed, VAT,
  payroll owed, refunds owed; capital, drawings, retained profit. Assets − liabilities =
  equity, shown as a check.
- **General ledger** per account: every line, running balance, drill-through to the order,
  entry, run or manual journal it came from.
- **VAT working**: output VAT from delivered orders, input VAT from purchases with an
  invoice, net payable, and the same three supplier states the Tax tab already reports.
- **Reconciliation**: per pot, posted vs statement, with the difference named.
- **Accountant pack**: XLSX and CSV of the journal, trial balance, P&L, balance sheet, VAT
  working and payroll register for a month or a year.
- The existing Business report and Statement stay, and each gains one line: "agrees with
  the books" or the exact difference, so they can never drift unnoticed.

## Migration of what exists

1. Create accounts, journal, periods, payroll tables. Nothing else touched.
2. Map the distinct `ledger.category` values he already has to accounts, showing him the
   mapping once to confirm; unmapped ones go to 5900 Other expenses and are listed.
3. Backfill: every existing `ledger` row posts one journal (dated its entry_date); every
   delivered order posts one journal (dated delivered_at). Both are idempotent, so running
   the backfill twice changes nothing.
4. Opening balances: one `opening` journal at the start date, Dr pots and stock / Cr capital,
   from the app's own closing statement and the ERP's stock at unit cost, shown to him to
   confirm or correct before it is posted.
5. The old `ledger` table keeps its rows and its invoice documents; it is the voucher, the
   journal is the books.

## Permissions and safety

- Every new table: RLS on, owner-only read and write (`is_owner()`), no anon access, no
  browser-side write to any storage bucket.
- Payroll tables additionally hidden from every non-owner admin tab; the tab itself is in
  the existing per-person tab access list, off by default for staff.
- Every migration gets an undo script in `sql/`, and each change its own commit in
  `CHANGES.md` with its revert, as the owner expects.

## Open switches (his four answers)

1. VAT registered: on/off. Off means no VAT lines, purchases at full cost, and the Tax
   tab's VAT card says why it is empty.
2. Payslip deductions: on/off per person (insurance, payroll tax). Off means gross = net.
3. Books start date: 1 Jan 2027 recommended, with opening balances from the 31 Dec position.
4. Pots: which of cash, InstaPay, bank, wallet he actually uses, and whether to start each
   at the app's own balance for him to confirm.

## Build order

1. `sql/books-core.sql` — accounts, journal, lines, periods, guards, posting functions,
   backfill + undo.
2. `tg-books.js` + an admin tab (Money group, after Accounting): reports, manual journal,
   pots and reconciliation, VAT working, accountant pack.
3. `sql/payroll.sql` + `tg-payroll.js` + tab (Money group, after Tax): people, runs,
   payslips, period summary, posting.
4. Wire the existing Accounting save and the order status change to post, and add the
   "agrees with the books" line to the Business report and Statement.
