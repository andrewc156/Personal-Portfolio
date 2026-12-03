# Build report — Issue 36 Rising water barcode heights — attempt 1

The explorer now explains how elevation order determines lake mergers and how measured elevations determine each finite bar’s endpoints and length. The existing Rising water editorial test checks the explanation visitors see.

## Files changed

- `src/pages/rising-water/index.astro`
- `e2e/site.spec.ts`
- `docs/builds/Issue36/attempt-1.md`

## Verification

- `npm run check` passed with zero diagnostics across 176 files.
- `npm run lint` passed.
- `npm test` passed all 915 tests across 37 files.
- The checker can exercise the updated page assertion with `npx playwright test e2e/site.spec.ts -g 'Rising water introduces formation'` after building the site.

## Acceptance criteria

- ✅ The explanation identifies the order of the elevations as the determinant of which lakes merge.
- ✅ The valley floor and spill point supply the two finite endpoints. Their difference gives persistence in metres.
- ✅ Switching pacing on the same terrain preserves the mergers and barcode.
- ✅ The visitor copy agrees with the revised fact sheet in §6.6.

No input from Andrew or further changes from Control are needed for the visitor copy. Browser verification belongs to the checker.
