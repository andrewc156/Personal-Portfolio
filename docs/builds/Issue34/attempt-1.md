# Build report — Issue #34 missing asset caching — attempt 1

Missing assets covered by a path cache rule now return `Cache-Control: no-store` on errors. Successful assets and 304 responses receive the configured lifetime. The production smoke check probes a missing build stylesheet with HEAD.

**Files changed**

- `worker/handler.ts`
- `tests/unit/delivery/worker.test.ts`
- `scripts/check-production.mjs`
- `docs/builds/Issue34/attempt-1.md`

**Verification**

- `npm run check` passed with zero diagnostics.
- `npm run lint` passed.
- `npm test` passed all 929 tests across 38 files.

**Acceptance self-check**

- ✅ GET and HEAD of a missing build asset retain the 404, HTML content type, and security headers and now receive no-store. Both tests failed against the original Worker with the year-long immutable header.
- ✅ The existing successful hashed asset test retained the immutable policy.
- ✅ The matching If-None-Match request retained its 304, empty body, ETag, and immutable policy.

**Needs Andrew and requests to Control** — None.

**Known limitations** — Builder tests used the real handler with a simulated asset binding. Production verification requires a deployment containing the fix.
