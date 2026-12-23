// Section 8 standards that can be checked on the files (tally-web docs/TOKENS_PASS_CHECKLIST.md):
// 10 privacy and security, 12 consent (no tracking tag in the HTML), large text (no pt/px body text), 9 tab order.
// The browser halves are in tests/standards.spec.js.   node scripts/check-standards.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const SKIP = new Set(['node_modules', '.git', '.claude', '.lighthouseci', 'test-results', 'playwright-report', '.continue', 'videos', 'images']);
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (SKIP.has(e.name) ? [] : walk(join(d, e.name))) : [join(d, e.name)]);
const all = walk(ROOT);
const rel = (f) => relative(ROOT, f);
const read = (f) => readFileSync(f, 'utf8');
const pages = all.filter((f) => f.endsWith('.html'));
const problems = [];
const fail = (msg) => problems.push(msg);

// 10: security headers file has every header, with a CSP that keeps the basics.
const headers = JSON.parse(read(join(ROOT, 'scripts/security-headers.json')));
const csp = headers['Content-Security-Policy'] || '';
for (const part of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", 'frame-ancestors', 'form-action']) if (!csp.includes(part)) fail(`CSP is missing ${part}`);
if (/script-src[^;]*'unsafe-eval'/.test(csp)) fail('CSP allows unsafe-eval');
if (/script-src[^;]*'unsafe-inline'/.test(csp)) fail("CSP allows 'unsafe-inline' scripts (Observatory takes 20 points off)");
// With no 'unsafe-inline', inline <script> blocks and on*= handlers are blocked: page code goes in assets/js/page/.
for (const f of pages) {
  const html = read(f);
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) if (!/\bsrc=/.test(m[1]) && !/json|importmap/.test(m[1]) && m[2].trim()) fail(`${rel(f)} has an inline <script>; move it to assets/js/page/`);
  for (const m of html.matchAll(/<[a-z][^>]*\son[a-z]+\s*=\s*["']/gi)) fail(`${rel(f)} has an inline handler: ${m[0].slice(0, 80)}`);
  if (/href=["']javascript:/i.test(html)) fail(`${rel(f)} has a javascript: link`);
}
for (const h of ['Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy']) if (!headers[h]) fail(`security-headers.json is missing ${h}`);

// 10: no secrets in code or built files. (The MapKit JS token is public by design: Apple limits it to this domain.)
const SECRET = [
  /sk_(live|test)_[0-9a-zA-Z]{10,}/, /rk_live_[0-9a-zA-Z]{10,}/, /whsec_[0-9a-zA-Z]{10,}/, /AKIA[0-9A-Z]{16}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /gh[pousr]_[0-9A-Za-z]{30,}/, /xox[abpr]-[0-9A-Za-z-]{10,}/, /AIza[0-9A-Za-z_-]{35}/,
  /service_role/, /SUPABASE_SERVICE/, /(api[_-]?key|secret|password)\s*[:=]\s*["'][^"'\s]{16,}["']/i,
];
for (const f of all.filter((f) => /\.(m?js|html|css|json|py|sh|md|txt|xml)$/.test(f) && !f.endsWith('check-standards.mjs'))) {
  const text = read(f);
  for (const re of SECRET) if (re.test(text)) fail(`${rel(f)} looks like it holds a secret (${re})`);
  // Supabase keys in pages must be the public "anon" key, never service_role.
  for (const m of text.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)) {
    let role = '?';
    try { role = JSON.parse(Buffer.from(m[1], 'base64url').toString()).role ?? 'none'; } catch {}
    if (role !== 'anon' && role !== 'none') fail(`${rel(f)} has a JWT with role "${role}"`);
  }
}

// 12: no tracking tag in any page or page generator; consent.js loads them after Accept.
const TRACKERS = /googletagmanager\.com\/gtag|gc\.zgo\.at|goatcounter\.com\/count|clarity\.ms\/tag|connect\.facebook|doubleclick/;
for (const f of [...pages, join(ROOT, 'tools/stamped/build_city_pages.py')]) {
  for (const tag of read(f).match(/<script\b[^>]*>/g) || []) if (TRACKERS.test(tag)) fail(`${rel(f)} loads a tracker without consent: ${tag.slice(0, 80)}`);
}

// 10: the privacy page names every outside service the site's scripts and pages use.
// A new host fails here until it is added below and to privacy.html.
const SERVICES = {
  'www.googletagmanager.com': 'Google Analytics', 'www.clarity.ms': 'Clarity', 'gc.zgo.at': 'GoatCounter', 'georgeclinkscales.goatcounter.com': 'GoatCounter',
  'www.youtube-nocookie.com': 'YouTube', 'cdn.apple-mapkit.com': 'Apple MapKit', 'maps.apple.com': 'Apple MapKit',
  'webplatform-api.vercel.app': 'private API', 'bxdhxedvcqfpkrefxmfl.supabase.co': 'Supabase',
  'o4511623280066560.ingest.us.sentry.io': 'Sentry',
};
const privacy = read(join(ROOT, 'privacy.html')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const used = new Set();
for (const f of all.filter((f) => /assets\/js\/.*\.js$/.test(f))) for (const m of read(f).matchAll(/https:\/\/(?:[a-z0-9]+@)?([a-z0-9.-]+)/g)) used.add(m[1]); // skip a DSN key before "@"
for (const f of pages) {
  for (const m of read(f).matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="https:\/\/([^/"]+)[^>]*>/g)) {
    if (/<link/.test(m[0]) && !/stylesheet|preconnect|preload|dns-prefetch/.test(m[0])) continue;
    used.add(m[1]);
  }
  for (const m of read(f).matchAll(/fetch\(['"`]https:\/\/([^/'"`]+)/g)) used.add(m[1]);
  for (const m of read(f).matchAll(/https:\/\/([a-z0-9]+\.supabase\.co)/g)) used.add(m[1]);
}
for (const host of used) {
  if (!SERVICES[host]) { fail(`a page or script reaches ${host}: add it to SERVICES in scripts/check-standards.mjs and to privacy.html`); continue; }
  if (!privacy.includes(SERVICES[host])) fail(`privacy.html should mention ${SERVICES[host]} (${host})`);
}
if (/Google Fonts/.test(privacy)) fail('privacy.html still says fonts come from Google');
for (const f of pages) if (/fonts\.(googleapis|gstatic)\.com/.test(read(f))) fail(`${rel(f)} loads Google Fonts; fonts are self-hosted in assets/fonts`);
if (/runs without the cookie banner/.test(privacy)) fail('privacy.html still says GoatCounter runs without the banner');
for (const word of ['name', 'email address', 'subject', 'message']) if (!privacy.includes(word)) fail(`privacy.html should say the contact form sends your ${word}`);

// Large text: body text in rem so the browser's text size setting scales it (em sizes follow it).
for (const f of all.filter((f) => f.endsWith('.css'))) {
  const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
  const vars = Object.fromEntries([...css.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
  for (const m of css.matchAll(/(?:^|[}\s])(html|body)[^{}]*\{[^}]*font-size:\s*([^;}]+)/g)) {
    const value = m[2].replace(/var\((--[\w-]+)\)/g, (_, v) => vars[v] ?? '');
    if (/\d(px|pt)\b/.test(value)) fail(`${rel(f)}: ${m[1]} font-size ${m[2].trim()} won't scale with the browser text size; use rem`);
  }
}

// 9: tab order follows the page.
for (const f of pages) if (/tabindex="[1-9]/.test(read(f))) fail(`${rel(f)} has a positive tabindex`);

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join('\n'));
  process.exit(1);
}
console.log(`Standards: headers, secrets, consent tags, privacy (${used.size} outside hosts), rem body text, tab order on ${pages.length} pages: ok`);
