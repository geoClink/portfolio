#!/usr/bin/env node
// Code check: the things a reviewer looks for that tests don't see. No packages needed; reads the files git tracks.
//
//   node scripts/code-check.mjs            fails on anything new since scripts/code-check.json was saved
//   node scripts/code-check.mjs --list     shows everything, including what was there before
//   node scripts/code-check.mjs --save     saves today's state (after a cleanup, or when a finding is on purpose)
//
// What it looks for:
//   copied    12 or more lines in a row that also exist somewhere else: share one function instead
//   big       a file past the limit that keeps growing: split it by job
//   notes     a long file with no comment at all: say what it is for and why
//   dead      code switched off with comment marks: delete it, git remembers
//   unused    a source file nothing else mentions
//   undefined a name nothing defines: that line crashes when it runs (needs eslint and globals in package.json)
//   idle      a variable, import or function that is never used (same)
//   leftover  debugger, a test marked .only, a merge conflict mark, a TODO that doesn't say what is left
//
// Known findings live in scripts/code-check.json, so old ones never block work and can only go down.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'

const STATE = 'scripts/code-check.json'
const COPY_LINES = 12
const LIMIT = { '.css': 1500, other: 800 }
const NOTES_FROM = 150
const GROWTH = 1.05 // a file already past its limit may drift 5% before it counts as growing

const CODE = /\.(js|jsx|ts|tsx|mjs|cjs|swift|py|kt|css)$/
const SKIP = /(^|\/)(node_modules|dist|build|vendor|Pods|migrations|\.vercel)\/|\.min\.|\.generated\./
const TEST = /(^|\/)(tests?|e2e|__tests__|[^/]*Tests)\/|\.(test|spec)\./

const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {}
// "ignore" and "entry" are written by hand: folders to leave out (with the reason in the name of the key), and files
// that are used without another file naming them.
const ignore = Object.keys(state.ignore ?? {})
const entry = Object.keys(state.entry ?? {})
const under = (file, list) => list.some((p) => file === p || file.startsWith(p.endsWith('/') ? p : `${p}/`))

const tracked = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { maxBuffer: 1 << 28 })
  .toString().split('\0').filter((f) => f && existsSync(f))
const files = tracked.filter((f) => CODE.test(f) && !SKIP.test(f) && !under(f, ignore))
const text = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]))
const source = files.filter((f) => !TEST.test(f))

