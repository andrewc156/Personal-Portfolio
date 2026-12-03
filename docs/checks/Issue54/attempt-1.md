# Check report — Issue #54 Lighthouse budgets in hosted CI — attempt 1

**Verdict: PASS_WITH_NOTES**

Branch `fix/issue-54-lighthouse-budgets`, uncommitted tree based on `1e2feaa`. Scope: `scripts/lighthouse-budgets.cjs` (new), `lighthouserc.cjs`, `tests/unit/delivery/lighthouse-budgets.test.ts` (new), `docs/DECISIONS.md` (#95 and the note on #9), `README.md`. AGENTS.md, docs/STATUS.md and the untracked F19/F28/Issue16/Issue17 artifacts are out of scope and were not reviewed.

## Acceptance criteria

| # | Criterion | Result | Evidence |
|---|---|---|---|
| 1 | Lighthouse runs on the public route set | PASS | `resolveRoutes` walks `dist/` and found all 10 HTML pages: `/`, `/404.html`, `/about/`, `/cv/`, `/garden/`, `/research/`, the three `/research/*/` pages and `/rising-water/`. The full run measured 10 URLs with 30 runs. |
| 2 | Per-route performance floor plus the common §7 budgets, all enforced | PASS | I replayed the real config over the real LHRs with `includePassedAssertions`. Every route got exactly one `categories:performance` assertion: `>=0.9` on 9 routes and `>=0.8` on `/rising-water/`. Every route also got a11y, best practices and SEO `>=0.95`, CLS `<=0.05`, `script.size <=122880` and `third-party.count <=0`. `/rising-water/` additionally got `total.size <=3145728`. All are at `error` level. |
| 3 | Documented noise rule | PASS | `RUNS = 3`. Every assertion has `aggregationMethod: 'median'`. In `@lhci/utils/src/assertions.js:86-92`, `median` sorts the values and takes the middle one. The rule is documented in DECISIONS #95 and in the module header. The matrix entries carry no top-level `aggregationMethod`, so `{aggregationMethod, ...assertionOptions}` (line 503) takes the per-assertion `median`. |
| 4 | Explorer below 80 or an ordinary route below 90 fails the check | PASS | Real pipeline, non-zero exit in all three negative runs (below). |

## Hard gates

| Gate | Result |
|---|---|
| `npx vitest run tests/unit/delivery/lighthouse-budgets.test.ts` | 12/12 passed |
| `npm test` (full) | 38 files, 927 tests passed |
| `npm run lint` | exit 0. Neither `.cjs` file is in the Prettier glob, so I ran `prettier --check` and `eslint` on both files directly. Both are clean. |
| `npm run check` | 180 files, 0 errors, 0 warnings, 0 hints |
| `npm run build` | exit 0, 10 pages |
| `npm run lhci` (full set, no `LHCI_URLS` in env) | **exit 0**, `assertion-results.json` = `[]`, wall clock **320 s** |

## Full Lighthouse run (median of 3, mobile, LH 13.6.0, LHCI 0.16.1)

I computed these with my own tool (`docs/checks/tools/issue54-summary.mjs`), which reads the raw LHRs.

| Route | Perf runs | Perf | A11y | BP | SEO | CLS | Script KB (transfer) | Script KB (raw) | Total KB | 3rd-party | Off-origin reqs |
|---|---|---|---|---|---|---|---|---|---|---|---|
| / | 100,100,100 | 100 | 100 | 100 | 100 | 0 | 23.8 | 57.3 | 127.7 | 0 | 0 |
| /404.html | 100,100,100 | 100 | 100 | 100 | 100 | 0 | 4.1 | 8.2 | 74.4 | 0 | 0 |
| /about/ | 100,100,100 | 100 | 100 | 100 | 100 | 0 | 4.1 | 8.2 | 74.6 | 0 | 0 |
| /cv/ | 100,100,100 | 100 | 100 | 100 | 100 | 0 | 4.1 | 8.2 | 102.8 | 0 | 0 |
| /garden/ | 100,100,100 | 100 | 100 | 100 | 100 | 0 | 4.1 | 8.2 | 102.2 | 0 | 0 |
| /research/ | 100,100,100 | 100 | 100 | 100 | 100 | 0 | 4.1 | 8.2 | 99.8 | 0 | 0 |
| /research/number-theory/ | 100,100,100 | 100 | 100 | 100 | 100 | 0 | 4.1 | 8.2 | 99.9 | 0 | 0 |
| /research/spectral-fractals/ | 100,100,100 | 100 | 100 | 100 | 100 | 0 | 4.1 | 8.2 | 99.7 | 0 | 0 |
| /research/water-quality/ | 100,100,100 | 100 | 100 | 100 | 100 | 0 | 4.1 | 8.2 | 100.5 | 0 | 0 |
| /rising-water/ | 96,96,96 | 96 | 100 | 100 | 100 | 0 | 25.9 | 66.0 | 760.4 | 0 | 0 |

The off-origin column is my own check: every request whose origin differs from the page origin. It agrees with Lighthouse's `third-party` count.

## Diff review (question 1)

- **One floor per route.** The matrix patterns are `.*`, `/rising-water/`, `^(?!.*/rising-water/)` and `/rising-water/`. The floor pattern and the default pattern are exact complements. LHCI matches `new RegExp(pattern).test(finalUrl)` (`assertions.js:316-318`). The real-LHR replay showed one performance assertion on each of the 10 routes.
- **Median aggregation is really applied.** See criterion 3. Negative run C below reports the median, not the best run: all values 0.68, 0.88, 0.79 gave `found: 0.79`. The default `optimistic` method would have taken 0.88.
- **`resource-summary:script:size` measures gzip transfer.** LHCI's `FallbackServer` calls `this._app.use(compression())` (`@lhci/cli/src/collect/fallback-server.js`). In the LHRs every Script request has transferSize < resourceSize. On `/` that is 23.8 KB transferred against 57.3 KB raw, and the explorer's main chunk is 19.4 KB against 53.6 KB. Data fetches (`meta.json`, `barcode.json`, `grid.f32`) are typed Fetch, so they don't count as script, which matches §7's "not counting data". No `.js` was loaded under any other resource type (no Worker scripts).
- **The 3 MB cap for `/rising-water/` is right.** Spec §6.4 and §10 F6 item 6 say "≤ 3 MB of data transferred". The builder caps total transfer, which includes HTML, fonts and JS, so the check is stricter than data alone. The measured median was 778,658 B. The whole `dist/data/colorado/` folder is 884 KB raw, so even lazily loaded files can't come near the cap.
- **CI picks it up without changes (question 5).** `verify` is `… && npm run build && npm run e2e && npm run links && npm run lhci`, and `.github/workflows/ci.yml` runs `npm run verify`. A grep for `LHCI` in `.github/` and `package.json` finds only the `lhci` script, so `LHCI_URLS` is never set in CI. `dist/` exists by the time `lhci` runs because `build` comes first in `verify`. Playwright Chromium is installed in CI, which `chromePath` relies on.

## Negative proofs on the real pipeline (question 4)

All three ran the real `lighthouserc.cjs` and `scripts/lighthouse-budgets.cjs` through `npx lhci autorun` (the same command `npm run lhci` wraps). I used scratch configs in `docs/checks/tools/`, and no repo file was modified.

- **A. Tightened explorer floor.** `issue54-neg-floor.lighthouserc.cjs` sets the exported `PERFORMANCE_FLOORS[0].minScore = 0.97` before it requires the real config. Command: `LHCI_URLS=/rising-water/`. Result: `categories.performance failure … expected >=0.97 found 0.96`, **exit 1**.
- **B. Real budgets with a genuinely slow explorer.** `issue54-neg-cpu.lighthouserc.cjs` leaves the budgets untouched and only sets `cpuSlowdownMultiplier: 25`. Command: `LHCI_URLS=/,/research/,/rising-water/`. Result: `/rising-water/` failed with `expected >=0.8 found 0.77 (all values 0.74, 0.77, 0.78)`, **exit 1**. `/` (95) and `/research/` (100) passed.
- **C. Real budgets with an ordinary route below 90.** Same config with `cpuSlowdownMultiplier: 60` and `LHCI_URLS=/`. Result: `expected >=0.9 found 0.79 (all values 0.68, 0.88, 0.79)`, **exit 1**. A score of 0.79 on `/` fails because the route's 90 floor applies there, not the explorer's 80. The old config would only have warned.

Afterwards I restored `.lighthouseci/` (gitignored) to the full-run reports. `git status` outside `docs/checks/` is identical to the start of the session.

## Timing (CI budget)

Locally the full run took 320 s for 10 routes × 3 runs, about 10.7 s per run, on an Apple-silicon Mac. A GitHub `ubuntu-latest` runner is typically 1.5–2.5× slower, which puts it at roughly 8–13 min. Adding the ~8 min for the rest of `verify` gives an estimated 16–21 min against the 45-minute job timeout. That's comfortable headroom, but cost grows linearly at 3 runs per new page.

## Notes (non-blocking)

1. `scripts/lighthouse-budgets.cjs:31`: CLS uses `maxNumericValue: 0.05`, and LHCI's operator is `<=`. Spec §7 says "CLS < 0.05", so a median of exactly 0.05 would pass when the spec says it shouldn't. DECISIONS #95 also says "CLS ≤ 0.05". This was carried over from the old config and has no practical effect, since every page measured 0. Optional fix: use something like `0.0499`, or record the ≤ reading in DECISIONS. To reproduce, feed the test helper three runs with `cls: 0.05`: `failures('/', …)` returns `[]`.
2. `scripts/lighthouse-budgets.cjs:44` (and `:33`): `KB = 1024`, so "3 MB" is enforced as 3 MiB (3,145,728 B, 4.9% looser than 3,000,000) and "120 KB" as 122,880 B. Both readings are defensible and the actual values are far below them. Mentioning the binary units in DECISIONS #95 would remove the ambiguity.
3. The `lint` Prettier glob (`scripts/**/*.{mjs,ts}`) doesn't cover `.cjs`, so formatting of the new module isn't gated. It is formatted today, as I checked manually. That glob is a Control-owned config, so this is optional.
4. CI scores will be noisier and lower than these local ones (explorer at 96 locally). Median-of-3 is the documented guard. If hosted runners produce spurious explorer failures, that is real signal against §7 and should not be a reason to loosen the floor.

## Tools written

- `/Users/andrewchincea/personalPortfolio/docs/checks/tools/issue54-summary.mjs`: an independent per-route median table from raw LHRs, including an off-origin request count.
- `/Users/andrewchincea/personalPortfolio/docs/checks/tools/issue54-assert-count.cjs`: replays the real config's assertions over real LHRs with passed assertions included.
- `/Users/andrewchincea/personalPortfolio/docs/checks/tools/issue54-neg-floor.lighthouserc.cjs` and `/Users/andrewchincea/personalPortfolio/docs/checks/tools/issue54-neg-cpu.lighthouserc.cjs`: scratch configs for the negative proofs.

No screenshots: this change has no visual surface.
