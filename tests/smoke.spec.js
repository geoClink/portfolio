import { test, expect, CASE_STUDIES, CORE_PAGES } from './helpers.js';

for (const name of [...CORE_PAGES, ...CASE_STUDIES]) {
  test(`${name} loads cleanly`, async ({ page }) => {
    const res = await page.goto(`/${name}.html`);
    expect(res.status(), 'HTTP status').toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page).toHaveTitle(/\S/);
    // Scroll through so lazy images and scripts run, then check nothing broke.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 2) { scrollTo(0, y); await new Promise(r => setTimeout(r, 25)); }
    });
    await page.waitForLoadState('load');
    expect(page.problems, 'page errors and failed local requests').toEqual([]);
    // Nothing should make the page scroll sideways.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, 'horizontal overflow (px)').toBeLessThanOrEqual(1);
  });
}
