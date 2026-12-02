# F30 checkpoint 3 check report, attempt 4

**Verdict — PASS.** The five Recent work citations reveal independently. Research cards on Home and the research index stagger left to right within each row and reset on the next row. I verified the changes on `feature/f30-staggered-reveals`, based on the checkpoint 2 merge at `414a000`.

## Gates

| Check | Result |
| --- | --- |
| Astro check, ESLint and Prettier | Passed, zero Astro diagnostics |
| Vitest | 915 passed |
| Pytest and Ruff | 598 passed, 8 skipped, lint passed |
| Production build | 10 pages built |
| Playwright and axe | 285 passed, including all 11 scroll reveal tests and both F2 axe theme sweeps. The 10 Worker-header tests skip under Astro preview and run in hosted CI. |
| Mobile Lighthouse | Home and research index each scored 100 for performance, accessibility, best practices and SEO. CLS measured 0 on both. |
| Internal links | 30 links scanned successfully |
| Visual and content | Inspected 18 captures across three viewport sizes and both themes. Text and illustrations fit, aligned and retained reading order. The production hygiene suite passed. |
| TDA and data | No changes to the science, visualization logic or datasets |

## Acceptance

- At 375, 640, 768 and 1280 px, the browser tests checked the card positions and computed native animation starts on both pages. At 768 px the home page has three columns and the index has two. The third index card starts a new row with zero delay.
- On desktop Chromium, a citation and the third Home card each started at 0.96 opacity and an 8 px offset. Both reached opacity 1 and zero offset by the 50 px sample. At 12 px the citation was at 0.991 and the third card at 0.961, confirming the stagger affects the rendered transition.
- Focusing a card link during entry restored full opacity and zero offset without changing scroll position. Reduced-motion coverage checked all marked elements on the three relevant page types.
- I forced the IntersectionObserver path by disabling the native support predicate in CSS and JavaScript on served assets. The actual Home cards used 280 ms animations with zero delay on the single-column layout and delays of 0, 40 and 80 ms in the three-column layout. The active markers cleared after entry.
- I composited the rendered citation and card text colors at the minimum opacity against their page background. The lowest ratios were 5.92:1 in light mode and 6.84:1 in dark mode. The native opacity rose monotonically to 1.
- Visual checks covered the Home work and research sections and the research index at 375×812, 768×1024 and 1280×800 in both themes. The browser also checked for horizontal overflow at each size.

## Reproduction and evidence

Run `npm run check`, `npm run lint`, `npm test`, `npm run pytest`, `pipeline/.venv/bin/ruff check pipeline`, `npm run build`, `npm run e2e`, `LHCI_URLS='/,/research/' npm run lhci` and `npm run links`. The initial e2e and link runs encountered an orphaned preview from checkpoint 2. Both passed after port 4321 was released. Local logs, probe and screenshots are under `docs/checks/F30/attempt-4/`. Real-device compatibility and final tuning belong to checkpoint 5.
