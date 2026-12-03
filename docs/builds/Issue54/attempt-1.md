# Build report — Issue #54 Lighthouse budgets in hosted CI — attempt 1

Role: Control (builder). Branch `fix/issue-54-lighthouse-budgets` from `1e2feaa`.

## Change

- `scripts/lighthouse-budgets.cjs` (new): route discovery from `dist/`, `RUNS = 3`, and an `assertMatrix` with every assertion at `error` level and `aggregationMethod: 'median'`.
  - Every page: accessibility, best practices and SEO ≥ 0.95. CLS ≤ 0.05, script transfer ≤ 120 KB and zero third-party requests.
  - Performance ≥ 0.80 on `/rising-water/` and ≥ 0.90 on every other route. The default pattern is a negative lookahead, so each route gets exactly one floor.
  - `/rising-water/` is capped at 3 MB transferred.
- `lighthouserc.cjs`: uses the module above. The `LHCI_URLS` override is kept for local runs.
- `.github/workflows/ci.yml` is unchanged. It already runs `npm run verify`, which ends with `npm run lhci`.
- DECISIONS #95 (supersedes part of #9) and the README command table were updated.

## Noise rule

Three runs per route, judged on the median of each metric. One outlier like the 61 in Issue #10 attempt 2 can't fail a route, and one lucky run can't pass a failing route. This applies DECISIONS #50 (median of at least three runs) to CI.

## Self-checks

- `tests/unit/delivery/lighthouse-budgets.test.ts`: 12 tests, which drive synthetic LHRs through `@lhci/utils` `getAllAssertionResults`. They show that a median explorer score of 79 fails, a median of 89 fails on ordinary routes, one outlier passes, two fail, and the common budgets fail on every route.
- Mutation check: reverting to the default aggregation fails 3 tests. Reverting performance to `warn` fails 4.
- `npm run lint` and `astro check` are clean.
- Build, the full Lighthouse run and CI timing are left to the checker.
