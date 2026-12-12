# Build report — F2 academic CV and RiverNets — attempt 1

CV print styles remove site controls, retain the full name and three contact details, and let long research entries flow across pages. The CV and research topic share a single benchmark statement. Topics with results link directly to them from the overview.

## Files changed

- `src/pages/cv/index.astro`
- `src/content/research/water-quality.yaml`
- `src/pages/research/[slug].astro`
- `e2e/academic-cv.spec.ts`

## Verification

`npm run check` produced zero diagnostics. `npm run lint` and `npm test` passed with 924 tests in the shared checkout. For production verification, the checker can run `npx playwright test e2e/academic-cv.spec.ts e2e/site.spec.ts` after building.

## Acceptance criteria

- ✅ In a dark-theme Chromium dev check, print media hid the site header and footer and showed black text and links on white. The full name, email, GitHub and LinkedIn appeared on page one.
- ✅ Chromium generated three pages on US Letter and A4. Extracting the text with `pdftotext -layout` showed the long RiverNets entry continued between bullets. Short citations and headings have explicit break rules. No hosted PDF was added.
- ✅ The topic and CV use one YAML value for nested leave-one-station-out validation. Control verified the comparisons. Specific conductance reached R² of 0.38 against 0.02 for the spline GAM. For pH, the scores were 0.12 and 0.02 for the graph model and Elastic Net respectively. Three-station and whole-subbasin holdouts remain separate.
- ✅ Regression coverage checks both saved themes, print and screen visibility, the comparison text on both routes, and the conditional Results link with scripts disabled.

No input or dependencies needed. Production browser tests and independent page inspection remain with the checker.
