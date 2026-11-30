# Bank app

> Example solution for the bank app project, built with vanilla HTML5, CSS and JavaScript (no frameworks or libraries used).

## Running the app

First make sure you have the [API server](../api/README.md) running.

Any web server can be used to run the app, but since you should have [Node.js](https://nodejs.org) installed anyway to run the API, you can:

1. Git clone this repo.
2. Open a terminal, navigate to this directory, then run `npx lite-server .`. It will start a development web server on port `3000`
3. Open `http://localhost:3000` in a browser to run the app.

## Run the login checks (R59-T042)

The login and registration forms are covered by a Playwright
regression test. From the repository root:

```bash
cd tests && npm install && npx playwright install chromium
cd .. && node tests/course/r59-t042.mjs
```

Expected result: 17/17 checks pass, exit code 0. It checks the
login page renders, the missing local Font Awesome stylesheet 404s
but the brand text stays readable, empty submits stay on login,
unknown logins show "Account not found", valid registration opens
the dashboard, duplicate registration shows "User already exists",
and the registered user can then log in. Evidence is in
`work/R59-T042/`.
