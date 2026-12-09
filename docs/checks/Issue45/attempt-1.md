# Check report — Issue #45 draft visibility — attempt 1

**Verdict** PASS

| Gate | Result |
|---|---|
| Astro check, lint, unit | 179 files checked with zero diagnostics, lint passed, 927 unit tests passed. |
| Build | `npm run build` generated 10 pages and five header rules. |
| Chromium end-to-end, content, axe | All 37 tests across `e2e/site.spec.ts` and `e2e/drafts.spec.ts` passed, including light and dark accessibility checks. The final draft spec also passed independently after the staging project included its local fonts. |
| Python, TDA, data, Lighthouse, links, visual | Outside the scope of this test-only change. |

## Acceptance checks

- The named draft appeared with its title and visible Draft badge on Home, CV, Garden, and the number theory topic in development. In the production HTML the published manuscript remained present on each route and the draft's ID and title were absent.
- In a disposable project with the full collection, I added an undated preprint with an empty title and a draft author whose name also appears as a research advisor. The production build, “nine confirmed items” test, and “no draft items or Draft badges” test all passed.
- In the disposable copy I replaced the filtered call in `src/components/content/work.ts` with `getCollection('work')` and ran the final `e2e/drafts.spec.ts`. Playwright exited with status 1 and reported eight failed assertions, one for the draft ID and one for its title on each of `/`, `/cv/`, `/garden/`, and `/research/number-theory/`.

To repeat the positive run, use `npm run build` and `npx playwright test e2e/drafts.spec.ts e2e/site.spec.ts --project=chromium`. The negative run uses the same fixture spec with only the disposable project's filter removed.
