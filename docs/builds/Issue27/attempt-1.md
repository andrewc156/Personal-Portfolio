# Build report — Issue 27 homepage scroll on refresh — attempt 1

On WebKit, follow the homepage Mission link, scroll back to the top and reload. The baseline moved from 0 to 738 px as the browser followed the existing fragment again. The homepage now remembers that it was at the top when leaving a URL with a fragment and restores the hero on reload of that exact URL.

## Files changed

- `src/pages/index.astro` records the URL on pagehide in tab-scoped session storage and restores the top after pageshow on a matching reload.
- `e2e/home-reload.spec.ts` covers the bare homepage, a stale Mission fragment and a deliberate Mission deep link.

## Verification

Run `npm run check`, `npm run lint` and `npm test`. For the production regression, run `npm run build` and `npm run e2e -- e2e/home-reload.spec.ts`.

- ✅ Astro check and lint passed. All 915 unit tests passed.
- ✅ On the dev server, WebKit and Chromium kept the hero at 0 throughout 50 animation frames after reload following the Mission-link sequence, including when the page initially had an animation-mode query.
- ✅ Direct links, mid-page reloads and history traversals use the browser's native restoration. The correction requires a matching URL, a saved top position and a reload navigation.

Needs Andrew: none.

Request to Control: include the regression spec in WebKit's project selection in `playwright.config.ts` (completed).

Known limitation: if the browser blocks session storage, it uses its native scroll restoration.
