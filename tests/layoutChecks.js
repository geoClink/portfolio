// Layout checks for the translation-layout test: overflow, clipped text, spilled controls, overlapping text,
// and the pseudo-long text that stands in for a browser translation. Same checks as tally-web e2e/a11y.

export async function reflowProblems(page) {
  return page.evaluate(() => {
    const out = []
    const over = document.documentElement.scrollWidth - window.innerWidth
    if (over > 1) out.push(`page scrolls sideways by ${over}px`)
    const name = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : ''} "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`
    const shown = (el) => {
      const cs = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 1 && r.height > 1
        && !el.closest('[aria-hidden="true"], [hidden], [inert], .sr-only, .visually-hidden, svg')
    }
    for (const el of document.querySelectorAll('body *')) {
      if (!shown(el) || !(el.textContent || '').trim()) continue
      const cs = getComputedStyle(el)
      // scrollable regions (wide tables, code) are allowed: they scroll on their own and say so
      if (/auto|scroll/.test(cs.overflowX)) continue
      // a web address in a mock browser bar is cut with … the way a real address bar does it
      const isUrl = /^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test((el.textContent || '').trim())
      if (cs.textOverflow === 'ellipsis' && !isUrl && el.scrollWidth > el.clientWidth + 1) out.push(`text cut off with … in ${name(el)}`)
      else if (!isUrl && /hidden|clip/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.children.length === 0) out.push(`text clipped in ${name(el)}`)
      if (el.children.length === 0 && !el.closest('[class*="scroll"], pre, code, table')) {
        const r = el.getBoundingClientRect()
        let scroller = el.parentElement
        while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowX)) scroller = scroller.parentElement
        // a skip link waits fully off-screen until it gets focus: that is hiding, not overflow
        const offscreen = r.right <= 0 || r.left >= window.innerWidth
        if (!scroller && !offscreen && (r.right > window.innerWidth + 1 || r.left < -1)) out.push(`${name(el)} sticks out of the window`)
      }
    }
    return [...new Set(out)].slice(0, 15)
  })
}

// Turns every visible text node into pseudo-German. Deterministic, so a failure repeats.
export async function pseudoLong(page) {
  await page.evaluate(() => {
    const LONG = ['Zeiterfassungseinstellungen', 'Stundenzettelfreigabe', 'Rechnungsempfänger', 'Arbeitszeitnachweis']
    const ACC = { a: 'ä', e: 'ë', i: 'ï', o: 'ö', u: 'ü', A: 'Ä', E: 'Ë', I: 'Ï', O: 'Ö', U: 'Ü' }
    let n = 0
    const stretch = (w) => {
      n++
      if (w.length > 3 && n % 5 === 0) return LONG[n % LONG.length]
      const extra = Math.ceil(w.length * 0.4)
      return w.replace(/[aeiouAEIOU]/g, (c) => ACC[c]) + 'ß'.repeat(extra)
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (t) => (!t.nodeValue.trim() || t.parentElement.closest('script, style, code, pre, svg, textarea, [contenteditable], [translate="no"], .notranslate'))
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    })
    const nodes = []
    while (walker.nextNode()) nodes.push(walker.currentNode)
    // numbers, times and amounts stay as they are; only words grow
    for (const t of nodes) t.nodeValue = t.nodeValue.replace(/\p{L}[\p{L}'’-]*/gu, stretch)
  })
  await page.waitForTimeout(300)
}

export async function overlapProblems(page) {
  return page.evaluate(() => {
    const out = []
    const name = (el) => `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/)[0] : ''} "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)}"`
    // the body of a closed <details> is not drawn, though it still reports boxes
    const hidden = (el) => el.closest('[aria-hidden="true"], [hidden], [inert], .sr-only, .visually-hidden, svg, dialog:not([open])')
      || (el.closest('details:not([open])') && !el.closest('summary'))
    const visible = (el) => { const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.opacity !== '0' && cs.display !== 'none' }
    // the box the text is actually shown in: clipped by any ancestor that hides overflow
    const clipOf = (el) => {
      let r = { left: -1e9, top: -1e9, right: 1e9, bottom: 1e9 }
      for (let a = el; a && a !== document.body; a = a.parentElement) {
        if (/hidden|clip|auto|scroll/.test(getComputedStyle(a).overflow)) {
          const b = a.getBoundingClientRect()
          r = { left: Math.max(r.left, b.left), top: Math.max(r.top, b.top), right: Math.min(r.right, b.right), bottom: Math.min(r.bottom, b.bottom) }
        }
      }
      return r
    }
    // fixed and sticky bars (consent banner, app header) float over the page on purpose: text is only compared
    // with text in the same layer
    const layerOf = (el) => { for (let a = el; a; a = a.parentElement) if (/fixed|sticky/.test(getComputedStyle(a).position)) return a; return null }
    const texts = []
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const t = walker.currentNode, el = t.parentElement
      if (!t.nodeValue.trim() || hidden(el) || !visible(el) || el.closest('script, style')) continue
      const range = document.createRange(); range.selectNodeContents(t)
      const clip = clipOf(el)
      for (const r of range.getClientRects()) {
        const box = { left: Math.max(r.left, clip.left), top: Math.max(r.top, clip.top), right: Math.min(r.right, clip.right), bottom: Math.min(r.bottom, clip.bottom) }
        if (box.right - box.left > 2 && box.bottom - box.top > 2) texts.push({ el, box, layer: layerOf(el) })
      }
      // a button or link that spills its words outside its own box
      const ctl = el.closest('button, a, [role="button"], [role="tab"], label')
      // a badge pinned to the control's corner (position: absolute) sits half outside it on purpose
      if (ctl && !hidden(ctl) && !(el !== ctl && getComputedStyle(el).position === 'absolute')) {
        // only the part of the text that is shown: a deliberate "…" inside the control is not a spill
        const c = ctl.getBoundingClientRect(), whole = range.getBoundingClientRect(), clip = clipOf(el)
        const r = { left: Math.max(whole.left, clip.left), top: Math.max(whole.top, clip.top), right: Math.min(whole.right, clip.right), bottom: Math.min(whole.bottom, clip.bottom) }
        const cs = getComputedStyle(ctl)
        if (cs.display !== 'inline' && c.width > 0 && (r.right > c.right + 2 || r.left < c.left - 2 || r.bottom > c.bottom + 2 || r.top < c.top - 2))
          out.push(`text spills out of ${name(ctl)}`)
      }
    }
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j]
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el) || a.layer !== b.layer) continue
      const w = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
      const h = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
      // more than half a line: neighbouring lines of a tilted card (the landing receipt) touch at their corners
      const line = Math.min(a.box.bottom - a.box.top, b.box.bottom - b.box.top)
      if (w > 3 && h > line / 2) out.push(`text overlaps: ${name(a.el)} and ${name(b.el)}`)
    }
    return [...new Set(out)].slice(0, 15)
  })
}
