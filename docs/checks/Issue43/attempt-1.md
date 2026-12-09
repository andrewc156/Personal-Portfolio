# Check report — Issue #43 calendar and range validation — attempt 1

**Verdict** PASS

**Gates** Astro check passed with zero diagnostics across 180 files. Lint passed. All 945 tests in 39 files passed. The production build generated ten pages and five header rules. Content validation passed. Python, browser, accessibility, Lighthouse, links, visual, TDA and data gates are outside this schema-only change.

- Independent fixtures passed through the real `astro sync --root` command. An unquoted end of `2028-02-30` and a start of `2100-02-29` both failed. A start of `2000-02-29` passed. The committed integration test also rejected `2026-02-29` and accepted `2028-02-29`.
- A December 20 start with a December 4 end failed. A December start with a December 4 end and a December 20 start with a December end both passed.
- A September start with an April end failed on a research position. The unit suite covered reversed, equal, forward and open-ended month ranges for both research positions and CV work experience.
- All 36 rendered `time[datetime]` attributes in the production HTML contained valid month or day values, including `2026-12-04`.

**Artifacts** Regression tests are in `tests/unit/content/date-schema.test.ts`. The independent sync fixtures were temporary.
