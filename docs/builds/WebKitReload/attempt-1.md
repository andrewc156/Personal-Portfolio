# Build report — WebKit fragment reload — attempt 1

WebKit followed the Mission fragment during reload after the reader had returned to the hero. On the original implementation, holding a font response open allowed the scroll position to reach 738px before the one-time correction ran. The hosted failure recorded the same maximum in its post-load sampling window.

## Changes

- `src/layouts/BaseLayout.astro` marks a fresh reload in the head. While that mark is present, the fragment's top scroll margin extends past the document origin, so the browser aligns the target at scroll position zero. The URL and history entry remain available normally. The existing one-time top correction handles saved positions on other reloads. Input, leaving the document or completing that correction releases the mark and restores the previous scroll-restoration mode.
- `e2e/home-reload.spec.ts` adds a delayed-load case. A hidden image holds the load event open while the test samples the hero for 600ms. It follows the Research link before releasing the image and verifies the destination after the load frames. The existing 600ms post-reload check still runs.

## Verification

- ✅ Against the dev server, the original WebKit fragment animation reached 738px in all three delayed-font samples. With the fix, both WebKit and Chromium kept a zero maximum while a test image held the page in its interactive state. The fragment stayed in the URL.
- ✅ On both engines a Research click during loading left the page at Research after load, with its top at 15.8px and the original history restoration mode restored. A separate wheel input left the page at the requested 240px through load on both engines.
- ✅ `npm run check` reported zero diagnostics, `npm run lint` passed, and `npm test` passed all 915 tests.

The checker can run `npm run build` and `npx playwright test e2e/home-reload.spec.ts --repeat-each=5` to verify the production output, including the original CI case. The Linux hosted trace gives the observed scroll offset but does not identify the precise scheduling of the browser's native fragment scroll.
