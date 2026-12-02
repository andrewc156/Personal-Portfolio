# Check report — F30 checkpoint 2, basic reveals — attempt 2

Verdict: **FAIL**

The candidate is the worktree `feature/scroll-motion-basic-reveals` with uncommitted changes, compared against baseline `84eb04e` (origin/main). The baseline was built from `git archive` in a scratch folder.

The page changes themselves pass every behavioural check. The verdict is FAIL because the full browser suite has three failures, all caused by this change. Each one reproduces on two runs, and all three pass on the baseline. The cause is that two existing e2e helpers wait for every `document.getAnimations()` to finish. Scroll-driven reveal animations on a `ViewTimeline` stay `running` until the target is scrolled through its entry range, so on pages with offscreen targets the wait never resolves and the test times out at 30 s.

Gates: check ✅ (0 diagnostics) · lint ✅ · unit ✅ (915) · pytest ✅ (598 passed, 8 skipped; ruff ✅) · build ✅ · e2e ❌ (277 passed, 3 failed, 10 skipped; new spec 6/6 ✅) · axe ✅ (own run, 0 serious or critical issues on 10 routes plus a mid-entry state, light and dark) · lighthouse ✅ (mobile: Home and three research pages scored 100/100/100/100 with CLS 0) · links ✅ (30 internal) · visual ✅ · content ✅ · tda n/a · data n/a

## Acceptance criteria (plan checkpoint 2 row and effects table)

- **Only the planned targets are marked.** ✅ The built HTML has `data-scroll-reveal` only on these elements:
  - Home: `#mission-title` and `p.mission` (rise and fade), and `#open-science-title` and its intro `<p>` (`rise`).
  - Research detail pages: `#topic-methods`, `#topic-results` (water-quality only) and `#topic-work` (`rise`).

  About, CV, Garden, Research index, Rising water and 404 have none. After stripping the attribute, all four changed HTML files are byte-identical to the baseline. The other six HTML files and `_headers` (CSP hashes) are identical, so no CSS or JS changed. Evidence: `attempt-2/probe-run2.log` §10.
- **Repository links and other sections stay steady.** ✅ The `[data-repos]` subtree has 0 animations, and no transformed or faded ancestor at mid-entry, in Chromium and WebKit at 1280 and 375. Evidence: `probe-run2.log` §3.
- **Entry motion stays within the planned settings.** ✅ At 6 px into view, the rise is 3.9–4.4 px (8 px max on desktop, 4 px max on mobile). Mission opacity stays ≥ 0.96, and `rise` targets stay at 1. Every target is at rest 60 px into view and when centred. `offsetTop` is unchanged during entry. Checked in Chromium and WebKit at 1280×800 and 375×812 (`probe-run2.log` §3).
- **Contrast during the fade.** ✅ The worst case at opacity 0.96 is 14.18:1 in light and 13.68:1 in dark, against 15.68 and 14.81 at rest (`probe-run2.log` §4). axe is clean at a mid-entry Mission state (`attempt-2/axe.log`).
- **Anchors.** ✅ `/#mission` and `/#open-science` show their targets at rest, with section tops of 16 px and 192 px. `/research/water-quality/#topic-results` and `#topic-work` are also at rest. Both pass natively and on the fallback, in Chromium and WebKit (`probe-run2.log` §6).
- **Back/Forward.** ✅ Going from Home scrolled to Open science, to a topic page, then Back restored scroll exactly (2005 → 2005) with targets at rest and no fallback marker. Forward and Back through hash history also left targets at rest. Passed natively in Chromium and WebKit, and on the simulated fallback in Chromium.
- **Keyboard focus.** ✅ The targets contain no focusable elements. Tabbing 75–78 stops through Home and water-quality at 1280 and 375 found no focused element inside a moving target. Results match the baseline exactly; the only "not visible" stop on both builds is the skip link after the Tab cycle wraps (`focus-cand.log`, `focus-base.log`).
- **Reduced motion.** ✅ All 7 targets are static with 0 animations at entry, in Chromium and WebKit (`probe-run2.log` §9).
- **Observer fallback.** ✅ Simulated by forcing `CSS.supports` and rewriting the `@supports` blocks, as in attempt 1, at 1280 and 375:
  - Targets are static before entry.
  - `#topic-work` animates once on entry, settles, clears `data-scroll-revealing`, and does not replay.
  - The Mission paragraph fades and rises, then settles.
  - After reloading mid-page, visible targets stay static (`probe-run2.log` §7).
