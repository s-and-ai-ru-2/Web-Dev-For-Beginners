/**
 * R59-T026: Handle an unsupported browser feature
 * Lesson: 5-browser-extension/2-forms-browsers-local-storage
 * Page: 5-browser-extension/start/dist/index.html
 * Source anchors: img
 * Automated check: node tests/course/r59-t026.mjs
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
  '.json': 'application/json; charset=utf-8',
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
    assert.strictEqual(true, false, 'Deliberate self-test assertion failure');
  }

  const server = createStaticServer(repoRoot);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const pageUrl = `http://127.0.0.1:${port}/5-browser-extension/start/dist/index.html`;

  const workDir = path.join(repoRoot, 'work/R59-T026');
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

    const evidence = {
      taskId: 'R59-T026',
      student: 'Rounak Chhablani (2601010293)',
      issue: 'https://github.com/s-and-ai-ru-2/Web-Dev-For-Beginners/issues/21',
      targetPage: '5-browser-extension/start/dist/index.html',
      sourceAnchors: ['img'],
      featureTested: 'window.localStorage (Web Storage API) & window.fetch',
      toolVersions: {
        node: process.version,
        playwright: playwrightPkgVersion,
        chromium: browserVersion,
        platform: `${process.platform}-${process.arch}`,
      },
      baseline: {
        summary:
          'Before changes, 5-browser-extension/start/dist/index.html rendered only the hero <img> and <h1> with placeholder comments (<!--form area-->, <!--result area-->) and a 0-byte main.js; there were no form inputs, submit validation, or fallback handling when localStorage/fetch was absent.',
      },
      changedBehavior: {},
      assertions: [],
    };

    // -------------------------------------------------------------------------
    // Context 1: Feature-Present Path (localStorage + stubbed CO2 API fetch)
    // -------------------------------------------------------------------------
    const supportedContext = await browser.newContext({
      viewport: { width: 420, height: 680 },
    });
    const supportedErrors = [];
    const page1 = await supportedContext.newPage();
    page1.on('pageerror', (err) => supportedErrors.push(String(err)));

    await page1.addInitScript(() => {
      window.__iconMessages = [];
      window.chrome = {
        runtime: {
          sendMessage: (msg) => {
            window.__iconMessages.push(msg);
          },
        },
      };
    });

    // Stub external CO2 Signal API so regression requires no external network/credentials
    await page1.route('https://api.co2signal.com/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            carbonIntensity: 142.4,
            fossilFuelPercentage: 38.75,
          },
        }),
      });
    });

    await page1.goto(pageUrl, { waitUntil: 'networkidle' });

    // 1. Source anchor `img` check + computed layout
    const anchorInfo = await page1.evaluate(() => {
      const img = document.querySelector('img');
      if (!img) return null;
      const rect = img.getBoundingClientRect();
      const style = window.getComputedStyle(img);
      return {
        alt: img.getAttribute('alt'),
        src: img.getAttribute('src'),
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        width: rect.width,
        height: rect.height,
        display: style.display,
      };
    });
    assert.ok(anchorInfo, 'Source anchor <img> must exist');
    assert.strictEqual(anchorInfo.alt, 'plants and people');
    assert.ok(anchorInfo.complete && anchorInfo.naturalWidth > 0, 'Hero <img> must load cleanly');
    assert.ok(anchorInfo.width > 0 && anchorInfo.height > 0, 'Hero <img> must have non-zero rendered layout');
    evidence.assertions.push({ check: 'source_anchor_img_rendered', pass: true, details: anchorInfo });

    // 2. Verify initial supported form state
    const initialSupportedState = await page1.evaluate(() => {
      const fallback = document.getElementById('feature-fallback');
      const form = document.querySelector('.form-data');
      const region = document.querySelector('.region-name');
      const api = document.querySelector('.api-key');
      const btn = document.querySelector('.search-btn');
      return {
        featureSupportedAttr: form?.dataset.featureSupported,
        fallbackHidden: fallback?.hidden,
        fallbackDisplay: fallback ? window.getComputedStyle(fallback).display : null,
        regionDisabled: region?.disabled,
        apiDisabled: api?.disabled,
        submitDisabled: btn?.disabled,
      };
    });
    assert.strictEqual(initialSupportedState.featureSupportedAttr, 'true');
    assert.strictEqual(initialSupportedState.fallbackHidden, true);
    assert.strictEqual(initialSupportedState.fallbackDisplay, 'none');
    assert.strictEqual(initialSupportedState.regionDisabled, false);
    assert.strictEqual(initialSupportedState.apiDisabled, false);
    assert.strictEqual(initialSupportedState.submitDisabled, false);
    evidence.assertions.push({ check: 'supported_initial_controls_enabled', pass: true });

    // 3. Submit validation check (blank/invalid input rejected without storing or navigating)
    await page1.fill('.region-name', '   ');
    await page1.fill('.api-key', '');
    await page1.click('.search-btn');

    const invalidSubmitState = await page1.evaluate(() => ({
      errorText: document.querySelector('.errors')?.textContent || '',
      storedRegion: window.localStorage.getItem('regionName'),
      regionInvalidClass: document.querySelector('.region-name')?.classList.contains('input-invalid'),
    }));
    assert.match(invalidSubmitState.errorText, /valid region code/i);
    assert.strictEqual(invalidSubmitState.storedRegion, null);
    assert.strictEqual(invalidSubmitState.regionInvalidClass, true);
    evidence.assertions.push({ check: 'submit_validation_rejects_invalid_fields', pass: true });

    // 4. Valid credential submission stores in localStorage and renders stubbed API result
    await page1.fill('.region-name', 'in');
    await page1.fill('.api-key', 'stubbed-test-token-001');
    await page1.click('.search-btn');
    await page1.waitForSelector('.result-container:not([hidden])');

    const validSubmitState = await page1.evaluate(() => {
      const resultsEl = document.querySelector('.result-container');
      return {
        storedRegion: window.localStorage.getItem('regionName'),
        storedApiKeyPresent: Boolean(window.localStorage.getItem('apiKey')),
        renderedRegion: document.querySelector('.my-region')?.textContent,
        renderedUsage: document.querySelector('.carbon-usage')?.textContent,
        renderedFossil: document.querySelector('.fossil-fuel')?.textContent,
        resultsDisplay: resultsEl ? window.getComputedStyle(resultsEl).display : null,
        formHidden: document.querySelector('.form-data')?.hidden,
        iconMessageCount: (window.__iconMessages || []).length,
      };
    });
    assert.strictEqual(validSubmitState.storedRegion, 'IN');
    assert.strictEqual(validSubmitState.storedApiKeyPresent, true);
    assert.strictEqual(validSubmitState.renderedRegion, 'IN');
    assert.match(validSubmitState.renderedUsage || '', /^142 grams/);
    assert.match(validSubmitState.renderedFossil || '', /^38\.75%/);
    assert.strictEqual(validSubmitState.resultsDisplay, 'block');
    assert.strictEqual(validSubmitState.formHidden, true);
    assert.strictEqual(validSubmitState.iconMessageCount, 1);
    assert.strictEqual(supportedErrors.length, 0, `Unexpected page errors in supported path: ${supportedErrors}`);
    evidence.assertions.push({ check: 'supported_form_submission_and_storage_work', pass: true });
    evidence.changedBehavior.featurePresent = validSubmitState;

    await supportedContext.close();

    // -------------------------------------------------------------------------
    // Context 2: Feature-Absent Path (localStorage stubbed as unavailable)
    // -------------------------------------------------------------------------
    const unsupportedContext = await browser.newContext({
      viewport: { width: 420, height: 680 },
    });
    const unsupportedErrors = [];
    const page2 = await unsupportedContext.newPage();
    page2.on('pageerror', (err) => unsupportedErrors.push(String(err)));

    await page2.addInitScript(() => {
      // Simulate strict browser privacy mode / sandboxed context where localStorage throws/is absent
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('Storage is disabled in this context', 'SecurityError');
        },
      });
    });

    await page2.goto(pageUrl, { waitUntil: 'networkidle' });

    const unsupportedState = await page2.evaluate(() => {
      const fallback = document.getElementById('feature-fallback');
      const form = document.querySelector('.form-data');
      const region = document.querySelector('.region-name');
      const api = document.querySelector('.api-key');
      const btn = document.querySelector('.search-btn');
      const fallbackStyle = fallback ? window.getComputedStyle(fallback) : null;
      const btnStyle = btn ? window.getComputedStyle(btn) : null;
      return {
        featureSupportedAttr: form?.dataset.featureSupported,
        fallbackHidden: fallback?.hidden,
        fallbackText: fallback?.textContent || '',
        fallbackDisplay: fallbackStyle?.display,
        fallbackRectHeight: fallback ? fallback.getBoundingClientRect().height : 0,
        regionDisabled: region?.disabled,
        apiDisabled: api?.disabled,
        submitDisabled: btn?.disabled,
        submitCursor: btnStyle?.cursor,
        hasFakePolyfill: (() => {
          try {
            return Boolean(window.localStorage);
          } catch {
            return false;
          }
        })(),
      };
    });

    assert.strictEqual(unsupportedState.featureSupportedAttr, 'false');
    assert.strictEqual(unsupportedState.fallbackHidden, false);
    assert.strictEqual(unsupportedState.fallbackDisplay, 'block');
    assert.ok(unsupportedState.fallbackRectHeight > 0, 'Fallback alert must be visibly laid out');
    assert.match(unsupportedState.fallbackText, /Unsupported browser feature:.*localStorage/i);
    assert.strictEqual(unsupportedState.regionDisabled, true);
    assert.strictEqual(unsupportedState.apiDisabled, true);
    assert.strictEqual(unsupportedState.submitDisabled, true);
    assert.strictEqual(unsupportedState.submitCursor, 'not-allowed');
    assert.strictEqual(
      unsupportedState.hasFakePolyfill,
      false,
      'Must keep unsupported feature explicit rather than pretending native localStorage exists'
    );
    assert.strictEqual(
      unsupportedErrors.length,
      0,
      `Unexpected page errors in unsupported path: ${unsupportedErrors}`
    );
    evidence.assertions.push({ check: 'unsupported_localstorage_shows_fallback_and_disables_controls', pass: true });
    evidence.changedBehavior.featureAbsent = unsupportedState;

    await page2.screenshot({ path: path.join(workDir, 'unsupported-fallback.png') });
    await unsupportedContext.close();

    fs.writeFileSync(path.join(workDir, 'results.json'), JSON.stringify(evidence, null, 2) + '\n');
    const reportLines = [
      'R59-T026 Browser Verification Report — Feature-Support Fallback',
      'Student: Rounak Chhablani (2601010293)',
      `Tools: Node ${process.version}, Playwright ${playwrightPkgVersion}, Chromium ${browserVersion}`,
      'Target Page: 5-browser-extension/start/dist/index.html (anchor: img)',
      'Baseline: start/dist/index.html had only hero <img> and <h1> with 0-byte main.js and no form or feature fallback.',
      'Changed: Added Lesson 2 credential setup form, input validation, CSS @supports enhancement, and explicit localStorage/fetch feature detection.',
      'Result: Supported path validates inputs, stores credentials, and renders mocked CO2 response; stubbed unsupported localStorage displays #feature-fallback and disables form controls with 0 page errors (Exit 0).',
    ];
    fs.writeFileSync(path.join(workDir, 'report.txt'), reportLines.join('\n') + '\n');

    console.log('R59-T026: ALL CHECKS PASSED (Exit 0)');
  } finally {
    if (browser) {
      await browser.close();
    }
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('R59-T026 CHECK FAILED:', err);
  process.exit(1);
});
