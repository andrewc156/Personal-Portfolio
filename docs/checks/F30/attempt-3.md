# Check report — F30 checkpoint 2, basic reveals — attempt 3

Verdict: **PASS**

Candidate: worktree `feature/scroll-motion-basic-reveals` (HEAD `84eb04e`), with uncommitted changes. Baseline: `84eb04e`. Note that `origin/main` has since moved to `773877e`, which changes only `CLAUDE.md`, so it does not affect this checkpoint.

Gates: check ✅ (0 errors, warnings or hints) · lint ✅ (eslint and prettier) · unit ✅ (915/915, 37 files) · build ✅ (10 pages, `_headers` written) · e2e ✅ (280 passed, 0 failed, 10 skipped, 6.6 min, Chromium and WebKit on :4321) · pytest not rerun (no Python or data changes) · lighthouse, links, visual and axe carried over from attempt 2 (page output is unchanged; see below).

## Attempt-2 blocking fixes

1. **`e2e/site.spec.ts:90-98` `expectNoSeriousAxe`** ✅ Now filters to `a.timeline instanceof DocumentTimeline`. The axe tests `site.spec.ts:808` pass in light (7.5 s) and dark (18.8 s). They were timing out at 30 s in attempt 2.
2. **`e2e/shell.spec.ts:47-58` `animationsSettled`** ✅ Has the same filter. `shell.spec.ts:779` ("modal sheet dims the page; the wide drawer does not") passes in 1.3 s.

The builder also applied the attempt-2 non-blocking suggestion: the same filter is now in `e2e/hero.spec.ts:100`, `e2e/explorer.spec.ts:76` and `e2e/shell.spec.ts:1184`. All tests in those files pass. Diff: `attempt-3/helper-diff.patch`.

## The helpers still wait for time-based animations

I checked this with my own probe, `docs/checks/tools/f30-a3-timeline-probe.mjs`, on `/` at 1280×800 in both Chromium and WebKit (log: `attempt-3/timeline-probe.log`):

- `DocumentTimeline` exists in both engines, and `document.timeline instanceof DocumentTimeline` is true.
- The filter keeps three kinds of time-based animation, all with timeline `DocumentTimeline` and `kept = true`:
  - a CSS transition (`opacity` over 2 s)
  - a CSS `@keyframes` animation (2 s)
  - a WAAPI `element.animate` animation (2 s)
- Awaiting the filtered set took 2002 ms in Chromium and 1996 ms in WebKit. So the helpers really do block until time-based motion ends.
- The filter excludes only the four `scroll-reveal` animations, which run on a `ViewTimeline` and stay `running`.
- The observer fallback runs its reveal on the document timeline, so the helpers still wait for it.
- Animations with a `null` timeline are now excluded too. Such an animation cannot progress, so it could only have caused a hang before.

The other unfiltered `getAnimations` uses (`settings-drawer.spec.ts`, `shell.spec.ts:78/84/229/1222`, `hero.spec.ts:647`, `explorer.spec.ts:479`, `site.spec.ts:370`) are scoped to elements that are not reveal targets, or they only count transitions. None of them can hang on a reveal.

What the tests assert is unchanged: the diff touches only the wait filters, and no `expect` lines changed.

## Page changes are unchanged since attempt 2

- `git diff -- src/` (`attempt-3/page-diff.patch`) adds the same 7 `data-scroll-reveal` targets that attempt 2 verified:
  - Mission: the title and paragraph (default fade and rise)
  - Open science: the title and intro paragraph (`rise`)
  - Research detail pages: `#topic-methods`, `#topic-results` and `#topic-work` (`rise`)
- The four page and spec files (`Mission.astro`, `OpenScience.astro`, `research/[slug].astro`, `e2e/scroll-reveal.spec.ts`) were last modified at 00:38–00:40. That is before attempt 2's e2e run (00:47) and report (01:20). Only the four e2e helper files changed afterwards (01:20). Hashes are in `attempt-3/hashes.txt`.
- The new spec `e2e/scroll-reveal.spec.ts` passes 6/6 (Chromium).

No failures needed comparing against the baseline.

## Notes (non-blocking)

- These carry over from attempt 2: the fallback path was tested by simulation only, and real Firefox and Safari belong to checkpoint 5. The new spec runs on Chromium only. The branch preview has not been verified because nothing has been pushed.

## Artifacts

- `docs/checks/F30/attempt-3/`:
  - Gate logs: `check.log`, `lint.log`, `unit.log`, `build.log`, `e2e.log`
  - Probe: `timeline-probe.log`, `preview.log`
  - Diffs and hashes: `helper-diff.patch`, `page-diff.patch`, `hashes.txt`
- Tool: `docs/checks/tools/f30-a3-timeline-probe.mjs`
- No screenshots were taken. Visual output is unchanged from attempt 2, whose screenshots I did not re-open.
