# Check report — Issue 52 published explorer data — attempt 1

**Verdict** PASS.

| Gate | Result |
| --- | --- |
| Static and unit | Astro check reported zero diagnostics. ESLint and Prettier passed. All 927 Vitest tests passed. |
| Python | 598 pytest tests passed, 8 skipped. Ruff passed. |
| Production builds | Both the root and `BASE_PATH=/issue52/` builds generated 10 pages and five header rules. |
| Browser regression and axe | Nine Chromium tests passed on the root preview with `npx playwright test e2e/explorer.spec.ts --project=chromium -g 'About the data\|map aspect within'`. Axe found zero serious or critical violations at 375, 768 and 1280 px in both themes. |
| Mobile Lighthouse | Three runs on Rising water passed all assertions. Median performance 96, accessibility 100, best practices 100, SEO 100, CLS 0. |
| Internal links | Linkinator scanned 35 links from the root preview with zero failures. |
| Visual | Inspected the six published-file links at 375, 768 and 1280 px in both themes. Labels remained legible, underlined and within the list. Local captures are in `docs/checks/Issue52/attempt-1/`. |

**Acceptance evidence**

- The root-page regression resolved the grid name from the committed reference barcode and the barcode name from the metadata. All four HTTP response bodies matched their committed files.
- On the production build mounted at `/issue52/`, a fresh Chromium page with JavaScript disabled opened `/issue52/rising-water/#about-data` for each activation. Tab reached each of the four links in order. One Enter and, separately, one pointer click each issued a native navigation request to the exact file under `/issue52/data/colorado/`. Each requested URL returned HTTP 200 and matched the committed bytes.

No changes to the data, licence text, or persistence algorithm required a new scientific audit.
