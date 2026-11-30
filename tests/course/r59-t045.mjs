// R59-T045 — Handle an unsupported browser feature: 7-bank-project
//
// Page: 7-bank-project/solution/index.html
// Entry point: serve the repository root over local HTTP and open
//   /7-bank-project/solution/index.html
// Setup: from the repository root, run
//   cd tests && npm install && npx playwright install chromium
//   cd .. && node tests/course/r59-t045.mjs
//
// The feature demonstrated by this page: persisted account/session
// state in localStorage. The app saves the active account under
// "savedAccount" and all accounts under "accounts"; on load it
// restores the saved account straight to the dashboard, and logout
// clears the saved account (the reset behaviour).
//
// Feature-present path: register, add a transaction, reload — the
// dashboard comes back with the same user, balance and transactions,
// without logging in again.
// Feature-absent path: with no saved account (fresh profile, or
// after logout) the app shows the login form instead of a broken
// dashboard. A second absent path is stubbed: crypto.randomUUID,
// which the app uses for transaction ids, is removed before load —
// the app falls back to "tx-..." ids and still works.
//
// Baseline (recorded 30 Nov 2026, Chromium via Playwright 1.49.1):
// on a fresh profile nothing above worked — login and register
// failed silently with uncaught TypeError (reading 'find'), because
// safeParse in app.js returned JSON.parse's null instead of the
// fallback when no 'accounts' key existed yet. The same one-line
// fix as R59-T042 is included in this branch (safeParse returns the
// fallback for null/undefined parsed values); without it, no
// persisted state can exist at all.
//
// Locale note (same as R59-T042): this sandbox's headless Chromium
// reports navigator.language as "en-US@posix", and Intl.NumberFormat
// throws for it, so the dashboard balance stays at its template "0".
// The test pins the browser context locale to en-US and records the
// finding here instead of fixing unrelated code.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const workDir = path.join(repoRoot, "work", "R59-T045");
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

