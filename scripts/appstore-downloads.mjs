// Lifetime first-time App Store downloads per app, from App Store Connect sales reports (read-only GETs).
// Used by figures.mjs --fetch; also runs alone: node scripts/appstore-downloads.mjs
//
// Credentials stay outside the repo, in ~/.appstoreconnect/figures-config.json:
//   { "keyId": "...", "issuerId": "...", "keyPath": "~/.appstoreconnect/private_keys/AuthKey_XXXX.p8",
//     "vendorNumber": "...", "since": "2025" }
// vendorNumber is on App Store Connect > Payments and Financial Reports (top left).
// "since" is the first year with sales; earlier years are skipped.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { createSign } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const CONFIG_PATH = `${homedir()}/.appstoreconnect/figures-config.json`
const API = 'https://api.appstoreconnect.apple.com/v1/salesReports'
// Product types that count as a first-time download: iPhone, universal, iPad, Mac, custom/B2B apps.
// Re-downloads (3, 3F, 3T, F3) and updates (7, 7F, 7T, F7) are left out, as in App Store Connect's own count.
const FIRST_TIME = new Set(['1', '1F', '1T', 'F1', '1E', '1EP', '1EU'])

const expand = p => p.replace(/^~(?=\/)/, homedir())
const b64url = b => Buffer.from(b).toString('base64url')

function loadConfig() {
  let config
  try { config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8')) }
  catch { throw new Error(`Missing ${CONFIG_PATH} (see the top of scripts/appstore-downloads.mjs)`) }
  for (const k of ['keyId', 'issuerId', 'keyPath', 'vendorNumber', 'since'])
    if (!config[k]) throw new Error(`${CONFIG_PATH}: "${k}" is empty`)
  return config
}

function token({ keyId, issuerId, keyPath }) {
  const now = Math.floor(Date.now() / 1000)
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: keyId, typ: 'JWT' }))
  const body = b64url(JSON.stringify({ iss: issuerId, aud: 'appstoreconnect-v1', iat: now, exp: now + 15 * 60 }))
  const sig = createSign('SHA256').update(`${head}.${body}`)
    .sign({ key: readFileSync(expand(keyPath)), dsaEncoding: 'ieee-p1363' })
  return `${head}.${body}.${b64url(sig)}`
}

// One summary report as rows of { column: value }. A 404 means no sales in that period.
async function report(config, jwt, frequency, reportDate) {
  const params = new URLSearchParams({
    'filter[frequency]': frequency, 'filter[reportType]': 'SALES', 'filter[reportSubType]': 'SUMMARY',
    'filter[vendorNumber]': config.vendorNumber, 'filter[reportDate]': reportDate, 'filter[version]': '1_0',
  })
  const res = await fetch(`${API}?${params}`, { headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/a-gzip' } })
  if (res.status === 404) return []
  if (!res.ok) throw new Error(`${frequency} ${reportDate}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`)
  const [header, ...lines] = gunzipSync(Buffer.from(await res.arrayBuffer())).toString('utf8').trim().split('\n')
  const cols = header.split('\t')
  return lines.map(l => Object.fromEntries(l.split('\t').map((v, i) => [cols[i], v])))
}

const pad = n => String(n).padStart(2, '0')

// Every row from `since` up to yesterday: past years as YEARLY reports, this year's finished months as MONTHLY,
// this month's days as DAILY. Apple publishes a yearly or monthly report some days after the period ends, and a
// late report looks the same as no sales (404). So if last year's report is missing its months are read instead,
// and if last month's is missing its days are.
async function lifetimeRows(config, jwt, today = new Date()) {
  const y = today.getUTCFullYear(), m = today.getUTCMonth() + 1, d = today.getUTCDate()
  const get = (frequency, date) => report(config, jwt, frequency, date)
  const rows = []
  const addDays = async (year, month, last) => {
    for (let day = 1; day <= last; day++) rows.push(...await get('DAILY', `${year}-${pad(month)}-${pad(day)}`))
  }
  const addMonths = async (year, last) => {
    for (let month = 1; month <= last; month++) {
      const monthly = await get('MONTHLY', `${year}-${pad(month)}`)
      rows.push(...monthly)
      const isLastMonth = (y - year) * 12 + (m - month) === 1
      if (!monthly.length && isLastMonth) await addDays(year, month, new Date(Date.UTC(year, month, 0)).getUTCDate())
    }
  }
  for (let year = Number(config.since); year < y; year++) {
    const yearly = await get('YEARLY', String(year))
    rows.push(...yearly)
    if (!yearly.length && year === y - 1) await addMonths(year, 12)
  }
  await addMonths(y, m - 1)
  await addDays(y, m, d - 1)
  return rows
}

// Returns { [appleId]: { name, downloads } } for every app with first-time downloads.
export async function appStoreDownloads(today) {
  const config = loadConfig()
  const apps = {}
  for (const row of await lifetimeRows(config, token(config), today)) {
    if (!FIRST_TIME.has(row['Product Type Identifier'])) continue
    const id = row['Apple Identifier']
    apps[id] ??= { name: row['Title'], downloads: 0 }
    apps[id].downloads += Number(row['Units']) || 0
  }
  if (!Object.keys(apps).length) throw new Error('App Store Connect returned no downloads at all')
  return apps
}

// First-time downloads and redownloads for one app over the last `days` days of DAILY reports, ending on the
// newest day Apple has published (reports land a day or so late). Returns { firstTime, redownloads, end }.
const REDOWNLOAD = new Set(['3', '3F', '3T', 'F3'])
export async function appStoreWindow(appId, days = 30) {
  const config = loadConfig()
  const jwt = token(config)
  const iso = d => d.toISOString().slice(0, 10)
  let end = new Date(Date.now() - 86400000)
  for (let i = 0; i < 4 && !(await report(config, jwt, 'DAILY', iso(end))).length; i++) end = new Date(end - 86400000)
  let firstTime = 0, redownloads = 0
  for (let i = 0; i < days; i++) {
    for (const row of await report(config, jwt, 'DAILY', iso(new Date(end - i * 86400000)))) {
      if (row['Apple Identifier'] !== String(appId)) continue
      const type = row['Product Type Identifier'], units = Number(row['Units']) || 0
      if (FIRST_TIME.has(type)) firstTime += units
      else if (REDOWNLOAD.has(type)) redownloads += units
    }
  }
  return { firstTime, redownloads, end }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const apps = await appStoreDownloads()
  for (const [id, a] of Object.entries(apps).sort((x, y) => y[1].downloads - x[1].downloads))
    console.log(`${String(a.downloads).padStart(7)}  ${a.name} (${id})`)
  console.log(`${String(Object.values(apps).reduce((s, a) => s + a.downloads, 0)).padStart(7)}  total`)
}
