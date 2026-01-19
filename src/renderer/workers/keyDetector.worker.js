// Key Detection Web Worker
// Runs audio analysis in isolation to prevent main thread crashes

const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Key mappings
const MUSICAL_KEYS = [
    { key: 'C', mode: 'major', camelot: '8B', openKey: '1d' },
    { key: 'C', mode: 'minor', camelot: '5A', openKey: '1m' },
    { key: 'C#', mode: 'major', camelot: '3B', openKey: '8d' },
    { key: 'C#', mode: 'minor', camelot: '12A', openKey: '8m' },
    { key: 'D', mode: 'major', camelot: '10B', openKey: '3d' },
    { key: 'D', mode: 'minor', camelot: '7A', openKey: '3m' },
    { key: 'D#', mode: 'major', camelot: '5B', openKey: '10d' },
    { key: 'D#', mode: 'minor', camelot: '2A', openKey: '10m' },
    { key: 'E', mode: 'major', camelot: '12B', openKey: '5d' },
    { key: 'E', mode: 'minor', camelot: '9A', openKey: '5m' },
    { key: 'F', mode: 'major', camelot: '7B', openKey: '12d' },
    { key: 'F', mode: 'minor', camelot: '4A', openKey: '12m' },
    { key: 'F#', mode: 'major', camelot: '2B', openKey: '7d' },
    { key: 'F#', mode: 'minor', camelot: '11A', openKey: '7m' },
    { key: 'G', mode: 'major', camelot: '9B', openKey: '2d' },
    { key: 'G', mode: 'minor', camelot: '6A', openKey: '2m' },
    { key: 'G#', mode: 'major', camelot: '4B', openKey: '9d' },
    { key: 'G#', mode: 'minor', camelot: '1A', openKey: '9m' },
    { key: 'A', mode: 'major', camelot: '11B', openKey: '4d' },
    { key: 'A', mode: 'minor', camelot: '8A', openKey: '4m' },
    { key: 'A#', mode: 'major', camelot: '6B', openKey: '11d' },
    { key: 'A#', mode: 'minor', camelot: '3A', openKey: '11m' },
    { key: 'B', mode: 'major', camelot: '1B', openKey: '6d' },
    { key: 'B', mode: 'minor', camelot: '10A', openKey: '6m' },
];

