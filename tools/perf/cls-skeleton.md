# Skeleton handoff on catalog.html: the exact before/after check

Nothing in this file is live. It belongs to the parked work on this branch and is the
procedure to run the moment the owner says go.

## What is parked here, and where

`wip/motion-parked` carries three pieces that have not been deployed:

1. `catalog.html`: four skeleton cards inside `#cat-grid` (`.product-card.sk`, three grey bars
   in `.product-info`), replaced by the real cards when the fetch returns, with the grid getting
   `tg-loaded` so the cards fade in 180ms with a 30ms stagger.
2. `cart.html`: press-and-hold on Remove (600ms fill, release cancels, keyboard still one press),
   Place Order turning into its own progress bar while the order is placed, and the quantity
   number nodding when it changes.
3. `telegant.css`: the rules for all of the above (`.sk`, `#cat-grid.tg-loaded`, `.ci-remove`,
   `.btn-gold.is-busy`, `.ci-qty span.tg-pop`).

The three pieces that are already live are #85 (press feedback + focus ring), #86 (cart count
pop) and #87 (mobile menu link stagger). Do not re-land those; they are on main.

## Why the skeleton needs its own measurement

Every other piece in this set only moves a small element with `transform`. The skeleton changes
what is in the document while the page is loading, so the risk is different in kind: if the
skeleton cards are a different height from the real cards, the footer and everything below the
grid jumps when the real cards arrive. That is layout shift, and layout shift is exactly the
kind of "lag" the owner said outranks the flourish. A pretty skeleton that trades a nicer load
for a jump is a net loss, so this one gets numbers, not an opinion.

## The measurement, exactly as it will run

Harness: `tools/perf/perf.py` (in this folder), which drives headless Chrome over CDP.

Conditions, identical before and after, and the same ones used for the numbers already reported:

- viewport 390x844, deviceScaleFactor 2, mobile emulation on
- CPU throttled 4x (`Emulation.setCPUThrottlingRate`)
- network shaped to Slow 4G (`Network.emulateNetworkConditions`: 150ms latency,
  1.6 Mbit down, 750 kbit up)
- cache disabled (`Network.setCacheDisabled`), so every run is a cold load
- a fresh browser profile per run
- a cache-busting query string per navigation

Collected per run, from inside the page:

- CLS: the sum of `layout-shift` entries with `hadRecentInput === false`, from a
  `PerformanceObserver` registered with `buffered: true` before any page script runs
  (`Page.addScriptToEvaluateOnNewDocument`), so shifts during the fetch are counted
- FCP and LCP, DOMContentLoaded, load
- long tasks: count and total milliseconds
- requests and transferred bytes

Command:

    python3 tools/perf/perf.py <tag> 3 catalog.html

Three runs, and the median is the number to compare. One run is not enough: the same page on
the same connection varied by 200ms between runs during this work.

## What counts as a pass

All four of these, or the change does not land:

1. CLS median after is not higher than CLS median before, beyond the run-to-run spread. If the
   baseline spread is 0.02, a result inside that band is a pass; anything above it is not.
2. LCP median after is not more than 100ms worse than before.
3. No new long tasks over 50ms during load.
4. The footer and the grid sit at the same offsets once the cards have arrived: read
   `getBoundingClientRect()` of `.product-card`, `#cat-grid` and the footer after load and
   compare with the same boxes taken before the change. This is the check that would have caught
   tonight's cart page in one line.

If any of those fail, the skeleton is dropped rather than tuned, and the two remaining pieces
(hold-to-remove, Place Order progress) still land on their own.

## Re-landing, in order, one commit each

Least risky first, and the live page checked at 390 after every one:

1. cart.html quantity number pop (CSS only, one class) - smallest possible change.
2. catalog.html skeleton handoff - the one with the measurement above.
3. cart.html hold-to-remove - interaction change, so it also gets a functional check: a short
   press must leave the item in place, a 600ms hold must remove it, and a keyboard Enter on the
   Remove button must still remove it in one press.
4. cart.html Place Order progress - check that the button returns to normal when the order fails
   (the discount-code rejection path is the easy way to force a failure).

Each commit must also bump the content hash in the eleven store pages, or the browser will keep
serving the older file:

    python3 -c "import hashlib;print(hashlib.sha1(open('telegant.css','rb').read()).hexdigest()[:8])"

then replace `telegant.css?v=<old>` with the new hash in Survey, about, account, cart, catalog,
colors, index, shop, size-guide, terms and track. Same for `telegant-shop.js` if it changes.

## Baselines recorded so far (for comparison, before the skeleton)

Medians from three cold runs at the conditions above, on the live site before any motion work:

    index.html    FCP 736  LCP 736  DCL 1061  CLS 0.000  22 requests  133 KB
    cart.html     FCP 712  LCP 712  DCL 1121  CLS 0.100  26 requests  137 KB
    catalog.html  FCP 724  LCP 908  DCL 1060  CLS 0.100  28 requests  140 KB

After #82 (press feedback, since reverted) the same three pages were inside the run-to-run spread
of those numbers, which is why the motion layer itself is not the risk here.

## Hold-to-remove: what the first attempt got wrong (16 Dec, late)

Two separate causes, both now understood:

1. **The test lied first.** The harness took a screenshot between `mousePressed` and
   `mouseReleased`, and `Page.captureScreenshot` takes about 600ms, so a "short press" was really
   an 855ms hold. The timer firing was correct behaviour. Never screenshot inside the press
   window: press, sleep, release, then capture. `tools/perf/hold-remove-check.py` is the corrected
   version and it reports the real press duration in its output.
2. **The click guard has to survive a re-render, and this is the one that matters commercially.**
   A completed hold removes the item and redraws the list, so the `click` that follows the release
   lands on a *newly drawn* button. Any guard stored per button (a closure variable) is still zero
   on that fresh element, so the guard passes and a second item is removed. On a cart that is one
   press removing two lines; on anything that posts to the server it is a duplicated order. The
   timestamp must live outside the per-button closure. Original note follows. Holding past 600ms removes the item and the
   list is redrawn, so the `click` that follows lands on a *newly created* button whose per-button
   timestamp is still zero, the guard passes, and a second item disappears. The timestamp must live
   outside the per-button closure (`lastPointerAt` on the cart page's IIFE scope, set on every
   pointerdown, checked in every click handler) or a hold removes two lines.

With both fixed, the check prints: start 2 items, a 157ms press leaves 2, a 752ms hold leaves 1,
and a click with no pointer press before it (keyboard or screen reader) removes at once. That is
the behaviour to land.
