// Writes the figures in scripts/figures.json (download counts and the like) into every page that shows them.
// Edit a value in figures.json, then run from anywhere: node scripts/figures.mjs
//   --check   only report what would change, write nothing
//   --no-pdf  skip rebuilding the resume PDF when resume.html changes
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CHECK = process.argv.includes('--check')
const NO_PDF = process.argv.includes('--no-pdf')
const SKIP_DIRS = new Set(['.git', '.claude', 'node_modules', 'tools'])

const figures = JSON.parse(readFileSync(join(ROOT, 'scripts/figures.json'), 'utf8'))

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : htmlFiles(join(dir, e.name))
    return e.name.endsWith('.html') ? [join(dir, e.name)] : []
  })
}

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const NUMBER = '(\\d[\\d,.]*[kKmM]?\\+?)'

// One regex per pattern: the literal text with the number captured where {n} is.
const rules = Object.entries(figures)
  .filter(([key]) => !key.startsWith('_'))
  .flatMap(([key, fig]) => fig.patterns.map(pattern => {
    const [before, after] = pattern.split('{n}')
    if (after === undefined) throw new Error(`${key}: pattern has no {n}: ${pattern}`)
    return { key, value: fig.value, pattern, re: new RegExp('(' + escape(before) + ')' + NUMBER + '(' + escape(after) + ')', 'g'), hits: 0 }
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
