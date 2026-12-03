# Issue #55 explorer startup verification

**Verdict: PASS.** With the real IBM Plex Sans 600 preload held for 5.2 seconds in desktop Chromium, the explorer requested the grid at 123 ms and enabled its controls at 180 ms. Window load fired at 5,210 ms.

## Readiness and paint

The probe used three fresh Chromium contexts against the production Astro preview at 1280 × 800. It intercepted the font request, observed the hillshade through the Largest Contentful Paint API, read grid request timing from Resource Timing and recorded the explorer's ready-state mutation. Values are milliseconds from navigation, rounded to the nearest millisecond.

| Font hold | Hillshade LCP entry | Grid request | Controls ready | Window load |
|---|---:|---:|---:|---:|
| None | 112 | 142 | 230 | 97 |
| 5,200 ms | 124 | 123 | 180 | 5,210 |
| None | 32 | 56 | 113 | 29 |

In the held run, reported hillshade paint and grid start fell within 1 ms of each other. The separate regression test held that font until it observed both the enabled Play button and the completed grid request.

## Mobile Lighthouse comparison

Ran Lighthouse 13.6.0 against the compressed LHCI static server on port 4321 using Playwright Chromium 1255, alternating three fresh runs per theme. Dark used the same preferred-color-scheme flag as issue #10.

| Run | Performance | Simulated LCP (ms) | TBT (ms) | Observed hillshade paint (ms) | Grid request (ms) |
|---|---:|---:|---:|---:|---:|
| Light 1 | 96 | 2,855 | 38 | 128 | 137 |
| Dark 1 | 96 | 2,754 | 5 | 154 | 182 |
| Light 2 | 96 | 2,853 | 3 | 73 | 95 |
| Dark 2 | 96 | 2,855 | 4 | 74 | 92 |
| Light 3 | 96 | 2,858 | 5 | 74 | 92 |
| Dark 3 | 94 | 2,855 | 131 | 131 | 142 |

The hillshade was the LCP element in all six runs and painted before the grid request in every trace. Median LCP was 2,855 ms in both themes, compared with 2,855 ms light and 2,854 ms dark in [issue #10](../Issue10/attempt-3.md). Median performance was 96 in both themes for both checks. All six current runs scored 100 for accessibility, best practices and SEO, recorded zero CLS, and transferred 778,626 bytes.

## Gates

- Astro check passed with zero diagnostics across 176 files. ESLint and Prettier passed.
- The production build succeeded and Vitest passed all 915 tests.
- All 56 Chromium explorer Playwright tests passed against the built preview, including the held-font regression, controls, barcode parity and axe checks.
- Data generation, deployment, content and link audits were outside the scope of the startup scheduling change.

Local logs and Lighthouse reports are under `/tmp/55-*`.
