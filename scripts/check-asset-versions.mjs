// Cache-busting check for local CSS/JS referenced as "file.css?v=...".
// The live site caches these files, so:
//  1. every page must reference a given file with the same ?v= (no page left on an old copy), and
//  2. if a file changed on this branch compared with origin/main, its ?v= must change too.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname, relative, normalize } from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const SKIP = new Set(['node_modules', 'tools', '.git', '.claude', 'test-results', 'playwright-report', '.continue']);
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? (SKIP.has(e.name) ? [] : walk(join(d, e.name))) : e.name.endsWith('.html') ? [join(d, e.name)] : []);

function versions(read) {
  const map = new Map(); // asset path -> Map(version -> [pages])
  for (const page of walk(ROOT)) {
    const html = read(page);
    if (html == null) continue;
    for (const m of html.matchAll(/(?:href|src)="([^"?#]+\.(?:css|js))\?v=([^"&]+)"/g)) {
      if (/^(https?:)?\/\//.test(m[1])) continue;
      const asset = normalize(m[1].startsWith('/') ? m[1].slice(1) : relative(ROOT, join(dirname(page), m[1])));
      if (!map.has(asset)) map.set(asset, new Map());
      const byVer = map.get(asset);
      if (!byVer.has(m[2])) byVer.set(m[2], []);
      byVer.get(m[2]).push(relative(ROOT, page));
    }
  }
  return map;
}

const problems = [];
const now = versions(p => readFileSync(p, 'utf8'));
for (const [asset, byVer] of now) {
  if (byVer.size > 1) {
    const list = [...byVer].map(([v, pages]) => `v=${v} on ${pages.length} page(s), e.g. ${pages[0]}`).join('; ');
    problems.push(`${asset} is referenced with ${byVer.size} different versions: ${list}`);
  }
}

// Part 2: compare with origin/main when it is available (CI and local branches).
let base = null;
try { execSync('git rev-parse --verify --quiet origin/main', { cwd: ROOT, stdio: 'ignore' }); base = 'origin/main'; } catch {}
if (base) {
  const changed = execSync(`git diff --name-only ${base}...HEAD; git diff --name-only`, { cwd: ROOT, encoding: 'utf8' })
    .split('\n').filter(f => /\.(css|js)$/.test(f));
  const show = p => { try { return execSync(`git show ${base}:${relative(ROOT, p)}`, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
  const before = versions(show);
  for (const asset of new Set(changed)) {
    const was = before.get(asset), is = now.get(asset);
    if (!was || !is) continue;
    const shared = [...is.keys()].filter(v => was.has(v));
    if (shared.length) problems.push(`${asset} changed since ${base} but pages still use ?v=${shared[0]}. Bump the version on every page that links it.`);
  }
} else {
  console.log('(origin/main not available: skipped the changed-file check)');
}

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`Asset versions OK: ${now.size} versioned files.`);
