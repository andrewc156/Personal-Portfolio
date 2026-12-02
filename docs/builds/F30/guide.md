# Portfolio scroll motion

Scroll down from the top of Home at your usual reading pace. Research cards enter the viewport, lift and settle in reading order. At phone width, each stacked card settles as it arrives. The Research index uses the same effect. A direct link to a Home section shows that section at rest. [Checkpoint 5 preview](https://feature-f30-reading-speed-personal-portfolio.chinceaandrew509.workers.dev/)

## Where each effect lives

| Page and target | Source | Behavior |
| --- | --- | --- |
| Home · Mission | [Mission.astro](../../../src/components/home/Mission.astro) | One `data-scroll-reveal="mission"` wrapper moves the heading and paragraph together. The section carries the anchor. |
| Home · Recent work | [RecentWork.astro](../../../src/components/home/RecentWork.astro) | Each of the five citation rows has `data-scroll-reveal="citation"`. The heading has a separate sticky rule. All work scrolls normally. |
| Home · Research | [ResearchGrid.astro](../../../src/components/home/ResearchGrid.astro) | Each card’s list item has `data-scroll-reveal="card"`. The three-column grid starts at a viewport width of 42rem. |
| Research index | [index.astro](../../../src/pages/research/index.astro) | Each card’s list item has `data-scroll-reveal="card"`. The grid fits 15rem tracks with 2rem gaps. Container widths of 32rem, 49rem and 66rem start the two-, three- and four-column stagger patterns. |
| Home · Open science | [OpenScience.astro](../../../src/components/home/OpenScience.astro) | The heading and intro each have `data-scroll-reveal="rise"`. Repository links stay at rest. |
| Research detail | [Topic template](../../../src/pages/research/%5Bslug%5D.astro) | The Methods, Results and Related work headings use `rise` when rendered. Their lists and citations stay at rest. |

## Tune a reveal

Edit the selector for the target in the [shared motion stylesheet](../../../src/styles/scroll-motion.css). Small-screen travel applies at viewport widths up to and including 48rem. A tablet can therefore use shorter travel while still showing a staggered row.

| Target | Travel above 48rem | Travel at or below 48rem | Starting opacity | Native top position, start → rest | Fallback duration |
| --- | ---: | ---: | ---: | --- | ---: |
| Research card | 24px | 16px | 0.90 | 92% → 72% of viewport height | 420ms |
| Mission group | 18px | 12px | 0.94 | 96% → 82% | 340ms |
| Citation | 14px | 10px | 0.96 | 96% → 82% | 340ms |
| Open science and topic headings, Open science intro | 10px | 8px | 1 | 96% → 82% | 340ms |

- **Travel and contrast.** Set `--scroll-reveal-distance` and `--scroll-reveal-small-distance` for the initial downward offset. The keyframes end at zero offset and full opacity. If you lower `--scroll-reveal-opacity`, check small text in both themes. The Research illustration label has the least margin, with starting contrast of 4.75:1 in light and 6.42:1 in dark. [Measured contrast](../../checks/F30/attempt-7.md)
- **Entry depth.** The native `cover` range counts distance scrolled since the target’s resting top crossed the viewport bottom. For cards, `--scroll-reveal-start: 8vh` lets the card enter by 8% of the viewport height before it lifts. `--scroll-reveal-end: 28vh` finishes the first card at 72% from the top. Increase both by the same amount to move the whole gesture farther into view. Change only the end to lengthen or shorten the scroll needed to settle.
- **Stagger.** Both grids set `--scroll-reveal-step` by column, beginning at zero on every row. The shared stylesheet multiplies that step by 12px of scroll on the native path and 60ms on the fallback. Stacked cards use step zero. When changing the number of tracks or the gaps, update the grid’s matching column selectors too.
- **Easing and time.** Both paths use `--ease-out`, currently `cubic-bezier(0.23, 1, 0.32, 1)`. To change only this feature’s curve, edit both animation declarations in the motion stylesheet. The shared token also drives other UI feedback. The observer uses `--scroll-reveal-duration` for elapsed time. [Theme and motion tokens](../../../src/styles/tokens.css)

## Browser behavior and link activation

The CSS feature query and the TypeScript `nativeSupport` string test the same combination of `animation-timeline: view(block 0px)` and `animation-range: cover 8vh cover 28vh`. Keep them in sync if the required syntax changes. On this path scrolling controls progress in either direction, even with JavaScript disabled. [Motion stylesheet](../../../src/styles/scroll-motion.css) · [Observer implementation](../../../src/components/site/scroll-motion.ts)

On the fallback path, one IntersectionObserver watches an out-of-flow marker per offscreen target. Its top follows the same start depth as the native range. Each target animates once, then its active marker clears. Content already visible when the script initializes stays at rest. Without JavaScript or IntersectionObserver, the fallback displays the static page. [Shell initialization](../../../src/components/site/shell-client.ts)

Keyboard focus and fragment targets settle immediately. During a fallback entrance, pressing a link holds its exact animation frame through release. Dragging away cancels the click and lets the animation finish. Keep these behaviors when tuning link-bearing cards and citations. [Browser regression tests](../../../e2e/scroll-reveal.spec.ts)

## Tune the Recent work pin

The local media query in Recent work enables the sticky heading on screens at least 64rem wide and 42rem tall with standard motion. Its normal top inset is `--space-5` (1.5rem, typically 24px). While the settings drawer opens or exits, a second rule adds the measured `--shell-header-h`, using `--header-h` as its fallback. To adjust clearance, change the inset in both local rules. The containing grid row sets the release point. [RecentWork.astro](../../../src/components/home/RecentWork.astro) · [Header measurement](../../../src/components/site/settings.ts)

## Disable motion

- **For a reader**, turn on the operating system’s reduced-motion preference. It disables the reveals, stagger and Recent work pin together. Print also uses the ordinary layout.
- **For one target**, remove its entire `data-scroll-reveal` attribute in the template above. An empty attribute still opts into the default rise. Keep the original section IDs and links.
- **For the pin alone**, remove the sticky media block from Recent work. Keep the list items’ reveal attributes to retain their entrances.
- **For the whole feature**, remove the reveal attributes from all six templates and remove the Recent work sticky block. With zero targets the shared initializer returns immediately. If retiring the feature permanently, also remove the motion stylesheet import and the matching initializer import and call. [Global stylesheet](../../../src/styles/global.css) · [Shell initialization](../../../src/components/site/shell-client.ts)
