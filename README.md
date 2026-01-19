# TetraKey 🎹

**Musical Key Detection App** - Analyze audio files and detect their musical key using chromagram analysis.

![Electron](https://img.shields.io/badge/Electron-191970?style=flat&logo=Electron&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev

# 3. Launch the app (in a new terminal)
npx electron .
```

## Features

- 🎵 **Drag & Drop** - Drop audio files directly onto the app
- 📁 **Batch Processing** - Select entire folders for bulk analysis
- 🎯 **Key Detection** - Detects major/minor keys with confidence scores
- 🎨 **Chromagram Visualization** - Interactive heatmap of pitch energy over time
- 📊 **Pitch Distribution** - Bar chart showing note prominence
- 🎧 **Camelot Wheel** - Compatible keys for harmonic mixing (DJ-friendly)
- 🌈 **Color Themes** - 5 themes including colorblind-safe options
- 💾 **Export** - Save results as CSV or JSON

## Supported Formats

- MP3, WAV, FLAC, M4A, OGG, AIFF

## How It Works

1. **Drop files** or click "Select Folder"
2. Files are **queued** and analyzed one-by-one
3. View results with **Camelot notation** for DJ mixing
4. Click **Details** to see chromagram visualization
5. **Export** results when done

## Tech Stack

- **Electron** - Desktop app framework
- **React** - UI components
- **Vite** - Fast dev server & bundler
- **FFmpeg WASM** - Audio decoding in browser
- **Goertzel Algorithm** - Pitch detection

## Development

```bash
# Run dev server (hot reload)
npm run dev

# In another terminal, start Electron
npx electron .
```

## License

Private repository.
