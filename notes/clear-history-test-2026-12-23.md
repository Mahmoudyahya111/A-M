# The clear-history button: how it was proven before it was enabled

Date: 23 December 2026
Functions: `sql/owner-clear-history.sql` (applied to the live database: the two functions only, inert until a person presses the button)
Undo: `sql/owner-clear-history-undo.sql`

## What the button does

Settings > "Testing: clear order and payment history". It removes, and only removes:

| table | what it holds |
| --- | --- |
| orders | the orders themselves |
| order_events | the timeline of each order |
| order_deletions | the record of deleted orders |
| order_emails | the emails queued per order |
| instapay_links | the payment links per order |
| ledger | purchase and expense entries |
| ledger_docs | the invoice documents on those entries |
| book_journal | the journal |
| book_lines | the journal's debit and credit lines |
| book_issues | what could not post cleanly |
| book_periods | closed months |
| pay_runs | payroll months |
| pay_lines | payroll lines |
| pay_items | additions and deductions on a line |
| pay_slip_sends | the record of payslips sent |

It never touches: every auth user, `profiles` (every account, every role, every status), `admin_tab_access`,
`size_tab_access`, any owner account, `pay_people`, `pay_rates`, `pay_bank_field`, `pay_salary_map`,
`book_accounts`, `book_cat_map`, `book_roles`, products, prices, sizes, settings, pages, discounts.
An owner is never deleted under any condition - it is not in the list above at all.

## The three gates

1. **Backup first.** `clear_history_backup()` returns every row the button would delete, plus a
   fingerprint (md5) of exactly that payload, and the counts. The page downloads the payload as a
   JSON file. The clear button stays disabled until that download has happened in this session.
2. **The backup must match the data at the moment of clearing.** `owner_clear_history(phrase, fingerprint)`
   rebuilds the payload inside the database, hashes it, and refuses if the hash differs from the one the
   page holds. So a stale backup cannot be paired with a newer delete.
3. **A typed phrase.** The phrase must be exactly `CLEAR HISTORY`, and the counts are printed above the
   field before it is typed. The database checks the phrase itself, not just the page.
   The functions are plain functions: no trigger, no cron, no scheduler, nothing calls them.

Owner check: both functions refuse unless the caller is a `profiles` row with `role = 'owner'` and
`status = 'approved'`. `execute` is revoked from `public` and `anon`.

## The test, on a throwaway copy, never on his data

A scratch schema `hist_test` was created in the same database, the fifteen tables were copied into it
structure and content (`create table ... (like public.x including all)`, then `insert ... overriding system
value select * from public.x`), the key foreign keys were recreated by hand (LIKE does not carry them),
and a copy of both functions was created in that schema. His own tables were read only; nothing was
deleted from them at any point, and the check at the end confirms it.

Counts before, in the copy:

    orders 38 · order_events 205 · order_deletions 7 · order_emails 2 · instapay_links 2 · ledger 2
    ledger_docs 0 · book_journal 30 · book_lines 71 · book_issues 19 · book_periods 0
    pay_runs 1 · pay_lines 1 · pay_items 0 · pay_slip_sends 3

The backup was taken: fingerprint `474bdca1…`, the same counts, 380 rows exported to JSON.

The clear ran: every one of the fifteen counts came back 0, and the result reported
`users_kept: 11`, `owners_kept: 2`, with `pay_people` still 1 and `book_accounts` still 41.

The export was then restored into the same scratch tables from the JSON file alone:
`insert into hist_test.x overriding system value select * from jsonb_populate_recordset(null::hist_test.x, ...)`.
Every count came back exactly: orders 38, order_events 205, order_deletions 7, order_emails 2,
instapay_links 2, ledger 2, book_journal 30, book_lines 71, book_issues 19, pay_runs 1, pay_lines 1,
pay_slip_sends 3. The backup is complete for these tables.

The guards were tried and refused, each with its own sentence:
- the wrong phrase (`clear history`) - "Type CLEAR HISTORY exactly to confirm."
- the right phrase with a fingerprint that did not match - "The backup you downloaded does not match the data now."
- a caller that is not an owner - "Only an owner account can clear history."

The scratch schema was then dropped, and his data checked again: orders 38, journal 30, pay_people 1,
unchanged from before the test.

## What the button does not do

- It does not run itself, and nothing schedules it.
- It does not delete a user, a role, an access grant or an owner.
- It does not delete a person on payroll, a product, a price, a setting, a category mapping or an account.
- It cannot be undone from the page: the downloaded backup is the way back.

## The page, checked on a live load

Settings tab, cache-busted load, admin in English and in Arabic:

- The card reads what is there before anything else: "What would go: 2 ledger · 38 orders · 1 pay runs · 0 pay items · 1 pay lines · 71 book lines · 19 book issues · 0 ledger docs · 30 book journal · 0 book periods · 2 order emails · 205 order events · 2 instapay links · 3 pay slip sends · 7 order deletions. Users, roles and access grants are not in that list and are not touched."
- With the phrase typed but no backup downloaded, the clear button stays disabled.
- Pressing "1. Download the backup" saves the JSON and turns the button on: "Backup saved. Keep that file: it is the only way back."
- Clearing the phrase turns it off again.
- The button was not pressed on the live database.
