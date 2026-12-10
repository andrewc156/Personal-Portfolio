# Check report — Portfolio minimization — attempt 1

**Verdict — PASS.** The corrected combined candidate passed the unfiltered `npm run verify` and both CI Worker checks. The homepage is 16–21% shorter across the three viewports. The explorer is 60–70% shorter and retains all 21 server-rendered lake rows.

| Viewport | Home before → after | Explorer before → after |
| --- | ---: | ---: |
| 375 × 812 | 4,126 → 3,259 px | 13,918 → 4,218 px |
| 768 × 1024 | 3,002 → 2,523 px | 10,167 → 4,035 px |
| 1280 × 800 | 2,805 → 2,327 px | 8,489 → 2,772 px |

**Gates.** ✅ Astro checked 169 files with zero diagnostics. ESLint, Prettier, Ruff, 920 unit tests, 622 Python tests, the 10-page build, 273 browser cases, axe and 36 internal links passed. All 11 Worker-only cases passed against the configured Worker. All seven response-header cases passed again with the asset copy’s `_headers` removed.

**Acceptance criteria**

- **Performance.** All 30 mobile Lighthouse runs passed. The explorer scored 96 for performance and the nine other routes scored 100. Every run scored 100 for accessibility, best practices and SEO, with zero CLS and zero third-party requests. Explorer transfer peaked at 779,125 B. The homepage animation’s 95th-percentile frame interval was 16.7 ms.
- **Layout and payload.** Two fresh loads per theme and viewport reproduced every height after hero or explorer initialization. I reviewed 60 full-page screenshots across all ten routes. The canvases, controls, headings and citations fit their layouts. Initial home JavaScript fell from 23,623 to 20,898 B gzip, including 1,333 B inline. The deferred 10,862 B art bundle disappeared. Initial explorer JavaScript rose by 144 B to 25,862 B.
- **Navigation and content.** Research, Garden, Rising water and CV remained keyboard-accessible. With JavaScript disabled, visible links reached every published content route, source and contact links worked, and the Garden showed all nine records. The homepage retained four recent citations, three research topics and its original section anchors. The CV and topic pages retained coauthors, submission status, the *k* ≥ 2 condition and the held-out evaluation context.
- **Hero.** Chromium and WebKit preserved the seed, repeated unrelated parameters, fragment and history entry on six legacy-mode URLs. A bare homepage stayed bare. Keyboard, pointer, touch, focus restoration, reduced motion, reset and static fallbacks passed. Independent breadth-first searches checked 539 records and 416 strict spill footprints on 123 grids. Actual canvas points and rings matched the measured elevations on three seeded layouts. The first build drew a pit and pass below their lake’s birth in both browsers. The corrected build cleared both marks and passed the pixel comparison. The corrected Garden introduction assertion also passed.
- **Colorado.** TypeScript and Python agreed in all five fields on 1,217 lake records and 3,000 island records. All 600 published bars matched, with zero mismatches across 400 independent flood levels. All 22 plateau-mask comparisons passed. The 108 source tiles reproduced all 134,964 cells byte-for-byte, and all seven product hashes matched. The raw maximum was 102 m from the GNIS summit. The basin exceptions and published GLO-90 notice agree with the primary sources. [USGS names](https://www.usgs.gov/us-board-on-geographic-names/domestic-names) · [USGS watershed definitions](https://water.usgs.gov/GIS/huc_name.html) · [Tile registration](https://copernicus-dem-30m.s3.amazonaws.com/readme.html) · [Copernicus licence](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)

**Coverage note.** The browser evidence comes from local Chromium and WebKit. Physical iOS coverage remains tracked separately. Ports 4321 and 8788 were released.

**Artifacts.** [Measurements, gate counts and per-route scores](attempt-1/metrics.json) · [Homepage and Colorado explorer, 1310 × 649](attempt-1/home-explorer.webp) · [Research, Garden and CV, 1290 × 649](attempt-1/research-garden.webp) · [Independent small-grid check](../tools/portfolio-hero-oracle.mjs) · [Repeatable layout and payload probe](../tools/portfolio-baseline.mjs)
