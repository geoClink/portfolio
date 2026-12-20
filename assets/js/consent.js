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
    wrap.setAttribute('aria-label', 'Analytics preferences')
    wrap.innerHTML =
      '<style>' +
      // A slim bar along the bottom edge: full width, no card, no shadow. Stamped pages use Stamped's orange.
      '#gc-consent{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;box-sizing:border-box;margin:0;' +
      'display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:8px 24px;' +
      'background:' + (STAMPED ? '#fbf7f0' : '#ffffff') + ';color:#111827;border-top:1px solid ' + (STAMPED ? '#e7dccb' : '#e5e7eb') + ';' +
      'padding:10px 16px calc(10px + env(safe-area-inset-bottom));font:13px/1.45 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;text-align:left}' +
      '#gc-consent p{margin:0;max-width:40rem;color:inherit}' +
      '#gc-consent a{color:' + (STAMPED ? '#a3431a' : '#1d4ed8') + '}' +
      '#gc-consent .gc-row{display:flex;gap:8px}' +
      '#gc-consent button{font:inherit;font-weight:600;border-radius:' + (STAMPED ? '999px' : '8px') + ';padding:0 16px;min-height:36px;cursor:pointer;border:1px solid #d1d5db;' +
      'background:transparent;color:#111827 !important;height:auto;line-height:1.4;text-transform:none;letter-spacing:normal;box-shadow:none}' +
      '#gc-consent button.gc-accept{background:' + (STAMPED ? '#c4521f' : '#1d4ed8') + ' !important;border-color:' + (STAMPED ? '#c4521f' : '#1d4ed8') + ' !important;color:#fff !important}' +
      '@media (max-width:480px){#gc-consent{gap:8px;justify-content:stretch}#gc-consent p{flex:1 1 100%}#gc-consent .gc-row{flex:1 1 100%}#gc-consent button{flex:1}}' +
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

  function init() {
    if (isFramed()) return
    var choice = read()
    if (choice === 'granted') loadAnalytics()
    else if (choice !== 'denied') showBanner()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init)
  else init()
})()
