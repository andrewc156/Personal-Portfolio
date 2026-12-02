# Build report — F30 pointer activation during reveals — attempt 6

The checker reproduced a missed click on the lower edge of the entering OwlPath citation. Pressing the link gave it focus, which immediately moved it to its resting position before the pointer was released.

## Changes and acceptance self-check

- ✅ In `src/styles/scroll-motion.css`, a reveal now settles when the target or its descendant matches `:focus-visible`. Keyboard users get a stationary focus target. A mouse press keeps the link at its current position.
- ✅ While a fallback target is actively pressed, its time-based animation pauses at the current frame. Releasing the pointer resumes it. Section and descendant fragment matches still use resting keyframes.
- ✅ The test builder owns the native and fallback click regressions and the settled-scroll Garden navigation test.
- ✅ `npm run check` returned zero diagnostics. `npm run lint` and all 915 unit tests passed.

## How to verify

Run `npm run build`, then `npx playwright test e2e/scroll-reveal.spec.ts` and `npx playwright test e2e/site.spec.ts -g 'Related work link filters'`. The independent checker owns the browser verdict.

Andrew’s visual approval is still required before checkpoint 6.
