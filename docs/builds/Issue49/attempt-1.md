# Build report — Issue #49 Garden filter history — attempt 1

## Summary

The Garden click handler adds a browser history entry only when the selected type or research area changes. Repeatedly activating the selected chip keeps the current entry and follows the existing focus behavior. A Playwright regression follows the Water quality research link to the Garden and checks the history length and navigation in both directions.

## Files changed

- `src/components/content/garden-client.ts`
- `e2e/site.spec.ts`
- `docs/builds/Issue49/attempt-1.md`

## How to verify

- `npm run check` passed with zero diagnostics in 178 files.
- `npm run lint` passed.
- `npm test` passed all 927 tests across 38 files.
- `npm run build` followed by `npm run e2e -- e2e/site.spec.ts --grep 'Garden history records only changes to the selected filters'` exercises the regression.

## Acceptance criteria

- Activating the selected facet leaves the history length unchanged. The handler compares the proposed type and area with the current selections before writing history. The regression checks two consecutive activations.
- A new combination adds exactly one entry. The changed-state branch pushes once. The regression adds a type to the selected area and checks that one Back returns to the area-only filter.
- Back returns directly to the research detail after reselecting the active facet. Forward restores the filter. The regression checks the originating URL and the restored active chip.

## Needs Andrew

None.

## Requests to Control

None.

## Known limitations

The browser regression awaits the checker run.
