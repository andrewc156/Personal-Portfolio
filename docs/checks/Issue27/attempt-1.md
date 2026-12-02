# Check report — Issue 27 homepage scroll on refresh — attempt 1

**Verdict — PASS.** At a 1280 × 800 viewport, WebKit returned to Mission at 738 px when I disabled the correction, scrolled to the hero on a URL ending in `#mission`, and refreshed. With the correction enabled, WebKit and Chromium stayed at 0 px. A direct Mission link still opened at Mission in both engines.

## Acceptance

- All six cases in `e2e/home-reload.spec.ts` passed against the production build. They cover refreshing the plain homepage at the top, scrolling back up from Mission and refreshing, and refreshing while reading Mission. The top checks sampled animation frames for 600 ms.
- I repeated the stale-fragment case independently with a query parameter. I observed the original WebKit jump by suppressing only the new session-storage write. With the fix active, both engines kept the hero visible and retained the URL fragment.
- The browser's native Back/Forward behavior and bare-URL mid-page reload behavior matched their respective controls. Chromium restored a 350 px mid-page offset. This WebKit runner returned to 0 on the same bare-URL reload with either configuration.

## Gates

| Gate | Result |
| --- | --- |
| Astro check, ESLint, Prettier | ✅ Zero Astro diagnostics, lint passed |
| Vitest, Pytest and Ruff | ✅ 915 unit tests and 598 Python tests passed, 8 Python skips, Ruff passed |
| Production build | ✅ 10 pages generated and CSP hashes written |
| Playwright and axe | ✅ 291 preview cases passed, including both themes' accessibility checks. All 10 Worker-only header and CSP cases passed with local Wrangler. |
| Mobile Lighthouse on Home | ✅ Performance, accessibility, best practices and SEO scored 100. CLS was 0. |
| Payload and links | ✅ Homepage loaded 22,012 bytes of gzipped external JavaScript. All 30 internal links passed. |
| Visual | ✅ Inspected the hero after refresh at 375 × 812, 768 × 1024 and 1280 × 800 in both themes. Hero text and controls fit, terrain rendered, and all six pages remained at 0 without horizontal overflow. |
| Content | ✅ Production draft and placeholder checks passed. No editorial changes. |
| TDA and data | n/a |

The correction relies on tab-scoped session storage. Browsers with storage disabled retain their native restoration. Local gate logs, independent probe output and six viewport captures are under `docs/checks/Issue27/attempt-1/`.
