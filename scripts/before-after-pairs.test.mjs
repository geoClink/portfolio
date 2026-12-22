// Fails when a before/after image pair on a page is the same file twice (byte-identical),
// so a case study can never claim a change its pictures don't show.
// A pair is either two images in one `ds-pair` / `ds-grid-pair` block, or `x-before.ext` and `x-after.ext`
// on the same page. Runs with `node --test <this file>`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pages = readdirSync(root).filter((f) => f.endsWith('.html'));
const hash = (src) => createHash('sha256').update(readFileSync(join(root, src))).digest('hex');
const srcs = (html) => [...html.matchAll(/<img\b[^>]*\bsrc="([^"?#]+)/g)].map((m) => m[1]).filter((s) => !/^(https?:|data:)/.test(s));

function pairsOn(html) {
  const pairs = [];
  for (const m of html.matchAll(/<div class="ds-(?:grid-)?pair\b[^"]*">([\s\S]*?)<\/div>/g)) {
    const imgs = srcs(m[1]);
    for (let i = 0; i < imgs.length; i++) for (let j = i + 1; j < imgs.length; j++) pairs.push([imgs[i], imgs[j]]);
  }
  const all = new Set(srcs(html));
  for (const s of all) {
    const after = s.replace(/-before(\.\w+)$/, '-after$1');
    if (after !== s && all.has(after)) pairs.push([s, after]);
  }
  return pairs;
}

test('no before/after image pair is the same file twice', () => {
  const same = [];
  for (const page of pages) {
    for (const [a, b] of pairsOn(readFileSync(join(root, page), 'utf8'))) {
      if (!existsSync(join(root, a)) || !existsSync(join(root, b))) continue; // missing files are check-links' job
      if (hash(a) === hash(b)) same.push(`${page}: ${a} = ${b}`);
    }
  }
  assert.deepEqual(same, [], `These pairs are byte-identical, so they can't show a change:\n${same.join('\n')}`);
});

test('the pair check catches identical files', () => {
  const html = '<div class="ds-pair"><figure><img src="x-before.webp"></figure><figure><img src="x-after.webp"></figure></div>';
  assert.deepEqual(pairsOn(html), [['x-before.webp', 'x-after.webp'], ['x-before.webp', 'x-after.webp']]);
});
