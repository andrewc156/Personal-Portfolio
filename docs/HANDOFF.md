# Handoff

**Last updated** 2026-12-24 02:34 EST by Codex (Control)

## F33 Shared link preview

| Feature | State | Last verdict | Commit |
| --- | --- | --- | --- |
| F33 Shared link preview | Checked | [PASS](checks/F33/attempt-1.md) | Pending |

**Current task** Control reviewed the new river sunset preview in wide and square formats. The independent checker verified all 12 HTML files on the default, production and subpath builds. Only the card and its URL and alt text changed in the generated site.

**Uncommitted work** The checked F33 work covers the PNG, its offline generator, shared SEO tags, browser tests, Sharp development dependency, reports and project records. Earlier changes to AGENTS.md, the local December issue records and unrelated untracked evidence remain separate.

**Open items** Issues #8 and #12 need physical devices. #100 awaits Andrew’s wording decision. None affects F33.

**Next actions**

1. Commit only the checked F33 work.
2. Push the commit to main and verify the remote revision.
3. Check the live link preview, page metadata and GitHub CI.

**WIP branch** `main`

## F32 RiverNets poster

| Feature | State | Last verdict | Commit |
| --- | --- | --- | --- |
| RiverNets poster | Checked | [PASS_WITH_NOTES](checks/F32/attempt-1.md) | — |
| Standalone PDF icon | Checked | [PASS](checks/F32a/attempt-1.md) | — |

