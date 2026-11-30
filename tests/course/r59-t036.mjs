import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const SOLUTION_DIR = path.join(
	REPO_ROOT,
	'6-space-game',
	'3-moving-elements-around',
	'solution'
);
const EVIDENCE_DIR = path.join(REPO_ROOT, 'work', 'R59-T036');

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

async function runFeaturePresentTest(browser, baseUrl) {
	const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
	const page = await context.newPage();
	const pageErrors = [];
	const failedRequests = [];

	page.on('pageerror', (err) => pageErrors.push(err.message));
	page.on('response', (res) => {
		if (res.status() >= 400) {
			failedRequests.push(`${res.status()} ${res.url()}`);
		}
	});

	try {
		await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle' });

		// Wait for onload + initial game loop frame
		await page.waitForFunction(() => typeof hero !== 'undefined' && gameObjects.length === 26);
		await page.waitForTimeout(250);

		const layout = await page.evaluate(() => {
			const el = document.getElementById('canvas');
			const rect = el.getBoundingClientRect();
			const style = window.getComputedStyle(el);
			return {
				tagName: el.tagName,
				attrWidth: el.getAttribute('width'),
				attrHeight: el.getAttribute('height'),
				rectWidth: rect.width,
				rectHeight: rect.height,
				display: style.display,
				visibility: style.visibility,
			};
		});

		assert.equal(layout.tagName, 'CANVAS');
		assert.equal(layout.attrWidth, '1024');
		assert.equal(layout.attrHeight, '768');
		assert.equal(layout.rectWidth, 1024);
		assert.equal(layout.rectHeight, 768);
		assert.notEqual(layout.display, 'none');
		assert.equal(layout.visibility, 'visible');

		// Verify canvas has rendered non-black pixels (hero & enemies drawn)
		const renderCheck = await page.evaluate(() => {
			const c = document.getElementById('canvas');
			const context2d = c.getContext('2d');
			const { data } = context2d.getImageData(0, 0, c.width, c.height);
			let nonBlackPixels = 0;
			for (let i = 0; i < data.length; i += 4) {
				if (data[i] !== 0 || data[i + 1] !== 0 || data[i + 2] !== 0) {
					nonBlackPixels += 1;
				}
			}
			return {
				nonBlackPixels,
				heroX: hero.x,
				heroY: hero.y,
				enemyCount: gameObjects.filter((g) => g.type === 'Enemy').length,
				firstEnemyY: gameObjects.find((g) => g.type === 'Enemy').y,
			};
		});

		assert.ok(renderCheck.nonBlackPixels > 0, 'Expected non-black pixels rendered on canvas');
		assert.equal(renderCheck.enemyCount, 25);
		assert.equal(renderCheck.heroX, 467);
		assert.equal(renderCheck.heroY, 576);

		// Verify automatic enemy downward movement (300ms interval in Enemy)
		await page.waitForTimeout(450);
		const movedEnemyY = await page.evaluate(
			() => gameObjects.find((g) => g.type === 'Enemy').y
		);
		assert.ok(
			movedEnemyY > renderCheck.firstEnemyY,
			`Expected enemy y to increase automatically (${renderCheck.firstEnemyY} -> ${movedEnemyY})`
		);

		// Verify keyboard controls (ArrowUp, ArrowDown, ArrowLeft, ArrowRight) move hero by 5px
		await page.keyboard.press('ArrowUp');
		const afterUp = await page.evaluate(() => ({ x: hero.x, y: hero.y }));
		assert.deepEqual(afterUp, { x: 467, y: 571 });

		await page.keyboard.press('ArrowLeft');
		const afterLeft = await page.evaluate(() => ({ x: hero.x, y: hero.y }));
		assert.deepEqual(afterLeft, { x: 462, y: 571 });

		await page.keyboard.press('ArrowRight');
		const afterRight = await page.evaluate(() => ({ x: hero.x, y: hero.y }));
		assert.deepEqual(afterRight, { x: 467, y: 571 });

		await page.keyboard.press('ArrowDown');
		const afterDown = await page.evaluate(() => ({ x: hero.x, y: hero.y }));
		assert.deepEqual(afterDown, { x: 467, y: 576 });

		// Verify keydown preventDefault for arrow keys and Space
		const defaultPrevented = await page.evaluate(() => {
			const keys = [37, 38, 39, 40, 32];
			return keys.every((keyCode) => {
				const evt = new KeyboardEvent('keydown', { keyCode, cancelable: true });
				window.dispatchEvent(evt);
				return evt.defaultPrevented;
			});
		});
		assert.equal(defaultPrevented, true);

		assert.deepEqual(failedRequests, [], `Unexpected failed requests: ${failedRequests.join(', ')}`);
		assert.deepEqual(pageErrors, [], `Unexpected page errors: ${pageErrors.join('; ')}`);

		fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
		await page.screenshot({ path: path.join(EVIDENCE_DIR, 'feature-present.png') });

		return {
			status: 'PASS',
			layout,
			renderCheck,
			movedEnemyY,
			heroMovement: { afterUp, afterLeft, afterRight, afterDown },
			defaultPrevented,
			pageErrors,
		};
	} finally {
		await context.close();
	}
}

