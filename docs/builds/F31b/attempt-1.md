# Build report — F31b Portfolio content and editorial pages — attempt 1

## Summary

The homepage opens with Andrew’s work on RiverNets, four contact links and three illustrated projects. Work, Research, About and the CV use the same restrained typography and preserve the archive, citations, source links and print layout.

## Files changed

- `src/components/home/{Mission,ContactIcon,RecentWork,ProjectArt,ResearchGrid,OpenScience,Teaching,Contact}.astro`
- `src/components/content/{Citation,ContactLinks,ResearchCard,ResearchList,ResearchThumb,WorkRow}.astro`
- `src/pages/{about,cv,garden,research}/index.astro` and `src/pages/research/[slug].astro`
- `src/content.config.ts`, `src/data/copy.yaml` and `src/content/work/project-{rising-water,owlpath,nyc-subway}.yaml`
- `e2e/{academic-cv,drafts,hero-contacts,site}.spec.ts` and `tests/unit/content/featured.test.ts`

## How to verify

Run `npm run check && npm run lint && npm test`. Use `npx astro dev --port 4432` to inspect the pages. The independent checker can run `npx playwright test e2e/{academic-cv,drafts,hero-contacts,site}.spec.ts` against the production build.

## Acceptance criteria (self-check)

- ✅ Astro reported zero diagnostics. Lint and all 931 unit tests passed.
- ✅ Reviewed both themes, project destinations, contact labels and research navigation on the development site.
- ✅ Both Work filter groups fit one row each at 320px and 375px. Accessible names retain full topic titles.
- ✅ No horizontal overflow across eight pages at 12 widths with 100% and 200% text in Chromium and WebKit.
- ✅ Chromium printed the CV in three pages on Letter and A4 in both themes.

## Needs Andrew

The new introduction and invitation use existing facts. Their exact wording remains marked unconfirmed.

## Requests to Control

None.

## Known limitations

Featured projects now use structured metadata. No existing entries used the old boolean field. Production, accessibility, link and performance checks remain with the independent checker.
