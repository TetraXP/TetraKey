import assert from 'node:assert/strict';
import test from 'node:test';
import { formatResults } from '../src/renderer/utils/formatResults.mjs';

const keyInfo = { key: 'A', mode: 'minor', camelot: '8A', openKey: '1m', confidence: 0 };
const track = { name: 'Take "2", demo.wav', status: 'done', keyInfo };

test('CSV escapes filename quotes and preserves zero confidence', () => {
    assert.equal(formatResults([track], 'csv'), [
        'Filename,Key,Mode,Camelot,Open Key,Confidence',
        '"Take ""2"", demo.wav","A","minor","8A","1m","0"',
    ].join('\n'));
});

test('JSON exports only completed results and excludes file paths', () => {
    const incomplete = [{ status: 'pending' }, { status: 'error' }];
    assert.equal(formatResults(incomplete, 'json'), null);
    const json = formatResults([...incomplete, { ...track, path: '/local/demo.wav' }], 'json');
    assert.deepEqual(JSON.parse(json), [{ filename: track.name, ...keyInfo }]);
});
