# R59-T042 evidence

Page: `7-bank-project/solution/index.html`
Run: `node tests/course/r59-t042.mjs` from the repository root.
Setup: `cd tests && npm install && npx playwright install chromium`

Baseline: on a fresh profile, login and register failed silently
with uncaught TypeError (reading 'find'), because safeParse in
app.js returned JSON.parse's null instead of the fallback when no
'accounts' key existed yet. Fix in this branch: safeParse returns
the fallback for null/undefined parsed values.

Checks: login page renders with the named anchors; the missing Font
Awesome stylesheet 404s but the brand text fallback stays readable;
empty submit stays on login; unknown login shows "Account not
found"; valid register opens the dashboard with balance 100;
duplicate register shows "User already exists"; the registered user
can then log in. No uncaught page errors.

Known issue found while testing (not fixed here — outside this
task's form-validation scope): with navigator.language
"en-US@posix" (headless Chromium under LANG=C), toCurrency throws
"Incorrect locale information provided" and the dashboard balance
stays at its template "0". The test pins the browser locale to
en-US; a follow-up fix would guard the Intl format call in
toCurrency. Also note the app writes the account description into
#transactions-description and never fills #account-info.

Result: PASS — 17/17 checks passed.
See results.json and the dashboard screenshot.

Screenshots are not included in this push; rerun the test locally to reproduce them.
