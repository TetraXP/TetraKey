use rustfft::{Fft, FftPlanner, num_complex::Complex32};
use std::{
    f32::consts::{PI, TAU},
    sync::Arc,
};

const WINDOW: usize = 4096;
const HOP: usize = WINDOW / 2;
const COLUMNS: usize = 256;
const MIN_SECONDS: f64 = 2048.0 / 22050.0;
type Chroma = [f32; 12];

#[derive(Debug, Clone)]
pub struct Analysis {
    pub tonic: u8,
    pub minor: bool,
    pub confidence: u8,
    pub chroma: Chroma,
    pub frames: Vec<Chroma>,
    pub seconds: f64,
}

#[derive(Default)]
pub struct Analyzer {
    rate: u32,
    samples: u64,
    invalid_rate: bool,
    constant_sample: Option<f32>,
    filter: Option<Decimator>,
    spectrum: Spectrum,
    history: History,
}

impl Analyzer {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn push(&mut self, mono: &[f32], sample_rate: u32) {
        if mono.is_empty() || self.invalid_rate {
            return;
        }
        if sample_rate == 0 || (self.rate != 0 && self.rate != sample_rate) {
            self.invalid_rate = true;
            return;
        }
        self.rate = sample_rate;
        if self.samples == 0 {
            self.constant_sample = Some(mono[0]);
        }
        self.constant_sample = self
            .constant_sample
            .filter(|level| mono.iter().all(|v| v == level));
        self.samples += mono.len() as u64;
        let filter = self
            .filter
            .get_or_insert_with(|| Decimator::new(sample_rate));
        for &sample in mono {
            let sample = if sample.is_finite() { sample } else { 0.0 };
            if let Some(value) = filter.push(sample) {
                self.spectrum.push(value, filter.rate, &mut self.history);
            }
        }
    }

    pub fn finish(mut self) -> Result<Analysis, String> {
        if self.invalid_rate {
            return Err("Invalid or changing audio sample rate".into());
        }
        let Some(mut filter) = self.filter else {
            return Err("No audio samples to analyze".into());
        };
        let seconds = self.samples as f64 / self.rate as f64;
        if seconds < MIN_SECONDS {
            return Err("Audio is too short for pitch analysis (minimum 93 ms)".into());
        }
        if self.constant_sample.is_some() {
            return Err("Audio is silent or has a constant sample value".into());
        }
        // Flush the filter delay and the right half of the last analysis window.
        for _ in 0..filter.kernel.len() / 2 {
            if let Some(value) = filter.push(0.0) {
                self.spectrum.push(value, filter.rate, &mut self.history);
            }
        }
        while self.spectrum.buffer.len() > HOP / 2 {
            self.spectrum.analyze(filter.rate, &mut self.history);
        }
        let (chroma, frames) = self.history.render();
        if chroma.iter().all(|&v| v == 0.0) {
            return Err("Audio is silent or has no detectable pitches".into());
        }
        let (tonic, minor, confidence) = estimate_key(&chroma);
        Ok(Analysis {
            tonic,
            minor,
            confidence,
            chroma,
            frames,
            seconds,
        })
    }
}

// Evaluate the low-pass FIR only at retained samples. Keeping the actual rate
// avoids detuning audio when its sample rate isn't a multiple of 8 kHz.
struct Decimator {
    step: usize,
    rate: f32,
    kernel: Vec<f32>,
    pending: Vec<f32>,
}

impl Decimator {
    fn new(sample_rate: u32) -> Self {
        let step = (sample_rate as usize / 8000).clamp(1, 96);
        let radius = if step == 1 { 0 } else { 4 * step };
        let mut kernel = vec![1.0; 2 * radius + 1];
        for i in 1..=radius {
            let angle = 0.7 * PI * i as f32 / step as f32;
            let taper = 0.5 + 0.5 * (PI * i as f32 / radius as f32).cos();
            kernel[radius + i] = taper * angle.sin() / angle;
            kernel[radius - i] = kernel[radius + i];
        }
        let gain: f32 = kernel.iter().sum();
        kernel.iter_mut().for_each(|k| *k /= gain);
        let mut pending = Vec::with_capacity(kernel.len());
        pending.resize(radius, 0.0);
        Self {
            step,
            rate: sample_rate as f32 / step as f32,
            kernel,
            pending,
        }
    }

    fn push(&mut self, sample: f32) -> Option<f32> {
        if self.step == 1 {
            return Some(sample);
        }
        self.pending.push(sample);
        if self.pending.len() < self.kernel.len() {
            return None;
        }
        let value = self
            .pending
            .iter()
            .zip(&self.kernel)
            .map(|(x, k)| x * k)
            .sum();
        self.pending.drain(..self.step);
        Some(value)
    }
}

