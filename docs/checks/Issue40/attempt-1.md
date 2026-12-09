# Check report — Issue #40 Colorado explorer live reduced motion — attempt 1

**Verdict** PASS

**Gates** · check ✅ (178 files, zero diagnostics) · lint ✅ · unit ✅ (927 tests in 38 files) · pytest n/a · build ✅ (10 pages) · e2e ✅ (58 Chromium explorer tests) · axe ✅ (12 responsive light and dark cases, with and without the basin mask) · Lighthouse n/a · links n/a · visual n/a · content n/a · TDA regression ✅ (live barcode matches the published file) · data n/a

- Startup with Reduce Motion enabled held the initial frame at 45% and exposed Play with `aria-pressed="false"`. A fresh load with normal motion advanced automatically and exposed Pause.
- Enabling Reduce Motion during playback exposed Play, cleared `aria-pressed`, and set playback to paused during the media-query event dispatch. The water level and progress stayed fixed over the following 600 ms, and the hidden summary announced the paused water level.
- Disabling Reduce Motion held the same level and Play state for another 600 ms. Activating Play resumed the sweep.
- The independent production-browser probe reproduced all three behaviors in Chromium 159.0.8154.6 and Playwright WebKit 27.2, with zero uncaught page errors. The four focused Chromium motion tests also passed before the full explorer suite.
- The controller routes the preference change through the existing pause path and registers its listener cleanup with the controller's other observers.

The production preview used IPv6 loopback on port 4321 to isolate it from other activity at the default host. The independent probe is local evidence in `docs/checks/tools/issue40-live-motion.mjs`.

```sh
npm run check && npm run lint && npm test && npm run build
npm run preview -- --host ::1 --port 4321 --ignore-lock
PW_BASE_URL='http://[::1]:4321' npx playwright test e2e/explorer.spec.ts --project chromium
PW_BASE_URL='http://[::1]:4321' node docs/checks/tools/issue40-live-motion.mjs
```
