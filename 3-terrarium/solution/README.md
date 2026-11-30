# My Terrarium: A project to learn about HTML, CSS, and DOM manipulation using JavaScript 🌵🌱

A small drag and drop code-meditation. With a little HTML, JS and CSS, you can build a web interface, style it, and add an interaction.

![my terrarium](../images/screenshot_gray.png)

## Credits

Written with ♥️  by [Jen Looper](https://www.twitter.com/jenlooper)

The terrarium created via CSS was inspired by Jakub Mandra's glass jar [codepen](https://codepen.io/Rotarepmi/pen/rjpNZY).

The artwork was hand drawn by [Jen Looper](http://jenlooper.com) using Procreate.

## Deploy your Terrarium

You can deploy, or publish your terrarium to the web using Azure Static Web Apps. 

1. Fork this repo

2. Press this button

[![Deploy to Azure button](https://aka.ms/deploytoazurebutton)](https://portal.azure.com/?feature.customportal=false&WT.mc_id=academic-77807-sagibbon#create/Microsoft.StaticApp)

3. Walk through the wizard creating your app. Make sure you set the app root to either be `/solution` or the root of your codebase. There's no API in this app, so don't worry about adding that. A .github folder will be created in your forked repo that will help Azure Static Web Apps' build service build and publish your app to a new URL.



## Run the layout check (R59-T041)

The terrarium page is covered by a Playwright regression test that
checks the layout at 1280x800 and 360x800, including drag/drop of the
plants. From the repository root:

```bash
cd tests && npm install && npx playwright install chromium
cd .. && node tests/course/r59-t041.mjs
```

Expected result: 31/31 checks pass, exit code 0. The test also
documents a fixed layout defect: at 360px the right-side plants stuck
out 7px past the viewport because `.plant { max-width: 150% }`
outgrew the 15%-wide side containers; the fix caps plant width at
100% of the holder. Evidence is in `work/R59-T041/`.
