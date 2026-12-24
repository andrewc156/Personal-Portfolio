# Check report — Issue #99 draft fixture cleanup — attempt 1

Verdict: PASS

## Gates

- ✅ Astro checked 179 files with no diagnostics. Lint, all 934 unit tests, all 622 Python tests and Ruff passed.
- ✅ The production build emitted 11 pages. All 52 output files matched the F32 SHA-256 manifest. All 47 internal links passed. No page contained visible placeholders, draft badges or the staged draft.
- ✅ `npx playwright test` passed 329 tests on the first run, including axe checks. Preview skipped 12 Worker-only tests.
- N/A for Lighthouse, visual review, TDA and data audits. Only the test changed, and the production output was byte-identical.

## Acceptance criteria

- ✅ `npx playwright test e2e/drafts.spec.ts --project=chromium --repeat-each=5` passed all five runs in 20.4 seconds with CI detection false and no update override.
- ✅ Each staged project disabled update checks before development. Astro reported no check due there and a zero update timestamp. A fresh project still allowed checks. Repository settings were byte-identical, global settings stayed absent and no temporary sites remained.
- ✅ On `/`, `/cv/`, `/garden/` and `/research/number-theory/`, production included the published paper and excluded the draft ID and title. Injecting both markers in memory triggered all eight expected failures.
- ✅ With JavaScript disabled, all four development routes returned 200, showed the draft title and displayed a visible badge reading “Draft”. A clean run recorded all 29 assertions passing, including the final missing-directory check.
- ✅ An isolated simulated `ENOTEMPTY` from removal failed the test as expected. The test still propagates cleanup errors.

## Artifacts

Local logs, the assertion trace and the isolated probes are in `docs/checks/tools/.pw-results/issue99-1/` (ignored). The comparison manifest is `docs/checks/tools/.pw-results/f32a-1/verified.sha256`.
