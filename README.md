# TetraKey

Drop a track or folder into TetraKey to estimate its key. Select a result to see the pitches behind the estimate, its Camelot and Open Key labels, and three compatible keys. Audio stays on your machine.

[Download TetraKey.exe](https://github.com/TetraXP/TetraKey/releases/latest/download/TetraKey.exe) · [Linux and CLI downloads](https://github.com/TetraXP/TetraKey/releases/latest) · [Changelog](CHANGELOG.md)

![TetraKey showing the pitches of an A minor test chord over time](docs/analysis.png)

## Desktop

On Windows x64, open the downloaded EXE directly. No installation is needed.

Open files with Ctrl+O or a folder with Ctrl+Shift+O. On macOS, use Command. Folders include only the files directly inside them. TetraKey reads one track at a time. **Stop** keeps finished results. **Export** saves successful tracks as CSV or JSON.

Hover over the chromagram to inspect a pitch at a particular time. Each column shows pitch strength relative to the strongest pitch in that interval. The ring summarizes the whole track.

The decoder accepts MP3, PCM WAV and AIFF, FLAC, Ogg Vorbis, AAC and supported AAC or ALAC tracks in M4A or MP4. A file extension alone does not guarantee codec support.

## Terminal

Use the CLI archive for scripts. It needs no display or audio device.

```sh
tetrakey --json "take 1.wav" mix.flac
tetrakey --csv ./tracks > keys.csv
```

Successful rows go to stdout and errors to stderr. Exit codes are 0 for success, 1 if any input failed, and 2 for invalid arguments or an output error. Use `--` before filenames starting with a dash.

## How the estimate works

The [analyzer](src/dsp.rs) streams the full recording through overlapping 4,096-sample windows. It estimates tuning from spectral peaks, groups pitches by note and compares their combined strength with the 24 Krumhansl–Kessler major and minor profiles. The display keeps up to 256 time columns per track.

**Profile match** is the best correlation scaled to 0–100. The export calls this field `confidence`. A score of 80 means a correlation of about 0.6. It gives no probability of a correct answer. A key change, a sparse melody or a relative major and minor pair can make the result ambiguous.

## Build

Use a current stable Rust toolchain. The desktop needs OpenGL and a windowing system. On Linux, use an XDG desktop portal or Zenity for file dialogs.

```sh
cargo build --locked --release
cargo test --locked --all-targets
cargo clippy --locked --all-targets -- -D warnings
```

For a terminal-only build, run `cargo build --locked --release --no-default-features`. Both builds write to `target/release` under the same executable name.

The Windows downloads use the `x86_64-pc-windows-gnu` target with LLD. When cross-compiling, test on Windows itself. A build linked with GNU ld 2.41.90.20240122 ran under Wine but crashed at startup on Windows 11.

[MIT](LICENSE)
