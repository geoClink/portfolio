// Live scores for George's sites and client sites: Lighthouse (mobile, default throttling, median of 3 runs),
// Mozilla Observatory, and Is Agentic agent readiness (read-only API: it never starts a scan).
//   npm run lighthouse                      every site
//   npm run lighthouse -- tally portfolio   only these ids
// Writes data/lighthouse.json (merged: sites not measured keep their old entry).
// Raw Lighthouse reports go to ~/Documents/design-pass-shots/<yyyy-mm>/lighthouse/.
// Client sites' scores are shown only when the site has ownerOk (the date the owner agreed).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const SITES = [
  { id: 'tally', name: 'Tally', url: 'https://www.tallytimetracker.com/', owner: 'george', page: 'tally' },
  { id: 'squishy-butter', name: 'Squishy Butter', url: 'https://squishybutter.app/', owner: 'george', page: 'squishy-butter' },
  { id: 'stamped', name: 'Stamped', url: 'https://georgeclinkscalesdev.com/stamped-app.html', owner: 'george', page: 'stamped' },
  { id: 'mitten-made', name: 'Mitten Made Software', url: 'https://mittenmadesoftware.com/', owner: 'george', page: 'mitten-made' },
  { id: 'portfolio', name: 'This portfolio', url: 'https://georgeclinkscalesdev.com/', owner: 'george' },
  { id: 'quiet-corner', name: 'Quiet Corner', url: 'https://quiet-corner.1lclink2.workers.dev/', owner: 'george', page: 'quiet-corner' },
  { id: 'hoops-stats', name: 'Hoops Stats', url: 'https://hoops-stats-hazel.vercel.app/', owner: 'george', page: 'hoops-stats' },
  { id: 'bakery-co', name: 'The Bakery Co', url: 'https://the-bakery-co-platform.vercel.app/', owner: 'george', page: 'bakery-spec' },
  { id: 'salon-co', name: 'The Salon Co', url: 'https://the-salon-co.vercel.app/', owner: 'george', page: 'salon-co' },
  { id: 'sports-bar-co', name: 'The Sports Bar', url: 'https://the-sports-bar.vercel.app/', owner: 'george', page: 'sports-bar-co' },
  { id: 'landscape-co', name: 'The Landscape Co.', url: 'https://landscape-co-ten.vercel.app/', owner: 'george', page: 'landscape-co' },
  { id: 'crystal-lake', name: 'Crystal Lake Resort', url: 'https://crystallakeresortmi.com/', owner: 'client', page: 'inn-co', ownerOk: '2026-12-21' },
  { id: 'white-bear', name: 'White Bear Harmonics', url: 'https://www.whitebearharmonics.com/', owner: 'client', page: 'wellness-co', ownerOk: '2026-12-21' },
  { id: 'sort-tek', name: 'Sort-Tek', url: 'https://sort-tek.com/', owner: 'client', page: 'sort-tek', ownerOk: '2026-12-21' },
];

const RUNS = 3;
const CATS = { performance: 'performance', accessibility: 'accessibility', 'best-practices': 'bestPractices', seo: 'seo' };
const today = new Date().toISOString().slice(0, 10);
const rawDir = join(homedir(), 'Documents/design-pass-shots', today.slice(0, 7), 'lighthouse');
const dataFile = new URL('../data/lighthouse.json', import.meta.url);
const lighthouse = new URL('../node_modules/.bin/lighthouse', import.meta.url).pathname;

// Whole points only, never rounded up: 0.895 shows as 89.
const pts = (s) => (s == null ? null : Math.floor(s * 100 + 1e-6));
const median = (xs) => { const v = xs.filter((x) => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };

function runLighthouse(site, n) {
  const out = join(rawDir, `${site.id}-${today}-run${n}.json`);
  execFileSync(lighthouse, [site.url, '--quiet', '--output=json', `--output-path=${out}`,
    '--only-categories=performance,accessibility,best-practices,seo', '--chrome-flags=--headless=new --no-sandbox'],
  { stdio: 'ignore', timeout: 180_000 });
  const r = JSON.parse(readFileSync(out, 'utf8'));
  const row = {};
  for (const [k, key] of Object.entries(CATS)) row[key] = pts(r.categories[k]?.score);
  row.lcpMs = Math.round(r.audits['largest-contentful-paint']?.numericValue ?? NaN) || null;
  return row;
}

async function observatory(host) {
  try {
    const res = await fetch(`https://observatory-api.mdn.mozilla.net/api/v2/scan?host=${encodeURIComponent(host)}`, { method: 'POST' });
    const j = await res.json();
    if (!j.grade) return { error: j.message || j.error || `HTTP ${res.status}`, measured: today };
    return { grade: j.grade, score: j.score, testsPassed: j.tests_passed, testsQuantity: j.tests_quantity, measured: today, reportUrl: j.details_url };
  } catch (e) { return { error: String(e.message || e), measured: today }; }
}

async function agentReadiness(url) {
  try {
    const res = await fetch(`https://is-agentic.com/api/v1/report?url=${encodeURIComponent(url)}`, { headers: { accept: 'application/json' } });
    if (res.status === 404) return { score: null, note: 'no report yet', checked: today };
    const j = await res.json();
    return { score: j.score, measured: (j.scanned_at || '').slice(0, 10) || today, reportUrl: j.report_url,
      essential: j.score_breakdown?.essential ? `${j.score_breakdown.essential.passing}/${j.score_breakdown.essential.total}` : null };
  } catch (e) { return { score: null, note: String(e.message || e), checked: today }; }
}

const only = process.argv.slice(2);
const sites = only.length ? SITES.filter((s) => only.includes(s.id)) : SITES;
mkdirSync(rawDir, { recursive: true });
const data = existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, 'utf8')) : {};
data.method = 'Lighthouse 13, mobile form factor, default simulated throttling, median of 3 runs per category, whole points (never rounded up). Observatory: Mozilla HTTP Observatory v2. Agent readiness: Is Agentic (is-agentic.com), 0 to 100.';
data.sites ??= {};

for (const site of sites) {
  const runs = [];
  for (let n = 1; n <= RUNS; n++) {
    try { runs.push(runLighthouse(site, n)); } catch (e) { console.log(`${site.id} run ${n} failed: ${e.message.split('\n')[0]}`); }
  }
  const lh = { measured: today, runs: runs.length };
  for (const key of [...Object.values(CATS), 'lcpMs']) lh[key] = median(runs.map((r) => r[key]));
  const host = new URL(site.url).host;
  const obs = await observatory(host);
  const agent = await agentReadiness(site.url);
  const { id, ...meta } = site;
  data.sites[id] = { ...meta, lighthouse: lh, observatory: obs, agentReadiness: agent };
  console.log(`${id}: P${lh.performance} A${lh.accessibility} BP${lh.bestPractices} SEO${lh.seo} LCP ${lh.lcpMs}ms | Obs ${obs.grade ?? obs.error} ${obs.score ?? ''} | Agent ${agent.score ?? agent.note}`);
  writeFileSync(dataFile, JSON.stringify(data, null, 2) + '\n');
}

// Rebuild the Live scores rows on the case studies from the new numbers.
await import('./build-scores.mjs');
