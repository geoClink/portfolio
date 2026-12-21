// AI search (standard 16): llms.txt, JSON-LD and robots.txt crawler blocks must exist and parse. Fails on any problem.
//   node scripts/check-ai-search.mjs
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { CASE_STUDIES } from '../tests/helpers.js';

const problems = [];
const read = (f) => readFileSync(f, 'utf8');
const SKIP = /^(404|google[0-9a-f]+|linkedin-banner|styleguide|blog|links|ch-studios-llc-portfolio|stamped-(appstore|check-inbox|subscribed).*)\.html$/;
function ld(f) {
  const blocks = [...read(f).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  const types = [];
  for (const [, body] of blocks) {
    try {
      const walk = (x) => { if (Array.isArray(x)) return x.forEach(walk); if (x && typeof x === 'object') { types.push(...[].concat(x['@type'] ?? [])); Object.values(x).forEach(walk); } };
      walk(JSON.parse(body));
    } catch (e) { problems.push(`${f}: JSON-LD won't parse (${e.message})`); }
  }
  return { count: blocks.length, types };
}

if (!existsSync('llms.txt')) problems.push('llms.txt is missing');
else {
  const t = read('llms.txt');
  if (!/^# .+\n\n> .+/.test(t)) problems.push('llms.txt needs "# Name" then a "> summary" line');
  for (const [, path] of t.matchAll(/\]\(https:\/\/georgeclinkscalesdev\.com\/([^)]*)\)/g)) {
    if (path && !existsSync(path)) problems.push(`llms.txt links to /${path}, which doesn't exist`);
  }
}

for (const f of readdirSync('.').filter((f) => f.endsWith('.html') && !SKIP.test(f))) {
  if (!ld(f).count) problems.push(`${f}: no JSON-LD`);
}
const WORK = ['CreativeWork', 'SoftwareApplication', 'WebApplication', 'MobileApplication', 'WebSite'];
for (const name of CASE_STUDIES) {
  if (!ld(`${name}.html`).types.some((t) => WORK.includes(t))) problems.push(`${name}.html: JSON-LD needs a CreativeWork or SoftwareApplication`);
}
const about = ld('about.html').types;
if (!about.includes('ProfilePage') || !about.includes('Person')) problems.push('about.html: JSON-LD needs ProfilePage with a Person');
if (!ld('index.html').types.includes('Person')) problems.push('index.html: JSON-LD needs a Person');

const robots = read('robots.txt');
for (const bot of ['OAI-SearchBot', 'PerplexityBot', 'ClaudeBot', 'Google-Extended']) {
  if (!new RegExp(`User-agent: ${bot}\\nAllow: /\\n`).test(robots)) problems.push(`robots.txt: ${bot} needs its own Allow block`);
}
if (!robots.includes('Sitemap: https://georgeclinkscalesdev.com/sitemap.xml')) problems.push('robots.txt: Sitemap line missing');

console.log(problems.length ? problems.join('\n') : 'AI search: llms.txt, JSON-LD and robots.txt all good');
process.exit(problems.length ? 1 : 0);
