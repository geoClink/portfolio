#!/bin/sh
# Release check (tally-web docs/TOKENS_PASS_CHECKLIST.md section 8, standard 13). Run before pushing main
# (GitHub Pages publishes main):   npm run release-check
# Port 8799 busy? PORT=8833 npm run release-check
set -e
cd "$(dirname "$0")/.."
PORT=${PORT:-8799}
cfg=playwright.config.js
if [ "$PORT" != 8799 ]; then sed "s/const PORT = 8799;/const PORT = $PORT;/" playwright.config.js > playwright.release.config.js; cfg=playwright.release.config.js; fi
trap 'rm -f playwright.release.config.js; rm -rf .lighthouseci' EXIT

echo "1/6 Static: versions, tokens, states, HTML, links, copy + SEO, security, consent tags, privacy"
npm run -s test:static
echo "2/6 Dependencies: no high-severity issues"
npm audit --audit-level=high > /dev/null
echo "3/6 Browser: smoke, features, accessibility (strict), standards (offline, keyboard, consent, CSP, motion, large text, weight)"
npx playwright test -c "$cfg" --workers=2 --reporter=dot
echo "4/6 Visual regression at 390 and 1280, light and dark"
PORT=$PORT npx playwright test -c playwright.visual.config.js --workers=2 --reporter=dot
echo "5/6 Lighthouse, throttled phone, median of 3: LCP, CLS, TBT, scores"
npx lhci autorun > /dev/null
echo "6/6 Footer year and resume date"
year=$(date +%Y)
grep -q "$year" index.html || { echo "index.html doesn't mention $year"; exit 1; }

cat <<'MANUAL'

All automatic checks passed. By hand before pushing (site polish checklist):
  - VoiceOver on iPhone Safari: home -> a case study -> Contact
  - Real iPhone Safari at 390: menu, Read more, no sideways scroll, phone mockup frames
  - Keyboard only: Tab through home and Contact
  - Slow connection: DevTools "Slow 4G" on home and Tally
Then add a dated line to RELEASES.md. After the deploy: npm run check:live-headers
MANUAL
