# Evidence — R59-T036 (Issue #11)

- **Target Page:** `6-space-game/3-moving-elements-around/solution/index.html`
- **Source Anchor:** `canvas` (`<canvas id="canvas" width="1024" height="768"></canvas>`)
- **Branch:** `student/2601010237/R59-T036`
- **Test Script:** `tests/course/r59-t036.mjs`

## Tool Versions

- **Node.js:** `v24.21.0`
- **npm:** `11.19.0`
- **Playwright:** `1.65.1`
- **Browser:** `Google Chrome 158.0.8127.89`

## Baseline Inspection & Behavior

- `6-space-game/3-moving-elements-around/solution/index.html` renders `<canvas id="canvas" width="1024" height="768"></canvas>` and loads `app.js`.
- `app.js` initializes `ctx = canvas.getContext('2d')`, loads `assets/player.png`, `assets/enemyShip.png`, and `assets/laserRed.png`, spawns 25 `Enemy` objects (`5x5` grid) and 1 `Hero` object (`x = 467, y = 576`), starts a `100ms` render loop, automatically moves enemies downward (`y += 5` every `300ms`), prevents default scrolling on `keydown` for Arrow keys (`37–40`) and Space (`32`), and moves `hero` by `5px` on `keyup` for `ArrowUp`, `ArrowDown`, `ArrowLeft`, and `ArrowRight` via `EventEmitter`.
- **Baseline vs. Changed Behavior:** Baseline behavior in `6-space-game/3-moving-elements-around/solution/index.html` and `app.js` was already correct for the lesson scope. No application code was modified; regression tests (`tests/course/r59-t036.mjs`) and evidence (`work/R59-T036/`) were added.

## Inputs, Expected vs. Actual Results

Command run: `node tests/course/r59-t036.mjs` (exit code `0`, output saved in `work/R59-T036/test-output.json`, screenshot in `work/R59-T036/feature-present.png`).

1. **Feature-Present Path (2D Canvas supported)**
   - **Inputs:** Load `index.html` in a fresh Playwright context (`1280x900`), wait for `gameObjects.length === 26`, wait `450ms` for enemy auto-motion, press `ArrowUp`, `ArrowLeft`, `ArrowRight`, `ArrowDown`, and dispatch `keydown` for keyCodes `37, 38, 39, 40, 32`.
   - **Expected:** `#canvas` has `1024x768` layout, non-black pixels rendered, `25` enemies + hero at `(467, 576)`, enemy `y` increases automatically, hero moves `±5px` per arrow key, `keydown` `defaultPrevented === true`, `0` failed requests, `0` `pageerror`s.
   - **Actual:** `PASS` — `1024x768` computed rect (`display: inline`, `visibility: visible`), `84699` non-black pixels, `25` enemies, hero `(467, 576)` -> `(467, 571)` -> `(462, 571)` -> `(467, 571)` -> `(467, 576)`, enemy `y` increased from `10` to `20`, `defaultPrevented: true`, `0` page errors.

2. **Feature-Absent Path (2D Canvas stubbed to `null`)**
   - **Inputs:** Fresh Playwright context with `addInitScript` stubbing `HTMLCanvasElement.prototype.getContext = () => null`.
   - **Expected:** `#canvas` remains in DOM (`1024x768`), `getContext('2d')` returns `null`, and unsupported behavior is explicit (`app.js` has no `ctx` null-guard and throws `TypeError` on `ctx.clearRect` in `setInterval`, with no unexpected errors outside that).
   - **Actual:** `PASS` — `canvasExists: true`, `1024x768`, `getContextResult: null`, `fallbackText: ""`, expected `TypeError: Cannot read properties of null (reading 'clearRect')` observed (`8` occurrences), `0` unexpected errors.
