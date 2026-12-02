# Portfolio scroll motion plan

Add short scroll-linked reveals and one desktop sticky heading while preserving the portfolio's content, order, theme, spacing, and native navigation. Each checkpoint requires Andrew's approval before the next begins.

## Effects by section

| Page or section | Effect |
|---|---|
| Home hero | Keep the existing artwork, static fallback, and controls available immediately. |
| Home Mission | Give the heading and paragraph a coordinated rise and fade. |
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

## Motion direction for the next preview

The first four checkpoints shipped an 8px desktop rise, a 4px mobile rise, and a fade from 96% opacity. On andrewchincea.com the movement was hard to see during ordinary scrolling. Use the Research cards as the clearest Apple-like gesture. As a row enters, the first card lifts into place and slows to a smooth stop. Its neighbors follow closely enough that the row feels like one movement. Mission introduces that rhythm with a single coordinated lift. Give citations a quieter entrance so the reader can follow a title as it moves.

| Target | Desktop rise | Small-screen rise | Starting opacity |
|---|---|---|---|
| Research cards on Home and the Research index | 24px | 16px | 0.90 |
| Mission heading and paragraph, moving together | 18px | 12px | 0.94 |
| Recent work citations, individually | 14px | 10px | 0.96 |
| Open science intro and heading, and research detail headings | 10px | 8px | 1 |

Treat these as starting values for checkpoint 5. Finish every reveal at zero translation and full opacity. Keep the existing ease-out curve, `cubic-bezier(0.23, 1, 0.32, 1)`, for a single smooth deceleration without bounce. Check the lowest-contrast text in each target at its starting opacity in both themes. Raise opacity if necessary and keep travel as the main visual cue.

- **Native scroll timing.** The original 48px entry range ends while a card is still at the bottom edge of the screen. For cards, start when the top of the card crosses roughly 92% of the viewport height and settle near 72%. Measure these positions from the viewport top so short headings and tall cards can each finish their travel. For text use a shorter span, roughly 96% to 82%. Within a desktop card row, offset each successive card by about 12px of scroll. Restart the sequence for each row and remove the offset for stacked cards.
- **Observer fallback.** Trigger at the same visible depth as the native effect. Start with 420ms for cards, 340ms for text, and a 60ms interval between cards entering together in a desktop row. A single card on mobile begins as soon as it reaches the trigger.
- **Recent work pin.** Retain the 64rem width and 42rem height thresholds, 24px top inset, and clearance for the measured header while the settings drawer opens or exits.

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
| 5. Tune visibility at reading speed | Apply the new motion settings to existing reveal targets. Start with the Research cards, then tune the text against them. | Compare the current live site with the preview at normal speed on desktop and phone widths. On a first pass, Andrew should see the row arrive in order and a stacked card settle into place without slowing down to catch either effect. A citation should stay readable through its entrance. Share matched real-time recordings of the same scroll on both versions for approval. |
| 6. Final verification | Review the approved motion across input methods and browsers. | Repeat the checkpoint 2–4 checks under native timelines and the observer fallback. Check current Chromium, Firefox, and Safari where available. Compare mobile Lighthouse and layout shift with the baseline. Measure scrolling on a real mid-range phone if available. Provide the preview URL and a guide to where each effect lives and how to adjust or disable it. |

Start the tuning branch from current `origin/main` so the preview includes the four merged checkpoints. Cloudflare Workers Builds provided a branch preview on [PR #22](https://github.com/andrewc156/Personal-Portfolio/pull/22). Verify the preview for this branch after its first push. Split independent work within the current checkpoint across agents when practical. A fresh checker verifies the combined changes before the checkpoint goes to Andrew.
