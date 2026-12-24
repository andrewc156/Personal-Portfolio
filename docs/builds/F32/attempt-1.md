# Build report — F32 RiverNets poster — attempt 1

## Summary

Work, the water-quality research page and the CV now link to the original Analytics Day PDF. The research page also offers a collapsed, keyboard-operated summary of the poster’s 26-station study. The broader research record and the PDF remain unchanged.

## Files changed

- `src/content/work/poster-rivernets-analytics-day-2026.yaml` and `src/content.config.ts` store the poster link and optional summary.
- `src/components/content/work.ts`, `Citation.astro` and `WorkRow.astro` identify PDF links.
- `src/pages/research/[slug].astro` renders the summary as native HTML.
- `e2e/site.spec.ts` and `tests/unit/content/poster.test.ts` cover poster access and fallback behavior.
- `docs/builds/F32/attempt-1.md` records this check.

## How to verify

Run `npm run check && npm run lint && npm test -- --reporter=dot`. Run `npx astro dev --port 4432 --host 127.0.0.1 --ignore-lock` and inspect `/garden/`, `/research/water-quality/` and `/cv/`. Compare the response with the original using `curl -fsS http://127.0.0.1:4432/posters/rivernets-analytics-day-2026.pdf | cmp - public/posters/rivernets-analytics-day-2026.pdf`.

## Acceptance criteria (self-check)

- ✅ The development server returned HTTP 200, `application/pdf` and the original 581,922 bytes without a redirect.
- ✅ Work showed “View PDF” and both citations showed “Poster (PDF)”. Each page linked to the local file once. The fractal poster kept its research link.
- ✅ Only the water-quality page contained the collapsed poster summary. Both paragraphs matched the content record. The source describes four measures at 26 stations.
- ✅ Astro checked 179 files without diagnostics. Lint and all 934 unit tests passed. The development server stopped.

## Needs Andrew

None.

## Requests to Control

None. Include the verified PDF you supplied when staging F32.

## Known limitations

The original PDF lacks accessibility tags. The HTML summary covers the question, evaluation and main results. The checker still needs to verify the production build, keyboard behavior and print layout.
