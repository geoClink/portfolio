// Draws link-preview images (1200x630) for case studies into assets/images/og/.
// Needs Google Chrome and a connection (fonts come from Google Fonts):
//   node tools/og/make.mjs            all cards below
//   node tools/og/make.mjs salon-co   just one
// After redrawing an image, raise ?v= on its og:image and twitter:image links so apps fetch the new one.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const IMG = new URL('../../assets/images/', import.meta.url);
// name: [title, line, tint, accent, screenshots] - one wide screenshot, or two phone screenshots
const CARDS = {
  'grand-river-grill': ['Grand River Grill', 'Online ordering for a Detroit restaurant', '#fdeee0', '#a8480c', ['grand-river-grill/home-800w.webp']],
  'detroit-sports-chatbot': ['Detroit Sports Chatbot', 'An AI agent with live scores for four Detroit teams', '#e6f0fb', '#0b5a9c', ['detroit-sports-chatbot/chat-800w.webp']],
  'landscape-co': ['The Landscape Co.', 'A website for a garden design studio', '#eaf3e3', '#33691e', ['thelandscapeco/screenshot-home.png']],
  'quiet-corner': ['Quiet Corner', 'A map of calm places in Metro Detroit', '#e4f0ee', '#1f5f5b', ['quiet-corner/home.webp']],
  'knot': ['Small Business Suite', 'One platform behind every client site I run', '#f0ecfd', '#5b34c4', ['knot/lead-admin-dashboard.jpg']],
  'knotemployee': ['Employee Scheduler', 'Shifts, time off and team messages on iPhone', '#f7eee6', '#8a4a2b', ['knotemployee/managerhome.webp', 'knotemployee/employeehome.webp']],
  'salon-co': ['The Salon Co.', 'Online booking and deposits for a hair salon', '#e6efeb', '#1f5a48', ['thesalonco/screenshot-home.png']],
  'sports-bar-co': ['The Sports Bar Co.', 'Table booking, events and live games', '#fdf1d8', '#8a5a00', ['thesportsbarco/screenshot-happyhour.png']],
  'bakery-co': ['The Bakery Co.', 'Online ordering and admin for a bakery', '#f8ecdf', '#8f4f14', ['thebakeryco/screenshot-home.png']],
};

const dataUrl = async (path) => {
  const type = { '.jpg': 'jpeg', '.png': 'png', '.webp': 'webp' }[extname(path)];
  return `data:image/${type};base64,${(await readFile(new URL(path, IMG))).toString('base64')}`;
};

const page_html = ([title, line, tint, accent], shots) => `<!DOCTYPE html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,800&family=Inter:wght@500;700&display=block">
<style>
body { margin: 0; width: 1200px; height: 630px; position: relative; overflow: hidden; background: ${tint}; color: #141414; font-family: Inter, sans-serif; }
.copy { position: absolute; left: 68px; top: 84px; width: 450px; }
.kicker { margin: 0; font-size: 25px; font-weight: 700; color: ${accent}; }
h1 { margin: 12px 0 18px; font: 800 60px/1.04 Archivo, sans-serif; font-stretch: 125%; letter-spacing: -.02em; }
.line { margin: 0; font-size: 28px; line-height: 1.36; font-weight: 500; color: #3a3a3a; text-wrap: balance; }
.by { position: absolute; left: 68px; bottom: 56px; margin: 0; font-size: 21px; color: #4a4a4a; }
.by b { color: #141414; }
.shot { position: absolute; right: 56px; top: 118px; width: 600px; height: 375px; border-radius: 20px; object-fit: cover; object-position: top; box-shadow: 0 0 0 1px rgb(0 0 0 / .1), 0 24px 60px rgb(0 0 0 / .2); }
.phone { position: absolute; box-sizing: border-box; width: 244px; height: 528px; top: 51px; border: 8px solid #1c1c1e; border-radius: 42px; object-fit: cover; object-position: top; box-shadow: 0 24px 60px rgb(0 0 0 / .25); }
.phone:nth-of-type(1) { right: 344px; transform: rotate(-4deg); }
.phone:nth-of-type(2) { right: 84px; transform: rotate(4deg); }
</style>
<div class="copy"><p class="kicker">Case study</p><h1>${title}</h1><p class="line">${line}</p></div>
${shots.map((s) => `<img class="${shots.length > 1 ? 'phone' : 'shot'}" src="${s}">`).join('')}
<p class="by"><b>George Clinkscales Jr.</b> · georgeclinkscalesdev.com</p>`;

const only = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [name, card] of Object.entries(CARDS)) {
  if (only.length && !only.includes(name)) continue;
  await page.setContent(page_html(card, await Promise.all(card[4].map(dataUrl))), { waitUntil: 'networkidle' });
  // Long words must not run under the screenshot: shrink the title until it fits its column.
  await page.evaluate(async () => {
    await document.fonts.ready;
    const h = document.querySelector('h1'); let size = 60;
    while (h.scrollWidth > h.clientWidth && size > 36) h.style.fontSize = `${--size}px`;
  });
  await page.screenshot({ path: new URL(`og/${name}.jpg`, IMG).pathname, type: 'jpeg', quality: 88 });
  console.log(`Drew og/${name}.jpg`);
}
await browser.close();
