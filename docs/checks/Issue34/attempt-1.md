# Check report — Issue #34 asset error caching — attempt 1

Verdict: FAIL

Gates: Astro check ✅ (180 files, zero diagnostics), lint ✅, unit ✅ (929 tests in 38 files), production build ✅ (10 pages, five header rules), local Worker smoke ✅ (177 assertions, aliases skipped), independent Worker requests ❌. Python, UI e2e, axe, Lighthouse, links, visual, content, TDA and data checks are outside this Worker header change.

The production-origin build ran under local Wrangler on port 4321. GET of the generated CSS returned 200 with a year-long immutable policy. A request with its ETag returned 304 with the same policy and an empty body. GET of a missing CSS URL returned branded HTML with 404 and no-store. HEAD returned 404 and no-store with an empty body.

## Blocking fix

1. In `worker/handler.ts:43`, the 304 path treats an error-page validator as a successful asset validator. GET `/_astro/issue34-check-missing.css`, then repeat with the returned ETag in `If-None-Match`. Wrangler returned 304, HTML content type, and `public, max-age=31536000, immutable`. A cache holding the prior branded error can renew it for a year. Preserve the successful CSS validator behavior and give the branded error response a non-storable or revalidating policy under this conditional request.

Reproduce with `SITE_URL=https://andrewchincea.com npm run build`, `npx wrangler dev --local --port 4321`, and the two GETs. The tested error ETag was `"eefa254db93dfa5832d19816e661a057"`. The updated smoke check passed against the same Worker.
