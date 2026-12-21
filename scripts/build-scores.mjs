// Writes a "Live scores" row into each case study's at-a-glance list from data/lighthouse.json.
// Only George's own sites; client sites never get a row without the owner's OK.
// Observatory is shown only at grade B or better (below B, fix the headers first).
//   node scripts/build-scores.mjs        (npm run lighthouse runs it after measuring)
import { readFileSync, writeFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../data/lighthouse.json', import.meta.url), 'utf8'));
const GOOD_GRADES = ['A+', 'A', 'A-', 'B+', 'B'];
const START = '<!-- live-scores:start (built by scripts/build-scores.mjs from data/lighthouse.json) -->';
const END = '<!-- live-scores:end -->';
const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function row(site) {
  const lh = site.lighthouse;
  const parts = [`Lighthouse, mobile, measured ${day(lh.measured)}: performance ${lh.performance} · accessibility ${lh.accessibility} · best practices ${lh.bestPractices} · SEO ${lh.seo}`];
  const obs = site.observatory;
  if (obs && GOOD_GRADES.includes(obs.grade)) parts.push(`Mozilla Observatory: ${obs.grade}, ${obs.score} points`);
  const ag = site.agentReadiness;
  let note = '';
  if (ag && ag.score != null) {
    parts.push(`Agent readiness: ${ag.score}/100*`);
    note = `\n                    <span class="case-glance-note">*Is Agentic score, ${day(ag.measured)}: how easily AI agents can read and use the site.</span>`;
  }
  return `${START}
            <div class="case-glance-item">
                <div class="case-glance-label">Live scores</div>
                <div class="case-glance-value">${parts.join('. ')}${note}</div>
            </div>
            ${END}`;
}

let changed = 0;
for (const site of Object.values(data.sites)) {
  if ((site.owner !== 'george' && !site.ownerOk) || !site.page || !site.lighthouse?.runs) continue;
  const file = new URL(`../${site.page}.html`, import.meta.url);
  let html = readFileSync(file, 'utf8');
  const before = html;
  const s = html.indexOf(START);
  if (s !== -1) {
    const e = html.indexOf(END, s) + END.length;
    html = html.slice(0, s) + row(site) + html.slice(e);
  } else {
    // Put it last in the first at-a-glance list: find that div's closing tag.
    const open = html.indexOf('<div class="case-glance">');
    if (open === -1) { console.log(`${site.page}.html has no at-a-glance list`); continue; }
    let depth = 0, i = open;
    const re = /<\/?div\b[^>]*>/g;
    re.lastIndex = open;
    for (let m; (m = re.exec(html));) { depth += m[0][1] === '/' ? -1 : 1; if (depth === 0) { i = m.index; break; } }
    html = `${html.slice(0, i)}    ${row(site)}\n        ${html.slice(i)}`;
  }
  if (html !== before) { writeFileSync(file, html); changed++; }
}
console.log(`Live scores rows: ${changed} page(s) updated`);
