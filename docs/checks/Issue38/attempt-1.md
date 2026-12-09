# Check report — Issue 38 map cursor readout — attempt 1

**Verdict: PASS**

The production build passed the stationary-mouse regression. At each of two consecutive Right presses, the visible column, row, elevation and coordinates matched the cursor cell. The live announcement matched the visible text. Moving the mouse back to the previously sampled location restored its original reading.

| Gate | Result |
| --- | --- |
| Astro check | 178 files, zero diagnostics |
| Lint and formatting | Passed |
| Unit tests | 927 passed |
| Production build | 10 pages, five header rules |
| Chromium interaction tests | 11 passed against Astro preview on 127.0.0.1:4321 |

The adjacent tests covered touch pinning, pointer leave, focus, clamped cursor movement, Escape, and the rendered cursor pixel. Source inspection confirmed that the canvas ring and the keyboard announcement use the same cursor index. This issue touched input handling and its test. Pipeline, content, data, accessibility scans, layout, links and Lighthouse were outside the focused verification run.

Reproduce the browser checks against the production preview with:

```sh
PW_BASE_URL=http://127.0.0.1:4321 npx playwright test --project=chromium e2e/explorer.spec.ts --grep 'F27 focus|hovering the map|keyboard on the focused map'
```
