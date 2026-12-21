// Section 8 standards in the browser (tally-web docs/TOKENS_PASS_CHECKLIST.md):
// 12 consent before analytics, 10 the CSP from scripts/security-headers.json holds, 8 error/offline,
// 9 keyboard only, 3 reduced motion, large text (320px, 200% text), 2 page weight budgets.
// Other sites are never reached: their requests are recorded, then stopped.
import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { CASE_STUDIES, CORE_PAGES } from './helpers.js';

const STAMPED = ['stamped-app', 'stamped-cities/index', 'stamped-cities/detroit', 'stamped-colleges/arizona-state-university'];
const PAGES = [...CORE_PAGES, ...CASE_STUDIES, ...STAMPED];
const CSP = JSON.parse(readFileSync(new URL('../scripts/security-headers.json', import.meta.url), 'utf8'))['Content-Security-Policy'];
const TRACKING = /googletagmanager|google-analytics|analytics\.google|clarity\.ms|bing\.com|goatcounter|zgo\.at|doubleclick|facebook|hotjar|segment/;
const url = (name) => `/${name}.html`;

// A page served with the real CSP, outside requests recorded and stopped, CSP violations collected.
const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL).origin;
    page.outside = [];
    await page.route('**/*', async (route) => {
      const req = route.request();
      if (!req.url().startsWith(origin)) { page.outside.push(req.url()); return route.abort(); }
      if (/\.(mp4|webm|mov)(\?|$)/.test(req.url())) return route.abort();
      if (req.resourceType() !== 'document') return route.continue();
      const res = await route.fetch();
      return route.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } });
    });
    await page.addInitScript(() => {
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
    });
    await use(page);
  },
});
const declined = (page) => page.addInitScript(() => { try { localStorage.setItem('gc_analytics_consent', 'denied'); } catch {} });

test.describe('12 consent before analytics, and the CSP holds', () => {
  for (const name of PAGES) {
    test(`${name}: no tracking before a choice, no CSP violations`, async ({ page, context }, info) => {
      test.skip(info.project.name !== 'desktop', 'same pages on both sizes');
      await page.goto(url(name), { waitUntil: 'load' });
      await page.waitForTimeout(400);
      expect(page.outside.filter((u) => TRACKING.test(u)), 'tracking before consent').toEqual([]);
      expect((await context.cookies()).map((c) => c.name), 'cookies before consent').toEqual([]);
      expect(await page.evaluate(() => window.__csp)).toEqual([]);
    });
  }

  test('Accept loads Google Analytics, Clarity and GoatCounter, within the CSP', async ({ page }) => {
    await page.goto(url('index'));
    await page.getByRole('button', { name: /accept/i }).click();
    await expect.poll(() => page.outside.join(' ')).toMatch(/googletagmanager/);
    await expect.poll(() => page.outside.join(' ')).toMatch(/gc\.zgo\.at/);
    expect(page.outside.join(' ')).toMatch(/clarity\.ms/);
    expect(await page.evaluate(() => window.__csp)).toEqual([]);
  });

  test('Decline sends nothing, here or on the next page', async ({ page }) => {
    await page.goto(url('index'));
    await page.getByRole('button', { name: /decline/i }).click();
    await page.goto(url('about'));
    await page.waitForTimeout(300);
    expect(page.outside.filter((u) => TRACKING.test(u))).toEqual([]);
  });
});

test.describe('8 error and offline', () => {
  async function fill(page) {
    await declined(page);
    await page.goto(url('contact'));
    await page.locator('#name').fill('Pat Smith');
    await page.locator('#email').fill('pat@example.com');
    await page.locator('#message').fill('A question about an app.');
  }

  test('contact form offline: clear message, typing kept, can send again', async ({ page, context }) => {
    await fill(page);
    await context.setOffline(true);
    await page.locator('#form-submit').click();
    await expect(page.locator('#form-error')).toHaveText(/offline.*Send Message again/i);
    await expect(page.locator('#message')).toHaveValue('A question about an app.');
    await expect(page.locator('#form-submit')).toBeEnabled();
  });

  test('contact form server error: plain message, never a raw error', async ({ page }) => {
    await fill(page);
    await page.unroute('**/*');
    await page.route(/webplatform-api/, (r) => r.fulfill({ status: 500, contentType: 'text/html', body: '<h1>500</h1>' }));
    await page.locator('#form-submit').click();
    await expect(page.locator('#form-error')).toHaveText(/didn't send.*try again/i);
    await expect(page.locator('#form-submit')).toBeEnabled();
  });

  test('live-site embed offline: says so and keeps the screenshot', async ({ page, context, isMobile }) => {
    test.skip(isMobile, 'phones open the live site in a new tab instead');
    await declined(page);
    await page.goto(url('mitten-made'));
    const button = page.locator('.embed-facade-btn').first();
    await button.scrollIntoViewIfNeeded();
    await context.setOffline(true);
    await button.click();
    await expect(button).toHaveText(/offline/i);
    await expect(page.locator('.embed-facade').first()).toBeVisible();
  });
});

test.describe('9 keyboard only', () => {
  for (const name of [...CORE_PAGES, ...CASE_STUDIES, 'stamped-app', 'stamped-cities/detroit']) {
    test(`${name}: Tab reaches every control with a visible ring and never gets stuck`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'keyboard use is a desktop thing');
      await declined(page);
      await page.goto(url(name));
      const total = await page.locator('a[href]:visible, button:not([disabled]):visible, input:not([type=hidden]):visible, select:visible, textarea:visible, summary:visible, [tabindex="0"]:visible').count();
      const seen = new Set();
      let wrapped = false;
      for (let i = 0; i < Math.min(total + 5, 250); i++) {
        await page.keyboard.press('Tab');
        const f = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          if (el.tagName === 'IFRAME') return { id: 'iframe', ring: true, visible: true };
          const r = el.getBoundingClientRect();
          const drawn = (cs) => (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2) || /[1-9]\d*px/.test(cs.boxShadow);
          const styles = [getComputedStyle(el), getComputedStyle(el, '::before'), getComputedStyle(el, '::after')];
          for (let p = el.parentElement, n = 0; p && n < 3; p = p.parentElement, n++) styles.push(getComputedStyle(p));
          return { id: el.outerHTML.slice(0, 100), ring: styles.some(drawn), visible: r.width > 0 && r.height > 0 };
        });
        if (!f) { wrapped = true; break; }
        if (seen.has(f.id) && seen.size > 1) { wrapped = true; break; }
        seen.add(f.id);
        expect(f.ring, `no visible focus ring on ${f.id}`).toBe(true);
        expect(f.visible, `focus went to something hidden: ${f.id}`).toBe(true);
      }
      expect(wrapped || seen.size >= Math.min(total, 240) - 2, `Tab got stuck after ${seen.size} of ${total}`).toBe(true);
    });
  }

  test('phone menu closes with Escape', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'the menu button shows on phones');
    await declined(page);
    await page.goto(url('index'));
    const toggle = page.locator('[aria-controls][aria-expanded]').first();
    test.skip((await toggle.count()) === 0, 'no menu button');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});

