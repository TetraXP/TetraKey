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
