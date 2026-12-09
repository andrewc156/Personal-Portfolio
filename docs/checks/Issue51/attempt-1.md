# Check report — Issue #51 Garden research-area links — attempt 1

**Verdict** PASS

## Gates

| Gate | Result |
|---|---|
| Astro check and lint | ✅ Zero diagnostics across 178 files. Lint and formatting passed. |
| Unit tests | ✅ All 927 passed. |
| Production build | ✅ All 10 pages and five header rules generated. |
| Playwright and axe | ✅ All 38 Chromium tests in `e2e/site.spec.ts` passed, including the two Issue #51 regressions and both color schemes with zero serious or critical axe findings. |
| Mobile Lighthouse on Garden | ✅ Accessibility, best practices, SEO, and performance scored 100 in each of three runs. CLS was 0, script transfer was 4,367 bytes, and third-party request count was 0 in each run. |
| Links | ✅ The internal link crawler checked 30 links. |
| Visual and content | ✅ Reviewed Garden at 375 × 812, 768 × 1024, and 1280 × 800 in light and dark. The filtered RiverNets row showed its cue at 375px in both themes. The cue fit within every fallback row at each viewport. Production content hygiene tests passed. |
| Pipeline and TDA | n/a for this Garden markup and link-label change. |

## Acceptance criteria

- ✅ All four fallback rows displayed “View research area” inside the anchor. Browser role queries matched it in the computed link name, and each link kept the expected research-area URL. The same checks passed in Chromium and WebKit with JavaScript disabled at all three widths in both themes.
- ✅ With JavaScript enabled, the Chromium regression followed Home → Water-quality prediction on river networks → See this area in the Garden → RiverNets poster. The only matching Garden row displayed the cue and pressing Enter returned to the research page. With JavaScript disabled, Tab and Enter completed the round trip in Chromium and clicking the row completed it in WebKit.
- ✅ Rising water, OwlPath, and Personal portfolio links had their exact resource URLs and omitted the research cue. Activating Rising water reached `/rising-water/` in both browser engines. AskScrappy and NYC Subway Incident Modeling remained unlinked.
- ✅ A read-only baseline reproduction from the existing pre-fix preview found the RiverNets anchor targeting `/research/water-quality/` without the destination cue. The candidate's built HTML showed the cue nested in that anchor.

## Reproduction and evidence

- `npm run check && npm run lint && npm run test && npm run build`
- `npm run e2e -- e2e/site.spec.ts --project=chromium`
- `LHCI_URLS=/garden/ npm run lhci` and `npm run links`
- Local browser captures are under `docs/checks/Issue51/attempt-1/`. The independent no-JavaScript probe is `docs/checks/tools/issue51-destinations.mjs` and uses a running production preview via `PW_BASE_URL`.
- The browser checks used desktop Chromium and WebKit with emulated viewport sizes. The direct external links were verified by destination URL.