struct Spectrum {
    fft: Arc<dyn Fft<f32>>,
    scratch: Vec<Complex32>,
    bins: Vec<Complex32>,
    window: Vec<f32>,
    buffer: Vec<f32>,
    peaks: Vec<(f32, f32)>,
}

impl Default for Spectrum {
    fn default() -> Self {
        let fft = FftPlanner::new().plan_fft_forward(WINDOW);
        let mut buffer = Vec::with_capacity(WINDOW);
        // Each FFT is centered on the time interval represented by its hop.
        buffer.resize(HOP / 2, 0.0);
        Self {
            scratch: vec![Complex32::default(); fft.get_inplace_scratch_len()],
            fft,
            bins: vec![Complex32::default(); WINDOW],
            window: (0..WINDOW)
                .map(|i| 0.5 - 0.5 * (TAU * i as f32 / WINDOW as f32).cos())
                .collect(),
            buffer,
            peaks: Vec::new(),
        }
    }
}

impl Spectrum {
    fn push(&mut self, sample: f32, rate: f32, history: &mut History) {
        self.buffer.push(sample);
        if self.buffer.len() == WINDOW {
            self.analyze(rate, history);
        }
    }

    fn analyze(&mut self, rate: f32, history: &mut History) {
        let span = (self.buffer.len() - HOP / 2).min(HOP);
        if self.buffer.iter().all(|&sample| sample == 0.0) {
            self.buffer.drain(..HOP.min(self.buffer.len()));
            history.add([0.0; 12], span);
            return;
        }
        self.bins.fill(Complex32::default());
        for (i, &sample) in self.buffer.iter().enumerate() {
            self.bins[i].re = sample * self.window[i];
        }
        self.buffer.drain(..HOP.min(self.buffer.len()));
        self.fft
            .process_with_scratch(&mut self.bins, &mut self.scratch);
        history.add(self.pitch_classes(rate), span);
    }

    fn pitch_classes(&mut self, rate: f32) -> Chroma {
        let hz = rate / WINDOW as f32;
        let low = (26.0 / hz).floor().max(1.0) as usize;
        let high = ((2100.0 / hz).ceil() as usize).min(WINDOW / 2 - 1);
        let mut chroma = [0.0; 12];
        if high <= low {
            return chroma;
        }
        let band = &mut self.bins[low - 1..=high + 1];
        let mut max_power = 0.0_f32;
        let mut power = 0.0;
        let mut log_power = 0.0;
        for bin in band.iter_mut() {
            bin.re = bin.norm_sqr();
            max_power = max_power.max(bin.re);
            power += bin.re;
            log_power += bin.re.max(f32::MIN_POSITIVE).ln();
        }
        // Spectral flatness is independent of gain. White noise averages about
        // 0.56, while energy concentrated at pitched frequencies scores lower.
        let count = band.len() as f32;
        if power == 0.0 || (log_power / count).exp() > 0.4 * (power / count) {
            return chroma;
        }
        self.peaks.clear();
        let mut tuning = Complex32::default();
        for i in low..=high {
            let [left, center, right] = [i - 1, i, i + 1].map(|j| self.bins[j].re);
            if center <= left || center < right || center <= max_power * 0.0001 {
                continue;
            }
            // A parabola through the log-power peak resolves pitches between FFT bins.
            let a = (left / center).max(f32::MIN_POSITIVE).ln();
            let b = (right / center).max(f32::MIN_POSITIVE).ln();
            let offset = 0.5 * (a - b) / (a + b);
            let frequency = (i as f32 + offset) * hz;
            let note = 69.0 + 12.0 * (frequency / 440.0).log2();
            let magnitude = center.sqrt();
            self.peaks.push((note, magnitude));
            tuning += Complex32::from_polar(magnitude, TAU * note.fract());
        }
        // Circular averaging treats +49 and -49 cents as close to one another.
        let shift = tuning.arg() / TAU;
        for &(note, magnitude) in &self.peaks {
            let pitch = (note - shift).round() as usize % 12;
            chroma[pitch] += magnitude;
        }
        chroma
    }
}

struct History {
    bins: Vec<Chroma>,
    width: u64,
    samples: u64,
}

impl Default for History {
    fn default() -> Self {
        Self {
            bins: Vec::with_capacity(2 * COLUMNS),
            width: HOP as u64,
            samples: 0,
        }
    }
}

fn accumulate(total: &mut Chroma, frame: &Chroma, weight: f32) {
    for (v, x) in total.iter_mut().zip(frame) {
        *v += x * weight;
    }
}

fn normalize(mut frame: Chroma) -> Chroma {
    let peak = frame.iter().copied().fold(0.0_f32, f32::max);
    if peak > 0.0 {
        for v in &mut frame {
            *v /= peak;
        }
    }
    frame
}

