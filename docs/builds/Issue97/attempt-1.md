# Build report — Issue97 RiverNets poster reading version — attempt 1

## Summary

Work, the water-quality topic and the CV now offer “Read full poster (HTML)” beside the original PDF. The new page describes the river drawings, model, evaluation, plots and map in reading order. It uses native headings, a results jump and four captioned tables. The short summary and broader project description are unchanged.

## Files changed

- `src/pages/research/[slug]/poster.astro` and `src/components/content/PosterTable.astro`
- `src/components/content/WorkRow.astro`, `src/components/content/constants.ts` and `src/components/content/work.ts`
- `src/content.config.ts` and `src/content/work/poster-rivernets-analytics-day-2026.yaml`
- `e2e/content.ts`, `e2e/headers.spec.ts`, `e2e/seo.spec.ts`, `e2e/site.spec.ts`, `e2e/poster.spec.ts` and `tests/unit/content/poster.test.ts`
- `docs/builds/Issue97/attempt-1.md`

## How to verify

Run `npm run check && npm run lint && npm test -- --reporter=dot`. Start `npx astro dev --port 4497 --host 127.0.0.1 --ignore-lock`. Follow the reading link from `/garden/`, `/research/water-quality/` and `/cv/` to `/research/water-quality/poster/`. Compare the PDF using `curl -fsS http://127.0.0.1:4497/posters/rivernets-analytics-day-2026.pdf | cmp - public/posters/rivernets-analytics-day-2026.pdf`.

## Acceptance criteria (self-check)

- ✅ The three listings each linked to both versions. The PDF returned HTTP 200 and matched all 581,922 bytes. Work retained separate pointer targets for the title and reading link.
- ✅ The reading version covers four measures at 26 stations and eight works cited. Its model description includes all three loss terms. The page uses the advisor from the research entry and contains no personal contact links.
- ✅ The rendered tables matched all 55 chart points, four graph leads, five regional scores and station counts, and 40 ablation cells in the [poster and figure sources](https://github.com/andrewc156/rivernets/tree/a7948e15cfb347f2ceb5339ff085acfd3912c9a6). Chromium exposed row and column headers, explicit plus and minus words and “Not reported” for dashes.
- ✅ With scripts off, Chromium, Firefox and WebKit showed no page overflow on all four pages at 1280 and 375 pixels or at 320 pixels with doubled text. Wide tables scroll individually.
- ✅ Astro checked 182 files with no diagnostics. Lint and all 935 unit tests passed. The development server stopped.

## Needs Andrew

None.

## Requests to Control

None.

## Known limitations

The original PDF remains untagged. Production, keyboard, screen reader, axe and Lighthouse checks belong to the independent checker.
