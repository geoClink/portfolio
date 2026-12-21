// Screenshots each page and compares it with tests/visual/baselines; fails on a change over 0.2% of pixels.
// Light and dark have their own baselines (the site has a dark mode). Phone mockups get close-ups,
// so a thinned or clipped device frame fails too. Outside requests are stopped, so the shots are the same offline.
import { test, expect } from '@playwright/test';
import { CORE_PAGES } from '../helpers.js';

// Core pages, the main case studies and the Stamped pages: full-page shots of all 36 came to 142 MB, too much for the repo.
// Other case studies share these templates, so a template change still shows up here.
const PAGES = [...CORE_PAGES, 'tally', 'stamped', 'squishy-butter', 'grand-river-grill', 'hoops-stats', 'design-systems', 'stamped-app', 'stamped-cities/detroit'];
const slug = (n) => n.replace(/\//g, '--');

async function settle(page, name, scheme, baseURL) {
  const origin = new URL(baseURL).origin;
  await page.route((u) => new URL(u).origin !== origin, (r) => r.abort());
  await page.route(/\.(mp4|webm|mov)(\?|$)/, (r) => r.abort());
  // The site's fonts use display: optional, which can draw the fallback font when a font arrives a little late.
  // For the shots only, switch to display: block so every run waits for the real fonts.
  await page.route(/\/assets\/fonts\/gf-[^/]+\.css/, async (r) => {
    const res = await r.fetch();
    r.fulfill({ response: res, body: (await res.text()).replace(/font-display:\s*optional/g, 'font-display: block') });
  });
  await page.addInitScript(() => { localStorage.setItem('gc_analytics_consent', 'denied'); Math.random = () => 0; });
  await page.clock.setFixedTime(new Date('2026-12-21T12:00:00-05:00'));
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
  await page.goto(`/${name}.html`);
  await page.evaluate(async () => {
    document.querySelectorAll('img[loading=lazy]').forEach((img) => (img.loading = 'eager'));
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
  });
}

for (const name of PAGES) {
  for (const scheme of ['light', 'dark']) {
    test(`${name} ${scheme}`, async ({ page, baseURL }) => {
      await settle(page, name, scheme, baseURL);
      // Live numbers (Squishy totals) and maps change on their own: hide them from the comparison.
      const mask = [page.locator('video, iframe, [data-live], .stamped-try-map, #squish-total, .squish-count')];
      await expect(page).toHaveScreenshot(`${slug(name)}-${scheme}.png`, { fullPage: true, mask });
    });
  }
  test(`${name} phone mockup close-ups`, async ({ page, baseURL }, info) => {
    test.skip(info.project.name !== '1280', 'close-ups once, at desktop size');
    await settle(page, name, 'light', baseURL);
    const frames = page.locator('.phone-mockup:visible');
    const n = Math.min(await frames.count(), 2);
    test.skip(n === 0, 'no phone mockups on this page');
    for (let i = 0; i < n; i++) {
      await frames.nth(i).scrollIntoViewIfNeeded();
      await expect(frames.nth(i)).toHaveScreenshot(`${slug(name)}-phone-${i + 1}.png`, { mask: [page.locator('video')] });
    }
  });
}
