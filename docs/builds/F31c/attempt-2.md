# Build report — F31c Rising water checks — attempt 2

## Summary

Corrected findings 2–4 from the first F31 check. The tests now account for scrolling caused by focus and the smaller cells at the eastern and southern map edges. Production code and data are unchanged.

## Files changed

- `e2e/explorer.spec.ts`
- `e2e/hero.spec.ts`
- `docs/builds/F31c/attempt-2.md`

## How to verify

Run `npm run check`, `npx eslint e2e/{hero,explorer}.spec.ts`, `npx prettier --check e2e/{hero,explorer}.spec.ts` and `npx vitest run tests/unit/viz`. The checker can repeat the three cases with `npx playwright test e2e/hero.spec.ts e2e/explorer.spec.ts --project=chromium -g 'stationary mouse|keyboard cell cursor|Space, arrows and N'`.

## Acceptance criteria (self-check)

- ✅ Finding 2. Re-measuring the map returned to cell 53985 and restored the exact reading in Chromium and WebKit at DPR 1 and 2. Six extra WebKit repetitions passed after letting focus settle.
- ✅ Finding 3. Metadata-derived coordinates and canvas samples verified that Escape cleared the cursor at eastern cell 54767 and southeast cell 134963 in both browsers at both pixel densities.
- ✅ Finding 4. Terrain shortcuts preserved the post-focus scroll position of 13 px in Chromium and 14 px in WebKit at 1280 × 720.
- ✅ Astro reported zero diagnostics. Scoped lint, formatting, diff checks and all 253 visualization unit tests passed.

## Needs Andrew

None.

## Requests to Control

None. Port 4433 is released.

## Known limitations

The browser evidence comes from standalone development probes. The checker owns the production build and browser suites.
