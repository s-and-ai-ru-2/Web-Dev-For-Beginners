import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const terrarium = path.join(root, "3-terrarium/solution");
const evidence = path.join(root, "work/R59-T049");
const serverProgram = [
  "import http.server, sys",
  "handler = lambda *args, **kwargs: http.server.SimpleHTTPRequestHandler(*args, directory=sys.argv[1], **kwargs)",
  "server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)",
  "print(f'READY:{server.server_port}', flush=True)",
  "server.serve_forever()",
].join(";");

function startServer() {
  const child = spawn("python3", ["-u", "-c", serverProgram, terrarium], {
    stdio: ["ignore", "pipe", "pipe"],
  });

  const ready = new Promise((resolve, reject) => {
    let output = "";
    const timeout = setTimeout(() => reject(new Error("Local server did not become ready")), 10_000);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      output += chunk;
      const match = output.match(/READY:(\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(`http://127.0.0.1:${match[1]}/index.html`);
      }
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      output += chunk;
    });
    child.once("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.once("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`Local server exited before readiness (${code}): ${output}`));
    });
  });

  return { child, ready };
}

async function stopServer(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise((resolve) => child.once("exit", resolve));
  child.kill("SIGTERM");
  await Promise.race([
    exited,
    new Promise((_, reject) => setTimeout(() => reject(new Error("Local server did not stop")), 5_000)),
  ]);
}

async function main() {
  await mkdir(evidence, { recursive: true });
  const server = startServer();
  let browser;

  try {
    const url = await server.ready;
    browser = await chromium.launch({ headless: true });
    const results = [];

    for (const viewport of [
      { width: 1280, height: 900 },
      { width: 390, height: 844 },
    ]) {
      const context = await browser.newContext({
        viewport,
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));

      const response = await page.goto(url, { waitUntil: "load" });
      assert.equal(response.status(), 200);
      await page.locator("#plant1").waitFor({ state: "visible" });

      const layout = await page.evaluate(() => {
        const page = document.querySelector("#page");
        const plants = [...document.querySelectorAll("#plant-selection .plant")];
        const left = document.querySelector("#left-container");
        const right = document.querySelector("#right-container");
        const link = document.querySelector("nav a");
        return {
          pageWidth: page.getBoundingClientRect().width,
          plantCount: plants.length,
          leftPosition: getComputedStyle(left).position,
          rightPosition: getComputedStyle(right).position,
          leftEdge: getComputedStyle(left).left,
          rightEdge: getComputedStyle(right).right,
          unfocusedBackground: getComputedStyle(link).backgroundColor,
          transitionDurations: [
            getComputedStyle(link).transitionDuration,
            getComputedStyle(document.querySelector("nav a .fas")).transitionDuration,
            getComputedStyle(document.querySelector("footer a")).transitionDuration,
          ],
        };
      });

      assert.equal(layout.pageWidth, viewport.width - 16);
      assert.equal(layout.plantCount, 14);
      assert.equal(layout.leftPosition, "absolute");
      assert.equal(layout.rightPosition, "absolute");
      assert.equal(layout.leftEdge, "0px");
      assert.equal(layout.rightEdge, "0px");
      assert.deepEqual(layout.transitionDurations, ["0s", "0s", "0s"]);

      await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => {
        const active = document.activeElement;
        const rect = active.getBoundingClientRect();
        const style = getComputedStyle(active);
        return {
          isNavigationLink: active.matches("nav a"),
          text: active.textContent.trim(),
          background: style.backgroundColor,
          color: style.color,
          x: rect.x,
          y: rect.y,
          right: rect.right,
          bottom: rect.bottom,
        };
      });
      assert.equal(focus.isNavigationLink, true);
      assert.equal(focus.text, "Home");
      assert.notEqual(focus.background, layout.unfocusedBackground);
      assert.ok(focus.x >= 0 && focus.right <= viewport.width);
      assert.ok(focus.y >= 0 && focus.bottom <= viewport.height);
      assert.deepEqual(pageErrors, []);

      await page.screenshot({
        path: path.join(evidence, `focused-${viewport.width}px.png`),
        fullPage: true,
      });
      results.push({ viewport, layout, focus, pageErrors });
      await context.close();
    }

    console.log(JSON.stringify({ url, reducedMotion: "reduce", results }, null, 2));
  } finally {
    if (browser) await browser.close();
    await stopServer(server.child);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
