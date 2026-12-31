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

function analyzeChunkForPitch(samples, sampleRate) {
    const chromaBin = new Array(12).fill(0);
    for (let pitch = 0; pitch < 12; pitch++) {
        for (let octave = 2; octave <= 5; octave++) {
            const noteNumber = pitch + (octave * 12);
            const frequency = 440 * Math.pow(2, (noteNumber - 69) / 12);
            if (frequency < sampleRate / 2) {
                chromaBin[pitch] += goertzel(samples, frequency, sampleRate);
            }
        }
    }
    return chromaBin;
}

export function extractChromagram(samples, sampleRate, onProgress) {
    const chromagram = new Array(12).fill(0);
    const frames = [];

    const chunkSize = 2048;
    const hopSize = 1024;
    if (samples.length < chunkSize) throw new Error('Audio is too short for one analysis window.');
    const numChunks = Math.min(1 + Math.floor((samples.length - chunkSize) / hopSize), 100);

    for (let i = 0; i < numChunks; i++) {
        const start = i * hopSize;
        const chunk = samples.subarray(start, start + chunkSize);
        const windowed = applyHannWindow(chunk);
        const frameBins = analyzeChunkForPitch(windowed, sampleRate);

        const frameMax = Math.max(...frameBins);
        const normalizedFrame = frameMax > 0
            ? frameBins.map(v => v / frameMax)
            : frameBins;

        frames.push(normalizedFrame);
        frameBins.forEach((v, idx) => chromagram[idx] += v);

        if (i % 10 === 0) {
            onProgress?.(Math.round(55 + (i / numChunks) * 33));
        }
    }

    const max = Math.max(...chromagram);
    if (max === 0) throw new Error('The analyzed audio is silent.');
    for (let i = 0; i < 12; i++) chromagram[i] /= max;

    return { chromagram, frames, frameSeconds: hopSize / sampleRate };
}
