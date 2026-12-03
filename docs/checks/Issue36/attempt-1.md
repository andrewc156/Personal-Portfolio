# Check report — Issue 36, Rising water barcode heights — attempt 1

**Verdict** PASS

## Gates

- ✅ `npm run check` completed with zero diagnostics. `npm run lint` passed.
- ✅ `npm test` passed all 915 tests. `npm run build` produced 10 pages.
- ✅ `npx playwright test e2e/site.spec.ts -g 'Rising water introduces formation and merging'` passed in Chromium against the production build on port 4321.
- ✅ Content and TDA verification covered the issue's examples and both pacing settings.
- N/A for this text change — Python pipeline, axe, Lighthouse, links, visual styling and geographic data.

## Acceptance criteria

- **Merge order** — In both three-cell grids, an independent scan of the flooded cells found components {0} and {2} at elevation zero. Cell 1 connects them at the saddle. The elder rule retains cell 0 in both cases.
- **Measured elevations** — Calling `computeH0` on [0, 2, 0] and [0, 4, 0] reproduced birth cell 2, death cell 1 and surviving cell 0. The finite intervals were [0, 2) and [0, 4), giving persistence of 2 m and 4 m.
- **Pacing** — Inspected the explorer controller and level scale. Switching pacing recalculates the progress corresponding to the water level. The pairing and endpoint elevations come from the terrain.
- **Visitor copy and spec** — The production explainer and §6.6 item 8 both distinguish the flood order, measured endpoints, persistence and timing. The focused browser test checks the visible explainer.

**Artifacts** — This report.
