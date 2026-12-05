# Build report — Issue #48 explorer source link — attempt 1

The Rising water Code section uses the existing `persistence-engine` repository entry for the engine link. Its label is “Persistence engine source,” and the regression test checks the engine and pipeline destinations separately.

## Files changed

- `src/pages/rising-water/index.astro`
- `e2e/explorer.spec.ts`

## How to verify

```sh
npm run build
npm run e2e -- e2e/explorer.spec.ts -g 'links to the persistence engine source and data pipeline directories'
git ls-tree -d origin/main src/lib/tda pipeline
```

## Acceptance self-check

- The engine link has a descriptive label and uses the URL for `src/lib/tda` on `main`. The template and repository tree agree.
- The Playwright regression has separate exact `href` assertions for the engine and pipeline directory links in the Code section.
- ESLint, Prettier and `git diff --check` passed. The production build and Playwright run are pending checker verification.
