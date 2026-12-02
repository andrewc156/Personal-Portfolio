# Build report — F30 reading-speed reveal coverage — attempt 5

Updated `e2e/scroll-reveal.spec.ts` for the coordinated Mission target, the revised entry bands and the observer timing. The browser assertions sample painted transforms at known scroll positions. The Research index test adds vertical space to move its normally visible first row through the entire reveal.

## Acceptance coverage

- Home and Research index at 375, 640, 768 and 1280 px. The test checks each row’s actual geometry, starting travel, successive 12 px starts and final resting positions. Each stacked card passes through the same entry band independently.
- Mission, a citation and a short heading at 375 and 1280 px. The tests check travel and opacity before, during and after the text entry band. Mission’s heading and paragraph share one animated ancestor.
- Observer fallback at 390 and 1280 px. Chromium receives an unsupported timeline condition in CSS and JavaScript. The tests exercise the real IntersectionObserver, entry depth, 340 ms text timing, 420 ms card timing, 60 ms desktop stagger and one-shot behavior. The first index card stays at rest when initially visible.
- Existing checks still cover focus, fragment navigation and Back, reduced motion, JavaScript-disabled rendering and the Recent work pin.

## Verification

`npm run check` passed with zero diagnostics. `npm run lint` passed. `npm test` passed all 915 tests in 37 files. The checker can run `npx playwright test e2e/scroll-reveal.spec.ts` against a production build.

Andrew’s first-pass visual judgment is pending. No dependency or shared-file changes needed.
