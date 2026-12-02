# Build report for F30 scroll motion foundation

## Summary

The shared reveal applies to elements marked with `data-scroll-reveal`. It uses a CSS view timeline when the browser supports the entry range and an IntersectionObserver to trigger a single CSS animation otherwise. Every site section remains unmarked at this checkpoint.

## Files changed

- `src/styles/scroll-motion.css` defines the easing, distance, opacity, and timing settings and both animation paths. Use `data-scroll-reveal="rise"` for movement without fading.
- `src/components/site/scroll-motion.ts` initializes the observer fallback through `initScrollReveal()`.
- Control imports the stylesheet in `src/styles/global.css` and calls the initializer in `src/components/site/shell-client.ts`.

## Verification

| Acceptance criterion | Self-check |
| --- | --- |
| No new page effects | Source search found no reveal markers in the Astro templates. The initializer returns before creating an observer when there are no targets. |
| Shared settings | The native range covers 48px of entry. The fallback runs for 280ms. Both use `--ease-out`, an 8px rise reduced to 4px at 48rem and below, and an opacity floor of 0.96. |
| Static defaults and fallback | The observer simulation confirmed that targets already visible or above the viewport remain static. A target first seen below the viewport animates once and the marker clears at animation end. |
| Preferences and navigation | The CSS rules apply only on screen with motion allowed. Focused and fragment-targeted content uses the resting transform and full opacity. The observer simulation confirmed no animation when reduced motion is active at startup or before entry. |
| Dependencies and rendering | No dependencies or layout properties were added. The keyframes use only opacity and transform. |

Run `npm run check`, `npm run lint`, and `npm test`. All three passed, including 915 unit tests and an Astro check with zero diagnostics. A one-off Node simulation also checked the observer startup and cleanup.

## Follow-up

Browser behavior, layout shift, and the Cloudflare preview are pending independent verification. No content decision or dependency change is needed for the foundation.
