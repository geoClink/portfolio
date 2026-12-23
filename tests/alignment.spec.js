// Text in a case-study section starts on one left edge (site-polish checklist 12, 22 Dec 2026).
// Headings, paragraphs, list items and notes with a left line must start their text where the
// section's paragraphs start, so a line or padding can't push text a few pixels in. Quotes and
// panel bodies are skipped (see EXEMPT); so is a heading's accent bar (h3/h4 are not checked).
import { readdirSync, readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const root = new URL('..', import.meta.url);
const PAGES = readdirSync(root).filter((f) => f.endsWith('.html') && readFileSync(new URL(f, root), 'utf8').includes('assets/css/case-study.css'));
// Quotes are indented on purpose; so are the bodies of Read more / Full details panels, which have their own line.
const EXEMPT = 'blockquote, blockquote *, .tech-details-body *';

for (const file of PAGES) {
  test(`${file}: section text starts on the paragraphs' edge`, async ({ page }) => {
    await page.goto(`/${file}`, { waitUntil: 'domcontentloaded' });
    const off = await page.evaluate((exempt) => {
      const bad = [];
      // Every section shares one column. The edge comes from the page's first plain paragraph
      // (visible, no left line of its own), so sections with only a demo and its note are checked too.
      const plain = (p) => p.getClientRects().length && getComputedStyle(p).borderLeftStyle === 'none';
      const para = [...document.querySelectorAll('.case-section > p')].find(plain);
      if (!para) return bad;
      const edge = para.getBoundingClientRect().left;
      for (const section of document.querySelectorAll('.case-section')) {
        for (const el of section.querySelectorAll('p, li')) {
          if (el.matches(exempt) || !el.getClientRects().length || !el.textContent.trim()) continue;
          const cs = getComputedStyle(el);
          const line = parseFloat(cs.borderLeftWidth);
          if (cs.borderLeftStyle === 'none' || !line || parseFloat(cs.borderTopWidth)) continue; // only left-line notes and lists
          const start = el.getBoundingClientRect().left + line + parseFloat(cs.paddingLeft);
          if (Math.abs(start - edge) > 1) bad.push(`#${section.id} ${el.tagName.toLowerCase()}.${[...el.classList].join('.')} starts ${Math.round(start - edge)}px off "${el.textContent.trim().slice(0, 40)}"`);
        }
      }
      return [...new Set(bad)];
    }, EXEMPT);
    expect(off).toEqual([]);
  });
}
