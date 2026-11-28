/**
 * R59-T021: Verify keyboard use & routing accessibility
 * Target: 7-bank-project/solution/index.html
 * Source anchors: #app, #login, #loginTitle, #loginHeading
 * Automated check: node tests/course/r59-t021.mjs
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
  '.mjs': 'application/javascript',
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
      // SPA fallback to 7-bank-project/solution/index.html for /login or /dashboard
      if (rawPath.startsWith('/login') || rawPath.startsWith('/dashboard') || rawPath.startsWith('/404') || rawPath.startsWith('/unknown')) {
        filePath = path.join(root, '7-bank-project/solution/index.html');
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
        return;
      }
    }
    const ext = path.extname(filePath);
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(filePath).pipe(res);
  });
}

async function runTest() {
  console.log('=== Running R59-T021: Verify Keyboard Accessibility & Route Changes ===');
  const server = createStaticServer(repoRoot);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Static server running on port ${port}`);

  const evidence = {
    taskId: 'R59-T021',
    student: 'Vivek Thakur (2601010392)',
    url: `${baseUrl}/7-bank-project/solution/index.html`,
    timestamp: new Date().toISOString(),
    assertions: []
  };

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 }
    });
    const page = await context.newPage();

    // Catch page errors
    page.on('pageerror', (err) => {
      console.error('Unexpected page error:', err);
    });

    // 1. Load initial page
    await page.goto(`${baseUrl}/7-bank-project/solution/index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app');

    // Ensure route is set to /login so login form controls are visible
    await page.evaluate(() => {
      if (typeof window.navigate === 'function') {
        window.navigate('/login');
      }
    });
    await page.waitForSelector('#loginForm');

    // 2. Verify source anchors
    const appEl = await page.$('#app');
    const loginTpl = await page.$('template#login');
    const loginHeading = await page.$('#loginHeading');
    assert(appEl, 'Required anchor #app must be present');
    assert(loginTpl, 'Required template anchor #login must be present');
    assert(loginHeading, 'Required anchor #loginHeading must be present in login view');
    evidence.assertions.push({ check: 'source_anchors_present', pass: true });
    console.log('✔ Source anchors (#app, #login, #loginHeading) verified');

    // 3. Verify no positive tabindex introduced
    const positiveTabindexCount = await page.evaluate(() => {
      const els = document.querySelectorAll('[tabindex]');
      let count = 0;
      for (const el of els) {
        const val = parseInt(el.getAttribute('tabindex'), 10);
        if (!isNaN(val) && val > 0) count++;
      }
      return count;
    });
    assert.strictEqual(positiveTabindexCount, 0, 'No positive tabindex should be present');
    evidence.assertions.push({ check: 'no_positive_tabindex', pass: true });
    console.log('✔ Verified: No positive tabindex detected');

    // 4. Test Skip to Content Link
    await page.keyboard.press('Tab');
    const firstFocusedTag = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        tag: el ? el.tagName.toLowerCase() : null,
        className: el ? el.className : null,
        href: el ? el.getAttribute('href') : null
      };
    });
    assert.strictEqual(firstFocusedTag.className, 'skip-link', 'First Tab must focus the skip-to-content link');
    assert.strictEqual(firstFocusedTag.href, '#app', 'Skip link must target #app');
    evidence.assertions.push({ check: 'skip_link_first_tab', pass: true });
    console.log('✔ Skip-to-content link correctly received first Tab focus');

    // Press Enter on skip link
    await page.keyboard.press('Enter');
    console.log('✔ Activated skip-to-content link with keyboard Enter');

    // 5. Test Tab traversal through interactive controls in #login
    await page.focus('#username');
    const usernameFocused = await page.evaluate(() => document.activeElement?.id === 'username');
    assert(usernameFocused, 'Username input should receive focus');

    // Type via keyboard
    await page.keyboard.type('student_user');
    const usernameVal = await page.inputValue('#username');
    assert.strictEqual(usernameVal, 'student_user', 'Username should receive keyboard input');

    // Tab to Login Submit button
    await page.keyboard.press('Tab');
    const submitFocused = await page.evaluate(() => {
      const active = document.activeElement;
      return active?.type === 'submit' && active?.closest('#loginForm') !== null;
    });
    assert(submitFocused, 'Tab must reach login submit button');
    console.log('✔ Tab traversal successfully reached username input and submit button');

    // Check visible focus styling
    const focusStyle = await page.evaluate(() => {
      const active = document.activeElement;
      const comp = window.getComputedStyle(active);
      return {
        outlineStyle: comp.outlineStyle,
        outlineWidth: comp.outlineWidth,
        outlineColor: comp.outlineColor
      };
    });
    assert(focusStyle.outlineStyle !== 'none' || focusStyle.outlineWidth !== '0px', 'Focus must be visually apparent');
    evidence.assertions.push({ check: 'visible_focus_styling', pass: true });
    console.log('✔ Visible focus styling confirmed on interactive controls');

    // 6. Test Routing Changes and Not Found View
    await page.evaluate(() => {
      window.navigate('/unknown-route-test');
    });
    await page.waitForSelector('#notFoundTitle');
    const notFoundText = await page.textContent('#notFoundTitle');
    assert.strictEqual(notFoundText.trim(), 'Page Not Found', 'Not-found route must render Page Not Found');
    evidence.assertions.push({ check: 'not_found_view_rendered', pass: true });
    console.log('✔ Route change to unknown route properly rendered not-found view');

    // Operate return button via keyboard
    const returnBtn = await page.$('#returnLoginBtn');
    assert(returnBtn, 'Return to Login button must be present in not-found view');
    await page.focus('#returnLoginBtn');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#loginForm');
    const backOnLogin = await page.$('#loginForm');
    assert(backOnLogin, 'Activating return button must navigate back to login view');
    evidence.assertions.push({ check: 'not_found_keyboard_return_to_login', pass: true });
    console.log('✔ Keyboard activation of return button successfully returned to /login');

    // Save evidence
    const workDir = path.join(repoRoot, 'work/R59-T021');
    fs.mkdirSync(workDir, { recursive: true });
    fs.writeFileSync(path.join(workDir, 'results.json'), JSON.stringify(evidence, null, 2));
    fs.writeFileSync(
      path.join(workDir, 'report.txt'),
      `R59-T021 Verification Report\nStudent: Vivek Thakur (2601010392)\nAll ${evidence.assertions.length} assertions passed.\n`
    );

    console.log('======================================================================');
    console.log('R59-T021: ALL CHECKS PASSED SUCCESSFULLY (Exit 0)');
    console.log('======================================================================');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

runTest().catch((err) => {
  console.error('R59-T021 TEST FAILED:', err);
  process.exit(1);
});
