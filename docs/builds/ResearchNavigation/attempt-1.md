# Build report — Research navigation — attempt 1

The homepage keeps its in-page Research link and links RiverNets in Mission to the water-quality topic. Other routes point to the research index, where the search and sharing description lists all three areas.

## Files changed

- `src/components/site/nav.ts` and the navigation in `src/components/site/Header.astro`
- `src/pages/research/index.astro` and `src/components/home/Mission.astro`
- `e2e/research-navigation.spec.ts` and the header navigation case in `e2e/shell.spec.ts`

## How to verify

Run `npm run check`, `npm run lint` and `npm test`. All passed with zero Astro diagnostics and 920 unit tests on the content branch. For development checks run `npx astro dev --port 4490`. The checker can run `npx playwright test e2e/research-navigation.spec.ts e2e/seo.spec.ts e2e/shell.spec.ts` on the production build.

## Acceptance criteria

- ✅ Chromium and WebKit with JavaScript disabled kept four primary links. Pressing Enter on Research from `/?seed=1234` retained that seed and jumped to `#research`.
- ✅ Research from the CV and each topic's breadcrumb led to `/research/`. The header link matched that destination on all three topic pages. An underline and `aria-current` marked the page on the index and the section on topics.
- ✅ Search, Open Graph and Twitter descriptions matched in both engines. The 125-character description named all three topics.
- ✅ The approved Mission text was unchanged. Pressing Enter on RiverNets opened the topic with Methods and Results.

No input or dependencies needed. Production verification belongs to the checker. The academic role line is covered by the hero builder.
