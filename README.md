# Portfolio: George Clinkscales Jr.

Live site: https://georgeclinkscalesdev.com

Portfolio of George Clinkscales Jr., full-stack, Android and iOS engineer in Detroit, MI. It also hosts the Stamped! app site (`stamped-app.html`, city and campus guides).

Plain HTML, CSS and JavaScript, no framework and no build step. It started from the HTML5 UP Future Imperfect template and has been rewritten since. GitHub Pages publishes `main`.

## Pages

| File | What it is |
|------|------------|
| `index.html` | Home: who George is, how to hire him, client sites, apps |
| `case-studies.html` | All case studies: apps, client work, Academy and side projects |
| `design-systems.html` | How the products are built: tokens, accessibility, 30 checks, speed limits |
| `resume.html` | Resume. `scripts/resume-pdf.sh` makes the PDF from it |
| `about.html`, `contact.html`, `links.html`, `opensource.html` | Background, contact form, links, open source |
| `stamped-app*.html`, `stamped-cities/`, `stamped-colleges/` | The Stamped! app site, in nine languages |

## Working on it

- `npm run serve` serves the site on port 8765.
- `npm run test:static` runs the fast checks: links, HTML, tokens, copy, versions, licences, privacy.
- `npm run release-check` runs everything, with browser tests, visual comparison and Lighthouse. Run it before each push.
- Changed a CSS or JS file? Change its `?v=` on every page that uses it. `npm run test:versions` checks this.
- Download counts and similar numbers live in `scripts/figures.json`. Change them there, then run `node scripts/figures.mjs`.

## Contact

- LinkedIn: https://www.linkedin.com/in/george-clinkscales/
- GitHub: https://github.com/geoClink

---

Base template: Future Imperfect by HTML5 UP (html5up.net | @ajlkn)
License: CCA 3.0 (html5up.net/license)