function startServer() {
  // The bank app routes with real root-relative paths (/login,
  // /dashboard) via history.pushState. A reload at /dashboard still
  // does not work even with this fallback: the app's relative script
  // paths (app.js, styles.css) resolve to /app.js and 404, so the
  // app never starts. The fallback is kept so route URLs at least
  // return the app shell; restore is tested by re-opening the app
  // at its real entry point (see below).
  const bankIndex = path.join(repoRoot, "7-bank-project", "solution", "index.html");
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "");
    let file = path.resolve(repoRoot, urlPath === "" ? "index.html" : urlPath);
    if ((!file.startsWith(repoRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) && path.extname(urlPath) === "") {
      file = bankIndex;
    }
    if (!file.startsWith(repoRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": mime[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

async function register(page, user, currency, balance) {
  await page.fill("#user", user);
  await page.fill("#currency", currency);
  await page.fill("#current-balance", String(balance));
  await page.evaluate(() => { document.getElementById("registerForm").requestSubmit(); });
  await page.waitForSelector("#balance", { timeout: 10000 });
  await page.waitForFunction(
    (expected) => document.getElementById("balance")?.textContent.includes(expected),
    String(balance),
    { timeout: 5000 }
  );
}

async function balanceText(page) {
  return page.textContent("#balance");
}

let failures = 0;
let server;
let browser;
const failedRequests = [];
try {
  fs.mkdirSync(workDir, { recursive: true });
  server = await startServer();
  const port = server.address().port;

  browser = await chromium.launch();

  // --- Feature-present path: register, transact, reload restores. ---
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "en-US" });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  page.on("response", (res) => {
    if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
  });

  await page.goto(`http://127.0.0.1:${port}${pagePath}`, { waitUntil: "load" });
  await page.waitForSelector("#loginHeading", { timeout: 10000 });

  // Feature-absent (no saved account yet): the login form is shown,
  // explicitly, instead of a broken dashboard.
  if (!check("fresh profile shows the login form, not a dashboard", await page.isVisible("#loginHeading"), true)) failures++;
  if (!check("fresh profile has no saved account", await page.evaluate(() => localStorage.getItem("savedAccount")), null)) failures++;
  if (!check("#loginTitle reads Squirrel Banking", (await page.textContent("#loginTitle")).replace(/\s+/g, " ").trim(), "Squirrel Banking")) failures++;

  await register(page, "krishna-state", "INR", 250);
  if (!check("register opens the dashboard with balance 250", (await balanceText(page)).includes("250"), true)) failures++;

  // Add a transaction: balance and the transaction list update.
  await page.click("button[onclick='addTransaction()']");
  await page.waitForSelector("#transactionDialog.show", { timeout: 5000 });
  await page.fill("#object", "Books");
  await page.fill("#amount", "-25");
  await page.evaluate(() => { document.getElementById("transactionForm").requestSubmit(); });
  await page.waitForFunction(
    () => document.getElementById("balance")?.textContent.includes("225"),
    null,
    { timeout: 5000 }
  );
  if (!check("debit updates the balance to 225", (await balanceText(page)).includes("225"), true)) failures++;
  if (!check("transaction row for Books is listed", (await page.textContent("#transactions")).includes("Books"), true)) failures++;
  await page.screenshot({ path: path.join(workDir, "dashboard.png") });

  // Reload: the saved session restores the dashboard by itself.
  // Note: the app cannot be reloaded at its own route — after
  // pushState the URL is /dashboard, and the app's relative script
  // paths (app.js, styles.css) then resolve to /app.js and 404, so
  // the app never starts. Restore is therefore tested by re-opening
  // the app at its real entry point, which runs the same init() /
  // savedAccount restore path with the same localStorage. The
  // /dashboard reload limitation is recorded here as a finding.
  await page.goto(`http://127.0.0.1:${port}${pagePath}`, { waitUntil: "load" });
  await page.waitForSelector("#balance", { timeout: 10000 });
  await page.waitForFunction(() => document.getElementById("balance")?.textContent.includes("225"), null, { timeout: 5000 });
  if (!check("re-open restores the dashboard without logging in", await page.locator("#loginHeading").count(), 0)) failures++;
  if (!check("re-opened balance is still 225", (await balanceText(page)).includes("225"), true)) failures++;
  if (!check("re-opened transactions still list Books", (await page.textContent("#transactions")).includes("Books"), true)) failures++;
  if (!check("saved account is the registered user", await page.evaluate(() => JSON.parse(localStorage.getItem("savedAccount")).user), "krishna-state")) failures++;
  await page.screenshot({ path: path.join(workDir, "after-reload.png") });

  // Reset behaviour: logout clears the saved account; a reload after
  // logout shows the login form again, while the account itself
  // survives and can log in again.
  await page.click("button[aria-label='Logout']");
  await page.waitForSelector("#loginHeading", { timeout: 10000 });
  if (!check("logout shows the login form", await page.isVisible("#loginHeading"), true)) failures++;
  if (!check("logout clears the saved account", await page.evaluate(() => JSON.parse(localStorage.getItem("savedAccount"))), null)) failures++;
  await page.goto(`http://127.0.0.1:${port}${pagePath}`, { waitUntil: "load" });
  await page.waitForSelector("#loginHeading", { timeout: 10000 });
  if (!check("re-open after logout still shows login (no restore)", await page.isVisible("#loginHeading"), true)) failures++;
  await page.fill("#username", "krishna-state");
  await page.evaluate(() => { document.getElementById("loginForm").requestSubmit(); });
  await page.waitForSelector("#balance", { timeout: 10000 });
  await page.waitForFunction(() => document.getElementById("balance")?.textContent.includes("225"), null, { timeout: 5000 });
  if (!check("login after logout restores balance 225", (await balanceText(page)).includes("225"), true)) failures++;

  if (pageErrors.length > 0) {
    failures++;
    console.log(`FAIL unexpected page errors: ${JSON.stringify(pageErrors)}`);
    results.push({ name: "no unexpected page errors (supported path)", actual: pageErrors, expected: [], pass: false });
  } else {
    console.log("PASS no unexpected page errors (supported path)");
    results.push({ name: "no unexpected page errors (supported path)", actual: [], expected: [], pass: true });
  }
  await context.close();

  // --- Feature-absent path, stubbed: crypto.randomUUID removed. ---
  const stubContext = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "en-US" });
  await stubContext.addInitScript(() => {
    try {
      Object.defineProperty(window.crypto, "randomUUID", { value: undefined, configurable: true });
    } catch (e) {
      window.__randomUUIDStubFailed = String(e);
    }
  });
  const stubPage = await stubContext.newPage();
  const stubErrors = [];
  stubPage.on("pageerror", (err) => stubErrors.push(String(err)));
  await stubPage.goto(`http://127.0.0.1:${port}${pagePath}`, { waitUntil: "load" });
  await stubPage.waitForSelector("#loginHeading", { timeout: 10000 });
  if (!check("randomUUID is stubbed away before load", await stubPage.evaluate(() => typeof crypto.randomUUID), "undefined")) failures++;
  await register(stubPage, "krishna-nouuid", "INR", 50);
  await stubPage.click("button[onclick='addTransaction()']");
  await stubPage.waitForSelector("#transactionDialog.show", { timeout: 5000 });
  await stubPage.fill("#object", "Pen");
  await stubPage.fill("#amount", "10");
  await stubPage.evaluate(() => { document.getElementById("transactionForm").requestSubmit(); });
  await stubPage.waitForFunction(() => document.getElementById("balance")?.textContent.includes("60"), null, { timeout: 5000 });
  const txId = await stubPage.evaluate(() => JSON.parse(localStorage.getItem("accounts")).find((a) => a.user === "krishna-nouuid").transactions[0].id);
  if (!check("transaction id falls back to tx-... without randomUUID", txId.startsWith("tx-"), true)) failures++;
  if (!check("balance still updates to 60 without randomUUID", (await balanceText(stubPage)).includes("60"), true)) failures++;
  if (stubErrors.length > 0) {
    failures++;
    console.log(`FAIL unexpected page errors (stubbed path): ${JSON.stringify(stubErrors)}`);
    results.push({ name: "no unexpected page errors (stubbed path)", actual: stubErrors, expected: [], pass: false });
  } else {
    console.log("PASS no unexpected page errors (stubbed path)");
    results.push({ name: "no unexpected page errors (stubbed path)", actual: [], expected: [], pass: true });
  }
  await stubContext.close();
} catch (err) {
  failures++;
  console.log(`FAIL test error: ${err.message}`);
  results.push({ name: "test completed without error", actual: err.message, expected: "no error", pass: false });
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise((resolve) => server.close(resolve));
}

