# Build report — Issue #41 hero seed preservation — attempt 1

The hero keeps the selected seed while an optional animation loads. Its Play, New terrain and seed controls become available when the selected controller is ready. The animation selector stays available so a visitor can switch back to Rising water during the download.

## Files changed

- `src/components/hero/hero-client.ts` retains the seed across controller lifetimes and synchronizes control availability with activation.
- `src/styles/global.css` limits the pre-hydration opacity override to the initial render. Control owns this change.
- `e2e/hero.spec.ts` holds the first mode import open, then either completes it after switching back or fails the request. Both cases check the restored seed, URL, barcode rows and controls.

## How to verify

```sh
npm run build
npm run e2e -- --project=chromium e2e/hero.spec.ts -g 'edited seed survives'
```

## Acceptance self-check

- ✅ An independent Chromium probe on the dev server started at 42, edited the seed to 99 and delayed Dye. Switching back to Rising retained 99 in the field, URL and controller even after the abandoned import resolved.
- ✅ Aborting the delayed request restored Rising at 99. Allowing it to finish normally started Dye at 99. Opening Dye directly from its URL started at 42.
- ✅ Both pairs of Play and New terrain buttons were disabled while pending, and the toolbar's Play opacity was 0.6. All four buttons were enabled after activation.
- ✅ All 285 visualization unit tests passed. ESLint and Prettier passed for the changed TypeScript files.

**Needs Andrew** — None.
**Requests to Control** — Run the production regressions through the checker.
**Known limitations** — Builder browser probes used Chromium with reduced motion on the Astro dev server.
