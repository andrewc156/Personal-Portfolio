# WebKit Mission reload check — attempt 2

**Verdict — PASS_WITH_NOTES.** WebKit stayed at zero throughout a delayed reload of the Mission fragment. In the same production page with the original bootstrap restored, the viewport reached 738 px before load. Trusted wheel input and a new section selection survived load and pageshow.

## Acceptance

- Ran the original WebKit CI case, the held-load Research click and the held-load wheel test 12 times each. All 36 passed. The full repository browser suite passed all 305 applicable cases on the first run.
- Independently held an image request after DOMContentLoaded and sampled scroll position every animation frame from document initialization. WebKit peaked at zero with the fix under both idle and pre-interaction conditions. Twelve independent wheel gestures each landed at exactly 275 px and remained there at load, pageshow and after release. The previous attempt lost the position in three of twelve comparable trials.
- An early click on the real Research header link reached 1615 px, retained its fragment and survived loading in both WebKit and Chromium. Back restored the Mission URL and the original automatic restoration policy. Forward returned to Research. The repository tests also verified saved offsets across ordinary document traversal.
- Both engines preserved the query, encoded Mission fragment, history state object and history length. Reloading the explorer retained its basin mask and checked control. Empty and malformed fragment URLs survived reload.
- In Chromium, an independent probe observed an early offset of up to 19 px before load. Three paired repeats measured 1 px on the baseline and 0–1 px with the fix. Chromium was at zero by load on every patched trial, including the 19 px sample. This observation limits the zero-throughout claim to the tested WebKit path.

## Gates

Astro check, ESLint, Prettier and Ruff passed. All 915 unit tests passed. Pytest passed 598 cases and skipped eight. The production build generated ten pages. The bootstrap SHA-256 matched the generated CSP on every page, and all ten Worker header/CSP cases passed against local Wrangler. The browser suite included accessibility and production content checks. All 30 internal links passed. Mobile Lighthouse scored 100 in performance, accessibility, best practices and SEO on Home and CV, with zero layout shift. The reloaded hero, navigation, controls and artwork rendered at 375, 768 and 1280 px in both themes. Data and persistence math were outside this change.

Run `npm run build`, then `npx playwright test e2e/home-reload.spec.ts --project=webkit -g 'keeps the hero visible|a wheel scroll' --repeat-each=12` for the repeated regression checks. Local frame samples, screenshots and gate logs are in `docs/checks/WebKitReload/attempt-2/`.