test.describe('3 reduced motion', () => {
  for (const name of PAGES) {
    test(`${name}: nothing moves when the visitor asks for less motion`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'same CSS on both sizes');
      await declined(page);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(url(name));
      await page.waitForTimeout(500);
      const moving = await page.evaluate(() => document.getAnimations()
        .filter((a) => a.playState === 'running' && (a.effect?.getTiming().duration ?? 0) > 50)
        .map((a) => `${a.animationName || a.transitionProperty || 'animation'} on ${a.effect?.target?.className || a.effect?.target?.tagName}`));
      expect(moving).toEqual([]);
      const playing = await page.evaluate(() => [...document.querySelectorAll('video')].filter((v) => !v.paused).map((v) => v.currentSrc));
      expect(playing, 'videos playing under reduced motion').toEqual([]);
    });
  }
});

test.describe('large text', () => {
  for (const name of PAGES) {
    test(`${name}: fits 320px wide, and 200% text scales and fits`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'sets its own sizes');
      await declined(page);
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto(url(name));
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(await overflow(), 'sideways scroll at 320px').toBeLessThanOrEqual(1);
      await page.setViewportSize({ width: 1280, height: 800 });
      const before = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await page.waitForTimeout(100);
      const after = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
      expect(after / before, 'body text grows with the browser text size').toBeGreaterThan(1.8);
      expect(await overflow(), 'sideways scroll with 200% text').toBeLessThanOrEqual(1);
    });
  }
});

// Per page, measured 2026-12-21 with room to spare. Raise one only on purpose, with the reason in the commit.
// Videos are counted on their own: they stream only while playing and never under reduced motion.
const BUDGET = { totalKB: 1800, scriptKB: 80, imageKB: 1400, largestImageKB: 400, cls: 0.1 }; // highest 2026-12-21 after fixes: see README

test.describe('2 page weight and layout shift', () => {
  for (const name of PAGES) {
    test(`${name}: within budget`, async ({ page }, info) => {
      test.skip(info.project.name !== 'mobile', 'budgets are for phones');
      await declined(page);
      await page.goto(url(name), { waitUntil: 'load' });
      await page.waitForTimeout(300);
      const m = await page.evaluate(() => {
        const kb = (n) => Math.round(n / 1024);
        const size = (r) => r.encodedBodySize || r.transferSize || 0;
        const res = performance.getEntriesByType('resource').filter((r) => !/\.(mp4|webm|mov)(\?|$)/.test(r.name));
        const nav = performance.getEntriesByType('navigation')[0];
        const images = res.filter((r) => r.initiatorType === 'img' || /\.(png|jpe?g|webp|avif|svg|gif)(\?|$)/.test(r.name));
        const scripts = res.filter((r) => r.initiatorType === 'script' || /\.m?js(\?|$)/.test(r.name));
        return {
          totalKB: kb(size(nav) + res.reduce((s, r) => s + size(r), 0)),
          scriptKB: kb(scripts.reduce((s, r) => s + size(r), 0)),
          imageKB: kb(images.reduce((s, r) => s + size(r), 0)),
          largestImageKB: kb(Math.max(0, ...images.map(size))),
        };
      });
      const cls = await page.evaluate(() => new Promise((done) => {
        let total = 0;
        new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) total += e.value; })
          .observe({ type: 'layout-shift', buffered: true });
        setTimeout(() => done(total), 200);
      }));
      info.annotations.push({ type: 'weight', description: JSON.stringify({ ...m, cls }) });
      for (const k of ['totalKB', 'scriptKB', 'imageKB', 'largestImageKB']) expect(m[k], k).toBeLessThanOrEqual(BUDGET[k]);
      expect(cls, 'layout shift').toBeLessThan(BUDGET.cls);
    });
  }
});
