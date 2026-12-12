# Build report — Work navigation — attempt 1

Garden history now moves focus to the active chip in the changed group when the previous target disappears. Linked titles stay underlined on touchscreens, and narrow rows let the date move below the description. Homepage citations link to the two named research areas, OwlPath and the portfolio source.

**Files changed**

- `src/components/content/garden-client.ts`
- `src/components/content/WorkRow.astro`
- `src/components/content/Citation.astro`
- `src/components/home/RecentWork.astro`
- `e2e/site.spec.ts`

**How to verify**

Run `npm run check`, `npm run lint` and `npm test`. All passed with zero Astro diagnostics and 920 unit tests. For the development checks, run `npx astro dev --port 4482`. The checker can run `npx playwright test e2e/site.spec.ts` against the production build.

**Acceptance criteria**

- ✅ #82. Chromium and WebKit restored focus to All areas after Back hid Show all work. Forward hid the paper and focused the water-quality chip. Back from OwlPath focused Papers. The paper kept focus when it survived Forward. Filter counts and history length matched the transitions.
- ✅ #89. With a coarse pointer in both themes, with and without JavaScript, all three linked projects had one link and underlined titles. Both informational entries had plain titles and no links. The paper retained its research cue after clearing the filter.
- ✅ #87. With JavaScript disabled in Chromium and WebKit, the four homepage citations linked to number theory, water quality, OwlPath and View source. The extra actions are scoped to Recent work. All work still opens the Garden.
- ✅ #81, row layout only. At doubled root text size, all Garden rows fit their containers at 320 and 375 px in both browsers.

**Needs Andrew** — None.

**Requests to Control** — The 320 px footer still extends to 354 px at doubled text size. Control has this for the separate #81 shell fix.

**Limitations** — Development checks used desktop browsers with emulated touch. Production and accessibility checks belong to the checker.
