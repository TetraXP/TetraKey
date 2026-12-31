# TetraKey

Estimate the key of a track before a mix. Drop files into the desktop app or select a folder, then open a result to see which pitches drove the estimate. Export the batch as CSV or JSON with key, mode, Camelot, Open Key and confidence.

## Run from source

Use Node.js 22.12 or later. The development and Linux packaging checks use Node.js 24.

```sh
git clone https://github.com/TetraXP/TetraKey.git
cd TetraKey
npm ci
npm test
npm run dev
```

Vite starts on port 5173 and opens Electron. The first development run may download the Electron binary. Use `npm run build` for the host platform or `npm run build -- --linux --dir` for an unpacked Linux app in `dist-electron/linux-unpacked`.

Run `npm run test:desktop` with a display to verify offline decoding, dialogs and JSON export in Electron. On headless Linux, use `xvfb-run -a npm run test:desktop`. To check a packaged build, run `node scripts/desktop.mjs dist-electron/linux-unpacked/tetrakey` or supply the executable for your platform.

The packaged app works offline, including the first analysis. It bundles [FFmpeg core 0.12.10](https://www.npmjs.com/package/@ffmpeg/core/v/0.12.10) (GPL-2.0-or-later) and [Inter](https://github.com/rsms/inter) (OFL-1.1).

**Open folder** takes MP3, WAV, FLAC, M4A, OGG, AIFF and AIF files from the selected folder only. Files are read one at a time. Hiding progress leaves the batch running. **Stop** discards the current and waiting tracks and keeps finished results. The decoder finishes its current operation before starting another batch.

## What the score measures

The [analyzer](src/renderer/utils/audioAnalysis.js) decodes the first 30 seconds or the whole track if shorter, in mono at 22,050 Hz. The [chromagram](src/renderer/utils/chromagram.mjs) uses up to 100 evenly spaced windows across that interval. Each window contains up to 8,192 samples. Clips shorter than 2,048 samples and silent clips produce an error.

A Hann window tapers each frame. Goertzel filters measure the notes from C1 through B4 at their exact frequencies. The display scales each column to its own peak. The estimate uses the accumulated magnitudes before that display scaling.

TetraKey compares the result with the Krumhansl–Kessler major and minor profiles in all twelve keys. The confidence field rescales the highest Pearson correlation from −1…1 to 0…100. An 80 means a correlation of about 0.6. It does **not** mean the key is correct 80% of the time.

[Key mappings](src/shared/keyMappings.mjs) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)
