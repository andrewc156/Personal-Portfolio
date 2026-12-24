# Build report — Issue #99 draft fixture isolation — attempt 1

## Summary

Astro can write its update timestamp after the development server stops. The draft test now disables update checks in the temporary project before starting that server. Cleanup still propagates filesystem errors and the test checks that the staged root is gone.

## Files changed

- `e2e/drafts.spec.ts` sets the project preference with Astro’s CLI and checks for `ENOENT` after cleanup.
- `docs/builds/Issue99/attempt-1.md` records the implementation and evidence.

## How to verify

Run `npm run check && npm run lint && npm test -- --reporter=dot`. The checker runs `npm run build` and `npx playwright test e2e/drafts.spec.ts --project=chromium --repeat-each=5` with normal local update-check defaults.

## Acceptance criteria (self-check)

- ✅ A disposable copy of the project configuration initially allowed update checks. Running `astro preferences disable checkUpdates` there changed Astro’s update decision from true to false. The repository’s settings file stayed byte-identical and the environment flag was unchanged.
- ✅ The test retains the production and development assertions for Home, CV, Work and the number theory topic. The production build runs before the local preference changes.
- ✅ The temporary probe directory was removed and access returned `ENOENT`. The test keeps the original awaited server shutdown and recursive removal without suppressing errors.
- ✅ Astro checked 179 files without diagnostics. Lint and all 934 unit tests passed.

## Needs Andrew

None.

## Requests to Control

None.

## Known limitations

The five repeated browser runs and the production build remain with the independent checker.
