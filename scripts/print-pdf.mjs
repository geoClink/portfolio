// Prints a page to a tagged PDF through Chrome's DevTools protocol (no packages: Node's built-in fetch and WebSocket).
// Chrome's --print-to-pdf flag writes an untagged PDF, which resume parsers (ATS) read as one image-like block,
// losing line breaks and reading order. Tagged output keeps real text lines.
// Usage: node scripts/print-pdf.mjs <url> <out.pdf>   (CHROME=/path/to/chrome to override)
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, out] = process.argv.slice(2);
if (!url || !out) { console.error('usage: node scripts/print-pdf.mjs <url> <out.pdf>'); process.exit(1); }
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = Number(process.env.CDP_PORT || 9333);
const profile = mkdtempSync(join(tmpdir(), 'print-pdf-'));
const chrome = spawn(CHROME, ['--headless', '--disable-gpu', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

try {
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    try { target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURI(url)}`, { method: 'PUT' })).json(); }
    catch { await sleep(100); }
  }
  if (!target) throw new Error('Chrome did not start');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const waiting = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const n = ++id; waiting.set(n, (m) => m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  // Wait for the page and its web fonts to finish loading
  for (let i = 0; i < 100; i++) {
    const r = await send('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true });
    if (r.result.value === 'complete') break;
    await sleep(100);
  }
  await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
  // Links to pages on this site must open the live site, not the local server this PDF is printed from.
  await send('Runtime.evaluate', { expression: `document.querySelectorAll('a[href]').forEach((a) => {
    if (a.origin === location.origin && a.pathname !== location.pathname) a.href = 'https://georgeclinkscalesdev.com' + a.pathname + a.search + a.hash; })` });
  await sleep(300);
  const pdf = await send('Page.printToPDF', {
    paperWidth: 8.5, paperHeight: 11, preferCSSPageSize: true,
    displayHeaderFooter: false, printBackground: false, generateTaggedPDF: true,
  });
  writeFileSync(out, Buffer.from(pdf.data, 'base64'));
  ws.close();
} finally {
  chrome.kill();
  await sleep(200);
  rmSync(profile, { recursive: true, force: true });
}
