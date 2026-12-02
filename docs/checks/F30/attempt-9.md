# Check report — F30 reading-speed reveals — attempt 9

**Verdict — PASS.** Link presses on entering citations reach their destination under native and observer motion. The desktop Research row settles in reading order, the phone cards settle independently, and the coordinated Mission lift preserves its layout.

## Gates

| Check | Result |
| --- | --- |
| Astro, ESLint and Prettier | Passed with zero Astro diagnostics. |
| Unit, Python and Ruff | 915 unit tests and 598 Python tests passed. Eight Python tests skipped. Ruff passed. |
| Production build, browser and axe | Ten pages built. All 301 applicable Playwright cases passed, including axe in both themes. Ten Worker-header cases skip under Astro preview and run in the hosted Worker job. |
| Mobile Lighthouse and internal links | Home, Research index and all three detail pages scored 100 in performance, accessibility, best practices and SEO. CLS was 0 on each. All 30 internal links passed. |
| Visual and content | Inspected normal-speed scroll captures at 1280×800 and 390×844. Production content checks passed. Attempt 7 documents the unchanged geometry and light/dark contrast measurements. |
| TDA and data | Outside this checkpoint. |

## Acceptance evidence

- In a separate production-browser probe with default playback throughout, four stationary 115 ms presses reached the OwlPath URL on each motion path. The eight presses had zero measured vertical drift during the hold. Four drag-away trials on each path stayed on Home. Every fallback reveal completed and cleared its active marker after dragging.
- The lower-edge press regressions, keyboard focus and Garden link navigation all passed. The additional fallback probe at 390 and 1280 px confirmed focus at rest, reduced motion, and static content when delayed JavaScript initialized after entry. Fragment links, history, no-JS rendering and the Recent work pin passed the browser suite.
- During a 340 CSS px/s desktop scroll, one frame showed the left, middle and right cards with 7.26, 11.89 and 18.26 px of travel remaining. At phone width, the leading card reached 7.42 px while the following two held their full 16 px. Both recordings ended with every card at zero offset. The suite also verified independent rows on the Research index, Mission’s single lift, citation timing and the 24/16 px card starts.
- The lowest starting text contrast measured in attempt 7 remains 4.75:1 in light mode and 6.42:1 in dark mode, both on the Research thumbnail label. The retry changes pointer handling only.

Reproduce the full browser gate with `npm run build` and `npm run e2e`. Local gate logs, pointer samples, scroll recordings and contact sheets are in `docs/checks/F30/attempt-9/`. Andrew’s first-pass visual approval on the hosted preview remains pending.
