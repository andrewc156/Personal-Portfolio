# Check report — Issue 46 Worker headers in CI — attempt 1

**Verdict:** PASS

## Gates

- Workflow YAML parse, Bash syntax, and `git diff --check` passed. The builder recorded `npm run check`, `npm run lint`, and 927 unit tests passing.
- `npm run build` produced 10 HTML pages and five generated rules in `dist/_headers`.
- The exact workflow shell block exited 0. All 11 Chromium header and CSP tests passed with the repository Wrangler config and built `dist`. All seven response-header tests passed using the same Worker with the isolated asset copy.
- The full preview suite, Python tests, Lighthouse, link checks, visual review, content, TDA, and data audits were outside this workflow-only verification. The existing CI `npm run verify` step precedes the new Worker gate.

## Acceptance evidence

- The workflow starts Wrangler with `dev --config wrangler.jsonc --local`. The readiness probe and Playwright use its loopback listener. A Playwright request with the production WWW host returned the Worker-generated 301, the HTTPS apex destination with its query, and the required security headers.
- In an isolated source copy, the asset response handler skipped only `X-Frame-Options`. Its `dist/_headers` was byte-identical to the original. The first pass still passed 11 tests because Wrangler's local asset server supplied the header. The second pass reported the missing header on HTML, fingerprinted assets, the branded 404, and the HEAD response. The workflow exited 1, printed its Wrangler log, and released the port. The healthy run also released the port.
- The hosted workflow labels its gate for the Cloudflare Worker. The deploy guide already identifies Pages as a separate use of the generated headers.

## Notes

The extracted shell ran locally under GitHub Actions' Bash flags. The final verification used the configured port 8788. A separate worktree was using the checker's usual port 4321 by the time the revised two-pass gate was ready.

## Artifacts

This report records the results. The isolated test copy and shell extracts were temporary.