impl History {
    fn add(&mut self, frame: Chroma, span: usize) {
        if self.samples.is_multiple_of(self.width) {
            if self.bins.len() == 2 * COLUMNS {
                for i in 0..COLUMNS {
                    let mut pair = self.bins[2 * i];
                    accumulate(&mut pair, &self.bins[2 * i + 1], 1.0);
                    self.bins[i] = pair;
                }
                self.bins.truncate(COLUMNS);
                self.width *= 2;
            }
            self.bins.push([0.0; 12]);
        }
        accumulate(
            self.bins.last_mut().unwrap(),
            &frame,
            span as f32 / HOP as f32,
        );
        self.samples += span as u64;
    }

    fn render(self) -> (Chroma, Vec<Chroma>) {
        let mut total = [0.0; 12];
        let count = self.bins.len().min(COLUMNS);
        let mut columns = vec![[0.0; 12]; count];
        // A partial final bucket must not stretch the timeline. Distribute its
        // energy, like every other bucket, by its overlap with uniform columns.
        for (i, bin) in self.bins.iter().enumerate() {
            accumulate(&mut total, bin, 1.0);
            let start = i as u64 * self.width;
            let end = (start + self.width).min(self.samples);
            let mut at = start * count as u64;
            let limit = end * count as u64;
            while at < limit {
                let column = at / self.samples;
                let next = limit.min((column + 1) * self.samples);
                let fraction = (next - at) as f32 / ((end - start) * count as u64) as f32;
                accumulate(&mut columns[column as usize], bin, fraction);
                at = next;
            }
        }
        (
            normalize(total),
            columns.into_iter().map(normalize).collect(),
        )
    }
}

// Krumhansl–Kessler profiles, in semitones above the tonic.
const MAJOR: Chroma = [
    6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88,
];
const MINOR: Chroma = [
    6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17,
];

fn centered(mut values: Chroma) -> Chroma {
    let mean = values.iter().sum::<f32>() / 12.0;
    for x in &mut values {
        *x -= mean;
    }
    let norm = values.iter().map(|x| x * x).sum::<f32>().sqrt();
    if norm > 0.0 {
        for x in &mut values {
            *x /= norm;
        }
    }
    values
}

