# Build report — Colorado explorer page — attempt 1

The default page keeps the interpretation, geographic limits, elevation method, source links and exact Copernicus credit visible. Native disclosures open the full ranked table, persistence guide, processing details, watershed coverage and place coordinates without JavaScript.

**Files changed**

- [AboutData.astro](../../../src/components/explorer/AboutData.astro), [Explorer.astro](../../../src/components/explorer/Explorer.astro) and [LakesTable.astro](../../../src/components/explorer/LakesTable.astro)
- [Rising water page](../../../src/pages/rising-water/index.astro) and [explorer browser tests](../../../e2e/explorer.spec.ts)
- [Build report](attempt-1.md)

**How to verify**

Run these commands from the worktree root.

```sh
npm run build
npx playwright test --project=chromium e2e/explorer.spec.ts e2e/site.spec.ts --grep 'explorer|Rising water introduces'
```

**Acceptance criteria**

- ✅ Independent sorting of the published barcode confirmed six edge births among the ten longest finite bars. The table includes the essential lake and twenty ranked finite lakes.
- ✅ The visible summary distinguishes the full analysis rectangle from WBD regions 14–15. It identifies the Sonora subregion, the Great Divide Closed Basin and the Mexican coverage gap in the study area’s southwest corner. The mask metadata supports all three qualifications.
- ✅ The grid and relief use block minima and means respectively. The metadata gives full blocks of 30 × 30 and 10 × 10 source pixels. The attribution file contains the exact required notice.
- ✅ All nine persistence topics and the existing section fragments remain in the page. The diagram guide distinguishes final dots from live rings.
- ✅ Regression coverage exercises keyboard disclosure, table-to-map focus transfer, no-JavaScript rows and links, fallback overlay accessibility and the essential lake surviving mergers.

**Needs Andrew** — None.

**Requests to Control** — The runtime builder supplied the matching change that exposes the water canvas after verification. The data owner controls the processing sentence about narrow canyons reproduced from the manifest.

**Checker follow-up** — The first browser run passed 120 of 121 cases. The touch-dismissal test reused heading coordinates after scrolling and tapped the Home link. It now taps the explorer heading directly and checks the route, default hint and cleared cell selection.

**Known limitations** — The four Astro files parsed without diagnostics, and the scoped whitespace check passed before the browser run. The independent checker owns verification of the corrected touch test.
