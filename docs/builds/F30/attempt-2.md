# Build report for F30 checkpoint 2, basic reveals

## Summary

Checkpoint 2 of `docs/builds/F30/plan.md` marks the planned targets with the checkpoint 1 utility. No CSS or JavaScript changed.

| Section | Targets | Effect |
| --- | --- | --- |
| Home Mission | `#mission-title` and the mission paragraph | `data-scroll-reveal`: rise and fade to 0.96 |
| Home Open science | `#open-science-title` and the intro paragraph | `data-scroll-reveal="rise"`. The repository list stays unmarked. |
| Research detail pages | `#topic-methods`, `#topic-results` (when present), `#topic-work` | `data-scroll-reveal="rise"`. Title, illustration, About, lists and citations stay unmarked. |

Mission marks the heading and paragraph rather than its `.container`. The container has large vertical padding, so a container timeline would finish its entry range before the text came into view.

## Files changed

- `src/components/home/Mission.astro`
- `src/components/home/OpenScience.astro`
- `src/pages/research/[slug].astro`
- `e2e/scroll-reveal.spec.ts` (new, Chromium)

## Verification

`npm run check` reported zero diagnostics. ESLint and Prettier passed. The new spec passed 18 of 18 runs (`--repeat-each=3`) against `astro dev` on port 4417. It covers the exact target set on Home, a research page and five unchanged routes, resting state once targets are in view, full opacity with a nonzero rise partway through entry, fragment navigation and Back, reduced motion, and JavaScript disabled.

A manual probe at 1280 × 800 showed `#topic-work` at a 5.6px offset 4px into entry, 0.8px at 12px, and no transform past 48px, at opacity 1 throughout.

## Follow-up

The checker should run the full gates, check the observer fallback by simulation as in attempt 1, check keyboard focus and contrast, and verify the Cloudflare branch preview after the push.
