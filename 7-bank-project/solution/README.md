# Bank app

> Example solution for the bank app project, built with vanilla HTML5, CSS and JavaScript (no frameworks or libraries used).

## Running the app

First make sure you have the [API server](../api/README.md) running.

Any web server can be used to run the app, but since you should have [Node.js](https://nodejs.org) installed anyway to run the API, you can:

1. Git clone this repo.
2. Open a terminal, navigate to this directory, then run `npx lite-server .`. It will start a development web server on port `3000`
3. Open `http://localhost:3000` in a browser to run the app.

## Run the state checks (R59-T045)

Persisted account/session state is covered by a Playwright
regression test. From the repository root:

```bash
cd tests && npm install && npx playwright install chromium
cd .. && node tests/course/r59-t045.mjs
```

Expected result: 19/19 checks pass, exit code 0. It checks that a
fresh profile shows the login form, registration plus a transaction
persists across re-opening the app, logout clears the saved account
(reset) and logging in again restores it, and that stubbing away
crypto.randomUUID falls back to "tx-..." transaction ids. Evidence
is in `work/R59-T045/`. Note: the app is not reloadable at its own
routes — at /dashboard its relative script paths resolve to /app.js
and 404 — so restore is tested by re-opening the entry point.
