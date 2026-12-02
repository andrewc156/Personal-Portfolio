# F30 checkpoint 4 merge check, attempt 6

**Verdict — PASS.** Verified checkpoint 4 commit `2acea8c` combined with main `b8055bb` after the handoff conflict was resolved. Git reported zero unresolved paths.

| Gate | Result |
| --- | --- |
| Production build | `npm run build` generated 10 pages and wrote the CSP headers. |
| Targeted browser tests | `npx playwright test e2e/scroll-reveal.spec.ts e2e/settings-drawer.spec.ts e2e/home-reload.spec.ts --workers=1` passed all 28 cases. |
| Recent work | Chromium confirmed the heading’s 24-pixel pin, release at the row end, and static layout for print, reduced motion and smaller viewports. |
| Settings | Chromium and WebKit confirmed header clearance during the open and exiting drawer states. |
| Home reload | Chromium and WebKit preserved the hero position on reload and the Mission position on deep-link reload. |

The full checkpoint verification and baseline measurements are recorded in [attempt 5](attempt-5.md).
