// The outside-links check must never open an affiliate link (each visit counts as a click with the partner) and must
// ask for every other address once per run. Uses a fake server on this machine; nothing here reaches the internet.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { affiliateProblem, checkLinks, collectLinks, isAffiliate } from './site-checks/external-links.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PRF = 'https://prf.hn/click/camref:abc123/pubref:website/destination:https%3A%2F%2Fhotels.example.com%2Fsearch%3Fq%3DDetroit'
const CJ = 'https://www.tkqlhce.com/click-100-200?sid=website&url=https%3A%2F%2Fstay.example.com%2F'

let server, base, dir
const hits = [] // every request the fake server got: "host/path"
// Stands in for the internet: whatever the address, the request goes to the fake server.
const fakeFetch = (address, options) => {
  const u = new URL(address)
  return fetch(base + u.pathname + u.search, { ...options, headers: { ...options.headers, 'x-asked-for': u.host } })
}

before(async () => {
  server = http.createServer((req, res) => {
    hits.push(req.headers['x-asked-for'] + req.url)
    const to = { '/moved': '/ok', '/to-partner': PRF, '/loop': '/loop' }[req.url]
    if (to) return res.writeHead(302, { location: to }).end()
    res.writeHead({ '/gone': 404, '/refused': 403 }[req.url] ?? 200).end('page')
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'external-links-'))
  const page = (...links) => links.map((l) => `<a href="${l.replace(/&/g, '&amp;')}">x</a>`).join('\n')
  const shared = ['https://site.example.com/ok', 'https://site.example.com/ok#part', PRF, CJ]
  fs.writeFileSync(path.join(dir, 'one.html'), page(...shared, 'https://site.example.com/moved', 'https://site.example.com/to-partner'))
  fs.writeFileSync(path.join(dir, 'two.html'), page(...shared, 'https://site.example.com/gone', 'https://site.example.com/refused', 'https://site.example.com/loop'))
})
after(() => { server.close(); fs.rmSync(dir, { recursive: true }) })

test('affiliate links are never opened and every other address is asked for once', async () => {
  const results = await checkLinks(collectLinks(dir).keys(), { fetch: fakeFetch })
  const partner = hits.filter((h) => !h.startsWith('site.example.com/'))
  assert.deepEqual(partner, [], 'a partner address was requested')
  assert.deepEqual([...hits].sort(), ['/gone', '/loop', '/moved', '/ok', '/refused', '/to-partner'].map((p) => 'site.example.com' + p))
  const status = Object.fromEntries(results.map((r) => [r.url.replace('https://site.example.com', ''), r.status]))
  assert.deepEqual(status, {
    '/ok': 200, '/moved': 200, '/gone': 404, '/refused': 403, '/loop': 'too many redirects',
    '/to-partner': 'affiliate, not opened', [PRF]: 'affiliate, not opened', [CJ]: 'affiliate, not opened',
  })
})

test('a badly formed affiliate link is reported', () => {
  assert.equal(affiliateProblem(PRF), null)
  assert.equal(affiliateProblem(CJ), null)
  for (const bad of [
    'http://prf.hn/click/camref:abc/destination:https%3A%2F%2Fa.example.com',
    'https://prf.hn/click/destination:https%3A%2F%2Fa.example.com',
    'https://prf.hn/click/camref:abc/destination:hotels',
    'https://prf.hn/click/camref:abc/destination:%E0%A4%A',
    'https://www.tkqlhce.com/click-100?url=https%3A%2F%2Fa.example.com',
    'https://www.tkqlhce.com/click-100-200?url=hotels',
    'https://www.getyourguide.com/s/?partner_id=&q=Detroit',
  ]) assert.ok(isAffiliate(bad) && affiliateProblem(bad), bad)
})

test('ordinary links are not mistaken for affiliate links', () => {
  for (const u of ['https://notprf.hn/x', 'https://www.viator.com/', 'https://en.wikipedia.org/wiki/Detroit']) assert.equal(isAffiliate(u), false, u)
})

test('every affiliate link on the site is well formed', () => {
  const links = [...collectLinks(ROOT).keys()].filter(isAffiliate)
  assert.ok(links.length > 0, 'found no affiliate links: has the detection stopped working?')
  assert.deepEqual(links.filter(affiliateProblem), [])
})
