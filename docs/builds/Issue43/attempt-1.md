# Build report — Issue #43 calendar dates and range ordering — attempt 1

Work entries validate Gregorian days with Zod's ISO date schema. When Astro converts a bare YAML date into a JavaScript Date, the work loader reads the original endpoint so validation can detect calendar rollover. Work entries, research positions and CV jobs compare endpoints at their shared precision.

## Files changed

- `src/content.config.ts`
- `src/components/content/cv.ts`
- `src/components/content/dates.ts`
- `tests/unit/content/date-schema.test.ts`
- `docs/builds/Issue43/attempt-1.md`

## Verification

- `npm run check` passed with zero diagnostics. `npm run lint` passed.
- `npx vitest run tests/unit/content/date-schema.test.ts` exercises the schemas and runs Astro collection sync with bare YAML dates in an isolated root.
- One concurrent full-suite run timed out in the unrelated 602-grid TDA property test. A full rerun with `npm test -- --maxWorkers=2` passed all 945 tests in 39 files.

## Acceptance criteria

- ✅ Invalid leap days and short-month overflow fail on both work endpoints. Astro rejects bare `2026-02-29` and accepts bare `2028-02-29`.
- ✅ Two exact dates compare by day. Overlapping month/day ranges in either direction pass, and a later starting month fails.
- ✅ Research and CV positions reject reversed month ranges and accept equal months and open ends.

Needs Andrew and requests to Control are empty. The changes require no content edits or dependencies.
