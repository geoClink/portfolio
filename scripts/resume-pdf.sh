#!/usr/bin/env bash
# Rebuilds assets/docs/Resume_George_Clinkscales.pdf from resume.html with headless Chrome, then bumps the
# ?v= on every link to the PDF so browsers fetch the new copy. Run from anywhere: scripts/resume-pdf.sh
# Check the PDF before committing: open assets/docs/Resume_George_Clinkscales.pdf
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PDF="assets/docs/Resume_George_Clinkscales.pdf"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PORT="${PORT:-8799}"

[ -x "$CHROME" ] || { echo "Chrome not found at: $CHROME (set CHROME=/path/to/chrome)"; exit 1; }
cd "$ROOT"

# Serve the site so root-relative paths (/assets/...) resolve the same way they do live.
python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT
for _ in $(seq 50); do curl -s -o /dev/null "http://127.0.0.1:$PORT/resume.html" && break; sleep 0.1; done

TMP="$(mktemp -t resume).pdf"
# Tagged PDF via DevTools: Chrome's --print-to-pdf output is untagged and parses badly in resume screeners (ATS).
CHROME="$CHROME" node "$ROOT/scripts/print-pdf.mjs" "http://127.0.0.1:$PORT/resume.html?build=$(date +%s)" "$TMP"
[ -s "$TMP" ] || { echo "Chrome produced no PDF"; exit 1; }
mv "$TMP" "$PDF"

# Bump ?v= on every link to the PDF. A second build on the same day gets a letter suffix (b, c, ...).
VERSION="$(date +%Y-%m-%d)"
CURRENT="$(grep -rhoE "Resume_George_Clinkscales\.pdf\?v=[0-9a-z-]+" --include='*.html' . 2>/dev/null \
  | grep -v worktrees | head -1 | sed 's/.*?v=//')" || true
if [ "${CURRENT%[a-z]}" = "$VERSION" ]; then
  LAST="${CURRENT#"$VERSION"}"
  VERSION="$VERSION$(echo "${LAST:-a}" | tr 'a-y' 'b-z')"
fi
FILES="$(grep -rlE "Resume_George_Clinkscales\.pdf(\?v=[0-9a-z-]+)?" --include='*.html' . --exclude-dir=.claude --exclude-dir=node_modules || true)"
for f in $FILES; do
  sed -i '' -E "s/Resume_George_Clinkscales\.pdf(\?v=[0-9a-z-]+)?/Resume_George_Clinkscales.pdf?v=$VERSION/g" "$f"
done

echo "Wrote $PDF ($(du -h "$PDF" | cut -f1 | tr -d ' ')); links now ?v=$VERSION in: $(echo $FILES | tr '\n' ' ')"
