# Decisions log

Decisions Control made without asking Andrew (spec §1.5, §9.6). Newest last.

## Phase 0
1. **Git remote and pushing (Andrew's explicit override).** Repo was already on `main` with `origin` = github.com/andrewc156/Personal-Portfolio (public). Control pushes `origin main` after every commit, never force-pushes. Still no deploy, `wrangler login`, other remotes, or Cloudflare connection.
2. **Toolchain.** Node 26.13.0 / npm 11.20.0, Python 3.13.9, git 2.47.0. `.nvmrc` = `26` (current Node LTS line).
3. **Astro 7.4.13**, minimal template, `astro/tsconfigs/strict`. Scaffolded in a scratch folder and copied in with no overwrites (create-astro refuses non-empty dirs). Template README not copied.
4. **npm 11 install-script gating.** Approved install scripts for `esbuild`, `workerd`, `fsevents` (recorded in `package.json` `allowScripts`); Vite and wrangler need them.
5. **`site` fallback.** `astro.config.mjs` uses `SITE_URL`, falling back to `http://localhost:4321` so local builds produce well-formed canonical/sitemap URLs. Cloudflare must set `SITE_URL`.
6. **`trailingSlash: 'always'`, `build.format: 'directory'`** to match the `/garden/`-style routes in spec §5 and Cloudflare Pages' directory serving. Astro emits `404.html` at the root, which Pages serves for unknown routes.
7. **Extra devDependencies:** `typescript-eslint` and `@typescript-eslint/parser` (needed for ESLint flat config over TS/Astro).
8. **Extra npm scripts:** `pytest` (used by `verify`) and `format` (prettier --write). `lint` = ESLint + `prettier --check` on src/tests/e2e/scripts.
9. **Lighthouse CI** uses Playwright's Chromium (`chromePath` from playwright-core) unless `CHROME_PATH` is set. URLs default to `/` and `/404.html`; override with `LHCI_URLS=/,/garden/,…`. Performance is a warn-level assertion at 0.9 because `/rising-water/` has a lower budget (≥ 80); the checker compares per page against §7. *Superseded by #95.*
10. **linkinator** skips every non-localhost URL, so it checks internal links only. External links are reviewed separately as warnings.
11. **Vitest** `passWithNoTests` so `npm test` is green before F3 adds tests. Note: `pytest pipeline` exits 5 ("no tests collected") until F3/F4a add tests; checkers should record it as n/a until then.
12. **Python deps installed fine:** numpy 2.5.5, rasterio 1.5.2, gudhi 3.13.0, ruff 0.17.6. No GUDHI fallback needed.
13. **Gitignore additions** beyond §9.1: `.claude/scheduled_tasks.lock`, `.claude/settings.local.json`, Python caches, `.DS_Store`.
14. **Agents.** `.claude/agents/*.md` copied verbatim from spec §8.3. This session spawns `general-purpose` agents with the role body pasted in (new agents folder loads only next session).

## F1
15. Added `yaml@^2.9.1` as an explicit dependency (F1 request: `src/components/site/profile.ts` imports it).
16. Deleted template `public/favicon.ico` (unlinked Astro logo; `public/favicon.svg` is the site icon).
17. Builder self-check screenshots (`docs/builds/**/*.png`) are gitignored like checker screenshots.
18. **F1 check found Phase 0 harness bugs (fixed by Control):** `astro preview` in Astro 7.4 backgrounds itself under agent detection, so `playwright.config.ts` webServer now runs `npm run preview -- --port 4321 --ignore-lock`. linkinator 8.1.0 scans 0 links in local-directory mode, so `npm run links` is now `node scripts/check-links.mjs` (Control-owned): starts preview on 4321, crawls it with `linkinator.config.json` (skips non-localhost URLs), stops the server.
19. F1 attempt 1 FAIL was test-only (5/28 e2e failures from bugs in e2e/shell.spec.ts); returned to site-builder as attempt 2.
## F1 (cont.)
20. Raw Lighthouse JSON/HTML reports under docs/checks/ are gitignored; scores are recorded in each check report.

## F2 (builder decisions, accepted by Control)
21. Research slugs: `water-quality`, `tda-rivernets`, `number-theory`, `spectral-fractals`.
22. Research areas are not drafts (their one-liners are [C]); [A] parts are optional empty fields that don't render.
23. Rising water project: not a draft, no date yet (date optional for projects). Control sets `date` when F6 passes (via the F2 owner).
24. OwlPath is `draft: true` (status, link and date are [A]).
25. Fractal poster lists Andrew as sole author (§3 names no coauthors) — flagged for Andrew.
26. Garden/CV sort: undated (ongoing) items first, then newest first. Drafts with an empty title show "Title needed", dev only.
27. Number-theory one-liner: "One preprint, with a second paper in progress." ("expected early 2027" omitted until Andrew decides whether to list it).
28. Request to let F2 own `tests/unit/content/**`: deferred — e2e covers thumbnail determinism; revisit if a checker asks for unit tests.
29. `/about/` has no link from header/footer/home: assigned to F7 (Control will list Footer.astro for F7).

## F3
30. Added npm script `bench:tda` = `node scripts/bench-tda.mjs` (F3 optional request).
31. F3 API additions beyond §6.2 accepted: `Bar.mergedInto` (absorbing lake's birth cell, for the F6 info card) and `MergeEvent.type` ('birth' | 'merge').
32. Checker order: F4a → F3 → F2 (F3 unblocks F4b and F5; nothing waits on F2 until F7).

## F4a
33. F4a PASS_WITH_NOTES. Notes 1–3 (half-pixel offset range wording, unsourced "2021 release", unsourced vertical accuracy) go to the data-engineer as part of F4b, before F6 renders "About the data" from meta.json.

## Phase 3 scheduling
34. F4b starts now (pipeline-only, can't disturb the F2 site build). F5 starts after the F2 check finishes, because F5 edits src/components/hero/** which the F2 checker's build includes.

## F4b
35. barcode.json stores exact float32 heights (not rounded to 0.1 m): 33.5 KB, and F6 can check `b[k] === heights[bi[k]]` strictly. Accepted.
36. barcode.json adds column `mi` (mergedInto birth cell; essential bar di = mi = -1). Accepted (consistent with #31).
37. Geography finding for F6 copy: 6 of the top-10 lakes are valleys closed only by the rectangle's east/north edges; #5–7 are open-pit mines (surface-model depressions). Bonneville/Great Salt Lake is rank 3; Great Divide Basin is present but rank 47. F6 must not claim more than docs/data.md supports.

## F2 attempt 1 FAIL
38. F2 FAIL (all 7 criteria pass; hard gate failed on F1's `e2e/shell.spec.ts:150` anchor-scroll race exposed by real home content, plus "or theCV" on /about/). For attempt 2 Control assigns `e2e/shell.spec.ts` to the F2 site-builder (F1 is done; same role owns both).
39. F2 attempt 2 also takes cheap non-blocking notes: neutral draft descriptions (collaborators only in authors), Garden lede wording vs sort order, chip-group alignment at 768 px.
40. Parallel now: F2 builder (attempt 2), F4b checker (data-only, no site build), F5 builder (hero files only). F5's checker will wait until F2 is done.

## F2 attempt 2
41. Scroll-settle rule for e2e: `scrollY` unchanged for 150 ms, polled every 50 ms with a synchronous `waitForFunction` predicate (Promise/rAF predicates resolve early in headless Chromium). Garden filter groups: fixed 8.5rem label column from 40.0625rem up, stacked below.
42. tsconfig `exclude` adds playwright-report, test-results, .lighthouseci, docs/checks/tools, pipeline (keeps `astro check` to project code).
43. Because F5 is editing hero files in parallel, the F2 attempt-2 check runs in an isolated snapshot (git worktree of HEAD + F2's changed files), so a half-built hero can't affect F2's verdict.

## F4b
44. F4b PASS_WITH_NOTES. Notes 1 (primary-source LANDMARKS coords) and 3 ("≈ 40 m" vs "about 34–46 m") are deferred to the data-engineer in the F9 fix round unless F6 needs them sooner; neither changes any conclusion.

## F2 done
45. F2 PASS_WITH_NOTES (attempt 2). For F7: tighten the anchor test (target top near viewport top), fix /garden/ meta description to match visible types, add /about/ footer link (#29).
46. F5 attempt 1 FAIL (readout throttle/staleness, clipped highlight readout). Returned to the same viz-builder (context retained) as attempt 2 with notes: edge marker clipping, strip aria-label per view, aria-keyshortcuts completeness, e2e 500 ms timing from navigation.
47. F5 PASS_WITH_NOTES (attempt 2). Notes 1–3 (pit/pass overlap, NBSP before units, destroy() timers) deferred to the viz-builder in the F9 fix round. Raw Lighthouse folders docs/checks/**/lh/ gitignored.
48. F6 also owns tests/unit/viz/explorer/** (Control-assigned, for unit tests of explorer logic). F6 may import, not edit, src/lib/viz/common/**.
49. F6 attempt 1 FAIL (explorer renders unverified data on mismatch). Returned to the same viz-builder as attempt 2, with notes: Lighthouse perf headroom (one 54 run from a long compute task + hillshade LCP), rounded corners clipping corner cells, lede overstatement.
50. F6 PASS_WITH_NOTES (attempt 2). Lighthouse protocol for F7/F9: one discarded warm-up run, then judge on the median of ≥ 3 runs. F6 notes 2–3 (e2e for size/barcode rejection; hide map hint in error state) and the optional Worker go to the viz-builder in the F9 fix round.
51. Rising water project date set to 2026-11 (the month F6 passed, per §3) — done as part of F7 by the site-builder (content file owner).
52. F7 extra owned files (Control-listed fixes): src/layouts/BaseLayout.astro (include Seo.astro in <head>), src/components/site/Footer.astro (/about/ link), src/pages/garden/index.astro (meta description), e2e/shell.spec.ts (anchor test: target top near viewport top), src/content/work/project-rising-water.yaml (date 2026-11), new e2e/seo.spec.ts.
53. 404 page: no `noindex` (Control's earlier instruction reversed). §7 requires SEO ≥ 95 on every page; noindex scores ~69. The HTTP 404 status Cloudflare Pages returns already keeps it out of indexes. lighthouserc unchanged.
54. F7 PASS_WITH_NOTES. Footer wrap at 375 and home description deferred to F9 fix round (site-builder) if the auditor flags them.

## F8
55. CSP hashes are computed from the built HTML, not typed by hand: F8 adds scripts/write-headers.mjs (F8-owned) that reads public/_headers and fills in sha256 hashes for every inline <script>/<style> found in dist/, writing dist/_headers. Control will change `build` to `astro build && node scripts/write-headers.mjs` when F8 reports.
56. For F8 self-checks only, the site-builder may run the header script against the existing dist/ and `npx wrangler pages dev dist --port 4408` (local, no login). The checker still does the authoritative build and verification on 4321.

## GitHub Pages test deploy (Andrew's explicit request)
57. Andrew turned on GitHub Pages (source: GitHub Actions) as a test host before Cloudflare, and asked for the site to deploy there. This is his explicit OK to deploy to GitHub Pages only (not Cloudflare). Control added `.github/workflows/deploy-gh-pages.yml` (push to main → build with SITE_URL=https://andrewc156.github.io, BASE_PATH=/Personal-Portfolio/ → actions/deploy-pages). Site URL: https://andrewc156.github.io/Personal-Portfolio/.
58. `astro.config.mjs` reads `base` from BASE_PATH (default '/'), so Cloudflare and local builds are unchanged. Task D1 (site-builder) makes every internal link, asset path and fetch base-aware. The workflow is pushed only after a checker passes D1, so the first deploy isn't a broken site.
59. GitHub Pages limits (documented, accepted for a test host): `_headers` is ignored (no CSP/caching headers there); robots.txt under a sub-path is not read by crawlers; canonical URLs point at the github.io sub-path while it's the host.

## F8
60. `build` = `astro build && node scripts/write-headers.mjs` (F8 request 1): dist/_headers gets CSP hashes for every inline script/style from the built HTML.
61. `.nvmrc` pinned to the full version 26.13.0 (F8 request 2) so Cloudflare's build image and actions/setup-node both resolve it unambiguously.
62. CSP uses `'unsafe-hashes'` with exact hashes only because Explorer.astro has `style=""` attributes and one `onsubmit="return false"`; injected code is still blocked. F9 fix round (viz-builder): replace the inline handler with addEventListener and move style attributes to CSS/CSSOM (keep the map aspect-ratio in CSS to protect CLS), which drops 'unsafe-hashes' automatically.
63. Check order: D1 (GitHub Pages base path) check first, then F8 check, because both build the site and D1 is still editing src/.
64. tests/unit/url.test.ts added (D1 builder's helper test, placed by Control). D1 check runs before F8's.
65. D1 PASS_WITH_NOTES. Control bumped the Pages workflow to checkout@v7, setup-node@v7, upload-pages-artifact@v5, deploy-pages@v5 (current majors; inputs verified in each action.yml) and set cancel-in-progress: false. The D1 commit excludes package.json's build-script change and all F8 files (unchecked); they ship with F8.
66. GitHub Pages test deploy is live: https://andrewc156.github.io/Personal-Portfolio/ (run 45474947932, build+deploy green). Live browser check: hero draws, explorer '600 of 600 bars identical', 0 console errors, 0 failed or third-party requests.
67. F8 PASS_WITH_NOTES. Control fixed the stale .nvmrc sentence in docs/deploy.md (now 26.13.0, per #61) before committing — wording only.

## C1 — content update from Andrew's CV (2026-11-24)
68. Andrew supplied his CV (PDF, uploaded in the session; kept out of the repo) and asked to update the site with it. Facts in it are now [C]. His answers: NO phone number on the site; NO CV PDF download for now; MERGE "Water quality" and "TDA: RiverNets" into one research area; advisors named only on their research entries/CV entries, NO References section.
69. C1 (site-builder) runs in an isolated git worktree because the F9 audit is building the main tree. After C1's check passes, Control merges it into main; F9's content findings are then re-checked in the fix round.
70. CI run 45476952307 (ubuntu): all of `npm run verify` passed except Lighthouse CLS on `/` = 0.21 (> 0.05). Locally ≈ 0.0001. Sent to the F9 auditor to diagnose; fix goes to the owning role in the fix round.
71. C1 built (worktree .claude/worktrees/agent-a302a2e8cd44f54ea, branch worktree-agent-a302a2e8cd44f54ea). Research slugs are now `water-quality`, `number-theory`, `spectral-fractals` (supersedes #21 per #68). Control applied C1's requests in the worktree: e2e/shell.spec.ts footer test now expects the Source link (repo URL); e2e/headers.spec.ts drops /research/tda-rivernets/.
72. Main tree: tsconfig/eslint/prettier ignore `.claude/` (worktrees live there); .gitignore adds symlink forms `node_modules` and `pipeline/.venv`.

## F9 fix round 1
73. F9 attempt 1 FAIL: one blocking fix (font-swap layout shift, CLS up to 0.21 with a wide fallback font; site-builder). Fix round 1 runs three builders in parallel on disjoint files: site-builder R1 (font CLS + footer wrap + home description), viz-builder R1 (drop 'unsafe-hashes', marker overlap, NBSP, destroy() timers, explorer e2e rejection cases, error-state hint), data-engineer R1 (LANDMARKS from USGS GNIS/MRDS, data.md wording). Garden lede note dropped: with C1, OwlPath is an ongoing project, so "Ongoing projects come first" is now accurate.
74. Meanwhile the C1 checker verifies the CV content in its worktree. Integration order: merge C1 → commit fix-round changes → F9 attempt 2 (fresh checker) on the merged main → push.
75. F9-R1 viz-builder done (docs/builds/F9-R1/viz-builder.md): no inline style/on* attributes left, so write-headers drops 'unsafe-hashes'. After merging C1, Control updates e2e/headers.spec.ts:154–176 (rename, fix comments, assert no 'unsafe-hashes' in the CSP) — deferred to avoid a conflict with C1's edit of the same file.
76. C1 attempt 1 FAIL (two CV bullets regrouped facts; contact rows misaligned at 375). Returned to the same builder in the worktree as attempt 2, plus superscript 'th', NBSP in R² values, Position line width. F9-R1 data-engineer done (USGS GNIS/MRDS landmarks; Ray, Mission, Chino, Bagdad confirmed open pits; data bytes unchanged).
77. C1 attempt 3 PASS_WITH_NOTES. Its checked OwlPath URL delta was accidentally omitted when integrating the snapshot. F9 attempt 2 exposed the omission. The site-builder re-applied the verified URL from the CV in F9-R2. The privacy matcher and historical report redactions are present in C1 commit be62c1e.

77. C1 attempt 3 passed with notes. The supplied CV page-two annotation provides OwlPath URL https://andrewc156.github.io/OwlPath/. The C1 test uses a generic phone-format matcher. Historical attempt 1 reports are redacted; attempt 2 report documents the failure without private digits.

78. F12a (S3 basin mask): the WBD 2025-01-08 release covers Mexico in region 15 (INEGI-harmonized units), so the spec's "coverage gap in Mexico" premise doesn't hold for this release. Only 4 south-west cells fall in no WBD unit, and those are documented in docs/data.md. Control keeps the spec definition HU-2 14 ∪ 15 as built, including HU-4 1508 "Sonora" (drains to the ocean or a closed basin, not to the Colorado) and the Great Divide Closed Basin. Andrew can choose to exclude 1508 (see QUESTIONS.md). F12b copy must not say "US portion only". Suggested label: "USGS Watershed Boundary Dataset regions 14–15", with the credit line from basin-mask.json. Andrew confirmed on 2026-11-24 to keep 14 + 15 as built.

79. CI: the "Headers and CSP under wrangler pages dev" step had never been reached, because `npm run verify` always failed earlier. Once CI1 fixed that, the step failed with "http://localhost:4321/ is already used": Playwright starts its preview webServer even when the headers spec targets wrangler on 8788, and an earlier verify step (probably scripts/check-links.mjs, which kills `npx` but may orphan `astro preview`) left 4321 bound. Control changed playwright.config.ts so that HEADERS_BASE_URL or PW_BASE_URL skips the webServer, and PW_BASE_URL sets baseURL (this also delivers the builders' request for running specs against a 44NN dev server). Verified locally: headers.spec 8/8 against wrangler while 4321 was occupied. The possible orphan in check-links.mjs is noted as a follow-up.

80. F12b (S3 explorer mask): the basin mask is display-only. Lakes and the barcode stay computed on the whole grid per §6.1, and the lakes table gets a "Pit in basin" marker column (shown when the mask is on) rather than a filter. The new URL hash state is `#mask=basin`. Section anchors such as `#lakes` are left untouched, so old links still behave. The public coverage wording in basin-mask.json is being made reader-facing as part of F13a attempt 1 (data-engineer), with no change to basin-mask.bin.

81. Andrew approved the F11b explainer copy: “An island appears when rising water cuts a hill off from land connected to the edge of the grid. It disappears when its last dry cell goes underwater. Each bar spans those two water levels.” Use this approval for the islands strip.

82. Andrew chose option 1 for homepage discoverability. F14 adds a compact toolbar above the hero canvas with the Animation selector and a labeled Settings trigger for the existing panel.

83. Andrew requested the footer credit removal (F15), the Personal portfolio project entry (F16), and a Garden header link with the section anchors in homepage order (F17). The header order is Mission, Work, Research, Open science, Garden, Rising water, CV.

84. Andrew requested GitHub Pages uploads stop in favor of Cloudflare only (F18). Remove the additional GitHub Pages deploy workflow while keeping CI and base-path compatibility.

85. Andrew asked for a better site vibe (2026-11-25). His choices: (a) copy in the first person, warm but academic ("I study… I'm interested in…"), edited with the humanizer rules (no AI-isms) and no new facts; (b) visual polish within the current design system (type scale, spacing, hero framing, distinct research thumbnails, contact and section rhythm), with no redesign of tokens, fonts or accent; (c) no new personal content, since he skipped that question. The work runs after the F9 attempt-4 baseline audit and is followed by a fresh F9 re-audit. Planned features: F19a copy voice (site-builder), F19b hero first frame and framing (viz-builder), F19c visual polish (site-builder, after F19a).

86. New confirmed fact from Andrew (2026-11-25), in his words: "I am interested in PhD's and Mathematics and Data Science REUs." F19a may say that he's interested in PhD programs and in mathematics and data science REUs. It must not say he is applying, name a field or schools for the PhD, or give dates. Suggested placement: the Mission or About copy, and/or near Contact (for example, "I'm interested in math and data science REUs and PhD programs. If you run one, I'd like to hear from you."). The wording is the builder's; the substance must stay exactly this.

87. F19b hero changes, under Andrew's polish brief (#85). They supersede the matching parts of spec §6.3:
- playback starts part-way up the rise, at a deterministic level picked from the engine bars, so the first frame shows several lakes; loops and replays still start from the bottom; reduced motion keeps a static frame at 45%;
- the default bar cap drops from 30 to 12;
- the map is 16:9 (was 2:1) and the barcode strip is shorter;
- hovering or tapping a lake on the map highlights its bar;
- relief shading is stronger.
The hero caption becomes "Water rises over a random landscape. Lakes form in the valleys, and when two meet, the older one carries on. The barcode gives each lake a bar from the level where it forms to the level where it merges." This supersedes the caption quoted in §6.3; the spec file itself is left unedited. The copy is unconfirmed until Andrew approves it.

88. F23 production QA fixes (2026-11-25, `docs/qa/f23-production/report.md`, 18 findings). Andrew's choices:
- **QA-18 analytics: keep Cloudflare Web Analytics.** This supersedes the spec's "no trackers or third-party runtime requests" rule for this one beacon only. The CSP allows `https://static.cloudflareinsights.com` in `script-src` and `https://cloudflareinsights.com` in `connect-src`, nothing broader. No other third-party requests are allowed.
- **QA-12 host/scheme normalization: use a Worker script** in the repo. It permanently redirects `http://` and `www.` to `https://andrewchincea.com`, preserving path and query, and otherwise serves the static assets. Because `_headers` does not apply to Worker-generated responses, the Worker must attach the same security and cache headers itself.
- **Worker name is `personal-portfolio`** (for `wrangler.jsonc`). The Workers Builds deploy command stays `npx wrangler deploy --assets ./dist --compatibility-date 2026-11-23` unless the builder proves it must change; wrangler reads `assets.not_found_handling` from the config file even when `--assets` is passed (checked in wrangler's `resolveAssetOptions`).
- **QA-01 localhost metadata:** Workers Builds separates build variables from runtime "Variables & Secrets"; a runtime `SITE_URL` never reaches `astro build`. The build falls back to `https://andrewchincea.com` when `WORKERS_CI` or `CF_PAGES` is set, and fails rather than emit localhost URLs in a Cloudflare build.
- Control's calls on low-stakes options: QA-15 syncs the URL with `history.replaceState` (no new history entries); QA-17 shows unsupported Type deep links as an active chip with a clear action.
- Split: F24 delivery (site-builder), F25 shell/settings/Garden (site-builder), F26 hero (viz-builder), F27 explorer (viz-builder). Disjoint file sets, built in parallel; one checker run then verifies all four.

89. F28 natural UI pass (2026-11-26, Andrew asked for a more natural-feeling UI, using his list of UI libraries; plan in docs/builds/F28/plan.md).
- **Adopted:** Emil Kowalski's design-engineering skills (MIT), vendored unchanged at `docs/design-skills/emil-kowalski/` from upstream commit `64eb3de`: emil-design-eng, improve-animations, review-animations, remove-animations, animation-performance, mobile-native. They sit under docs/ rather than `.claude/skills/` because AGENTS.md keeps `.claude/` off limits. Repo rules override them (see that folder's README).
- **Conditional:** NumberFlow (`number-flow`, the framework-free web component, about 5.2 KB gzip) for discrete explorer readouts only, as F28d, if the F28a audit supports it. Control adds the dependency and a `style-src` hash for its constant shadow-root `<style>`. No `'unsafe-inline'`.
- **Rejected:** shadcn/ui, Radix, Base UI, Sonner, Vaul, cmdk, Magic UI, Aceternity UI, RareUI and 21st.dev all need React (and mostly Tailwind/Motion); spec §7 says no UI framework and plain CSS. Beautiful UI targets AI-chat interfaces. Radix, Base UI and Vaul may be read as behaviour references only. The `pick-ui-library` skill isn't vendored because its picks are React libraries.
- **Scope:** feel, not look. Colours, fonts, accent, layout and copy stay as in DECISIONS #85; any audit plan that would change them needs Andrew. Reduced motion means no movement. The settled F25, F26 and F19b behaviours stand.
- **Split:** F28a read-only audit (checker role) → Control triage (#90) → F28b site-builder and F28c viz-builder in parallel (disjoint paths) → optional F28d NumberFlow (viz-builder) → one fresh checker → per-feature commits through hosted CI.

90. F28a triage (2026-11-26; audit docs/checks/F28a/audit.md: 10 findings, 12 plans).
- **Accepted, site-builder (F28b):** 01 motion tokens, 02 interruptible Settings drawer/sheet transitions, 03 hover only on devices with a mouse, 04 press feedback and no tap flash, 05 theme switch without transitions, 06 reduced motion turns transitions off, 07 `svh` body min-height, 11 Garden don't-animate guards. Order: 01 first, since 02 and 04 depend on it.
- **Accepted, viz-builder (F28c):** 12 readout don't-animate guards.
- **Pending Andrew (they change the look):** 08 and 09 (16 px control text on touch devices only), 10 (dim layer behind the phone sheet), and the `viewport-fit=cover` observation (layout on every page; needs a real iPhone).
- **F28d NumberFlow dropped:** the audit found the readouts change almost entirely every frame or every input; the only discrete case is selecting a lake. Plan 12 locks them as plain text. The #89 conditional adoption ends here; no dependency gets added.
- **theme-color meta rejected:** Safari already tints from the page background, and a fixed value would fight the manual theme toggle.

91. Andrew's calls on the F28 look items (2026-11-26).
- **Approved:** plans 08 and 09 (16 px control text, on touch devices only, e.g. `@media (pointer: coarse)`; desktop unchanged) and plan 10 (dim layer behind the phone Settings sheet only; the wide drawer stays undimmed).
- **Deferred:** `viewport-fit=cover`, until it can be checked on a real iPhone. It's out of F28.
- So F28b = plans 01–08, 10, 11 (site-builder) and F28c = plans 09, 12 (viz-builder), built in parallel.

92. F28b attempt 1 FAIL, F28c PASS_WITH_NOTES (2026-11-26; docs/checks/F28b|F28c/attempt-1.md).
- **Approved:** the site-builder may edit `src/components/site/settings.ts` for checker fix 1: set `panel.inert = !open` before `panel.hidden`, so WebKit can't Tab into the closing panel during the 200 ms exit. This lifts plan 02's "don't touch settings.ts" for this line only; it stays in site-builder ownership.
- **F28b attempt 2:** checker fixes 1–4. Fixes 2–4 are test bugs: minified token strings, a duration read in seconds vs. ms, and a press test that depends on timing.
- **F28c** is committed on its own through a candidate branch. Its checker run with only the F28c diff applied: 133 passed; the only failures are the local hero p95 tests, which fail on the pre-change build too, so hosted CI decides.
- **Logged, not in F28:** a WebKit Tab-wrap leak in the Settings sheet that already exists before F28 (QA-19), and /rising-water/ light-theme mobile Lighthouse performance at 81 against the 80 budget (no change from F28; watch it).

93. Andrew confirmed the [Issue #15 content decisions](QUESTIONS.md) on 2026-11-26.
- Keep “Mathematics, statistics, and water.” and use “How do we measure the structure hidden in water data?” as the hero question.
- Approve the F19a copy, including the contact invitation, and keep the hero keywords, full hero caption and existing social card.
- Soften the light-theme hero relief from #87.
- Rising water is a completed personal project. RiverNets remains Andrew’s main research and is ongoing.

94. Issue #11 Settings drawer exit.
- Keep the wide header pinned until the drawer is no longer rendered. Close semantics and focus restoration take effect as soon as closing starts.
- Run the Settings exit tests in both Chromium and WebKit. The theme switch continues to suspend transitions briefly.

95. Issue #54 Lighthouse budgets in hosted CI. Supersedes the URL default and warn-level performance in #9.
- `npm run lhci` measures every HTML page in `dist/` (index pages plus `404.html`), so new research pages are covered without editing the config. `LHCI_URLS` still narrows a local run; CI never sets it.
- Each route runs three times. Every assertion uses LHCI's `median` aggregation; LHCI's default `optimistic` would grade the best run. A route fails when two of its three runs miss a budget.
- All budgets are errors. Performance ≥ 0.80 on `/rising-water/` and ≥ 0.90 everywhere else. Every page: accessibility, best practices and SEO ≥ 0.95, CLS ≤ 0.05, script transfer ≤ 120 KB, zero third-party requests. `/rising-water/` also has a 3 MB transfer cap. KB and MB are binary: 122,880 and 3,145,728 bytes. LHCI can only assert ≤, so CLS is enforced as ≤ 0.05 against the spec's < 0.05, the same as the earlier config.
- Budgets live in `scripts/lighthouse-budgets.cjs`. `tests/unit/delivery/lighthouse-budgets.test.ts` runs them through LHCI's own assertion engine.

96. Colorado explorer precision and reading order (2026-12-10).
- Andrew authorized the audit fixes and a shorter site while keeping the academic tools, data provenance and public routes.
- Plot final persistence coordinates with a distinct mark for a live water level. A remembered pre-spill footprint uses the last scalar sublevel before the spill elevation. Preserve the same filtration, measured cells, units and infinite component.
- Fold the full ranked table and supporting technical detail with native HTML. Keep the study rectangle, limits of the surface model, construction of the two rasters, source downloads and required Copernicus notice available without JavaScript.
- Describe the southwest tile naming convention and the northwest affine origin separately. Preserve the seven data product hashes and their recorded generator revisions.

97. Homepage and editorial minimization (2026-12-10).
- Andrew selected four primary links and shorter Mission, About and Open science sections. Research, Garden, Rising water and CV occupy the header. About is in the footer. Existing routes, fragments, contact links and academic records stay accessible.
- Rising water is the sole home animation. Retire S1 and the Animation selector, which supersedes F10 and F14. Keep the lake barcode, persistence diagram, islands barcode, seed, playback, thresholds, pacing, palette and all four settings groups. Both the header and the playback row open the same sheet.
- Retire F30 entrances and the Recent work pin. Preserve the WebKit reload/history correction, manual input feedback, the drawer interaction and reduced-motion behavior.
- Show four recent citations on home, use one research list and keep the complete Garden, CV and topic pages. Formulae, data products, citations and the approved F11b islands explanation stay intact.

98. Settings and navigation on smaller screens (#80, #81, #88 and #90).
- The open desktop drawer needs 22rem alongside the 52rem hero. Below 74rem, Settings uses the existing modal sheet. A remembered drawer may reopen alongside the page, but a sheet starts closed after a reload. The viewport policy from decision 91 stays in place pending physical testing.
- Keep the four header links. On home, Research jumps to the section so the terrain and query string survive. From other pages it opens the research index, which is also the destination of the topic breadcrumb. The introduction identifies the undergraduate role and university. Mission links RiverNets to the water-quality study.

99. Academic records and the Colorado explorer (#82–#87, #89, #91 and #92).
- In nested leave-one-station-out validation the best alternatives for specific conductance and pH were the spline GAM and Elastic Net respectively. Both R² values round to 0.02. The CV and research page reuse one result so each comparison keeps its model and evaluation context.
- Keep the CV printable directly from the web page. The print background includes the page margins. The portfolio citation opens the source from Recent work and the published site from the Garden and CV.
- The Worker assigns the binary type only after a successful grid lookup. Compression trials are measurements only. The grid, URL, manifest, loading behavior and published intervals stay unchanged.

100. Portfolio redesign (F31, 2026-12-23).
- Andrew requested a simpler site inspired by his own GitHub homepage. Use an original panoramic landscape, a live title, a short first-person introduction and three projects. Use self-hosted Source Serif 4 for display type alongside IBM Plex. Share the same rhythm, quiet rules, navy ink and teal links throughout the site.
- Keep the public paths, academic entries, research records, filters, theme, printable CV and both water visualizations. Give generated terrain its own page under Rising water. Preserve old shared terrain links and existing home fragments. The settings controls belong with the terrain. These layout changes supersede the home composition in decisions 93, 97, 98 and 99. Keep the approved social card.
- Keep the work archive at `/garden/` and label it Work. The featured projects are Rising water, OwlPath and NYC subway delays. The last project already exists in the collection. Its code destination was verified against Andrew's profile and the repository's README.
- Andrew clarified what RiverNets predicts. Data from monitoring stations lets the team predict water quality at points along a river where there are no sensors. Describe that directly. Preserve the published poster title and the station holdouts used to evaluate the model.

101. RiverNets poster (F32, 2026-12-23).
- Andrew asked to make the poster from his RiverNets repository accessible. Serve the [original KSU Fall Analytics Day PDF](https://github.com/andrewc156/rivernets/blob/a7948e15cfb347f2ceb5339ff085acfd3912c9a6/Analytics_day/poster.pdf) from `/posters/rivernets-analytics-day-2026.pdf` so the link needs no GitHub account or external viewer. Control verified the title, two authors, event, rendered page and Git blob `63862d458dea61c0284b9896df18961048640747`. Keep the PDF unchanged.
- Use the work record to link directly from Work, the water-quality research page and the CV. The PDF has selectable text but no accessibility tags. Offer a short HTML summary beside the research citation. The poster covers four measures at 26 stations. Keep its scope distinct from the broader research and CV description of five measures and 28 stations.
- Chromium requests `/favicon.ico` when displaying a standalone PDF. Supply 16, 32, 48 and 64 pixel versions of the same river and sunset mark in an ICO container. HTML still uses the responsive SVG. This replaces the missing fallback in decision 16 with the portfolio’s own design.

102. Shared link preview (F33, 2026-12-24).
- Andrew asked to update the image that appears when someone shares a link. This supersedes the social card choice in decision 93. Use the river sunset, name and “Mathematics × Data Science” from the redesigned homepage. Keep each page’s own title, description and canonical URL.
- Render one static 1200 × 630 PNG with local artwork and fonts. Open Graph and Twitter share the same image and alternative text. Give the image URL a version so a new fetch can bypass the old cached chart. Keep `/og/social-card.png` working for earlier links.
- The offline generator uses Sharp to compress the rendered PNG. Declare the version already in the lockfile as a direct development dependency so regeneration remains independent of Astro’s and Wrangler’s dependency trees.
