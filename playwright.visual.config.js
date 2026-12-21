// Visual regression (checklist section 8, standard 1): core pages, case studies and Stamped pages at 390 and 1280,
// light and dark. Runs locally (Mac baselines; Linux draws fonts differently), in scripts/release-check.sh.
//   PORT=8833 npx playwright test -c playwright.visual.config.js --workers=2
// Update baselines only on purpose, with the reason in the commit:  ... --update-snapshots
import { defineConfig } from '@playwright/test';

const PORT = Number(process.env.PORT) || 8799;

export default defineConfig({
  testDir: 'tests/visual',
  fullyParallel: true,
  retries: 0,
  reporter: 'list',
  snapshotPathTemplate: 'tests/visual/baselines/{projectName}/{arg}{ext}',
  // Full-page shots of long pages are slow on a busy machine: allow more time than the default 30 s.
  timeout: 120000,
  expect: { timeout: 20000, toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide', scale: 'css' } },
  use: { baseURL: `http://127.0.0.1:${PORT}`, reducedMotion: 'reduce', locale: 'en-US', timezoneId: 'America/Detroit' },
  projects: [
    { name: '390', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } },
    { name: '1280', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
  ],
  webServer: { command: `node scripts/serve.mjs ${PORT}`, url: `http://127.0.0.1:${PORT}/index.html`, reuseExistingServer: !process.env.CI, stdout: 'ignore', stderr: 'ignore' },
});
