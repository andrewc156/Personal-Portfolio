# Check report — F29 Homepage contact icons — attempt 2

**Verdict:** PASS for the test follow-up.

## CI diagnosis

The failed run passed Astro check, lint, Vitest, pytest, and the production build. All four E2E failures came from the same `#hero-mode` focus assertion in `e2e/settings-drawer.spec.ts` at both viewport widths in Chromium and WebKit. The parent commit's full CI passed. [Failed run](https://github.com/andrewc156/Personal-Portfolio/actions/runs/46812270612) · [Parent run](https://github.com/andrewc156/Personal-Portfolio/actions/runs/45935099986)

An independent headless Chromium probe at 1280 px and 375 px confirmed that closing Settings returns focus to its opener and the first Tab then focuses Email. Removing the contact list in the browser restored the old Tab destination, `#hero-mode`. The closing panel stayed inert in both cases. In local macOS WebKit, Tab focused `#hero-mode` with the links present and Option+Tab focused Email.

## Gates

| Gate | Result |
|---|---|
| Astro check | 173 files, zero diagnostics. |
| Lint and formatting | Passed. |
| Vitest | 915 passed across 37 files. |
| pytest and Ruff | 598 passed, 8 skipped. Ruff passed. |
| Production build | Passed. |
| Focused E2E | 18 passed, nine in each browser engine. |
| Full CI | Runs on the follow-up PR. |
| Axe, Lighthouse, links, visual, TDA and data | This follow-up changes tests only. The shipped UI was assessed in attempt 1. |

## Acceptance criteria

- The drawer test checks that focus returns to the opener and Tab moves to an actual element outside the still-visible inert panel. An explicit focus attempt on the panel's seed input must leave focus unchanged.
- The new contact tests check that the three visible links use the expected accessible names and profile destinations and that their SVGs stay out of the accessibility tree and sequential focus order.
- At 375 px without JavaScript, each link retains a target of at least 44×44 CSS px. The test checks forward and reverse order using Option+Tab in macOS WebKit and Tab elsewhere.

## Reproduction

`npx --no-install playwright test e2e/hero-contacts.spec.ts e2e/settings-drawer.spec.ts e2e/settings-focus.spec.ts`
