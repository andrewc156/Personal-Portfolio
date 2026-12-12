# Build report — F6 lake ranking on phones, issue #84 — attempt 1

The Select column now follows the Lake column. Each row keeps its original header and uniquely named Show button. Detailed measurements still scroll horizontally within the table.

## Files changed

- `src/components/explorer/LakesTable.astro`
- `e2e/explorer-accuracy.spec.ts`

The explorer controls builder owns the matching assertion update in `e2e/explorer.spec.ts` for the first numeric cell.

## How to verify

Run `npx prettier --check src/components/explorer/LakesTable.astro e2e/explorer-accuracy.spec.ts` and `npx eslint src/components/explorer/LakesTable.astro e2e/explorer-accuracy.spec.ts`. Both passed. After the checker builds, run `npx playwright test e2e/explorer-accuracy.spec.ts e2e/explorer.spec.ts`.

## Acceptance criteria

- ✅ Dev checks in Chromium and WebKit at 320 × 568 and 375 × 812 found all 21 buttons ending within 175 px of the table's left edge. Lake 5 and its Show button were both fully visible at horizontal offset zero.
- ✅ Tapping Show and pressing Enter both selected Lake 5, birth cell 117202, and moved focus to the map. The new touch regression measures visibility before tapping. Existing tests cover keyboard activation and the no-script list.
- ✅ In both engines, Lake 5 displayed 1,031 ft of persistence and a region 15 mask result after switching units and enabling the mask. Disabling scripts left 21 readable rows with six data columns and no visible Show buttons.

No input or dependencies needed. Production checks remain with the checker. The mobile checks used emulated viewports and touch.
