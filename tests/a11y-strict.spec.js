// Strict accessibility: axe WCAG 2.2 AA, 44px touch targets, 12px text, no sideways scroll.
// No baseline: every problem fails. Rules live in tests/strictA11y.js (same file in every site).
import { test, expect, CASE_STUDIES, CORE_PAGES } from './helpers.js';
import { strictProblems, SIZES } from './strictA11y.js';

const STAMPED = ['stamped-app', 'stamped-cities/index', 'stamped-cities/detroit', 'stamped-colleges/arizona-state-university'];
const LEGAL = ['privacy', 'accessibility'];

for (const name of [...CORE_PAGES, ...CASE_STUDIES, ...STAMPED, ...LEGAL]) {
  for (const size of SIZES) {
    for (const scheme of ['light', 'dark']) {
      test(`${name} at ${size.name} ${scheme} meets strict accessibility`, async ({ page, isMobile }) => {
        test.skip(isMobile, 'sizes are set here; run in the desktop project only');
        await page.setViewportSize(size);
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
        await page.goto(`/${name}.html`);
        await page.waitForLoadState('load');
        expect(await strictProblems(page)).toEqual([]);
      });
    }
  }
}
