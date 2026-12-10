# Build report — Colorado explorer rendering and interaction — attempt 1

Finite bars now use the exact projected engine endpoints, including zero progress at birth. The persistence diagram shows fixed birth/death dots and hollow rings for living lakes at the current elevation. The essential dot stays at infinity throughout the sweep.

## Files changed

- `src/lib/viz/explorer/{controller,map,strip,text}.ts`
- `src/components/explorer/explorer-client.ts`
- `tests/unit/viz/explorer/{render,text}.test.ts`
- `e2e/explorer-accuracy.spec.ts`

## Acceptance self-check

- ✅ All 121 explorer unit tests passed. Recorded canvas calls cover subpixel intervals, full-lifetime hit bounds, metre and foot labels at narrow widths, and finite versus infinite diagram coordinates.
- ✅ At Top N 600, threshold 1 m, and 340 × 240 CSS pixels, the essential bar is selectable at (14.5, 8.5). Exact ink takes precedence over pointer tolerance. Overlapping ink resolves by row-centre distance, with ties going to the later painted row. Separate tests cover the infinity glyph at DPR 1 and 2.
- ✅ On the tied grid `[1, 3, 3, 0]`, both the live pre-spill lake and the remembered outline contain only the first cell. Pit and pass dots use the measured cell centres. Leaders connect them to their labels.
- ✅ The essential lake’s card explains that it survives every merger. The mask count identifies the WBD regions it measures. The water overlay becomes accessible after successful initialization.
- ✅ The focused slider follows playback and resynchronizes after pointer release or cancellation. Keyboard Show moves focus and scrolls immediately to the map. Five browser regressions cover these interactions, edge markers, and the WBD status.
- ✅ Scoped TypeScript, ESLint, and Prettier checks passed.

## Verification

Run `npx vitest run tests/unit/viz/explorer/`. Against the checker’s production preview, run `PW_BASE_URL=http://localhost:4321 npx playwright test --project=chromium e2e/explorer-accuracy.spec.ts e2e/explorer.spec.ts`.

## Handoff

The static builder integrated the interval-click, essential-card and overlay-accessibility expectations in the existing explorer browser suite. Browser execution, production build, and performance measurements belong to the independent checker. No engine change or decision from Andrew is required.
