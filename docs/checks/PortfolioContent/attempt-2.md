# Check report — Portfolio content — attempt 2

**Verdict — PASS.** The print fix resolves the only blocker from [attempt 1](attempt-1.md). The complete candidate passes #82, #86, #87, #89 and #91.

**Gates.** Astro checked 170 files with zero diagnostics. Lint, 920 unit tests, the 10-page build and all 51 Chromium cases in `academic-cv.spec.ts` and `site.spec.ts` passed, including both axe themes. The retry changed only CV print rules and their regression test. Attempt 1 covers the unchanged Python checks, 37 links, content checks and 12 Lighthouse runs that scored 100 in all four categories. TDA and data checks do not apply.

- **#86 print.** Chromium printed US Letter and A4 with background graphics enabled. Each saved theme ran against the opposite system preference. I inspected all 12 pages rendered at 72 dpi. Every pixel in the outer 40 points on all four edges was white. Each format produced three pages with identical pixels across the two saved themes. Andrew’s full name, email, GitHub and LinkedIn appeared on page one. Site navigation, theme controls and footer were absent. Headings stayed with their content, short citations remained intact and the RiverNets position continued between bullets.
- **#86 screen.** Returning to screen restored the saved theme, header, theme toggle and footer. All eight CV sections remained visible with no PDF link. Six full-page views at 375 × 812, 768 × 1024 and 1280 × 800 passed visual inspection in both themes without horizontal overflow.
- **#82, #87, #89 and #91.** Repeated browser tests passed for Garden focus during history changes, linked and plain rows on touchscreens, four useful homepage destinations without scripts and consistent station comparisons on the CV and research page.

**Local evidence.** The ignored print and screen captures are under `docs/checks/PortfolioContent/attempt-2/`.
