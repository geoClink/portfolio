// Slow check, not part of the normal test run: fetch every external link on the built site once and list the ones
// that don't answer. Usage: node scripts/site-checks/external-links.mjs [dir=.]
// Some sites refuse scripts (403/429/999) while working in a browser; those are listed as "check by hand", not failures.
import fs from 'node:fs'
import path from 'node:path'
import { listHtml, externalRefs } from './lib.mjs'

const dir = path.resolve(process.argv[2] ?? '.')
const SKIP_HOSTS = /^(localhost|127\.0\.0\.1|schema\.org|www\.w3\.org|fonts\.(googleapis|gstatic)\.com)$/
const byUrl = new Map()
for (const f of listHtml(dir, { skip: ['downloads', 'node_modules', '.claude', '.git', 'tools', 'test-results', 'assets'] })) {
  for (const u of externalRefs(fs.readFileSync(path.join(dir, f), 'utf8'))) {
    if (SKIP_HOSTS.test(new URL(u).hostname)) continue
    if (!byUrl.has(u)) byUrl.set(u, [])
    byUrl.get(u).push(f)
  }
}

async function probe(url) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const res = await fetch(url, { method, redirect: 'follow', signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'Mozilla/5.0 (link check)' } })
      if (res.ok) return { ok: true, status: res.status }
      if (method === 'GET') return { ok: false, status: res.status }
    } catch (e) {
      if (method === 'GET') return { ok: false, status: e.name === 'TimeoutError' ? 'timeout' : e.cause?.code ?? e.message }
    }
  }
}

const urls = [...byUrl.keys()]
const results = []
for (let i = 0; i < urls.length; i += 6) {
  results.push(...await Promise.all(urls.slice(i, i + 6).map(async (u) => ({ url: u, ...(await probe(u)) }))))
}
const blocked = results.filter((r) => !r.ok && [401, 403, 405, 429, 999].includes(r.status))
const broken = results.filter((r) => !r.ok && !blocked.includes(r))
console.log(`${urls.length} external links, ${broken.length} broken, ${blocked.length} refused scripts (check by hand)`)
for (const r of broken) console.log(`BROKEN ${r.status} ${r.url}\n  on ${byUrl.get(r.url).slice(0, 3).join(', ')}`)
for (const r of blocked) console.log(`CHECK  ${r.status} ${r.url}`)
process.exitCode = broken.length ? 1 : 0
