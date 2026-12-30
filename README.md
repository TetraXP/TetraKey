# TetraKey

Estimate the key of a track before a mix. Drop files into the desktop app or select a folder, then open a result to see which pitches drove the estimate. Export the batch as CSV or JSON with key, mode, Camelot, Open Key and confidence.

## Run from source

```sh
git clone https://github.com/TetraXP/TetraKey.git
cd TetraKey
npm ci
npm run dev
```

The dev script starts Vite on port 5173 and launches Electron when the renderer is ready. Analysis runs locally. The first analysis loads the FFmpeg core and WebAssembly binary from unpkg, so a cold start requires a network connection.

The folder scanner accepts MP3, WAV, FLAC, M4A, OGG, AIFF and AIF files. Run `npm run build` to package the app with electron-builder.

## What the score measures

The [analyzer](src/renderer/utils/audioAnalysis.js) decodes up to 30 seconds of mono audio at 22,050 Hz. It examines the first 100 overlapping windows at most. With 2,048 samples per window and a 1,024-sample hop, that covers about **4.7 seconds** at the start of the track. A drum intro can tell you very little about the rest of the song.

Each window gets a Hann taper. Goertzel filters measure note energy, grouped into twelve pitch classes. The chromagram scales each column to its own peak. The estimate uses the accumulated energy before that display scaling.

TetraKey compares the result with the Krumhansl–Kessler major and minor profiles in all twelve keys. The confidence field rescales the highest Pearson correlation from −1…1 to 0…100. An 80 means a correlation of about 0.6. It does **not** mean the key is correct 80% of the time.

[Key mappings](src/shared/keyMappings.js) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)
