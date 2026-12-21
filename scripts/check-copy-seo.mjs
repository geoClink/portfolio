// Standards 4 (copy + translations) and 5 (SEO) from tally-web docs/TOKENS_PASS_CHECKLIST.md section 8.
// Internal links are checked by scripts/check-links.mjs; external links by the slow, separate
// scripts/site-checks/external-links.mjs (npm run check:external-links), never in the normal test run.
// "Free" is fine here: Stamped is free with a tip.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { listHtml, pageText, findAll, HYPE, EXCLAMATION, headInfo, isNoindex, checkJsonLd } from './site-checks/lib.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
// assets/ holds client demo apps (their own copy); tools/ is not served.
const FILES = listHtml(ROOT, { skip: ['node_modules', 'tools', 'test-results', 'playwright-report', '.git', '.claude', '.continue', 'assets'] })
const PAGES = FILES.map((file) => ({ file, html: fs.readFileSync(path.join(ROOT, file), 'utf8') }))
// The city and campus guides carry the Stamped app's landmark descriptions, names and slogans ("Fire Up, Chips!",
// "Magic City"), not George's interface copy, so the hype and "!" rules skip them. Competitor names still apply.
const GUIDE = /^stamped-(cities|colleges)\//
const problems = []
const report = (kind, list) => problems.push(...list.map((p) => `${kind}: ${p}`))

// ---------- standard 4: copy ----------

// Literal, technical uses, checked by hand 2026-12-21: in-app purchases and game rewards that unlock, a lock the
// staff open, the "magic link" sign-in pattern. The two cross-platform purchase lines (about, index) are listed for
// George as a judgment call. A new use fails.
const HYPE_OK = new RegExp([
  'buy on any platform and unlock everywhere', 'buying on one platform unlocks every other',
  'Creating an account unlocks a points-based', 'Staff unlock it', 'purchases and unlocks with', 'a first unlock',
  'unlockable titles', 'and unlocking through', 'Century Club unlocked', 'for unlocked achievements',
  'buy on iPhone, unlocked on Mac', 'magic link',
].join('|'), 'g')
const BRAND_OK = /Stamped!/g
const TESTIMONIAL = /<p class="testimonial-text">[\s\S]*?<\/p>/g

for (const { file, html } of PAGES) {
  if (GUIDE.test(file)) continue
  report('hype', findAll(pageText(html).replace(HYPE_OK, ' '), HYPE).map((h) => `${file}: ${h}`))
  report('exclamation', findAll(pageText(html.replace(TESTIMONIAL, ' '), { quotes: false }).replace(BRAND_OK, ' '), EXCLAMATION).map((h) => `${file}: ${h}`))
}

// Case-sensitive: competitor brands, not the plain words. The Tally case study names the three CSV formats Tally
// imports (identify-only). landscape-co.html and beverage-co.html name a site builder (listed for George, 2026-12-21).
const COMPETITORS = /\b(Toggl|Clockify|Harvest|Atlas Obscura|Polarsteps|Wanderlog|TripIt|Roadtrippers|Wix|Squarespace|Shopify|GoDaddy|Webflow)\b/g
const COMPETITOR_OK = /Toggl Track, Harvest or Clockify|single-page Squarespace site|looking like a Shopify template/g
for (const { file, html } of PAGES) report('competitor', findAll(pageText(html).replace(COMPETITOR_OK, ' '), COMPETITORS).map((h) => `${file}: ${h}`))

// Translations: every Stamped page family ships in all nine languages, each language page links to all the others
// (hreflang), and no English sentence is left untranslated in a translated page.
const LANGS = ['de', 'es', 'fr', 'it', 'ja', 'ko', 'pt', 'zh']
const sentences = (html) => html.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, '').split(/<[^>]+>/)
  .map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length > 25 && / [a-z]+ [a-z]+ /.test(s))
for (const fam of ['stamped-app', 'stamped-check-inbox', 'stamped-subscribed']) {
  const en = new Set(sentences(fs.readFileSync(path.join(ROOT, `${fam}.html`), 'utf8')))
  for (const l of LANGS) {
    const f = `${fam}-${l}.html`
    if (!fs.existsSync(path.join(ROOT, f))) { report('translation', [`${f} is missing`]); continue }
    const left = sentences(fs.readFileSync(path.join(ROOT, f), 'utf8')).filter((s) => en.has(s))
    report('translation', left.map((s) => `${f}: still English: "${s.slice(0, 80)}"`))
  }
}
const hreflangs = (html) => new Set([...html.matchAll(/hreflang="([^"]+)"/g)].map((m) => m[1].slice(0, 2)))
for (const f of ['stamped-app.html', ...LANGS.map((l) => `stamped-app-${l}.html`)]) {
  const have = hreflangs(fs.readFileSync(path.join(ROOT, f), 'utf8'))
  const missing = ['en', ...LANGS].filter((l) => !have.has(l))
  if (missing.length) report('translation', [`${f}: no hreflang for ${missing.join(', ')}`])
}

// ---------- standard 5: SEO ----------

const indexed = PAGES.map((p) => ({ ...p, info: headInfo(p.html) }))
  .filter((p) => !isNoindex(p.info) && !/^(google[0-9a-f]+|404|linkedin-banner)\.html$/.test(p.file))
for (const { file, info } of indexed) {
  if (!info.title) report('seo', [`${file}: no <title>`])
  if (!info.description) report('seo', [`${file}: no meta description`])
  if (!info.ogImage) report('seo', [`${file}: no og:image`])
  const og = info.ogImage && /^https:\/\/(www\.)?georgeclinkscalesdev\.com\//.test(info.ogImage) ? new URL(info.ogImage).pathname : null
  if (og && !fs.existsSync(path.join(ROOT, decodeURIComponent(og)))) report('seo', [`${file}: og:image ${info.ogImage} is not in the repo`])
}
for (const key of ['title', 'description']) {
  const seen = new Map()
  for (const { file, info } of indexed) {
    if (!info[key]) continue
    if (seen.has(info[key])) report('seo', [`${key} of ${file} repeats ${seen.get(info[key])}`])
    else seen.set(info[key], file)
  }
}
for (const { file, html } of PAGES) for (const raw of headInfo(html).jsonLd) report('structured data', checkJsonLd(raw).map((p) => `${file}: ${p}`))

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} copy/SEO problem(s) in ${PAGES.length} pages.`)
  process.exit(1)
}
console.log(`Copy + SEO OK: ${PAGES.length} pages checked (${indexed.length} indexed).`)
