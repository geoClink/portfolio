// HTML validity with a baseline: known issues are recorded in tests/html-baseline.json,
// and the check fails only when a page gains a new issue (or more of an existing one).
// After fixing issues, or to accept new ones deliberately: node scripts/check-html.mjs --update
import { HtmlValidate, FileSystemConfigLoader } from 'html-validate';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname, relative } from 'node:path';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const BASELINE = join(ROOT, 'tests/html-baseline.json');
const DIRS = ['.', 'stamped-cities', 'stamped-colleges', 'tally'];
const update = process.argv.includes('--update');

const files = DIRS.flatMap(d => readdirSync(join(ROOT, d)).filter(f => f.endsWith('.html')).map(f => join(ROOT, d, f)));
const htmlvalidate = new HtmlValidate(new FileSystemConfigLoader());
const counts = {};
const samples = {};
for (const file of files) {
  const report = await htmlvalidate.validateFile(file);
  for (const r of report.results) for (const m of r.messages) {
    const key = `${relative(ROOT, file)} :: ${m.ruleId}`;
    counts[key] = (counts[key] || 0) + 1;
    samples[key] ??= `line ${m.line}: ${m.message}`;
  }
}
const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
if (update || !existsSync(BASELINE)) {
  writeFileSync(BASELINE, JSON.stringify(sorted, null, 2) + '\n');
  console.log(`Baseline written: ${Object.keys(sorted).length} known issue groups in ${files.length} pages.`);
  process.exit(0);
}
const base = JSON.parse(readFileSync(BASELINE, 'utf8'));
const worse = Object.entries(sorted).filter(([k, n]) => n > (base[k] || 0));
const better = Object.entries(base).filter(([k, n]) => (sorted[k] || 0) < n);
if (better.length) console.log(`${better.length} known issue group(s) improved. Run "node scripts/check-html.mjs --update" to lock that in.`);
if (worse.length) {
  for (const [k, n] of worse) console.error(`${k}: ${n} (baseline ${base[k] || 0}) — e.g. ${samples[k]}`);
  console.error(`\nHTML check failed: ${worse.length} new issue group(s).`);
  process.exit(1);
}
console.log(`HTML OK: ${files.length} pages, no new issues.`);
