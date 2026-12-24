# Status board

| Feature | Owner | State | Attempt | Last report | Notes |
|---|---|---|---|---|---|
| F33 Shared link preview | site-builder | done | 1 | [Independent verification](checks/F33/attempt-1.md) | PASS. Both image URLs served the same river sunset. Wide and square previews, all 12 pages and 36 mobile audits passed. |
| F32a PDF tab icon | site-builder | done | 1 | [Independent verification](checks/F32a/attempt-1.md) | PASS. Three fresh browser sessions displayed the poster and fetched the tab icon successfully. All original 51 build files matched. |
| F32 RiverNets poster | site-builder | done | 1 | [Independent verification](checks/F32/attempt-1.md) | PASS_WITH_NOTES. The original PDF opened from all three pages and the research summary worked without JavaScript. The browser requested a missing icon. F32a covers it. The full browser suite passed on unchanged rerun after a fixture cleanup error. |
| F31 Portfolio redesign | site-builder, viz-builder | done | 2 | [Independent verification](checks/F31/attempt-2.md) | PASS. Checked the new RiverNets wording, three featured projects, all 11 pages and both water views. Legacy terrain redirects require JavaScript. Physical device checks remain separate. |
| Homepage and navigation (#80, #81, #88, #90) | site-builder, viz-builder | done | 1 | [Check](checks/NavigationAccess/attempt-1.md) | PASS. Keyboard focus, navigation and doubled text verified in Chromium and WebKit. |
| Research, Garden and CV (#82, #86, #87, #89, #91) | site-builder | done | 2 | [Check](checks/PortfolioContent/attempt-2.md) | PASS. Verified the corrected print margins, research results, Garden and citations. |
| Colorado controls and grid (#83, #84, #85, #92) | viz-builder, site-builder | done | 1 | [Check](checks/ColoradoAccess/attempt-1.md) | PASS_WITH_NOTES. All 600 bars matched. Shared footer overflow belongs to #81. |
| Portfolio minimization | viz-builder, site-builder | done | 1 | [Whole-site verification](checks/PortfolioMinimization/attempt-1.md) | Four primary links, one home generator and all routes preserved. |
| Colorado explorer accuracy and shorter reading view | viz-builder, data-engineer | done | 1 | [Independent verification](checks/ColoradoClarity/attempt-1.md) | 600 published intervals matched. Keyboard, no-JS and all six visual cases verified. |
| Issue #45 draft visibility | site-builder | done | 1 | docs/checks/Issue45/attempt-1.md | PASS. Removing the filter fails all four route checks. |
| Phase 0 Setup | control | done | 1 | — | Toolchain, scaffold, agents, configs, venv |
| F1 Site shell | site-builder | done | 2 | docs/checks/F1/attempt-2.md | PASS_WITH_NOTES: a few type/size literals outside tokens.css; 375 header not pinned while sheet open (by design); F8 CSP needs hashes for 2 inline scripts |
| F2 Content and pages | site-builder | done | 2 | docs/checks/F2/attempt-2.md | PASS_WITH_NOTES: anchor test only proves scroll for below-fold sections (F7); /garden/ meta description lists drafted types (F7); no unit tests for format.ts/thumb.ts |
| F3 Persistence engine | tda-engineer | done | 1 | docs/checks/F3/attempt-1.md | PASS_WITH_NOTES: advanceTo allocates a closure per call (doc says only event array); backward advanceTo replays all events from bottom — F5/F6 must handle; browser frame timing to confirm in F5/F6 |
| F4a Colorado DEM → grid | data-engineer | done | 1 | docs/checks/F4a/attempt-1.md | PASS_WITH_NOTES: fix in F4b — half-pixel range "34–46 m", source "2021 release" unsourced, vertical-accuracy claim unsourced |
| F4b Reference barcode | data-engineer | done | 1 | docs/checks/F4b/attempt-1.md | PASS_WITH_NOTES: switch LANDMARKS to USGS GNIS/MRDS coords (Ray Mine confirmed); unify "≈ 40 m" wording in data.md Limitations |
| F5 Synthetic hero | viz-builder | done | 2 | docs/checks/F5/attempt-2.md | PASS_WITH_NOTES: pass diamond can cover pit ring when adjacent; "17 / m" wrap (use NBSP); destroy() leaves timers; hidden tab only emulated |
| F6 Colorado explorer | viz-builder | done | 2 | docs/checks/F6/attempt-2.md | PASS_WITH_NOTES: first-run Lighthouse cold-start outlier (58; 14/15 runs = 97) — consider Worker for computeH0; e2e covers only hash-path corruption; map hint shown in error state |
| F7 Polish / SEO / perf / a11y | site-builder | done | 1 | docs/checks/F7/attempt-1.md | PASS_WITH_NOTES: footer wraps at 375 (clean); social card bakes in draft name/tagline — rerun scripts/og-image.mjs after confirming; home description is just the tagline |
| F8 Cloudflare Pages setup | site-builder | done | 1 | docs/checks/F8/attempt-1.md | PASS_WITH_NOTES: CSP headroom 322 chars (~5 hashes); ci.yml also runs on push to main; GitHub Pages will serve _headers as a plain file (harmless) |
| D1 GitHub Pages base path | site-builder | done | 1 | docs/checks/D1/attempt-1.md | PASS_WITH_NOTES; workflow actions bumped to current majors, cancel-in-progress false |
| C1 Content from Andrew's CV | site-builder | done | 3 | docs/checks/C1/attempt-3.md | PASS_WITH_NOTES: 458 unit tests, 291 Python tests, 115 browser tests, eight Lighthouse routes at median 100, 64 screenshots reviewed. Earlier reports redacted. Its checked OwlPath URL was omitted from initial integration and restored in F9-R2. |
| F9 Final audit | checker | done | 3 | docs/checks/F9/attempt-3.md | PASS_WITH_NOTES: all gates pass. Lighthouse /rising-water/ image-aspect-ratio note, with scores within budget. See docs/checks/F9/summary.md. |
| Issue #40 Colorado explorer live reduced motion | viz-builder | done | 1 | docs/checks/Issue40/attempt-1.md | PASS: live pause and explicit resume in Chromium and WebKit |

States: todo · building · checking · done · blocked

## Proposed features after F9

F9 has passed. The following plan follows the order of the megaprompt's stretch items. Andrew approved all four on 2026-11-24.

| Feature | Spec item | State | Scope |
|---|---|---|---|
| CI1 Fix failing GitHub CI | site-builder | done | 1 | docs/checks/CI1/attempt-1.md | PASS_WITH_NOTES (`7e9b745`): real a11y bug: Chromium doesn't scroll partly clipped focused links; focusin fix + stricter tests. Script is inlined and CSP-hashed. Unit tests in tda flood/properties can time out under heavy load. |
| F10 Extra hero modes | S1 | done (attempt 2 PASS_WITH_NOTES, `0454256`, docs/checks/F10/attempt-2.md) | Add Dye spill, Fractal pond, Random rivers, and Collatz delta to the hero. |
| F11 Islands barcode | S2 | F11a engine done, PASS_WITH_NOTES (docs/checks/F11a/attempt-1.md, `248ebae`); F11b done (`0dd1ea1`), PASS_WITH_NOTES (docs/checks/F11b/attempt-2.md) | Show when islands appear and disappear during flooding using an H1 barcode. |
| F12 Basin mask | S3 | F12a done, PASS_WITH_NOTES (docs/checks/F12a/attempt-1.md, `4c32017`); F12b done (`f0060bb`), PASS_WITH_NOTES (docs/checks/F12b/attempt-1.md) | Add an optional explorer mask using USGS Watershed Boundary Dataset regions 14 and 15. Document the coverage gap in Mexico. |
| F13 Place labels | S4 | F13a done (`7aa2244`), PASS_WITH_NOTES (docs/checks/F13a/attempt-1.md); F13b done (`aa6b3da`), PASS_WITH_NOTES (docs/checks/F13b/attempt-2.md) | Add explorer place labels using coordinates from USGS GNIS and cite the source. |
| F14 Homepage animation toolbar | Andrew approved option 1 | done (`30db9ce`), PASS_WITH_NOTES (docs/checks/F14/attempt-1.md) | Visible Animation dropdown and Settings button above the hero canvas. |
| CI2 TDA timeout fix | CI run #35 | done (`cc75f4d`), PASS_WITH_NOTES, hosted #37 superseded | Preserve the existing randomized checks and stop timing out under GitHub runner load. |
| F15 Footer credit | Andrew requested removal | done (`9f28641`), PASS (docs/checks/F15/attempt-1.md) | Disable the existing footer credit profile flag. |
| F16 Personal portfolio project | Andrew confirmed | done (`49befc5`), PASS_WITH_NOTES (docs/checks/F16/attempt-1.md) | List the current website in the Garden and CV. |
| F17 Garden nav and order | Andrew requested | done (`51133cd`), PASS_WITH_NOTES (docs/checks/F17/attempt-1.md) | Add Garden and order the first four links by the homepage sections. |
| F18 Cloudflare-only deployment | Andrew requested | done (`c9047a5`), PASS (docs/checks/F18/attempt-1.md) | Remove only the GitHub Pages deploy workflow. Keep CI. |
| CI3 Place labels on Linux CI | hosted CI 45534748972 | done (`5c54ee2`), PASS_WITH_NOTES (docs/checks/CI3/attempt-1.md) | Priority-1 labels dropped at 375px under DejaVu metrics. Make label layout font-robust. |
| F19a Copy voice | Andrew requested (DECISIONS #85) | done | Attempt 2 PASS (docs/checks/F19a/attempt-2.md). First-person, humanized copy across the site; no new facts. |
| F19b Hero framing | Andrew requested | done | Attempt 2 PASS (docs/checks/F19b/attempt-2.md); hosted candidate CI 45573412148 passed. The hero's first frame reads as terrain plus water, not a brown blur. |
| F19c Visual polish | Andrew requested | done | Attempt 1 PASS (docs/checks/F19c/attempt-1.md). Type scale, spacing, section rhythm, distinct research thumbnails, contact. |
| F9 attempt 4 | checker | done, PASS_WITH_NOTES (docs/checks/F9/attempt-4.md) | Post-stretch baseline before F19. |
| F20 Hero Settings cog | Andrew requested | done | PASS (docs/checks/F20/attempt-1.md); decorative icon with unchanged button behavior. |
| F21 Collatz Steps | Andrew requested | done | 50-step default with 1–120 slider; exact counts through 50, labeled sampling above 50. [PASS](checks/F21/attempt-1.md). |
| F22 Collatz starts at step one | Andrew requested | done | First frame is step 1, including replay and reduced-motion entry. [PASS](checks/F22/attempt-1.md). |
| F23 Collatz default depth | Andrew requested | done | Default and reset 30; slider stays 1–120 and startup stays at 1. [PASS](checks/F23/attempt-1.md). |
| F24 Production delivery | QA-01, 02, 12, 18 (DECISIONS #88) | done | [PASS_WITH_NOTES](checks/F24/attempt-1.md). Production origin at build, Worker redirects, branded 404, analytics CSP, post-deploy smoke check. |
| F25 Shell, Settings sheet, Garden | QA-03, 11, 16 (shell), 17 | done | [PASS_WITH_NOTES](checks/F25/attempt-2.md) (attempt 1 FAIL). Sheet focus containment/inert/return, Back focus, no-JS controls, Garden type chip. |
| F26 Hero playback and a11y | QA-04, 05, 09, 13, 14, 15, 16 (hero) | done | [PASS_WITH_NOTES](checks/F26/attempt-1.md). Motion changes, manual pause across modes, live summary, 320 px selector, hit-testing, URL sync. |
| F27 Explorer focus, touch, keyboard, no-JS | QA-06, 07, 08, 10 | done | [PASS_WITH_NOTES](checks/F27/attempt-1.md). Show moves focus, sticky tap readout, keyboard cell inspection, no-JS fallback. |
| F28a Motion and feel audit | Emil skills (DECISIONS #89) | done | [audit](checks/F28a/audit.md): 10 findings, 12 plans; triage DECISIONS #90. |
| F28b Shell and content feel | F28a plans 01–08, 10, 11 | done | [PASS_WITH_NOTES](checks/F28b/attempt-2.md) (attempt 1 FAIL: WebKit Tab into the closing panel + 3 test bugs). `b014217`, PR #6. |
| F28c Hero and explorer UI feel | F28a plans 09, 12 | done | [PASS_WITH_NOTES](checks/F28c/attempt-1.md). `869cec0`, PR #5. |
| F28d NumberFlow readouts | optional | dropped | DECISIONS #90: readouts are continuous; guarded as plain text by plan 12. |

## Post-F19 audit

| F9 attempt | State | Verdict | Audited source |
| --- | --- | --- | --- |
| 5 | Blocked on last-two-version Chrome, Firefox and real Safari/iOS coverage | FAIL ([report](checks/F9/attempt-5.md)); exact hosted CI passed | `680aeac` |

## Portfolio scroll motion

| Feature | Owner | State | Attempt | Last report | Notes |
|---|---|---|---|---|---|
| F30 Scroll motion foundation | site-builder | done | 1 | [PASS_WITH_NOTES](checks/F30/attempt-1.md) | [Plan](builds/F30/plan.md). Merged through PR #24. |
| F30 Basic reveals (checkpoint 2) | Control | done | 3 | [PASS](checks/F30/attempt-3.md) | Attempt 2 failed on e2e helpers that waited on scroll-driven animations. |
| F30 Staggered lists and cards (checkpoint 3) | site-builder | done | 4 | [PASS](checks/F30/attempt-4.md) | Recent work citations and Research cards on Home and the Research index. |
| F30 Recent work pin (checkpoint 4) | site-builder | done | 5 | [PASS](checks/F30/attempt-5.md) | Desktop heading pins within the existing citation row and clears the settings header. |
| F30 Reading-speed tuning (checkpoint 5) | site-builder | done | 9 | [PASS](checks/F30/attempt-9.md) | Merged in PR #31 after hosted CI passed. |
| F30 Final verification (checkpoint 6) | site-builder, checker | done | 10 | [PASS_WITH_NOTES](checks/F30/attempt-10.md) | [Maintenance guide](builds/F30/guide.md). All five mobile Lighthouse comparisons matched baseline. Physical phone frame timing remains unmeasured. |
