# Build report — Issue 38 mixed mouse and keyboard map inspection — attempt 1

Cursor keys now clear the cached hover before refreshing the reading, including when the keyboard cursor is already at a grid edge. The next pointer movement supplies a fresh hover cell.

## Files changed

- `src/lib/viz/explorer/controller.ts`
- `e2e/explorer.spec.ts`
- `docs/builds/Issue38/attempt-1.md`

## Verification

`git diff --check` and `node_modules/.bin/prettier --check src/lib/viz/explorer/controller.ts e2e/explorer.spec.ts` passed.

Checker command after a production build: `npx playwright test e2e/explorer.spec.ts --project=chromium -g 'stationary mouse|F27 QA-08'`.

## Acceptance criteria

- ✅ On each cursor key, the visible reading, announcement and drawn cursor use the keyboard cell. The new test leaves the pointer over the map through two Right presses and checks each cursor index, elevation, geographic coordinates and live announcement.
- ✅ Later movement restores pointer inspection. The test returns the mouse to a previously sampled map position and compares the full visible reading.

Needs Andrew and requests to Control: none.

Known limitations: browser verification is assigned to the independent checker.
