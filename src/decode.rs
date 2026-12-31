use crate::dsp::{Analysis, Analyzer};
use std::fs::File;
use std::io::ErrorKind;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::{CODEC_TYPE_FLAC, DecoderOptions};
use symphonia::core::errors::Error;
use symphonia::core::formats::FormatOptions;
use symphonia::core::io::{MediaSource, MediaSourceStream, ReadBytes, SeekBuffered};
use symphonia::core::probe::Hint;
use symphonia::default::{get_codecs, get_probe};

pub const EXTENSIONS: &[&str] = &[
    "mp3", "wav", "wave", "flac", "m4a", "mp4", "aac", "adts", "ogg", "oga", "aiff", "aif", "aifc",
];

pub fn supported(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| {
            EXTENSIONS
                .iter()
                .any(|known| ext.eq_ignore_ascii_case(known))
        })
}

fn check_cancelled(cancelled: &AtomicBool) -> Result<(), String> {
    if cancelled.load(Ordering::Relaxed) {
        return Err("Cancelled".into());
    }
    Ok(())
}

pub fn analyze(
    path: &Path,
    cancelled: &AtomicBool,
    mut progress: impl FnMut(f32),
) -> Result<Analysis, String> {
    check_cancelled(cancelled)?;
    if !path.metadata().map_err(|e| e.to_string())?.is_file() {
        return Err("Expected a regular audio file".into());
    }
    let file = File::open(path).map_err(|e| e.to_string())?;
    let mut analyzer = Analyzer::new();
    stream(file, cancelled, &mut progress, |samples, rate| {
        analyzer.push(samples, rate);
    })?;
    check_cancelled(cancelled)?;
    let analysis = analyzer.finish()?;
    check_cancelled(cancelled)?;
    progress(1.0);
    Ok(analysis)
}

fn stream(
    source: impl MediaSource + 'static,
    cancelled: &AtomicBool,
    mut progress: impl FnMut(f32),
    mut push: impl FnMut(&[f32], u32),
) -> Result<(), String> {
    let mut source = MediaSourceStream::new(Box::new(source), Default::default());
    let mut header = [0u8; 8];
    source
        .read_buf_exact(&mut header)
        .map_err(|e| format!("Could not read audio header: {e}"))?;
    source.seek_buffered(0);
    let options = FormatOptions {
        enable_gapless: true,
        ..Default::default()
    };
    let mut format = get_probe()
        .format(&Hint::new(), source, &options, &Default::default())
        .map_err(|e| format!("Could not read audio format: {e}"))?
        .format;
    let (track, mut decoder) = format
        .tracks()
        .iter()
        .find_map(|track| {
            get_codecs()
                .make(&track.codec_params, &DecoderOptions::default())
                .ok()
                .map(|decoder| (track, decoder))
        })
        .ok_or("No supported audio track")?;
    let id = track.id;
    let params = &track.codec_params;
    // WAVs written to a pipe use an all-ones length until EOF.
    let total = params
        .n_frames
        .filter(|&n| n > 0 && &header != b"RIFF\xff\xff\xff\xff");
    let minimum_frames = if header.starts_with(b"FORM") {
        // Symphonia 0.5 counts AIFF's eight-byte SSND header as PCM data.
        // That adds at most eight frames to the reported block count.
        total.map(|n| n.saturating_sub(8))
    } else if params.codec == CODEC_TYPE_FLAC || header.starts_with(b"RIFF") {
        total
    } else {
        // Bitrate-based duration estimates are useful only for progress.
        None
    };
    let mut buffer: Option<SampleBuffer<f32>> = None;
    let mut mono = Vec::new();
    let mut frames = 0u64;
    let mut last_percent = 0;

    loop {
        check_cancelled(cancelled)?;
        let packet = match format.next_packet() {
            Ok(packet) => packet,
            Err(Error::IoError(e)) if e.kind() == ErrorKind::UnexpectedEof => break,
            Err(e) => return Err(format!("Could not read audio packet: {e}")),
        };
        if packet.track_id() != id {
            continue;
        }
        let audio = decoder
            .decode(&packet)
            .map_err(|e| format!("Could not decode audio: {e}"))?;
        let spec = *audio.spec();
        let channels = spec.channels.count();
        let count = audio.frames();
        if channels == 0 || spec.rate == 0 {
            return Err("Invalid channel count or sample rate".into());
        }
        if count == 0 {
            continue;
        }
        let samples = buffer.get_or_insert_with(|| SampleBuffer::new(count as u64, spec));
        if samples.capacity() < count * channels {
            *samples = SampleBuffer::new(count as u64, spec);
        }
        samples.copy_interleaved_ref(audio);
        let data = downmix(samples.samples(), channels, &mut mono);
        if !data.iter().all(|x| x.is_finite()) {
            return Err("Audio contains non-finite samples".into());
        }
        push(data, spec.rate);
        frames += count as u64;
        if let Some(total) = total {
            let percent = (frames.saturating_mul(100) / total).min(99);
            if percent > last_percent {
                progress(percent as f32 / 100.0);
                last_percent = percent;
            }
        }
    }
    if frames == 0 {
        return Err("Audio track is empty".into());
    }
    if minimum_frames.is_some_and(|n| frames < n) {
        return Err("Audio ended before the declared sample count".into());
    }
    Ok(())
}

