# F30 checkpoint 6 final verification

**Verdict — PASS_WITH_NOTES.** The reading-speed reveals, responsive order, link activation, reduced motion and Recent work pin passed final verification. Firefox retains a pre-existing focus-scroll behavior when its drawer closes. Physical phone frame timing remains unmeasured.

The candidate is the production tree merged by PR #31 at `efeca7f`. Its source and tests match the reviewed `5239d2e`. For the performance comparison I independently built checkpoint 4 at `6f61d93` and ran the same mobile Lighthouse configuration against the same five routes.

## Browser and input coverage

| Browser | Evidence |
| --- | --- |
| Installed Google Chrome 158.0.8127.89 | All 22 reveal and drawer cases passed. Both paths exercised real link activation, keyboard focus, desktop row order, independent stacked cards and the pin. |
| Chromium 159.0.8154.6 | Repository browser suite plus independent native and forced-fallback checks. Wheel and PageDown scrolled the document. Emulated touch swipes moved 465 CSS px on each path, then tapping the first Home card opened the expected research detail. |
| Firefox Nightly 159.0 | All 17 reveal/pin cases passed in the installed Playwright Firefox using an isolated profile. Both paths passed wheel, PageDown, fragments, Back/Forward, keyboard focus, no-JS, reduced motion and print. The drawer’s existing instant-close behavior is described below. |
| Installed macOS Safari 27.2 | The Safari app rendered the built site at 1280×800 and 390×844 in a same-origin test frame. It reported actual computed positions, animation starts, anchor history and pin geometry. WebDriver remote automation was disabled, so direct Safari input was outside this run. |
| Playwright WebKit 27.2 | Browser input supplemented the Safari render checks. Wheel, PageDown, fragment history, keyboard focus, reduced motion, print and no-JS passed on both paths. |

The fallback probes made the timeline capability query fail in both CSS and JavaScript. The compiled observer, keyframes and event handlers then ran normally. At a sampled desktop depth, Safari's native cards had 3.91, 6.65 and 10.98 px of travel left. At phone width the first card had 2.52 px left and its two successors retained their full 16 px. Safari’s fallback reported desktop delays of 0, 60 and 120 ms and a single, undelayed phone entrance. The repeatable Chromium and Firefox checks exercised both card grids and the shorter text targets.

## Gates and accessible behavior

- Astro, ESLint, Prettier and Ruff passed. Vitest passed all 915 tests. Pytest passed 598 tests and skipped eight. The build generated ten pages. Combined generated JavaScript was 51,906 bytes gzip. The internal link scan passed all 30 links.
- All 301 applicable repository browser cases passed across the full run and one retry. An explorer axe case reached context teardown and encountered `ENOSPC` writing test artifacts. The same case passed separately. Ten Worker-specific cases skip under Astro preview.
- Fresh mobile Lighthouse runs on Home, the Research index and the water-quality, number-theory and spectral-fractals detail pages each scored **100** in performance, accessibility, best practices and SEO, with **CLS 0**. The checkpoint 4 build produced identical results on every route.
- Measured the Recent work section, grid, citations, All work and following Research section against the recorded pre-pin baseline from checkpoint 4 verification. Both motion paths matched all five rectangles at seven viewport sizes and four scroll offsets to 0.01 CSS px. Actual Chromium tab zoom from 100% to 200% reduced the layout viewport from 1280×813 to 640×406, released the pin, and preserved horizontal fit. Restoring 100% restored the pin.
- Reduced motion and print restored static layout. With delayed observer initialization, an already-visible card stayed at rest at both widths. With JavaScript disabled, contents remained visible on both paths. Keyboard focus and matching fragments settled immediately. Both-path drawer checks measured 24 px below the open header.
- Inspected 42 light/dark views of Home, the index and all three details at 375×812, 768×1024 and 1280×800. Text, links and illustrations fit without horizontal overflow. Minimum initial text contrast was 4.75:1 in light and 6.42:1 in dark on the Research illustration label. All inspected text met 4.5:1. Production content checks passed.
- Verified the six template mappings, values, timing math, grid breakpoints, accessibility behaviors and disabling instructions in the [maintainer guide](../../builds/F30/guide.md). All 17 local links resolve. The guide includes the reviewed Cloudflare branch preview.

## Browser-specific observations

The additional 66-case matrix reused the repository’s reveal and drawer specs across installed Chrome, Firefox and WebKit. It produced 59 passes and seven failed assertions. The failures comprised four Firefox checks that assume a pausable drawer exit, two WebKit checks that expect a mouse press to focus an anchor, and one WebKit check with a half-pixel absolute release tolerance.

- Firefox closed the drawer immediately. The heading cleared the open header by 24 px and the panel had no visible exit to overlap. On Escape, focus returned to the header button and Firefox scrolled to the top. Tab moved outside the closed panel. The same four assertions failed on the checkpoint 4 build, with the same scroll and focus behavior. Both current motion paths retained the pin’s 24 px inset when scrolling back to Recent work.
- WebKit’s release aligned the heading and row bottoms exactly at 10.890625 px on both paths. The shared test expected a hard-coded 10±0.5 px after scrolling. Keyboard focus and the 24 px sticky position passed.
- WebKit left the anchor unfocused on pointerdown. An independent trusted-mouse probe held stationary for 115 ms and checked the actual destination after release. Four upper-edge and four lower-edge presses navigated on each path, and the same counts of deliberate drag-away releases cancelled. Early in the rapidly moving fallback, sampling one pixel inside the lower edge could miss the link before pointerdown. Sampling later during the same entrance gave four direct hits and four successful activations. The sampled translation sometimes differed by a fraction of a pixel while held.
- No physical mid-range phone was available for a device frame-time measurement. The phone-width and touch results above came from desktop engines.

Local gate logs, the browser measurements and visual evidence are in `docs/checks/F30/attempt-10/`. The [checkpoint 5 report](attempt-9.md) covers the initial matched-scroll review. TDA math and geographic data were outside the scope of checkpoint 6.
