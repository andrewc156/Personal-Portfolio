# Build report — Explorer controls (#83 and #85) — attempt 1

The mobile layout puts the playback form immediately below the map. Its controls keep the same keyboard sequence as on desktop, with filtering and display options below the readouts. The visible water level still updates during playback, and the slider supplies its text alternative in both units.

## Files changed

- `src/components/explorer/Explorer.astro`
- `e2e/explorer.spec.ts` (also targets the first numeric cell after the Show column moved in #84)

## How to verify

Run `npx astro dev --port 4403` and open `/rising-water/`. Scroll to the top of the map, scrub the level, play and pause, then focus the slider and press an arrow key. Check the readout and slider in Chromium’s Accessibility panel. The checker can run `npm run build` and `npx playwright test e2e/explorer.spec.ts e2e/explorer-accuracy.spec.ts e2e/select-controls.spec.ts`.

## Acceptance criteria

- ✅ Chromium and WebKit mobile emulation at 375 × 812 showed the whole 343 × 544 map and 44 px tall slider together. The slider ended at y 723 or earlier with the map at the viewport top.
- ✅ At 320 × 568 the map and slider fit within 560 px. Dragging from one quarter to three quarters of the track increased the level in both engines without changing scroll position at either size.
- ✅ The portrait map uses the original aspect calculation. The 1280 px layout retained both columns, and Play, Speed and Pacing remained aligned. At 200% root text, the playback controls and display options wrapped within the 320 and 375 px viewports.
- ✅ During playback Chromium reported the visible output as ignored because of `aria-hidden`. The displayed value changed from 1,137.4 m to 1,190.5 m. After pause and a right arrow, the slider’s `aria-valuetext` and visible value both read 1,214.1 m (3,983 ft).
- ✅ No client or motion logic changed. The no-script rule also hides the separated display options. The regression suite checks this, playback, the native accessibility tree, the summary, manual adjustment and both phone sizes.
- ✅ Prettier, ESLint and `git diff --check` passed for the changed source and test.

Needs Andrew and requests to Control are both empty.

## Known limitations

The dev checks used emulation and DOM inspection. Chromium’s DevTools protocol reported the raw range position for its slider value even with the complete `aria-valuetext` present. The test checks output exclusion in the native tree and both units in the DOM separately. Actual screen-reader speech was not measured.
