# Tests

Run everything: `npm test` (first time: `npm install && npx playwright install chromium`).
CI runs the same checks on every pull request and every push to `main` (`.github/workflows/ci.yml`).

| Command | What it checks |
|---|---|
| `npm run test:versions` | Every page links a CSS/JS file with the same `?v=`, and a file changed since `origin/main` has a new `?v=` (the live site caches CSS for a day). |
| `npm run test:html` | HTML validity (html-validate). Style-only rules are off; see `.htmlvalidate.json`. |
| `npm run test:links` | Every local link, image, script and `#anchor` points at something that exists. External links are not fetched. |
| `npm run test:e2e` | Playwright, desktop and phone sizes: each core page and case study loads with no script errors, no failed local requests and no sideways scrolling; click-to-load embeds, Read more toggles, phone QR previews, screenshot zoom and the phone menu work; axe accessibility (WCAG 2.2 AA). |

## Baselines

The site had known HTML and accessibility issues when the tests were added. They are recorded so CI fails only on
new problems, never on old ones:

- `tests/html-baseline.json`: refresh with `node scripts/check-html.mjs --update`
- `tests/a11y-baseline.json`: refresh with `UPDATE_A11Y_BASELINE=1 npx playwright test tests/a11y.spec.js --project=desktop --workers=1`

Refresh a baseline after fixing issues so they can't come back. Don't refresh it just to make a failing check pass.
