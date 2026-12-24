# Check report — Issue #98 Terrain links without JavaScript — attempt 1

Verdict: PASS

## Gates

- ✅ `npm run check` reported no diagnostics across 179 files. `npm run lint`, `npm test` (934), `pipeline/.venv/bin/python -m pytest pipeline -q` (622), Ruff and `git diff --check` passed.
- ✅ `npm run build` produced 11 HTML pages. `npx playwright test` passed all 339 preview cases on the first run, including 28 home navigation tests. The 12 Worker-only header and CSP cases passed separately.
- ✅ Axe found no serious or critical violations. Twelve additional scans of both pages loaded without site scripts found no violations.
- ✅ `LHCI_URLS=/,/rising-water/terrain/ npm run lhci` scored 98/100/100/100 on home and 100/100/100/100 on terrain for performance, accessibility, best practices and SEO. All six mobile runs had zero CLS and zero third-party requests. Gzipped JavaScript including inline scripts totaled 4,796 and 21,051 bytes respectively. Terrain p95 was 16.8 ms across 240 frames.
- ✅ `npm run links` checked 47 links. Metadata, sitemap and social card dimensions passed. Rendered text matched the profile, copy, featured work, topics and §6.6 explanation. No visible placeholders, drafts or misplaced coauthor names appeared.
- ✅ Visual review covered all 28 PNGs. TDA and data audits were outside this F1/F7 navigation change.

## Acceptance criteria

- ✅ With scripts off, ordinary, seed-only, mode-only and combined URLs offered one direct link below the masthead. Enter opened the unseeded still, JavaScript notice and “How it works” explanation. Back restored the original URL and Forward returned to the still.
- ✅ The link was the first keyboard stop in main, including after Skip to content. It measured 44 px high at default size. Contrast was 6.09:1 in light and 11.37:1 in dark. At 320 px and 200% text, the focused link wrapped cleanly without clipping or horizontal overflow. All eight emulated touch checks passed.
- ✅ All 180 independent navigation cases passed in Chromium, WebKit and Firefox. `/?seed=42#research` and the other home section links stayed on home with scripts on or off. All 36 scripted redirects added one history entry, preserved the incoming query and supported fragment, and passed Back and Forward. Terrain then removed legacy mode parameters as intended. Eight checks under `/Personal-Portfolio/` passed.
- ✅ Scripted home screenshots at 375×812, 768×1024 and 1280×800 in both themes were byte-identical to F31 attempt 2. The fallback occupied no space and was absent from the tab order.

## Notes

Five supplemental WebKit cases failed against an HTTP-only local Worker. All five traces showed that `upgrade-insecure-requests` sent asset requests to HTTPS on the HTTP port. All 14 Chromium and WebKit navigation cases passed on the same build over local HTTPS with CSP intact. The test browser accepted the temporary loopback certificate. No site files changed.

The independent probes used an isolated Firefox profile and synchronous font checks for script-disabled pages. The extra axe scans enabled the audit library after loading each page and verified that site scripts stayed inactive. Mobile checks used emulation. Port 4321 is free.

## Artifacts

Local screenshots are in `docs/checks/Issue98/attempt-1/`. Logs, traces, measurements and disposable probes are in `docs/checks/tools/.pw-results/issue98-1/`.
