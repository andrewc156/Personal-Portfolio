# Build report — Issue 45 draft visibility — attempt 1

The content test checks all nine confirmed IDs and their work types while allowing additional drafts. A Playwright regression stages the actual site with a published manuscript and a synthetic draft tagged for the same topic. Both qualify for the five places on Home.

## Files changed

- `e2e/site.spec.ts` checks each confirmed item and removes the site-wide ban on names shared with draft authors.
- `e2e/fixtures/editorial-draft.yaml` supplies the unpublished test paper.
- `e2e/drafts.spec.ts` stages the fixture in a temporary project, checks the production HTML and the development UI, and cleans up the project and server.

## Verification

`npm run check` reported zero errors, warnings or hints. `npm run lint` passed. All 927 unit tests passed. A development self-check returned HTTP 200, the fixture title and its badge on Home, CV, Garden and the number theory topic. After the checker observed Vite rejecting font requests outside the staged root, the harness copied the installed Fontsource packages into that root. A repeat dev probe fetched all four webfonts and the Vite client with HTTP 200. Lint passed again.

The checker can run `npm run build` followed by `npx playwright test e2e/drafts.spec.ts e2e/site.spec.ts --project=chromium`. To verify the regression signal, temporarily remove the predicate from the staged site's `getWork()` collection lookup in an isolated checkout and rerun the draft spec.

## Acceptance criteria

- The content test checks public membership by ID, so adding a schema-valid draft leaves the confirmed-item expectations intact.
- Development shows the named draft with a visible Draft badge on all four listings. The test checks the production HTML for both its ID and title, alongside a published positive control on each route.
- The fixture appears only in a test project's content collection. The development checks use the normal Astro server and the production checks read the generated pages.

No content decisions, dependencies or shared configuration changes are needed. Production execution and mutation verification belong to the independent checker.