- **Disabled or delayed JS.** ✅
  - With JS delayed 2 s and the page scrolled to Open science before init, the targets stay at rest before and after init, both natively and on the fallback.
  - With JS off, every target is visible, and the fallback shows them static at entry (§8, §9).
- **No layout shift or geometry change.** ✅ Per-element `offsetWidth/Height/Top/Left` and document size match the baseline on 9 routes × 3 viewports × 2 schemes (108 comparisons). The one difference flagged by bounding rect is `#topic-methods` at 768×1024. Its layout offset is identical, but the element sits 6 px above the fold on load, so it carries a 2 px entry transform (`geomdiff-water-768.log`). This is the intended entry state and not a layout change. Lighthouse CLS is 0.
- **Visual.** ✅ I opened all 12 candidate/baseline pairs plus 2 mid-entry frames (`attempt-2/sheets/*.png`, `cand-home-mission-entry-1280-*.png`). They show no visible difference. Pixel differences are anti-aliasing only: 0–19 pixels above a delta of 16.

## Blocking fixes

1. **`e2e/site.spec.ts:90-93` (`expectNoSeriousAxe`)**
   - Expected: the axe tests pass, as on the baseline.
   - Actual: `axe: 0 serious/critical on F2 pages (light)` and `(dark)` (site.spec.ts:803) time out after 30 s. The helper awaits `a.finished` for every document animation, including the four `scroll-reveal` ViewTimeline animations on `/`, which stay `running` and never finish while the targets are offscreen.
   - Fix: wait only for animations on a `DocumentTimeline`, for example `document.getAnimations().filter((a) => a.timeline instanceof DocumentTimeline)`.
   - Reproduce: `npx playwright test e2e/site.spec.ts:803 --project=chromium`. It fails on the candidate and passes on `84eb04e`.
2. **`e2e/shell.spec.ts:47-56` (`animationsSettled`, called with `'body'` at shell.spec.ts:785)**
   - Expected: `modal sheet dims the page; the wide drawer does not (F28)` passes.
   - Actual: it times out because `body`'s subtree contains the reveal animations.
   - Fix: apply the same `DocumentTimeline` filter.
   - Reproduce: `npx playwright test e2e/shell.spec.ts:777 --project=chromium`. It fails on the candidate and passes on the baseline.

The builder ran only the new spec; the full suite should be run before the next handoff.

## Notes (non-blocking)

- The known `e2e/settings-drawer.spec.ts:78` Chromium failure from attempt 1 did not recur. It passed on both the candidate and the baseline (`84eb04e`).
- Other helpers wait on every animation too: `e2e/explorer.spec.ts:76`, `e2e/hero.spec.ts:100` and `e2e/shell.spec.ts:1182`. They pass today but will hit the same hang if checkpoint 3 adds targets to the pages they wait on. Applying the same filter now would prevent that.
- The new spec runs on Chromium only. I covered WebKit through my own probe (native entry, Back/Forward, reduced motion).
- The fallback path was tested by simulation only. Real Firefox and Safari testing belongs to checkpoint 5. The Cloudflare branch preview has not been verified, because nothing has been pushed.

## Artifacts

- Logs in `docs/checks/F30/attempt-2/`:
  - Static checks and build: `check.log`, `lint.log`, `unit.log`, `build.log`
  - Browser suite: `e2e.log`, `e2e-candidate-rerun.log`, `e2e-baseline-targeted.log`
  - My probes: `probe-run1.log`, `probe-run2.log`, `focus-cand.log`, `focus-base.log`, `geomdiff-water-768.log`, `axe.log`
  - Lighthouse and links: `lighthouse/`, `lighthouse.log`, `links.log`
- Screenshots: `docs/checks/F30/attempt-2/{cand,base}-{home,water}-{375,768,1280}-{light,dark}.png`, `sheets/`, `cand-home-mission-entry-1280-{light,dark}.png`.
- Tools: `docs/checks/tools/f30-a2-probe.mjs`, `docs/checks/tools/f30-a2-geomdiff.mjs`, `docs/checks/tools/f30-a2-axe.mjs`.
