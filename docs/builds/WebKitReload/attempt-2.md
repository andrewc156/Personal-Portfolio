# Build report — WebKit fragment reload — attempt 2

The first checker found that a wheel gesture during a delayed reload could reach 275px and then return to zero. Additional event samples showed a smooth return before the load event, even with manual history restoration still active. WebKit was still able to align the initial fragment during parsing.

## Changes

- `src/layouts/BaseLayout.astro` suppresses initial fragment matching on reload. At DOMContentLoaded it temporarily omits a fragment that resolves to a real element. It restores the URL on the same history entry at the next rendering frame or pageshow. Both rewrites preserve the current history state, and restoration checks that the reader is still at the matching URL. Application fragments such as the basin mask, absent targets and unparseable escapes bypass this handling.
- The reader can scroll during the remaining load time. A wheel, pointer or keyboard action cancels the pending scroll-to-top correction. A click or departure also restores the current entry's history mode before subsequent navigation. The fix removes attempt 1's enlarged scroll margin.
- `e2e/home-reload.spec.ts` now covers a trusted wheel gesture while load is held open, Back after a section click during load, and preservation of an encoded anchor, query, history state and history length. The original post-load frame samples and the delayed-load Research click remain.

## Verification

- ✅ The dev WebKit probe held a delayed image, wheeled 275px, then released the image. All 22 samples kept the requested position. Eight ordinary reloads per engine in WebKit and Chromium each had a zero post-load maximum.
- ✅ Both engines retained the Research position at 1615px after an early section click and returned to Mission with the original automatic restoration mode on Back.
- ✅ Both engines preserved the basin-mask checkbox and URL on reload, retained a malformed and an empty fragment, and kept the encoded Mission URL, query, history state and history length.
- ✅ `npm run check` reported zero diagnostics. `npm run lint` and all 915 unit tests passed.

The checker can run `npm run build` and `npx playwright test e2e/home-reload.spec.ts --repeat-each=5` against the production build. The Linux hosted trace supplies the original observed offset. The local WebKit measurements describe the reproduced browser behavior.
