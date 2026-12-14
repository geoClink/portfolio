import { test, expect } from './helpers.js';

test('live-site embeds wait for a click', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the live-site previews are desktop-only');
  await page.goto('/inn-co.html');
  const frames = page.locator('iframe[data-src]');
  const count = await frames.count();
  expect(count).toBeGreaterThan(0);
  await expect(page.locator('.embed-facade')).toHaveCount(count);
  for (let i = 0; i < count; i++) expect(await frames.nth(i).getAttribute('src')).toBeNull();
  const btn = page.locator('.embed-facade-btn:visible').first();
  await btn.scrollIntoViewIfNeeded();
  await btn.click();
  await expect(page.locator('iframe[src*="crystallakeresortmi.com"]')).toHaveCount(1);
});

test('Read more toggles open and close', async ({ page }) => {
  await page.goto('/stamped.html');
  const details = page.locator('details.read-more').first();
  await expect(details).not.toHaveAttribute('open', '');
  const summary = details.locator('summary');
  await summary.scrollIntoViewIfNeeded();
  await summary.click();
  await expect(details).toHaveAttribute('open', '');
  const box = await summary.boundingBox();
  expect(box.height, '"Show less" stays visible when open').toBeGreaterThan(10);
  await summary.click();
  await expect(details).not.toHaveAttribute('open', '');
});

test('phone previews link to the real site', async ({ page, isMobile }) => {
  await page.goto('/bakery-spec.html');
  const btn = page.locator('.phone-open-btn').first();
  await expect(btn).toHaveAttribute('href', /^https:\/\//);
  if (isMobile) {
    await expect(btn).toHaveText(/Open the mobile site/);
  } else {
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    const pop = page.locator('.phone-open-pop:not([hidden])');
    await expect(pop).toHaveCount(1);
    await expect(pop.locator('img')).toHaveAttribute('src', /qr-.*\.svg/);
    await page.keyboard.press('Escape');
    await expect(page.locator('.phone-open-pop:not([hidden])')).toHaveCount(0);
  }
});

test('screenshots open full size', async ({ page, isMobile }) => {
  test.skip(isMobile, 'zoom is turned off on phones on purpose');
  await page.goto('/wellness-co.html');
  const shot = page.locator('.cs-wrap-fig .ss-clickable:visible').first();
  await shot.scrollIntoViewIfNeeded();
  await shot.click();
  await expect(page.locator('div[style*="position:fixed"] img, div[style*="position: fixed"] img').last()).toBeVisible();
});

test('mobile menu opens', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'menu button is phone-only');
  await page.goto('/index.html');
  await page.locator('#menuToggle').click();
  await expect(page.locator('#sidebarMenu')).toBeVisible();
  await expect(page.locator('#sidebarMenu a[href="case-studies.html"]')).toBeVisible();
});
