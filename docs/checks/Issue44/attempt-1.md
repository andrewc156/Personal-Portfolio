# Check report — Issue #44 research topic filters — attempt 1

**Verdict** — PASS

## Gates

- ✅ `npm run check`, `npm run lint` and `npm test` passed. Vitest ran 930 tests in 39 files.
- ✅ The baseline production build generated 10 pages. All 36 cases in `npx playwright test e2e/site.spec.ts --project=chromium` passed, including light and dark axe checks, keyboard filtering, no-JavaScript fallback, content checks and narrow-screen overflow.
- ✅ `LHCI_URLS=/garden/ npm run lhci` passed. Across three mobile runs, performance scored 99–100, accessibility, best practices and SEO each scored 100, and CLS was zero.
- ✅ `npm run links` scanned 30 links successfully. The fixture browser checks also exercised the new topic and its Garden destination.
- Python, TDA and data gates concern other features. Visual coverage here used the existing narrow-screen and scroll-reveal browser tests.

## Acceptance

- In a disposable copy, I added `src/content/research/estuary-math.yaml` with a title, summary and order. The production build generated 11 pages. In Chromium, following the topic page’s Garden link selected its chip, kept `?tag=estuary-math` in the URL and displayed the empty state with “Showing 0 of 9 items.” Reload preserved the filter.
- I then added a published project tagged only with `estuary-math` and rebuilt. The research page listed one citation. Following the same link and reloading showed only the fixture project, with “Showing 1 of 10 items.” Its row linked back to the research page.
- Changing that work tag to `estuary-typo` made `npm run build` exit unsuccessfully. The error identified the tag and `work/estuary-fixture.yaml` and directed the contributor to use an existing research area or add the missing entry in `src/content/research/`.
- With the fourth topic assigned to one existing project, 13 additional Playwright cases passed. These covered filter deep links, CV positions, advisor display, page metadata, sitemap entries and research-card scroll behavior at 375, 390, 640, 768 and 1280 px.

## Artifacts

Regression coverage lives in `tests/unit/content/research-tags.test.ts` and `e2e/site.spec.ts`. All fixture YAML stayed in the disposable copy.
