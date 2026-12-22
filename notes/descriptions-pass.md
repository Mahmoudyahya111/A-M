# Descriptions pass — where it stands and how to finish it

Goal (his words): every admin page explains itself as if he were learning it to be an expert.
- what the page is for
- what each tab is for
- where every number comes from (which records, which dates, how it is worked out)
- plain word first, technical term beside it, novice in that page's own subject
- two visible lines maximum, the rest one tap away
- English and Arabic, the Arabic a real translation of the same sentence (same meaning, same length, same voice)
- every table column carries the same small mark; a cell whose value means something its neighbours do not carries one too

## What is already built (do not rebuild)
- `tg-explain.js` — draws the lines and the marks. `apply()` handles: `label` first text node, `input[placeholder]`,
  `th` (mark above the column's own word, aligned to that word's edge), `td` (only odd cells: status, dash, zero),
  `button` (skipped inside `td` on purpose), `.card h3` card lines.
- `tg-explain-text.js` — the words: `D` (Books/Payroll per-label lines), `LONG`, `CELLS`, `CELLSALL`, `HDR`
  (column lines keyed by the exact heading text), `PAGES` (per-page dictionaries keyed by the exact on-screen text).
- `admin.html` `show()` — installs `TGExplain.watch($('#v'), ...)` for every page except Books and Payroll
  (those install their own richer watchers in tg-books.js / tg-payroll.js).
- Page purpose line already exists per page: `TABAR` (title in Arabic) and `TABHELP` (one line under the title).

## Written so far
- Books and Payroll: full (fields, columns, cells, statuses, cards), English and Arabic.
- Other pages: **Orders, Products, Customers, Accounting, ERP** — English only, in `PAGES`.
- `HDR` covers the common column headings used across pages (customer, order, product, stock, payment, total,
  shipping, supplier, reason, reference, role, joined, email, phone, address, month, …).

## To do
1. **Arabic for the five pages already written.** `PAGES` values are plain strings today and are read as
   `[line, line]`, so Arabic mode shows the English sentence. Change each value to `['English', 'Arabic']`
   (the reader already accepts a pair) and fill the Arabic.
2. **The remaining pages**, each with English and Arabic, written from what the page actually shows today:
   Categories, Discounts, Reviews, Pages, Messages, Tax, Pattern maker, Size, Fabrics, Cost and price,
   Factory and receiving, Tools and rescue, Analytics, Marketing, Staff speed, Service KPIs, Agents, Access,
   Settings, Documents, Chat.
3. **Provenance lines.** For every figure and total: which records feed it, over which dates, how it is worked
   out. If a number cannot be traced, that is a defect in the page, not a sentence to soften. The money pages
   first: Tax, Cost and price, Fabrics, Factory and receiving, Analytics, Marketing, Staff speed, Service KPIs.
4. **Orders `Items` column** has no line yet (its heading is an L-key with no D entry on that page). Add it to
   `PAGES.Orders`.

## How to inventory a page fast (do not read whole page functions)
Open the live admin in the cloud browser at 390px, click the page in the nav, then in one `execute-js`:
```js
const v=document.getElementById('v');
return {
  labels:[...v.querySelectorAll('label')].map(l=>(l.firstChild&&l.firstChild.nodeType===3?l.firstChild.nodeValue:'').trim()).filter(Boolean),
  ph:[...v.querySelectorAll('input[placeholder],textarea[placeholder]')].map(e=>e.placeholder).filter(Boolean),
  th:[...v.querySelectorAll('th')].map(e=>e.textContent.trim()).filter(Boolean),
  btn:[...v.querySelectorAll('button')].map(e=>e.textContent.trim()).filter(Boolean).slice(0,25)
};
```
Group three or four pages per call to stay under the 30s sync cap.

## Rules that must not be broken while writing
- Nothing invented: a line describes what the page does today, not what it should do.
- Two drawn lines at 390px; the rest behind the tap (`More`).
- The mark's space comes out of the header's own height, never out of the column width.
- Version every changed script in `admin.html` (`?v=N`) and add a `CHANGES.md` row.
- GitHub Pages serves 60–75s behind the push; wait before verifying.

## State of his data (verified 2026-12-22 23:25)
journal 29 rows, 66 lines, highest row id 40; pay_people/pay_runs/pay_lines/pay_items/pay_slip_sends all 0;
December trial balance 1,798.20 both sides; balance sheet difference 0.00. No test data of mine remains.
