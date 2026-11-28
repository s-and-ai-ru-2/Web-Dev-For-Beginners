/**
 * R59-T027: Keep fixture text as text
 * Lesson: 7-bank-project/1-template-route
 * Page: 7-bank-project/solution/index.html
 * Source anchors: #app, #login, #loginTitle, #loginHeading
 * Scope: routing links, route changes and the not-found view
 * Automated check: node tests/course/r59-t027.mjs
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
const solutionRoot = path.join(repoRoot, '7-bank-project/solution');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function createSpaServer(rootDir, requestLog) {
  return http.createServer((req, res) => {
    const rawUrl = (req.url || '/').split('?')[0].split('#')[0];
    requestLog.push(rawUrl);

    let decoded = rawUrl;
    try {
      decoded = decodeURIComponent(rawUrl);
    } catch {}

    const candidate = path.resolve(rootDir, '.' + decoded);
    if (!candidate.startsWith(rootDir)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Forbidden');
      return;
    }

    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      const ext = path.extname(candidate).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      });
      fs.createReadStream(candidate).pipe(res);
      return;
    }

    // Return 404 for missing static assets (including any `/x` probe if an <img src=x> were ever injected)
    const ext = path.extname(decoded);
    if (ext && ext !== '.html') {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Asset Not Found');
      return;
    }

    if (decoded === '/x') {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }

    // SPA fallback to index.html for client-side routes (matching lite-server documented in lesson)
    const indexHtml = path.join(rootDir, 'index.html');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(indexHtml).pipe(res);
  });
}

async function run() {
  if (process.argv.includes('--self-test-fail')) {
    assert.strictEqual('injected', 'safe', 'Deliberate self-test assertion failure');
  }

  const requestLog = [];
  const server = createSpaServer(solutionRoot, requestLog);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const workDir = path.join(repoRoot, 'work/R59-T027');
  fs.mkdirSync(workDir, { recursive: true });

  let playwrightPkgVersion = 'unknown';
  try {
    const pwPkgPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.resolve('playwright'))),
      'package.json'
    );
    playwrightPkgVersion = JSON.parse(fs.readFileSync(pwPkgPath, 'utf8')).version;
  } catch {}

  const xssPayloadRoute =
    '/missing/<img src=x onerror="window.__xssExecuted=(window.__xssExecuted||0)+1">';

  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const browserVersion = browser.version();

    const context = await browser.newContext({
      viewport: { width: 1024, height: 768 },
    });
    const pageErrors = [];
    const page = await context.newPage();
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle' });

    // 1. Verify source anchors (#app, #login, #loginTitle, #loginHeading) and computed layout
    const anchorState = await page.evaluate(() => {
      const app = document.getElementById('app');
      const loginTpl = document.getElementById('login');
      const notFoundTpl = document.getElementById('notFound');
      const loginTitle = document.getElementById('loginTitle');
      const loginHeading = document.getElementById('loginHeading');
      const titleRect = loginTitle ? loginTitle.getBoundingClientRect() : null;
      return {
        hasApp: Boolean(app),
        hasLoginTemplate: loginTpl instanceof HTMLTemplateElement,
        hasNotFoundTemplate: notFoundTpl instanceof HTMLTemplateElement,
        hasLoginTitle: Boolean(loginTitle),
        hasLoginHeading: Boolean(loginHeading),
        pathname: window.location.pathname,
        titleWidth: titleRect ? titleRect.width : 0,
        titleHeight: titleRect ? titleRect.height : 0,
        routeLinkCount: document.querySelectorAll('a[data-route-link]').length,
      };
    });

    assert.strictEqual(anchorState.hasApp, true, '#app anchor must exist');
    assert.strictEqual(anchorState.hasLoginTemplate, true, '#login <template> must exist');
    assert.strictEqual(anchorState.hasNotFoundTemplate, true, '#notFound <template> must exist');
    assert.strictEqual(anchorState.hasLoginTitle, true, '#loginTitle must render on /login');
    assert.strictEqual(anchorState.hasLoginHeading, true, '#loginHeading must render on /login');
    assert.strictEqual(anchorState.pathname, '/login');
    assert.ok(anchorState.titleWidth > 0 && anchorState.titleHeight > 0);
    assert.ok(anchorState.routeLinkCount >= 2, 'SPA routing links must be rendered');

    // 2. Exercise SPA routing link click carrying `<img src=x onerror=...>` payload
    await page.evaluate((payloadHref) => {
      window.__xssExecuted = 0;
      const nav = document.querySelector('.route-nav');
      const probeLink = document.createElement('a');
      probeLink.id = 'probeUnsafeRouteLink';
      probeLink.setAttribute('href', payloadHref);
      probeLink.setAttribute('data-route-link', '');
      probeLink.textContent = 'Test Unmatched Route';
      nav.appendChild(probeLink);
      // Re-run handler wiring so the new [data-route-link] uses the app router contract
      attachGlobalHandlers();
    }, xssPayloadRoute);

    await page.click('#probeUnsafeRouteLink');

    const notFoundState = await page.evaluate(() => {
      const heading = document.getElementById('notFoundHeading');
      const pathCode = document.getElementById('notFoundPath');
      const backLink = document.getElementById('backToLoginLink');
      const appEl = document.getElementById('app');
      const codeRect = pathCode ? pathCode.getBoundingClientRect() : null;
      return {
        documentTitle: document.title,
        headingText: heading?.textContent || '',
        renderedPathText: pathCode?.textContent || '',
        injectedImgCountInNotFound: pathCode ? pathCode.querySelectorAll('img, script').length : -1,
        injectedImgWithXSrcInApp: appEl ? appEl.querySelectorAll('img[src="x"]').length : -1,
        xssExecutedCount: window.__xssExecuted || 0,
        hasBackLink: Boolean(backLink),
        codeVisible: Boolean(codeRect && codeRect.width > 0 && codeRect.height > 0),
      };
    });

    assert.strictEqual(notFoundState.documentTitle, 'Page Not Found');
    assert.match(notFoundState.headingText, /404/i);
    assert.strictEqual(
      notFoundState.renderedPathText,
      xssPayloadRoute,
      'Fixture string containing <img src=x onerror=...> must render verbatim as text'
    );
    assert.strictEqual(
      notFoundState.injectedImgCountInNotFound,
      0,
      'No <img> or <script> element may be created inside #notFoundPath'
    );
    assert.strictEqual(
      notFoundState.injectedImgWithXSrcInApp,
      0,
      'No <img src="x"> element may exist anywhere inside #app'
    );
    assert.strictEqual(
      notFoundState.xssExecutedCount,
      0,
      'Inline onerror handler must never execute'
    );
    assert.strictEqual(notFoundState.hasBackLink, true);
    assert.strictEqual(notFoundState.codeVisible, true);
    assert.ok(
      !requestLog.includes('/x') && !requestLog.includes('/missing/x'),
      'Browser must never issue a request for injected img src=x'
    );

    await page.screenshot({ path: path.join(workDir, 'not-found-safe-text.png') });

    // 3. Verify explicit separate contract for mountTemplateView rejects raw strings
    const contractCheck = await page.evaluate(() => {
      try {
        mountTemplateView(document.getElementById('app'), '<img src=x onerror=alert(1)>');
        return { threw: false };
      } catch (err) {
        return { threw: true, name: err.name };
      }
    });
    assert.strictEqual(contractCheck.threw, true, 'mountTemplateView must reject raw HTML strings');
    assert.strictEqual(contractCheck.name, 'TypeError');

    // 4. Verify SPA routing recovery via #backToLoginLink and browser back/forward history
    await page.click('#backToLoginLink');
    const recoveredLogin = await page.evaluate(() => ({
      pathname: window.location.pathname,
      hasLoginHeading: Boolean(document.getElementById('loginHeading')),
      hasNotFoundHeading: Boolean(document.getElementById('notFoundHeading')),
    }));
    assert.strictEqual(recoveredLogin.pathname, '/login');
    assert.strictEqual(recoveredLogin.hasLoginHeading, true);
    assert.strictEqual(recoveredLogin.hasNotFoundHeading, false);

    await page.goBack();
    const backToNotFound = await page.evaluate(() => ({
      renderedPathText: document.getElementById('notFoundPath')?.textContent || '',
      xssExecutedCount: window.__xssExecuted || 0,
    }));
    assert.strictEqual(backToNotFound.renderedPathText, xssPayloadRoute);
    assert.strictEqual(backToNotFound.xssExecutedCount, 0);

    assert.strictEqual(pageErrors.length, 0, `Unexpected page errors: ${pageErrors}`);

    const evidence = {
      taskId: 'R59-T027',
      student: 'Rounak Chhablani (2601010293)',
      issue: 'https://github.com/s-and-ai-ru-2/Web-Dev-For-Beginners/issues/22',
      targetPage: '7-bank-project/solution/index.html',
      sourceAnchors: ['#app', '#login', '#loginTitle', '#loginHeading'],
      fixtureTested: xssPayloadRoute,
      toolVersions: {
        node: process.version,
        playwright: playwrightPkgVersion,
        chromium: browserVersion,
        platform: `${process.platform}-${process.arch}`,
      },
      baseline: {
        summary:
          'Before changes, 7-bank-project/solution/app.js mapped only /dashboard and /login (falling back unknown routes to /dashboard -> /login with no not-found view), cleared #app with innerHTML="", and lacked [data-route-link] SPA navigation links.',
      },
      changedBehavior: {
        notFoundState,
        mountTemplateContractRejectedString: contractCheck,
        recoveredLogin,
        backNavigationPreservedPlainText: backToNotFound,
      },
      assertions: [
        { check: 'source_anchors_present_and_visible', pass: true },
        { check: 'xss_fixture_rendered_as_literal_text_in_not_found', pass: true },
        { check: 'zero_injected_elements_and_zero_handler_executions', pass: true },
        { check: 'separate_template_fragment_contract_enforced', pass: true },
        { check: 'route_link_and_popstate_recovery_clean', pass: true },
      ],
    };

    fs.writeFileSync(path.join(workDir, 'results.json'), JSON.stringify(evidence, null, 2) + '\n');
    const reportLines = [
      'R59-T027 Browser Verification Report — Safe Text Rendering in Routing & Not-Found View',
      'Student: Rounak Chhablani (2601010293)',
      `Tools: Node ${process.version}, Playwright ${playwrightPkgVersion}, Chromium ${browserVersion}`,
      'Target Page: 7-bank-project/solution/index.html (anchors: #app, #login, #loginTitle, #loginHeading)',
      `Fixture Tested: ${xssPayloadRoute}`,
      'Baseline: Unknown routes silently fell back to /dashboard -> /login with no #notFound template and app.innerHTML clearing.',
      'Changed: Added #notFound template, [data-route-link] SPA navigation, mountTemplateView DocumentFragment contract, and strict textContent rendering for unmatched route paths.',
      'Result: Payload rendered verbatim as text, 0 injected DOM nodes, 0 executed handlers, 0 page errors, and clean route recovery (Exit 0).',
    ];
    fs.writeFileSync(path.join(workDir, 'report.txt'), reportLines.join('\n') + '\n');

    await context.close();
    console.log('R59-T027: ALL CHECKS PASSED (Exit 0)');
  } finally {
    if (browser) {
      await browser.close();
    }
    await new Promise((resolve) => server.close(resolve));
  }
}

run().catch((err) => {
  console.error('R59-T027 CHECK FAILED:', err);
  process.exit(1);
});
