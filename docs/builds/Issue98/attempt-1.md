# Build report — Issue98 Terrain links without JavaScript — attempt 1

## Summary

The homepage now offers a direct link below the masthead to the Rising water terrain illustration when scripts are off. The link and existing redirect share one destination through `withBase`. The header and redirect conditions are unchanged.

## Files changed

- `src/pages/index.astro`
- `e2e/home-reload.spec.ts`
- `docs/builds/Issue98/attempt-1.md`

## How to verify

Run `npm run check && npm run lint && npm test -- --reporter=dot`. The checker can run `npm run build && npm run e2e -- e2e/home-reload.spec.ts`.

## Acceptance criteria (self-check)

- ✅ With `BASE_PATH=/Personal-Portfolio/ npx astro dev --port 4498 --host 127.0.0.1 --ignore-lock`, both ordinary and shared URLs returned one direct link with the correct prefix. The destination returned the still and JavaScript notice.
- ✅ The first link in main has a 44px minimum target height at default text size. The existing `.js` class hides it on scripted visits.
- ✅ Added keyboard, illustration and Back checks at 375 and 1280px, a direct Research fragment check, and scripted coverage for ordinary visits, repeated encoded values, optional `#hero-title` and history.
- ✅ Astro reported zero diagnostics across 179 files. Lint, all 934 unit tests and `git diff --check` passed.

## Needs Andrew

None.

## Requests to Control

None.

## Known limitations

All visitors without scripts see the same link and unseeded illustration. Browser verification is pending the independent checker.
