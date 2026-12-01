# R59-T049 evidence

## Baseline and change

Before the change, the page used `color 0.2s` transitions on navigation links,
icons, and footer links, with no `prefers-reduced-motion` override. The
navigation already provided a visible focus treatment: its focused link changes
from transparent to `rgb(230, 242, 240)` and uses the active link color.

The stylesheet now disables those existing transitions when reduced motion is
requested. No other animation was present. A temporary copy using the baseline
stylesheet was rejected by the browser check because all three computed
transition durations remained `0.2s`; the updated page passes with all three
durations at `0s`.

## Browser check

Command:

```text
node tests/course/r59-t049.mjs
```

Result: passed in Chromium with reduced-motion emulation at 1280x900 and
390x844. At both widths the check found 14 plants, absolutely positioned side
containers anchored at their respective edges, and keyboard focus on the
"Home" navigation link. The focused link's background differs from its
unfocused state, its bounds remain within the viewport, and there were no page
errors.

Screenshots of the focused state are saved as `focused-1280px.png` and
`focused-390px.png` in this directory.

## Tool versions

- Node.js: 26.13.1
- npm: 11.20.0
- Playwright: 1.65.1
- Chromium: 159.0.8154.6
- Python: 3.14.6 (temporary local static server)