const report = {
  task: "R59-T045",
  page: pagePath,
  command: "node tests/course/r59-t045.mjs",
  toolVersions: { node: process.version, playwright: "1.49.1" },
  baseline: "On a fresh profile login and register failed silently (uncaught TypeError reading 'find'), because safeParse returned JSON.parse's null instead of the fallback. Same one-line fix as R59-T042 is included in this branch. The feature tested is localStorage persistence (savedAccount/accounts): re-opening the app restores the dashboard, logout clears the saved account and re-opening shows login again. crypto.randomUUID stubbed away falls back to tx-... ids. Finding: the app is not reloadable at its own routes — at /dashboard its relative script paths (app.js) resolve to /app.js and 404, so restore is tested by re-opening the entry point.",
  failedRequests,
  checks: results,
  failures,
  passed: failures === 0,
};
fs.writeFileSync(path.join(workDir, "results.json"), JSON.stringify(report, null, 2) + "\n");
fs.writeFileSync(
  path.join(workDir, "README.md"),
  `# R59-T045 evidence\n\nPage: \`7-bank-project/solution/index.html\`\nRun: \`node tests/course/r59-t045.mjs\` from the repository root.\nSetup: \`cd tests && npm install && npx playwright install chromium\`\n\nFeature: persisted account/session state in localStorage\n(savedAccount/accounts). Feature-present: register with balance\n250, add a -25 transaction (balance 225), re-open the app — the\ndashboard restores itself with the same balance and transactions.\nReset: logout clears the saved account and re-opening shows the\nlogin form again; logging in again restores balance 225.\nFeature-absent: a fresh profile shows the login form, and with\ncrypto.randomUUID stubbed away the app falls back to "tx-..."\ntransaction ids and still works.\n\nNote: restore is tested by re-opening the entry point, not by\nreloading at /dashboard — the app's relative script paths break\nthere (app.js resolves to /app.js and 404s), so a plain static\nserver cannot reload the app at its own routes. That routing\nlimitation is recorded here as a finding, not hidden.\n\nBaseline: on a fresh profile the app was broken (uncaught\nTypeError in safeParse); the same one-line fix as R59-T042 is\nincluded here. Locale note: the test pins the browser locale to\nen-US — see the test header for the en-US@posix finding.\n\nResult: ${report.passed ? "PASS" : "FAIL"} — ${results.filter((r) => r.pass).length}/${results.length} checks passed.\nSee results.json and the dashboard / after-reload screenshots.\n\nScreenshots are not included in this push; rerun the test locally to reproduce them.\n`
);
console.log(report.passed ? "R59-T045: PASS" : "R59-T045: FAIL");
process.exit(report.passed ? 0 : 1);
