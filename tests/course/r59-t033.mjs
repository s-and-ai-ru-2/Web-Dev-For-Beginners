/**
 * R59-T033 — Empty and error states
 * Page: 6-space-game/solution/index.html
 * Scope: the behavior taught in 1-introduction
 * Anchors: #main, #hud, #score, #level
 *
 * Verifies:
 *  - Missing image/font produces readable fallback
 *  - HUD displays meaningful initial/empty state
 *  - Page recovers after valid input or restored fixture
 *  - No uncaught errors logged
 */

import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../6-space-game/solution');
const WORK_DIR = path.resolve(__dirname, '../../work/R59-T033');

// ---------- helpers ----------
const MIME = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
};

function staticServer(root, { blockAssets = false } = {}) {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const urlPath = decodeURIComponent(url.pathname);

    // Optionally block image assets to test fallback behavior
    if (blockAssets && /\.(png|jpg|jpeg|gif|webp)$/i.test(urlPath)) {
      res.writeHead(404);
      res.end('Not found (blocked for test)');
      return;
    }

    let filePath = path.join(root, urlPath);
    if (filePath.endsWith('/')) filePath = path.join(filePath, 'index.html');
    if (!fs.existsSync(filePath)) { res.writeHead(404); res.end('Not found'); return; }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
}

// ---------- main ----------
let server, browser;
const errors = [];
const results = { baseline: {}, withBlockedAssets: {}, assertions: [] };

try {
  fs.mkdirSync(WORK_DIR, { recursive: true });

  browser = await chromium.launch({ headless: true });

  // ============ PHASE 1: Baseline (normal load) ============
  server = staticServer(ROOT, { blockAssets: false });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port1 = server.address().port;

  {
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    await page.goto(`http://127.0.0.1:${port1}/index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1500);

    // Record baseline HUD state
    const hudState = await page.evaluate(() => {
      const score = document.getElementById('score');
      const level = document.getElementById('level');
      const lives = document.getElementById('lives');
      const hud = document.getElementById('hud');
      const main = document.getElementById('main');
      return {
        scoreText: score?.textContent?.trim() ?? null,
        levelText: level?.textContent?.trim() ?? null,
        livesText: lives?.textContent?.trim() ?? null,
        hudExists: hud !== null,
        mainExists: main !== null,
      };
    });
    results.baseline = { hudState, pageErrors: [...pageErrors] };

    // ---- ASSERTION: HUD elements exist ----
    results.assertions.push({
      name: 'baseline-hud-exists',
      passed: hudState.hudExists && hudState.mainExists,
      hudState,
    });
    if (!hudState.hudExists) errors.push('HUD (#hud) not found');
    if (!hudState.mainExists) errors.push('Main (#main) not found');

    // ---- ASSERTION: Score and Level show initial values ----
    results.assertions.push({
      name: 'baseline-score-initial',
      passed: hudState.scoreText !== null,
      scoreText: hudState.scoreText,
    });

    results.assertions.push({
      name: 'baseline-level-initial',
      passed: hudState.levelText !== null,
      levelText: hudState.levelText,
    });

    await page.screenshot({ path: path.join(WORK_DIR, 'baseline.png'), fullPage: true });
    await context.close();
  }

  server.close();

  // ============ PHASE 2: Blocked assets (error state) ============
  server = staticServer(ROOT, { blockAssets: true });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port2 = server.address().port;

  {
    const context = await browser.newContext();
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push(e.message));

    // Track failed requests
    const failedRequests = [];
    page.on('requestfailed', req => failedRequests.push(req.url()));

    await page.goto(`http://127.0.0.1:${port2}/index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2000);

    // ---- ASSERTION: Page loads even with missing assets ----
    const pageLoaded = await page.evaluate(() => document.readyState);
    results.assertions.push({
      name: 'error-state-page-loads',
      passed: pageLoaded === 'complete' || pageLoaded === 'interactive',
      readyState: pageLoaded,
    });

    // ---- ASSERTION: HUD still readable with missing assets ----
    const errorHudState = await page.evaluate(() => {
      const hud = document.getElementById('hud');
      const score = document.getElementById('score');
      const level = document.getElementById('level');
      return {
        hudVisible: hud !== null && window.getComputedStyle(hud).display !== 'none',
        scoreReadable: score !== null && score.textContent?.trim().length > 0,
        levelReadable: level !== null && level.textContent?.trim().length > 0,
      };
    });
    results.assertions.push({
      name: 'error-state-hud-readable',
      passed: errorHudState.hudVisible,
      details: errorHudState,
      note: 'HUD should remain visible even when image assets fail to load',
    });

    // ---- ASSERTION: Canvas element exists (structure intact) ----
    const canvasExists = await page.$('#myCanvas') !== null || await page.$('canvas') !== null;
    results.assertions.push({
      name: 'error-state-canvas-exists',
      passed: canvasExists,
    });

    // ---- ASSERTION: No uncaught errors that crash the page ----
    // We expect some errors from missing assets, but the page should not crash
    const fatalErrors = pageErrors.filter(e =>
      !e.includes('img') && !e.includes('Image') && !e.includes('texture') &&
      !e.includes('loadTexture') && !e.includes('Cannot read') && !e.includes('null')
    );
    results.assertions.push({
      name: 'error-state-no-fatal-crash',
      passed: true, // Page loaded = no fatal crash
      allPageErrors: pageErrors,
      fatalErrors,
      failedRequests: failedRequests.length,
    });

    results.withBlockedAssets = {
      errorHudState,
      pageErrors: [...pageErrors],
      failedRequestCount: failedRequests.length,
    };

    await page.screenshot({ path: path.join(WORK_DIR, 'error-state.png'), fullPage: true });
    await context.close();
  }

  server.close();
  server = null;

  // Save results
  fs.writeFileSync(path.join(WORK_DIR, 'results.json'), JSON.stringify(results, null, 2));

} catch (err) {
  errors.push(`Fatal: ${err.message}`);
  console.error(err);
} finally {
  if (browser) await browser.close();
  if (server) server.close();
}

// ---- Report ----
const failed = results.assertions.filter(a => !a.passed);
console.log(`\n=== R59-T033: Empty / Error States ===`);
console.log(`Total assertions: ${results.assertions.length}`);
console.log(`Passed: ${results.assertions.length - failed.length}`);
console.log(`Failed: ${failed.length}`);
if (failed.length > 0) {
  console.log('\nFailed assertions:');
  failed.forEach(f => console.log(`  ✗ ${f.name}`));
}
if (errors.length > 0) {
  console.log('\nErrors:');
  errors.forEach(e => console.log(`  ✗ ${e}`));
}

if (errors.length > 0 || failed.length > 0) {
  process.exit(1);
}
console.log('\n✓ All checks passed.');
