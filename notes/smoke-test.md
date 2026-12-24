# The smoke test: every page pressed, every figure checked

`tools/smoke.mjs` loads every page of the live site in a real Chrome, presses the controls that
matter, and fails on anything that does not respond. It is the standing check that runs after a
deploy, so a page that looks right but is dead to touch cannot reach a phone again.

## Run it

    node tools/smoke.mjs                       # the live site, writes smoke-report.txt
    node tools/smoke.mjs --only login,shop     # a few pages while working
    node tools/smoke.mjs --base http://localhost:8000/ --out /tmp/smoke.txt
    CHROME=/path/to/chrome node tools/smoke.mjs

Needs node 22 or newer and a Chrome or Chromium binary. No npm packages: it speaks the DevTools
protocol directly, so it runs anywhere the site can be built. Exit code 0 means every page passed,
1 means at least one failed, 2 means it could not run at all.

## What it checks

For every page: the page renders, no uncaught exception, no console error, and the copy that was
served is the copy that is deployed (the `data-build` marker against `build.json`, plus a plain
request against a cache-busted one).

Then the controls, each pressed with the observable result recorded:

- **login** - the tabs switch the form, Show reveals the password and hides it again, Light/dark
  flips the theme, العربية switches the language, Forgot password answers an empty form, Continue
  without signing in goes somewhere.
- **shop** - products render, add to cart changes the badge or opens the size picker, the cart link
  exists, the menu opens, Light/dark flips the theme.
- **index** - content renders, cart link, menu opens, Light/dark flips.
- **admin, staff, chat-admin** - behind the sign-in gate: the password field can be revealed and an
  empty sign-in is answered rather than silently ignored.
- **every other page** - renders with no exception and no console error.

A control that is missing is reported as a skip, not a pass, so a page that loses its buttons cannot
quietly go green.

## It cannot touch real data

Every request that is not a GET is blocked inside the browser and listed in the report. A run cannot
sign in, place an order, reset a password or write to the database. The blocked list is also a useful
readout: it names the writes the page tried on its own.

## Known gaps

- Only `login.html` carries a `data-build` marker, so 11 of 18 pages report "no build marker". The
  stale-copy check for those pages is the plain-versus-cache-busted comparison.
- It presses what is on the page without a session. The signed-in views (admin tabs, staff, a
  customer's own orders) need the harness to sign in, which is the next step.
