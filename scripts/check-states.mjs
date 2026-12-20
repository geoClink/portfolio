// Interaction-states guard (tally-web docs/TOKENS_PASS_CHECKLIST.md section 7): every control answers hover,
// press and keyboard focus. Static checks on the shared stylesheets; the full check is the Playwright pass in that doc.
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const SHEETS = ['assets/css/main.css', 'assets/css/stamped-app.css', 'stamped-cities/cities.css'];
const problems = [];
for (const f of SHEETS) {
  const css = read(f);
  if (!/--press-opacity:/.test(css)) problems.push(`${f}: needs a --press-opacity token`);
  if (!/:is\(a, button, summary[^)]*\)[^{]*:active\s*\{\s*opacity:\s*var\(--press-opacity\)/.test(css)) problems.push(`${f}: needs the global :active press rule`);
  if (!/#gc-consent button:hover/.test(css)) problems.push(`${f}: consent buttons need a hover`);
}
const main = read('assets/css/main.css');
if (!/:focus-visible\s*\{\s*outline:/.test(main)) problems.push('main.css: global :focus-visible ring is missing');
if (!/\.contact-form input\[type="submit"\]:focus-visible/.test(main)) problems.push('main.css: Send Message button lost its focus ring');
if (!/\.try-cities button:hover/.test(read('assets/css/stamped-try.css'))) problems.push('stamped-try.css: city picker needs a hover');

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log('states: press, hover and focus rules in place');
