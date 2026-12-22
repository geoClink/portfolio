// Loads Google Analytics and Microsoft Clarity only after the visitor accepts.
(function () {
  var KEY = 'gc_analytics_consent' // 'granted' | 'denied'
  // Stamped pages report to their own property, so they stay out of the portfolio's numbers.
  // The exception is /stamped.html, the portfolio's own case study about the app.
  var STAMPED = /^\/stamped/.test(location.pathname) && !/^\/stamped(\.html)?\/?$/.test(location.pathname)
  var GA_ID = STAMPED ? 'G-4ZBE8RVM4P' : 'G-GTLNJGZN8P'
  var CLARITY_ID = STAMPED ? null : 'yaar5e101p'

  window.dataLayer = window.dataLayer || []
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments) }

  function read() { try { return localStorage.getItem(KEY) } catch (e) { return null } }
  function write(v) { try { localStorage.setItem(KEY, v) } catch (e) { /* private mode */ } }

  // Embedded previews: no banner over the preview, and no tracking there.
  function isFramed() { try { return window.self !== window.top } catch (e) { return true } }

  var loaded = false
  function loadAnalytics() {
    if (loaded) return
    loaded = true
    var ga = document.createElement('script')
    ga.async = true
    ga.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID
    document.head.appendChild(ga)
    window.gtag('js', new Date())
    window.gtag('config', GA_ID)

    // GoatCounter page counts: cookie-free, but still a count, so it waits for Accept like the rest.
    var gc = document.createElement('script')
    gc.async = true
    gc.src = 'https://gc.zgo.at/count.js'
    gc.setAttribute('data-goatcounter', 'https://georgeclinkscales.goatcounter.com/count')
    document.head.appendChild(gc)

    if (!CLARITY_ID) return
    ;(function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments) }
      t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y)
    })(window, document, 'clarity', 'script', CLARITY_ID)
  }

  function closeBanner() {
    var el = document.getElementById('gc-consent')
    if (el) el.remove()
  }

  function choose(value) {
    write(value)
    closeBanner()
    if (value === 'granted') loadAnalytics()
    // Declining after accepting can't unload scripts already running; a reload stops them.
    else if (loaded) location.reload()
  }

  function showBanner() {
    if (document.getElementById('gc-consent')) return
    var wrap = document.createElement('div')
    wrap.id = 'gc-consent'
    wrap.setAttribute('role', 'dialog')
    wrap.setAttribute('aria-live', 'polite')
    // The bar's design tokens. It runs on pages with different stylesheets (portfolio, Stamped, city
    // pages), so it carries its own instead of reading a page's :root.
    var TOKENS = [
      '--gc-bg:' + (STAMPED ? '#fbf7f0' : '#ffffff'),
      '--gc-line:' + (STAMPED ? '#e7dccb' : '#e5e7eb'),
      '--gc-link:' + (STAMPED ? '#a3431a' : '#1d4ed8'),
      '--gc-accent:' + (STAMPED ? '#c4521f' : '#1d4ed8'),
      '--gc-radius:' + (STAMPED ? '999px' : '8px'),
      '--gc-ink:#111827', '--gc-button-line:#d1d5db', '--gc-on-accent:#fff',
      '--gc-space-2:8px', '--gc-space-2-5:10px', '--gc-space-4:16px', '--gc-space-6:24px',
      '--gc-text:13px', '--gc-line-w:1px', '--gc-button-h:44px', '--gc-measure:40rem'
    ].join(';')
    wrap.setAttribute('aria-label', 'Analytics preferences')
    wrap.innerHTML =
      '<style>' +
      // Tokens: the only raw values in the bar. Stamped pages use Stamped's paper and orange.
      '#gc-consent{' + TOKENS + '}' +
      // A slim bar along the bottom edge: full width, no card, no shadow.
      '#gc-consent{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;box-sizing:border-box;margin:0;' +
      'display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:var(--gc-space-2) var(--gc-space-6);' +
      'background:var(--gc-bg);color:var(--gc-ink);border-top:var(--gc-line-w) solid var(--gc-line);' +
      'padding:var(--gc-space-2-5) var(--gc-space-4) calc(var(--gc-space-2-5) + env(safe-area-inset-bottom));font:var(--gc-text)/1.45 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;text-align:left}' +
      '#gc-consent p{margin:0;max-width:var(--gc-measure);color:inherit}' +
      '#gc-consent a{color:var(--gc-link)}' +
      '#gc-consent .gc-row{display:flex;gap:var(--gc-space-2)}' +
      '#gc-consent button{font:inherit;font-weight:600;border-radius:var(--gc-radius);padding:0 var(--gc-space-4);min-height:var(--gc-button-h);cursor:pointer;border:var(--gc-line-w) solid var(--gc-button-line);' +
      'background:transparent;color:var(--gc-ink) !important;height:auto;line-height:1.4;text-transform:none;letter-spacing:normal;box-shadow:none}' +
      '#gc-consent button.gc-accept{background:var(--gc-accent) !important;border-color:var(--gc-accent) !important;color:var(--gc-on-accent) !important}' +
      '@media (max-width:480px){#gc-consent{gap:var(--gc-space-2);justify-content:stretch}#gc-consent p{flex:1 1 100%}#gc-consent .gc-row{flex:1 1 100%}#gc-consent button{flex:1}}' +
      '</style>' +
      '<p>This site uses ' + (STAMPED ? 'Google Analytics' : 'Google Analytics and Microsoft Clarity') + ' to understand how it\'s used. ' +
      (STAMPED ? 'It only runs' : 'They only run') + ' if you accept. <a href="/privacy.html">Privacy policy</a></p>' +
      '<div class="gc-row"><button type="button" class="gc-decline">Decline</button>' +
      '<button type="button" class="gc-accept">Accept</button></div>'
    wrap.querySelector('.gc-accept').addEventListener('click', function () { choose('granted') })
    wrap.querySelector('.gc-decline').addEventListener('click', function () { choose('denied') })
    document.body.appendChild(wrap)
  }

  // Footer "Cookie settings" links call this to change the choice.
  window.gcConsent = { open: showBanner }
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('[data-consent-open]')
    if (!link) return
    e.preventDefault()
    showBanner()
  })

  function init() {
    if (isFramed()) return
    var choice = read()
    if (choice === 'granted') loadAnalytics()
    else if (choice !== 'denied') showBanner()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
})()
