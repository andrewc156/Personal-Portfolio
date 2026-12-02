# Check report — F30 reading-speed reveals — attempt 8

**Verdict — FAIL.** Native link activation and the Garden navigation regression now pass. The observer fallback can still move a pressed link before its time-based animation pauses.

## Gates

| Gate | Result |
| --- | --- |
| Astro, lint, unit, Python and Ruff | Passed with zero Astro diagnostics, 915 Vitest tests and 598 Python tests passed. Eight Python tests skipped. |
| Production build | Passed for ten pages. |
| Playwright and axe | 300 passed, one failed and ten Worker-header cases skipped under Astro preview. Light and dark accessibility checks passed. The observer lower-edge click was the only failure. |
| Mobile Lighthouse and links | Home, Research index and the three detail pages each scored 100 for performance, accessibility, best practices and SEO, with CLS 0. The internal link scan passed. |
| Visual and content | Captured 340 CSS px/s scrolls on the local production build at 1280×800 and 390×844. The desktop cards settled left to right and the stacked phone cards entered independently. Citation text remained readable. Layout, contrast and content evidence from attempt 7 applies to the unchanged resting layout and colors. |
| TDA and data | Outside checkpoint 5. |

## Acceptance results

- Seven native stationary mouse presses during OwlPath’s entry activated the link seven times. Keyboard rest, Home and Research index stagger, section navigation, reduced motion, no-JS, one-shot observer timing and the Recent work pin passed. Additional fallback probes confirmed focus-at-rest, reduced motion and delayed initialization at 390 and 1280 px.
- The revised Garden test clicked the settled Research card and reached its filtered results.
- The actual timed fallback missed activation with playback at normal speed throughout the press. In all three trials where a press three pixels inside the sampled lower edge landed on the link, pointerup and click went to the surrounding paragraph.

## Blocking fix

1. In `src/styles/scroll-motion.css:96`, the `[data-scroll-revealing]:active` rule requests an animation pause, which Chromium applies on a later frame. At pointerdown, the link was translated about 8.52 px. The paused frame settled at about 6.32 px and the stationary release missed the link. Preserve the hit position for the duration of a press that begins on the link, including the first frame after pointerdown. Reproduce on the production preview with `npx playwright test e2e/scroll-reveal.spec.ts -g 'lower edge during observer'`. The checker also measured this failure with a real 105 ms mouse hold, without changing playback rate.

Local gate logs, pointer event samples and the two normal-speed recordings are in `docs/checks/F30/attempt-8/`. Andrew’s hosted visual review remains pending.
