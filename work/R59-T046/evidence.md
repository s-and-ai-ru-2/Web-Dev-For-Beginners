# R59-T046 evidence

## Baseline and scope

Before any application changes, inspected the issue-named entry point
`5-browser-extension/start/dist/index.html` and its linked `styles.css` and
`main.js`, plus the manifest and `background.js`. The page contains a heading
and an accessible 800 x 487 “plants and people” image. Its JS files are
placeholders: the starter page has no form, runtime message listener, or icon
update event. The contribution therefore preserves the existing static page
and tests its actual image/layout behavior rather than manufacturing a
background lifecycle feature in the wrong project.

## Check

Command:

```text
node tests/course/r59-t046.mjs
```

Result: exit 0.

Expected: title `My Carbon Trigger`; one introductory heading; image
alternative text `plants and people`; loaded image at 800 x 487 and centered
in a 1280 x 900 viewport; no page errors, console errors, or failed requests.

Actual: title and heading matched; the image loaded at 800 x 487 with x=240,
width=800, and `centered=true`; all error/request lists were empty. The
complete structured expected/actual record is `baseline.json`, and the
rendered screenshot is `baseline.png`.

## Tool versions

- Node.js: 26.13.1
- npm: 11.20.0
- Playwright: 1.65.1 (locked in `tests/course/package-lock.json`)
- Chromium: 159.0.8154.6
- Local server: Python `http.server` (Python 3)

The test starts the documented local server, waits until the target URL
responds, opens a fresh browser context, checks the rendered DOM and image
layout, and closes browser/server processes in `finally`.
