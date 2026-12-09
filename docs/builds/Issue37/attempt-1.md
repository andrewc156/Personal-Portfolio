# Build report — Issue 37 diagram lake selection — attempt 1

The explorer now uses the water level from the rendered strip when picking a lake. Drawing and hit testing share the projection for a live ring, including the lowest lake’s move onto the infinity line at the end of the sweep.

## Files changed

- `src/lib/viz/explorer/strip.ts`
- `src/lib/viz/explorer/controller.ts`
- `tests/unit/viz/explorer/render.test.ts`
- `docs/builds/Issue37/attempt-1.md`

## How to verify

```sh
npx vitest run tests/unit/viz/explorer
npx eslint tests/unit/viz/explorer/render.test.ts src/lib/viz/explorer/{controller,strip}.ts
```

## Acceptance criteria

- ✅ At 1,602.959 m, the centers of the rendered Lake 6 and lowest-lake rings resolve to their respective rows. The fixture uses the committed Colorado grid, the default 40 rows, a 450 × 272 CSS-pixel strip, and DPR 1 and 2. The lowest ring missed at both DPRs before the fix.
- ✅ The same fixture picks each lake at the center of its faint final point. The existing final-level test also passes.
- ✅ The nearest center within the pointer radius wins. When centers are equally close, the last-painted row wins. A regression covers coincident live rings and a miss beyond the radius.
- ✅ All 110 explorer unit tests and the scoped ESLint check passed.

## Needs Andrew and requests to Control

None.

## Known limitations

The regression exercises recorded canvas geometry. The independent checker covers browser interaction.
