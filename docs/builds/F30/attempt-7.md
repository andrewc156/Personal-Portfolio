# Build report — F30 stationary pointer release — attempt 7

A time-based CSS pause can take effect one frame after the press. In the dev-server reproduction, all three presses that landed on the entering OwlPath link missed on release. Its transform advanced by up to 2.59px under the stationary pointer.

## Changes

- `src/components/site/scroll-motion.ts` now saves the fallback reveal’s animation time at link pointerdown, requests a pause, and synchronously seeks to that time. It releases the animation on pointerup, cancellation, pointer exit, native drag start or window blur. The browser handles link navigation and drag cancellation.
- `src/styles/scroll-motion.css` drops the deferred CSS pause. The keyboard-focus and fragment rules still settle reveals.

## Acceptance self-check

- ✅ At normal playback speed, the checker’s 105ms stationary-press probe on the dev server retained all three of the seven fallback presses that actually landed on the moving link. In the other four trials the link had already moved off the sampled coordinate before pointerdown. All seven native presses landed and activated. Every successful press showed exactly 0px transform drift from down to release.
- ✅ Seven of seven controlled mid-animation presses hit the fallback link at pointerdown, pointerup and click. Two additional real activations reached the intended URL using a locally fulfilled destination. Two deliberate drag-away releases stayed on Home and the citation completed its entrance after each drag.
- ✅ `npm run check` returned zero diagnostics, `npm run lint` passed, and `npm test` passed all 915 tests.

The checker can independently reproduce against the production preview with `npx playwright test e2e/scroll-reveal.spec.ts -g 'lower edge'`. The hosted comparison still requires Andrew’s first-pass visual approval.
