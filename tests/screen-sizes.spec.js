// Every page fits seven widths (320 to 1440) in Chrome's, Safari's and Firefox's engines (screenSizes.js).
import { readdirSync, readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { ENGINES, sizeProblems } from './screenSizes.js';

// Every page in the site's root folder, plus one city page (they share a template). linkedin-banner is a
// fixed-size picture template, not a page for visitors. Redirect pages leave before they can be measured.
const ROOT = new URL('..', import.meta.url);
const redirects = (f) => /http-equiv="refresh"/.test(readFileSync(new URL(f, ROOT), 'utf8'));
const PAGES = [...readdirSync(ROOT).filter((f) => f.endsWith('.html') && f !== 'linkedin-banner.html' && !redirects(f)).map((f) => '/' + f), '/stamped-cities/detroit.html'];

for (const engine of Object.keys(ENGINES)) {
  test(`every page fits every screen size in ${engine}`, async ({ baseURL }) => {
    test.skip(test.info().project.name !== 'desktop', 'opens its own browsers, so once is enough');
    test.setTimeout(600_000); // every page at every size: slow on a busy Mac
    const problems = await sizeProblems(engine, PAGES, async (context, path) => {
      const page = await context.newPage();
      await page.addInitScript(() => localStorage.setItem('gc_analytics_consent', 'denied'));
      await page.route((u) => new URL(u).origin !== new URL(baseURL).origin, (r) => r.abort());
      await page.goto(baseURL + path, { waitUntil: 'load' });
      await page.waitForTimeout(300);
      return page;
    });
    expect(problems).toEqual([]);
  });
}
