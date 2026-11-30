import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const DIST_DIR = path.join(REPO_ROOT, '5-browser-extension', 'start', 'dist');
const EVIDENCE_DIR = path.join(REPO_ROOT, 'work', 'R59-T039');

const MIME_TYPES = {
	'.html': 'text/html; charset=utf-8',
	'.js': 'application/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.svg': 'image/svg+xml',
	'.json': 'application/json; charset=utf-8',
};

function startStaticServer(rootDir) {
	const server = http.createServer((req, res) => {
		const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
		let relPath = decodeURIComponent(reqUrl.pathname);
		if (relPath === '/') relPath = '/index.html';
		const filePath = path.resolve(rootDir, `.${relPath}`);

		if (!filePath.startsWith(rootDir + path.sep) && filePath !== rootDir) {
			res.writeHead(403);
			res.end('Forbidden');
			return;
		}

		fs.readFile(filePath, (err, data) => {
			if (err) {
				res.writeHead(404);
				res.end('Not found');
				return;
			}
			const ext = path.extname(filePath).toLowerCase();
			res.writeHead(200, {
				'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
			});
			res.end(data);
		});
	});

	return new Promise((resolve, reject) => {
		server.on('error', reject);
		server.listen(0, '127.0.0.1', () => {
			const address = server.address();
			resolve({
				server,
				baseUrl: `http://127.0.0.1:${address.port}`,
			});
		});
	});
}

async function waitForServerReady(baseUrl) {
	for (let i = 0; i < 20; i += 1) {
		try {
			const res = await fetch(`${baseUrl}/index.html`);
			if (res.ok) return;
		} catch {
			// retry
		}
		await new Promise((r) => setTimeout(r, 100));
	}
	throw new Error(`Server at ${baseUrl} did not become ready in time`);
}

async function launchBrowser() {
	const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
	if (fs.existsSync(chromePath)) {
		return chromium.launch({ executablePath: chromePath, headless: true });
	}
	return chromium.launch({ headless: true });
}

async function runScenario(browser, baseUrl, { viewport, reducedMotion, label }) {
	const context = await browser.newContext({
		viewport,
		reducedMotion,
	});
	const page = await context.newPage();
	const pageErrors = [];
	const failedRequests = [];

	page.on('pageerror', (err) => pageErrors.push(err.message));
	page.on('response', (res) => {
		if (res.status() >= 400) {
			failedRequests.push(`${res.status()} ${res.url()}`);
		}
	});

	// Stub extension runtime APIs that are absent outside a browser extension context
	await page.addInitScript(() => {
		if (!window.chrome) {
			window.chrome = {
				runtime: {
					sendMessage: () => Promise.resolve({ ok: true, stubbed: true }),
				},
			};
		}
	});

	try {
		await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle' });

		const snapshot = await page.evaluate(() => {
			const img = document.querySelector('img');
			const h1 = document.querySelector('h1');
			const imgRect = img.getBoundingClientRect();
			const h1Rect = h1.getBoundingClientRect();
			const imgStyle = window.getComputedStyle(img);
			const bodyStyle = window.getComputedStyle(document.body);
			const animations = document.getAnimations().length;

			return {
				title: document.title,
				prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
				imgAlt: img.getAttribute('alt'),
				imgComplete: img.complete,
				imgNaturalWidth: img.naturalWidth,
				imgRect: {
					width: Math.round(imgRect.width),
					height: Math.round(imgRect.height),
				},
				h1Text: h1.textContent.trim(),
				h1Rect: {
					width: Math.round(h1Rect.width),
					height: Math.round(h1Rect.height),
				},
				imgAnimationName: imgStyle.animationName,
				imgTransitionDuration: imgStyle.transitionDuration,
				bodyTransitionDuration: bodyStyle.transitionDuration,
				activeAnimationsCount: animations,
				horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
				interactiveControlsCount: document.querySelectorAll(
					'a, button, input, select, textarea, [tabindex]'
				).length,
			};
		});

		assert.equal(snapshot.title, 'My Carbon Trigger');
		assert.equal(snapshot.prefersReducedMotion, reducedMotion === 'reduce');
		assert.equal(snapshot.imgAlt, 'plants and people');
		assert.equal(snapshot.imgComplete, true);
		assert.ok(snapshot.imgNaturalWidth > 0, 'Expected plants-people.png to load');
		assert.ok(snapshot.imgRect.width > 0 && snapshot.imgRect.height > 0);
		assert.equal(snapshot.h1Text, 'Welcome to Your Personal Carbon Trigger!');
		assert.ok(snapshot.h1Rect.width > 0 && snapshot.h1Rect.height > 0);
		assert.equal(snapshot.horizontalOverflow, false, `Horizontal overflow at ${label}`);

		// Non-animated static page assertions
		assert.equal(snapshot.activeAnimationsCount, 0);
		assert.equal(snapshot.imgAnimationName, 'none');
		assert.equal(snapshot.imgTransitionDuration, '0s');
		assert.equal(snapshot.bodyTransitionDuration, '0s');

		// Keyboard navigation smoke check (static page has 0 interactive controls, Tab must not error)
		await page.keyboard.press('Tab');
		const activeTag = await page.evaluate(() => document.activeElement?.tagName || null);
		assert.ok(activeTag !== null);

		// Verify stylesheet does not suppress focus outlines (no outline: none / 0 on :focus)
		const focusOutlineSuppressed = await page.evaluate(() => {
			for (const sheet of document.styleSheets) {
				for (const rule of sheet.cssRules) {
					if (
						rule.selectorText &&
						rule.selectorText.includes(':focus') &&
						(rule.style.outline === 'none' || rule.style.outlineWidth === '0px')
					) {
						return true;
					}
				}
			}
			return false;
		});
		assert.equal(focusOutlineSuppressed, false, 'Stylesheet must not suppress focus outlines');

		assert.deepEqual(failedRequests, [], `Unexpected failed requests: ${failedRequests.join(', ')}`);
		assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);

		fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
		await page.screenshot({ path: path.join(EVIDENCE_DIR, `${label}.png`) });

		return {
			label,
			viewport,
			reducedMotion,
			status: 'PASS',
			snapshot,
			activeTagAfterTab: activeTag,
			focusOutlineSuppressed,
		};
	} finally {
		await context.close();
	}
}

async function main() {
	let serverInfo;
	let browser;
	try {
		serverInfo = await startStaticServer(DIST_DIR);
		await waitForServerReady(serverInfo.baseUrl);
		browser = await launchBrowser();

		const results = [];
		for (const viewport of [
			{ width: 360, height: 640 },
			{ width: 1280, height: 800 },
		]) {
			for (const reducedMotion of ['no-preference', 'reduce']) {
				const label = `w${viewport.width}-${reducedMotion}`;
				results.push(await runScenario(browser, serverInfo.baseUrl, { viewport, reducedMotion, label }));
			}
		}

		console.log(
			JSON.stringify(
				{
					task: 'R59-T039',
					target: '5-browser-extension/start/dist/index.html',
					nodeVersion: process.version,
					note: 'Non-animated static start page; 0 CSS animations/transitions and 0 interactive controls present yet.',
					results,
				},
				null,
				2
			)
		);
	} finally {
		if (browser) {
			await browser.close().catch(() => {});
		}
		if (serverInfo?.server) {
			await new Promise((resolve) => serverInfo.server.close(resolve));
		}
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
