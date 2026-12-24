# Build report — F32a standalone document icon — attempt 1

## Summary

The SEO suite now checks the fallback icon that browsers request on standalone PDFs. It also checks that every HTML page, including the 404, declares the existing SVG icon.

## Files changed

- `e2e/seo.spec.ts`
- `docs/builds/F32a/attempt-1.md`

## How to verify

Run `npm run check && npm run lint && npm test -- --reporter=dot`. Inspect the original icon with `file public/favicon.ico`.

## Acceptance criteria (self-check)

- ✅ The new test disables redirects and requires HTTP 200, an icon media type, the ICO signature and a positive image count.
- ✅ Local inspection found four valid directory entries with all image data in bounds. All 11 HTML files from F32 declare the SVG icon.
- ✅ Astro checked 179 files without diagnostics. Lint and all 934 unit tests passed.

## Needs Andrew

None.

## Requests to Control

None.

## Known limitations

The checker still needs to run the new test against the build containing the icon.
