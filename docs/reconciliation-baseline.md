# Reconciliation: the live baseline, and how a pressing pass is done

This file is for whoever works on the Reconciliation tab next. It carries the numbers the live books stood at when the tab was finished, the queries that produce them, the two rules a pressing pass follows, and the faults the first full pass found. Figures and queries only: no order numbers, no customer names.

Captured 27 December 2026, 20:55 (Cairo), immediately after the v=8 press test and its cleanup. Project `vjnaaubbxpqlolvgtweo`.

## The baseline

| What | Value | Query |
|---|---|---|
| Journal entries | 78 | `select count(*) from book_journal;` |
| of those, void | 26 | `select count(*) from book_journal where void;` |
| of those, live | 52 | `select count(*) from book_journal where not void;` |
| Pot 1000 Cash | -5,800.00 | see pot query below |
| Pot 1010 InstaPay | 6,900.60 | see pot query below |
| Pot 1020 Bank | 0.00 | see pot query below |
| Pot 1030 Courier | 0.00 | see pot query below |
| Pot 1040 Mobile wallet | 0.00 | see pot query below |
| Orders, all rows | 41 | `select count(*) from orders;` |
| Orders, live | 32 | `select count(*) from orders where deleted_at is null;` |
| Orders, soft-deleted | 9 | `select count(*) from orders where deleted_at is not null;` |
| Order deletions log | 8 | `select count(*) from order_deletions;` |
| Stock rows (product sizes) | 30 | `select count(*) from product_sizes;` |
| Stock units | 56 | `select coalesce(sum(stock),0) from product_sizes;` |
| recon_statements | 0 | `select count(*) from recon_statements;` |
| recon_lines | 0 | `select count(*) from recon_lines;` |
| recon_ignores | 0 | `select count(*) from recon_ignores;` |
| recon_counts | 0 | `select count(*) from recon_counts;` |

Pot balances, from the function the tab itself reads:

```sql
select a.code, public.recon_balance(a.id, current_date) as balance
from book_accounts a
where a.pot
order by 1;
```

The same five numbers must also come out of `book_balance_sheet` on the same date. If `recon_balance` and `book_balance_sheet` disagree, the reconciliation read functions have drifted from the books again, and that is a fault in the tab, not in the books.

## The two press-test rules

**1. Record a baseline before the pass, and compare it after.** Capture the numbers above - journal entry count, void count, the five pot balances, live order count, stock - before touching a control, and again at the end. If any of them moved, stop, restore, and only then report. A change shows up in the numbers rather than being noticed later by the owner reading a wrong figure.

**2. Destructive controls stay off the live data.** Anything that posts, voids, refunds, deletes, moves money, or changes settings or access is proven on a throwaway copy of the project, or on a temporary record created and removed inside the same run - the way the clear-history button was proven. Reading, filtering, opening, collapsing, the language switch, the theme switch and navigation are free to press live, because they cannot change a figure. If a control's safety is unclear, treat it as destructive.

Both rules exist because of the pass described below: pressing one button on the live data voided a real order entry.

## What the 27 December pass found, and the fixes

**1. The books side read the journal differently from the books (commit `c33fd1e`).**
A reversed entry sits in the journal twice: the original marked void, plus a reversal row. Every report in books-core leaves both out. The reconciliation read functions filtered only `not void`, so they kept the reversal and dropped the original. Every reversal therefore appeared as a transaction missing from the statement, and a cancelled entry came back as a live one. On the live data the InstaPay pot read 1,198.80 here against 6,900.60 in the Books tab, cash 3,840.66 against -5,800.00, and the bank pot 12,616.57 against 0. Both functions now use `not j.void and j.source <> 'reversal'`, like the rest of the books. Fixed in `sql/reconciliation-books-side.sql`, undo in `sql/reconciliation-books-side-undo.sql`, and `sql/reconciliation.sql` carries the same filter for a fresh install.

**2. "Reverse this entry" could cancel a real sale (commit `bcf150b`).**
The button was offered on every books-side row. Pressing it on an order entry voided that order, which removes its revenue, its cost of goods and its stock from every figure in the books. The entry was put back exactly (un-voided the original, deleted the reversal and the test posting) and the journal returned to its baseline. The button now appears only on `manual` entries, the only ones that can be duplicates. An order, refund or payroll row offers only "Accept the difference", with a sentence saying what to do instead: post it to the account it really went to, or accept it as timing. The confirmation names the amount, the date and the description.

**3. A line whose matched entry had gone vanished from the page (commit `ce15240`).**
If the entry a statement line was matched to was deleted, or was reversed and so dropped off the books side, the line kept its `matched` flag with nothing behind it. It was counted in neither the matched list nor the discrepancies, so the count came out one short. It now goes back through the check and lands in whichever bucket is true.

**4. The success line never showed on the verdict screen (commit `4cefbd5`).**
The one-line "Imported" / "Posted" / "Accepted" note only rendered on the empty-account screen, so every action looked like nothing had happened. It renders on the verdict screen now. The same pass fixed two smaller ones: ISO dates in From/To on the no-statement card, and a lone saved counted balance that could not be deleted.

After the fixes the three pots with activity match the Books tab exactly, and the live data is back to the baseline above.

## Pressing a pass

The tab is pressed on the live admin at 390 wide, in English and Arabic, with the theme switched once, because a phone in the dark is how he uses it. Pages takes 30 to 60 seconds to serve a new file, so poll `admin.html` for the version tag before pressing, or the browser runs stale code. A file input cannot be set from JavaScript: use the browser's own file upload on the "Choose File" control, then press Import. A clean pass needs no message; a fix does.
