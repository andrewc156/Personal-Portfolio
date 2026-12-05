# Build report — Issue #44 research topic filters — attempt 1

The Garden reads its supported filters from the rendered chips. Research collection IDs determine those chips, topic links and valid work tags. A work item with an unknown tag stops page generation with a diagnostic identifying the item, tag and research directory.

## Files changed

- `src/content.config.ts`, `src/components/content/constants.ts` and `src/components/content/work.ts` remove the fixed list and validate work tags against loaded research entries, including tags on drafts.
- `src/components/content/garden-client.ts`, `src/pages/garden/index.astro` and `src/pages/research/[slug].astro` use the collection-backed tags for navigation and filtering.
- `tests/unit/content/research-tags.test.ts` exercises the content schemas and accessors with a new research area.
- `e2e/content.ts`, `e2e/site.spec.ts`, `e2e/seo.spec.ts` and `e2e/scroll-reveal.spec.ts` use collection-based expectations for topic pages, cards and CV positions. The Garden deep-link test checks the retained URL, selected chip, matching row IDs and empty state.

## Verification and acceptance

- ✅ `npm run check` completed with zero errors, warnings or hints. `npm run lint` passed.
- ✅ `npm test` passed all 930 tests. The fixture accepts an empty `estuary-math` topic, then accepts the first tagged work item and resolves its topic link. Dangling tags trigger diagnostics on both published and draft items.
- ✅ The Garden filter parser reads the same chip values that the research collection renders. Existing tests cover unknown query values and supported empty filters.

## Independent verification

The builder's fixture uses the actual schemas with an in-memory collection reader. The checker owns production builds and browser verification with a temporary research YAML file before and after assigning its first work item.

Needs Andrew and requests to Control: none.
