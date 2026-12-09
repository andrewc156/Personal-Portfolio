# Build report — Issue #34 conditional missing assets — attempt 2

Wrangler can return 304 when a missing asset request supplies the branded error page's ETag. On a 304 with a configured cache lifetime the Worker issues a HEAD request without the cache validators or Range. An existing asset keeps the original 304 and validators. For a missing asset, HEAD gets the 404 headers and GET gets the branded response body.

**Files changed**

- `worker/handler.ts`
- `tests/unit/delivery/worker.test.ts`
- `scripts/check-production.mjs`
- `docs/builds/Issue34/attempt-2.md`

**Verification**

- `npm run check` passed with zero diagnostics.
- `npm run lint` passed.
- `npm test` passed all 931 tests across 38 files.

**Acceptance self-check**

- ✅ The simulated asset binding now reproduces Wrangler's 304 for an error ETag. Conditional GET and HEAD both failed against attempt 1 and now return 404 with no-store.
- ✅ Conditional GET retains the branded error body and HEAD has an empty body. Both retain security headers.
- ✅ Existing asset tests verify the 200 and 304 share the immutable lifetime. The 304 retains the original ETag and empty body.
- ✅ The smoke check now repeats the missing asset HEAD with If-None-Match when the server supplies an ETag.

**Needs Andrew and requests to Control** — None.

**Known limitations** — Validation of a cache-rule 304 uses one additional local asset binding HEAD. A conditional GET that previously returned a false 304 also retrieves the actual error body. Production verification requires a deployment containing the fix.
