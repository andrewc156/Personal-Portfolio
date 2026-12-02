# Build report — F30 reading-speed reveals — attempt 5

Research cards begin their lift after entering the viewport. At a 900px viewport height, the native first card starts when its resting top reaches 828px and finishes at 648px. Successive cards in a row start and finish 12px of scroll later. Mission now moves as a single group, and citations have a shorter lift and higher starting opacity.

## Files changed

- `src/styles/scroll-motion.css` defines the travel, opacity, viewport ranges, fallback timing and focus behavior.
- `src/components/site/scroll-motion.ts` skips targets already visible at initialization. One observer watches an out-of-flow marker within each remaining target at its designated depth.
- `src/components/home/ResearchGrid.astro` and `src/pages/research/index.astro` opt cards into the shared effect. The index resets the step at each row of its auto-fill grid.
- `src/components/home/Mission.astro` wraps the heading and paragraph inside the section padding and preserves their desktop grid columns.
- `src/components/home/RecentWork.astro` opts its citation rows into the quieter text effect.

## Acceptance self-check

- ✅ Cards travel 24px on desktop and 16px at widths up to 48rem. Native timing spans 92% to 72% of the viewport height. The fallback takes 420ms, with 60ms between adjacent cards and zero delay on stacked cards.
- ✅ Mission travels 18px or 12px. Citations travel 14px or 10px. Open science and research detail headings travel 10px or 8px. Text spans 96% to 82% of viewport height on the native timeline and takes 340ms in the fallback.
- ✅ Focus and fragments use resting keyframes. Reduced motion and print use ordinary layout. Native keyframes and the fallback animate transform and opacity using the original ease-out curve.
- ✅ At the starting opacity, the Research thumbnail’s Illustration label against its tinted surface measures 4.75:1 in light and 6.42:1 in dark. The citation type label measures 5.92:1 and 6.84:1. Mission text measures 13.41:1 and 13.14:1. The full-opacity Open science and detail headings measure 15.68:1 and 14.81:1. Ratios use the theme colors composited over the page background.
- ✅ `npm run check` returned zero diagnostics, `npm run lint` passed, and `npm test` passed all 915 tests.

## Verification and approval

The checker can run `npm run build` followed by `npx playwright test e2e/scroll-reveal.spec.ts e2e/settings-drawer.spec.ts`. Browser results belong in the independent checker report. Andrew’s first-pass review of the matched production and preview recordings decides whether the motion is visible enough to proceed to checkpoint 6.
