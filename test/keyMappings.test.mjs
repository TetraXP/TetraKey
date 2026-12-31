import assert from 'node:assert/strict';
import test from 'node:test';
import { getKeyInfo } from '../src/shared/keyMappings.mjs';

const major = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#', 'F'];
const minor = ['A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#', 'F', 'C', 'G', 'D'];

for (const [index, key] of major.entries()) {
    const number = index + 1;
    test(`Open Key ${number} pairs ${key} major with ${minor[index]} minor`, () => {
        assert.equal(getKeyInfo(key, 'major').openKey, `${number}d`);
        assert.equal(getKeyInfo(minor[index], 'minor').openKey, `${number}m`);
    });
}
