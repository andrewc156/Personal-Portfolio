# Build report — F31a Shared shell and illustrated masthead — attempt 1

## Summary

The homepage now leads with Andrew’s name and field of study over the river illustration. A sun and waves mark, four navigation links, serif headings and a quieter footer carry through the site. Existing terrain links open the new terrain page unless they target a section on home.

## Files changed

- `src/styles/{tokens,fonts,global}.css`, `src/layouts/BaseLayout.astro`, `public/favicon.svg`
- `src/components/site/{Header,Footer,Seo,TerrainArt}.astro`, `src/components/site/nav.ts`
- `src/pages/{index,404}.astro`, `scripts/og-image.mjs`
- `e2e/{shell,cls,headers,seo,home-reload,research-navigation}.spec.ts`
- `scripts/lighthouse-budgets.cjs`, `tests/unit/delivery/lighthouse-budgets.test.ts`
- `docs/builds/F31a/attempt-1.md`

## How to verify

Run `npm run check && npm run lint && npm test -- --reporter=dot`. For the development spot checks, run `npx astro dev --port 4431 --host 127.0.0.1 --ignore-lock`. In another terminal, run `node scripts/og-image.mjs --base http://127.0.0.1:4431 --out docs/builds/F31a/terrain-card-test.png`.

## Acceptance criteria (self-check)

- ✅ The 896px layout uses self-hosted Source Serif 4 and IBM Plex. Light and dark themes retain the existing theme bootstrap and focus behavior.
- ✅ Chromium and WebKit showed no navigation overflow from 320 to 1280px at six text scales through 200%. Research reaches Overview and the first topic by keyboard. Back restores the skip link as the next tab stop.
- ✅ The masthead uses live text and responsive local images. Both lines fit without scripts and reflow at double text size. All six existing section components remain in order.
- ✅ Only generated terrain has art settings. With the drawer open at 1184–1800px, the footer and main area end at the drawer edge. The 404 and no-script terrain fallback share a static accessible landscape.
- ✅ A saved seed and repeated query parameters survived Back and Forward in both browsers. Home section fragments remain on home, including encoded Mission.
- ✅ Development font-delay probes on five pages measured CLS below 0.00035 with a stable 52px navigation row. SEO, header and CLS coverage includes generated terrain.
- ✅ The card generator wrote a 1200×630 test image from the terrain route and preserved the published card.
- ✅ A regression test reproduced the incorrect terrain performance exception. All 13 budget tests now pass. Only the Colorado path receives the 80 floor, including with a query or fragment. Generated terrain requires 90.
- ✅ Astro checked 178 files with zero diagnostics. Lint passed. All 932 unit tests passed across 36 files.

## Needs Andrew

None.

## Requests to Control

None. The development server on port 4431 has stopped.

## Known limitations

With scripts disabled, saved terrain URLs stay on the readable homepage. The independent checker still needs to verify the production build, end-to-end tests, accessibility, Lighthouse scores, headers and links.
