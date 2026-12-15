// Draws the LinkedIn banner (1584x396, saved at double size) in the Mitten Made look: cherry red, contour lines, white shoreline.
//   node tools/og/linkedin-banner.mjs
// The contour lines come from the mitten-made-software repo beside this one.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const contours = await readFile(new URL('../../../mitten-made-software/src/contours.svg', import.meta.url), 'utf8');
const html = `<!DOCTYPE html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&display=block">
<style>
body { margin: 0; width: 1584px; height: 396px; position: relative; overflow: hidden; background: #b3122e; color: #fff; font-family: "Bricolage Grotesque", sans-serif; }
.contours { position: absolute; left: 0; top: 50%; width: 100%; height: auto; transform: translateY(-50%); }
.contours path { fill: none; stroke: rgb(255 255 255 / .24); stroke-width: 1.3; }
/* LinkedIn covers the bottom left with the profile photo, so the words stay to the right */
.copy { position: absolute; left: 560px; top: 74px; }
h1 { margin: 0; font: 400 92px/1 Anton, sans-serif; letter-spacing: .005em; white-space: nowrap; }
p { margin: 20px 0 0; font-size: 35px; font-weight: 700; letter-spacing: -.01em; }
p span { display: block; margin-top: 6px; font-size: 28px; font-weight: 500; }
.shore { position: absolute; left: 0; bottom: 0; width: 100%; height: 84px; }
</style>
${contours}
<div class="copy"><h1>George Clinkscales Jr.</h1><p>Full-stack, iOS &amp; Android engineer<span>Detroit, Michigan</span></p></div>
<svg class="shore" viewBox="0 0 1200 90" preserveAspectRatio="none"><path fill="#fff" d="M0 90V40C60 18 120 18 180 34s130 28 200 12 140-32 220-20 150 36 230 24 140-32 210-24 110 20 160 12V90z"/></svg>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1584, height: 396 }, deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: new URL('linkedin-banner.png', import.meta.url).pathname });
await browser.close();
