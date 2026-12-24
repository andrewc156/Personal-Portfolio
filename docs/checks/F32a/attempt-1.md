# Check report — F32a standalone PDF icon — attempt 1

Verdict: PASS

All three fresh Chromium sessions opened the RiverNets poster and automatically fetched the new icon with HTTP 200. The browser reported no errors.

## Gates

- ✅ Astro checked 179 files with zero diagnostics. Lint, 934 unit tests, 622 pipeline tests, Ruff and a fresh production build passed.
- ✅ Playwright passed 329 tests on the first run with `ASTRO_DISABLE_UPDATE_CHECK=true`. All 12 Worker tests passed separately. Axe found no serious or critical issues in either theme. All 47 internal links passed.
- ✅ All 51 files from the [F32 review](../F32/attempt-1.md) matched their SHA-256 hashes. Only `dist/favicon.ico` was added. The unchanged pages retain the previous content review, 22 screenshots, 12 CV print pages and nine mobile Lighthouse runs scoring 100 in all four categories with zero layout shift.
- ✅ I inspected the four icon sizes on light and dark backgrounds and all three new PDF viewer captures. TDA and geography checks do not apply.

## Acceptance criteria

- F32a — The ICO contains 16, 32, 48 and 64 pixel images, each matching the SVG rasterized at that size pixel for pixel. Its 4,420 bytes matched the Worker response. GET and HEAD returned 200 with `image/vnd.microsoft.icon`. All 11 HTML pages declare the SVG.
- F2 — I pressed Enter on the poster link from filtered Work, the water-quality topic and the CV, using a new Chromium process for each route. The built-in viewer displayed the full poster in each case. The Worker logged three automatic icon requests, all successful. No failed requests, CSP errors, third-party calls or early PDF loads occurred during these navigations.
- F7 — Metadata and sitemap tests passed. GET and HEAD returned 200 with `application/pdf` and no redirect. All 581,922 bytes matched the independently fetched original. No visible draft marker or placeholder appeared.

## Artifacts

Local evidence is under `docs/checks/tools/.pw-results/f32a-1/`. It includes the gate logs, Worker request log, four visual proofs, test scripts and final 52-file hash manifest. The verified build remains in `dist/` and port 4321 is free.
