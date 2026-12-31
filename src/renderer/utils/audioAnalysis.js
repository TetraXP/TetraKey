import { FFmpeg } from '@ffmpeg/ffmpeg';
import { extractChromagram } from './chromagram.mjs';
import { correlateWithProfiles } from './keyProfiles.mjs';
import coreURL from '@ffmpeg/core?url';
import wasmURL from '@ffmpeg/core/wasm?url';
import { getKeyInfo } from '../../shared/keyMappings.mjs';

const ffmpeg = new FFmpeg();

async function decodeWithFFmpeg(fileData, onProgress) {
    if (!ffmpeg.loaded) {
        await ffmpeg.load({
            coreURL: new URL(coreURL, document.baseURI).href,
            wasmURL: new URL(wasmURL, document.baseURI).href,
        });
    }
    onProgress?.(20);
    const report = ({ progress }) => onProgress?.(25 + Math.min(Math.max(progress, 0), 1) * 20);
    ffmpeg.on('progress', report);

    let pcmData;
    try {
        await ffmpeg.writeFile('input', fileData);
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

export async function analyzeAudioKey(fileData, onProgress) {
    onProgress?.(2);

    const { samples, sampleRate } = await decodeWithFFmpeg(fileData, onProgress);
    const { chromagram, frames, frameSeconds } = extractChromagram(samples, sampleRate, onProgress);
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
