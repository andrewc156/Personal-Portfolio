# Build report — F31b Portfolio content and editorial pages — attempt 2

## Summary

The homepage now explains that RiverNets uses monitoring station data to predict water quality at river sites without sensors. Research and the CV use the same distinction. The empty-label check opens native disclosures before inspecting their contents.

## Files changed

- `src/data/copy.yaml` and `src/content/research/water-quality.yaml`
- `e2e/hero-contacts.spec.ts`, `e2e/academic-cv.spec.ts` and `e2e/site.spec.ts`

## How to verify

Run `npm run check && npm run lint && npm test`. Use `npx astro dev --port 4432` to read the introduction, Research overview, water-quality topic and CV. The checker can run `npx playwright test e2e/{hero-contacts,academic-cv,site}.spec.ts` against the production build.

## Acceptance criteria (self-check)

- ✅ Fix 5. All three Open Science labels were readable after expansion. No empty labels appeared across eight pages in Chromium or WebKit with JavaScript disabled.
- ✅ Fix 6. Confirmed the new wording on all four pages and the RiverNets link. The method, hourly interval, five measurements, validation details and original poster title remain intact.
- ✅ Both engines showed two lines of project copy at 1280px and three at 375px. All 64 reflow checks passed at 100% and 200% text. The CV printed in three pages on A4 and Letter in both themes.
- ✅ Astro reported zero diagnostics. Lint and all 932 unit tests passed.

## Needs Andrew

None.

## Requests to Control

None.

## Known limitations

Layout checks used the development server. Production verification remains with the independent checker.
