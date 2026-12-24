# Check report — F31 GitHub-inspired portfolio redesign — attempt 2

Verdict: PASS

All six blockers from attempt 1 are closed. Home now says “We use data from monitoring stations to predict water quality at river sites without sensors.” Research, the topic page and the CV specify hourly predictions. Chromium, WebKit and Firefox showed the revised copy with and without JavaScript. The original RiverNets poster title, coauthor, five measures, 28 stations, validation methods and reported comparisons remain intact.

## Gates

- ✅ `npm run check` (178 files), `npm run lint`, `npm test` (932), `pipeline/.venv/bin/python -m pytest pipeline -q` (622), `pipeline/.venv/bin/ruff check pipeline`.
- ✅ `npm run build` (11 HTML files), `npx playwright test` (326 passed, 12 deferred to Worker), axe (zero serious or critical violations).
- ✅ `npm run lhci` (33 mobile runs). Performance scored 98 on home, 90 on Colorado and 100 elsewhere in every run. Other categories scored 100 throughout. CLS was zero.
- ✅ `npm run links` (46 links), visual review, content, TDA, explainer, data, performance and both local Worker runs.

## Acceptance criteria

- F31 — The original river illustration, live name and field, four contacts and three projects follow [Andrew’s GitHub profile](https://github.com/andrewc156/andrewc156/blob/main/README.md). Rising water, [OwlPath](https://andrewc156.github.io/OwlPath/) and [NYC subway](https://github.com/andrewc156/MTA-Major-Incidents-vs-Weather-and-Ridership) open correctly. No home canvas.
- F1.1 — Shared tokens, system preference and saved themes passed.
- F1.2 — Mobile navigation, skip link and keyboard focus passed.
- F1.3 — All 24 settings cases passed. After Escape at 1280×560, the focused gear stayed at y=22–62 in all three browsers. Chromium and WebKit released the header and respected focus, scroll and navigation changes during exit.
- F1.4 — Local fonts and zero third-party requests.
- F1.5 — Five home fragments, About and custom 404 passed.
- F1.6 — I inspected all 66 full-page screenshots at 375×812, 768×1024 and 1280×800 in both themes. No clipping, overlap or broken art. All 528 additional layout checks passed across three browsers.
- F2.1 — Nine public work records and three topics matched source.
- F2.2 — No drafts, hidden records or visible placeholders shipped.
- F2.3 — Keyboard filters, query links, history and no-script archive passed.
- F2.4 — Topic links and related work passed. Expanding Open science revealed three labeled links.
- F2.5 — Citation names, dates and available links matched content.
- F2.6 — I inspected all 12 CV print pages across Letter, A4 and both themes. Each version printed three legible pages.
- F2.7 — All academic pages met Lighthouse budgets.
- F5.1 — Legacy seeds, mode, duplicate parameters and Back/Forward passed. Settings appear only on terrain.
- F5.2 — Twelve displayed bars matched the engine at each of three sizes.
- F5.3 — Canvas painted within 500 ms. First frames showed seven lakes on desktop and five on mobile for seeds 42 and 25.
- F5.4 — Mouse, touch and keyboard passed. Shortcuts preserved post-focus scroll positions.
- F5.5 — Reduced motion prevented autoplay.
- F5.6 — Offscreen and hidden-tab pauses passed.
- F5.7 — Chromium p95 over 242 frames each was 16.7 ms for terrain and 16.8 ms for Colorado.
- F5.8 — Terrain scored 100 across all categories.
- F6.1 — Revisiting the same map point returned cell 53985. Escape cleared cursor pixels on both partial edges at 1× and 2×.
- F6.2 — JavaScript, Python and reference matched all five fields of 600 bars.
- F6.3 — All 21 ranked rows matched. Show selected lake 3 just before spill.
- F6.4 — Explainer, data and [Copernicus notice](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) matched their sources.
- F6.5 — The map retained its 0.629 portrait ratio.
- F6.6 — Initial computation took under 18 ms in both browsers. Maximum total transfer was 903,532 bytes. No console errors.
- F7.1 — All budgets passed. Maximum gzip JavaScript was 24,807 bytes including inline code.
- F7.2 — Public-origin build validated 54 URLs and 10 sitemap entries.
- F7.3 — No broken internal links.
- F7.4 — Inspected the existing and regenerated 1200×630 social cards.
- F8.1 — Local Worker passed 12 tests, then eight with asset headers removed from a temporary copy.
- F8.5 — Canonical URLs used the production origin. No push or deployment. Both ports are free.

## Notes

Independent BFS matched 256 random grids at both connectivities, plus golden and checkerboard cases. A separate level-by-level implementation passed 39,566 comparisons. Reconstructing all 134,964 cells from 108 tiles confirmed the grid and hashes. [USGS GNIS](https://www.usgs.gov/us-board-on-geographic-names/download-gnis-data) confirmed the delta minimum, raw maximum 102 m from Uncompahgre Peak and basin checks. Interior pits align with [Ray](https://pubs.usgs.gov/sir/2005/5020/sir2005-5020.pdf#page=43), [Bingham](https://lf-public.deq.utah.gov/WebLink/ElectronicFile.aspx?dbid=0&docid=390191&eqdocs=DAQ-2018-010747&repo=Public#page=35) and [Sierrita](https://pubs.usgs.gov/pp/1200az/report.pdf#page=608).

A supplemental coordinate check initially treated nonbreaking spaces as mismatches. The rerun normalized whitespace and verified every digit and unit. Legacy home seed redirects need JavaScript. Physical-device issues #8 and #12 remain separate.

## Artifacts

Retain this report and `docs/checks/tools/f31-*`. Set `F31_ATTEMPT=2` for reruns. Screenshots and JSON in `docs/checks/F31/attempt-2/` and logs, supplemental probes and print proofs in `docs/checks/tools/.pw-results/f31-2/` are local only.