const isNote = (line, file) => (file.endsWith('.py') ? /^(#(?!!)|""")/ : /^(\/\/|\/\*|\*|\{\/\*)/).test(line)
const found = [] // { kind, key, n, say }
const add = (kind, key, n, say) => found.push({ kind, key, n, say })

// copied: every run of COPY_LINES real lines gets a fingerprint; the same fingerprint in two places is a copy.
const seen = new Map()
for (const f of source) {
  const lines = []
  text.get(f).split('\n').forEach((raw, i) => {
    const s = raw.trim()
    // Short lines (braces, one-word props) and import lists repeat naturally and say nothing.
    if (s.length > 3 && !isNote(s, f) && !/^(import|from|export \{|@import|using)\b/.test(s)) lines.push([s, i + 1])
  })
  for (let i = 0; i + COPY_LINES <= lines.length; i++) {
    const part = lines.slice(i, i + COPY_LINES)
    const id = createHash('sha1').update(part.map((l) => l[0]).join('\n')).digest('base64')
    if (!seen.has(id)) seen.set(id, [])
    seen.get(id).push({ f, lines: part.map((l) => l[1]) })
  }
}
const copied = new Map()
for (const places of seen.values()) {
  if (places.length < 2) continue
  for (const p of places) {
    const other = places.find((o) => o !== p && (o.f !== p.f || o.lines[0] >= p.lines.at(-1) || p.lines[0] >= o.lines.at(-1)))
    if (!other) continue
    if (!copied.has(p.f)) copied.set(p.f, { lines: new Set(), at: p.lines[0], twin: `${other.f}:${other.lines[0]}` })
    p.lines.forEach((n) => copied.get(p.f).lines.add(n))
  }
}
for (const [f, c] of copied) add('copied', f, c.lines.size, `${f}:${c.at} has ${c.lines.size} lines that are also in ${c.twin}`)

for (const f of source) {
  const all = text.get(f).split('\n')
  const lines = all.map((l) => l.trim())
  const limit = LIMIT[path.extname(f)] ?? LIMIT.other
  if (all.length > limit) add('big', f, all.length, `${f} is ${all.length} lines (limit ${limit})`)
  if (!f.endsWith('.css') && lines.filter(Boolean).length > NOTES_FROM && !lines.some((l) => isNote(l, f))) {
    add('notes', f, 1, `${f} has no comments`)
  }
  let run = 0, dead = 0, first = 0
  lines.forEach((l, i) => {
    const body = l.replace(/^(\/\/|#)\s*/, '')
    const off = body !== l && /^(const|let|var|if ?\(|return\b|await |func |def |import |}|[\w.]+\(.*\);?$).*[;{})]$/.test(body)
    run = off ? run + 1 : 0
    if (run === 2) { dead += 2; first ||= i } else if (run > 2) dead++
  })
  if (dead) add('dead', f, dead, `${f}:${first} has ${dead} lines of switched-off code`)
}

// unused: the file's name appears in no other tracked text file. Swift is left out: Xcode builds whole folders.
const NAMES = /\.(js|jsx|ts|tsx|mjs|cjs|css|html|json|md|sh|ya?ml|toml|xml|py|command)$/
const everything = tracked.filter((f) => NAMES.test(f) && f !== STATE && !/package-lock\.json$/.test(f) && !SKIP.test(f))
  .map((f) => [f, text.get(f) ?? readFileSync(f, 'utf8')])
for (const f of source) {
  if (!/\.(js|jsx|ts|tsx|mjs|cjs|css)$/.test(f) || f === 'scripts/code-check.mjs' || /\.config\.\w+$/.test(f) || under(f, entry) || !f.includes('/')) continue
  const base = path.basename(f).replace(CODE, '')
  const name = base === 'index' ? path.basename(path.dirname(f)) : base
  if (!everything.some(([o, t]) => o !== f && t.includes(name))) add('unused', f, 1, `${f} is not mentioned anywhere`)
}

for (const f of files) {
  text.get(f).split('\n').forEach((l, i) => {
    const at = `${f}:${i + 1}`
    const say = /^\s*debugger;?\s*$/.test(l) ? 'debugger'
      : /^\s*(test|it|describe)\.only\(/.test(l) ? 'a test marked .only, so the others are skipped'
      : /^(<{7}|>{7}) /.test(l) ? 'a merge conflict mark'
      : /(\/\/|#|\/\*)\s*(TODO|FIXME|HACK|XXX)\b\W*(\s*\S+){0,2}\s*$/.test(l) ? "a TODO that doesn't say what is left" : null
    if (say) add('leftover', `${f}: ${l.trim()}`, 1, `${at} ${say}`)
  })
}

// undefined and idle come from ESLint, in projects that list it and have no ESLint setup of their own.
const pkg = existsSync('package.json') ? JSON.parse(readFileSync('package.json', 'utf8')) : {}
if (pkg.devDependencies?.eslint && !tracked.some((f) => /^(eslint\.config\.|\.eslintrc)/.test(f))) {
  const { ESLint } = await import('eslint').catch(() => {
    console.error('Code check: ESLint is not installed here. Run npm install first.')
    process.exit(2)
  })
  const { default: globals } = await import('globals')
  // Scripts these pages load from elsewhere.
  const outside = ['gtag', 'dataLayer', 'mapkit', 'Chart', 'Cropper', 'Stripe', 'turnstile', 'L', 'Sentry', 'Capacitor', 'Fuse']
  const js = files.filter((f) => /\.(js|jsx|mjs|cjs)$/.test(f))
  // Page scripts share their top-level names; a module only has what it imports.
  const isModule = (f) => /\.(mjs|cjs|jsx)$/.test(f) || /^\s*(import\b|export\b|(const|let|var) .*\brequire\()|\bmodule\.exports\b/m.test(text.get(f))
  const shared = js.filter((f) => !isModule(f) || /\bwindow\.\w+ = /.test(text.get(f))).map((f) => [f, text.get(f)])
  const onPage = (name, f) => !isModule(f) && shared.some(([, t]) => new RegExp(`(\\b(function|const|let|var|class) ${name}\\b|\\bwindow\\.${name} *=)`).test(t))
  // Page scripts are also called from HTML, often HTML the same file writes: onclick="openOrder(1)".
  const usedElsewhere = (name, f) => !isModule(f) && (new RegExp(`\\bon\\w+=\\\\?["'][^"']*\\b${name}\\b`).test(text.get(f)) || tracked.some((o) => o !== f && /\.(js|html)$/.test(o) && !SKIP.test(o)
    && new RegExp(`\\b${name}\\b`).test(text.get(o) ?? readFileSync(o, 'utf8'))))
  const lint = new ESLint({
    overrideConfigFile: true, allowInlineConfig: true,
    overrideConfig: [{
      files: ['**/*.{js,jsx,mjs,cjs}'],
      linterOptions: { reportUnusedDisableDirectives: 'off' },
      languageOptions: {
        ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } },
        globals: { ...globals.browser, ...globals.node, ...globals.serviceworker, ...globals.jest, ...Object.fromEntries(outside.map((n) => [n, 'readonly'])) },
      },
      rules: {
        'no-undef': 'error', 'no-const-assign': 'error', 'no-dupe-keys': 'error', 'no-dupe-else-if': 'error',
        'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
      },
    }],
  })
  for (const r of js.length ? await lint.lintFiles(js) : []) {
    const f = path.relative(process.cwd(), r.filePath)
    const idle = []
    for (const m of r.messages) {
      const name = /^'([^']+)'/.exec(m.message)?.[1]
      if (m.ruleId === 'no-unused-vars') { if (!usedElsewhere(name, f)) idle.push([name, m.line]) }
      else if (m.ruleId && !m.message.startsWith('Definition for rule') && !(m.ruleId === 'no-undef' && (name.startsWith('__') || onPage(name, f)))) {
        add('undefined', `${f}: ${name ?? m.ruleId}`, 1, `${f}:${m.line} ${m.message}`)
      }
    }
    if (idle.length) add('idle', f, idle.length, `${f} never uses ${idle.slice(0, 4).map(([n, l]) => `${n} (line ${l})`).join(', ')}${idle.length > 4 ? ` and ${idle.length - 4} more` : ''}`)
  }
}

const args = process.argv.slice(2)
const kinds = ['copied', 'big', 'notes', 'dead', 'unused', 'undefined', 'idle', 'leftover']
if (args.includes('--save')) {
  const known = {}
  for (const k of kinds) {
    const of = found.filter((x) => x.kind === k).sort((a, b) => (a.key < b.key ? -1 : 1))
    if (of.length) known[k] = Object.fromEntries(of.map((x) => [x.key, x.n]))
  }
  writeFileSync(STATE, `${JSON.stringify({ ignore: state.ignore ?? {}, entry: state.entry ?? {}, known }, null, 2)}\n`)
  console.log(`Saved ${found.length} known findings to ${STATE}.`)
  process.exit(0)
}
const allowed = (x) => {
  const was = state.known?.[x.kind]?.[x.key]
  return was !== undefined && x.n <= (x.kind === 'big' ? was * GROWTH : was)
}
const fresh = found.filter((x) => !allowed(x))
for (const x of args.includes('--list') ? found : fresh) console.log(`${x.kind.padEnd(9)} ${x.say}`)
const count = kinds.map((k) => `${k} ${found.filter((x) => x.kind === k).length}`).join(', ')
console.log(`Code check: ${files.length} files. ${fresh.length ? `${fresh.length} new` : 'Nothing new'} (all: ${count}).`)
process.exit(fresh.length ? 1 : 0)
