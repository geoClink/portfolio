// Read-only fetchers for figures.mjs --fetch, besides App Store downloads (appstore-downloads.mjs).
// Paths and ids come from ~/.appstoreconnect/figures-config.json (outside the repo):
//   "playServiceAccount": "~/squishy-build/play-api-key.json",   Google service account JSON
//   "playBucket": "pubsite_prod_8512718458291991665",            Play Console > Download reports > Cloud Storage URI
//   "tallyEnv": "~/Documents/GithubProjects/tally-web/.env"       has VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
//   "youtubeApiKey": "..."                                        YouTube Data API v3 key (public data only)
//   "squishyConfig" (optional): path to squishy-butter/src/lib/config.js, which holds the public URL and anon key
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { createSign } from 'node:crypto'

const CONFIG_PATH = `${homedir()}/.appstoreconnect/figures-config.json`
const expand = p => p.replace(/^~(?=\/)/, homedir())
const config = () => JSON.parse(readFileSync(CONFIG_PATH, 'utf8'))

// App Store rating and rating count for one app, US storefront (Apple's public lookup API).
export async function itunesLookup(appId) {
  const res = await fetch(`https://itunes.apple.com/lookup?id=${appId}&country=us`)
  const app = (await res.json()).results?.[0]
  if (!app) throw new Error(`App Store lookup found no app ${appId}`)
  return { averageUserRating: app.averageUserRating, userRatingCount: app.userRatingCount }
}

// Google service account -> OAuth token with read-only Cloud Storage scope.
async function googleToken(keyFile) {
  const key = JSON.parse(readFileSync(expand(keyFile), 'utf8'))
  const now = Math.floor(Date.now() / 1000)
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url')
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: key.client_email, scope: 'https://www.googleapis.com/auth/devstorage.read_only',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`
  const assertion = `${unsigned}.${createSign('RSA-SHA256').update(unsigned).sign(key.private_key).toString('base64url')}`
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  })
  if (!res.ok) throw new Error(`Google token: HTTP ${res.status}`)
  return (await res.json()).access_token
}

// Lifetime Google Play device installs for a package: the sum of "Daily Device Installs" across every monthly
// overview report Play has written. These run a day or two behind the Play Console.
export async function playInstalls(pkg) {
  const { playServiceAccount, playBucket } = config()
  if (!playServiceAccount || !playBucket) throw new Error(`${CONFIG_PATH}: set playServiceAccount and playBucket`)
  const headers = { Authorization: `Bearer ${await googleToken(playServiceAccount)}` }
  const base = `https://storage.googleapis.com/storage/v1/b/${playBucket}/o`
  const list = await (await fetch(`${base}?${new URLSearchParams({ prefix: `stats/installs/installs_${pkg}_`, maxResults: '1000' })}`, { headers })).json()
  const files = (list.items ?? []).map(i => i.name).filter(n => n.endsWith('_overview.csv'))
  if (!files.length) throw new Error(`No Play install reports for ${pkg} in ${playBucket}`)
  let total = 0
  for (const name of files) {
    const buf = Buffer.from(await (await fetch(`${base}/${encodeURIComponent(name)}?alt=media`, { headers })).arrayBuffer())
    const text = (buf[0] === 0xff && buf[1] === 0xfe) ? new TextDecoder('utf-16le').decode(buf.subarray(2)) : buf.toString('utf8').replace(/^﻿/, '')
    const [header, ...rows] = text.trim().split(/\r?\n/).map(l => l.split(','))
    const col = header.indexOf('Daily Device Installs')
    total += rows.reduce((s, r) => s + (Number(r[col]) || 0), 0)
  }
  return total
}

// Overall Google Play star rating for a package: "Total Average Rating" on the newest day of Play's
// monthly ratings report. (The public store page hides the rating until an app has enough of them.)
export async function playRating(pkg) {
  const { playServiceAccount, playBucket } = config()
  const headers = { Authorization: `Bearer ${await googleToken(playServiceAccount)}` }
  const base = `https://storage.googleapis.com/storage/v1/b/${playBucket}/o`
  const list = await (await fetch(`${base}?${new URLSearchParams({ prefix: `stats/ratings/ratings_${pkg}_`, maxResults: '1000' })}`, { headers })).json()
  const newest = (list.items ?? []).map(i => i.name).filter(n => n.endsWith('_overview.csv')).sort().pop()
  if (!newest) throw new Error(`No Play ratings reports for ${pkg}`)
  const buf = Buffer.from(await (await fetch(`${base}/${encodeURIComponent(newest)}?alt=media`, { headers })).arrayBuffer())
  const text = (buf[0] === 0xff && buf[1] === 0xfe) ? new TextDecoder('utf-16le').decode(buf.subarray(2)) : buf.toString('utf8').replace(/^\uFEFF/, '')
  const [header, ...rows] = text.trim().split(/\r?\n/).map(l => l.split(','))
  const col = header.indexOf('Total Average Rating')
  const rated = rows.map(r => Number(r[col])).filter(n => n > 0)
  if (!rated.length) throw new Error(`No rating yet in ${newest}`)
  return rated.at(-1)
}

