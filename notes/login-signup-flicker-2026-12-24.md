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
