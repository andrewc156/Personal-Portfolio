# Check report — Reload scroll — attempt 1

Verdict: PASS

Gates: Production build ✅ (10 pages, CSP hashes generated). Targeted end-to-end suite ✅ (10/10, Chromium and WebKit). Other gates outside this focused browser check.

Acceptance criteria verified with `npm run build` and `npm run e2e -- e2e/home-reload.spec.ts`:

- Scrolled homepage and CV reload at zero vertical offset. Both engines passed a 600 ms frame-sampling window.
- Visiting Mission by direct link or header navigation reaches Mission. Reloading returns to the top and retains the fragment.
- Back and Forward restore previously scrolled positions after a reload in both engines.

Artifacts: `e2e/home-reload.spec.ts` contains the reproducible scenarios.
