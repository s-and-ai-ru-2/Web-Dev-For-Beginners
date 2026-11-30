// R59-T042 — Exercise empty/error display: 7-bank-project/2-forms
//
// Page: 7-bank-project/solution/index.html
// Entry point: serve the repository root over local HTTP and open
//   /7-bank-project/solution/index.html
// Setup: from the repository root, run
//   cd tests && npm install && npx playwright install chromium
//   cd .. && node tests/course/r59-t042.mjs
//
// What the page is: the bank lesson's finished app (Squirrel Banking).
// #app mounts either the #login template (login + register forms,
// #loginTitle, #loginHeading) or the dashboard. Accounts live in
// localStorage; login looks the user up, register creates one.
//
// Baseline (recorded 30 Nov 2026, Chromium via Playwright 1.49.1):
// on a fresh browser profile the app was broken — both login and
// register failed silently with uncaught
// `TypeError: Cannot read properties of null (reading 'find')`.
// Cause: `safeParse` in app.js returned JSON.parse's `null` instead
// of the fallback, so getAccounts() returned null on a fresh profile
// (no 'accounts' key yet) and findAccount() called .find on null.
// Fix (in this branch, 7-bank-project/solution/app.js): safeParse
// returns the fallback when the parsed value is null or undefined.
// One line, same behaviour everywhere else.
//
// Failed-asset fixture: the page links a local Font Awesome stylesheet
// (assets/fontawesome/css/all.min.css) that is not in the repository,
// so the request 404s. The brand text ("Squirrel Banking") is plain
// text, so the login page stays readable without the icons — that is
// the fallback this check exercises. The 404 is recorded, not treated
// as a page error; only uncaught page errors fail the check.
//
// Locale note: this sandbox's headless Chromium reports
// navigator.language as "en-US@posix", and Intl.NumberFormat throws
// "Incorrect locale information provided" for it, so toCurrency in
// app.js throws and the dashboard balance stays at its template "0"
// (the throw is caught only by a console.error in updateRoute).
// That is a real robustness gap in the app, but it is outside this
// task's form-validation scope, so the test pins the browser context
// locale to en-US and records the finding here instead of fixing
// unrelated code.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const workDir = path.join(repoRoot, "work", "R59-T042");
const pagePath = "/7-bank-project/solution/index.html";

const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
};

