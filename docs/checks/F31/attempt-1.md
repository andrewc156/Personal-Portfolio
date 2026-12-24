# Check report — F31 GitHub-inspired portfolio redesign — attempt 1

Verdict: FAIL

WebKit leaves keyboard focus offscreen after a scrolled drawer closes. Five Chromium tests failed. Andrew’s new wording request is pending for attempt 2.

## Gates

- ✅ `npm run check` (178 files), `npm run lint`, `npm test` (932), `pipeline/.venv/bin/python -m pytest pipeline -q` (622), `pipeline/.venv/bin/ruff check pipeline`, `npm run build` (11 HTML files, no rendering errors).
- ❌ `npx playwright test` — 316 passed, 5 failed, 12 deferred to Worker checks. ✅ Axe found no serious or critical violations.
- ✅ `npm run lhci` — 33 mobile runs. Performance was 98 on home, 90 on Colorado and 100 elsewhere. All other categories scored 100. Zero CLS and third-party requests. Maximum gzip JS was 24,707 bytes including inline code.
- ✅ `npm run links` — 46 links. ✅ Visual, TDA, explainer, data and hosting checks. ❌ Content pending fix 6.

## Acceptance criteria

- F31 — The original navy river panorama, live title and field, introduction, contacts and three projects follow [Andrew’s GitHub profile](https://github.com/andrewc156/andrewc156/blob/main/README.md). Rising water, [OwlPath](https://andrewc156.github.io/OwlPath/) and [NYC subway](https://github.com/andrewc156/MTA-Major-Incidents-vs-Weather-and-Ridership) open correctly. No home canvas.
- F1.1–4 — Shared tokens, self-hosted fonts, OS theme, saved theme, skip link, navigation and settings state passed. Focus visibility fails fix 1.
- F1.5–6 — Five home fragments, About and custom 404 worked. I inspected 66 full-page screenshots at 375×812, 768×1024 and 1280×800 in both themes. No clipping, overlap or broken artwork. All 352 Chromium/WebKit layout checks passed, including 320 px, 200% text and phones without JavaScript.
- F2.1–5 — Nine public work records, three topics, citations, related-work links, keyboard filters and deep links matched source. No drafts, hidden items or visible placeholders. See fix 5.
- F2.6–7 — Both themes print three legible CV pages on Letter and A4. All academic pages passed Lighthouse.
- F5.1–4 — Terrain preserved seeds, legacy mode, duplicate parameters, Back/Forward, mouse, touch and keyboard controls. Twelve displayed bars matched the engine at each of three sizes. Canvas rendered within 500 ms. See fixes 1 and 4.
- F5.5–8 — Reduced motion stayed paused. Offscreen and hidden-tab pauses passed. Both animations measured 16.8 ms p95 over 242 frames each.
- F6.1–3 — Both browsers matched all 600 reference bars and 21 ranked rows. Show selected lake 3 just before spill. Mask, diagrams, pacing and units worked. See fixes 2 and 3.
- F6.4–6 — Approved explainer and attribution, portrait aspect, 903,415 bytes maximum total transfer and clean console passed.
- F7.1–4, F8.1/5 — Public-origin build validated 54 URLs and 10 sitemap entries. Social card regenerated at 1200×630. Local Worker passed 12 tests, then 8 with asset headers removed from a temporary copy. Both ports are free.

## Blocking fixes

Reproduce tests with `npx playwright test e2e/settings-drawer.spec.ts:98 e2e/explorer.spec.ts:1440 e2e/explorer.spec.ts:1481 e2e/hero.spec.ts:320 e2e/site.spec.ts:1063 --project=chromium`.

1. `src/components/site/settings.ts:121–146`, `e2e/settings-drawer.spec.ts:125` — In WebKit at 1280×560, open terrain settings from the gear, scroll to the bottom and press Escape. After 900 ms the focused gear spans y=−208…−168. Keep it visible after unpinning. Chromium restores it to y=5…45, failing the test’s expectation of an offscreen header. Preserve the mid-exit pin assertion and verify release with a subsequent scroll.
2. `e2e/explorer.spec.ts:1478` — Focus scrolls 1 px. Returning to stale viewport coordinates gives cell 54311 instead of 53985. Refresh map bounds before returning to the same relative point.
3. `e2e/explorer.spec.ts:1554` — Cell 54767 should change on Escape. The test samples transparent pixel (428,276) twice. The native partial-cell midpoint (429,277) changes alpha from 178 to 0.
4. `e2e/hero.spec.ts:336` — Focus scrolls to 13 px before any key. Keys preserve 13. Compare against the post-focus baseline instead of zero.
5. `e2e/site.spec.ts:1075` — Three closed Open Science list items appear empty through `innerText`. Expand native details before checking. Both browsers then report zero empty labels.
6. `src/data/copy.yaml:7–8` — Read the home introduction. It asks about a silent sensor. Andrew wants a direct statement that we can predict water quality at points without sensors using readings from other stations.

## Notes

Independent BFS matched 256 random grids at both connectivities, including 180 tied grids, plus golden and checkerboard cases. JavaScript, Python and JSON agreed on all five fields for 600 Colorado bars. Grid dimensions, bounds, hashes and unchanged TDA sources passed.

[USGS GNIS](https://www.usgs.gov/us-board-on-geographic-names/download-gnis-data) supported the delta minimum, raw maximum near Uncompahgre Peak and pre-spill basin checks. Interior pits align with [Ray](https://pubs.usgs.gov/sir/2005/5020/sir2005-5020.pdf#page=43), [Bingham](https://lf-public.deq.utah.gov/WebLink/ElectronicFile.aspx?dbid=0&docid=390191&eqdocs=DAQ-2018-010747&repo=Public#page=35) and [Sierrita](https://pubs.usgs.gov/pp/1200az/report.pdf#page=608). Attribution matched the [Copernicus notice](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM). Physical-device issues #8 and #12 remain separate. No deployment.

## Artifacts

`docs/checks/F31/attempt-1/` contains the screenshots and JSON reports. Repeat probes with `node docs/checks/tools/f31-preview.mjs gallery sheets pressure cv social content investigate drawer tda controls`. Local logs and print proofs are in `docs/checks/tools/.pw-results/f31-1/`.
