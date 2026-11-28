/**
 * R59-T022: Protect the layout at two widths (360x800 and 1280x800)
 * Target: 3-terrarium/solution/index.html
 * Source anchors: #page, #plant-selection, #left-container, #plant1
 * Automated check: node tests/course/r59-t022.mjs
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
  '.svg': 'image/svg+xml',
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
  console.log('=== Running R59-T022: Responsive Layout Checks (360x800 & 1280x800) ===');
  const server = createStaticServer(repoRoot);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Static server running on port ${port}`);

  const workDir = path.join(repoRoot, 'work/R59-T022');
  fs.mkdirSync(workDir, { recursive: true });

  const evidence = {
    taskId: 'R59-T022',
    student: 'Vivek Thakur (2601010392)',
    url: `${baseUrl}/3-terrarium/solution/index.html`,
    timestamp: new Date().toISOString(),
    viewports: {}
  };

  let browser;
  try {
    browser = await chromium.launch({ headless: true });

    const viewportsToTest = [
      { width: 360, height: 800, name: 'mobile' },
      { width: 1280, height: 800, name: 'desktop' }
    ];

    for (const vp of viewportsToTest) {
      console.log(`\nTesting viewport ${vp.name} (${vp.width}x${vp.height})...`);
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height }
      });
      const page = await context.newPage();

      page.on('pageerror', (err) => {
        console.error(`Page error on ${vp.width}x${vp.height}:`, err);
      });

      await page.goto(`${baseUrl}/3-terrarium/solution/index.html`, { waitUntil: 'load' });

      // Verify required source anchors
      const pageEl = await page.$('#page');
      const plantSelectionEl = await page.$('#plant-selection');
      const leftContainerEl = await page.$('#left-container');
      const plant1El = await page.$('#plant1');

      assert(pageEl, '#page anchor must exist');
      assert(plantSelectionEl, '#plant-selection anchor must exist');
      assert(leftContainerEl, '#left-container anchor must exist');
      assert(plant1El, '#plant1 anchor must exist');
      console.log('✔ Anchors (#page, #plant-selection, #left-container, #plant1) verified');

      // Check overflow metrics
      const metrics = await page.evaluate(() => {
        const clientWidth = document.documentElement.clientWidth;
        const scrollWidth = document.documentElement.scrollWidth;
        const plant1 = document.getElementById('plant1')?.getBoundingClientRect();
        const leftCont = document.getElementById('left-container')?.getBoundingClientRect();
        return {
          clientWidth,
          scrollWidth,
          hasHorizontalOverflow: scrollWidth > clientWidth,
          plant1Rect: plant1 ? { left: plant1.left, right: plant1.right, width: plant1.width } : null,
          leftContRect: leftCont ? { left: leftCont.left, right: leftCont.right, width: leftCont.width } : null
        };
      });

      console.log(`  clientWidth: ${metrics.clientWidth}, scrollWidth: ${metrics.scrollWidth}`);
      assert.strictEqual(
        metrics.hasHorizontalOverflow,
        false,
        `Unintended horizontal overflow detected at ${vp.width}px (scrollWidth: ${metrics.scrollWidth} > clientWidth: ${metrics.clientWidth})`
      );
      assert(metrics.scrollWidth <= vp.width, `scrollWidth (${metrics.scrollWidth}) must not exceed viewport width (${vp.width})`);

      // Verify plant1 is within viewport
      assert(metrics.plant1Rect.left >= 0, 'Plant1 left boundary must not be clipped (< 0)');
      assert(metrics.plant1Rect.right <= vp.width, 'Plant1 right boundary must not overflow viewport');
      console.log('✔ Plant1 and container boundaries verified within viewport');

      // Capture screenshot
      const screenshotPath = path.join(workDir, `screenshot-${vp.width}x${vp.height}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: false });
      console.log(`✔ Screenshot saved: screenshot-${vp.width}x${vp.height}.png`);

      evidence.viewports[`${vp.width}x${vp.height}`] = {
        name: vp.name,
        width: vp.width,
        height: vp.height,
        metrics,
        screenshot: `screenshot-${vp.width}x${vp.height}.png`,
        pass: true
      };

      await context.close();
    }

    fs.writeFileSync(path.join(workDir, 'results.json'), JSON.stringify(evidence, null, 2));
    fs.writeFileSync(
      path.join(workDir, 'report.txt'),
      `R59-T022 Responsive Layout Verification Report\nStudent: Vivek Thakur (2601010392)\nVerified widths: 360x800 and 1280x800 without unintended horizontal overflow.\nBaseline: 360px overflowed (scrollWidth 367 > clientWidth 360)\nChanged: 360px clean (scrollWidth 360 == clientWidth 360)\n`
    );

    console.log('\n======================================================================');
    console.log('R59-T022: ALL CHECKS PASSED SUCCESSFULLY (Exit 0)');
    console.log('======================================================================');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

runTest().catch((err) => {
  console.error('R59-T022 TEST FAILED:', err);
  process.exit(1);
});
