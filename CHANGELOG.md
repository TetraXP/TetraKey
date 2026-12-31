# Changelog

## 2.0.0

- Replaced Electron and the browser audio pipeline with a native Rust desktop app and a separate command-line build.
- Analyze the full track with tuning correction and bounded pitch history. Silent, unpitched and very short inputs can return an error.
- Inspect the key, compatible keys and chromagram together. The new display uses a fixed palette. Release notes live here.
- Export the same CSV columns and JSON fields from either build. Scores can change because the analyzer now considers the whole recording.

## Earlier unreleased Electron changes

- Keep keyboard focus inside analysis and patch notes. Escape closes help before the dialog, and narrow windows keep controls in view.
- Analyze up to 30 seconds instead of the first 4.7 seconds. Separate neighboring bass notes and align the graph with the decoded duration.
- Bundle the decoder and font so the first analysis works offline.
- Add a folder picker and read one file at a time. Hiding progress now leaves the queue running.

## 1.2.4 · Maintenance

- Removed unused assets, debug logging and dead code. Fixed React dependency warnings.

## 1.2.3 · Header

- Adjusted logo spacing and removed duplicate help controls.

## 1.2.2 · Chromagram

- Added the Magma palette and an analysis tip. Simplified the legend and fixed clipped tooltips.

## 1.2.1 · Modal scrolling

- Changed how the analysis panel renders during scrolling. Tooltips now flip at window edges.
- Updated the Tk icon and the close buttons.

## 1.2.0 · Analysis and export

- Moved the filename into the analysis panel and grouped the key, confidence and mix controls. Adjusted the compatible key labels, color swatches and chart corners.
- Fixed tooltip stacking across file rows. Tooltip text can be copied. Clicking outside dismisses the tooltip or export menu.

## 1.1.0 · Batch controls

- Added a frameless window with custom controls and hid the Electron menu bar.
- Kept the progress bar visible between files. The dismiss button cancels pending work during a batch and hides the bar afterward.
- Removed Reload and moved Clear and Export to the toolbar.