**Current task** Andrew asked for access to the poster in his RiverNets GitHub repository. Control matched the [public source](https://github.com/andrewc156/rivernets/blob/a7948e15cfb347f2ceb5339ff085acfd3912c9a6/Analytics_day/poster.pdf) to the existing citation and verified the rendered PDF. The site-builder owns Work, citation links, a text summary on the water-quality research page and tests. See [decision 101](DECISIONS.md).

**Uncommitted work** Control added `public/posters/rivernets-analytics-day-2026.pdf` unchanged and updated the status, decision and handoff notes. The [site-builder](builds/F32/attempt-1.md) linked all three pages and added keyboard and no-script coverage. The independent checker confirmed that the actual PDF appeared in Chromium from each link. All 328 browser tests passed on an unchanged rerun following a temporary directory cleanup error. The four printed CV versions kept a working link. No open questions for Andrew on F32.

**Follow-up** The standalone viewer requested a missing `/favicon.ico`. Control supplied the existing SVG design as a four-size ICO asset. The [site-builder](builds/F32a/attempt-1.md) added regression coverage. A fresh checker confirmed all three automatic icon requests succeeded and the original 51 files were byte-identical. All 329 browser tests passed on the first run, plus 12 Worker tests.

**Next actions** Commit the checked poster and icon together, push to main and verify the original PDF on the public site and GitHub CI. **WIP branch** `main` at `dd2cbc8`.

## F31 Portfolio redesign

| Feature | State | Last verdict | Commit |
| --- | --- | --- | --- |
| GitHub-inspired portfolio | [Live](https://andrewchincea.com/) | [PASS on attempt 2](checks/F31/attempt-2.md) | [`dd2cbc8`](https://github.com/andrewc156/Personal-Portfolio/commit/dd2cbc85634097d65c20f8706cb117968c44a985) |

Andrew asked for a simpler site inspired by his [GitHub profile](https://github.com/andrewc156). The homepage introduces RiverNets, links to three projects and keeps the full archive at `/garden/`. The Colorado explorer and generated terrain share a navigation bar. Shared seeds and old mode links open `/rising-water/terrain/` with JavaScript. Existing home section links still work.

**Current task** Control accepted the integrated design and [original artwork](builds/F31/illustration.md). The [first review](checks/F31/attempt-1.md) found an offscreen focus problem in WebKit and five failing browser checks. The [shell builder](builds/F31a/attempt-2.md) kept the gear in view after the drawer closed. The [content builder](builds/F31b/attempt-2.md) corrected the disclosure check and clarified that RiverNets predicts water quality at sites without sensors. The [visualization builder](builds/F31c/attempt-2.md) updated the map measurements and focus tests.

**Verification** The second review passed 932 unit tests, 622 pipeline tests and 326 browser cases. Both local Worker checks passed. All 33 mobile Lighthouse runs met the budgets, with zero layout shift. The checker inspected 66 full-page screenshots, 12 printed CV pages and 528 additional layouts across Chromium, WebKit and Firefox. All 600 Colorado reference bars matched.

**Other local work** No outstanding F31 source changes. The earlier AGENTS.md edits and historical checks remain untouched. The local stash at `7866ebb` preserves the issue 34 and issue 16 notes. **Open items** The [copy note](QUESTIONS.md) records the wording change. Physical device checks remain separate under #8 and #12.

**Release** Workers Builds succeeded. All 206 production assertions passed. The ten live pages and branded 404 matched the checked build for copy, headings, metadata, links, controls and images. All 38 asset hashes matched, including the eight Colorado files, social image, robots file and sitemaps.

**Hosted check** PASS. The checker verified navigation with and without JavaScript, mobile layout, revised copy on all four pages, dark mode, both explorers, the 600 Colorado intervals, shared links, history and WebKit keyboard focus. No first-party errors. The local report is at `docs/checks/tools/.pw-results/f31-2/hosted/attempt-1.md`.

**Complete** [GitHub CI](https://github.com/andrewc156/Personal-Portfolio/actions/runs/51487634436) passed, including both Worker header checks. Control confirmed remote `main` at `dd2cbc8` before F32.

## December issue fixes

Andrew requested merging each PR after GitHub CI passes. The original issue #34 checkout still holds its earlier local changes. Control and the site and visualization builders used a separate checkout based on `6dfbc59`.

| Feature | State | Last verdict | Commit |
| --- | --- | --- | --- |
| Colorado controls and grid (#83, #84, #85, #92) | [PR #93](https://github.com/andrewc156/Personal-Portfolio/pull/93) merged | [PASS_WITH_NOTES](checks/ColoradoAccess/attempt-1.md) | `1f87f58` |
| Garden, citations and CV (#82, #86, #87, #89, #91) | [PR #94](https://github.com/andrewc156/Personal-Portfolio/pull/94) merged | [PASS](checks/PortfolioContent/attempt-2.md) | `4958174` |
| Homepage and navigation (#80, #81, #88, #90) | [PR #95](https://github.com/andrewc156/Personal-Portfolio/pull/95) merged | [PASS](checks/NavigationAccess/attempt-1.md) | `7283941` |

The first CV print check caught a dark border. After the fix, margins passed on all 12 Letter and A4 pages. All four homepage citation links, all nine Garden rows and both copies of the RiverNets comparison matched the checked build. All 600 Colorado reference bars matched locally.

GitHub CI and Workers Builds passed on each pull request before merge. GitHub closed all 13 linked issues as completed. Production at `7283941` passed all 190 smoke assertions. All ten pages, nine linked assets and seven Colorado files matched the checked `3953db2` build. The [release report](checks/NavigationAccess/hosted/attempt-1.md) covers the hosted Chromium and WebKit keyboard checks and final production verification. Three local mobile Lighthouse runs per page scored at least 96 for performance and 100 for accessibility, best practices and SEO.

Andrew asked to keep #8 and #12 open for physical testing. The viewport policy is unchanged. Phone emulation and accessibility-tree inspection do not establish real iPhone behavior or screen-reader speech.

## Portfolio audit and minimization

Andrew approved four primary links, shorter Mission, About and Open science sections, and stacked PRs for manual review. Both branches began at `c378e8c`. The original local issue-fix checkout retains its pre-existing work.

| Feature | State | Independent evidence | Branch |
| --- | --- | --- | --- |
| Full-site audit | Complete | [Blueprint and measured savings](checks/PortfolioAudit/blueprint.md) · [Baseline](checks/PortfolioBaseline/attempt-1.md) | Original main at `c378e8c` |
| Colorado explorer | [PR #78](https://github.com/andrewc156/Personal-Portfolio/pull/78), both hosted checks passed | [PASS](checks/ColoradoClarity/attempt-1.md) | `feature/colorado-explorer-clarity` at `252dadb` |
| Rising water only and site minimization | [PR #79](https://github.com/andrewc156/Personal-Portfolio/pull/79), stacked on #78 | [PASS](checks/PortfolioMinimization/attempt-1.md) · [Measurements](checks/PortfolioMinimization/attempt-1/metrics.json) | `feature/portfolio-minimization`, verified implementation `e3a27f3` |

Control and the builders completed the explorer, hero, data and editorial changes. The final checker passed the full verification command, both Worker runs and the visual review on all ten routes. The first run found a stale Garden assertion and a pre-birth lake marker. The corrected build passed the updated text and canvas regressions. All 600 published intervals and seven product hashes matched. The final homepage is 16–21% shorter and the explorer 60–70% shorter across the measured widths.

Review the Colorado PR first, then the [minimization PR](https://github.com/andrewc156/Personal-Portfolio/pull/79). Both are for Andrew to merge manually. Physical-device coverage and the safe-area choice remain separate in issues #12 and #8.

## Previous handoff

[Issue #35](https://github.com/andrewc156/Personal-Portfolio/issues/35) on `fix/issue-35-barcode-stability` from `b804999` passed [independent verification](checks/Issue35/attempt-1.md). The explorer and §6.6 now include the equality case. The checker reproduced the length-2 bar disappearing at ε = 1 and verified the production copy in Chromium. All 927 unit tests passed. PR #77 includes verified main commit `25f6bee` and awaits hosted checks.

[Issue #44](https://github.com/andrewc156/Personal-Portfolio/issues/44) is ready for manual review on `fix/issue-44-research-topics` from `454d738`. The [builder](builds/Issue44/attempt-1.md) completed the taxonomy fix and tests. The [checker](checks/Issue44/attempt-1.md) verified a fourth topic with zero then one tagged item on production output, validated the unknown-tag diagnostic, and passed the baseline and fixture checks.

[Issue #39](https://github.com/andrewc156/Personal-Portfolio/issues/39) is on `fix/issue-39-colorado-publication` from `454d738`. The [builder](builds/Issue39/attempt-1.md) staged the entire build and added rollback for publication errors. The [checker](checks/Issue39/attempt-1.md) verified that a real WBD checksum failure preserved all eight files byte-for-byte and that a retry published matching data. All 609 Python tests and Ruff passed. PR #75 now includes the provenance records from main. Both hosted checks passed on the #74 merge commit `025837e` and the #75 merge commit `1cb8567`.

Issue #47 is on `fix/issue-47-colorado-provenance` from `454d738`. The data-engineer implemented per-file generator stamps and dirty-tree checks. Control updated the manifest and reproduction instructions. The [independent check](checks/Issue47/attempt-1.md) reproduced all seven published files from both revision `4484d18` and the updated generator, and verified rejection of dirty generator trees. Control pushed `86217f1` and opened [PR #73](https://github.com/andrewc156/Personal-Portfolio/pull/73) for manual review. PR #73 merged at `d346e32`. Both hosted checks passed on main. The deployed Colorado manifest matches the merged copy and records generator `4484d18` for all seven files.

[Issue #41](https://github.com/andrewc156/Personal-Portfolio/issues/41) is on `fix/issue-41-hero-seed` from `454d738`. The [builder](builds/Issue41/attempt-1.md) implemented the seed retention fix and delayed-import regressions. Control updated the pending toolbar style. The [checker](checks/Issue41/attempt-1.md) passed both delayed-import regressions on the production build and independently verified generated seeds and superseding selections in Chromium and WebKit. PR #72 merged at `a158099`. GitHub CI and Workers Builds passed on that main commit.

[Issue #37](https://github.com/andrewc156/Personal-Portfolio/issues/37) is on `fix/issue-37-diagram-hit-test` from `454d738`. The viz-builder updated selection to use the rendered level and added regression tests for live rings, ghost points, and overlapping targets. The [checker](checks/Issue37/attempt-1.md) reproduced both failures on the baseline and verified the fix in the production build with mouse and emulated touch. PR #71 merged at `6cf9497`. GitHub CI and Workers Builds passed on that main commit.

[Issue #40](https://github.com/andrewc156/Personal-Portfolio/issues/40) is on `fix/issue-40-live-reduced-motion`. The explorer pauses at its current level when Reduce Motion turns on. The [checker](checks/Issue40/attempt-1.md) confirmed startup, live pause, and explicit resume in Chromium and WebKit. PR #70 merged at `d6c302f`. GitHub CI and Workers Builds passed on that main commit.

[Issue #46](https://github.com/andrewc156/Personal-Portfolio/issues/46) is on `fix/issue-46-worker-headers` from `45ef2a0` in the sibling `personalPortfolio-issue-46` worktree. The [checker](checks/Issue46/attempt-1.md) passed all 11 cases against the configured Worker and all 7 response-header cases against an isolated asset copy. In the negative control, omitting `X-Frame-Options` from the Worker’s asset responses failed the isolated pass while the full pass still passed. PR #69 merged at `3942de2`. GitHub CI and Workers Builds passed on that main commit.

Issue #43 passed [independent verification](checks/Issue43/attempt-1.md) on `fix/issue-43-calendar-ranges` from `45ef2a0`. The site-builder fixed calendar validation and range ordering in work, research positions and CV work experience. PR #68 merged at `f069d7c`. GitHub CI and Workers Builds passed on that main commit.

[Issue #34](https://github.com/andrewc156/Personal-Portfolio/issues/34) is on `fix/issue-34-asset-cache` from `45ef2a0`. Control delegated Worker cache handling, regression coverage, and the build report to the site-builder. The first checker run found that the binding returns a 304 for a matching branded-error ETag. The builder added conditional error handling and regression tests. The [second checker run](checks/Issue34/attempt-2.md) passed, including 931 unit tests and 179 local smoke assertions. Unrelated working-tree changes belong to earlier work.

[Issue #51](https://github.com/andrewc156/Personal-Portfolio/issues/51) received [PASS](checks/Issue51/attempt-1.md) on `fix/issue-51-garden-destinations` from `587ac68`. Garden fallback rows show “View research area” visually and in the link name. All 38 Chromium site tests and independent Chromium and WebKit checks passed. [PR #65](https://github.com/andrewc156/Personal-Portfolio/pull/65) merged at `b804999`. GitHub CI and Workers Builds passed on main. PR #66 incorporates that commit. The original checkout contains unrelated local changes.

Issue #52 on `fix/52-published-data` passed [independent verification](checks/Issue52/attempt-1.md). The checker activated the four published dataset links with pointer and keyboard under a configured base path and verified the served bytes. [PR #64](https://github.com/andrewc156/Personal-Portfolio/pull/64) merged at `ee26353`. Both hosted checks passed on main.

PR #63 merged at `b92ec9a`. GitHub CI and Cloudflare Workers Builds passed on main. PR #64 now includes that commit.

[Issue #48](https://github.com/andrewc156/Personal-Portfolio/issues/48) is on `fix/issue-48-engine-source` from `587ac68`. The viz-builder updated the Rising water code section and added separate assertions for the engine and pipeline link destinations. The production build and the focused Chromium regression passed. The checker confirmed both URLs independently in the generated HTML and verified that their directories exist on `origin/main`.

[PR #31](https://github.com/andrewc156/Personal-Portfolio/pull/31) merged at `efeca7f` after hosted CI and Workers Builds passed. Andrew authorized checkpoint 6. The final verification branch starts at the reviewed head `5239d2e`. The [maintenance guide](builds/F30/guide.md) is ready. Checkpoint 6 received [PASS_WITH_NOTES](checks/F30/attempt-10.md). Chrome, Chromium, Firefox Nightly and Safari rendered the approved motion. WebKit supplemented Safari input coverage. All five mobile Lighthouse comparisons matched the baseline with CLS 0. No physical phone was available.

The WebKit Mission reload fix passed independent [attempt 2](checks/WebKitReload/attempt-2.md) on `fix/webkit-mission-reload` from `7aece29`. The original code reached 738px during reload. The fix held zero and yielded to user input during loading. The checker verified both browser engines, history, explorer mask state and CSP. Manual review follows.

Issue #55 passed [independent verification](checks/Issue55/attempt-1.md). With the text font held for 5.2 seconds, the explorer became usable at 180 ms. Control pushed `d246788` and opened [PR #58](https://github.com/andrewc156/Personal-Portfolio/pull/58) for manual review. Andrew authorized merging after CI passes. Merge commit `9437d81` includes main at `837e145`. The checker [verified the production build](checks/Issue55/attempt-2.md) at that commit. It generated 10 pages and five header rules.

Issue #36 passed independent verification on `fix/issue-36-barcode-heights` from `4484d18`. Control updated §6.6. The site-builder updated the visitor copy and added regression coverage. The [checker](checks/Issue36/attempt-1.md) confirmed the two example barcodes and the rendered copy. PR #57 merged at `837e145`.

## Issue #53

Issue #53 passed [independent verification](checks/Issue53/attempt-1.md) on `fix/issue-53-section-links` from `45ef2a0`. All four sections preserve the configured Home scene in Chromium and WebKit. PR #67 incorporates main at `c1cac20` after both checks passed on the merge of #66.

Issue #38 is on `fix/38-map-cursor` from `587ac68`. The viz-builder corrected mixed keyboard and pointer inspection and added a regression test. The [independent check](checks/Issue38/attempt-1.md) passed on the production build. Andrew approved merging [PR #62](https://github.com/andrewc156/Personal-Portfolio/pull/62). Control updated the branch with main before the merge.

## Issue #45

On `fix/issue-45-draft-coverage` from `454d738`, the site-builder added isolated development and production coverage. The [checker](checks/Issue45/attempt-1.md) confirmed that bypassing the filter exposes the fixture on all four routes and fails the regression. An additional incomplete draft passed the editorial checks. This branch is ready for manual PR review.

## Status

| Feature | State | Last verdict | Commit |
|---|---|---|---|
| Issue #44 research topics and Garden filters | Ready for manual review | PASS | `fix/issue-44-research-topics` |
| Issue #39 Colorado dataset publication | Ready for manual review | [PASS](checks/Issue39/attempt-1.md) | `fix/issue-39-colorado-publication` |
| Issue #47 Colorado product provenance | Ready for manual review | PASS | `fix/issue-47-colorado-provenance` |
| Issue #37 diagram selection | Ready for manual review | [PASS](checks/Issue37/attempt-1.md) | `fix/issue-37-diagram-hit-test` |
| Issue #40 live reduced motion | Ready for manual review | [PASS](checks/Issue40/attempt-1.md) | `fix/issue-40-live-reduced-motion` |
| Issue #46 hosted Worker header and CSP gate | Verified for manual review | [PASS](checks/Issue46/attempt-1.md) | `fix/issue-46-worker-headers` |
| Issue #43 calendar dates and range ordering | Ready for manual review | [PASS](checks/Issue43/attempt-1.md) | `fix/issue-43-calendar-ranges` |
| Issue #34 asset error caching | Ready for manual review | [PASS](checks/Issue34/attempt-2.md) | `fix/issue-34-asset-cache` |
| Issue #52 published explorer data | Merge authorized | PASS | `fix/52-published-data` |
| Issue #49 Garden filter history | Merged | [PASS](checks/Issue49/attempt-1.md) | `b92ec9a` |
| Issue #38 map cursor readout | Ready for manual review | PASS | `fix/38-map-cursor` |
| Issue #41 hero seed across mode switches | Ready for manual review | [PASS](checks/Issue41/attempt-1.md) | `fix/issue-41-hero-seed` |
| Issue #48 persistence-engine source link | Ready for manual review | [PASS](checks/Issue48/attempt-1.md) | `fix/issue-48-engine-source` |
| Issue #55 explorer readiness | Ready for manual review | PASS | `fix/55-explorer-readiness` |
| Phase 0 and Codex pointer | done | n/a | `543888a` |
| F1 Site shell | done | PASS_WITH_NOTES | `a33d31c` |
| F2 Content and pages | done | PASS_WITH_NOTES | `cd2097f` |
| F3 Persistence engine | done | PASS_WITH_NOTES | `53e54dc` |
| F4a Colorado DEM | done | PASS_WITH_NOTES | `601cd81` |
| F4b Reference barcode | done | PASS_WITH_NOTES | `f5dddaf` |
| F5 Synthetic hero | done | PASS_WITH_NOTES | `2e666d5` |
| F6 Colorado explorer | done | PASS_WITH_NOTES | `3b3f7ab` |
| F7 Polish and SEO | done | PASS_WITH_NOTES | `e5bdaf9` |
| F8 Cloudflare Pages setup | done | PASS_WITH_NOTES | `dc8e61c` |
| D1 GitHub Pages base path | done, automatic GitHub Pages deploy retired in F18 | PASS_WITH_NOTES | `71d5077` |
| C1 CV content | done | PASS_WITH_NOTES (attempt 3) | `be62c1e`, `f8061b3`, `c7bdc7c` |
| F9 Final audit | done | PASS_WITH_NOTES (attempt 3) | `c7bdc7c`, reports in `ef15630` |
| Handoff protocol in CLAUDE.md | done | n/a | `e659d0a` |
| CI1 Fix failing GitHub CI (mobile nav focus) | done; GitHub CI green (run 45521148302) | PASS_WITH_NOTES (attempt 1) | `7e9b745` |
| F10 Extra hero modes (S1) | done | PASS_WITH_NOTES (attempt 2) | `0454256` |
| F11 Islands barcode (S2) | done | PASS_WITH_NOTES (F11a attempt 1, F11b attempt 2) | `248ebae`, `0dd1ea1` |
| F12 Basin mask (S3) | done | PASS_WITH_NOTES (F12a and F12b attempt 1) | `4c32017`, `f0060bb` |
| F13 Place labels (S4) | done | PASS_WITH_NOTES (F13a attempt 1, F13b attempt 2) | `7aa2244`, `aa6b3da` |
| F14 Homepage animation toolbar | done | PASS_WITH_NOTES (attempt 1) | `30db9ce` |
| CI2 TDA unit-test timeouts on GitHub | done, hosted CI #37 running | PASS_WITH_NOTES (attempt 1) | `cc75f4d` |
| F15 Footer credit removal | done | PASS (attempt 1) | `9f28641` |
| F16 Personal portfolio project entry | done | PASS_WITH_NOTES (attempt 1) | `49befc5` |
| F17 Garden header link and section order | done | PASS_WITH_NOTES (attempt 1) | `51133cd` |
| F18 Stop GitHub Pages uploads | done | PASS (attempt 1) | `c9047a5` |
| CI3 Place labels robust to font metrics | done; hosted CI green (run 45557116146) | PASS_WITH_NOTES (attempt 1) | `5c54ee2` |
| F9 Final audit (post-stretch) | done (baseline before F19) | PASS_WITH_NOTES (attempt 4) | `e426d03` |
| F19a Copy voice (first person, humanized) | done | PASS (check attempt 2) | `111f774` |
| F19b Hero first frame and framing, plus /rising-water/ spacing and hero reduced-motion race | done (WIP integrated) | PASS (check attempt 2) | `637d2a6` (candidate `464da59`) |
| F19c Visual polish within the system | done | PASS (check attempt 1) | `680aeac` |
| F20 Hero Settings cog | done | PASS (attempt 1) | `9f9fb7c` |
| F21 Collatz steps setting | done | PASS (attempt 1) | `a74ce65` (candidate `83d402f`) |
| F22 Collatz starts at step one | done | PASS (attempt 1) | `614feef` (candidate `755a594`) |
| F23 Collatz default 30 | done and live | PASS (attempt 1) | `20d59f9` |
| F24 Production delivery (QA-01/02/12/18) | done | PASS_WITH_NOTES (attempt 1; Control fixed deploy.md notes 1–3) | — | — |
| F25 Shell, Settings sheet, Garden (QA-03/11/16/17) | done | PASS_WITH_NOTES (attempt 2) | — | — |
| F26 Hero playback and a11y (QA-04/05/09/13/14/15/16) | done | PASS_WITH_NOTES (attempt 1) | — | — |
| F27 Explorer focus/touch/keyboard/no-JS (QA-06/07/08/10) | done | PASS_WITH_NOTES (attempt 1) | — | — |
| F28 Natural UI pass | done (F28a audit, F28b, F28c; F28d dropped) | F28b PASS_WITH_NOTES (attempt 2), F28c PASS_WITH_NOTES | F28c `869cec0`, F28b `b014217` |
| Issue #10 Rising water mobile Lighthouse | verified on fix branch, pending manual merge | PASS (attempt 3) | `fix/issue-10-rising-water-lighthouse` |
| Issue #15 content decisions and light hero relief | done | PASS (attempt 1) | Issue #15 content commit |
| F9 re-audit after F19 | blocked on browser coverage | FAIL (attempt 5) | audited `680aeac`; report in this docs checkpoint |
| F29 Homepage contact icons | shipped | PASS (attempt 1). Follow-up corrects the hosted drawer test | `b67f009` |
| F30 Portfolio scroll motion | Checkpoints 1–5 merged. Final verification complete | [PASS_WITH_NOTES](checks/F30/attempt-10.md) | `efeca7f` |
| Issue #27 Homepage scroll on refresh | [PR #28](https://github.com/andrewc156/Personal-Portfolio/pull/28) merged | PASS ([attempt 1](checks/Issue27/attempt-1.md)) | `b8055bb` (merge) |
| Issue #42 contributor verification setup | Ready for manual review | [PASS](checks/Issue42/attempt-1.md) | Branch from `4484d18` |
| Issue #54 Lighthouse budgets in hosted CI | Ready for manual review | [PASS_WITH_NOTES](checks/Issue54/attempt-1.md) | Branch from `1e2feaa` |
| Issue #50 open tabs adopt the latest theme | [PR #60](https://github.com/andrewc156/Personal-Portfolio/pull/60); Andrew authorized merge | [PASS_WITH_NOTES](checks/Issue50/attempt-1.md) | Branch from `1e2feaa` |

## Current task

Issue #49 runs in the dedicated `personalPortfolio-issue-49` checkout from `587ac68`. The [site-builder](builds/Issue49/attempt-1.md) finished the filter-state guard and added a regression in `e2e/site.spec.ts`. The [checker](checks/Issue49/attempt-1.md) passed 18 browser tests and independently verified the original bug and fix in Chromium and WebKit. The branch is ready for a manual-review PR.

| Task | Role | Files | Done | Left |
|---|---|---|---|---|
| Issue #39 | Control, data-engineer, checker | Colorado build pipeline, pytest regression and reports | Implemented and independently verified failure, retry and rollback | Manual PR review and merge |
| Issue #41 | Control, viz-builder, checker | Hero client, browser regression tests, and reports | Fix implemented and verified | Manual PR review |
| Issue #37 | Control, viz-builder, checker | Explorer strip, controller, render tests, reports | Fix and regression coverage passed independent verification | Manual PR review and merge |
| Issue #40 | Control, viz-builder, checker | Explorer playback and regression test | Implemented and independently verified live pause and explicit resume | Manual PR review |
| Issue #46 | Control, site-builder, checker | CI workflow, header spec, reports | Verified the configured Worker and isolated asset checks, including the missing-header control | Open the PR for manual review |
| Issue #34 | Control, site-builder, checker | Worker handler, delivery tests, production smoke check and reports | Verified the Worker and the matching error ETag case | Manual PR review |
| Issue #48 | Control, viz-builder, checker | Rising water page, explorer test, and reports | Implemented the direct engine link and verified both hrefs independently | Manual-review PR |
| Issue #54 | Control, checker | `lighthouserc.cjs`, `scripts/lighthouse-budgets.cjs`, unit test, `package.json` lint glob, DECISIONS #95, README | All 10 pages are measured with three runs each. Every budget is an error judged on the median. Full run passed, and three negative runs exited 1. | Hosted CI on PR #59, then manual review and merge. |
| Issue #55 | Control, viz-builder, checker | Explorer client, explorer regression and reports | Implemented and verified | Manual PR review and merge |
| Issue #42 | Control, checker | `README.md`, checker report and handoff | Verified the documented setup with empty caches and committed data | Merged in PR #56 |
| WebKit Mission reload | Site-builder, checker, Control | Shared layout and reload tests | Implemented and independently verified (PASS_WITH_NOTES) | Review and manual merge |
| F30 checkpoint 6 | Control, site-builder, checker | Guide, checker report and Control records | Guide verified and final check passed with notes | Review the checkpoint 6 documentation |
| F29 CI follow-up | Control, checker | `e2e/settings-drawer.spec.ts`, `e2e/hero-contacts.spec.ts`, `playwright.config.ts` | Fixed the stale drawer assertion and added contact coverage. Checker PASS with 18 focused tests across Chromium and WebKit. | Merged through PR #23. |
| F29 Homepage contact icons | Control, viz-builder, checker | `src/components/hero/Hero.astro`, `docs/{builds,checks}/F29/` | Added the three links below the homepage keywords. Independent checks passed, including keyboard, themes, no-JS, and responsive layout. | — |
| Issue #10 Rising water mobile Lighthouse | Control, viz-builder, checker | `src/components/explorer/Explorer.astro`, `src/components/explorer/explorer-client.ts`, `docs/{builds,checks}/Issue10/` | The hillshade passes the aspect audit. The grid starts after the map paints in all six reports. | Review and merge the PR manually. |
| F28 Natural UI pass | Control | — | Merged through hosted CI (PRs #5, #6); main = `b014217` + this docs commit | Real-iPhone pass (see Open issues). |
| F9 post-F19 audit | Control / checker | `docs/checks/F9/attempt-5.md` | FAIL only on the unverified browser matrix | Still needs a multi-version browser runner. |

The Issue #27 builder reproduced a WebKit jump after returning to the hero from Mission. The homepage now remembers that position on refresh. The independent checker confirmed the fix in Chromium and WebKit. Control pushed `8c66113` to `fix/issue-27-refresh-scroll` and opened PR #28 for manual review and merge.

## Handoff vs repo (resume check)

- Hermes resume: pull/fetch found `main = origin/main` at `f65c6d0`; CI run 45564236156 passed. Origin has only `main`; the old Claude worktree stays untouched. The F19 builds are complete on paper, but both checker reports were PARTIAL. F9 attempt 4 is already committed in `e426d03`; `docs/STATUS.md` had stale F19a/b todo rows. Disk check: 11 GiB free.

- Claude Code resume (2026-11-25): main = origin/main at `c9047a5`. The handoff protocol section in CLAUDE.md already exists (`e659d0a`), so it wasn't re-added. No `wip/codex-handoff` or other WIP branch exists locally or on origin. The committed HANDOFF still listed F18 as "commit pending". The working-tree copy was already corrected. The F16 and F17 check reports were PARTIAL stubs, so both get fresh checks. Codex's /private/tmp snapshot is ignored.

- At Codex resume, main matched origin/main at `529dbdc`. Neither remote handoff branch exists. F10 attempt 2 and F13a attempt 1 were marked partial.

- Codex's "Uncommitted changes" list was stale. Those paths were committed in `ef15630`, and the tree was clean on resume.
- There is an old Claude worktree at `.claude/worktrees/agent-a302a2e8cd44f54ea` (branch `worktree-agent-a302a2e8cd44f54ea`, at `dc8e61c`) with uncommitted C1-era edits. It is the historical snapshot the C1 notes describe, and the C1 content on main supersedes it. Per Andrew's instruction it stays untouched under `.claude/`. It is not a WIP branch to merge.

## Uncommitted changes

- Issue #39 owns its pipeline changes, regression tests, reports and handoff entry. Its scratch cache and published dataset are local verification inputs.

- Issue #48 owns its page, explorer test, reports, and handoff entry. The pre-existing local edits to `AGENTS.md`, `docs/STATUS.md`, and older check artifacts are outside this task.

- Checkpoint 6 owns the guide, builder and checker reports, and Control records. Local browser evidence remains in the verification worktree.

- F30 checker logs and temporary probes are local evidence in the `feature/scroll-motion` and `feature/scroll-motion-basic-reveals` worktrees.

- F29 checker screenshots and probe are local evidence in the `feature/home-contact-icons` worktree.
- F24–F27 were committed and pushed (`827390c`, `44835b7`, `8b871b8`, `8e2f839`, docs `5e189c9`, `217bd79`).
- Untracked stale F19 checker artifacts (`docs/checks/F19a/attempt-2/`, `docs/checks/F19b/attempt-2/`, `docs/checks/tools/f19-*`, `f21-independent.mjs`, `docs/builds/F19a/.Rhistory`): historical, not staged.

## Open issues and "Needs Andrew"

- Andrew authorized the checkpoint 5 merge after CI and the checkpoint 6 verification.

GitHub Issues #7–#15 track the open items below (2026-11-26): #7 F28 iPhone pass, #8 viewport-fit, #9 QA-19, #10 /rising-water/ Lighthouse, #11 F28 follow-ups, #12 F9 browser matrix, #13 check-links orphan, #14 CI3 notes, #15 content questions.

- F28 real-iPhone checks still open (emulation only so far): no zoom on Settings/hero/explorer fields, no stuck hover, sheet feel and scrim in dark, /about/ and 404 with toolbar, sheet's last row vs. home indicator (`viewport-fit=cover` deferred, DECISIONS #91).
- QA-19: WebKit Tab wrap leaks out of the Settings sheet (5/38 Tabs), already present before F28. Not fixed.
- Issue #10: the former 81 light score did not recur on the current baseline. The fix measured 96 performance and 100 best practices in all six runs and passed all 54 explorer tests. See `docs/checks/Issue10/attempt-3.md`.
- F28 notes: the header unpins while the drawer slides out; the interrupt test checks the duration token, not the actual transition.
- F28 checker evidence (`docs/checks/F28b/attempt-1/`, `attempt-2/`, about 30 MB of Lighthouse and probe output) is local only and not committed; the reports and tools are.

- F9 blocker: last two Chrome, Firefox and Safari releases including actual iOS are not all verified. Firefox failed even on a blank page; iPhone WebKit emulation is not actual Safari/iOS. Control preflight found one desktop Safari (27.2) and no `simctl` available. No source fix is indicated by these results. Need access to a suitable real-browser/device runner.

- F19b exact WIP candidate passed all five unchanged ≤22 ms tests in hosted CI 45573412148. Local Chromium timing and two pre-existing explorer/hidden-tab races are documented in checker reports; don’t weaken those gates.
- 11 GiB free at resume; recheck before full Lighthouse audit.
- F9 attempt-4 notes: missing spaces on /rising-water/ at LakesTable.astro:36-37 and rising-water/index.astro:126-127 and :131-132 (folded into F19b); the hero reduced-motion e2e has a startup race at hero.spec.ts:918-928 (folded into F19b).

- F16: the current Personal portfolio description covers research, projects and CV. Andrew confirmed that Rising water is completed and RiverNets is ongoing. F17 note: spec §4.3 still lists the old nav order (superseded by DECISIONS #83).
- Local hero.spec.ts frame-time tests fail on this Mac even on AC power. Headless Chromium runs requestAnimationFrame at about 33 ms on a blank page, likely because the display is asleep or covered. They pass on hosted CI, which is the authority for these tests.
- CI3 notes (non-blocking): in 1 of 4,000 synthetic layouts, a rescue slot costs one priority-1 placement (labels.ts:283-290). Leaders run 70-125 px only at 320-335 px with widths ×1.1 or more. The `loadingdone` listener is never removed (place-labels-client.ts:77).
- RESOLVED by CI3 (`5c54ee2`, CI run 45557116146 green). Earlier: hosted CI was RED on main. Runs 45532297932 (F13b `aa6b3da`) and 45534748972 (F18 `c9047a5`) both fail. e2e/explorer.spec.ts:873, the place labels test at 375px light and dark, gets fewer than 14 priority labels at line 931. It passed in local checks. Tracked as CI3 (owner viz-builder). Run 45551772489 on `6210515` confirms: only these 2 fail; hero tests pass on hosted CI.

- Cloudflare log dated 2026-11-25 01:39 UTC: the normal static build succeeded. Workers Builds then ran `npx wrangler deploy`, auto-added the Cloudflare Astro adapter, and failed prerendering `/rising-water/` when the Workers runtime could not read `/public/data/colorado/meta.json`. The project is specified for Cloudflare Pages Git integration. The site-builder completed the docs-only `docs/deploy.md` clarification and `docs/builds/F8/attempt-2.md`. Control verified the documentation against the supplied log and official Cloudflare references. A second Workers log confirmed explicit `--assets ./dist` bypasses the adapter, then failed because the CLI lacked `--compatibility-date`. Add `--compatibility-date 2026-11-23` to both Workers commands. Andrew supplied a third log confirming Workers deployed version `52c665f3-3ea4-4b4e-9313-0953cff7ca8b` using the explicit assets path and date. Read-only checks returned HTTP 200 on the homepage, explorer, and metadata and 404 on an unknown route. The live canonical URL uses localhost. Andrew confirmed the custom domain `andrewchincea.com` is live. Read-only checks with a browser user agent returned HTTP 200 on the custom-domain homepage, explorer and metadata. The homepage canonical and sitemap still use localhost. Andrew reports `SITE_URL` was already set. Investigate which build environment and deployed `dist` produced the live localhost metadata before recommending a configuration change.

- Andrew deployed the site on Workers and connected `andrewchincea.com`. The remaining deployment setting is the canonical-origin build variable noted above.
- Issue #15 decisions are recorded in `docs/QUESTIONS.md`. The existing social card stays.
- CI1 fixed (`7e9b745`). Confirm that the next GitHub CI run on main is green. CI1 note: the header script is inlined and hashed into the CSP by write-headers.mjs (one more inline hash on every page). Optional: PW_BASE_URL override in playwright.config.ts (Control file).
- Andrew approved F11b copy: “An island appears when rising water cuts a hill off from land connected to the edge of the grid. It disappears when its last dry cell goes underwater. Each bar spans those two water levels.”
- F11a note: 2,993 Colorado island bars, so F11b needs a display threshold.
- Resolved: Andrew confirmed the F12 basin mask stays WBD 14 + 15 as built (DECISIONS #78).
- GitHub CI is GREEN again (run 45521148302 on `e473de0`, which includes CI1 `7e9b745`, the config fix `2d79120` and F12a). It had been red since `ef15630`. Follow-up: scripts/check-links.mjs may orphan `astro preview` (DECISIONS #79).
- F13a updated the Sonora wording in `docs/data.md` and made the basin coverage text ready for the F12b About panel.
- F13b notes from F13a: show labels.json attribution.credit in About; 9 labels use anchor "mouth"; use `display` if present; Las Vegas at x=2 (place text east).
- F12b production transfer is within 3 MB. The checker noted a one-time overlay rasterization cost and the existing image aspect ratio finding.

## Next 3 actions

1. Wait for both hosted checks on PR #77.
2. Merge #77 after both checks pass.
3. Verify GitHub CI and Workers Builds on the resulting main commit.

## WIP branch

- `fix/issue-39-colorado-publication` from `454d738`.
- `fix/issue-47-colorado-provenance` from `454d738`.
- `fix/issue-41-hero-seed` from `454d738` in the sibling `personalPortfolio-issue-41` worktree.
- `fix/issue-40-live-reduced-motion` in the sibling `personalPortfolio-issue-40` worktree.
- `fix/issue-46-worker-headers` incorporates main at `f069d7c`.
- `fix/issue-34-asset-cache` from `45ef2a0`.

- `fix/issue-48-engine-source` from `587ac68` in the sibling `personalPortfolio-issue-48` worktree.
- `fix/issue-54-lighthouse-budgets` from `1e2feaa` ([PR #59](https://github.com/andrewc156/Personal-Portfolio/pull/59)).
- `fix/55-explorer-readiness` from `4484d18`.

F29 CI follow-up merged through PR #23.

F29 was checked in `feature/home-contact-icons` based on `1f1864d`.

Issue #10 uses `fix/issue-10-rising-water-lighthouse` from `87b84f1`. The branch carries the independently verified candidate for manual review and merge.

None. F22 draft PR #3 merged on PASS; `wip/codex-handoff` was deleted locally and on origin.

Latest verified main push: F23 `20d59f9` (CI 45704540528 and Workers Build succeeded; live Collatz slider default 30 verified). F22 `614feef` (candidate CI 45701214633 passed; merged main CI 45702534254 success (completed)). F21 `a74ce65` (exact candidate CI 45696088155 and merged main CI 45698726531 passed). F20 `9f9fb7c` passed hosted CI 45692029569. F19c `680aeac` also passed CI 45645398484; hosted candidate CI 45573412148 passed. Main CI 45643294552 passed on F19b; prior F19a main CI 45575890659 passed.

Discarded the two PARTIAL checker reports; moved the interrupted F19b logs to Hermes scratch (not repository evidence for the fresh verdict).
