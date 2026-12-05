# Check report — Issue #48 persistence-engine source link — attempt 1

Verdict: PASS

Gates: check ✅ (178 files, zero diagnostics) · lint ✅ · unit ✅ (927 tests in 38 files) · pytest n/a · build ✅ (10 pages) · e2e ✅ (1 focused Chromium test) · axe n/a · Lighthouse n/a · links ✅ (both affected hrefs and repository directories) · visual n/a · content ✅ · TDA n/a · data n/a

- The rendered Code section at `/rising-water/#code` exposes the link by its accessible name, “Persistence engine source.” The focused Playwright regression passed against the built page on port 4321. A separate parse of `dist/rising-water/index.html` found that the link directly targets [the persistence-engine directory](https://github.com/andrewc156/Personal-Portfolio/tree/main/src/lib/tda).
- The rendered pipeline link independently resolves to [the pipeline directory](https://github.com/andrewc156/Personal-Portfolio/tree/main/pipeline). The Playwright test asserts that href separately. `git ls-tree -d origin/main src/lib/tda pipeline` confirms both targets are existing directories.
- Both hrefs come from the corresponding entries in `src/data/open-science.yaml`.

Scope: The change is a static link label and destination. The browser check focused on the Code section. All reported checks ran on the isolated issue branch.

Artifacts: `dist/rising-water/index.html` and the focused regression in `e2e/explorer.spec.ts`.
