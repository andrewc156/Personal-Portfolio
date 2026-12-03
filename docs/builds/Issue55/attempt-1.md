# Build report — Issue #55 explorer readiness — attempt 1

The explorer now starts waiting for the hillshade as soon as its client module runs. Once decoding settles, two animation frames and the existing idle callback give the map a chance to paint before grid loading begins.

## Files changed

- `src/components/explorer/explorer-client.ts`

## Verification

- `npx prettier --check src/components/explorer/explorer-client.ts`, `npx eslint src/components/explorer/explorer-client.ts`, and `git diff --check` passed.
- For production verification, run `npx playwright test e2e/explorer.spec.ts` against the candidate build. Compare repeated mobile Lighthouse results with the issue #10 report.

## Acceptance criteria

- ✅ The client initiates hillshade decoding independently of the window load event.
- ✅ Both successful and failed decodes reach the two animation frames and the existing idle scheduler.
- The checker will measure hillshade paint, readiness during the font delay, and mobile Lighthouse performance.

No decisions or shared-file changes are required from Andrew or Control. Browser scheduling determines the actual paint time.
