# Check report — Issue 35, barcode stability at equality — attempt 1

**Verdict** PASS

## Gates

- `npm run check` reported zero diagnostics. `npm run lint` passed.
- `npm test` passed all 927 tests. `npm run build` generated 10 pages.
- `npx playwright test e2e/site.spec.ts --project chromium -g 'Rising water introduces formation and merging'` passed on the production preview on port 4321.
- The issue changes one mathematical statement. The applicable content and TDA checks are recorded below. Python pipeline, data, axe, Lighthouse, link and visual checks were outside this issue's scope.

## Acceptance criteria

- **Include equality.** An independent scan of connected components at each distinct height and a separate call to `computeH0` both found a finite [0, 2) bar on [0, 2, 0] and no finite bar on [1, 1, 1]. Every cell changed by 1. Reversing the perturbation makes the same bar appear.
- **Preserve the bottleneck bound.** The finite bar matches the diagonal at (1, 1) at cost 1, half its length. Matching the essential bars also costs 1 because their births differ by 1. This realizes bottleneck distance ε for ε = 1.
- **Reconcile the explainer and fact sheet.** A whitespace-normalized comparison found the wording of §6.6 item 6 in the generated HTML for `#how-to-read`. The Chromium regression checks both the ε bound and the inclusive 2ε threshold.

**Artifacts** — This report.
