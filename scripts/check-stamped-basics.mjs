// Stamped! website basics (standards 5 + 16, 2026-12-21): favicon set + web manifest, share card,
// MobileApplication JSON-LD, and the Stamped section of llms.txt. Exit 1 on any problem.
import { readFileSync, existsSync } from 'node:fs';
import { globSync } from 'node:fs';

const problems = [];
// stamped-appstore.html is a noindex redirect kept for the old App Store privacy link
const pages = globSync('stamped-app*.html').filter((p) => p !== 'stamped-appstore.html').concat(['stamped-colleges.html']);
const manifest = JSON.parse(readFileSync('stamped.webmanifest', 'utf8'));
for (const size of ['192x192', '512x512']) {
  const icon = manifest.icons.find((i) => i.sizes === size);
  if (!icon) problems.push(`stamped.webmanifest: no ${size} icon`);
  else if (!existsSync(icon.src.replace(/^\//, ''))) problems.push(`stamped.webmanifest: ${icon.src} missing`);
}
for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  const need = {
    'web manifest': /<link rel="manifest" href="stamped\.webmanifest"/,
    'icon': /<link rel="icon"/,
    '180px apple-touch-icon (PNG)': /<link rel="apple-touch-icon" href="[^"]+\.png" sizes="180x180"/,
    'theme-color': /<meta name="theme-color"/,
    'og:image': /<meta property="og:image"/,
    'twitter:card': /<meta name="twitter:card"/,
    'canonical': /<link rel="canonical"/,
  };
  for (const [what, re] of Object.entries(need)) if (!re.test(html)) problems.push(`${page}: no ${what}`);
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const app = blocks.map((b) => { try { return JSON.parse(b); } catch { problems.push(`${page}: JSON-LD doesn't parse`); return null; } })
    .flatMap((d) => (d && d['@graph']) || [d]).find((d) => d && d['@type'] === 'MobileApplication');
  if (!app) problems.push(`${page}: no MobileApplication JSON-LD`);
  else for (const field of ['name', 'operatingSystem', 'applicationCategory', 'offers']) if (!app[field]) problems.push(`${page}: MobileApplication has no ${field}`);
}
if (!existsSync('404.html')) problems.push('no 404.html');
if (!readFileSync('llms.txt', 'utf8').includes('## Stamped! A City Passport (app)')) problems.push('llms.txt: no Stamped section');

for (const p of problems) console.log('FAIL', p);
console.log(`Stamped basics: ${pages.length} pages, ${problems.length} problems`);
process.exit(problems.length ? 1 : 0);
