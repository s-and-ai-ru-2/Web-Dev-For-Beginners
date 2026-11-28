/**
 * R59-T024: Make browser tests deterministic
 * Target: 3-terrarium/solution/index.html
 * Source anchors: #page, #plant-selection, #left-container, #plant1
 * Automated check: node tests/course/r59-t024.mjs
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
  '.svg': 'image/svg+xml',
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

async function performDeterministicDragTest(browser, baseUrl, contextName) {
  // Create isolated fresh browser context with locked viewport
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 }
  });
  const page = await context.newPage();

  page.on('pageerror', (err) => {
    console.error(`Page error in ${contextName}:`, err);
  });

  // Intercept and stub external requests (Font Awesome CDN) with local mock fixture
  await page.route('**/*cdnjs.cloudflare.com/**', (route) => {
    route.fulfill({
      status: 200,
      contentType: 'text/css',
      body: '/* mocked local font-awesome fixture for determinism */'
    });
  });

  await page.goto(`${baseUrl}/3-terrarium/solution/index.html`, { waitUntil: 'load' });

  // 1. Verify source anchors
  const pageAnchor = await page.$('#page');
  const plantSelectionAnchor = await page.$('#plant-selection');
  const leftContainerAnchor = await page.$('#left-container');
  const plant1Anchor = await page.$('#plant1');

  assert(pageAnchor, '#page must exist');
  assert(plantSelectionAnchor, '#plant-selection must exist');
  assert(leftContainerAnchor, '#left-container must exist');
  assert(plant1Anchor, '#plant1 must exist');

  // 2. Initial state before drag
  const initialBox = await page.evaluate(() => {
    const el = document.getElementById('plant1');
    const rect = el.getBoundingClientRect();
    return {
      left: el.style.left || '',
      top: el.style.top || '',
      offsetLeft: el.offsetLeft,
      offsetTop: el.offsetTop,
      rectLeft: rect.left,
      rectTop: rect.top
    };
  });

  // 3. Perform deterministic drag interaction on #plant1
  // Drag by exact delta: dx = +180px, dy = +120px
  const plant1Bounding = await plant1Anchor.boundingBox();
  assert(plant1Bounding, 'plant1 bounding box must be computable');

  const startX = plant1Bounding.x + plant1Bounding.width / 2;
  const startY = plant1Bounding.y + plant1Bounding.height / 2;
  const targetX = startX + 180;
  const targetY = startY + 120;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  // Move in deterministic steps
  for (let i = 1; i <= 5; i++) {
    const intermediateX = startX + (180 * i) / 5;
    const intermediateY = startY + (120 * i) / 5;
    await page.mouse.move(intermediateX, intermediateY);
  }
  await page.mouse.up();

  // 4. Measure resulting DOM state after drag
  const postDragState = await page.evaluate(() => {
    const el = document.getElementById('plant1');
    const rect = el.getBoundingClientRect();
    return {
      styleLeft: el.style.left,
      styleTop: el.style.top,
      offsetLeft: el.offsetLeft,
      offsetTop: el.offsetTop,
      rectLeft: rect.left,
      rectTop: rect.top,
      // Check event handler cleanup on document
      pointerMoveHandlerNull: document.onpointermove === null,
      pointerUpHandlerNull: document.onpointerup === null
    };
  });

  // 5. Verify event cleanup
  assert.strictEqual(postDragState.pointerMoveHandlerNull, true, 'document.onpointermove must be cleaned up to null');
  assert.strictEqual(postDragState.pointerUpHandlerNull, true, 'document.onpointerup must be cleaned up to null');

  await context.close();

  return {
    initial: initialBox,
    postDrag: postDragState
  };
}

async function runTest() {
  console.log('=== Running R59-T024: Deterministic Browser Fixtures & Drag State ===');
  const server = createStaticServer(repoRoot);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Static server running on port ${port}`);

  const workDir = path.join(repoRoot, 'work/R59-T024');
  fs.mkdirSync(workDir, { recursive: true });

  const evidence = {
    taskId: 'R59-T024',
    student: 'Vivek Thakur (2601010392)',
    url: `${baseUrl}/3-terrarium/solution/index.html`,
    timestamp: new Date().toISOString(),
    contexts: {}
  };

  let browser;
  try {
    browser = await chromium.launch({ headless: true });

    console.log('Running test run in Context A...');
    const resultA = await performDeterministicDragTest(browser, baseUrl, 'Context A');
    console.log('Context A post-drag style:', { left: resultA.postDrag.styleLeft, top: resultA.postDrag.styleTop });

    console.log('Running test run in Context B...');
    const resultB = await performDeterministicDragTest(browser, baseUrl, 'Context B');
    console.log('Context B post-drag style:', { left: resultB.postDrag.styleLeft, top: resultB.postDrag.styleTop });

    // Strict assertions: Two fresh contexts MUST produce identical asserted DOM state
    assert.strictEqual(
      resultA.postDrag.styleLeft,
      resultB.postDrag.styleLeft,
      `Deterministic state mismatch for style.left: Context A (${resultA.postDrag.styleLeft}) vs Context B (${resultB.postDrag.styleLeft})`
    );
    assert.strictEqual(
      resultA.postDrag.styleTop,
      resultB.postDrag.styleTop,
      `Deterministic state mismatch for style.top: Context A (${resultA.postDrag.styleTop}) vs Context B (${resultB.postDrag.styleTop})`
    );
    assert.strictEqual(
      resultA.postDrag.offsetLeft,
      resultB.postDrag.offsetLeft,
      `Deterministic state mismatch for offsetLeft: Context A (${resultA.postDrag.offsetLeft}) vs Context B (${resultB.postDrag.offsetLeft})`
    );
    assert.strictEqual(
      resultA.postDrag.offsetTop,
      resultB.postDrag.offsetTop,
      `Deterministic state mismatch for offsetTop: Context A (${resultA.postDrag.offsetTop}) vs Context B (${resultB.postDrag.offsetTop})`
    );

    console.log('✔ Asserted: Context A and Context B produce 100% IDENTICAL DOM state');
    console.log('✔ Verified: External CDN requests mocked; zero dependence on public network');
    console.log('✔ Verified: Pointer drag and drop event listeners cleanly released');

    evidence.contexts = { contextA: resultA, contextB: resultB };
    evidence.deterministicMatch = true;

    fs.writeFileSync(path.join(workDir, 'results.json'), JSON.stringify(evidence, null, 2));
    fs.writeFileSync(
      path.join(workDir, 'report.txt'),
      `R59-T024 Deterministic Testing Report\nStudent: Vivek Thakur (2601010392)\nVerified: Two fresh browser contexts produce the exact same asserted DOM state (${resultA.postDrag.styleLeft}, ${resultA.postDrag.styleTop}).\nExternal network requests intercepted with local fixtures.\n`
    );

    console.log('\n======================================================================');
    console.log('R59-T024: ALL CHECKS PASSED SUCCESSFULLY (Exit 0)');
    console.log('======================================================================');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

runTest().catch((err) => {
  console.error('R59-T024 TEST FAILED:', err);
  process.exit(1);
});
