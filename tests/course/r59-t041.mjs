// R59-T041 — Protect the layout at two widths: 3-terrarium
//
// Page: 3-terrarium/solution/index.html
// Entry point: serve the repository root over local HTTP and open
//   /3-terrarium/solution/index.html
// Setup: from the repository root, run
//   cd tests && npm install && npx playwright install chromium
//   cd .. && node tests/course/r59-t041.mjs
//
// What the page is: the terrarium lesson's finished page. #page holds
// the nav, header, #plant-selection (two side containers of draggable
// plant images, #left-container and #right-container) and the terrarium
// jar. Plants are dragged with pointer events (script.js, dragElement);
// each drag keeps its own position in a closure and clears
// document.onpointermove / onpointerup when the pointer is released.
//
// Baseline (recorded 30 Nov 2026, Chromium via Playwright 1.49.1):
// at 1280x800 the page is fine — no horizontal overflow. At 360x800
// the seven right-side plants (#plant8-#plant14) stuck out to x=367,
// 7px past the viewport, because `.plant { max-width: 150% }` let them
// outgrow their 15%-wide containers. That is the defect this check
// caught. Fix (in this branch, 3-terrarium/solution/style.css):
// `.plant` max-width 150% -> 100%. At 1280px nothing changes — the
// plants' natural width (156px) is already below the 192px container
// width. At 360px the plants shrink to their holder's width and stay
// inside the viewport. Dragging is unaffected (positions are inline
// styles, not max-width).
//
// Note on external requests: the page links Font Awesome from a CDN.
// This sandbox has no external network, so that stylesheet fails to
// load here (recorded in results.json). The page still works without
// it — nav links and headings are plain text — so failed external
// requests are recorded, not treated as page errors. Only uncaught
// page errors (pageerror events) fail the check.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const workDir = path.join(repoRoot, "work", "R59-T041");
const pagePath = "/3-terrarium/solution/index.html";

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

  for (const width of [1280, 360]) {
    const context = await browser.newContext({ viewport: { width, height: 800 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (err) => pageErrors.push(String(err)));
    page.on("requestfailed", (req) => failedRequests.push(`${width}px: ${req.url()}`));
    page.on("response", (res) => {
      if (res.status() >= 400) failedRequests.push(`${width}px: ${res.status()} ${res.url()}`);
    });

    await page.goto(`http://127.0.0.1:${port}${pagePath}`, { waitUntil: "load" });
    await page.waitForSelector("#plant1", { timeout: 10000 });
    await page.waitForTimeout(500);

    // Rendered DOM: the anchors named in the task all exist.
    if (!check(`${width}px #page exists`, await page.locator("#page").count(), 1)) failures++;
    if (!check(`${width}px #plant-selection exists`, await page.locator("#plant-selection").count(), 1)) failures++;
    if (!check(`${width}px #left-container exists`, await page.locator("#left-container").count(), 1)) failures++;
    if (!check(`${width}px #plant1 exists`, await page.locator("#plant1").count(), 1)) failures++;
    if (!check(`${width}px 14 plants on the page`, await page.locator(".plant").count(), 14)) failures++;
    if (!check(`${width}px #plant1 is visible`, await page.isVisible("#plant1"), true)) failures++;

    // Content order: plant selection comes before the terrarium jar,
    // left container before right container, in the DOM.
    const order = await page.evaluate(() => {
      const html = document.getElementById("page").innerHTML;
      return {
        selectionBeforeJar: html.indexOf("plant-selection") < html.indexOf("terrarium-section"),
        leftBeforeRight: html.indexOf("left-container") < html.indexOf("right-container"),
      };
    });
    if (!check(`${width}px plant selection comes before the jar`, order.selectionBeforeJar, true)) failures++;
    if (!check(`${width}px left container comes before right container`, order.leftBeforeRight, true)) failures++;

    // Layout: no unintended horizontal overflow, nothing sticks out
    // past the viewport edge.
    const layout = await page.evaluate(() => {
      const vw = window.innerWidth;
      const out = [];
      document.querySelectorAll("*").forEach((el) => {
        const b = el.getBoundingClientRect();
        if (b.right > vw + 0.5 || b.left < -0.5) {
          out.push(`${el.tagName.toLowerCase()}#${el.id || ""} right=${Math.round(b.right)}`);
        }
      });
      return { scrollWidth: document.documentElement.scrollWidth, innerWidth: vw, overflowers: out };
    });
    if (!check(`${width}px no horizontal overflow (scrollWidth == innerWidth)`, layout.scrollWidth, layout.innerWidth)) failures++;
    if (!check(`${width}px no element extends past the viewport`, layout.overflowers.length, 0)) failures++;
    if (layout.overflowers.length > 0) console.log(`  overflowers at ${width}px: ${layout.overflowers.join(", ")}`);

    await page.screenshot({ path: path.join(workDir, `baseline-${width}.png`) });

    if (width === 1280) {
      // Nav links sit in a row at desktop width.
      const navDir = await page.evaluate(() => getComputedStyle(document.querySelector("nav ul")).flexDirection);
      if (!check("1280px nav links are in a row", navDir, "row")) failures++;

      // Drag: plant1 follows the pointer, position updates, and the
      // input handlers are cleaned up when the pointer is released.
      const box = await page.locator("#plant1").boundingBox();
      const startX = box.x + box.width / 2;
      const startY = box.y + box.height / 2;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + 60, startY + 40, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(300);
      const drag = await page.evaluate(() => {
        const el = document.getElementById("plant1");
        return {
          left: parseFloat(el.style.left),
          top: parseFloat(el.style.top),
          moveCleared: document.onpointermove === null,
          upCleared: document.onpointerup === null,
        };
      });
      if (!check("drag moves plant1 right (left > 0)", drag.left > 0, true)) failures++;
      if (!check("drag moves plant1 down (top > 0)", drag.top > 0, true)) failures++;
      if (!check("pointermove handler cleared after release", drag.moveCleared, true)) failures++;
      if (!check("pointerup handler cleared after release", drag.upCleared, true)) failures++;
      await page.screenshot({ path: path.join(workDir, "after-drag-1280.png") });
    }

    if (width === 360) {
      // Narrow width: the nav stacks vertically (max-width 700px rule),
      // and the plants stay inside the viewport.
      const navDir = await page.evaluate(() => getComputedStyle(document.querySelector("nav ul")).flexDirection);
      if (!check("360px nav links stack vertically", navDir, "column")) failures++;
      const plant1Box = await page.locator("#plant1").boundingBox();
      if (!check("360px plant1 stays inside the viewport", plant1Box.x >= 0 && plant1Box.x + plant1Box.width <= 360, true)) failures++;
    }

    if (pageErrors.length > 0) {
      failures++;
      console.log(`FAIL unexpected page errors at ${width}px: ${JSON.stringify(pageErrors)}`);
      results.push({ name: `${width}px no unexpected page errors`, actual: pageErrors, expected: [], pass: false });
    } else {
      console.log(`PASS no unexpected page errors at ${width}px`);
      results.push({ name: `${width}px no unexpected page errors`, actual: [], expected: [], pass: true });
    }
    await context.close();
  }
} catch (err) {
  failures++;
  console.log(`FAIL test error: ${err.message}`);
  results.push({ name: "test completed without error", actual: err.message, expected: "no error", pass: false });
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await new Promise((resolve) => server.close(resolve));
}

const report = {
  task: "R59-T041",
  page: pagePath,
  command: "node tests/course/r59-t041.mjs",
  toolVersions: { node: process.version, playwright: "1.49.1" },
  baseline: "At 1280x800 the page was already fine. At 360x800 the seven right-side plants stuck out to x=367 (7px past the viewport) because .plant { max-width: 150% } outgrew the 15%-wide containers. Fixed in this branch: .plant max-width 150% -> 100% in 3-terrarium/solution/style.css; no change at 1280px (plants' natural width 156px is below the 192px container width).",
  failedRequests,
  checks: results,
  failures,
  passed: failures === 0,
};
fs.writeFileSync(path.join(workDir, "results.json"), JSON.stringify(report, null, 2) + "\n");
fs.writeFileSync(
  path.join(workDir, "README.md"),
  `# R59-T041 evidence\n\nPage: \`3-terrarium/solution/index.html\`\nRun: \`node tests/course/r59-t041.mjs\` from the repository root.\nSetup: \`cd tests && npm install && npx playwright install chromium\`\n\nBaseline: at 1280x800 the page was already fine. At 360x800 the\nseven right-side plants stuck out to x=367, 7px past the viewport,\nbecause \`.plant { max-width: 150% }\` let them outgrow their 15%-wide\ncontainers. Fix in this branch: max-width 150% -> 100% in\n3-terrarium/solution/style.css. At 1280px nothing changes (natural\nplant width 156px, container 192px); at 360px the plants stay inside\nthe viewport. Dragging still works: plant1 follows the pointer and\nthe pointer handlers are cleared on release.\n\nNote: the page links Font Awesome from a CDN, which fails to load in\na sandbox with no external network. The page works without it (nav\nlinks and headings are plain text), so failed external requests are\nrecorded in results.json, not treated as page errors.\n\nResult: ${report.passed ? "PASS" : "FAIL"} — ${results.filter((r) => r.pass).length}/${results.length} checks passed.\nSee results.json and the baseline / after-drag screenshots.\n\nScreenshots are not included in this push; rerun the test locally to reproduce them.\n`
);
console.log(report.passed ? "R59-T041: PASS" : "R59-T041: FAIL");
process.exit(report.passed ? 0 : 1);
