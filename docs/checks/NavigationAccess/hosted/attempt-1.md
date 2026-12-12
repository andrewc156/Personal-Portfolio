# Check report — NavigationAccess release supplement — attempt 1

**Verdict — PASS.** All six remaining local mobile Lighthouse budgets and both browser journeys passed for `3953db2` on the [hosted Worker preview](https://911729ce-personal-portfolio.chinceaandrew509.workers.dev/).

**Local budgets.** Three runs per route on the existing build passed. Number theory, spectral fractals, Garden, CV and About scored 100 for performance. Rising water scored 96 and transferred 779,580 bytes in total. All 18 runs scored 100 for accessibility, best practices and SEO, with zero CLS and zero third-party transfers. Script transfer peaked at 26,871 bytes.

**Hosted checks.** Chromium and WebKit each loaded seven documents with HTTP 200 and a Content Security Policy header. Each loaded 20 scripts with no page errors, console errors, CSP violations or outbound requests.

- Reload preserved the open drawer and seed 6827. The map remained clear of the drawer. Escape returned focus to each opener, and Research preserved `?seed=6827#research`.
- Mission led to RiverNets and Results. The breadcrumb reached the research index, with correct current navigation and all three topics in its description.
- Garden Back and Forward moved focus to the changed filter when the focused link disappeared and preserved focus on a surviving paper. The CV repeated the RiverNets comparison, showed three contact links and hid the header on a white print page.
- After Rising water loaded, ArrowRight changed the level from 1,603.0 m (5,259 ft) to 1,604.4 m (5,264 ft). The slider’s `aria-valuetext` matched the visible readout at both levels.

Physical testing remains open in #8 and #12.

**Post-merge — PASS.** Only tracking documents changed between `3953db2` and `7283941`. The three batch entries agree with the local merge history and linked reports. [Production](https://andrewchincea.com/) passed all 190 smoke checks across nine sitemap pages, headers, caching, redirects, error handling and grid integrity. All ten pages, including the 404, matched the checked build’s normalized body markup, descriptions, inline styles and asset references. Nine referenced build assets and seven Colorado data files matched byte for byte.
