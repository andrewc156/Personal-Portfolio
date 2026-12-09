# Build report — Issue #40 Explorer reduced motion — attempt 1

## Summary

The explorer controller reads and subscribes to one reduced-motion media query. Enabling the preference during playback uses the regular Pause path and keeps the current water level. Turning it off leaves playback paused until the visitor selects Play. The controller removes the listener during cleanup.

## Files changed

- `src/components/explorer/explorer-client.ts`
- `src/lib/viz/explorer/controller.ts`
- `e2e/explorer.spec.ts`

## How to verify

- `npm run check`
- `npx prettier --check src/components/explorer/explorer-client.ts src/lib/viz/explorer/controller.ts e2e/explorer.spec.ts`
- Checker gate after `npm run build` — `npm run e2e -- e2e/explorer.spec.ts --project=chromium -g 'explorer: motion and pausing'`

## Acceptance criteria

- ✅ Initial reduced motion starts paused at 45%. Verified with the development build in Chromium and WebKit. The existing initial-load regression covers this behavior.
- ✅ Enabling reduced motion during playback changes the button to Play, sets its pressed state to false and holds progress. Verified in Chromium and WebKit. The new regression also checks the paused summary and stopped animation loop.
- ✅ Disabling reduced motion keeps the same level and paused controls. Explicit Play resumes progression. Verified in Chromium and WebKit.
- ✅ Astro check reported zero errors, warnings or hints. Prettier and Git whitespace checks passed.

Needs Andrew — none.

Requests to Control — none.

Known limitations — the production build and Playwright suite are checker gates.
