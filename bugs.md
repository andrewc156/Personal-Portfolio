# Portfolio issue history

This snapshot covers all **129 [GitHub issues](https://github.com/andrewc156/Personal-Portfolio/issues?q=is%3Aissue)** filed as of December 28, 2026 at 14:18 UTC. There were 107 closed and 22 open. It includes questions, enhancements and testing requests. Pull requests share the number sequence and are excluded.

[View current open issues](https://github.com/andrewc156/Personal-Portfolio/issues?q=is%3Aissue%20is%3Aopen) · [New findings](#new-findings) · [Findings after the snapshot](#findings-after-the-snapshot) · [Recurring patterns](#recurring-patterns)

## New findings

All five problems reproduced on [the version tested](https://github.com/andrewc156/Personal-Portfolio/commit/1d24bc6f622c61d901744a97776938f260d76832) before the keyboard changes. The WebKit return in #195 required a simulated change to the page height on that build. All five were open at the time of the snapshot.

- **[#190](https://github.com/andrewc156/Personal-Portfolio/issues/190) · Scrolling after the page settles.** After Back, wait for the page to stop, scroll down 500 pixels and press Tab. Chromium, Firefox and WebKit returned to the top. A later wheel gesture after PageUp produced another jump to the top from 300 pixels down. The timing distinguishes these reports from wheel input during restoration in #172 and #176.
- **[#191](https://github.com/andrewc156/Personal-Portfolio/issues/191) · Focus returns below the screen.** In macOS Playwright WebKit, three quick plain Tabs or Shift+Tabs during PageUp took focus out of the page and back to Open science. The page reached the intended position, but the disclosure was entirely offscreen in all 18 observations. This differs from the scroll reversal between links in #188. Native Safari still needs confirmation.
- **[#192](https://github.com/andrewc156/Personal-Portfolio/issues/192) · Releasing Option near the end of PageUp.** In macOS WebKit, pressing Option+Tab and then plain Tab about 250 ms later left the Email link focused above the viewport in four of four trials. Both slightly earlier and later key presses kept focus visible.
- **[#193](https://github.com/andrewc156/Personal-Portfolio/issues/193) · Tabbing from Open science in a short window.** At 667 × 320, a second Tab near the end of PageUp could move focus to Overview while the page scrolled past it. Focus was offscreen in 3 of 48 Chromium trials and 11 of 48 WebKit trials.
- **[#195](https://github.com/andrewc156/Personal-Portfolio/issues/195) · Back stops above the reading position.** In the [first CI run](https://github.com/andrewc156/Personal-Portfolio/actions/runs/52288685703/job/161706531064) and [the next](https://github.com/andrewc156/Personal-Portfolio/actions/runs/52307495626/job/161769473070), WebKit ended up 31 pixels above the position where the reader followed About. Separate tests showed two ways this can happen before any keypress. On macOS the page was initially too short to restore the saved position. It stayed 15 pixels short, making Spectral analysis the first fully visible control instead of Open science. On Linux, with wider fallback text, WebKit restored the position and then moved up 47 pixels when the fonts loaded. The CI traces lack the first position needed to tell the two cases apart.

## Findings after the snapshot

The counts and issue index reflect the December 28 snapshot. Later reports appear here.

- **[#212](https://github.com/andrewc156/Personal-Portfolio/issues/212) · At 280 px, the sticky label can hide the requested score at normal text size, December 31, 2026 UTC.** In the third RiverNets table, move three steps right and ask the browser to reveal Water temperature (0.860) for the full model. Chromium and Firefox left the entire score behind the label, with Dissolved oxygen (0.722) visible instead. Check the requested value and heading separately from any partly visible neighbors. This also happens without the column snapping used at 200% text.
- **[#209](https://github.com/andrewc156/Personal-Portfolio/issues/209) · Resizing the RiverNets poster can lose the current score column, December 31, 2026 UTC.** At 320 × 700 and 200% text, use the arrow keys to reach Specific conductance (0.38) in the first table. Change the viewport to 700 × 320 and back. Playwright WebKit returned to Water temperature (0.86). Chromium retained the original column. Check the heading as well as the visible number after resizing.
- **[#208](https://github.com/andrewc156/Personal-Portfolio/issues/208) · A keyboard step hides the minus sign in the RiverNets holdout table, December 31, 2026 UTC.** At 528 × 800 and 200% text in Chromium, one Right Arrow press moved the second table by 40 px. The sticky label covered the first 16.7 px of −0.11 in the “Specific conductance, Ridge” row. At 527 px each step showed a whole column. Check both sides of the point where the table changes layout.
- **[#207](https://github.com/andrewc156/Personal-Portfolio/issues/207) · The RiverNets poster can show the wrong score after a request to scroll back, December 31, 2026 UTC.** At 375 × 568 with 200% text, start at the last column of the first table. Calling `scrollIntoView` with nearest alignment on Specific conductance (0.38) in the Graph-Laplacian row left pH (0.12) visible. Starting at the first column worked. Chromium, Firefox and WebKit each missed 16 of 45 requests across the four tables. The test exercised the browser API. It did not measure screen reader or browser search behavior.
- **[#205](https://github.com/andrewc156/Personal-Portfolio/issues/205) · A row label clips a minus sign in the RiverNets poster, December 30, 2026.** At 280 × 700 with 200% text and `.12em` letter spacing, the third table had 124 px beside the label for a 135 px score column. The “Annual cycle” row partly covered the minus sign in −0.721 before the first horizontal gesture and after scrolling back. Chromium, Firefox and WebKit reproduced this with and without JavaScript.
- **[#203](https://github.com/andrewc156/Personal-Portfolio/issues/203) · A failed grid request pushes a lake row offscreen, December 30, 2026.** At 320 × 568 with 200% text, open the ranked lake table while the Colorado elevation request is pending. In WebKit, a simulated HTTP 503 enlarged the error message and moved the 13th row from 383 px to 638 px below the top of the viewport. Chromium and Firefox kept it within 1 px of its starting position. Test both successful and failed requests with a row near the bottom of the screen.
- **[#201](https://github.com/andrewc156/Personal-Portfolio/issues/201) · A click during a resize loses its selection, December 30, 2026.** On [terrain with seed 42](https://andrewchincea.com/rising-water/terrain/?seed=42), press End, open Art settings and click Lake 1 on the map or barcode. Chromium, Firefox and WebKit lost the selection if the test held resize notifications until after the click. With normal notifications and a controlled clock, a click 199 ms after the resize notification lost the selection. A click at 201 ms kept it. Check the highlight and the accessible summary after the map settles.
- **[#199](https://github.com/andrewc156/Personal-Portfolio/issues/199) · A filter hides the highlight for a lake that remains selected, December 30, 2026.** On terrain with seed 42, select Lake 1, hover over Lake 7 on the barcode, then reduce Max bars to five. Lake 1 still qualifies. Chromium, Firefox and WebKit showed the water level and no highlight while the accessible summary still named Lake 1. Check the selected lake and the hovered lake separately after changing a filter.
- **[#198](https://github.com/andrewc156/Personal-Portfolio/issues/198) · A hidden lake still consumes Escape, December 30, 2026.** On [terrain with seed 42](https://andrewchincea.com/rising-water/terrain/?seed=42), select the second bar and press Home to lower the water below its starting height. Neither the map nor the accessible summary identifies a selection. With the pointer on dry land, the first Escape clears the hover readout and leaves Art settings open. The second closes it. Chromium, Firefox and WebKit agreed. Test what Escape does after a selection disappears as well as while it is visible.
- **[#196](https://github.com/andrewc156/Personal-Portfolio/issues/196) · Skip link at 400% text, December 30, 2026.** At 280 × 568 in Playwright Chromium on macOS, the [original About page](https://github.com/andrewc156/Personal-Portfolio/commit/cca6c979ed29dcab6f833b8038e007f30e88cc04) was 401 px wide and the focus ring ended at 405.3 px. With [the change for #183](https://github.com/andrewc156/Personal-Portfolio/pull/197), the link fit through 300% text. At 400% text the page was still 307 px wide and the ring ended at 310.9 px. Check the page width and the outer edge of the ring at both text sizes.

**Keyboard tests can miss the moment they mean to check.** In [#211](https://github.com/andrewc156/Personal-Portfolio/issues/211), filed December 31, 2026, delaying every Playwright command by 50 ms caused one failure in 36 trials. At 85 ms, nine failed. All 36 ran successfully at normal speed. These were simulated delays on macOS. For #177, #188 and #211, record the scroll position and focus at each keypress so a late test input can be distinguished from a page that moves focus offscreen.

**Three terrain reports involve a change after a selection.** Lowering the water, filtering the bars and resizing the map can each affect what the reader sees and what the next input does. For each change, compare the highlight, the accessible summary and the effect of the next Escape once the map settles.

**A table can scroll to the end and still hide a score.** For #181, #205 and #207, check each stop in both directions. Compare every visible sign and digit with the column heading and row label, including the edges of neighboring columns. Request the same score from both ends and the middle, then verify which column actually appeared.

## Recurring patterns

**Accessibility issues span five areas.** Of the 93 issues labeled `bug`, 59 also carry `accessibility`. All 18 open bugs at that time had both labels. The four other open issues need Andrew's input (#8, #12, #100 and #105).

| Area | Issues | Open | Bug | Accessibility | Both labels |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Colorado explorer](#colorado-explorer) | 33 | 1 | 26 | 19 | 17 |
| [Terrain and Art settings](#terrain-and-art-settings) | 25 | 3 | 22 | 14 | 13 |
| [Research, work and CV](#research-work-and-cv) | 23 | 3 | 10 | 8 | 5 |
| [Navigation and focus](#navigation-and-focus) | 23 | 9 | 21 | 18 | 17 |
| [Hosting, setup and testing](#hosting-setup-and-testing) | 16 | 1 | 5 | 0 | 0 |
| [Layout and shared controls](#layout-and-shared-controls) | 9 | 5 | 9 | 7 | 7 |
| **Total** | **129** | **22** | **93** | **66** | **59** |

Each issue appears in one area, chosen by its main subject. GitHub labels can overlap. Filing dates reflect when people reported problems. For example, 50 issues were filed on December 25 UTC, so the spike alone tells us little about when those problems began.

### What to test together

- **The Colorado explorer and generated terrain account for 48 of 93 bugs.** A visible selection can disagree with the cursor, highlighted lake or spoken description (#37, #38, #134, #135, #148). Switch between pointer, touch and keyboard while the map changes. Compare the highlight, the readout and the screen reader announcement after each action.
- **Navigation depends on the next input.** Back and Forward can land in the right place, then Tab moves the reader away (#143, #167, #168, #171, #172, #176, #188). Measure the position both when the page returns and when fonts finish loading (#195). Test both directions while the page is moving, at the last frame and after it settles. Include both links and disclosures as starting points. Check which element has focus, how much is visible and where the next two keys land.
- **Enlarged text exposes shared layout limits.** Header, data link, CV and research reports (#81, #153, #160, #169, #170) describe sideways scrolling. Five later reports cover 300% text across different parts of the site (#183 through #187). Check widths of 280 and 320 CSS pixels with enlarged text. Include the skip link, focus ring, long titles and error page.
- **Slow and failed downloads need separate checks.** A delayed font or image can hold up controls (#55, #124). A missing script can strand a reader without usable content (#129, #130, #146). Test a stalled request and a failed request separately. Check which controls work and what the reader can still see.

## Issue index

Dates are in UTC. Follow an issue number for its reproduction steps, discussion and current status. Titles and labels reflect the snapshot.

### Colorado explorer

| Issue | Title | Filed | State at snapshot | Labels |
| --- | --- | --- | --- | --- |
| [#14](https://github.com/andrewc156/Personal-Portfolio/issues/14) | Explorer place labels: minor CI3 notes | 2026-11-27 | Closed 2026-11-27 | `bug` |
| [#35](https://github.com/andrewc156/Personal-Portfolio/issues/35) | Correct the equality case in the explorer’s barcode stability explanation | 2026-12-03 | Closed 2026-12-10 | `bug` |
| [#36](https://github.com/andrewc156/Personal-Portfolio/issues/36) | Distinguish merge order from barcode heights in the Rising water explainer | 2026-12-03 | Closed 2026-12-03 | `bug` |
| [#37](https://github.com/andrewc156/Personal-Portfolio/issues/37) | Clicking a live persistence-diagram point can select the wrong Colorado lake | 2026-12-03 | Closed 2026-12-09 | `bug` |
| [#38](https://github.com/andrewc156/Personal-Portfolio/issues/38) | Keyboard map cursor can show elevation and coordinates for a different cell | 2026-12-03 | Closed 2026-12-05 | `bug` `accessibility` |
| [#39](https://github.com/andrewc156/Personal-Portfolio/issues/39) | A failed Colorado rebuild removes the last working basin mask from the manifest | 2026-12-03 | Closed 2026-12-09 | `bug` |
| [#40](https://github.com/andrewc156/Personal-Portfolio/issues/40) | Honor Reduce Motion when it changes during Colorado explorer playback | 2026-12-03 | Closed 2026-12-09 | `bug` `accessibility` |
| [#47](https://github.com/andrewc156/Personal-Portfolio/issues/47) | Identify a reproducible generator revision for each published Colorado artifact | 2026-12-03 | Closed 2026-12-09 | `bug` `documentation` |
| [#48](https://github.com/andrewc156/Personal-Portfolio/issues/48) | Link the explorer’s persistence-engine source directly to its implementation | 2026-12-03 | Closed 2026-12-05 | `enhancement` |
| [#52](https://github.com/andrewc156/Personal-Portfolio/issues/52) | Make the published explorer dataset accessible directly from About the data | 2026-12-03 | Closed 2026-12-05 | `enhancement` |
| [#55](https://github.com/andrewc156/Personal-Portfolio/issues/55) | A slow text font keeps the Colorado explorer controls disabled after the map has painted | 2026-12-03 | Closed 2026-12-03 | `bug` |
| [#83](https://github.com/andrewc156/Personal-Portfolio/issues/83) | Let phone users see the Rising water map while adjusting the water level | 2026-12-12 | Closed 2026-12-12 | `enhancement` |
| [#84](https://github.com/andrewc156/Personal-Portfolio/issues/84) | Keep each lake name visible with its Show button in the mobile ranking table | 2026-12-12 | Closed 2026-12-12 | `accessibility` `enhancement` |
| [#85](https://github.com/andrewc156/Personal-Portfolio/issues/85) | Prevent redundant live updates from the Rising water level readout during playback | 2026-12-12 | Closed 2026-12-12 | `accessibility` `enhancement` |
| [#92](https://github.com/andrewc156/Personal-Portfolio/issues/92) | Serve the Colorado elevation grid with an explicit binary media type | 2026-12-12 | Closed 2026-12-12 | `enhancement` |
| [#112](https://github.com/andrewc156/Personal-Portfolio/issues/112) | Explain how splitting an existing island creates a new barcode interval | 2026-12-25 | Closed 2026-12-26 | `documentation` |
| [#113](https://github.com/andrewc156/Personal-Portfolio/issues/113) | Keep place labels from covering the selected lake and its annotations | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#114](https://github.com/andrewc156/Personal-Portfolio/issues/114) | Make both the pit and pass distinguishable when a lake spans adjacent cells | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#116](https://github.com/andrewc156/Personal-Portfolio/issues/116) | Don’t replace a tapped elevation when the user scrolls across the Colorado map | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#118](https://github.com/andrewc156/Personal-Portfolio/issues/118) | Make selectable Colorado barcode intervals visible before the water reaches them | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#122](https://github.com/andrewc156/Personal-Portfolio/issues/122) | Remove unusable selection instructions when the Colorado grid fails to load | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#123](https://github.com/andrewc156/Personal-Portfolio/issues/123) | Keep broken relief-image text out of the Colorado map | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#124](https://github.com/andrewc156/Personal-Portfolio/issues/124) | Let the Colorado explorer start if its background image stalls | 2026-12-25 | Closed 2026-12-25 | `bug` |
| [#127](https://github.com/andrewc156/Personal-Portfolio/issues/127) | Keep the Colorado map cursor and its elevation in view during keyboard inspection | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#128](https://github.com/andrewc156/Personal-Portfolio/issues/128) | Select the bar under the pointer in a dense Colorado barcode | 2026-12-25 | Closed 2026-12-25 | `bug` |
| [#129](https://github.com/andrewc156/Personal-Portfolio/issues/129) | Offer the static Colorado explorer when its JavaScript bundle fails to load | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#147](https://github.com/andrewc156/Personal-Portfolio/issues/147) | Give the Colorado Play and Pause button an unambiguous accessible state | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#148](https://github.com/andrewc156/Personal-Portfolio/issues/148) | Keep the Colorado cell announcement in sync when the water level changes | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#149](https://github.com/andrewc156/Personal-Portfolio/issues/149) | Describe points in the Colorado diagram’s selection instructions | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#151](https://github.com/andrewc156/Personal-Portfolio/issues/151) | Distinguish the selected units and chart view in forced colors | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#152](https://github.com/andrewc156/Personal-Portfolio/issues/152) | Keep the Colorado lake legend visible when forced colors are active | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#160](https://github.com/andrewc156/Personal-Portfolio/issues/160) | Keep Colorado data links inside the page at enlarged text sizes | 2026-12-26 | Closed 2026-12-26 | `bug` `accessibility` |
| [#178](https://github.com/andrewc156/Personal-Portfolio/issues/178) | Keep the ranked lake table in view when the Colorado grid finishes loading | 2026-12-27 | Open | `bug` `accessibility` |

### Terrain and Art settings

| Issue | Title | Filed | State at snapshot | Labels |
| --- | --- | --- | --- | --- |
| [#8](https://github.com/andrewc156/Personal-Portfolio/issues/8) | Decide on viewport-fit=cover for the Settings sheet safe area | 2026-11-27 | Open | `enhancement` `needs-andrew` |
| [#11](https://github.com/andrewc156/Personal-Portfolio/issues/11) | F28 follow-ups: header unpins during drawer exit; tighten the interrupt test | 2026-11-27 | Closed 2026-11-27 | `enhancement` `testing` |
| [#17](https://github.com/andrewc156/Personal-Portfolio/issues/17) | Hero toolbar: Animation select is shorter than the Settings button in Safari/WebKit | 2026-11-27 | Closed 2026-11-27 | `bug` |
| [#41](https://github.com/andrewc156/Personal-Portfolio/issues/41) | Preserve the edited terrain seed across an interrupted hero mode switch | 2026-12-03 | Closed 2026-12-09 | `bug` |
| [#98](https://github.com/andrewc156/Personal-Portfolio/issues/98) | Give old terrain links a useful destination when JavaScript is disabled | 2026-12-24 | Closed 2026-12-24 | `accessibility` `enhancement` |
| [#109](https://github.com/andrewc156/Personal-Portfolio/issues/109) | Show and announce half-percent steps on the generated terrain water slider | 2026-12-25 | Closed 2026-12-26 | `bug` `accessibility` |
| [#117](https://github.com/andrewc156/Personal-Portfolio/issues/117) | Prevent the live elevation from overlapping the last tick on the terrain barcode | 2026-12-25 | Closed 2026-12-26 | `bug` `accessibility` |
| [#125](https://github.com/andrewc156/Personal-Portfolio/issues/125) | Prevent Art settings from collapsing the terrain map to zero width with enlarged text | 2026-12-25 | Closed 2026-12-26 | `bug` `accessibility` |
| [#126](https://github.com/andrewc156/Personal-Portfolio/issues/126) | Keep the selected terrain view name readable on a narrow screen with enlarged text | 2026-12-25 | Closed 2026-12-26 | `bug` `accessibility` |
| [#130](https://github.com/andrewc156/Personal-Portfolio/issues/130) | Show a clean still image when the terrain script cannot load | 2026-12-25 | Closed 2026-12-26 | `bug` |
| [#131](https://github.com/andrewc156/Personal-Portfolio/issues/131) | Restore the matching terrain when Back or Forward changes the seed | 2026-12-25 | Closed 2026-12-25 | `bug` |
| [#132](https://github.com/andrewc156/Personal-Portfolio/issues/132) | Keep a manually entered terrain seed through the playback loop boundary | 2026-12-25 | Closed 2026-12-25 | `bug` |
| [#133](https://github.com/andrewc156/Personal-Portfolio/issues/133) | Refresh an untouched Seed field when playback generates a new terrain | 2026-12-25 | Closed 2026-12-25 | `bug` |
| [#134](https://github.com/andrewc156/Personal-Portfolio/issues/134) | Stop a stationary mouse pointer from masking keyboard lake selections | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#135](https://github.com/andrewc156/Personal-Portfolio/issues/135) | Prevent hover from announcing an unclicked terrain bar as selected | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#136](https://github.com/andrewc156/Personal-Portfolio/issues/136) | Keep terrain keyboard focus when Escape clears a selection beside Art settings | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#137](https://github.com/andrewc156/Personal-Portfolio/issues/137) | Avoid selecting a terrain lake when a touch scroll cancels the tap | 2026-12-25 | Closed 2026-12-25 | `bug` `accessibility` |
| [#138](https://github.com/andrewc156/Personal-Portfolio/issues/138) | Pause terrain playback when only the panel edge is still onscreen | 2026-12-25 | Closed 2026-12-25 | `bug` |
| [#139](https://github.com/andrewc156/Personal-Portfolio/issues/139) | Forward encoded hero fragments in older shared terrain links | 2026-12-25 | Closed 2026-12-27 | `bug` |
| [#150](https://github.com/andrewc156/Personal-Portfolio/issues/150) | Match generated terrain help to the active diagram or island view | 2026-12-25 | Closed 2026-12-26 | `bug` `accessibility` |
| [#164](https://github.com/andrewc156/Personal-Portfolio/issues/164) | Keep the Art settings close button visible and tappable at 300% text | 2026-12-26 | Closed 2026-12-27 | `bug` `accessibility` |
| [#165](https://github.com/andrewc156/Personal-Portfolio/issues/165) | Fit the terrain header controls inside a 320 px viewport with enlarged text | 2026-12-26 | Closed 2026-12-27 | `bug` `accessibility` |
| [#174](https://github.com/andrewc156/Personal-Portfolio/issues/174) | Avoid false failures when Chromium reports equivalent touch button colors | 2026-12-27 | Closed 2026-12-28 | `bug` |
| [#179](https://github.com/andrewc156/Personal-Portfolio/issues/179) | Close Art settings on the first Escape when only dry land is hovered | 2026-12-27 | Open | `bug` `accessibility` |
| [#180](https://github.com/andrewc156/Personal-Portfolio/issues/180) | Keep a keyboard selection made while the terrain drawer resizes | 2026-12-27 | Open | `bug` `accessibility` |

### Research, work and CV

| Issue | Title | Filed | State at snapshot | Labels |
| --- | --- | --- | --- | --- |
| [#15](https://github.com/andrewc156/Personal-Portfolio/issues/15) | Content decisions for Andrew (docs/QUESTIONS.md) | 2026-11-27 | Closed 2026-11-27 | `documentation` `question` `needs-andrew` |
| [#43](https://github.com/andrewc156/Personal-Portfolio/issues/43) | Reject impossible calendar dates and reversed work ranges at content validation | 2026-12-03 | Closed 2026-12-09 | `bug` |
| [#44](https://github.com/andrewc156/Personal-Portfolio/issues/44) | A new research topic can generate a Garden filter that silently shows all work | 2026-12-03 | Closed 2026-12-09 | `bug` |
| [#51](https://github.com/andrewc156/Personal-Portfolio/issues/51) | Tell Garden readers when a poster or paper row opens its research area | 2026-12-03 | Closed 2026-12-05 | `enhancement` |
| [#86](https://github.com/andrewc156/Personal-Portfolio/issues/86) | Give the web CV a clean print layout without site navigation and theme controls | 2026-12-12 | Closed 2026-12-12 | `enhancement` |
| [#87](https://github.com/andrewc156/Personal-Portfolio/issues/87) | Give each Recent work citation a useful destination on the homepage | 2026-12-12 | Closed 2026-12-12 | `enhancement` |
| [#88](https://github.com/andrewc156/Personal-Portfolio/issues/88) | Introduce Andrew’s academic role and link directly to RiverNets from the homepage | 2026-12-12 | Closed 2026-12-12 | `enhancement` |
| [#89](https://github.com/andrewc156/Personal-Portfolio/issues/89) | Make linked Garden projects distinguishable from plain entries on touchscreens | 2026-12-12 | Closed 2026-12-12 | `accessibility` `enhancement` |
| [#91](https://github.com/andrewc156/Personal-Portfolio/issues/91) | Clarify which RiverNets result the 0.02 baseline belongs to | 2026-12-12 | Closed 2026-12-12 | `enhancement` `needs-andrew` |
| [#97](https://github.com/andrewc156/Personal-Portfolio/issues/97) | Make the full RiverNets poster readable with a screen reader | 2026-12-24 | Closed 2026-12-24 | `accessibility` `enhancement` |
| [#100](https://github.com/andrewc156/Personal-Portfolio/issues/100) | Review the revised RiverNets introduction and contact invitation | 2026-12-24 | Open | `question` `needs-andrew` |
| [#104](https://github.com/andrewc156/Personal-Portfolio/issues/104) | Update OwlPath’s program coverage on Work and the CV | 2026-12-25 | Closed 2026-12-26 | `documentation` |
| [#105](https://github.com/andrewc156/Personal-Portfolio/issues/105) | Clarify which local readings the RiverNets poster scores depend on | 2026-12-25 | Open | `documentation` `needs-andrew` |
| [#106](https://github.com/andrewc156/Personal-Portfolio/issues/106) | Correct the size of the repeated station holdouts in the RiverNets results | 2026-12-25 | Closed 2026-12-26 | `bug` `documentation` |
| [#107](https://github.com/andrewc156/Personal-Portfolio/issues/107) | Correct the zero baseline for R² in the accessible RiverNets poster | 2026-12-25 | Closed 2026-12-26 | `bug` `documentation` |
| [#108](https://github.com/andrewc156/Personal-Portfolio/issues/108) | Distinguish the subway incident timeline from the shorter ridership analysis | 2026-12-25 | Closed 2026-12-26 | `documentation` |
| [#140](https://github.com/andrewc156/Personal-Portfolio/issues/140) | Keep signed RiverNets scores usable when copied as plain text | 2026-12-25 | Closed 2026-12-26 | `bug` `accessibility` |
| [#141](https://github.com/andrewc156/Personal-Portfolio/issues/141) | Keep RiverNets model names visible when reading the rightmost scores on phones | 2026-12-25 | Closed 2026-12-26 | `accessibility` `enhancement` |
| [#142](https://github.com/andrewc156/Personal-Portfolio/issues/142) | Apply shared Work filters before visitors can follow a conflicting filter link | 2026-12-25 | Closed 2026-12-25 | `bug` |
| [#153](https://github.com/andrewc156/Personal-Portfolio/issues/153) | Wrap CV research role titles on narrow screens with enlarged, spaced text | 2026-12-25 | Closed 2026-12-26 | `bug` `accessibility` |
| [#169](https://github.com/andrewc156/Personal-Portfolio/issues/169) | Keep CV degrees and coursework within the page at 300% text | 2026-12-27 | Closed 2026-12-27 | `bug` `accessibility` |
| [#170](https://github.com/andrewc156/Personal-Portfolio/issues/170) | Keep research topic pages within a 320 px screen at 300% text | 2026-12-27 | Closed 2026-12-27 | `bug` `accessibility` |
| [#181](https://github.com/andrewc156/Personal-Portfolio/issues/181) | Let short horizontal wheel gestures advance the RiverNets score tables | 2026-12-27 | Open | `bug` `accessibility` |

### Navigation and focus

| Issue | Title | Filed | State at snapshot | Labels |
| --- | --- | --- | --- | --- |
| [#9](https://github.com/andrewc156/Personal-Portfolio/issues/9) | QA-19: Tab can escape the modal Settings sheet in WebKit | 2026-11-27 | Closed 2026-11-27 | `bug` `accessibility` |
| [#27](https://github.com/andrewc156/Personal-Portfolio/issues/27) | Bug: Website Scrolls down to Mission when refreshed | 2026-12-02 | Closed 2026-12-02 | `bug` |
| [#49](https://github.com/andrewc156/Personal-Portfolio/issues/49) | Clicking the active Garden filter adds invisible steps to browser Back | 2026-12-03 | Closed 2026-12-05 | `bug` |
| [#53](https://github.com/andrewc156/Personal-Portfolio/issues/53) | Homepage section links discard the configured hero and reload the entire page | 2026-12-03 | Closed 2026-12-09 | `bug` |
| [#80](https://github.com/andrewc156/Personal-Portfolio/issues/80) | Prevent the Art settings drawer from hiding controls and links with keyboard focus | 2026-12-12 | Closed 2026-12-12 | `bug` `accessibility` |
| [#82](https://github.com/andrewc156/Personal-Portfolio/issues/82) | Restore keyboard focus when Garden history hides the active result or reset link | 2026-12-12 | Closed 2026-12-12 | `bug` `accessibility` |
| [#90](https://github.com/andrewc156/Personal-Portfolio/issues/90) | Make Research navigation consistent on the index and topic pages | 2026-12-12 | Closed 2026-12-12 | `enhancement` |
| [#143](https://github.com/andrewc156/Personal-Portfolio/issues/143) | Keep the next Tab aligned with the homepage section restored by Back or Forward | 2026-12-25 | Closed 2026-12-27 | `bug` `accessibility` |
| [#144](https://github.com/andrewc156/Personal-Portfolio/issues/144) | Reset the keyboard starting point when reloading a homepage fragment in Firefox | 2026-12-25 | Closed 2026-12-27 | `bug` `accessibility` |
| [#145](https://github.com/andrewc156/Personal-Portfolio/issues/145) | Make the Open science disclosure reachable on arrival from a direct link in Firefox | 2026-12-25 | Closed 2026-12-27 | `accessibility` `enhancement` |
| [#166](https://github.com/andrewc156/Personal-Portfolio/issues/166) | Keep Open science reachable after tapping just above it in touch WebKit | 2026-12-26 | Closed 2026-12-27 | `bug` `accessibility` |
| [#167](https://github.com/andrewc156/Personal-Portfolio/issues/167) | Keep keyboard focus visible when Tab interrupts a Forward scroll in Chromium | 2026-12-26 | Closed 2026-12-27 | `bug` `accessibility` |
| [#168](https://github.com/andrewc156/Personal-Portfolio/issues/168) | Resume keyboard navigation near Research after returning from its overview page | 2026-12-26 | Closed 2026-12-27 | `bug` `accessibility` |
| [#171](https://github.com/andrewc156/Personal-Portfolio/issues/171) | Keep the first Tab visible after Back or Forward from a button or disclosure | 2026-12-27 | Open | `bug` `accessibility` |
| [#172](https://github.com/andrewc156/Personal-Portfolio/issues/172) | Keep Tab near the reading position after a wheel scroll during Back in WebKit | 2026-12-27 | Open | `bug` `accessibility` |
| [#176](https://github.com/andrewc156/Personal-Portfolio/issues/176) | Keep keyboard focus in view after a quick PageUp, Tab and wheel scroll on return from About | 2026-12-27 | Open | `bug` `accessibility` |
| [#177](https://github.com/andrewc156/Personal-Portfolio/issues/177) | Make the PageUp then Shift+Tab regression test handle interrupted scrolling | 2026-12-27 | Closed 2026-12-27 | `bug` |
| [#188](https://github.com/andrewc156/Personal-Portfolio/issues/188) | Prevent a third Tab from undoing PageUp after returning from About in Firefox | 2026-12-27 | Open | `bug` `accessibility` |
| [#190](https://github.com/andrewc156/Personal-Portfolio/issues/190) | Keep Tab near the reading position after a wheel scroll that starts once restoration has finished | 2026-12-28 | Open | `bug` `accessibility` |
| [#191](https://github.com/andrewc156/Personal-Portfolio/issues/191) | Keep Open science visible when plain Tab cycles back into the page during PageUp in macOS WebKit | 2026-12-28 | Open | `bug` `accessibility` |
| [#192](https://github.com/andrewc156/Personal-Portfolio/issues/192) | Keep focus visible when Option is released as PageUp finishes in macOS WebKit | 2026-12-28 | Open | `bug` `accessibility` |
| [#193](https://github.com/andrewc156/Personal-Portfolio/issues/193) | Keep the second Tab visible when PageUp starts on Open science in a short window | 2026-12-28 | Open | `bug` `accessibility` |
| [#195](https://github.com/andrewc156/Personal-Portfolio/issues/195) | Preserve the reading position when fonts load after Back from About in WebKit | 2026-12-28 | Open | `bug` `accessibility` |

### Hosting, setup and testing

| Issue | Title | Filed | State at snapshot | Labels |
| --- | --- | --- | --- | --- |
| [#7](https://github.com/andrewc156/Personal-Portfolio/issues/7) | F28: real-iPhone verification pass | 2026-11-27 | Closed 2026-11-27 | `enhancement` `needs-andrew` `testing` |
| [#10](https://github.com/andrewc156/Personal-Portfolio/issues/10) | /rising-water/ mobile Lighthouse performance is at the edge of its budget | 2026-11-27 | Closed 2026-11-27 | `enhancement` `testing` |
| [#12](https://github.com/andrewc156/Personal-Portfolio/issues/12) | F9: cross-browser verification needs real browsers/devices | 2026-11-27 | Open | `help wanted` `needs-andrew` `testing` |
| [#13](https://github.com/andrewc156/Personal-Portfolio/issues/13) | check-links.mjs may orphan astro preview on port 4321 | 2026-11-27 | Closed 2026-11-27 | `bug` |
| [#34](https://github.com/andrewc156/Personal-Portfolio/issues/34) | Missing build assets inherit a year-long immutable cache policy | 2026-12-03 | Closed 2026-12-09 | `bug` |
| [#42](https://github.com/andrewc156/Personal-Portfolio/issues/42) | Document the Python and browser setup needed to run verification from a clean checkout | 2026-12-03 | Closed 2026-12-03 | `documentation` |
| [#45](https://github.com/andrewc156/Personal-Portfolio/issues/45) | Exercise production draft exclusion with a draft fixture that can actually leak | 2026-12-03 | Closed 2026-12-09 | `testing` |
| [#46](https://github.com/andrewc156/Personal-Portfolio/issues/46) | Run the hosted header and CSP gate against the Worker that serves production | 2026-12-03 | Closed 2026-12-09 | `testing` |
| [#54](https://github.com/andrewc156/Personal-Portfolio/issues/54) | Enforce the per-route Lighthouse budgets in the hosted verification workflow | 2026-12-03 | Closed 2026-12-03 | `testing` |
| [#99](https://github.com/andrewc156/Personal-Portfolio/issues/99) | Prevent intermittent ENOTEMPTY failures when the draft test removes its temporary site | 2026-12-24 | Closed 2026-12-24 | `bug` `testing` |
| [#110](https://github.com/andrewc156/Personal-Portfolio/issues/110) | Keep missing page URLs at HTTP 404 when a client revalidates the error page | 2026-12-25 | Closed 2026-12-26 | `bug` |
| [#111](https://github.com/andrewc156/Personal-Portfolio/issues/111) | Return an error status for the public /404 page itself | 2026-12-25 | Closed 2026-12-26 | `bug` |
| [#115](https://github.com/andrewc156/Personal-Portfolio/issues/115) | Replace the broken link-preview regeneration command in the deployment checklist | 2026-12-25 | Closed 2026-12-26 | `documentation` |
| [#119](https://github.com/andrewc156/Personal-Portfolio/issues/119) | Correct the deployment guide’s guarantee about the production hostname | 2026-12-25 | Closed 2026-12-26 | `documentation` `testing` |
| [#120](https://github.com/andrewc156/Personal-Portfolio/issues/120) | Bring the documented content security policy in line with the explorer build | 2026-12-25 | Closed 2026-12-26 | `documentation` |
| [#121](https://github.com/andrewc156/Personal-Portfolio/issues/121) | Update the largest-asset check in the deployment guide | 2026-12-25 | Closed 2026-12-26 | `documentation` |

### Layout and shared controls

| Issue | Title | Filed | State at snapshot | Labels |
| --- | --- | --- | --- | --- |
| [#16](https://github.com/andrewc156/Personal-Portfolio/issues/16) | Header icons: theme toggle and Settings gear differ in size and optical alignment | 2026-11-27 | Closed 2026-11-27 | `bug` `enhancement` |
| [#50](https://github.com/andrewc156/Personal-Portfolio/issues/50) | An already-open portfolio tab ignores the reader’s latest theme choice | 2026-12-03 | Closed 2026-12-03 | `bug` |
| [#81](https://github.com/andrewc156/Personal-Portfolio/issues/81) | Prevent overlapping header controls and horizontal page scrolling with enlarged text | 2026-12-12 | Closed 2026-12-12 | `bug` `accessibility` |
| [#146](https://github.com/andrewc156/Personal-Portfolio/issues/146) | Show that header controls are unavailable when the layout bundle fails | 2026-12-25 | Closed 2026-12-27 | `bug` `accessibility` |
| [#183](https://github.com/andrewc156/Personal-Portfolio/issues/183) | Keep the skip link and its focus ring inside a narrow screen at 300% text | 2026-12-27 | Open | `bug` `accessibility` |
| [#184](https://github.com/andrewc156/Personal-Portfolio/issues/184) | Fit the homepage research section on narrow screens at 300% text | 2026-12-27 | Open | `bug` `accessibility` |
| [#185](https://github.com/andrewc156/Personal-Portfolio/issues/185) | Prevent sideways scrolling on the research index at 300% text | 2026-12-27 | Open | `bug` `accessibility` |
| [#186](https://github.com/andrewc156/Personal-Portfolio/issues/186) | Keep the Rising water page within a narrow viewport at 300% text | 2026-12-27 | Open | `bug` `accessibility` |
| [#187](https://github.com/andrewc156/Personal-Portfolio/issues/187) | Keep the 404 message and home link inside a 280 px viewport at 300% text | 2026-12-27 | Open | `bug` `accessibility` |
