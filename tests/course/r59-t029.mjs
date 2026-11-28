/**
 * R59-T029: Exercise empty/error display
 * Lesson: 3-terrarium/2-intro-to-css
 * Page: 3-terrarium/solution/index.html
 * Source anchors: #page, #plant-selection, #left-container, #plant1
 * Scope: terrarium layout, stacking and container boundaries
 * Automated check: node tests/course/r59-t029.mjs
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function createStaticServer(rootDir) {
  return http.createServer((req, res) => {
    const cleanUrl = (req.url || '/').split('?')[0].split('#')[0];
    const resolved = path.resolve(rootDir, '.' + decodeURIComponent(cleanUrl));
    if (!resolved.startsWith(rootDir)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return;
    }
    let filePath = resolved;
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

async function run() {
  if (process.argv.includes('--self-test-fail')) {
    assert.strictEqual(0, 1, 'Deliberate self-test assertion failure');
  }

  const server = createStaticServer(repoRoot);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const pageUrl = `http://127.0.0.1:${port}/3-terrarium/solution/index.html`;

  const workDir = path.join(repoRoot, 'work/R59-T029');
  fs.mkdirSync(workDir, { recursive: true });

  let playwrightPkgVersion = 'unknown';
  try {
    const pwPkgPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.resolve('playwright'))),
      'package.json'
    );
    playwrightPkgVersion = JSON.parse(fs.readFileSync(pwPkgPath, 'utf8')).version;
  } catch {}

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const browserVersion = browser.version();

    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const pageErrors = [];
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    // Stub external Font Awesome CDN stylesheet so tests never depend on external internet
    await page.route('https://cdnjs.cloudflare.com/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/css',
        body: '.fas,.fab{display:inline-block;font-style:normal;}',
      });
    });

    let failPlant1 = true;
    await page.route('**/3-terrarium/solution/images/plant1.png*', async (route) => {
      if (failPlant1) {
        await route.fulfill({
          status: 404,
          contentType: 'text/plain',
          body: 'Simulated missing plant1.png asset',
        });
      } else {
        await route.continue();
      }
    });

    // 1. Navigate with plant1.png failing (404) and verify readable bounded fallback + layout/stacking
    await page.goto(pageUrl, { waitUntil: 'networkidle' });

    const failedAssetState = await page.evaluate(() => {
      const pageEl = document.getElementById('page');
      const selectionEl = document.getElementById('plant-selection');
      const leftContainer = document.getElementById('left-container');
      const plant1 = document.getElementById('plant1');
      const plant2 = document.getElementById('plant2');
      const holder1 = plant1?.closest('.plant-holder');
      const fallback1 = holder1?.querySelector('.plant-fallback');
      const statusBanner = document.getElementById('asset-status');
      const jarWalls = document.querySelector('.jar-walls');

      const leftRect = leftContainer ? leftContainer.getBoundingClientRect() : null;
      const fallbackRect = fallback1 ? fallback1.getBoundingClientRect() : null;
      const fallbackStyle = fallback1 ? window.getComputedStyle(fallback1) : null;
      const jarZ = jarWalls ? Number(window.getComputedStyle(jarWalls).zIndex) : 0;
      const plant2Z = plant2 ? Number(window.getComputedStyle(plant2).zIndex) : 0;
      const fallbackZ = fallbackStyle ? Number(fallbackStyle.zIndex) : 0;

      return {
        hasPage: Boolean(pageEl),
        hasPlantSelection: Boolean(selectionEl),
        hasLeftContainer: Boolean(leftContainer),
        hasPlant1: Boolean(plant1),
        holderHasErrorClass: Boolean(holder1?.classList.contains('has-asset-error')),
        fallbackText: fallback1?.textContent || '',
        statusHidden: statusBanner?.hidden,
        statusText: statusBanner?.textContent || '',
        plant2NaturalWidth: plant2?.naturalWidth || 0,
        jarZIndex: jarZ,
        plant2ZIndex: plant2Z,
        fallbackZIndex: fallbackZ,
        withinLeftContainerHorizontally: Boolean(
          leftRect &&
            fallbackRect &&
            fallbackRect.width > 0 &&
            fallbackRect.height > 0 &&
            fallbackRect.left >= leftRect.left - 1 &&
            fallbackRect.right <= leftRect.right + 1
        ),
      };
    });

    assert.strictEqual(failedAssetState.hasPage, true, '#page anchor must exist');
    assert.strictEqual(failedAssetState.hasPlantSelection, true, '#plant-selection anchor must exist');
    assert.strictEqual(failedAssetState.hasLeftContainer, true, '#left-container anchor must exist');
    assert.strictEqual(failedAssetState.hasPlant1, true, '#plant1 anchor must exist');
    assert.strictEqual(failedAssetState.holderHasErrorClass, true, 'Failed #plant1 holder must carry .has-asset-error');
    assert.match(failedAssetState.fallbackText, /Plant 1 unavailable/i);
    assert.strictEqual(failedAssetState.statusHidden, false, '#asset-status banner must be visible on asset error');
    assert.match(failedAssetState.statusText, /plant1/i);
    assert.ok(failedAssetState.plant2NaturalWidth > 0, 'Other plant images (#plant2) must still load cleanly');
    assert.ok(
      failedAssetState.plant2ZIndex > failedAssetState.jarZIndex &&
        failedAssetState.fallbackZIndex > failedAssetState.jarZIndex,
      'Plants and fallback badges (z-index 2) must stack above .jar-walls (z-index 1)'
    );
    assert.strictEqual(
      failedAssetState.withinLeftContainerHorizontally,
      true,
      'Fallback badge must remain bounded within #left-container horizontally'
    );

    await page.screenshot({ path: path.join(workDir, 'terrarium-asset-fallback.png') });

    // 2. Restore the plant1.png fixture and verify full recovery with zero page errors
    failPlant1 = false;
    await page.evaluate(() => {
      window.retryFailedPlantAssets();
    });
    await page.waitForFunction(() => {
      const p1 = document.getElementById('plant1');
      const holder = p1?.closest('.plant-holder');
      const banner = document.getElementById('asset-status');
      return (
        p1 &&
        p1.complete &&
        p1.naturalWidth > 0 &&
        holder &&
        !holder.classList.contains('has-asset-error') &&
        banner &&
        banner.hidden === true
      );
    });

    const recoveredState = await page.evaluate(() => {
      const p1 = document.getElementById('plant1');
      const holder1 = p1?.closest('.plant-holder');
      const banner = document.getElementById('asset-status');
      const p1Style = p1 ? window.getComputedStyle(p1) : null;
      return {
        plant1NaturalWidth: p1?.naturalWidth || 0,
        plant1Opacity: p1Style?.opacity,
        plant1ZIndex: Number(p1Style?.zIndex || 0),
        fallbackCount: holder1 ? holder1.querySelectorAll('.plant-fallback').length : -1,
        bannerHidden: banner?.hidden,
      };
    });

    assert.ok(recoveredState.plant1NaturalWidth > 0, '#plant1 must recover with non-zero naturalWidth');
    assert.strictEqual(recoveredState.plant1Opacity, '1');
    assert.strictEqual(recoveredState.plant1ZIndex, 2);
    assert.strictEqual(recoveredState.fallbackCount, 0, '.plant-fallback must be removed on recovery');
    assert.strictEqual(recoveredState.bannerHidden, true, '#asset-status must hide after recovery');

    // 3. Exercise empty tray fixture and recovery inside #left-container
    const emptyAndRestoreState = await page.evaluate(() => {
      const left = document.getElementById('left-container');
      const savedHolders = Array.from(left.querySelectorAll('.plant-holder'));
      for (const h of savedHolders) h.remove();
      window.refreshTerrariumState();

      const leftRect = left.getBoundingClientRect();
      const emptyMsg = left.querySelector('.container-empty-message');
      const msgRect = emptyMsg ? emptyMsg.getBoundingClientRect() : null;
      const banner = document.getElementById('asset-status');

      const emptySnapshot = {
        emptyMessageText: emptyMsg?.textContent || '',
        bannerHiddenDuringEmpty: banner?.hidden,
        boundedWithinLeftContainer: Boolean(
          msgRect &&
            msgRect.width > 0 &&
            msgRect.left >= leftRect.left - 1 &&
            msgRect.right <= leftRect.right + 1
        ),
      };

      // Restore all plant holders and verify recovery
      for (const h of savedHolders) left.appendChild(h);
      window.refreshTerrariumState();

      return {
        emptySnapshot,
        restoredHolderCount: left.querySelectorAll('.plant-holder').length,
        emptyMsgRemoved: left.querySelectorAll('.container-empty-message').length === 0,
        bannerHiddenAfterRestore: banner?.hidden,
      };
    });

    assert.match(emptyAndRestoreState.emptySnapshot.emptyMessageText, /No plants available/i);
    assert.strictEqual(emptyAndRestoreState.emptySnapshot.bannerHiddenDuringEmpty, false);
    assert.strictEqual(emptyAndRestoreState.emptySnapshot.boundedWithinLeftContainer, true);
    assert.strictEqual(emptyAndRestoreState.restoredHolderCount, 7);
    assert.strictEqual(emptyAndRestoreState.emptyMsgRemoved, true);
    assert.strictEqual(emptyAndRestoreState.bannerHiddenAfterRestore, true);

    assert.strictEqual(pageErrors.length, 0, `Unexpected page errors: ${pageErrors}`);

    const evidence = {
      taskId: 'R59-T029',
      student: 'Rounak Chhablani (2601010293)',
      issue: 'https://github.com/s-and-ai-ru-2/Web-Dev-For-Beginners/issues/24',
      targetPage: '3-terrarium/solution/index.html',
      sourceAnchors: ['#page', '#plant-selection', '#left-container', '#plant1'],
      toolVersions: {
        node: process.version,
        playwright: playwrightPkgVersion,
        chromium: browserVersion,
        platform: `${process.platform}-${process.arch}`,
      },
      baseline: {
        summary:
          'Before changes, 3-terrarium/solution rendered static <img class="plant" alt="plant"> tags with no error/load handlers, no bounded readable fallback inside #left-container when an image asset 404ed, and no empty-tray message or recovery path.',
      },
      changedBehavior: {
        failedAssetState,
        recoveredState,
        emptyAndRestoreState,
      },
      assertions: [
        { check: 'source_anchors_and_zindex_stacking_verified', pass: true },
        { check: 'missing_plant1_renders_bounded_fallback_and_status', pass: true },
        { check: 'restored_plant1_recovers_cleanly', pass: true },
        { check: 'empty_tray_fixture_renders_and_recovers_within_bounds', pass: true },
        { check: 'zero_uncaught_page_errors', pass: true },
      ],
    };

    fs.writeFileSync(path.join(workDir, 'results.json'), JSON.stringify(evidence, null, 2) + '\n');
    const reportLines = [
      'R59-T029 Browser Verification Report — Terrarium Empty & Failed-Asset Fallback',
      'Student: Rounak Chhablani (2601010293)',
      `Tools: Node ${process.version}, Playwright ${playwrightPkgVersion}, Chromium ${browserVersion}`,
      'Target Page: 3-terrarium/solution/index.html (anchors: #page, #plant-selection, #left-container, #plant1)',
      'Baseline: Missing plant image assets showed only generic broken alt="plant" with no bounded fallback badge, status notice, empty-tray message, or retry recovery.',
      'Changed: Added bounded .plant-fallback badge, #asset-status banner, empty-tray message, and window.retryFailedPlantAssets() recovery preserving z-index stacking and #left-container bounds.',
      'Result: Simulated 404 on plant1.png and empty tray displayed readable bounded fallbacks and recovered cleanly upon restoration with 0 page errors (Exit 0).',
    ];
    fs.writeFileSync(path.join(workDir, 'report.txt'), reportLines.join('\n') + '\n');

    await context.close();
    console.log('R59-T029: ALL CHECKS PASSED (Exit 0)');
  } finally {
    if (browser) {
      await browser.close();
    }
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('R59-T029 CHECK FAILED:', err);
  process.exit(1);
});