// Google Play figures for the last 28 days, from the monthly report files: device acquisitions (Daily Device
// Installs) and devices with the app installed (Active Device Installs) from stats/installs, and store listing
// conversion from stats/store_performance. Each comes with the last day it covers.
export async function playWindow(pkg) {
  const { playServiceAccount, playBucket } = config()
  if (!playServiceAccount || !playBucket) throw new Error(`${CONFIG_PATH}: set playServiceAccount and playBucket`)
  const headers = { Authorization: `Bearer ${await googleToken(playServiceAccount)}` }
  const base = `https://storage.googleapis.com/storage/v1/b/${playBucket}/o`
  const list = async prefix => ((await (await fetch(`${base}?${new URLSearchParams({ prefix, maxResults: '1000' })}`, { headers })).json()).items ?? []).map(i => i.name).sort()
  const rows = async name => {
    const buf = Buffer.from(await (await fetch(`${base}/${encodeURIComponent(name)}?alt=media`, { headers })).arrayBuffer())
    const text = (buf[0] === 0xff && buf[1] === 0xfe) ? new TextDecoder('utf-16le').decode(buf.subarray(2)) : buf.toString('utf8').replace(/^\uFEFF/, '')
    const [header, ...lines] = text.trim().split(/\r?\n/).map(l => l.split(','))
    return lines.map(l => Object.fromEntries(header.map((h, i) => [h, l[i]])))
  }
  const lastTwo = async (prefix, suffix) => (await Promise.all((await list(prefix)).filter(n => n.endsWith(suffix)).slice(-2).map(rows))).flat()
  const day = s => new Date(`${s}T00:00:00Z`)

  const installs = (await lastTwo(`stats/installs/installs_${pkg}_`, '_overview.csv')).sort((a, b) => a.Date < b.Date ? -1 : 1)
  if (!installs.length) throw new Error(`No Play install reports for ${pkg}`)
  const last = installs.at(-1), window = installs.slice(-28)
  const acquisitions = window.reduce((s, r) => s + (Number(r['Daily Device Installs']) || 0), 0)

  const traffic = await lastTwo(`stats/store_performance/store_performance_${pkg}_`, '_traffic_source.csv')
  const trafficEnd = traffic.reduce((m, r) => r.Date > m ? r.Date : m, '')
  const from = new Date(day(trafficEnd) - 27 * 86400000).toISOString().slice(0, 10)
  let acq = 0, visitors = 0
  for (const r of traffic) if (r.Date >= from) { acq += Number(r['Store listing acquisitions']) || 0; visitors += Number(r['Store listing visitors']) || 0 }

  return {
    acquisitions, acquisitionsEnd: day(last.Date),
    installedDevices: Number(last['Active Device Installs']) || 0, installedDevicesDate: day(last.Date),
    conversion: visitors ? acq / visitors * 100 : 0, conversionEnd: day(trafficEnd),
  }
}

// Public YouTube channel totals: lifetime views, number of public videos and subscribers. `channel` is a
// handle like "@tallytimetracker" or a channel id starting with "UC". Needs youtubeApiKey (YouTube Data API v3).
export async function youtubeChannel(channel) {
  const { youtubeApiKey } = config()
  if (!youtubeApiKey) throw new Error(`${CONFIG_PATH}: set youtubeApiKey`)
  const which = channel.startsWith('@') ? `forHandle=${encodeURIComponent(channel)}` : `id=${encodeURIComponent(channel)}`
  const res = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=statistics&${which}&key=${youtubeApiKey}`)
  const json = await res.json()
  if (json.error) throw new Error(`YouTube ${channel}: ${json.error.code} ${json.error.message}`)
  const stats = json.items?.[0]?.statistics
  if (!stats) throw new Error(`YouTube found no channel ${channel}`)
  return { views: Number(stats.viewCount), videos: Number(stats.videoCount), subscribers: Number(stats.subscriberCount) }
}

// Account count from a Supabase project, through a database function that returns only the total (public_account_count).
async function publicAccountCount(label, url, key) {
  const res = await fetch(`${url}/rest/v1/rpc/public_account_count`, {
    method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: '{}',
  })
  if (!res.ok) throw new Error(`${label} account count: HTTP ${res.status} (does public_account_count exist?)`)
  return Number(await res.json())
}

export async function tallyAccounts() {
  const { tallyEnv } = config()
  if (!tallyEnv) throw new Error(`${CONFIG_PATH}: set tallyEnv`)
  const env = Object.fromEntries(readFileSync(expand(tallyEnv), 'utf8').split('\n')
    .map(l => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/)).filter(Boolean).map(m => [m[1], m[2]]))
  const url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error(`${tallyEnv}: VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY missing`)
  return publicAccountCount('Tally', url, key)
}

// Squishy Butter player accounts (guests not counted). The public URL and anon key are read from
// the app's own src/lib/config.js (PROD_URL, PROD_ANON_KEY); set "squishyConfig" to point elsewhere.
export async function squishyAccounts() {
  const path = expand(config().squishyConfig ?? '~/Documents/GithubProjects/squishy-butter/src/lib/config.js')
  const src = readFileSync(path, 'utf8')
  const url = src.match(/PROD_URL\s*=\s*'([^']+)'/)?.[1], key = src.match(/PROD_ANON_KEY\s*=\s*'([^']+)'/)?.[1]
  if (!url || !key) throw new Error(`${path}: PROD_URL or PROD_ANON_KEY not found`)
  return publicAccountCount('Squishy Butter', url, key)
}
