// Writes the figures in scripts/figures.json (download counts and the like) into every page that shows them.
// Edit a value in figures.json, then run from anywhere: node scripts/figures.mjs
//   --check   only report what would change, write nothing
//   --no-pdf  skip rebuilding the resume PDF when resume.html changes
//   --fetch   first refresh download figures from App Store Connect (see "fetch" in figures.json and
//             scripts/appstore-downloads.mjs). Google Play installs are not in an API this script can read,
//             so each figure keeps a "googlePlay" number you update by hand.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CHECK = process.argv.includes('--check')
const NO_PDF = process.argv.includes('--no-pdf')
const SKIP_DIRS = new Set(['.git', '.claude', 'node_modules', 'tools'])

const figures = JSON.parse(readFileSync(join(ROOT, 'scripts/figures.json'), 'utf8'))

// Rounds down to a figure that stays true for a while: 146 -> "140+", 4,725 -> "4,700+", 27,340 -> "27,000+".
function roundDown(n) {
  const step = n < 1000 ? 10 : n < 10000 ? 100 : n < 100000 ? 1000 : 10000
  return `${(Math.floor(n / step) * step).toLocaleString('en-US')}+`
}
const formats = {
  roundDown,
  rating: n => n.toFixed(1),
  integer: n => String(Math.round(n)),
  month: d => d.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
  day: d => d.toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
  commas: n => Math.round(n).toLocaleString('en-US'),
  percent: n => `${n.toFixed(1)}%`,
}

// Each figure's "fetch" says where its number comes from. A source that fails is reported and that figure
// keeps its current value, so one broken source never blocks the rest.
if (process.argv.includes('--fetch')) {
  const { appStoreDownloads, appStoreWindow } = await import('./appstore-downloads.mjs')
  const src = await import('./fetch-sources.mjs')
  const once = fn => { let p; return () => (p ??= fn()) }
  const apps = once(appStoreDownloads)
  const lookups = {}
  const lookup = id => (lookups[id] ??= src.itunesLookup(id))
  const play = {}
  const playFor = pkg => (play[pkg] ??= src.playInstalls(pkg))
  const tally = once(src.tallyAccounts)
  const squishy = once(src.squishyAccounts)
  const playWin = {}
  const playWindowFor = pkg => (playWin[pkg] ??= src.playWindow(pkg))
  const asWin = {}
  const yt = {}
  const youtubeFor = ch => (yt[ch] ??= src.youtubeChannel(ch))
  const appStoreWindowFor = id => (asWin[id] ??= appStoreWindow(id))

  async function resolve(f) {
    if (f.appStore) {
      const all = await apps()
      const ids = f.appStore === 'all' ? Object.keys(all) : f.appStore
      const appStore = ids.reduce((sum, id) => sum + (all[id]?.downloads ?? 0), 0)
      let googlePlay = 0
      if (typeof f.googlePlay === 'number') googlePlay = f.googlePlay
      else if (f.googlePlay) googlePlay = Math.max(await playFor(f.googlePlay.package), f.googlePlay.min ?? 0)
      return { n: appStore + googlePlay, detail: `App Store ${appStore} + Google Play ${googlePlay}` }
    }
    if (f.itunes) return { n: (await lookup(f.itunes))[f.field] }
    if (f.playRating) return { n: await src.playRating(f.playRating) }
    if (f.tally === 'accounts') return { n: await tally() }
    if (f.youtube) return { n: (await youtubeFor(f.youtube))[f.field] }
    if (f.playWindow) return { n: (await playWindowFor(f.playWindow))[f.field] }
    if (f.appStoreWindow) return { n: (await appStoreWindowFor(f.appStoreWindow))[f.field] }
    if (f.squishy === 'accounts') return { n: await squishy() }
    if (f.tally === 'month') { await tally(); return { n: new Date() } }
    throw new Error('unknown fetch source')
  }

  for (const [key, fig] of Object.entries(figures)) {
    if (!fig.fetch) continue
    try {
      const { n, detail } = await resolve(fig.fetch)
      // Lifetime downloads only go up, so a lower total means a report was missing.
      if (fig.fetch.appStore && n < Number(fig.value.replace(/[^\d.]/g, '')))
        throw new Error(`new total ${n} (${detail}) is below the current figure, so a report is probably missing`)
      const value = formats[fig.fetch.format ?? 'roundDown'](n)
      console.log(`${key}: ${detail ? detail + ' = ' : ''}${n instanceof Date ? '' : n + ' -> '}${value}${value === fig.value ? ' (unchanged)' : ` (was ${fig.value})`}`)
      fig.value = value
    } catch (e) {
      console.warn(`${key}: kept ${fig.value}, fetch failed: ${e.message}`)
    }
  }
  if (!CHECK) writeFileSync(join(ROOT, 'scripts/figures.json'), JSON.stringify(figures, null, 2) + '\n')
}

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : htmlFiles(join(dir, e.name))
    return e.name.endsWith('.html') ? [join(dir, e.name)] : []
  })
}

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Any run of spaces in a pattern matches any whitespace on the page, including line breaks and indentation.
const literal = s => s.split(/\s+/).map(escape).join('\\s+')
const NUMBER = '(\\d[\\d,.]*[kKmM]?\\+?)'

// One regex per pattern: the literal text with the number captured where {n} is.
const rules = Object.entries(figures)
  .filter(([key]) => !key.startsWith('_'))
  .flatMap(([key, fig]) => fig.patterns.map(pattern => {
    const [before, after] = pattern.split('{n}')
    if (after === undefined) throw new Error(`${key}: pattern has no {n}: ${pattern}`)
    const capture = fig.match ? `(${fig.match})` : NUMBER
    return { key, value: fig.value, pattern, re: new RegExp('(' + literal(before) + ')' + capture + '(' + literal(after) + ')', 'g'), hits: 0 }
  }))

const changedFiles = []
for (const file of htmlFiles(ROOT)) {
  const original = readFileSync(file, 'utf8')
  let text = original
  for (const rule of rules) {
    text = text.replace(rule.re, (match, before, current, after) => {
      rule.hits++
      if (current !== rule.value) console.log(`${relative(ROOT, file)}: ${rule.key} ${current} -> ${rule.value}`)
      return before + rule.value + after
    })
  }
  if (text !== original) {
    changedFiles.push(relative(ROOT, file))
    if (!CHECK) writeFileSync(file, text)
  }
}

const missing = rules.filter(r => r.hits === 0)
for (const r of missing) console.warn(`WARNING ${r.key}: no page matches "${r.pattern}" (was the sentence reworded?)`)

if (!changedFiles.length) console.log('All figures already up to date.')
else console.log(`${CHECK ? 'Would update' : 'Updated'}: ${changedFiles.join(', ')}`)

if (!CHECK && !NO_PDF && changedFiles.includes('resume.html')) {
  console.log('resume.html changed, rebuilding the resume PDF...')
  execFileSync(join(ROOT, 'scripts/resume-pdf.sh'), { stdio: 'inherit' })
}

process.exit(missing.length ? 1 : 0)
