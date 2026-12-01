import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cp, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const terrarium = path.join(root, "3-terrarium/solution");
const evidence = path.join(root, "work/R59-T050");
const serverProgram = [
  "import http.server, sys",
  "handler = lambda *args, **kwargs: http.server.SimpleHTTPRequestHandler(*args, directory=sys.argv[1], **kwargs)",
  "server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)",
  "print(f'READY:{server.server_port}', flush=True)",
  "server.serve_forever()",
].join(";");

function startServer(directory) {
  const child = spawn("python3", ["-u", "-c", serverProgram, directory], {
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

async function assertPlantMoves(page) {
  const plant = page.locator("#plant1");
  const before = await plant.boundingBox();
  assert.ok(before, "Plant 1 should be visible before the drag");

  const startX = before.x + before.width / 2;
  const startY = before.y + before.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 48, startY + 32, { steps: 2 });
  await page.mouse.up();

  const after = await plant.boundingBox();
  assert.ok(after, "Plant 1 should remain visible after the drag");
  assert.ok(Math.abs(after.x - before.x - 48) < 2, "Plant did not follow pointer horizontally");
  assert.ok(Math.abs(after.y - before.y - 32) < 2, "Plant did not follow pointer vertically");

  return {
    before: { x: before.x, y: before.y },
    after: { x: after.x, y: after.y },
    delta: { x: after.x - before.x, y: after.y - before.y },
  };
}

async function inspectSemantics(page) {
  return page.evaluate(() => {
    const selection = document.querySelector("#plant-selection");
    const left = document.querySelector("#left-container");
    const right = document.querySelector("#right-container");
    const plants = [...selection.querySelectorAll("img.plant")];
    return {
      title: document.querySelector("h1").textContent.trim(),
      pageRegions: [...document.querySelectorAll("#page > nav, #page > header, #page > main, #page > footer")]
        .map((element) => element.tagName.toLowerCase()),
      selectionLabel: selection.getAttribute("aria-label"),
      leftGroup: { role: left.getAttribute("role"), label: left.getAttribute("aria-label") },
      rightGroup: { role: right.getAttribute("role"), label: right.getAttribute("aria-label") },
      plantCount: plants.length,
      plantAlt: plants.map((plant) => plant.alt),
      plant1Loaded: document.querySelector("#plant1").naturalWidth > 0,
    };
  });
}

async function main() {
  await mkdir(evidence, { recursive: true });
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "r59-t050-"));
  const mutatedTerrarium = path.join(tempRoot, "solution");
  await cp(terrarium, mutatedTerrarium, { recursive: true });
  const mutatedScriptPath = path.join(mutatedTerrarium, "script.js");
  const originalScript = await readFile(mutatedScriptPath, "utf8");
  const binding = "terrariumElement.onpointerdown = pointerDrag;";
  assert.equal(originalScript.split(binding).length - 1, 1, "Expected one pointer-down binding in fixture");
  await writeFile(
    mutatedScriptPath,
    originalScript.replace(binding, "terrariumElement.onpointerdown = () => {};"),
  );

  const server = startServer(terrarium);
  let browser;
  let mutatedServer;

  try {
    const url = await server.ready;
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    const response = await page.goto(url, { waitUntil: "load" });
    assert.equal(response.status(), 200);
    await page.locator("#plant1").waitFor({ state: "visible" });
    const semantics = await inspectSemantics(page);
    assert.equal(semantics.title, "My Terrarium");
    assert.deepEqual(semantics.pageRegions, ["nav", "header", "main", "footer"]);
    assert.equal(semantics.selectionLabel, "Plant selection");
    assert.deepEqual(semantics.leftGroup, { role: "group", label: "Left plant selection" });
    assert.deepEqual(semantics.rightGroup, { role: "group", label: "Right plant selection" });
    assert.equal(semantics.plantCount, 14);
    assert.deepEqual(
      semantics.plantAlt,
      Array.from({ length: 14 }, (_, index) => `Terrarium plant ${index + 1}`),
    );
    assert.equal(semantics.plant1Loaded, true);

    const movement = await assertPlantMoves(page);
    assert.deepEqual(pageErrors, []);
    await page.screenshot({ path: path.join(evidence, "plant-drag.png"), fullPage: true });
    await context.close();

    mutatedServer = startServer(mutatedTerrarium);
    const mutatedUrl = await mutatedServer.ready;
    const mutatedContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const mutatedPage = await mutatedContext.newPage();
    const mutatedResponse = await mutatedPage.goto(mutatedUrl, { waitUntil: "load" });
    assert.equal(mutatedResponse.status(), 200);
    await mutatedPage.locator("#plant1").waitFor({ state: "visible" });
    await assert.rejects(assertPlantMoves(mutatedPage), /Plant did not follow pointer horizontally/);
    await mutatedContext.close();

    console.log(JSON.stringify({
      url,
      semantics,
      movement,
      pageErrors,
      mutation: "disabled pointer-down handler; drag assertion rejected the fixture",
    }, null, 2));
  } finally {
    if (browser) await browser.close();
    if (mutatedServer) await stopServer(mutatedServer.child);
    await stopServer(server.child);
    await rm(tempRoot, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
