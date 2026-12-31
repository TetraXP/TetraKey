import assert from 'node:assert/strict';
import test from 'node:test';
import { extractChromagram } from '../src/renderer/utils/chromagram.mjs';

const rate = 22050;
const tone = length => Float32Array.from({ length }, (_, i) => Math.sin(2 * Math.PI * 440 * i / rate));

test('one complete window gives one frame', () => {
    const { frames, chromagram } = extractChromagram(tone(2048), rate);
    assert.equal(frames.length, 1);
    assert.equal(chromagram.indexOf(Math.max(...chromagram)), 9);
});

test('include the last complete window and cap the display at 100 frames', () => {
    for (const [length, count] of [[3071, 1], [3072, 2], [2048 + 100 * 1024, 100]]) {
        const { frames, frameSeconds } = extractChromagram(tone(length), rate);
        assert.equal(frames.length, count);
        assert.equal(frameSeconds, 1024 / rate);
    }
});

test('incomplete and silent audio cannot produce a key estimate', () => {
    assert.throws(() => extractChromagram(tone(2047), rate), /too short/);
    assert.throws(() => extractChromagram(new Float32Array(8192), rate), /silent/);
});
