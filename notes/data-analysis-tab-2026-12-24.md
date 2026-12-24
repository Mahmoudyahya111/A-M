# The Data analysis tab

Date: 24 December 2026. Commit #435.
Files: `tg-analysis.js` (new), `sql/data-analysis-read.sql` + undo (new), `admin.html` (script tag,
tab, sidebar group, page line, one exclusion, one wire, one read-only exception), `CHANGES.md`.

## What it is

One page, one date range at the top that drives every figure on it. The comparison beside each
headline figure is the period of the same length straight before the chosen range.

Six headline cards, then nine sections. Each section heading is the question it answers, so the
page reads as a report:

1. What sold, and when
2. What each shirt earns
3. Who buys
4. What discounts cost
5. What the InstaPay fee adds up to
6. Where the flow slows
7. What to make next
8. What went wrong
9. Marketing: what brought people here

A last card, "Where every number comes from", gives one line per figure: the records it reads and
how it is worked out.

## The rules it follows

- **Real records only.** Every figure comes from `orders`, `order_events`, `ledger`,
  `discount_codes`, `products`, `product_sizes` and the store's own `page_events`. Nothing is
  sampled and nothing is invented.
- **Money definitions are Accounting's.** Revenue is the total the customer paid on orders whose
  delivery date falls in the range; net profit is revenue less purchases, less expenses, plus
  other income, less refunds recorded in the range. Same records, same arithmetic as the
  Accounting report, so the two pages cannot tell two stories.
- **One difference, stated on the page:** this tab groups by the **Cairo** day, Accounting groups
  by the date in the database clock (UTC). An order landing just after midnight can therefore
  sit on a different side of a day boundary. The records are the same.
- **A figure that cannot be worked out says so.** With no unit cost in ERP, the margin column
  reads "cannot work it out" and the section says how many products are missing one. With no
  visits recorded, conversion reads "No visits recorded". With nothing delivered, the money cards
  say so in words and the empty states name what would fill them.
- **Traffic is the shop's own count.** Sessions, visitors, page views and engagement come from
  `page_events`, with the admin, staff and test pages left out. Meta spend, clicks, reach and cost
  per result are not shown and not estimated: the card says they need the Pixel ID and an ads
  account connection.
- **No second version of a number that already exists.** The live-visitor block and the Meta block
  on this page call the same functions the Analytics tab uses (`liveBlock()`, `metaAds()`).

## English only

He said English only for this tab. Three things make that hold rather than half-happen:

1. The page root carries `data-tgx-keep`, which is the marker the admin's Arabic pass already
   skips (`tg-aradmin.js`, `SKIP = 'script,style,[data-tgx-keep],.tgx-q'`). Every text node,
   container and date inside the tab is therefore left alone.
2. `admin.html` leaves this page out of the shared explainer watcher (the one that draws the ⓘ
   marks and the folds from `TGExplain.PAGES`), because that watcher passes the admin's language
   and would have drawn Arabic fold buttons inside an English page. The page draws its own lines
   through `TGExplain.apply(..., ar=false, ...)` instead, so the fold and the ⓘ marks are the same
   control as everywhere else, in English.
3. The sidebar label and the page title stay "Data analysis" in both languages (no `TABAR` entry),
   and the page's own line says it is English only so it does not read as a missing translation.

## Measured on the live database, 24 December 2026

Read with the Supabase management API before the build, to know what the page would meet:

- Orders: 38 rows, 29 live (9 soft-deleted), 18 delivered, 11 cancelled. Every delivery is dated
  10-12 October 2026, so a default range of the last 30 days has **zero** delivered orders. That
  is why the empty states matter more than the figures here, and why the empty sales card points
  at the last delivery date.
- Ledger: 2 entries, one purchase (8,000) and one expense (2,500).
- `erp_costs` is not in `site_settings` at all, so no product has a unit cost: every margin row
  reads "cannot work it out" until he sets one in ERP > Costs and margin.
- Refunds: 5 recorded (TG-10020 800, TG-10021 400, TG-10031 600, TG-10061 1,198.80, TG-10067
  599.40). Four of them carry a reason saying test or testing; they are shown as recorded, with
  the reason in the row.
- Discount codes: no order carries one, so that section shows its empty state.
- Page counter: 2,799 events from 10 October to 23 December; 340 sessions and 271 visitors in the
  last 30 days; no visit carries a UTM tag yet, so the campaign table is empty and says how to
  fill it.

## Access

`sql/data-analysis-read.sql` adds six SELECT-only policies so a person granted this page can read
what it needs. Applied to the live database on 24 December 2026 (policies confirmed present).
Undo: `sql/data-analysis-read-undo.sql`. No write is granted and no existing policy was dropped or
rewritten.


## The restyle (#436), 24 December 2026

He sent a 21-second screen recording of a dashboard he liked and said "Want the analytics to be
like this", then corrected the framing: "Want theme to be telegants but the idea i mean is whats
wanted".

Taken from the reference, and it is all arrangement:

- A row of compact tiles, each with a small line icon, a label, one big figure and the change
  beside it, instead of six wide cards.
- The sales figure as an area chart: a gold line with a soft gradient fill under it, the period
  before as a dotted line, three gridlines with money labels, and the chart drawn at the width it
  is actually shown at, so a 390px phone keeps 10px labels instead of shrinking them.
- The payment split as a donut beside the top five products as bars, in a two-up row under the
  chart.
- Status pills on the rows where a state matters: Cancelled, Refunded, Make more, Sold out.
- The middle six sections (customers, discounts, the InstaPay fee, the flow, stock, what went
  wrong) in a two-column board above 900px, one column below, so the page reads as one dashboard
  instead of a long stack.

Not taken from the reference, and deliberately: its palette, its glassy translucent dark surface,
its fonts, its brand, its header glow. The first pass had a radial glow behind the page header,
`backdrop-filter` on the cards and heavier shadows; all three were removed before anything was
pushed, because his theme is not part of the idea. Every surface is `var(--card)` with a
`var(--line)` border and the same 14px radius, the chart and the donut are `var(--gold)`, and both
themes follow his own tokens.

Real data only, unchanged: the donut draws an empty ring when there is nothing to split, the chart
is not drawn at all when nothing was delivered, and every empty state still names what fills it.

## The filter bar and the board (#436b)

After his second clarification ("the idea that looks to be the same but with elegance theme and the
data analytics filters"), two adjustments:

- The range controls sit together in one bar: the five presets on the left, the two dates and Show
  on the right, wrapping onto their own lines on a phone. No segment filter was invented: the only
  slice the store can honestly filter by today is the dates, so nothing dead was drawn.
- The middle six sections sit on a board of two columns above 900px and one column below, so the
  page reads as a dashboard rather than a stack. The month names in the InstaPay table read
  "October 2026" instead of "2026-10".

Verified by rendering the real `tg-analysis.js` in a local harness (the admin's own tokens, his
`tg-theme.css`, his `<style>` block) at 1500px and 390px, in both themes. The harness used fixture
rows only to exercise the chart, the donut and the pills; it is not in the repo and nothing from it
is on the site.
