# Build report — F29 Homepage contact icons — attempt 1

## Summary

The homepage shows Email, LinkedIn, and GitHub icons below the intro keywords. The icons use the existing contact destinations and site colors, with accessible link names and 44 px targets at the default font size.

## Files changed

- `src/components/hero/Hero.astro`
- `docs/builds/F29/attempt-1.md`

## How to verify

```sh
npm run check
npx --no-install eslint src/components/hero/Hero.astro
npx --no-install prettier --check src/components/hero/Hero.astro
npm test
git diff --check
```

## Acceptance criteria

- ✅ The homepage hero renders the three icons beneath its keywords in Email, LinkedIn, GitHub order.
- ✅ The existing `contactLinks()` helper supplies destinations. An empty destination omits its icon, and an empty set omits the row.
- ✅ Native anchors provide keyboard access without JavaScript. Each has a text name and an SVG hidden from assistive technology. The links use site focus styles and targets sized to `2.75rem`.
- ✅ Astro check reported zero diagnostics. ESLint and Prettier passed for `Hero.astro`. All 915 unit tests passed.

## Needs Andrew

None.

## Requests to Control

None.

## Known limitations

The builder verified the implementation through source inspection and automated checks. Browser interaction and theme rendering are for the checker.
