# Build report — Issue #92 Colorado grid delivery — attempt 1

The Worker sets `application/octet-stream` on successful responses for `/data/colorado/grid.f32`. Applying the rule after the asset lookup preserves the type of the branded error page. The production smoke check verifies GET and HEAD and compares the decoded grid with the published byte count and SHA-256.

**Files changed**

- `worker/handler.ts`
- `scripts/check-production.mjs`
- `tests/unit/delivery/worker.test.ts` and `tests/unit/delivery/check-production.test.ts`
- `e2e/headers.spec.ts`
- `docs/builds/Issue92/attempt-1.md`

**Verification**

- `npm run check` passed with zero diagnostics. `npm run lint` passed. `npm test` passed all 924 tests.
- `npx vitest run tests/unit/delivery/{worker,check-production}.test.ts` passed all 44 tests. Before the fix, the new GET assertion received no type and the smoke check missed the deliberately corrupted response.
- For the checker, against a local Worker serving a production-origin build, run `HEADERS_BASE_URL=http://127.0.0.1:8788 npx playwright test e2e/headers.spec.ts` and `npm run check:prod -- --base http://127.0.0.1:8788 --skip-aliases`.

**Acceptance self-check**

- ✅ A missing type is supplied, a preexisting type is replaced once, and a missing grid remains HTML with status 404. GET preserves the bytes and HEAD has an empty body.
- ✅ The smoke check exercises the real grid and manifest through a test binding. Removing both types and truncating the body triggers errors. The Worker integration test checks the ETag and one-day cache policy on revalidation.
- ✅ Node v26.13.0 with default `node:zlib` settings reduced 539,856 bytes to 466,093 with gzip (13.7% smaller) and 423,560 with Brotli (21.5% smaller). Both decoded buffers matched the original exactly. No encoding or loading behavior changed.

**Needs Andrew and requests to Control** — None.

**Known limitations** — Local Worker revalidation and the explorer comparison against all 600 bars are assigned to the checker. The compression figures are file measurements, with no estimate of network latency.
