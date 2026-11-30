# R59-T045 evidence

Page: `7-bank-project/solution/index.html`
Run: `node tests/course/r59-t045.mjs` from the repository root.
Setup: `cd tests && npm install && npx playwright install chromium`

Feature: persisted account/session state in localStorage
(savedAccount/accounts). Feature-present: register with balance
250, add a -25 transaction (balance 225), re-open the app — the
dashboard restores itself with the same balance and transactions.
Reset: logout clears the saved account and re-opening shows the
login form again; logging in again restores balance 225.
Feature-absent: a fresh profile shows the login form, and with
crypto.randomUUID stubbed away the app falls back to "tx-..."
transaction ids and still works.

Note: restore is tested by re-opening the entry point, not by
reloading at /dashboard — the app's relative script paths break
there (app.js resolves to /app.js and 404s), so a plain static
server cannot reload the app at its own routes. That routing
limitation is recorded here as a finding, not hidden.

Baseline: on a fresh profile the app was broken (uncaught
TypeError in safeParse); the same one-line fix as R59-T042 is
included here. Locale note: the test pins the browser locale to
en-US — see the test header for the en-US@posix finding.

Result: PASS — 19/19 checks passed.
See results.json and the dashboard / after-reload screenshots.

Screenshots are not included in this push; rerun the test locally to reproduce them.
