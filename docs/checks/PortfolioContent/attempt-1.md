# Check report — Portfolio content — attempt 1

**Verdict — FAIL.** The CV prints a black frame on every page in dark mode when background graphics are enabled. The other four issues passed.

**Gates.** Astro, lint, 920 unit tests, 613 Python tests (9 skipped), Ruff, the 10-page build, 51 Chromium cases including axe in both themes and 37 internal links passed. All 12 Lighthouse runs on home, Garden, CV and water quality scored 100 in all four categories, with zero CLS, no third-party transfers and a maximum of 21,749 script bytes. All 24 screen captures passed visual inspection at 375 × 812, 768 × 1024 and 1280 × 800 in both themes. All ten pages were free of placeholders and draft badges. No TDA or data changes.

- **#82.** Chromium and WebKit restored focus to All areas after hiding the reset link, the selected area after hiding the paper and Papers after hiding OwlPath. A surviving paper kept focus. Counts, URL and repeated-filter history length passed.
- **#89.** In both themes and engines with emulated touch, the three direct projects each had one underlined link and both plain projects had none. The four research fallbacks retained their cues. The distinctions held with scripts disabled. Garden rows fit at 200% at 320 and 375 px.
- **#87.** With scripts disabled, the four citations linked to the two named research areas, OwlPath and the repository. Submission status, author order, dates, venues, All work and the Garden and CV project links remained intact.
- **#91.** Both rendered pages matched the confirmed nested leave-one-station-out results. Specific conductance scored 0.38 against the spline GAM’s 0.02. For pH, 0.12 was compared with Elastic Net’s 0.02. The Results jump worked without scripts.
- **#86.** Letter and A4 each produced three pages. All contacts were legible on page one, site controls were hidden, headings and short citations stayed together and the long entry continued between bullets. The margin color failed.

## Blocking fix

1. `src/pages/cv/index.astro:321` and `e2e/academic-cv.spec.ts:22`. Print styles set the body to light but leave the document root dark. Set the root to a light scheme and white background for CV print only. Verify both root and body. Reproduce in Chromium with a saved dark theme, print media, and `page.pdf({format: 'Letter', printBackground: true})` or A4. The actual 15 mm frame is near black instead of white, including with a light system theme and saved dark override.

**Local evidence.** The ignored screen and print captures are under `docs/checks/PortfolioContent/attempt-1/`. Compare `saved-dark.png`, `cv-A4-dark-1.png` and `light-test.png`.
