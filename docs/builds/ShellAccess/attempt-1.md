# Build report — Shell accessibility (#80 and #81) — attempt 1

The wide drawer reserves space alongside the page through its exit transition. Below 74rem, the existing modal sheet takes over so the 22rem drawer cannot cover a hero that needs 52rem. The header, footer and Settings rows adapt when text grows.

## Files changed

- `src/components/site/{Header.astro,Footer.astro,SettingsPanel.astro,settings.ts}`
- `e2e/settings-focus.spec.ts` and `e2e/shell.spec.ts`

## How to verify

Run `npm run check`, `npm run lint` and `npm test`. All passed with zero diagnostics and 920 unit tests on the shared content checkout. For the production check after integration, run `npx playwright test e2e/settings-focus.spec.ts e2e/settings-drawer.spec.ts e2e/shell.spec.ts`.

## Acceptance criteria

- ✅ In Chromium and WebKit development checks at 1280 × 800, the map ended at x 888 and the open drawer started at x 928. Tab and Shift+Tab reached uncovered hero and Contact controls before and after reload. A separate walk checked each focused control from the panel through the footer and back.
- ✅ At 768 and 880 px, the modal kept focus inside and supported Tab and Shift+Tab. Reload started with the sheet closed. Reopening and dismissing with Escape restored the gear. Existing tests cover both openers, exit timing and reduced motion.
- ✅ At 320 and 375 px with doubled root text, the header name and controls occupied separate rows on all three routes. Home and Garden matched the viewport in both engines. The sheet's scrollable content shrank from 449 px to the viewport width. The selectors, range labels and checkboxes fit within the side gutters.
- ✅ Regressions measure actual text bounds, document overflow, sheet overflow, keyboard focus and hit testing. The 1184 px drawer test covers the new desktop boundary.

## Integration and limitations

Control must include the separate Colorado layout from PR #93 and the Garden row changes before checking the three-route reflow regression. This checkout still has the previous explorer controls, which measured 426 px at doubled text. No dependency or decision from Andrew is needed. These checks used browser emulation.
