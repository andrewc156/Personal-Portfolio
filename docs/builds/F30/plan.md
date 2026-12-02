# Portfolio scroll motion plan

Add short scroll-linked reveals and one desktop sticky heading while preserving the portfolio's content, order, theme, spacing, and native navigation. Each checkpoint requires Andrew's approval before the next begins.

## Effects by section

| Page or section | Effect |
|---|---|
| Home hero | Keep the existing artwork, static fallback, and controls available immediately. |
| Home Mission | Give the heading and paragraph a small rise and fade together. |
| Home Recent work | Reveal the five citations as they enter. On wide, tall screens, hold the left-column heading while the citations pass in the right column. Keep All work in normal flow. |
| Home Research | Stagger the three cards in reading order on desktop. Reveal each card on entry when stacked. |
| Home Open science | Give the heading and intro a small coordinated rise. Keep the repository links steady. |
| Home Teaching & outreach | No effect. The section currently renders no content. |
| Home Contact | No effect. Keep the closing section and links steady. |
| Research index | Keep the title steady and use the same card reveal as on Home. |
| Research detail pages | Keep the title, illustration, and About steady. Give the Methods, Results where present, and Related work headings a small rise. Keep lists and citations steady. |
| About, CV, Garden, Rising water, and 404 | No new motion. |
| Shared header, footer, and settings | Keep existing interaction feedback. |

Recent work is the only pin in this pass. Its existing section height sets the release point. The effect needs no extra scroll space. Parallax is outside this pass.

## Motion settings

| Setting | Starting value |
|---|---|
| Easing | Existing `--ease-out`, `cubic-bezier(0.23, 1, 0.32, 1)` |
| Rise | `8px` desktop and `4px` on small screens |
| Fade | Opacity `0.96` to `1`, subject to contrast checks. Heading-only rises keep full opacity. |
| Native entry range | Settle within about `48px` of scroll after viewport entry. |
| Observer fallback | `280ms` per reveal. Desktop cards stagger by `40ms` up to `80ms`. Native CSS uses short scroll-range offsets. Stacked rows reveal on entry. |
| Sticky heading | Start testing at `64rem` wide and `42rem` tall, with a `24px` top inset plus the measured header height while the settings drawer is open or exiting. |

## Browser behavior

- Render content visible by default. Use CSS view timelines and entry ranges where both are supported. Transition only `transform` and `opacity`. Preserve section anchor positions and bring focused content to its resting state.
- On browsers without the required CSS support, use a single IntersectionObserver for one-shot reveals. Skip items already visible when it initializes. With JavaScript unavailable, this path renders the static page.
- Use CSS sticky within the existing Recent work section. On small or short viewports and in print, use the ordinary layout. Preserve native wheel, touch, keyboard, hash navigation, and history. Reduced motion disables all new reveals, staggering, and pinning. Existing visualization Play controls remain available.
- Use the existing dependencies. Keep scroll-position polling, per-frame JavaScript, and late layout changes out of the motion feature.

## Checkpoints

| Step | Scope | Verification before the approval pause |
|---|---|---|
| 1. Foundation | Add the shared values and opt-in reveal utility. Leave all pages without reveal targets. | Compare rendering and layout against the baseline. Exercise the utility with temporary targets under native support, fallback, reduced motion, and disabled or delayed JS. |
| 2. Basic reveals | Apply Mission, Open science, and the research detail heading effects. | Check anchors, keyboard focus, Back/Forward, reduced motion, and disabled or delayed JS. |
| 3. Staggered lists and cards | Apply Recent work citation and Research card reveals. | Check order at each breakpoint, focus during entry, and contrast throughout the effect. |
| 4. Recent work pin | Enable the desktop sticky heading. | Check its release point, short windows, zoom, settings drawer overlap, anchors, history, and section geometry against the baseline. |
| 5. Final verification | Tune mobile and review compatibility, accessibility, and performance. | Check current Chromium, Firefox, and Safari where available. Compare mobile Lighthouse and layout shift with the baseline. Measure scrolling on a real mid-range phone if available. Provide the preview URL and a guide to where each effect lives and how to adjust or disable it. |

Use `feature/scroll-motion` from `origin/main` for review. Cloudflare Workers Builds provided a branch preview on [PR #22](https://github.com/andrewc156/Personal-Portfolio/pull/22). Verify the preview for this branch after its first push. Split independent work within the current checkpoint across agents when practical. A fresh checker verifies the combined changes before the checkpoint goes to Andrew.
