# Check report — Issue97 RiverNets poster reading version — attempt 1

Verdict: PASS

Gates: ✅ Astro (182 files, zero diagnostics) · ✅ lint · ✅ unit (935) · ✅ pytest (622) · ✅ Ruff · ✅ build (12 pages) · ✅ Playwright (335 preview and 12 local Worker) · ✅ axe · ✅ Lighthouse · ✅ links (48) · ✅ visual · ✅ content · TDA and pipeline data audits n/a

## Acceptance criteria

- **Access.** Work, water-quality research and CV each provide consecutive PDF and HTML links to the right destinations without JavaScript. Chromium, Firefox and WebKit passed 36 keyboard journeys and 27 mouse or touch checks, including the Work title and both links. The short summary matches HEAD and toggles with Enter and Space. Both CV links print together on page 2.
- **Screen reader.** In Firefox ESR with Orca 43.1, press Ctrl+Home, H, K, Enter on `/research/water-quality/poster/`. Orca announced “Jump to results link” then “Results heading level 2.” T reached each of four captioned tables. Alt+Shift+arrows announced “Graph-Laplacian row header,” “Water temperature,” “0.86,” signed values including “minus 0.211” and “plus 0.025,” and “Not reported.” Pressing 2 reached “Conclusions and limits” then “Works cited.”
- **Content.** The [poster sources](https://github.com/andrewc156/rivernets/tree/a7948e15cfb347f2ceb5339ff085acfd3912c9a6) support the reading order, four measures at 26 stations, both river drawings, prediction equation, three loss terms, holdouts, plots, map and eight references. I checked the geography against [Reclamation](https://www.usbr.gov/ColoradoRiverBasin/post2026/scoping/CR%20Post-2026%20EIS_Scoping%20Presentation_508.pdf#page=9) and [MERIT Hydro](https://global-hydrodynamics.github.io/MERIT_Hydro/).
- **Accuracy.** All 109 cells matched the PDF and pinned sources. I measured 28 model and 27 holdout markers in the vector PDF, recomputed four leads before rounding and checked 40 ablation cells plus five station counts and five regional R² scores. The 24 map fills confirm 20 lower errors and four higher. The Worker served the unchanged 581,922-byte PDF at `/posters/rivernets-analytics-day-2026.pdf`, Git blob `63862d458dea61c0284b9896df18961048640747`.
- **Layout.** I inspected 88 screenshots covering both themes at 375×812, 768×1024, 1280×800 and 320×812 with doubled text, plus five print samples. Focus stayed visible. Wide tables scrolled independently to the last column and back. WebKit passed with paced key presses after an instantaneous burst produced no movement.
- **Production.** All four routes earned median mobile scores of 100 in all categories over three runs each, with zero CLS, zero third-party requests and at most 5,759 bytes of gzipped JavaScript. Sixteen axe scans found zero violations. SEO, sitemap and CSP passed. The isolated `dd1bccc` draft test also confirmed no poster page or links when the entry is absent.

## Scope

The original PDF remains untagged. The HTML page provides the screen reader alternative.

## Artifacts

Screenshots are in `docs/checks/Issue97/attempt-1/`. Local evidence is in `docs/checks/tools/.pw-results/issue97-1/`, including `poster-reader.log`, `orca2.log`, `markers.log`, `paced.log` and `lh-summary.log`.
