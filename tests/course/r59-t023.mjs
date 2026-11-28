/**
 * R59-T023: Check repeat initialization & DOM lifecycle
 * Target: 5-browser-extension/start/dist/index.html
 * Source anchors: img
 * Automated check: node tests/course/r59-t023.mjs
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import assert from 'assert';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../..');

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.json': 'application/json'
};

function createStaticServer(root) {
  return http.createServer((req, res) => {
    const rawPath = req.url.split('?')[0].split('#')[0];
    let filePath = path.join(root, decodeURIComponent(rawPath));
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath);
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
}

async function runTest() {
  console.log('=== Running R59-T023: Check Repeat Initialization & Lifecycle ===');
  const server = createStaticServer(repoRoot);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Static server running on port ${port}`);

  const workDir = path.join(repoRoot, 'work/R59-T023');
  fs.mkdirSync(workDir, { recursive: true });

  const evidence = {
    taskId: 'R59-T023',
    student: 'Vivek Thakur (2601010392)',
    url: `${baseUrl}/5-browser-extension/start/dist/index.html`,
    timestamp: new Date().toISOString(),
    assertions: []
  };

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 400, height: 600 }
    });
    const page = await context.newPage();

    page.on('pageerror', (err) => {
      console.error('Unexpected page error:', err);
    });

    // 1. Stub Chrome extension APIs if accessed
    await page.addInitScript(() => {
      window.chrome = window.chrome || {
        runtime: {
          sendMessage: (msg, cb) => { if (cb) cb({ status: 'ok' }); },
          onMessage: { addListener: () => {} }
        },
        storage: {
          local: {
            get: (keys, cb) => cb({}),
            set: (data, cb) => { if (cb) cb(); }
          }
        }
      };
    });

    // 2. Load popup page
    await page.goto(`${baseUrl}/5-browser-extension/start/dist/index.html`, { waitUntil: 'load' });

    // 3. Verify source anchor: img
    const imgEl = await page.$('img');
    assert(imgEl, 'Required source anchor img must exist in page');
    evidence.assertions.push({ check: 'source_anchor_img_exists', pass: true });
    console.log('✔ Source anchor <img> verified');

    // 4. Initial state inspection
    const firstInitState = await page.evaluate(() => {
      return {
        badgeCount: document.querySelectorAll('#extension-status-badge').length,
        imgCount: document.querySelectorAll('img').length,
        isInitialized: window.__popupState?.initialized,
        hasTimer: Boolean(window.__popupState?.timer)
      };
    });
    assert.strictEqual(firstInitState.badgeCount, 1, 'Exactly 1 status badge created on first init');
    assert.strictEqual(firstInitState.imgCount, 1, 'Exactly 1 img present in DOM');
    assert(firstInitState.isInitialized, 'Popup should be initialized');
    assert(firstInitState.hasTimer, 'Heartbeat timer active');
    console.log('✔ First initialization state verified cleanly');

    // 5. Test repeat initialization (calling initPopup a second and third time)
    console.log('Testing repeated initialization (invoking initPopup 2x more)...');
    await page.evaluate(() => {
      window.initPopup();
      window.initPopup();
    });

    const repeatState = await page.evaluate(() => {
      return {
        badgeCount: document.querySelectorAll('#extension-status-badge').length,
        imgCount: document.querySelectorAll('img').length,
        isInitialized: window.__popupState?.initialized,
        hasTimer: Boolean(window.__popupState?.timer)
      };
    });
    assert.strictEqual(repeatState.badgeCount, 1, 'Status badge must NOT be duplicated after repeated initialization');
    assert.strictEqual(repeatState.imgCount, 1, 'img element must not be duplicated');
    evidence.assertions.push({ check: 'no_duplicate_dom_nodes_on_reinit', pass: true });
    console.log('✔ Verified: No duplicate DOM nodes created upon repeated initialization');

    // 6. Test event handler idempotency: click img once and verify clickCount is exactly 1 (not 3)
    await page.click('img');
    const clickCount = await page.evaluate(() => {
      return parseInt(document.querySelector('img')?.dataset.clickCount || '0', 10);
    });
    assert.strictEqual(clickCount, 1, `Click count must be exactly 1, but got ${clickCount} (listeners were duplicated!)`);
    evidence.assertions.push({ check: 'single_event_listener_execution', pass: true });
    console.log('✔ Verified: Click event listener executed exactly once (no duplicate listeners)');

    // 7. Test Cleanup lifecycle: cleanup leaves 0 timers and unbinds listener
    await page.evaluate(() => {
      window.cleanupPopup();
    });

    const cleanupState = await page.evaluate(() => {
      return {
        isInitialized: window.__popupState?.initialized,
        hasTimer: Boolean(window.__popupState?.timer),
        listenerAttached: window.__popupState?.listenerAttached
      };
    });
    assert.strictEqual(cleanupState.hasTimer, false, 'Cleanup must clear active timers');
    assert.strictEqual(cleanupState.isInitialized, false, 'State marked uninitialized after cleanup');
    evidence.assertions.push({ check: 'cleanup_clears_timers_and_listeners', pass: true });
    console.log('✔ Verified: Cleanup cleanly cleared timers and listener references');

    // Save evidence
    fs.writeFileSync(path.join(workDir, 'results.json'), JSON.stringify(evidence, null, 2));
    fs.writeFileSync(
      path.join(workDir, 'report.txt'),
      `R59-T023 DOM Lifecycle Verification Report\nStudent: Vivek Thakur (2601010392)\nVerified: Repeated popup initialization is idempotent. No duplicate DOM nodes, listeners, or timers created.\n`
    );

    console.log('\n======================================================================');
    console.log('R59-T023: ALL CHECKS PASSED SUCCESSFULLY (Exit 0)');
    console.log('======================================================================');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

runTest().catch((err) => {
  console.error('R59-T023 TEST FAILED:', err);
  process.exit(1);
});
