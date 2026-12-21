# Releases

Before each push to main: `npm run release-check`, then the manual checks it prints. After the deploy: `npm run check:live-headers` (once the Cloudflare rules from `scripts/security-headers.json` are in). Newest first.

| Date | What changed | Automatic | VoiceOver | iPhone Safari | Keyboard | Slow 4G | Notes |
|---|---|---|---|---|---|---|---|
| 2026-12-21 | Section 8 standards: GoatCounter after consent, self-hosted fonts, WebP screenshots, rem text, offline messages, security headers file, new tests | passed | to do | to do | automated (tests/standards.spec.js) | to do | George fills the manual columns |
