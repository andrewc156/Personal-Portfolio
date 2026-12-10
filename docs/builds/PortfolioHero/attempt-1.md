# Build report — Rising water homepage — attempt 1

Rising water is the homepage’s sole visualization. Play, New terrain and Settings share one row. The four settings groups retain their seed, water, barcode, island, diagram and color controls. The header gear and inline button open the same panel.

## Changes

- Removed nine S1 implementation files, five mode-only unit suites, the selector, mode-specific form sections and cross-mode playback state.
- Kept the seed and unrelated URL parameters and fragments when opening an old animation link. Cleanup and terrain changes use the current history entry.
- Kept the full Rising caption, the approved islands explanation, the static terrain illustration and Colorado link. The drawing supplies keyboard shortcuts and canvas descriptions after successful setup. True no-JS and failed-canvas states hide the empty barcode and unusable controls.
- The focused level slider follows playback until dragged. Changing it still pauses the flood.
- Updated hero browser regressions for navigation and history, seed links, keyboard level changes, scientific readouts, settings at 320px, static fallbacks, and layout across initialization. Existing Rising frame-time, keyboard, touch, summary and teardown coverage remains.

## Verification

Formatted the changed code and inspected its references. The independent checker owns execution of the static, unit, browser and delivery suites.
