// Check 11 "Translation layout" (tally-web docs/TOKENS_PASS_CHECKLIST.md). The Stamped pages ship in 9 languages,
// none right-to-left. Each is rendered in every language at 390px and 1280px: French is the longest text, German
// has the longest words. The English-only core pages and case studies are rendered with pseudo-long text (each
// word 40% longer with accents, every fifth a long German compound), as a browser translation would show them.
// Fails on sideways scrolling, text sticking out, clipped or "…" text, a button or link spilling its words,
// and text on top of other text.
import { test, expect } from './helpers.js';
import { CORE_PAGES } from './helpers.js';
import { reflowProblems, overlapProblems, pseudoLong } from './layoutChecks.js';

const LANGS = ['', '-de', '-es', '-fr', '-it', '-ja', '-ko', '-pt', '-zh'];
const STAMPED = ['stamped-app', 'stamped-check-inbox', 'stamped-subscribed'].flatMap((p) => LANGS.map((l) => p + l));
const PSEUDO = [...CORE_PAGES.filter((p) => p !== '404'), 'tally', 'stamped', 'case-studies'].filter((p, i, a) => a.indexOf(p) === i);
const WIDTHS = [390, 1280];

async function open(page, name, width) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`/${name}.html`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  // sections fade in as they scroll into view: show them all, as a reader scrolling down would see them
  await page.evaluate(() => document.querySelectorAll('.fade-in').forEach((el) => el.classList.add('visible')));
  await page.waitForTimeout(700); // their 0.6 s transition
  await page.waitForTimeout(300);
}

// The viewport is set per test, so one project is enough.
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'widths are set per test'));

for (const width of WIDTHS) for (const name of STAMPED) {
  test(`${name} fits at ${width}px`, async ({ page }) => {
    await open(page, name, width);
    expect([...await reflowProblems(page), ...await overlapProblems(page)]).toEqual([]);
  });
}

for (const width of WIDTHS) for (const name of PSEUDO) {
  test(`${name} fits long translated text at ${width}px`, async ({ page }) => {
    await open(page, name, width);
    await pseudoLong(page);
    expect([...await reflowProblems(page), ...await overlapProblems(page)]).toEqual([]);
  });
}
