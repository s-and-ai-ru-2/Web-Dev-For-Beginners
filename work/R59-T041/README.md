# R59-T041 evidence

Page: `3-terrarium/solution/index.html`
Run: `node tests/course/r59-t041.mjs` from the repository root.
Setup: `cd tests && npm install && npx playwright install chromium`

Baseline: at 1280x800 the page was already fine. At 360x800 the
seven right-side plants stuck out to x=367, 7px past the viewport,
because `.plant { max-width: 150% }` let them outgrow their 15%-wide
containers. Fix in this branch: max-width 150% -> 100% in
3-terrarium/solution/style.css. At 1280px nothing changes (natural
plant width 156px, container 192px); at 360px the plants stay inside
the viewport. Dragging still works: plant1 follows the pointer and
the pointer handlers are cleared on release.

Note: the page links Font Awesome from a CDN, which fails to load in
a sandbox with no external network. The page works without it (nav
links and headings are plain text), so failed external requests are
recorded in results.json, not treated as page errors.

Result: PASS — 29/29 checks passed.
See results.json and the baseline / after-drag screenshots.

Screenshots are not included in this push; rerun the test locally to reproduce them.
