# Evidence — R59-T039 (Issue #14)

- **Target Page:** `5-browser-extension/start/dist/index.html` (source anchor: `img`)
- **Lesson README:** `5-browser-extension/3-background-tasks-and-performance/README.md`
- **Branch:** `student/2601010237/R59-T039`
- **Test Script:** `tests/course/r59-t039.mjs`

## Tool Versions

- **Node.js:** `v24.21.0`
- **Playwright:** `1.65.1`
- **Browser:** `Google Chrome 158.0.8127.89`

## Baseline Inspection & Behavior

- `5-browser-extension/start/dist/index.html` renders `<img alt="plants and people" src="images/plants-people.png" />` and `<h1>Welcome to Your Personal Carbon Trigger!</h1>` with `styles.css` and an empty `main.js`.
- `styles.css` contains no CSS animations or transitions (`animationName: 'none'`, `transitionDuration: '0s'`), and does not suppress focus outlines (`outline: none` / `0px` absent on `:focus` rules).
- **Baseline vs. Changed Behavior:** Baseline static layout, non-animated styling, and focus-outline preservation were already correct; no HTML/CSS/JS source files were modified. Added `tests/course/r59-t039.mjs`, a concise run/test section in `5-browser-extension/3-background-tasks-and-performance/README.md`, and evidence in `work/R59-T039/`.

## Inputs, Expected vs. Actual Results

Command run: `node tests/course/r59-t039.mjs` (exit code `0`, full output in `work/R59-T039/test-output.json`, screenshots `w360-no-preference.png`, `w360-reduce.png`, `w1280-no-preference.png`, `w1280-reduce.png`).

- **Inputs:** Fresh Playwright contexts at `360x640` and `1280x800` with `reducedMotion: 'no-preference'` and `'reduce'`; `window.chrome.runtime.sendMessage` stubbed for standalone HTTP preview.
- **Expected:** `img` (`plants-people.png`, `naturalWidth > 0`) and `h1` visible with no horizontal overflow, `0` active animations/transitions, `Tab` does not error, `:focus` outlines not suppressed, `0` failed requests, `0` `pageerror`s.
- **Actual:** `PASS` across all 4 matrix combinations (`w360-no-preference`, `w360-reduce`, `w1280-no-preference`, `w1280-reduce`), `0` animations, `0` horizontal overflow, `focusOutlineSuppressed: false`, `0` page errors.
