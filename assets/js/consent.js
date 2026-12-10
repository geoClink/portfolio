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
      '#gc-consent{position:fixed;left:auto;right:16px;bottom:16px;z-index:2147483000;width:min(340px,calc(100vw - 32px));box-sizing:border-box;margin:0;' +
      'background:#ffffff;color:#111827;border:1px solid #e5e7eb;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.15);' +
      'padding:14px;font:13px/1.45 Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;text-align:left}' +
      '#gc-consent p{margin:0 0 12px;color:inherit}' +
      '#gc-consent a{color:#1d4ed8}' +
      '#gc-consent .gc-row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}' +
      '#gc-consent button{font:inherit;font-weight:600;border-radius:10px;padding:8px 14px;cursor:pointer;border:1px solid #d1d5db;' +
      'background:transparent;color:#111827 !important;height:auto;line-height:1.4;text-transform:none;letter-spacing:normal;box-shadow:none}' +
      '#gc-consent button.gc-accept{background:#1d4ed8 !important;border-color:#1d4ed8 !important;color:#fff !important}' +
      '@media (max-width:480px){#gc-consent{left:8px;right:8px;bottom:8px;width:auto;padding:8px 10px;font-size:11.5px;line-height:1.35;display:flex;align-items:center;gap:10px}' +
      '#gc-consent p{margin:0;flex:1}#gc-consent .gc-row{flex-direction:column;flex-wrap:nowrap;gap:6px}#gc-consent button{padding:6px 12px}}' +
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