fn estimate_key(chroma: &Chroma) -> (u8, bool, u8) {
    let notes = centered(*chroma);
    let mut best = (0, false, f32::NEG_INFINITY);
    for (minor, profile) in [(false, centered(MAJOR)), (true, centered(MINOR))] {
        for tonic in 0..12 {
            let score = profile
                .iter()
                .enumerate()
                .map(|(i, weight)| notes[(i + tonic) % 12] * weight)
                .sum::<f32>();
            if score > best.2 {
                best = (tonic as u8, minor, score);
            }
        }
    }
    (
        best.0,
        best.1,
        ((best.2 + 1.0) * 50.0).round().clamp(0.0, 100.0) as u8,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tones(rate: u32, notes: &[u8], cents: f64) -> Vec<f32> {
        let mut samples = vec![0.0; rate as usize];
        for &note in notes {
            let hz = 440.0 * 2.0_f64.powf((note as f64 - 69.0 + cents / 100.0) / 12.0);
            let step = std::f64::consts::TAU * hz / rate as f64;
            for (i, value) in samples.iter_mut().enumerate() {
                *value += (step * i as f64).sin() as f32 / notes.len() as f32;
            }
        }
        samples
    }

    fn analyze(samples: &[f32], rate: u32) -> Analysis {
        let mut analyzer = Analyzer::new();
        for part in samples.chunks(997) {
            analyzer.push(part, rate);
        }
        analyzer.finish().unwrap()
    }

    #[test]
    fn identifies_all_major_and_minor_triads() {
        for tonic in 0..12 {
            for minor in [false, true] {
                let root = 36 + tonic;
                let third = root + if minor { 3 } else { 4 };
                let audio = tones(44100, &[root, third, root + 7], 0.0);
                let result = analyze(&audio, 44100);
                assert_eq!((result.tonic, result.minor), (tonic, minor));
                assert!((80..=100).contains(&result.confidence));
            }
        }
    }

    #[test]
    fn separates_adjacent_bass_notes() {
        for note in 24..48 {
            let result = analyze(&tones(22050, &[note], 0.0), 22050);
            let pitch = (note % 12) as usize;
            assert_eq!(result.chroma[pitch], 1.0, "MIDI {note}");
            assert!(result.chroma[(pitch + 1) % 12] < 0.25);
            assert!(result.chroma[(pitch + 11) % 12] < 0.25);
        }
    }

    #[test]
    fn tuning_and_rate_do_not_shift_the_key() {
        for rate in [8000, 11025, 22050, 44100, 48000, 96000] {
            for cents in [-38.0, 38.0] {
                let result = analyze(&tones(rate, &[57, 60, 64], cents), rate);
                assert_eq!(
                    (result.tonic, result.minor),
                    (9, true),
                    "{rate} Hz, {cents} cents"
                );
                assert_eq!(result.seconds, 1.0);
            }
        }
    }

    #[test]
    fn packet_boundaries_do_not_change_the_result() {
        let mut audio = tones(44100, &[51, 55, 58], 12.0);
        audio.truncate(41013);
        let split = analyze(&audio, 44100);
        let mut analyzer = Analyzer::new();
        analyzer.push(&audio, 44100);
        let whole = analyzer.finish().unwrap();
        assert_eq!(split.frames, whole.frames);
        assert_eq!(split.chroma, whole.chroma);
        assert_eq!(split.seconds, 41013.0 / 44100.0);
    }

    #[test]
    fn quiet_final_second_survives_a_long_silent_intro() {
        let mut analyzer = Analyzer::new();
        for _ in 0..140 {
            analyzer.push(&[0.0; 8000], 8000);
        }
        let mut audio = tones(8000, &[60, 64, 67], 0.0);
        audio.iter_mut().for_each(|x| *x *= 0.00001);
        analyzer.push(&audio, 8000);
        let track = analyzer.finish().unwrap();
        assert_eq!((track.tonic, track.minor), (0, false));
        assert_eq!(track.seconds, 141.0);
        assert_eq!(track.frames.len(), COLUMNS);
        assert_eq!(track.frames[200], [0.0; 12]);
        assert!(track.frames.last().unwrap()[0] > 0.75);
        assert!(
            track
                .frames
                .iter()
                .flatten()
                .all(|x| (0.0..=1.0).contains(x))
        );
    }

    #[test]
    fn repeated_compaction_preserves_time_and_energy() {
        let mut history = History::default();
        for i in 0..4096 {
            let mut bin = [0.0; 12];
            bin[i / 1024] = 1.0;
            history.add(bin, HOP);
            assert!(history.bins.len() <= 2 * COLUMNS);
        }
        let (total, frames) = history.render();
        assert_eq!(frames.len(), COLUMNS);
        assert_eq!(&total[..4], &[1.0; 4]);
        for (i, frame) in frames.iter().enumerate() {
            assert_eq!(frame[i / 64], 1.0);
            assert_eq!(frame.iter().sum::<f32>(), 1.0);
        }
    }

    #[test]
    fn suppresses_aliases_above_the_downsampled_nyquist_frequency() {
        let mut audio = tones(48000, &[60, 64, 67], 0.0);
        for (i, sample) in audio.iter_mut().enumerate() {
            let phase = std::f64::consts::TAU * 7560.0 * i as f64 / 48000.0;
            *sample = 0.25 * *sample + 0.75 * phase.sin() as f32;
        }
        let track = analyze(&audio, 48000);
        assert_eq!((track.tonic, track.minor), (0, false));
        // Simple subsampling would fold 7,560 Hz onto 440 Hz (A).
        assert!(track.chroma[9] < 0.05);
    }

    #[test]
    fn duration_threshold_is_independent_of_the_sample_rate() {
        for rate in [22050, 44100, 48000] {
            let audio = tones(rate, &[69], 0.0);
            let minimum = (rate * 2048).div_ceil(22050) as usize;
            let mut short = Analyzer::new();
            short.push(&audio[..minimum - 1], rate);
            assert!(short.finish().is_err());
            assert_eq!(analyze(&audio[..minimum], rate).chroma[9], 1.0);
        }
    }

    #[test]
    fn rejects_white_noise_and_dc_without_rejecting_a_tone_over_noise() {
        let mut seed = 17_u32;
        let mut noise: Vec<f32> = (0..48000)
            .map(|_| {
                seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                seed as i32 as f32 / i32::MAX as f32
            })
            .collect();
        let mut analyzer = Analyzer::new();
        for _ in 0..12 {
            analyzer.push(&noise, 48000);
        }
        assert!(analyzer.finish().is_err());
        for (sample, tone) in noise.iter_mut().zip(tones(48000, &[69], 0.0)) {
            *sample = *sample * 0.5 + tone * 0.25;
        }
        assert_eq!(analyze(&noise, 48000).chroma[9], 1.0);

        let mut dc = Analyzer::new();
        dc.push(&[0.25; 22050], 44100);
        dc.push(&[0.25; 22050], 44100);
        assert!(dc.finish().is_err());
    }

    #[test]
    fn silence_and_missing_samples_have_no_key() {
        assert!(Analyzer::new().finish().is_err());
        let mut analyzer = Analyzer::new();
        analyzer.push(&[0.0; 48000], 48000);
        assert!(analyzer.finish().is_err());
    }
}
