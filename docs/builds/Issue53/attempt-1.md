# Build report — Issue 53 homepage section navigation — attempt 1

Home now renders fragment-only header links for Mission, Work, Research and Open science. On secondary pages those links still include the configured home path. Both forms use the browser's built-in anchor navigation.

## Changes

- `src/components/site/Header.astro` and `src/components/site/nav.ts` select link destinations using the page pathname during static rendering.
- `e2e/hero.spec.ts` checks the query, document time origin, mode, seed and paused canvas pixels across all four links and a Back/Forward traversal.
- `e2e/shell.spec.ts` checks the section destinations from Garden, follows Mission back to Home and tests all four fragment targets on Home.

## Verification

- `npm run check` passed with zero diagnostics across 178 files.
- `npm run lint` passed.
- `npm run test` passed all 927 tests.
- Checker commands for navigation and explicit reload behavior are `npm run build`, `npm run e2e -- --project=chromium e2e/hero.spec.ts e2e/shell.spec.ts -g 'section navigation|section anchors exist|has wordmark'` and `npm run e2e -- e2e/home-reload.spec.ts`.

Browser execution is assigned to the checker. No additional dependencies or decisions from Andrew are needed.
