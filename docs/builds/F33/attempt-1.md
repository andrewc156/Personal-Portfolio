# Build report — F33 Shared link preview — attempt 1

## Summary

The shared preview now shows Andrew Chincea and “Mathematics × Data Science” above the homepage river sunset. Open Graph and Twitter use the same versioned image URL and alt text. The homepage and source artwork are unchanged.

## Files changed

- `scripts/og-image.mjs` and `public/og/social-card.png` generate and store the offline card.
- `src/components/site/Seo.astro` and `e2e/seo.spec.ts` advertise and test the card.
- Control added one line each to `package.json` and `package-lock.json` to declare the existing Sharp version as a development dependency.
- `docs/builds/F33/attempt-1.md` records the results.

## How to verify

```sh
node scripts/og-image.mjs --out docs/builds/F33/repeat.png
cmp public/og/social-card.png docs/builds/F33/repeat.png
rm docs/builds/F33/repeat.png
npm run check && npm run lint && npm run test
```

The checker can run `npm run build && npm run e2e -- e2e/seo.spec.ts`.

## Acceptance criteria (self-check)

- ✅ The 1200×630 PNG is 284,139 bytes (277.5 KiB). Offline Playwright renders the local artwork and fonts with the homepage color tokens. A second render matched byte for byte.
- ✅ Both lines, the sun and the winding reflection remained visible in a 380px-wide preview and a 195px square crop.
- ✅ Both metadata sets share `/og/social-card.png?v=river` through `withBase` and `Astro.site`. The unversioned file remains in place.
- ✅ The SEO tests check alt text, URLs, MIME type, dimensions, identical responses and the sunset palette. A local pixel count found 77.3% navy and 3.0% orange in the new PNG and neither in the old chart.
- ✅ Astro checked 182 files without diagnostics. Lint and all 935 unit tests passed.

## Needs Andrew

None.

## Requests to Control

None.

## Known limitations

The checker still needs to verify the built pages and image responses. Sharing services may retain a cached preview until they fetch the page again.
