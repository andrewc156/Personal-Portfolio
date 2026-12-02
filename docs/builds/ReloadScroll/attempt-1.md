# Build report — Reload to the top — attempt 1

Reloads start at the top across pages that use the shared layout. Opening a fragment link still lands on its target, and Back and Forward continue to use the browser's saved scroll position.

## Files changed

- `src/layouts/BaseLayout.astro` temporarily selects manual restoration for a reload and resets the viewport after native fragment placement.
- `src/pages/index.astro` removes the superseded homepage session-storage handler.
- `e2e/home-reload.spec.ts` covers scrolled home and CV reloads, fragment entry and reload, and history traversal after a reload.

## Verification

- ✅ `npm run check` passed with zero diagnostics for 176 files.
- ✅ `npm run lint` passed.
- ✅ `npm test` passed all 915 tests.
- Checker command for the browser criteria is `npm run build && npm run e2e -- e2e/home-reload.spec.ts`.

Browser behavior requires JavaScript. No additional decisions or dependencies are needed.
