# Check report — Issue #41 hero seed across mode switches — attempt 1

**Verdict — PASS**

Astro checked 178 files with zero diagnostics. Lint and formatting passed. All 927 unit tests passed. The production build generated 10 pages and five header rules. The 14 focused Chromium tests passed, including light and dark axe checks with the settings panel open and closed.

- **Edited seed.** Both new browser tests began at 42, changed the seed to 99 and held the first optional mode import. Returning to Rising before releasing the request and aborting the request both preserved 99 in the seed field, address bar and rendered terrain. The tests compared the restored barcode rows with the rows recorded before the switch.
- **Generated seed.** An independent Playwright probe operated the visible New terrain button and mode selector in Chromium and WebKit against port 4321. In each engine, the generated seed survived an interrupted switch, a failed import and a second optional-mode selection before the first import completed. A direct visit to Dye opened at the requested seed. Each probe compared the field, the controller’s seed and the URL after the winning mode activated.
- **Control availability.** While the request was held, all four Play and New terrain buttons and the seed field were disabled. The toolbar Play button had opacity 0.6, the art group left the tab order and the selector accepted another choice. All five controls became available and the art group returned to the tab order after activation.

Verification used `npm run check`, `npm run lint`, `npm test -- --reporter=dot`, `npm run build`, focused cases in `e2e/hero.spec.ts` and eight independent production-preview scenarios. The browser cases also covered normal mode changes, teardown, pause intent, URL history and no-JavaScript controls. Python, Lighthouse, links, content, persistence math and data were outside the issue’s verification scope.
