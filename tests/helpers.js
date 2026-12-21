import { test as base, expect } from '@playwright/test';

export const CASE_STUDIES = [
  'bakery-spec', 'beverage-co', 'coastcast', 'design-systems', 'detroit-sports-chatbot', 'grand-river-grill', 'hoops-stats',
  'inn-co', 'javascript-calculator', 'knot', 'knotemployee', 'landscape-co', 'llm-speaker', 'quiet-corner',
  'salon-co', 'shopalong', 'sort-tek', 'sports-bar-co', 'squishy-butter', 'stamped', 'takeflight', 'tally',
  'tripsetta', 'wellness-co',
];
export const CORE_PAGES = ['index', 'about', 'case-studies', 'resume', 'contact', '404'];

// Every test gets a page that only talks to the local server (third-party sites can't flake CI),
// starts with analytics declined, and records uncaught errors and broken local requests.
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL).origin;
    await page.route(url => new URL(url).origin !== origin, route => route.abort());
    // Videos are heavy and not under test; skipping them keeps the local server responsive.
    await page.route(/\.(mp4|webm|mov)(\?|$)/, route => route.abort());
    await page.addInitScript(() => {
      try { localStorage.setItem('gc_analytics_consent', 'denied'); } catch {}
    });
    page.problems = [];
    page.on('pageerror', e => page.problems.push(`uncaught: ${e.message}`));
    page.on('response', r => {
      if (r.url().startsWith(origin) && r.status() >= 400 && !/\.(mp4|webm|mov)(\?|$)/.test(r.url())) page.problems.push(`${r.status()} ${r.url().slice(origin.length)}`);
    });
    page.on('requestfailed', r => {
      const u = r.url();
      if (u.startsWith(origin) && !/\.(mp4|webm|mov)(\?|$)/.test(u) && !/ERR_ABORTED/.test(r.failure()?.errorText || '')) page.problems.push(`failed ${u.slice(origin.length)}: ${r.failure()?.errorText}`);
    });
    await use(page);
  },
});
export { expect };
