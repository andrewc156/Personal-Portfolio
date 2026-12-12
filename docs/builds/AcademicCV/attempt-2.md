# Build report — F2 academic CV — attempt 2

The first checker found dark margins on printed pages with background graphics enabled. CV print styles now set a white background and a light color scheme on the document root. The body inherits both through the theme variables and normal inheritance.

**Files changed** — `src/pages/cv/index.astro`, `e2e/academic-cv.spec.ts`.

**Verification** — `npm run check` passed with zero diagnostics. `npm run lint` and all 920 unit tests from `npm test` passed. For production verification after building, run `npx playwright test e2e/academic-cv.spec.ts`.

- ✅ Chromium dev checks confirmed a light scheme and white background on both HTML and body for either saved theme with the opposite system preference. Returning to screen restored the saved theme.
- ✅ With `printBackground: true`, the top-left 14 × 14 pixel margin sample at 72 dpi was entirely white on all 12 pages across US Letter and A4, both saved themes and three pages per print.
- ✅ The regression checks both elements during printing and the root color scheme after returning to screen.

No input or shared-file changes needed. Independent production verification remains with the checker.
