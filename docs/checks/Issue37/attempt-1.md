# Check report — Issue 37 diagram selection — attempt 1

**Verdict: PASS**

## Browser reproduction

On the production build of `454d738`, I opened Diagram at the reduced-motion starting level of 45% (1,602.959 m), with the committed Colorado data and default filters. I recorded the arc centers at the canvas stroke and fill calls, then used Chromium mouse clicks at DPR 1 and emulated touchscreen taps at DPR 2. I derived the expected birth cells independently from the committed barcode.

The strip measured 465.984 × 270 CSS pixels. The same inputs on the baseline and candidate produced the following info cards.

| Painted target | CSS coordinates | Input | Baseline card | Candidate card |
| --- | --- | --- | --- | --- |
| Lowest lake, live ring | 50.00, 147.33 | Mouse | No lake selected | Lowest lake, cell 133025 |
| Lake 6, live ring | 136.58, 147.33 | Mouse and touch | Lake 25, cell 75 | Lake 6, cell 21312 |
| Lowest lake, infinity ghost | 50.00, 8.00 | Touch | Lowest lake, cell 133025 | Lowest lake, cell 133025 |
| Lake 6, final ghost | 136.58, 141.80 | Mouse | Lake 6, cell 21312 | Lake 6, cell 21312 |

## Acceptance and gates

- The controller passes the strip state used for the painted frame. The renderer and hit test project the live ring at the same elevation. The finite ghost and infinity ghost remained selectable even while their live rings were visible.
- The nearest center within the radius wins. Equal distances resolve to the later row in paint order. The unit regression verified coincident live centers and an out-of-range miss.
- The committed regression uses observed renderer coordinates at 450 × 272 CSS pixels and the reported intermediate elevation at both DPRs.
- Astro check completed with zero diagnostics in 178 files. Lint and formatting passed. All 930 unit tests passed. The production build generated 10 pages and five header rules.
- Eight Chromium interaction and reduced-motion tests passed against the production preview. They covered barcode clicks, table selection, units, diagram toggling, keyboard controls, and pause/scrub behavior. Reproduce with `PW_BASE_URL=http://localhost:4321 npx playwright test --project=chromium e2e/explorer.spec.ts --grep 'explorer: interaction|reduced motion: no autoplay'` against that preview.
