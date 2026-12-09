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

// Rounds down to a figure that stays true for a while: 4,512 -> "4,500+", 27,340 -> "27,000+".
function roundDown(n) {
  const step = n < 10000 ? 100 : n < 100000 ? 1000 : 10000
  return `${(Math.floor(n / step) * step).toLocaleString('en-US')}+`
}

if (process.argv.includes('--fetch')) {
  const { appStoreDownloads } = await import('./appstore-downloads.mjs')
  const apps = await appStoreDownloads()
  for (const [key, fig] of Object.entries(figures)) {
    if (!fig.fetch) continue
    if (typeof fig.fetch.googlePlay !== 'number') {
      console.warn(`${key}: skipped, set fetch.googlePlay in figures.json to the Google Play installs (0 if none)`)
      continue
    }
    const ids = fig.fetch.appStore === 'all' ? Object.keys(apps) : fig.fetch.appStore
    const appStore = ids.reduce((sum, id) => sum + (apps[id]?.downloads ?? 0), 0)
    const total = appStore + fig.fetch.googlePlay
    const value = roundDown(total)
    console.log(`${key}: App Store ${appStore} + Google Play ${fig.fetch.googlePlay} = ${total} -> ${value}${value === fig.value ? ' (unchanged)' : ` (was ${fig.value})`}`)
    fig.value = value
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
    return { key, value: fig.value, pattern, re: new RegExp('(' + literal(before) + ')' + NUMBER + '(' + literal(after) + ')', 'g'), hits: 0 }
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
