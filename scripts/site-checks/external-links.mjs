// Slow check, not part of the normal test run: fetch every external link on the built site once and list the ones
// that don't answer. Usage: node scripts/site-checks/external-links.mjs [dir=.]
// Some sites refuse scripts (403/429/999) while working in a browser; those are listed as "check by hand", not failures.
// Affiliate links are never opened, because every visit counts as a click with the partner: they are only checked for
// being well formed. That also holds when another link redirects to one. Each other address is requested once per run,
// however many pages (or #anchors, or redirects) lead to it. Test: scripts/external-links.test.mjs (local server only).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { listHtml, externalRefs } from './lib.mjs'

const SKIP_HOSTS = /^(localhost|127\.0\.0\.1|schema\.org|www\.w3\.org|fonts\.(googleapis|gstatic)\.com)$/
const SKIP_DIRS = ['downloads', 'node_modules', '.claude', '.git', 'tools', 'test-results', 'assets']
const MAX_REDIRECTS = 10

// ---------- affiliate links ----------

const onHost = (url, ...hosts) => hosts.some((h) => url.hostname === h || url.hostname.endsWith('.' + h))

// Click-counting redirect hosts of the affiliate networks: Partnerize, CJ, Awin, ShareASale, Rakuten, Impact, Amazon.
const REDIRECT_HOSTS = [
  'prf.hn',
  'tkqlhce.com', 'anrdoezrs.net', 'dpbolvw.net', 'jdoqocy.com', 'kqzyfj.com', 'emjcd.com',
  'awin1.com', 'shareasale.com', 'linksynergy.com', 'sjv.io', 'pxf.io', 'amzn.to',
]
// Partner sites that count a visit from an id in the address itself.
const TAGGED = [
  { host: 'getyourguide.com', param: 'partner_id' },
  { host: 'viator.com', param: 'pid' },
]

export function isAffiliate(address) {
  let url
  try { url = new URL(address) } catch { return false }
  return onHost(url, ...REDIRECT_HOSTS) || TAGGED.some((t) => onHost(url, t.host) && url.searchParams.has(t.param))
}

const isWebAddress = (s) => {
  try { const u = new URL(s); return u.protocol === 'https:' && u.hostname.includes('.') } catch { return false }
}

// What is wrong with an affiliate address, or null when it is well formed. Reads the text only.
export function affiliateProblem(address) {
  if (!isWebAddress(address)) return 'not a full https address'
  const url = new URL(address)
  if (onHost(url, 'prf.hn')) {
    const m = url.pathname.match(/^\/click\/camref:[A-Za-z0-9]+\/(?:pubref:[^/]+\/)?destination:([^/]+)$/)
    if (!m) return 'not /click/camref:ID/destination:ADDRESS'
    let target
    try { target = decodeURIComponent(m[1]) } catch { return 'destination is badly encoded' }
    return isWebAddress(target) ? null : 'destination is not a full https address'
  }
  if (onHost(url, 'tkqlhce.com', 'anrdoezrs.net', 'dpbolvw.net', 'jdoqocy.com', 'kqzyfj.com')) {
    if (!/^\/click-\d+-\d+$/.test(url.pathname)) return 'not /click-ID-ID'
    const target = url.searchParams.get('url')
    return target === null || isWebAddress(target) ? null : 'url is not a full https address'
  }
  const tag = TAGGED.find((t) => onHost(url, t.host))
  if (tag && !url.searchParams.get(tag.param)) return `${tag.param} is empty`
  return null
}

// ---------- the check ----------

const withoutAnchor = (address) => address.split('#')[0]

// Every external address on the pages, without its #anchor -> the pages it is on.
export function collectLinks(dir) {
  const byUrl = new Map()
  for (const f of listHtml(dir, { skip: SKIP_DIRS })) {
    for (const ref of externalRefs(fs.readFileSync(path.join(dir, f), 'utf8'))) {
      const u = withoutAnchor(ref)
      if (URL.canParse(u) && SKIP_HOSTS.test(new URL(u).hostname)) continue
      if (!byUrl.has(u)) byUrl.set(u, new Set())
      byUrl.get(u).add(f)
    }
  }
  return byUrl
}

export async function checkLinks(addresses, { fetch = globalThis.fetch, timeout = 15000, atOnce = 6 } = {}) {
  const asked = new Map() // address -> the one answer it gave this run
  const ask = (address) => {
    if (!asked.has(address)) asked.set(address, (async () => {
      // Redirects are followed by hand so that one leading to an affiliate address can stop there.
      const res = await fetch(address, { redirect: 'manual', signal: AbortSignal.timeout(timeout), headers: { 'user-agent': 'Mozilla/5.0 (link check)' } })
      await res.body?.cancel()
      return { status: res.status, ok: res.ok, location: res.headers.get('location') }
    })())
    return asked.get(address)
  }

  async function visit(start) {
    let address = start
    try {
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        if (isAffiliate(address)) {
          const problem = affiliateProblem(address)
          return { ok: !problem, status: problem ?? 'affiliate, not opened', affiliate: true }
        }
        const res = await ask(address)
        if (res.status < 300 || res.status >= 400 || !res.location) return { ok: res.ok, status: res.status }
        address = withoutAnchor(new URL(res.location, address).href)
      }
      return { ok: false, status: 'too many redirects' }
    } catch (e) {
      return { ok: false, status: e.name === 'TimeoutError' ? 'timeout' : e.cause?.code ?? e.message }
    }
  }

  const urls = [...new Set([...addresses].map(withoutAnchor))]
  const results = []
  for (let i = 0; i < urls.length; i += atOnce) {
    results.push(...await Promise.all(urls.slice(i, i + atOnce).map(async (url) => ({ url, ...(await visit(url)) }))))
  }
  return results
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const byUrl = collectLinks(path.resolve(process.argv[2] ?? '.'))
  const results = await checkLinks(byUrl.keys())
  const blocked = results.filter((r) => !r.ok && [401, 403, 405, 429, 999].includes(r.status))
  const broken = results.filter((r) => !r.ok && !blocked.includes(r))
  const affiliate = results.filter((r) => r.affiliate).length
  console.log(`${results.length} external links, ${broken.length} broken, ${blocked.length} refused scripts (check by hand), ${affiliate} affiliate links read but not opened`)
  for (const r of broken) console.log(`BROKEN ${r.status} ${r.url}\n  on ${[...byUrl.get(r.url)].slice(0, 3).join(', ')}`)
  for (const r of blocked) console.log(`CHECK  ${r.status} ${r.url}`)
  process.exitCode = broken.length ? 1 : 0
}
