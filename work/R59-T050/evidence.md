# R59-T050 evidence

## Baseline and change

The page originally had semantic `nav`, `header`, `main`, and `footer` regions,
14 plant images with the generic `alt="plant"` description, and a working
pointer-down drag binding in `script.js`. The plant selection and its left/right
groups had no accessible names.

The selection now has a region label, its left/right containers are named
groups, and each plant image has a distinct accurate label (`Terrarium plant
1` through `Terrarium plant 14`). The existing pointer interaction is
unchanged.

## Browser check

Command:

```text
node tests/course/r59-t050.mjs
```

Result: passed in Chromium. The page loaded all 14 plant descriptions and
selection labels, and plant 1 moved from `(0, 10)` to `(48, 42)` after a
48-by-32-pixel pointer drag. There were no page errors. A screenshot is saved
as `plant-drag.png`.

The same movement assertion ran against a temporary copy with
`terrariumElement.onpointerdown` replaced by a no-op. It rejected the mutant
with `Plant did not follow pointer horizontally`; the checked-in application
was not modified for this mutation.

## Tool versions

- Node.js: 26.13.1
- npm: 11.20.0
- Playwright: 1.65.1
- Chromium: 159.0.8154.6
- Python: 3.14.6 (temporary local static server)
