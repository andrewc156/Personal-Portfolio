# Check report for the scroll motion foundation

**Verdict: PASS_WITH_NOTES.** Checkpoint 1 of F30, compared with `origin/main` at `b67f009`.

| Gate | Result |
|---|---|
| Astro check, ESLint and Prettier | Passed |
| Vitest | 915 passed |
| Python tests and Ruff | 598 passed, 8 skipped. Ruff passed. |
| Static build | Passed |
| Browser suite | 268 passed, 10 Worker-specific tests skipped by Astro preview, 2 existing Chromium failures reproduced on the baseline |
| axe, responsive overflow, font-swap CLS, hero frame time, history focus | Passed in the existing browser suite |
| Mobile Lighthouse | Nine routes scored 100 in all categories. Rising water scored 96 performance on all three repeat runs. Accessibility, best practices and SEO scored 100, and CLS was 0 everywhere. |
| Internal links | 30 links crawled successfully. |
| Visual and content comparison | Passed |
| TDA and geography verification | Outside this checkpoint. Existing unit and browser tests ran. |

## Acceptance evidence

- All 10 built HTML body trees, excluding script tags, match the baseline with zero reveal targets. Generated `_headers` also matches byte-for-byte. The package manifest and lockfile are unchanged.
- At 375 × 812, 768 × 1024, and 1280 × 800 in both color schemes, every page matched the baseline for body structure, document size, element bounds, and selected computed colors, typography and spacing. Six homepage screenshot pairs matched byte-for-byte and were visually inspected, including the static artwork and responsive navigation.
- Built native reveal CSS ran in Chromium 159 and Playwright WebKit 27.2 on temporary targets. The targets used the 8px desktop or 4px mobile starting distance and never went below 0.96 opacity. Heading-style rises stayed at opacity 1. Targets kept their original layout offsets, settled to no transform past the entry range, and were static under reduced motion and print. Focus and the matching section fragment forced the resting state. The native viewport-entry effect also worked on mobile with JavaScript disabled.
- Chromium tests simulated the unsupported-CSS branch by forcing the capability query and corresponding CSS branches. Initially visible content stayed static, an offscreen target animated once on entry, and the active marker cleared after completion. Delayed script loading left an already-visible target static. The simulated unsupported path also stayed visible and static with JavaScript disabled. Tests routed built files from disk and inserted temporary targets in the response, leaving source and route templates untouched.
- The shared CSS grew by 263 bytes gzip and the shared JavaScript by 361 bytes gzip. Candidate top-level JavaScript ranged from 1.57 to 20.38 KB gzip, inside the 120 KB page budget. The code creates no reveal observer on shipped pages because there are no targets.

## Baseline notes

- The two existing failures in `e2e/settings-drawer.spec.ts:78` reproduce under the same Chromium on baseline `b67f009`. The assertion expects Tab to reach the Animation select immediately after closing Settings. The baseline homepage's Email icon is now the first tab stop after the gear in Chromium. Both WebKit counterparts passed on the baseline and candidate. A focused Chromium probe confirmed that Tab focuses Email outside the still-visible, inert panel at both widths on both builds.
- The first Rising water Lighthouse sample scored 69 performance with 1,784 ms total blocking time. Three baseline repeats and three candidate repeats all scored 96 performance with zero CLS. The first score did not recur.
- Firefox Nightly failed to launch before loading any HTML with a profile-folder error on this machine. The unsupported-CSS result therefore comes from Chromium simulation. Last-two-release coverage and real-device browser tests belong to the final checkpoint.

## Evidence

See the local `attempt-1/` folder for command logs, the temporary browser probes, and homepage screenshots.
