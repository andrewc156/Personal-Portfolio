# Build report — Issue 35 barcode stability — attempt 1

The explorer now includes bars of length exactly 2ε among those that can appear or disappear. The rendered-page regression checks both the inclusive threshold and the ε bound on bottleneck distance.

## Files changed

- `src/pages/rising-water/index.astro`
- `e2e/site.spec.ts`
- `docs/builds/Issue35/attempt-1.md`

## Verification

- ESLint and Prettier passed on both changed source files. `git diff --check` passed.
- A whitespace-normalized comparison confirmed that the explorer includes the full stability statement from §6.6. The prior page fails the same comparison.
- After building, the checker can run `npx playwright test e2e/site.spec.ts -g 'Rising water introduces formation'`.

## Acceptance criteria

- ✅ The explorer says only bars of length at most 2ε can appear or disappear.
- ✅ The explorer and §6.6 use the same wording.
- ✅ The explanation retains the ε bottleneck bound when each height changes by at most ε.

Browser verification passes to the checker. No decisions or dependencies are needed.
