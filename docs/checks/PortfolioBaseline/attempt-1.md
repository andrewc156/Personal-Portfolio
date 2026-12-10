# Check report — Portfolio baseline — attempt 1

**PASS for baseline measurements.** Clean production commit `c378e8ca3b832ca26ede9a1fface00997c18b9f8` built 10 pages. The preview stopped and `lsof` confirmed port 4321 was free.

| Viewport (CSS px) | Home height | Explorer height |
| --- | ---: | ---: |
| 375 × 812 | 4,126 | 13,918 |
| 768 × 1024 | 3,002 | 10,167 |
| 1280 × 800 | 2,805 | 8,489 |

- **Layout.** Both OS themes and two fresh Chromium contexts per theme reproduced every height. The document width matched the viewport in all 24 loads. The 375 px home research section measured 1,147 px tall. On the explorer, “About the data” measured 7,427 px tall at 375 px and 4,354 px at 1280 px.
- **Payload.** Initial home JavaScript totaled **23,623 B gzip** across two inline blocks (1,333 B) and four external files (22,290 B). The deferred modes chunk added **10,862 B gzip** when counted separately. Initial CSS totaled 8,212 B gzip on home and 7,143 B on the explorer. Initial explorer JavaScript totaled 25,718 B gzip. Each inline block and external asset was compressed independently at gzip level 9. The inline figures estimate their contribution inside HTML.
- **Method.** The probe used bare routes, scroll position zero, default controls and disclosures, OS light or dark, no motion preference, and DPR 1. It waited for hydration, network idle, and `document.fonts.ready`, then checked the natural document height four times over 450 ms per visit. Node v26.13.0, Astro 7.4.13, Playwright 1.65.1, Chromium 159.0.8154.6.
- **Gates.** Production build ✅. The scope covered layout and payload measurements. Static checks, unit tests, pytest, full e2e, axe, Lighthouse, links, screenshots, content, TDA and data audits were n/a.

**Reproduce.** On macOS, these commands rebuild the archived baseline and run the probe. For a built candidate, run the final `node` command from its root with a fresh output path and the candidate revision.

```sh
set -eu
set -o pipefail
source_repo=/Users/andrewchincea/personalPortfolio
checks=/Users/andrewchincea/personalPortfolio-colorado-clarity/docs/checks
revision=c378e8ca3b832ca26ede9a1fface00997c18b9f8
scratch=$(mktemp -d /private/tmp/portfolio-baseline.XXXXXXXX)
git -C "$source_repo" archive "$revision" | tar -x -C "$scratch"
cp -cR "$source_repo/node_modules" "$scratch/node_modules"
cd "$scratch"
rm -rf node_modules/.astro node_modules/.vite node_modules/.vite-temp node_modules/.cache
export ASTRO_TELEMETRY_DISABLED=1
npm run build
node "$checks/tools/portfolio-baseline.mjs" "$scratch/measurements.json" "$revision"
```

[Measurements and per-section geometry](measurements.json) · [Reusable probe](../tools/portfolio-baseline.mjs)
