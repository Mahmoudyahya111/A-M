# The sign-up button that disappeared and came back (login.html)

Date: 24 December 2026. Commit #437. Reported as: "When using the pwa sign up button disappears
and comes back in".

## What it is not

- **No service worker.** The repo has no `sw.js` and no `serviceWorker` registration anywhere, so
  an installed PWA here is the browser's own shortcut to the live page: there is no cached shell
  to pair with a newer script. That was the first suspicion and it is ruled out.
- **Not the session check.** `panel()` hides the whole form when someone is signed in, and
  `view('reset')` hides the tabs on a password-recovery link, but in his screenshot the email,
  password, button and links were all visible, which neither path leaves behind.

## What it is

The card had **no words of its own**. In the markup, `<h1 id="ttl">`, both tab buttons, `#go`,
`#eye`, `#fg`, `#bk`, `#lg`, `#th` and the input placeholders were all empty elements, filled only
by `paint()` inside the inline script that sits *after* `supabase.min.js` (350 KB), `tg-core.js`,
`tg-ui.js` and `tg-mfa.js`.

So on a cold start - which is what opening the installed app is - the card painted as blank
controls: two empty pills where Sign in and Create account should be, an empty button, empty
fields. The moment those four scripts finished, the text appeared. On a slow connection, or when
the library fails, the sign-up tab is the most visible casualty: an empty outlined pill that reads
as "no sign-up".

Proof: `before.png` is the page as it was with scripts blocked, which is exactly the state a slow
start leaves on screen for however long the library takes. `after.png` is the same page after the
fix, same conditions.

## The fix

- Every label the card needs is in the markup, in English, so the card is complete at first paint.
  `paint()` still overwrites each one with the chosen language, so Arabic is unchanged once the
  script runs.
- A `<noscript>` line says signing in needs JavaScript.
- The start-up call is guarded: if `TG` or `TG.sb` is missing it writes "The sign-in library did
  not load. Check the connection and reload the page." into the message line instead of throwing
  and leaving dead controls, and a failed profile read says the service could not be reached.

Nothing in the sign-in flow changed: same calls, same redirects, same two-factor step.


## The second half: the page that came back was the old page (#438)

His screenshot settles it: no tab row at all, not two empty pills. That is the login page from
before the Sign in / Create account tabs existed, so his phone was painting a cached copy.

GitHub Pages answers `cache-control: max-age=600` for `login.html` (checked on the live file), with
an ETag. Ten minutes of stale HTML per URL is enough for an installed app to show the old page and
then catch up.

### The mechanism

- `build.json` at the repo root: `{"build":"2026-12-24.437"}`.
- The same string is in the page as `BUILD`, and the page writes it to `<html data-build="...">` so
  which copy rendered is visible in the DOM.
- A small check in the head asks for `build.json` with a cache-busting query. If the deployed build
  is different, it reloads once to `login.html?b=<build>`. A URL the browser has never seen cannot
  be answered from its cache, so the fresh copy is what renders.
- It cannot loop: the reload carries `?b=`, which stops the check on the fresh copy, and a second
  attempt in the same session is refused through sessionStorage.
- The one static link to the page (my-orders.html) carries the build, so a tap from there lands on
  the current page even while the old one is still cached.

### Proof, on a local server that sends the same max-age=600

1. Deploy build A, load the page in a browser profile that keeps its cache: the DOM says
   `data-build="A-old"`.
2. Deploy build B without touching the browser. Load the same URL again: the DOM says
   `data-build="B-new"`, and "Create account" is on the page. The cached A page detected B and
   reloaded once.
3. Control, with the check switched off and the same two steps: the second load still says
   `data-build="C-old"` after D was deployed. That is the fault he saw, reproduced.

### The one thing this cannot do

A page cached *before* this build has no code in it to run the check, so the very first stale load
after this deploy cannot heal itself; it heals when the ten-minute cache expires, or on the next
reload. From this build onward it cannot happen again.


## The regression I caused (#439)

#437 put every word of the card in the markup and, at the same time, wrapped the page's inline
script in a `try` so a failed library would not leave a blank page. The closing brace for that `try`
was missing: the `}` after `signed=p;panel(p);` closed the `if(p.status==='approved')` block, and
the parser died on `catch`. One unclosed brace, and the entire inline script - tab switching, Sign
in, Create account, Show, Forgot password, Continue without signing in, العربية, Light/dark - was
never parsed, so no handler existed. Because the words now live in the markup, the page still looked
complete. That is exactly why it was not caught: #437's own proof was a screenshot, and a screenshot
cannot press a button.

Checks now run before pushing a change to this page:
- `node --check` on every inline script of every page in the repo. Only `ld+json` blocks are skipped.
  At the time of the fix this was the only failing page in the repo.
- On the live page in a browser: `#go.onclick` and `#tabs.onclick` are functions, clicking the theme
  button flips the theme, clicking Create account changes the title, `#msg` is empty, and the console
  has no exception.

The cache guard from #438 is not implicated: the page never reloaded, and the failure is identical
with the guard removed.