const results = [];
function check(name, actual, expected) {
  const pass = actual === expected;
  results.push({ name, actual, expected, pass });
  console.log(`${pass ? "PASS" : "FAIL"} ${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  return pass;
}

let failures = 0;
let server;
let browser;
const failedRequests = [];
try {
  fs.mkdirSync(workDir, { recursive: true });

  server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "");
    const file = path.resolve(repoRoot, urlPath === "" ? "index.html" : urlPath);
    if (!file.startsWith(repoRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;

  browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "en-US" });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("requestfailed", (req) => failedRequests.push(req.url()));
  page.on("response", (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
  });

  await page.goto(`http://127.0.0.1:${port}${pagePath}`, { waitUntil: "load" });
  await page.waitForSelector("#loginHeading", { timeout: 10000 });
  await page.waitForTimeout(300);

  // Rendered DOM: the anchors named in the task all exist.
  if (!check("#app is visible", await page.isVisible("#app"), true)) failures++;
  if (!check("#login template is mounted", await page.locator("#loginForm").count(), 1)) failures++;
  if (!check("#loginTitle reads Squirrel Banking", (await page.textContent("#loginTitle")).replace(/\s+/g, " ").trim(), "Squirrel Banking")) failures++;
  if (!check("#loginHeading reads Login", (await page.textContent("#loginHeading")).trim(), "Login")) failures++;

  // Failed-asset fixture: the Font Awesome stylesheet is missing
  // locally, so it 404s — but the brand text fallback stays readable.
  const fontAwesomeFailed = failedRequests.some((r) => r.includes("fontawesome"));
  if (!check("missing Font Awesome stylesheet is recorded as failed", fontAwesomeFailed, true)) failures++;
  if (!check("brand text still readable without the icons", (await page.textContent("#loginTitle")).includes("Squirrel"), true)) failures++;

  // Empty submit: the form is invalid, so nothing happens — the user
  // stays on the login page and no error is invented.
  await page.evaluate(() => { document.getElementById("loginForm").requestSubmit(); });
  await page.waitForTimeout(300);
  if (!check("empty login submit is invalid", await page.evaluate(() => !document.getElementById("loginForm").checkValidity()), true)) failures++;
  if (!check("empty login submit stays on the login page", await page.isVisible("#loginHeading"), true)) failures++;

  // Unknown user: a meaningful error, no uncaught error, still login.
  await page.fill("#username", "ghost-user");
  await page.evaluate(() => { document.getElementById("loginForm").requestSubmit(); });
  await page.waitForTimeout(500);
  if (!check("unknown login shows 'Account not found'", (await page.textContent("#loginError")).trim(), "Account not found")) failures++;
  if (!check("unknown login stays on the login page", await page.isVisible("#loginHeading"), true)) failures++;

  // Valid register recovers to the dashboard with the right balance.
  await page.fill("#user", "krishna-test");
  await page.fill("#currency", "INR");
  await page.fill("#description", "Test account");
  await page.fill("#current-balance", "100");
  await page.evaluate(() => { document.getElementById("registerForm").requestSubmit(); });
  await page.waitForSelector("#balance", { timeout: 10000 });
  await page.waitForTimeout(300);
  if (!check("register opens the dashboard", await page.locator("#transactions").count(), 1)) failures++;
  if (!check("dashboard balance shows 100", (await page.textContent("#balance")).includes("100"), true)) failures++;
  // The app writes the account description into #transactions-description
  // (the Transactions heading) — #account-info is never populated by
  // the app, so the description is checked where it actually appears.
  if (!check("dashboard shows the account description", (await page.textContent("#transactions-description")).trim(), "Test account")) failures++;
  await page.screenshot({ path: path.join(workDir, "dashboard.png") });

  // Duplicate register: a meaningful error, still on the login page.
  await page.click("button[aria-label='Logout']");
  await page.waitForSelector("#loginHeading", { timeout: 10000 });
  await page.fill("#user", "krishna-test");
  await page.fill("#currency", "INR");
  await page.fill("#current-balance", "0");
  await page.evaluate(() => { document.getElementById("registerForm").requestSubmit(); });
  await page.waitForTimeout(500);
  if (!check("duplicate register shows 'User already exists'", (await page.textContent("#registerError")).trim(), "User already exists")) failures++;
  if (!check("duplicate register stays on the login page", await page.isVisible("#loginHeading"), true)) failures++;

  // Recovery: the registered user can now log in.
  await page.fill("#username", "krishna-test");
  await page.evaluate(() => { document.getElementById("loginForm").requestSubmit(); });
  await page.waitForSelector("#balance", { timeout: 10000 });
  // The dashboard renders first, then refresh() fills the balance
  // asynchronously — wait for the value, not just the element.
  await page.waitForFunction(() => document.getElementById("balance")?.textContent.includes("100"), null, { timeout: 5000 });
  if (!check("registered user can log in after the error", (await page.textContent("#balance")).includes("100"), true)) failures++;

  if (pageErrors.length > 0) {
    failures++;
    console.log(`FAIL unexpected page errors: ${JSON.stringify(pageErrors)}`);
    results.push({ name: "no unexpected page errors", actual: pageErrors, expected: [], pass: false });
  } else {
    console.log("PASS no unexpected page errors");
    results.push({ name: "no unexpected page errors", actual: [], expected: [], pass: true });
  }
  await context.close();
} catch (err) {
  failures++;
  console.log(`FAIL test error: ${err.message}`);
  results.push({ name: "test completed without error", actual: err.message, expected: "no error", pass: false });
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise((resolve) => server.close(resolve));
}

const report = {
  task: "R59-T042",
  page: pagePath,
  command: "node tests/course/r59-t042.mjs",
  toolVersions: { node: process.version, playwright: "1.49.1" },
  baseline: "On a fresh browser profile login and register failed silently with uncaught TypeError: Cannot read properties of null (reading 'find'), because safeParse returned JSON.parse's null instead of the fallback when the 'accounts' key did not exist yet. Fixed in this branch: safeParse returns the fallback for null/undefined parsed values (7-bank-project/solution/app.js). The missing local Font Awesome stylesheet (404) is the failed-asset fixture; the brand text fallback stays readable.",
  failedRequests,
  checks: results,
  failures,
  passed: failures === 0,
};
fs.writeFileSync(path.join(workDir, "results.json"), JSON.stringify(report, null, 2) + "\n");
fs.writeFileSync(
  path.join(workDir, "README.md"),
  `# R59-T042 evidence\n\nPage: \`7-bank-project/solution/index.html\`\nRun: \`node tests/course/r59-t042.mjs\` from the repository root.\nSetup: \`cd tests && npm install && npx playwright install chromium\`\n\nBaseline: on a fresh profile, login and register failed silently\nwith uncaught TypeError (reading 'find'), because safeParse in\napp.js returned JSON.parse's null instead of the fallback when no\n'accounts' key existed yet. Fix in this branch: safeParse returns\nthe fallback for null/undefined parsed values.\n\nChecks: login page renders with the named anchors; the missing Font\nAwesome stylesheet 404s but the brand text fallback stays readable;\nempty submit stays on login; unknown login shows "Account not\nfound"; valid register opens the dashboard with balance 100;\nduplicate register shows "User already exists"; the registered user\ncan then log in. No uncaught page errors.\n\nKnown issue found while testing (not fixed here — outside this\ntask's form-validation scope): with navigator.language\n"en-US@posix" (headless Chromium under LANG=C), toCurrency throws\n"Incorrect locale information provided" and the dashboard balance\nstays at its template "0". The test pins the browser locale to\nen-US; a follow-up fix would guard the Intl format call in\ntoCurrency. Also note the app writes the account description into\n#transactions-description and never fills #account-info.\n\nResult: ${report.passed ? "PASS" : "FAIL"} — ${results.filter((r) => r.pass).length}/${results.length} checks passed.\nSee results.json and the dashboard screenshot.\n\nScreenshots are not included in this push; rerun the test locally to reproduce them.\n`
);
console.log(report.passed ? "R59-T042: PASS" : "R59-T042: FAIL");
process.exit(report.passed ? 0 : 1);
