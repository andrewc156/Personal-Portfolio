# Build report — Academic introduction — attempt 1

Andrew’s undergraduate role, fields of study and university appear directly below his name. The Colorado link wraps when enlarged and stays together when space permits. The hero question, keywords, contact links and interactive demo remain in place.

## Files changed

- `src/components/hero/Hero.astro`
- `e2e/hero-contacts.spec.ts`

## Verification

`npx prettier --check src/components/hero/Hero.astro e2e/hero-contacts.spec.ts`, `npx eslint src/components/hero/Hero.astro e2e/hero-contacts.spec.ts` and `git diff --check` on those files passed. Reproduce on `npx astro dev --port 4488` at `/?seed=123`. The checker can run `npx playwright test e2e/hero-contacts.spec.ts` on the production build.

- ✅ #88. Chromium and WebKit showed the complete introduction at y 170–225 on 375 × 812 and y 306–360 on 1280 × 800. All four keywords and the map were visible. At 375 px the role, institution, question and three contact links also rendered with scripts disabled.
- ✅ #81. The homepage previously measured 490 px at both 320 and 375 px with doubled root text. With the shell and hero fixes in place, both engines matched each viewport at default and doubled size. The heading and playback buttons fit.
- ✅ #80 integration. At 1280 px the hero art ended at x 888 and the open drawer began at x 928.

No input or dependencies needed. Mobile checks used emulation. The checker owns production verification.
