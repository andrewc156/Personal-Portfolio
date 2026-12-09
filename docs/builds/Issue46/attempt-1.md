# Build report — Issue 46 Worker headers in CI — attempt 1

The CI header and CSP step now starts the local Worker from `wrangler.jsonc` after `npm run verify` builds `dist`. Wrangler binds to loopback, and CI waits for a successful response before running the existing Playwright spec there. A second pass runs the request-level header tests with an asset directory copied from `dist` and its own `_headers` removed. The Worker still imports the original generated rules, so its code must apply the headers for the second pass to succeed. The step stops Wrangler on exit and prints its log if startup or a test fails.

## Files changed

- `.github/workflows/ci.yml` starts the Worker for both passes and manages readiness and cleanup.
- `e2e/headers.spec.ts` checks the Worker-generated canonical redirect and documents how to run the spec locally.

## How to verify

Run `npm run build`, then start the Worker:

```sh
./node_modules/.bin/wrangler dev --config wrangler.jsonc --local --ip 127.0.0.1 --port 8788
```

Once Wrangler is ready, run:

```sh
HEADERS_BASE_URL=http://127.0.0.1:8788 npx playwright test e2e/headers.spec.ts
```

Stop Wrangler, copy `dist` into a temporary directory, and remove `_headers` from the copy. Restart the same Wrangler command with `--assets` pointing to the copy and rerun the spec with `--grep "response headers"`.

## Acceptance self-check

- ✅ The CI step follows `npm run verify` and uses the same Worker entry and assets binding as production. The YAML parses and Bash accepts the extracted step.
- ✅ The readiness probe and Playwright share `HEADERS_BASE_URL`. The spec checks the required response headers and observes CSP enforcement in Chromium. Its canonical redirect case tests the same required security headers and CSP on a response generated before the Worker calls the asset binding.
- ✅ Shell dry runs of the exact workflow covered success, early Wrangler exit and Playwright failures in each pass. Failures produced the Wrangler log and preserved the failing status. Cleanup stopped the server, removed the asset copy and preserved the original `dist/_headers`.
- ✅ CI has one Worker header gate. The runbook identifies its Pages reference separately as a non-Worker use of `dist/_headers`.
- ✅ `npm run check`, `npm run lint`, `npm test` (927 tests), and `git diff --check` passed.

## Needs Andrew

None.

## Requests to Control

None.

## Known limitations

The additional asset-directory pass isolates Worker header behavior in the local runtime. The first pass retains the production asset directory and includes the browser CSP checks.
