import assert from 'node:assert/strict';
import test from 'node:test';
import { extractChromagram } from '../src/renderer/utils/chromagram.mjs';
import { correlateWithProfiles } from '../src/renderer/utils/keyProfiles.mjs';

const rate = 22050;
const peak = bins => bins.indexOf(Math.max(...bins));

function tones(length, ...frequencies) {
    const samples = new Float32Array(length);
    for (const hz of frequencies) {
        for (let i = 0; i < length; i++) {
            samples[i] += Math.sin(2 * Math.PI * hz * i / rate) / frequencies.length;
        }
    }
    return samples;
}

test('short clips keep their full duration on the time axis', () => {
    for (const [length, count] of [[2048, 1], [3071, 1], [3072, 2], [2048 + 100 * 1024, 100]]) {
        const { frames, chromagram, frameSeconds } = extractChromagram(tones(length, 440), rate);
        assert.equal(frames.length, count);
        assert.equal(peak(chromagram), 9);
        assert.ok(Math.abs(frames.length * frameSeconds - length / rate) < 1e-9);
    }
});

test('neighboring bass notes have distinct peaks', () => {
    for (const [hz, pitch] of [[65.41, 0], [69.30, 1], [73.42, 2], [110, 9]]) {
        const { chromagram } = extractChromagram(tones(rate, hz), rate);
        assert.equal(peak(chromagram), pitch, String(hz));
        assert.ok(chromagram[(pitch + 1) % 12] < 0.4);
        assert.ok(chromagram[(pitch + 11) % 12] < 0.4);
    }
});

test('the final second of a 30-second decode contributes to both the graph and the key', () => {
    const samples = new Float32Array(30 * rate);
    samples.set(tones(rate, 220, 261.63, 329.63), 29 * rate);
    const { frames, frameSeconds, chromagram } = extractChromagram(samples, rate);
    assert.equal(frames.length, 100);
    assert.equal(frameSeconds, 0.3);
    assert.ok(frames[95].every(value => value === 0));
    assert.ok(frames[99][9] > 0.9);
    const { key, mode } = correlateWithProfiles(chromagram);
    assert.equal(key, 'A');
    assert.equal(mode, 'minor');
});

test('key estimation distinguishes a major and minor triad on the same root', () => {
    for (const [third, mode] of [[116.54, 'major'], [110, 'minor']]) {
        const { chromagram } = extractChromagram(tones(rate, 92.50, third, 138.59), rate);
        const result = correlateWithProfiles(chromagram);
        assert.equal(result.key, 'F#');
        assert.equal(result.mode, mode);
        assert.ok(result.confidence > 85 && result.confidence <= 100);
    }
});

test('a flat pitch distribution has zero correlation with either profile', () => {
    const { confidence } = correlateWithProfiles(Array(12).fill(1));
    assert.equal(confidence, 50);
});

test('incomplete and silent audio cannot produce a key estimate', () => {
    assert.throws(() => extractChromagram(tones(2047, 440), rate), /too short/);
    assert.throws(() => extractChromagram(new Float32Array(8192), rate), /silent/);
});
