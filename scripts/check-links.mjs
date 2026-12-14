// Offline link check: every local href/src/srcset/poster in every page must point
// at a file that exists, and #anchors must match an id on the target page.
// External (http, mailto, tel...) links are skipped so CI never flakes on someone else's site.
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const SKIP_DIRS = new Set(['node_modules', 'tools', '.git', '.claude', 'test-results', 'playwright-report', '.continue']);

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : htmlFiles(join(dir, e.name));
    return e.name.endsWith('.html') ? [join(dir, e.name)] : [];
  });
}

const stripNonMarkup = s => s
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<script\b[\s\S]*?<\/script>/gi, m => /type="application\/ld\+json"/.test(m) ? '' : m.replace(/>[\s\S]*<\/script>$/i, '></script>'));

const idCache = new Map();
function idsOf(file) {
  if (!idCache.has(file)) {
    const s = readFileSync(file, 'utf8');
    idCache.set(file, new Set([...s.matchAll(/\b(?:id|name)="([^"]+)"/g)].map(m => m[1])));
  }
  return idCache.get(file);
}

function resolveTarget(fromFile, url) {
  const clean = decodeURI(url.split('#')[0].split('?')[0]);
  if (!clean) return fromFile;
  let p = clean.startsWith('/') ? join(ROOT, clean) : join(dirname(fromFile), clean);
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  else if (!existsSync(p) && existsSync(p + '.html')) p += '.html'; // clean URLs (/privacy)
  return p;
}

const problems = [];
const files = htmlFiles(ROOT);
for (const file of files) {
  const src = stripNonMarkup(readFileSync(file, 'utf8'));
  const urls = [];
  for (const m of src.matchAll(/\s(?:href|src|poster|data-src|data-poster|data-qr)="([^"]*)"/g)) urls.push(m[1]);
  for (const m of src.matchAll(/\ssrcset="([^"]*)"/g)) urls.push(...m[1].split(',').map(s => s.trim().split(/\s+/)[0]));
  for (const raw of urls) {
    const url = raw.replace(/&amp;/g, '&').trim();
    if (!url || /^(https?:|mailto:|tel:|sms:|data:|javascript:|blob:|#$)/i.test(url) || url.startsWith('//') || url.includes('${')) continue;
    const target = resolveTarget(file, url);
    const rel = relative(ROOT, file);
    if (!existsSync(target)) { problems.push(`${rel}: missing file ${url}`); continue; }
    const hash = url.includes('#') ? decodeURIComponent(url.split('#')[1]) : '';
    if (hash && target.endsWith('.html') && !idsOf(target).has(hash)) problems.push(`${rel}: no #${hash} in ${relative(ROOT, target)}`);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} broken link(s) in ${files.length} pages.`);
  process.exit(1);
}
console.log(`Links OK: ${files.length} pages checked.`);
