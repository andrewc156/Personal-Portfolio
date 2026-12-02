# Build report — F30 link activation coverage — attempt 6

The checker reproduced a missed click when pointer focus moved a partly translated citation. The new browser regressions exercise the lower edge of a visible link during its entrance. A separate navigation test scrolls to a settled Research card before clicking Related work.

## Files changed

- `e2e/scroll-reveal.spec.ts` tests a 100 ms stationary press and release one pixel inside a citation link’s lower edge on both the native timeline and the observer fallback. It checks focus after pressing and the destination URL after releasing. The destination response is fulfilled locally. For the time-based fallback, the test holds the animation at 42 ms while aiming and restores its normal playback rate at pointerdown. Existing focus-at-rest coverage remains.
- `e2e/site.spec.ts` waits for a fully visible link and the card’s resting transform before clicking. The test still checks the Garden URL and the filtered results.

## Verification

`npm run check` passed with zero diagnostics. `npm run lint` passed. `npm test` passed all 915 unit tests. The production-browser regression commands are `npx playwright test e2e/scroll-reveal.spec.ts -g 'lower edge|focused link'` and `npx playwright test e2e/site.spec.ts -g 'Related work link filters'`.

Andrew’s visual approval is pending. No dependency or shared-file changes needed.
