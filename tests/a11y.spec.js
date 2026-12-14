// Accessibility (axe-core, WCAG 2.2 A/AA) on every core page and case study.
// Known issues live in tests/a11y-baseline.json; a test fails only when a page gets a new serious
// or critical violation, or more instances of one. After fixing issues, refresh the baseline with:
//   UPDATE_A11Y_BASELINE=1 npx playwright test tests/a11y.spec.js --project=desktop --workers=1
import AxeBuilder from '@axe-core/playwright';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { test, expect, CASE_STUDIES, CORE_PAGES } from './helpers.js';

const BASELINE = new URL('./a11y-baseline.json', import.meta.url);
const UPDATE = !!process.env.UPDATE_A11Y_BASELINE;
const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : {};
const found = {};

test.describe.configure({ mode: UPDATE ? 'serial' : 'parallel' });

for (const name of [...CORE_PAGES, ...CASE_STUDIES]) {
  test(`${name} has no new accessibility violations`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'run once, at desktop size');
    await page.goto(`/${name}.html`);
    await page.waitForLoadState('load');
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .exclude('iframe')
      .analyze();
    const serious = violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
    const counts = Object.fromEntries(serious.map(v => [v.id, v.nodes.length]));
    if (UPDATE) { found[name] = counts; return; }
    const known = baseline[name] || {};
    const worse = serious.filter(v => v.nodes.length > (known[v.id] || 0))
      .map(v => `${v.id} (${v.impact}): ${v.nodes.length} vs baseline ${known[v.id] || 0} — ${v.help}\n    e.g. ${v.nodes[0].target.join(' ')}`);
    expect(worse, `new accessibility problems on ${name}`).toEqual([]);
  });
}

test.afterAll(() => {
  if (!UPDATE || !Object.keys(found).length) return;
  const merged = { ...baseline, ...found };
  const sorted = Object.fromEntries(Object.keys(merged).sort().map(k => [k, merged[k]]));
  writeFileSync(BASELINE, JSON.stringify(sorted, null, 2) + '\n');
});