fn downmix<'a>(samples: &'a [f32], channels: usize, mono: &'a mut Vec<f32>) -> &'a [f32] {
    if channels == 1 {
        return samples;
    }
    mono.clear();
    if channels == 2 {
        let mut mid_power = 0.0;
        let mut side_power = 0.0;
        let (pairs, _) = samples.as_chunks::<2>();
        for [left, right] in pairs {
            let mid = (left + right) * 0.5;
            let side = (left - right) * 0.5;
            mid_power += mid * mid;
            side_power += side * side;
            mono.push(mid);
        }
        // Opposite-polarity stereo can turn a loud track into silence.
        if mid_power < side_power * 0.01 {
            for (out, [left, right]) in mono.iter_mut().zip(pairs) {
                *out = (left - right) * 0.5;
            }
        }
    } else {
        mono.extend(
            samples
                .chunks_exact(channels)
                .map(|frame| frame.iter().sum::<f32>() / channels as f32),
        );
    }
    mono
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn file_filter_is_case_insensitive_and_checks_the_last_extension() {
        for name in [
            "track.Mp3",
            "track.WAV",
            "track.flac",
            "track.m4a",
            "track.ogg",
            "track.AIFF",
            "track.aif",
        ] {
            assert!(supported(Path::new(name)));
        }
        assert!(!supported(Path::new("track.mp3.txt")));
        assert!(!supported(Path::new("track")));
    }

    #[test]
    fn mixes_stereo_without_losing_inverted_channels() {
        let mut mono = Vec::new();
        assert_eq!(downmix(&[0.25, -0.5], 1, &mut mono), [0.25, -0.5]);
        assert_eq!(downmix(&[0.5, 0.0, -0.5, -0.5], 2, &mut mono), [0.25, -0.5]);
        assert_eq!(
            downmix(&[0.5, -0.5, -0.25, 0.25], 2, &mut mono),
            [0.5, -0.25]
        );
        assert_eq!(downmix(&[0.5, 0.25, 0.0], 3, &mut mono), [0.25]);
    }

    fn wav(frames: u32) -> Cursor<Vec<u8>> {
        let mut bytes = b"RIFF".to_vec();
        bytes.extend((36 + 2 * frames).to_le_bytes());
        bytes.extend(b"WAVEfmt \x10\0\0\0\x01\0\x01\0");
        bytes.extend(44100u32.to_le_bytes());
        bytes.extend(88200u32.to_le_bytes());
        bytes.extend(b"\x02\0\x10\0data");
        bytes.extend((2 * frames).to_le_bytes());
        for i in 0..frames {
            let phase = std::f32::consts::TAU * 440.0 * i as f32 / 44100.0;
            bytes.extend(((phase.sin() * 16384.0) as i16).to_le_bytes());
        }
        Cursor::new(bytes)
    }

    #[test]
    fn streams_the_last_partial_packet_and_limits_progress_updates() {
        let mut frames = 0;
        let mut updates = Vec::new();
        stream(
            wav(220501),
            &AtomicBool::new(false),
            |p| updates.push(p),
            |data, rate| {
                assert_eq!(rate, 44100);
                assert!(data.len() < 220501);
                frames += data.len();
            },
        )
        .unwrap();
        assert_eq!(frames, 220501);
        assert!((1..=99).contains(&updates.len()));
        assert!(updates.windows(2).all(|pair| pair[0] < pair[1]));
        assert_eq!(updates.last(), Some(&0.99));
    }

    #[test]
    fn cancellation_stops_before_the_next_packet() {
        let cancelled = AtomicBool::new(false);
        let mut packets = 0;
        let result = stream(
            wav(44100),
            &cancelled,
            |_| cancelled.store(true, Ordering::Relaxed),
            |_, _| packets += 1,
        );
        assert_eq!(result.unwrap_err(), "Cancelled");
        assert_eq!(packets, 1);
    }

    #[test]
    fn aiff_sound_header_does_not_count_as_missing_samples() {
        // Four 16-bit mono samples at 44.1 kHz.
        let bytes = b"FORM\0\0\0\x36AIFFCOMM\0\0\0\x12\0\x01\0\0\0\x04\0\x10\
                      \x40\x0e\xac\x44\0\0\0\0\0\0SSND\0\0\0\x10\0\0\0\0\0\0\0\0\
                      \0\0\x40\0\0\0\xc0\0";
        let mut samples = Vec::new();
        stream(
            Cursor::new(bytes),
            &AtomicBool::new(false),
            |_| {},
            |data, _| samples.extend_from_slice(data),
        )
        .unwrap();
        assert_eq!(samples, [0.0, 0.5, 0.0, -0.5]);
    }

    #[test]
    fn wav_with_unknown_length_streams_to_eof() {
        let mut audio = wav(44100);
        audio.get_mut()[4..8].fill(0xff);
        audio.get_mut()[40..44].fill(0xff);
        let mut frames = 0;
        stream(
            audio,
            &AtomicBool::new(false),
            |_| panic!("No duration available for progress"),
            |data, _| frames += data.len(),
        )
        .unwrap();
        assert_eq!(frames, 44100);
    }

    #[test]
    fn rejects_truncated_audio_even_when_some_packets_decode() {
        let mut audio = wav(44100);
        audio.get_mut().truncate(44100);
        let mut frames = 0;
        let result = stream(
            audio,
            &AtomicBool::new(false),
            |_| {},
            |data, _| frames += data.len(),
        );
        assert!(frames > 0);
        assert!(result.is_err());
    }
}
