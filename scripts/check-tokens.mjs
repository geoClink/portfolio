// Design-system guard: no raw colours or sizes in the site's CSS outside the token blocks.
// Checks the stylesheets, <style> blocks and style="" attributes in pages. Token blocks are :root
// rules that only define custom properties. Allowed: comments, @media / @container lines (CSS can't
// read variables there), @font-face, inline SVG artwork. Not covered on purpose: the admin demo app,
// the Prism code theme (syntax colours are content) and linkedin-banner.html (an image render page).
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const SKIP = new Set(['node_modules', 'tools', 'tests', 'test', '.git', '.claude', 'test-results', 'playwright-report', 'admin-demo', 'vendor']);
const SKIP_FILES = /(^|\/)(linkedin-banner\.html|google[^/]*\.html|prism-[^/]*\.css)$/;
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (SKIP.has(e.name) ? [] : walk(join(d, e.name))) : /\.(css|html)$/.test(e.name) ? [join(d, e.name)] : []);
const RAW = /(?<![\w&(#-])#[0-9a-fA-F]{3,8}\b|\brgba?\(|(?<![\w.#-])\d*\.?\d+(?:px|r?em)\b/g;

function check(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@font-face\s*\{[^}]*\}/g, '')
    .replace(/(^|[\s,}]):root\s*\{(\s*--[\w-]+\s*:[^;{}]*;?)*\s*\}/g, '$1')
    .split('\n').filter((l) => !/@media|@container/.test(l))
    .flatMap((l) => (l.match(RAW) || []).map((v) => `${v}  in  ${l.trim().slice(0, 90)}`));
}

const hits = [];
for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file);
  if (SKIP_FILES.test(rel)) continue;
  let text = readFileSync(file, 'utf8');
  if (rel.endsWith('.html')) {
    text = text.replace(/<svg[\s\S]*?<\/svg>/g, '');
    text = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n') + '\n'
      + [...text.matchAll(/\sstyle="([^"]*)"/g)].map((m) => m[1]).join('\n');
  }
  for (const h of check(text)) hits.push(`${rel}: ${h}`);
}
if (hits.length) {
  console.error(`${hits.length} raw values; use a token from a :root block instead:\n${hits.slice(0, 60).join('\n')}`);
  process.exit(1);
}
console.log('tokens: no raw colours or sizes outside the token blocks');