const FLAT_TO_SHARP = { 'Db': 'C#', 'Eb': 'D#', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#' };

function getKeyInfo(key, scale) {
    let normalizedKey = FLAT_TO_SHARP[key] || key;
    const mode = scale.toLowerCase().includes('minor') ? 'minor' : 'major';
    const keyInfo = MUSICAL_KEYS.find(k => k.key === normalizedKey && k.mode === mode);

    if (keyInfo) {
        return {
            key: normalizedKey,
            mode: mode,
            display: `${normalizedKey} ${mode.charAt(0).toUpperCase() + mode.slice(1)}`,
            camelot: keyInfo.camelot,
            openKey: keyInfo.openKey,
        };
    }

    return { key, mode, display: `${key} ${mode}`, camelot: '?', openKey: '?' };
}

function applyHannWindow(frame) {
    const result = new Float32Array(frame.length);
    const len = frame.length - 1;
    for (let i = 0; i < frame.length; i++) {
        result[i] = frame[i] * 0.5 * (1 - Math.cos(2 * Math.PI * i / len));
    }
    return result;
}

function goertzel(samples, targetFreq, sampleRate) {
    const k = Math.round(targetFreq * samples.length / sampleRate);
    const omega = (2 * Math.PI * k) / samples.length;
    const coeff = 2 * Math.cos(omega);
    let s0 = 0, s1 = 0, s2 = 0;
    for (let i = 0; i < samples.length; i++) {
        s0 = samples[i] + coeff * s1 - s2;
        s2 = s1;
        s1 = s0;
    }
    return Math.sqrt(Math.abs(s1 * s1 + s2 * s2 - coeff * s1 * s2));
}

function analyzeChunk(samples, sampleRate, chromagram) {
    for (let pitch = 0; pitch < 12; pitch++) {
        for (let octave = 2; octave <= 5; octave++) {
            const noteNumber = pitch + (octave * 12);
            const frequency = 440 * Math.pow(2, (noteNumber - 69) / 12);
            if (frequency < sampleRate / 2) {
                chromagram[pitch] += goertzel(samples, frequency, sampleRate);
            }
        }
    }
}

function extractChromagram(channelData, sampleRate) {
    const maxSamples = Math.min(channelData.length, sampleRate * 30);
    const downsampleFactor = 8;
    const samples = [];
    for (let i = 0; i < maxSamples; i += downsampleFactor) {
        samples.push(channelData[i]);
    }
    const effectiveSampleRate = sampleRate / downsampleFactor;
    const chromagram = new Array(12).fill(0);
    const chunkSize = 2048;
    const hopSize = 1024;
    const numChunks = Math.min(Math.floor((samples.length - chunkSize) / hopSize), 30);

    for (let i = 0; i < numChunks; i++) {
        const start = i * hopSize;
        const chunk = new Float32Array(samples.slice(start, start + chunkSize));
        analyzeChunk(applyHannWindow(chunk), effectiveSampleRate, chromagram);
    }

    const max = Math.max(...chromagram);
    if (max > 0) chromagram.forEach((_, i) => chromagram[i] /= max);
    return chromagram;
}

function pearsonCorrelation(x, y) {
    const n = x.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
    for (let i = 0; i < n; i++) {
        sumX += x[i]; sumY += y[i]; sumXY += x[i] * y[i];
        sumX2 += x[i] * x[i]; sumY2 += y[i] * y[i];
    }
    const num = n * sumXY - sumX * sumY;
    const den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
    return den === 0 ? 0 : num / den;
}

function correlateWithProfiles(chromagram) {
    let bestKey = 'C', bestMode = 'major', bestCorrelation = -Infinity;
    for (let shift = 0; shift < 12; shift++) {
        const shifted = chromagram.map((_, i) => chromagram[(i + shift) % 12]);
        const majorCorr = pearsonCorrelation(shifted, MAJOR_PROFILE);
        if (majorCorr > bestCorrelation) { bestCorrelation = majorCorr; bestKey = NOTE_NAMES[shift]; bestMode = 'major'; }
        const minorCorr = pearsonCorrelation(shifted, MINOR_PROFILE);
        if (minorCorr > bestCorrelation) { bestCorrelation = minorCorr; bestKey = NOTE_NAMES[shift]; bestMode = 'minor'; }
    }
    return { key: bestKey, mode: bestMode, confidence: Math.max(0, Math.min(100, (bestCorrelation + 1) * 50)) };
}

// Handle messages from main thread
self.onmessage = async function (e) {
    const { arrayBuffer, sampleRate, channelData, id } = e.data;

    try {
        self.postMessage({ type: 'progress', progress: 10, id });

        let samples, rate;

        if (channelData) {
            // Already decoded data passed in
            samples = new Float32Array(channelData);
            rate = sampleRate;
        } else {
            // Need to decode - but this worker doesn't have AudioContext
            throw new Error('Pre-decoded audio data required');
        }

        self.postMessage({ type: 'progress', progress: 40, id });

        const chromagram = extractChromagram(samples, rate);
        self.postMessage({ type: 'progress', progress: 70, id });

        const result = correlateWithProfiles(chromagram);
        self.postMessage({ type: 'progress', progress: 90, id });

        const keyInfo = getKeyInfo(result.key, result.mode);
        keyInfo.confidence = Math.round(result.confidence);

        self.postMessage({ type: 'result', keyInfo, id });
    } catch (error) {
        self.postMessage({ type: 'error', error: error.message, id });
    }
};