async function runFeatureAbsentTest(browser, baseUrl) {
	const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
	const page = await context.newPage();
	const pageErrors = [];

	page.on('pageerror', (err) => pageErrors.push(err.message));

	// Stub canvas 2D context as unsupported (returns null)
	await page.addInitScript(() => {
		HTMLCanvasElement.prototype.getContext = function () {
			return null;
		};
	});

	try {
		await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle' });
		await page.waitForTimeout(300);

		const absentState = await page.evaluate(() => {
			const el = document.getElementById('canvas');
			const rect = el ? el.getBoundingClientRect() : null;
			return {
				canvasExists: Boolean(el),
				rectWidth: rect ? rect.width : 0,
				rectHeight: rect ? rect.height : 0,
				getContextResult: el ? el.getContext('2d') : undefined,
				fallbackText: el ? el.textContent.trim() : '',
			};
		});

		assert.equal(absentState.canvasExists, true);
		assert.equal(absentState.rectWidth, 1024);
		assert.equal(absentState.rectHeight, 768);
		assert.equal(absentState.getContextResult, null);

		// Explicit unsupported behavior in baseline app.js:
		// app.js does not guard against ctx === null in setInterval, so TypeError is emitted.
		const unexpectedErrors = pageErrors.filter(
			(msg) => !msg.includes('clearRect') && !msg.includes('null')
		);
		assert.deepEqual(
			unexpectedErrors,
			[],
			`Unexpected page errors in feature-absent path: ${unexpectedErrors.join('; ')}`
		);
		assert.ok(
			pageErrors.length > 0,
			'Expected explicit TypeError when 2D canvas context is unsupported in baseline app.js'
		);

		return {
			status: 'PASS',
			absentState,
			expectedUnsupportedErrorsCount: pageErrors.length,
			sampleError: pageErrors[0],
		};
	} finally {
		await context.close();
	}
}

async function main() {
	let serverInfo;
	let browser;
	try {
		serverInfo = await startStaticServer(SOLUTION_DIR);
		await waitForServerReady(serverInfo.baseUrl);
		browser = await launchBrowser();

		const featurePresent = await runFeaturePresentTest(browser, serverInfo.baseUrl);
		const featureAbsent = await runFeatureAbsentTest(browser, serverInfo.baseUrl);

		const summary = {
			task: 'R59-T036',
			target: '6-space-game/3-moving-elements-around/solution/index.html',
			nodeVersion: process.version,
			featurePresent,
			featureAbsent,
		};

		console.log(JSON.stringify(summary, null, 2));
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
