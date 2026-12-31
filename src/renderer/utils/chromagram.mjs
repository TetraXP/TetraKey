const minimumSamples = 2048;
const maxWindowSize = 8192;
const maxFrames = 100;

function goertzel(samples, coefficient) {
    let previous = 0, older = 0;
    for (let i = 0; i < samples.length; i++) {
        const value = samples[i] + coefficient * previous - older;
        older = previous;
        previous = value;
    }
    return Math.sqrt(Math.max(0, previous ** 2 + older ** 2 - coefficient * previous * older));
}

function noteFilters(sampleRate) {
    const filters = [];
    for (let midi = 24; midi < 72; midi++) {
        const frequency = 440 * 2 ** ((midi - 69) / 12);
        if (frequency >= sampleRate / 2) break;
        // Rounding to a Fourier bin makes adjacent bass notes share a filter.
        const coefficient = 2 * Math.cos(2 * Math.PI * frequency / sampleRate);
        filters.push({ pitch: midi % 12, coefficient });
    }
    return filters;
}

export function extractChromagram(samples, sampleRate, onProgress) {
    if (samples.length < minimumSamples) throw new Error('Audio is too short for one analysis window.');

    const frameCount = Math.min(maxFrames, 1 + Math.floor((samples.length - minimumSamples) / 1024));
    const frameWidth = samples.length / frameCount;
    const size = Math.min(samples.length, maxWindowSize);
    const hann = Float32Array.from({ length: size }, (_, i) => 0.5 * (1 - Math.cos(2 * Math.PI * i / (size - 1))));
    const windowed = new Float32Array(size);
    const filters = noteFilters(sampleRate);
    const chromagram = new Array(12).fill(0);
    const frames = [];

    for (let i = 0; i < frameCount; i++) {
        // Center each window on its display column, padding the track edges with silence.
        const offset = Math.round((i + 0.5) * frameWidth - size / 2);
        const end = Math.min(size, samples.length - offset);
        windowed.fill(0);
        for (let j = Math.max(0, -offset); j < end; j++) {
            windowed[j] = samples[offset + j] * hann[j];
        }

        const bins = new Array(12).fill(0);
        for (const { pitch, coefficient } of filters) {
            bins[pitch] += goertzel(windowed, coefficient);
        }
        bins.forEach((value, pitch) => chromagram[pitch] += value);
        const peak = Math.max(...bins);
        frames.push(peak > 0 ? bins.map(value => value / peak) : bins);

        if (i % 10 === 0) onProgress?.(Math.round(55 + (i / frameCount) * 33));
    }

    const max = Math.max(...chromagram);
    if (max === 0) throw new Error('The analyzed audio is silent.');
    return {
        chromagram: chromagram.map(value => value / max),
        frames,
        frameSeconds: frameWidth / sampleRate,
    };
}
