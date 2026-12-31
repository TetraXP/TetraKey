import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import { getKeyInfo } from '../../shared/keyMappings';

// Krumhansl-Kessler key profiles
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const ffmpeg = new FFmpeg();

async function decodeWithFFmpeg(fileData, onProgress) {
    if (!ffmpeg.loaded) {
        await ffmpeg.load({
            coreURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js',
            wasmURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.wasm',
        });
    }
    onProgress?.(18);

    let inputData;
    if (fileData instanceof File) {
        inputData = await fetchFile(fileData);
    } else if (fileData instanceof ArrayBuffer || Array.isArray(fileData)) {
        inputData = new Uint8Array(fileData);
    } else if (fileData instanceof Uint8Array) {
        inputData = fileData;
    } else {
        throw new Error('Unknown file format');
    }

    onProgress?.(22);

    const report = ({ progress }) => onProgress?.(15 + Math.min(progress, 1) * 30);
    ffmpeg.on('progress', report);

    let pcmData;
    try {
        await ffmpeg.writeFile('input', inputData);
        onProgress?.(25);

        const exitCode = await ffmpeg.exec([
            '-i', 'input',
            '-t', '30',
            '-ac', '1',
            '-ar', '22050',
            '-f', 's16le',
            '-acodec', 'pcm_s16le',
            'output.pcm'
        ]);
        if (exitCode !== 0) throw new Error('Failed to decode audio');

        onProgress?.(50);
        pcmData = await ffmpeg.readFile('output.pcm');
        onProgress?.(52);
    } finally {
        ffmpeg.off('progress', report);
        // A failed decode may leave either file behind for the next track.
        await Promise.allSettled([ffmpeg.deleteFile('input'), ffmpeg.deleteFile('output.pcm')]);
    }

    const int16 = new Int16Array(pcmData.buffer);
    const samples = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
        samples[i] = int16[i] / 32768;
    }

    onProgress?.(55);
    return { samples, sampleRate: 22050 };
}

function applyHannWindow(frame) {
    const result = new Float32Array(frame.length);
    const len = frame.length - 1 || 1;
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

function extractChromagramWithFrames(samples, sampleRate, onProgress) {
    const chromagram = new Array(12).fill(0);
    const frames = [];

    const chunkSize = 2048;
    const hopSize = 1024;
    // The plot advances by one hop per column, even though the windows overlap.
    const numChunks = Math.min(Math.floor((samples.length - chunkSize) / hopSize), 100);

    for (let i = 0; i < numChunks; i++) {
        const start = i * hopSize;
        const chunk = samples.slice(start, start + chunkSize);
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
    if (max > 0) {
        for (let i = 0; i < 12; i++) chromagram[i] /= max;
    }

    return { chromagram, frames, frameSeconds: hopSize / sampleRate };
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
        if (majorCorr > bestCorrelation) {
            bestCorrelation = majorCorr;
            bestKey = NOTE_NAMES[shift];
            bestMode = 'major';
        }

        const minorCorr = pearsonCorrelation(shifted, MINOR_PROFILE);
        if (minorCorr > bestCorrelation) {
            bestCorrelation = minorCorr;
            bestKey = NOTE_NAMES[shift];
            bestMode = 'minor';
        }
    }

    return {
        key: bestKey,
        mode: bestMode,
        confidence: Math.max(0, Math.min(100, (bestCorrelation + 1) * 50)),
    };
}

export async function analyzeAudioKey(fileData, onProgress) {
    onProgress?.(2);

    const { samples, sampleRate } = await decodeWithFFmpeg(fileData, onProgress);
    const { chromagram, frames, frameSeconds } = extractChromagramWithFrames(samples, sampleRate, onProgress);
    onProgress?.(90);

    const result = correlateWithProfiles(chromagram);
    onProgress?.(95);

    const keyInfo = getKeyInfo(result.key, result.mode);
    keyInfo.confidence = Math.round(result.confidence);

    onProgress?.(100);

    return {
        keyInfo,
        chromagramData: { frames, chromagram, frameSeconds }
    };
}
