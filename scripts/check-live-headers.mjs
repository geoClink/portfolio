// After George sets the Cloudflare rules (scripts/security-headers.json): the live site sends every header, with the same values.
//   node scripts/check-live-headers.mjs
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const want = JSON.parse(readFileSync(new URL('./security-headers.json', import.meta.url), 'utf8'));
let bad = 0;
for (const url of ['https://georgeclinkscalesdev.com/', 'https://georgeclinkscalesdev.com/contact.html', 'https://georgeclinkscalesdev.com/stamped-cities/detroit.html']) {
  const res = await fetch(url, { method: 'HEAD', redirect: 'follow' });
  for (const [name, value] of Object.entries(want)) {
    if (name.startsWith('_')) continue;
    const got = res.headers.get(name);
    if (got !== value) { bad++; console.log(`${url}: ${name} is ${got === null ? 'missing' : `"${got.slice(0, 60)}…"`}`); }
  }
}
const nf = await fetch('https://georgeclinkscalesdev.com/no-such-page', { method: 'HEAD' });
if (nf.status !== 404) { bad++; console.log(`unknown page returned ${nf.status}, not 404`); }
// Cloudflare features that inject scripts break Lighthouse best practices (shown on mittenmadesoftware.com):
// Web Analytics' beacon is blocked by our CSP (console error), and Bot Fight Mode / JavaScript Detections
// add /cdn-cgi/challenge-platform/ which uses deprecated APIs. Both must stay off for this site.
const html = await (await fetch('https://georgeclinkscalesdev.com/', { headers: { 'User-Agent': 'Mozilla/5.0 Chrome/131' } })).text();
for (const [needle, fix] of [['cloudflareinsights', 'Analytics & Logs > Web Analytics: disable automatic setup'], ['challenge-platform', 'Security > Bots: turn off Bot Fight Mode and JavaScript Detections']]) {
  if (html.includes(needle)) { bad++; console.log(`home page has Cloudflare-injected ${needle}; fix in Cloudflare: ${fix}`); }
}
// Old encryption must be refused. Uses macOS's curl, because Node won't speak TLS 1.1 itself.
if (spawnSync('curl', ['-s', '-o', '/dev/null', '-m', '15', '--tls-max', '1.1', 'https://georgeclinkscalesdev.com/']).status === 0) {
  bad++; console.log('accepts old encryption; in Cloudflare set SSL/TLS > Edge Certificates > Minimum TLS Version to 1.2');
}
console.log(bad ? `${bad} problem(s)` : 'Live headers match scripts/security-headers.json');
process.exit(bad ? 1 : 0);
