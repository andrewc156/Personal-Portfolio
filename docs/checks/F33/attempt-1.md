# Check report — F33 Shared link preview — attempt 1

Verdict: PASS

## Gates

- ✅ Astro checked 182 files without diagnostics. ESLint, Prettier, all 935 unit tests, 622 Python tests, Ruff and the 12-page build passed.
- ✅ Playwright passed 346 preview tests and 12 local Worker tests. Axe found no serious or critical violations in either theme. All eight header tests passed again with the Worker as the sole header source.
- ✅ Mobile Lighthouse passed all 36 runs. All 48 internal links, visual and content checks passed. TDA and data audits do not apply.

## Acceptance criteria

- **F7.1** Median performance was 98 on the homepage, 90 on `/rising-water/` and 100 elsewhere. Every page scored 100 for accessibility, best practices and SEO with zero layout shift. No page requested the card or third-party assets. The largest measured JavaScript payload including inline scripts was 26,061 bytes gzip.
- **F7.2** All 12 HTML files advertised matching Open Graph and Twitter images and alt text in local, production and `/Personal-Portfolio/` builds. The 11 public canonicals matched the sitemap. The 404 omitted canonical and `og:url`. The local production Worker passed 219 checks.
- **F7.3** `npm run links` passed. Both `/og/social-card.png?v=river` and `/og/social-card.png` returned the same PNG with HTTP 200, a one-day cache lifetime and revalidation. HEAD returned 200 and conditional GET returned 304.
- **F7.4** `node scripts/og-image.mjs --out docs/checks/tools/.pw-results/f33-1/regen.png` reproduced all 284,139 bytes of the 1200×630 PNG offline. I inspected the full image, 380px preview and 195px square crop. Andrew Chincea, “Mathematics × Data Science,” the orange sun and its winding reflection remained visible.
- **F33** I inspected six homepage captures at 375×812, 768×1024 and 1280×800 in both themes. No clipping, overlap, overflow, font problems, drafts or placeholders appeared. The saved build predated a homepage change, so I rebuilt commit `56ef615` in isolation. Only the PNG, image URLs and alt text differed. All 40 other assets matched byte for byte.

## Scope and artifacts

Checks ran locally. Sharing services may retain an older preview until they fetch the page again. Screenshots are in `docs/checks/F33/attempt-1/`. Logs, the regenerated card, fresh comparison and build hashes are in `docs/checks/tools/.pw-results/f33-1/`.
