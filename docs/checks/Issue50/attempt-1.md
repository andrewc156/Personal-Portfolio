# Check report — Issue #50 cross-tab theme adoption — attempt 1
Verdict: PASS_WITH_NOTES
Gates: check ✅ (0/0/0) · lint ✅ (eslint + prettier) · unit ✅ (915 / 37 files) · pytest n/a (no pipeline change) · build ✅ · e2e ✅ (308 passed, 10 skipped, chromium + webkit projects) · axe ✅ (in the e2e suite) · lighthouse n/a (only shell JS changed, by about 40 lines; not run) · links n/a · visual ✅ (canvas screenshots below, all opened) · content n/a · tda n/a · data n/a

Scope: uncommitted diff in worktree `/Users/andrewchincea/portfolio-issue-50` (branch fix/issue-50-cross-tab-theme, base 1e2feaa): `src/components/site/theme.ts` (+53/−2), `e2e/shell.spec.ts` (+58). No source files were edited. theme.ts was swapped out for the mutation runs, then restored and checked byte-for-byte with `cmp`.

## Acceptance criteria (issue #50)
1. **Another visible document adopts the current preference (attribute + button).**
   - `node docs/checks/tools/issue50-probe.mjs chromium`: 16/16 checks pass. With /garden/ and /cv/ open, a toggle in /cv/ flips /garden/ to `data-theme=dark` with `aria-pressed=true`, and the body background changes from rgb(247,244,238) to rgb(17,19,21).
   - `localStorage.clear()` (key null) and an invalid value (`banana`) both return the tab to following the OS. A write to an unrelated key changes nothing.
   - The same probe in WebKit: 16/16 pass.
2. **A restored document adopts it.**
   - New e2e test (synthetic `pageshow` with `persisted`) passes in Chromium and WebKit.
   - In the probe, a `visibilitychange` after a same-document write adopts the stored value.
   - A real Back navigation after another tab changed the preference shows dark. In headless Playwright the page reloaded instead of coming from the bfcache (`persisted` was never observed), so a real bfcache restore is covered only by the synthetic event.
3. **Canvas theme follows.**
   - Rising-water hero on `/`: the strip's luminance went from 90 to 151 (a fresh dark load gives 141), and the map redrew. In WebKit: 85 to 147 (fresh 153).
   - Explorer on `/rising-water/`: strip 106 to 143 and map 97 to 166. Both match a fresh dark load exactly, in Chromium and WebKit.
   - Hero modes dye, pond, rivers and collatz each redrew after a cross-tab flip (`issue50-extra.mjs`; map luminance 202→72, 59→198, 203→44, 12→233).
   - Screenshots: `docs/checks/Issue50/attempt-1/{chromium,webkit}-{home,rising-water}-strip-{before,after}.png`, `*-after-crosstab-dark.png`, `chromium-hero-*-after-*.png`. I opened every one. All are fully re-themed, with nothing blank, frozen or clipped. Collatz under reduced motion shows a single short stroke on the light surface; it is mid-sequence and drawn in the correct light colours.
4. **OS-following mode still works.**
   - With OS dark: no attribute and `pressed=true` by default.
   - Another tab choosing light gives `light`; removing the key returns the tab to the OS (no attribute, `pressed=true`).
   - A later OS change to light is still followed (`pressed=false`). Chromium and WebKit pass.
5. **Blocked storage still works.**
   - With `getItem` and `setItem` both throwing: the page follows the OS on load and the toggle gives dark.
   - Synthetic `pageshow`, `visibilitychange` and `storage` events leave dark and `pressed=true` in place, with no page errors.
   - The new e2e test with only `setItem` throwing passes.
6. **No transitions on adopt (F28).** `issue50-f28.mjs` with motion allowed: 0 `transitionrun` events after a cross-tab adopt. As a control, flipping `data-theme` directly without the guard gives 45.

## Proof that the tests catch the bug
- With origin/main's `theme.ts` (rebuilt), both "an open tab adopts…" and "…back/forward cache…" fail on the `toHaveAttribute` check. "a choice that cannot be stored…" passes there, as expected, because the old code never re-checks.
- Mutant: drop the `unpersisted` guard (`const stored = storedTheme();`). The "cannot be stored" test then fails and the other two pass. So each new test guards a distinct part of the fix.
- With the fix: all 13 `-g theme` tests in shell.spec pass in Chromium and in WebKit (`docs/checks/tools/issue50-webkit.config.mjs`; the repo config runs shell.spec in Chromium only).

## Code review
- The logic is correct. `adoptStoredTheme` writes only when the stored value differs from the shown one, so the MutationObservers fire only on a real change. It uses `withoutTransitions` and always calls `sync()`.
- Its fallback for an invalid or absent value matches the inline boot script in BaseLayout (follow the OS).
- On init, `sync()` was replaced by `adoptStoredTheme()`. This is equivalent on a normal load, because the boot script has already applied the same value.
- Storage events with key `theme` or `null` are handled. `pageshow` is handled only when `persisted` is set, and `visibilitychange` only on `visible`.

## Blocking fixes
None.

## Notes (non-blocking)
1. `src/components/site/theme.ts:40`: once `setItem` fails in a document, `unpersisted` stays true until a later `setItem` succeeds. Until then, that tab ignores every cross-tab change, even if storage becomes writable and another tab writes a new preference. This matches the intended design ("re-checks don't undo the in-tab choice") and is an edge case (quota or blocked writes). I mention it only so the trade-off is on record.
2. `src/components/site/theme.ts:3`: the header comment line is long, at about 140 characters. Prettier accepts it.
3. I could not test Firefox here. Playwright's firefox-1572 (Nightly 159) exits with "Could not find profile folder" at launch, both inside and outside the sandbox and with HOME or TMPDIR redirected. This is an environment issue, not the change. Coverage is Chromium plus desktop WebKit.
4. A real bfcache restore never happened in headless Chromium or WebKit (see criterion 2). The `pageshow` handler is covered only by the synthetic event.

## Artifacts
- Tools: `docs/checks/tools/issue50-probe.mjs`, `issue50-extra.mjs`, `issue50-f28.mjs`, `issue50-webkit.config.mjs`
- Screenshots: `docs/checks/Issue50/attempt-1/*.png` (16 files)
- Commands: `npm run check`, `npm run lint`, `npm test`, `npm run build`, `npx playwright test e2e/shell.spec.ts --project=chromium -g theme`, `npx playwright test` (full; 308 passed, 10 skipped, 4.2 min), and the probe scripts above against `npm run preview -- --port 4321`.
