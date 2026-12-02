# Build report — F30 staggered lists and cards — attempt 3

Home’s five Recent work citations reveal individually as they enter. Research cards use the same motion on Home and the Research index. Each card enters independently when stacked. Cards sharing a row start in reading order.

## Files changed

- `src/components/home/RecentWork.astro`
- `src/components/home/ResearchGrid.astro`
- `src/pages/research/index.astro`
- `src/styles/scroll-motion.css`

## How to verify

Run `npm run check`, `npm run lint`, and `npm test`. For browser verification, run `npx playwright test e2e/scroll-reveal.spec.ts` against the production build.

## Acceptance criteria

- ✅ Each existing top-level list item is a reveal target. Home’s citation dividers move with their citations. The Recent work heading and All work link remain in normal flow.
- ✅ The Home grid staggers at its existing 42rem breakpoint. On the index, container widths of 32rem and 49rem fit the second and third columns respectively. At two columns the third card begins its own row immediately.
- ✅ Native timelines start at 0, 6, or 12px of entry and finish at 48px. The observer fallback delays the existing 280ms animation by 0, 40, or 80ms. Backwards fill holds the starting keyframe during a delay.
- ✅ The same reveal utility handles focus within each item, fragments, reduced motion, and print. The JS fallback still skips cards visible on initialization.
- ✅ At the lowest planned opacity (0.96), compositing theme tokens over their page backgrounds gives minimum text contrast of 5.92:1 in light and 6.84:1 in dark. Control borders reach 3.22:1 and 4.01:1 respectively.
- ✅ Astro reported zero diagnostics, lint and formatting passed, and all 915 unit tests passed.

## Handoff

No new dependency or content decision is required. Control owns regression coverage. The checker verifies actual browser behavior, focus, and contrast across viewports.
