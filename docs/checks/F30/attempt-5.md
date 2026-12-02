# F30 checkpoint 4 check report, attempt 5

**Verdict — PASS.** The Recent work heading pins within its existing grid row. Citations and the All work link scroll normally. The implementation adds scoped CSS to the homepage component.

## Gates

| Check | Result |
| --- | --- |
| Astro check, ESLint and Prettier | Passed with zero Astro diagnostics |
| Unit and Python | 915 Vitest tests and 598 pytest tests passed. Eight Python tests skipped. Ruff passed. |
| Production build | Built 10 pages |
| Playwright and axe | 286 passed, including the new release and drawer assertions and the light and dark axe sweeps. The 10 Worker-header cases skip under Astro preview and run separately in hosted CI. |
| Mobile Lighthouse, homepage | Performance 99, accessibility 100, best practices 100, SEO 100, CLS 0 |
| Internal links | 30 links scanned successfully |
| Visual and content | Inspected the Recent work section at 375×812, 768×1024 and 1280×800 in both themes. The heading and citations fit their columns. The production content hygiene checks passed. |
| TDA and data | Outside the scope of this CSS change |

## Checkpoint evidence

- At 1024×672 and 1280×800, the heading stayed 24 CSS pixels below the viewport top while citations passed. At the end of the grid row, the heading’s bottom moved out with the row. The browser test also measured 80 pixels of movement for All work over an 80-pixel scroll.
- At 1023 pixels wide or 671 pixels tall the heading used normal flow. Print and reduced motion both disabled pinning. Chromium tab zoom at 200% changed a 1280×813 layout viewport to 640×406 and released the pin without horizontal overflow. Returning to 100% restored it.
- The drawer test in Chromium and WebKit measured 24 pixels of clearance below the sticky header, including halfway through the close animation. After dismissal, the heading returned to its usual 24-pixel inset.
- Compared production geometry with checkpoint 3 (tree identical to merge `f0406b8`) at seven viewport sizes and four scroll positions per size. The section, inner container, citation list, All work paragraph and following Research section matched in document coordinates and size to 0.01 CSS pixels. At 1280×800 the section measured 501.69 pixels tall in both builds.
- Navigated directly to `#work`, then to `#research`. Back and Forward restored those anchors and the settled scroll positions of 1113 and 1615 pixels respectively.

Run `npm run check`, `npm run lint`, `npm test`, `npm run pytest`, `pipeline/.venv/bin/ruff check pipeline`, `npm run build`, `npm run e2e`, `LHCI_URLS=/ npm run lhci` and `npm run links`. Local screenshots, gate logs and geometry samples are under `docs/checks/F30/attempt-5/`.
