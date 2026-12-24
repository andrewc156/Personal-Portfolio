# Check report — F32 RiverNets poster — attempt 1

Verdict: PASS_WITH_NOTES

The poster opens directly from Work, the water-quality research page and the CV. All three links showed the actual PDF in Chromium’s built-in viewer under the local Worker’s content security policy.

## Gates

- ✅ Astro checked 179 files with no diagnostics. Lint, 934 unit tests, 622 Python tests and Ruff passed.
- ✅ The production build emitted 11 HTML files. The full Playwright rerun passed 328 tests. All 12 tests reserved for the Worker passed separately. Axe found no serious or critical violations in either theme and no findings in four expanded-summary checks.
- ✅ All nine mobile Lighthouse runs on the three affected pages scored 100 across all four categories. Layout shift was zero, no third-party requests occurred and the largest script total including inline code was 3,950 bytes gzip. All 47 internal links passed.
- ✅ Visual review, print, content, keyboard, direct PDF and Worker checks passed. TDA and geography checks do not apply to this content change.

## Acceptance criteria

- F32 — I fetched the [original poster](https://github.com/andrewc156/rivernets/blob/a7948e15cfb347f2ceb5339ff085acfd3912c9a6/Analytics_day/poster.pdf) anonymously and inspected the rendered page. The source, local file, build and Worker response all matched at 581,922 bytes, Git blob `63862d458dea61c0284b9896df18961048640747`. GET and HEAD returned 200 with `application/pdf`, no redirect and no forced download.
- F2.1–2 — Nine published records, no visible placeholders or drafts in production. The poster title, authors and event match. The summary reflects four measures at 26 stations, leave-one-station-out testing and the reported gains for specific conductance and pH. The broader study retains five measures and 28 stations.
- F2.3–5 — “View PDF” identifies the direct Work row. Other posters without files retain the research link. “Poster (PDF)” appears beside the correct citation in Research and the CV. Chromium, WebKit and Firefox passed all 18 checks at 320 pixels with doubled text, with and without JavaScript. Enter and Space toggled the summary without loading the PDF.
- F2.6 — I inspected 22 light and dark full-page screenshots, three browser viewer captures and all 12 A4 and Letter print pages. Both themes printed three pages per format. The citation and active PDF link stayed together on page two. No clipping or overlap.
- F2.7 — `LHCI_URLS=/garden/,/research/water-quality/,/cv/ npm run lhci` met every budget.

## Notes

Chromium requested `/favicon.ico` automatically on the first PDF navigation and received a 404. The viewer displayed the complete poster without CSP errors. All 11 HTML pages reference the working `/favicon.svg`. The original PDF is untagged. The HTML summary covers the study and key findings.

The first `npx playwright test` run passed 327 tests and hit `ENOTEMPTY` while removing the draft fixture. Only Astro’s `.astro/settings.json` with `lastUpdateCheck` remained. The identical command passed on the unchanged build. All 51 build hashes and nine application, test and PDF hashes matched. The supplemental probes used computed theme colors, an isolated Firefox profile and separate checks for the Worker headers and Chromium’s PDF viewer.

## Artifacts

Screenshots are in `docs/checks/F32/attempt-1/`. Local-only logs, initial trace, probes, PDF viewer captures and print proofs are in `docs/checks/tools/.pw-results/f32-1/`. The verified build remains in `dist/`. Port 4321 is free.
