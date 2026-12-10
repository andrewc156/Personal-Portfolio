# Check report — Colorado explorer clarity — attempt 1

**Verdict — PASS.** The Colorado candidate passes all six F6 criteria. Port 4321 is free for the combined-branch checker.

**Gates.** ✅ Astro check (184 files, zero diagnostics), ESLint, Prettier, Ruff, Vitest (966), pytest (622 with all 108 raw tiles, zero skips), production build (10 pages), Playwright (121), axe, links (36), Lighthouse, visual review, content, TDA and data.

| F6 criterion | Independent evidence |
| --- | --- |
| Controls and accessibility | The browser suite passed playback, reduced motion, keyboard arrows, touch, units, pacing, filtering and mask interaction. With JavaScript disabled, Chromium and WebKit both opened the table by keyboard, showed all 21 rows with exact elevations and resolved five section fragments. |
| Engine and rendered intervals | All 600 published intervals match in all five fields, in order. Fresh TypeScript and Python sweeps agree on all 1,217 lake and 3,000 island records. The independent breadth-first search agreed on 400 Colorado levels and the small-grid checks passed all 320 cases, including ties, the golden fixture and checkerboards. |
| Selection and geometry | Actual canvas calls placed all 600 final dots correctly in metres and feet, including the essential dot at infinity. The live rings tracked finite water levels. All 22 before/after masks for the 11 plateau-sensitive lakes matched independent cell-by-cell results. Both edge markers, their leaders, the infinity glyph and 2,342 uniquely painted dense-bar targets passed. |
| Explanation and provenance | The copy preserves §6.6, the full analysis rectangle, both raster methods and the WBD drainage exceptions. All 108 source tiles reproduced the 134,964 grid cells byte-for-byte. All seven product hashes match. The raw high point was 102 m from the GNIS summit of Uncompahgre Peak. The visible credit matches the adapted GLO-90 notice verbatim. [GNIS](https://edits.nationalmap.gov/apps/gaz-domestic/public/search/names/188678) · [USGS basin definitions](https://water.usgs.gov/GIS/huc_name.html) · [AWS tile registration](https://copernicus-dem-30m.s3.amazonaws.com/readme.html) · [Copernicus notice](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) |
| Responsive layout | Reviewed all six full-page screenshots. The map aspect was 0.6289 and every document fit its viewport. At 375, 768 and 1280 px, default page heights fell from 13,918 / 10,167 / 8,489 px to 4,218 / 4,035 / 2,772 px. Both themes reproduced each height twice. |
| Performance | Mobile Lighthouse scored **96 performance and 100 accessibility, best practices and SEO** in all three static-build runs and all three port-4321 preview runs. CLS was 0, the static build transferred 780,235 B and made zero third-party requests. Desktop H0 took under 19 ms. The render-time sample had a 1.3 ms 95th percentile. |

**Notes.** The first browser run exposed a stale touch coordinate that navigated to home. After the test targeted the heading directly, all 121 tests passed together. Initial explorer JavaScript increased by 680 B to 26,398 B gzip. The separate combined branch still needs its full-site verification.

**Artifacts.** [Gate results and logs](attempt-1/) · [Canvas and no-JS measurements](attempt-1/browser.json) · [Six-view visual review](attempt-1/selection-review.webp) · [Layout and payload measurements](attempt-1/measurements.json) · [Three-run Lighthouse results](attempt-1/lighthouse.json).
