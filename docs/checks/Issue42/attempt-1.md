# Check report — Issue #42 contributor verification setup — attempt 1

**Verdict** PASS

On macOS arm64, I ran the README’s clean-checkout commands in order with Node 26.13.0, Python 3.13, and a free port 4321. The worktree started without `node_modules`, `pipeline/.venv`, or raw DEM tiles. I pointed `npm_config_cache`, `PIP_CACHE_DIR`, and `PLAYWRIGHT_BROWSERS_PATH` to new paths under a fresh temporary directory.

| Acceptance criterion | Evidence |
|---|---|
| Install every dependency needed for verification | `npm ci`, the Playwright install, venv creation, pip upgrade, and requirements installation all succeeded. Playwright downloaded Chromium 1255 and WebKit 2388. `npm run verify` exited 0. |
| Verify a UI change using committed data | Verification completed with `pipeline/data/raw` absent. The README gives `npm run data` its own optional section. |

Type checks, ESLint, Prettier, all 915 unit tests, and the static build passed. Pytest reported 598 passed and 8 skipped. Playwright, including axe checks, reported 305 passed and 10 skipped. The link checker scanned 30 links successfully. Ruff passed separately.

Lighthouse reported performance scores of 94 for the home page and 100 for the 404 page. Both scored 100 for accessibility, best practices, and SEO, with zero cumulative layout shift. Visual, content, TDA, and data change audits were inapplicable to this README edit.
