# Build report — Issue #51 Garden research-area links — attempt 1

## Summary

Garden rows that lead to a research area include visible “View research area” text inside the anchor. The text forms part of the accessible link name alongside the work title. The destination helper still selects a work resource first, then the first tagged research area.

## Files changed

- `src/components/content/work.ts` returns the link URL and destination kind together.
- `src/components/content/WorkRow.astro` renders the destination cue for research-area links.
- `e2e/site.spec.ts` checks each published row's destination and follows the RiverNets path from Home to the filtered Garden and back by pressing Enter on the poster link.

## How to verify

```sh
npm run check
npm run lint
npm run test
npm run build
npm run e2e -- e2e/site.spec.ts --project chromium -g 'only Garden rows|RiverNets poster identifies'
```

## Acceptance criteria

- ✅ The research-area cue is visible within the row and contributes to its accessible link name through the anchor's text.
- ✅ Resource links use the same URL selection order. Rows with no resource and no research tag render as plain text.
- ✅ Astro check passed with zero diagnostics. Lint and all 927 unit tests passed.

## Needs Andrew

None.

## Requests to Control

None.

## Known limitations

The candidate build and browser checks are pending independent verification by the checker.
