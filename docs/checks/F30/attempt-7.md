# Check report — F30 reading-speed reveals — attempt 7

**Verdict — FAIL.** The first pass at checkpoint 5 meets the motion, contrast and geometry targets. Pointer focus can move a link out from under a stationary press before release.

## Gates

| Check | Result |
| --- | --- |
| Astro, ESLint, Prettier, Vitest, pytest, Ruff | Passed. Zero Astro diagnostics, 915 unit tests, 598 Python tests passed and eight skipped. |
| Production build | Passed for 10 pages. All generated JavaScript combined is 51,760 bytes gzip. |
| Browser and axe | 298 passed, one failed and 10 Worker-header cases skipped under Astro preview. All 15 scroll-reveal cases and the light/dark axe suites passed. |
| Lighthouse mobile | Home, Research index and all three research detail pages scored 100 in performance, accessibility, best practices and SEO, with CLS 0. |
| Links and content hygiene | 30 internal links scanned. Production content checks passed. |
| Visual | Inspected 42 views across Home, the index and all research details at 375×812, 768×1024 and 1280×800 in both themes. Type, spacing, images and controls fit. |
| TDA and data | Outside checkpoint 5. |

## Acceptance measurements

- At 340 CSS px/s the first desktop Home row held 24 px of travel before crossing the entry band. At 87% viewport depth the three remaining offsets were 7.6, 12.4 and 18.9 px. At 75% they were all under 0.21 px. On the phone, the first card moved from 16 px to 4.1 px at 87% and 0.7 px at 82%. Its two successors held their independent 16 px starting positions.
- Both grids passed actual transform and row-reset assertions across four widths. Mission’s heading, paragraph, section and following section matched the prior unwrapped layout within 0 CSS px at three widths. Recent work retained its inset, release and drawer behavior.
- Minimum starting contrast for light/dark was 4.75/6.42 for the Research thumbnail label, 5.92/6.84 for citation type labels and 13.41/13.14 for Mission. The other text targets stay fully opaque. All sampled text reached 4.5:1 or higher.
- The real observer under forced lack of CSS support passed its one-shot entry and staggering tests. Additional checks at 390 and 1280 px confirmed keyboard/programmatic focus, reduced motion and a delayed script that initialized after the card had already entered. Hash navigation, Back and content visibility without JS passed.

## Blocking fixes

1. **Preserve pointer activation while keeping keyboard focus at rest.** In `src/styles/scroll-motion.css:40`, a pointer press can activate the focus rule and move the link between pointerdown and pointerup. At 1280×720, scroll until the OwlPath citation begins its entrance, stop, then press two pixels inside the lower edge of its link for 100 ms. In five of five trials the down event hit the link, the up event hit the paragraph and the click went to the paragraph. Add regression coverage for this stationary-pointer case under native and fallback motion.
2. **Keep the Garden navigation test reliable.** The unmodified `e2e/site.spec.ts:404` test missed five of five clicks when Playwright scrolled the first Home card into view and immediately pressed its Related work link. Waiting for two painted frames after the scroll reached the correct URL five of five times, as did ordinary wheel scrolling to the card. Exercise a real link activation from a settled scroll position and preserve the separate mid-entry pointer regression.

Local logs, event traces, screenshots and geometry/contrast samples are in `docs/checks/F30/attempt-7/`. Reproduce with `npx playwright test e2e/site.spec.ts -g 'Related work link filters'` and the checker’s local `docs/checks/tools/f30-cp5-click.mjs` against the production preview. Andrew’s first-pass visual approval is pending.
