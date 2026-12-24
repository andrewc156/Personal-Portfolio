# Build report — F31c Rising water pages — attempt 1

## Summary

Generated terrain now has a dedicated page at `/rising-water/terrain/`. Both landscapes share a title and keyboard-accessible navigation. The Colorado explorer puts playback next to the map on desktop and immediately below it on phones. The calculations and data files are unchanged.

## Files changed

- `src/pages/rising-water/{index.astro,terrain/index.astro}`
- `src/components/hero/{Hero.astro,hero-client.ts}`
- `src/components/explorer/{WaterHeader,Explorer,AboutData,LakesTable}.astro`
- `src/lib/viz/{common/palettes,hero/controller,explorer/controller}.ts` for theme colors only
- `e2e/{hero,explorer,settings-drawer,settings-focus,select-controls}.spec.ts`
- `docs/builds/F31c/attempt-1.md`

## How to verify

Run `npm run check` and `npx vitest run tests/unit/viz`. For manual checks, run `npx astro dev --port 4433` and visit both landscapes, then open `/?mode=pond&seed=42&from=shared#hero-title` and use Back.

## Acceptance criteria (self-check)

- ✅ Astro reported zero diagnostics. Scoped ESLint, formatting and diff checks passed. All 253 visualization tests passed.
- ✅ Chromium and WebKit preserved seed, query and history through the legacy redirect and Research navigation. Both landscape links worked by keyboard with and without JavaScript.
- ✅ At 320–1280 pixels the pages fit the viewport. With 200% text at 320 pixels the swatches fit the 256-pixel column. At 1280 pixels the ranked table fits with the basin mask enabled.
- ✅ The live Colorado barcode matched all 600 reference bars. Show focused the correct map. The level slider and its accessible value agreed. All priority place labels appeared in the desktop and phone checks.
- ✅ The terrain showed seven lakes on the first frame for desktop seed 42 and five for phone seed 25. Both browsers stopped rendering offscreen, resumed on return and kept the same layout before and after initialization.
- ✅ Chromium dev axe checks found zero serious or critical violations on both landscapes and in Settings at 1280 pixels in light mode and 375 pixels in dark mode.

## Needs Andrew

None.

## Requests to Control

None. The shared content width works for both views. Port 4433 is released.

## Known limitations

Production build, full browser suites and Lighthouse remain with the checker. A rapid WebKit navigation interrupted an Astro development toolbar import. The destination and history checks passed. The ranked table scrolls horizontally on narrow screens.
