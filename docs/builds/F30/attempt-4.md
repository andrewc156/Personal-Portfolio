# Build report — F30 Recent work pin — attempt 4

The Recent work heading stays 24px from the top of the viewport as its citations scroll past. The existing two-column grid sets its release point. Opening Art settings adds the measured header height to that inset until the drawer finishes closing.

## Files changed

- `src/components/home/RecentWork.astro` scopes the sticky position to this heading.
- `e2e/scroll-reveal.spec.ts` covers pinning, release at the bottom of the row, All work link movement, and the media conditions.
- `e2e/settings-drawer.spec.ts` checks the heading’s clearance with the drawer open, halfway through its exit, and after dismissal.

## Acceptance criteria

- ✅ The screen media query requires at least 64rem width, 42rem height, and the no-preference motion setting. Print, reduced motion, and smaller viewports use the ordinary layout.
- ✅ The section retains its existing markup, grid, padding, and anchor. The All work link stays in the citation column.
- ✅ The heading uses the existing header measurement and drawer state attributes. This change adds no script or dependency.
- ✅ `npm run check` returned zero diagnostics, `npm run lint` passed, and `npm test` passed all 915 tests.

## Browser verification

Run `npm run build` and `npx playwright test e2e/scroll-reveal.spec.ts e2e/settings-drawer.spec.ts`. The checker owns the browser results, including baseline geometry, zoom, and navigation.

No content or implementation decisions require Andrew’s input.
