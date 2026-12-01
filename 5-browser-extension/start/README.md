# Carbon Trigger Browser Extension: Starter Code

Using tmrow's C02 Signal API to track electricity usage, build a browser extension so that you can have a reminder right in your browser about how heavy your region's electricity usage is. Using this extension ad hoc will help you to make judgement calls on your activities based on this information.

![extension screenshot](../extension-screenshot.png)

## Getting Started

You will need to have [npm](https://npmjs.com) installed. Download a copy of this code to a folder on your computer.

Install all the required packages:

```
npm install
```

Build the extension from webpack

```
npm run build
```

To install on Edge, use the 'three dot' menu on the top right corner of the browser to find the Extensions panel. From there, select 'Load Unpacked' to load a new extension. Open the 'dist' folder at the prompt and the extension will load. To use it, you will need an API key for CO2 Signal's API ([get one here via email](https://www.co2signal.com/) - enter your email in the box on this page) and the [code for your region](http://api.electricitymap.org/v3/zones) corresponding to the [Electricity Map](https://www.electricitymap.org/map) (in Boston, for example, I use 'US-NEISO').

![installing](../install-on-edge.png)

Once the API key and region is input into the extension interface, the colored dot in the browser extension bar should change to reflect your region's energy usage and give you a pointer on what energy-heavy activities would be appropriate for you to perform. The concept behind this 'dot' system was given to me by the [Energy Lollipop extension](https://energylollipop.com/) for California emissions.

## Check the starter popup

The browser check opens `5-browser-extension/start/dist/index.html` from the
repository root. To serve the repository manually, run
`python3 -m http.server 8000` at the root and open
`http://127.0.0.1:8000/5-browser-extension/start/dist/index.html`. The check
starts and stops its own local server, launches Chromium in a fresh context,
and records a screenshot and expected/actual results under
`work/R59-T046/`.

Install the locked browser-test dependency and Chromium once:

```sh
npm ci --prefix tests/course
npx --prefix tests/course playwright install chromium
```

Run the check with:

```sh
node tests/course/r59-t046.mjs
```

The current starter popup has a title, an introductory heading, and the bundled
“plants and people” image. The check verifies the image's accessible name,
successful load, intrinsic size (800 × 487), and centered desktop layout, and
rejects page errors, browser-console errors, or failed requests. The starter
`main.js` and `background.js` are placeholders; this page does not currently
implement a form, background message handler, or icon-update lifecycle. The
check therefore documents and protects the real popup baseline; it does not
claim to test lifecycle behavior that is absent from this starter page.

