import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const evidenceDir = path.join(root, 'work/R59-T046');
const pagePath = '/5-browser-extension/start/dist/index.html';

async function unusedPort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  return port;
}

async function startServer() {
  const port = await unusedPort();
  const server = spawn(
    'python3',
    ['-m', 'http.server', String(port), '--bind', '127.0.0.1'],
    { cwd: root, stdio: ['ignore', 'ignore', 'pipe'] },
  );
  let serverError = '';
  server.stderr.setEncoding('utf8');
  server.stderr.on('data', (chunk) => {
    serverError += chunk;
  });

  const url = `http://127.0.0.1:${port}${pagePath}`;
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Local server exited early: ${serverError}`);
    }
    try {
      const response = await fetch(url);
      if (response.ok) return { server, url };
      throw new Error(`Local server returned HTTP ${response.status}`);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Local server returned')) {
        throw error;
      }
      await delay(100);
    }
  }
  server.kill('SIGTERM');
  throw new Error(`Local server did not become ready: ${serverError}`);
}

async function stopServer(server) {
  if (server.exitCode !== null) return;
  server.kill('SIGTERM');
  await Promise.race([
    new Promise((resolve) => server.once('exit', resolve)),
    delay(3_000).then(() => {
      if (server.exitCode === null) server.kill('SIGKILL');
    }),
  ]);
}

async function main() {
  await mkdir(evidenceDir, { recursive: true });
  const { server, url } = await startServer();
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    const failedRequests = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('requestfailed', (request) => {
      failedRequests.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`);
    });

    const response = await page.goto(url, { waitUntil: 'networkidle' });
    assert.equal(response?.status(), 200, 'the documented popup entry point should load');
    assert.equal(await page.title(), 'My Carbon Trigger');
    assert.equal(
      await page.getByRole('heading', { name: 'Welcome to Your Personal Carbon Trigger!' }).count(),
      1,
      'the popup should retain its introductory heading',
    );

    const illustration = page.getByRole('img', { name: 'plants and people' });
    await illustration.waitFor({ state: 'visible' });
    const imageState = await illustration.evaluate((image) => {
      const box = image.getBoundingClientRect();
      return {
        alt: image.getAttribute('alt'),
        complete: image.complete,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
        x: box.x,
        width: box.width,
        height: box.height,
        viewportWidth: window.innerWidth,
        centered: Math.abs(box.x + box.width / 2 - window.innerWidth / 2) <= 1,
      };
    });
    assert.equal(imageState.complete, true, 'the illustration should finish loading');
    assert.deepEqual(
      [imageState.naturalWidth, imageState.naturalHeight],
      [800, 487],
      'the bundled illustration should load at its source dimensions',
    );
    assert.equal(imageState.alt, 'plants and people');
    assert.equal(imageState.width, 800, 'the image should render at intrinsic width on desktop');
    assert.equal(imageState.centered, true, 'the introductory illustration should be centered');
    assert.deepEqual(pageErrors, [], 'the page should not raise uncaught JavaScript errors');
    assert.deepEqual(consoleErrors, [], 'the page should not log browser errors');
    assert.deepEqual(failedRequests, [], 'the page should not fail to load local resources');

    await page.screenshot({ path: path.join(evidenceDir, 'baseline.png'), fullPage: true });
    const evidence = {
      page: pagePath,
      viewport: { width: 1280, height: 900 },
      browser: browser.version(),
      expected: {
        title: 'My Carbon Trigger',
        heading: 'Welcome to Your Personal Carbon Trigger!',
        imageAlt: 'plants and people',
        imageNaturalSize: { width: 800, height: 487 },
        imageCentered: true,
        pageErrors: [],
        consoleErrors: [],
        failedRequests: [],
      },
      actual: {
        title: await page.title(),
        headingCount: 1,
        image: imageState,
        pageErrors,
        consoleErrors,
        failedRequests,
      },
    };
    await writeFile(
      path.join(evidenceDir, 'baseline.json'),
      `${JSON.stringify(evidence, null, 2)}\n`,
    );
    await context.close();
    console.log(`PASS ${pagePath}: bundled 800x487 image loaded, centered, and accessible.`);
  } finally {
    await browser?.close();
    await stopServer(server);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
