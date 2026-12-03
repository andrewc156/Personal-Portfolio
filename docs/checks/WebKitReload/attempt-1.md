# WebKit Mission reload check — attempt 1

**Verdict — FAIL.** The candidate prevents the original Mission fragment jump. A reader who wheels during a delayed reload can still lose the position they selected when loading completes.

## Blocking fix

1. Preserve the reader’s wheel position through load. In `src/layouts/BaseLayout.astro:45`, the input handler removes the reload guard, restores the previous scroll-restoration mode immediately and aborts the remaining listeners. In a production preview at 1280×800, open `/#mission`, return to the hero, reload with a hidden image held pending, then wheel down 275 px. Release the image about 250 ms later. In three of twelve WebKit trials the trusted wheel event reached 275 px but both load and pageshow reported zero. In every failed trial the guard had cleared and restoration was already automatic. Expected 275 px through completion. The isolated wheel probe and events are in the local `attempt-1/wheel.mjs` and `wheel.log`. Recheck restored Back/Forward positions and an intentional new fragment click when fixing this case.

## Passing evidence

- Repeated the original WebKit CI case 15 times and the new delayed-load plus Research click case 15 times per engine in Chromium and WebKit. All 45 repetitions passed. The full browser suite passed all 303 applicable tests.
- In an independent frame-sampling comparison, the original boot script reached 738 px in WebKit during a delayed reload before returning to zero at completion. The new boot script held zero before and after load and retained `#mission`. Intentional navigation during load retained `#research` and the Research section’s resting position in both engines. A separate exploratory Chromium probe sampled a small pre-load saved offset (1–7 px) in some trials before the final correction.
- Astro, ESLint, Prettier and Ruff passed. Vitest passed 915 tests. Pytest passed 598 with eight skips. The production build generated ten pages, and the inline bootstrap matched the generated CSP SHA-256 on every page. All ten Worker header/CSP tests passed against local Wrangler. Linkinator scanned 30 internal links.
- Mobile Lighthouse scored 100 in performance, accessibility, best practices and SEO with zero CLS on Home and CV. Inspected the reloaded hero at 375×812, 768×1024 and 1280×800 in both themes. Text, controls and artwork fit.
