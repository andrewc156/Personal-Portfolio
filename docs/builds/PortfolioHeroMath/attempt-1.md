# Build report — Portfolio hero scientific rendering — attempt 1

A filled diagram point sits at a born lake’s measured birth and death elevations. The essential point stays on the infinity line. A separate hollow ring shows the current water level for a living finite lake. Both marks select the same lake, and the legend and accessible chart name explain them.

The historical outline follows the four-connected component immediately below the spill elevation. A small dot marks the true cell centre for each pit, pass, island peak and island saddle. A leader joins a displaced symbol to its anchor when the anchor lies beyond the symbol.

## Changed files and acceptance criteria

| Files | Change and evidence |
| --- | --- |
| `src/lib/viz/hero/barcode.ts`, `tests/unit/viz/model.test.ts` | The finite 3–8 m interval has an endpoint at 8 m and a live ring at 5.5 m. Unit coverage addresses both hits, both DPRs, a narrow legend and the essential line. |
| `src/lib/viz/hero/model.ts`, `src/lib/viz/hero/controller.ts` | At the spill in the row [1, 3, 3, 0], the historical outline contains cell 0 alone. The engine still pairs cell 0 with death cell 2. The regression checks both assertions. |
| `src/lib/viz/hero/markers.ts`, `tests/unit/viz/markers.test.ts` | A recording context captures the measured coordinates of the dot and leader when either frame clamping or neighbour separation moves the symbol. |
| `src/lib/viz/hero/text.ts`, `tests/unit/viz/text.test.ts` | The summary describes elapsed playback and the longest completed bar shown. The controller refreshes the summary after a terrain-setting rebuild and after a resize changes the grid. Rewinding before a selected lake’s birth restores the water-level readout. |

The settings regression in `e2e/hero.spec.ts` hides the strip after changing roughness. Reset must restore the default roughness and chart view, show a measured barcode canvas, and retain the edited seed. The controller applies strip visibility and measures the canvas before it rebuilds the terrain.

The single-mode client now needs only the reduced-motion preference to construct its controller. The hero integration owner received the browser assertions for seed changes, resizing, rewinding and summary wording.

## Verification

The independent checker owns execution. The focused command is `npx vitest run tests/unit/viz/model.test.ts tests/unit/viz/markers.test.ts tests/unit/viz/text.test.ts tests/unit/viz/barcode-hit.test.ts`. The integrated browser coverage runs in `e2e/hero.spec.ts` as part of `npm run verify`. Device, performance and browser acceptance await the checker’s report.
