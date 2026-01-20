# Patch Notes - v1.2.4 (Codebase Cleanup)
## 🧹 Cleanup
- Removed unused assets (~454KB saved)
- Removed dead code and console spam
- Fixed stale React dependency warnings

# Patch Notes - v1.2.3 (Final UI Polish)
## ✨ Visual Adjustments
- **Header Icon**: Optimized logo sizing and spacing for perfect alignment.
- **Cleanup**: Consolidated help resources and removed redundant buttons.

# Patch Notes - v1.2.2 (UI Cleanup & Polish)
## ✨ Polish & Enhancements
- **Chromagram Upgrades**: Added "Magma" high-contrast palette and a helpful analysis tip button in the header.
- **UI Cleanup**: Simplifed the legend visuals and removed redundant help buttons.
- **Bug Fixes**: Resolved z-index clipping issues for tooltips.

# Patch Notes - v1.2.1 (Performance & Branding Fixes)

## 🛠 Fixes & Improvements
- **Modal Performance**: Optimized scroll rendering significantly using GPU acceleration.
- **Smart Tooltips**: Tooltips now intelligently flip to prevent clipping at window edges.
- **Unified Branding**:
  - Implemented custom "Tk" transparent application icon.
  - Standardized "Close" button styles across all modals.

# Patch Notes - v1.2.0 (Detailed Analysis & Tooltip Refinement)

## ✨ UI Polish & Component Standardization
- **Analysis Modal Overhaul**:
  - **Compact Layout**: Moved filename to the body for a tighter, cleaner header.
  - **Interactive Chips**: Standardized "Key", "Confidence", and "Mix" chips with uniform height, premium hover effects, and crisp typography.
  - **Smart Layout**: Organized info into a balanced two-line structure within the card.
  - **Custom Scrollbar**: Applied the sleek application scrollbar to the modal for consistency.

- **Intelligent Tooltips**:
  - **Always On Top**: Solved z-index stacking issues to ensure tooltips float above all content (including List items and Chromagram).
  - **Interactive**: You can now select and copy text inside tooltips without them closing.
  - **Easy Dismiss**: Clicking anywhere in the app closes active tooltips.
  - **Unified Design**: Ported the modal's premium dark tooltip style to the main file list icons and badges.

- **List View Polish**:
  - **Consistent Interactions**: Applied the same "lift-and-glow" hover effects to the File List icons and Key Badges.
  - **Stacking Fixes**: Fixed list item z-indexing so popups don't get clipped by subsequent rows.

### 🎨 Visual Refinements
- **Mix Keys**: Improved readability with transparent backgrounds, colored borders, and larger spacing. No more "crammed" look!
- **UI Logic**: Moved "Tip" to a compact help icon (`?`) in the header.
- **Styling**: Rounded corners for Chromagram, Color Selector, and Tooltips.
- **Export Menu**: Added click-outside-to-close behavior, visual caret, and refined labeling.
- **Theme Selector**: Refined to a single row of rounded square swatches.

# Patch Notes - v1.1.0 (UI Polish Update)

## ✨ New Features & UI Overhaul

### Frameless Window Design
- **Native Integration**: Replaced the standard OS title bar with a custom, application-integrated header.
- **Custom Window Controls**: Added "Minimize", "Maximize/Restore", and "Close" buttons that match the TetraKey dark theme. They are now 48px square buttons sitting flush against the window edge for a premium feel.
- **Slimmer Header**: Reduced header height to 48px.
- **Title Layout**: Moved "Musical Key Detection" subtitle to the right of the main title for a cleaner single-row alignment.

### Progress Bar Experience
- **Smooth Animations**: The batch progress bar now slides in and fades out smoothly, eliminating the previous "popping" effect.
- **Persistency**: The progress bar now remains visible during the entire batch and after completion, preventing layout jitter.
- **Dismissal**: Added a dedicated "✕" button to hide the progress bar or cancel an active analysis.
- **Squared Aesthetics**: Removed rounded corners from the progress card, bar, and pill badges for a sharp, modern look.

### Toolbar Cleanup
- Removed the redundant "Reload" button.
- Re-styled "Clear" and "Export" buttons as subtle, vertically centered "ghost" icons to reduce visual clutter.

## 🛠 Fixes & Improvements
- **Footer**: Removed rounded edges to properly anchor the window bottom.
- **Menu Bar**: Explicitly hid the native Electron menu bar.
- **Performance**: Improved state management for batch visibility to prevent UI flickering during rapid file processing.
