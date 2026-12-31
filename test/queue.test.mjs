import assert from 'node:assert/strict';
import test from 'node:test';
import { createAnalysisQueue } from '../src/renderer/utils/queue.mjs';

function batch(analyze) {
    const finished = Promise.withResolvers();
    let rows;
    const queue = createAnalysisQueue(analyze, next => {
        rows = next;
        if (rows.length && rows.every(row => ['done', 'error'].includes(row.status))) {
            finished.resolve(rows);
        }
    });
    return { queue, finished: finished.promise, rows: () => rows };
}

test('the next file stays unread until the shared decoder finishes', async () => {
    const start = Promise.withResolvers();
    const release = Promise.withResolvers();
    const calls = [];
    const { queue, finished } = batch(async bytes => {
        calls.push(bytes[0]);
        start.resolve();
        await release.promise;
    });
    queue.add([new File(['a'], 'one.wav')]);
    await start.promise;
    queue.add([{ name: 'two.FLAC', arrayBuffer() {
        calls.push('read');
        return Uint8Array.of(98).buffer;
    } }]);
    assert.deepEqual(calls, [97]);
    release.resolve();
    assert.deepEqual((await finished).map(row => row.status), ['done', 'done']);
    assert.deepEqual(calls, [97, 'read', 98]);
});

for (const action of ['stop', 'clear']) {
    test(action + ' drops pending files and ignores late decoder updates', async () => {
        const started = Promise.withResolvers();
        const release = Promise.withResolvers();
        const { queue, rows, finished } = batch(async (bytes, progress) => {
            if (bytes[0] === 1) {
                started.resolve(progress);
                await release.promise;
            }
            return { result: bytes[0] };
        });
        const track = n => new File([Uint8Array.of(n)], 'same.wav');
        queue.add([track(1), track(2)]);
        const progress = await started.promise;
        queue[action]();
        queue.add([track(3)]);
        progress(75);
        assert.deepEqual(rows().map(row => row.status), ['pending']);
        release.resolve();
        assert.deepEqual((await finished).map(row => row.result), [3]);
    });
}

test('folder selection skips nested files and continues after a decode error', async () => {
    const { queue, finished, rows } = batch(bytes => {
        if (!bytes.length) throw new Error('empty file');
    });
    assert.equal(queue.add([{ name: 'notes.txt' }, { name: 'sub.wav', webkitRelativePath: 'root/child/sub.wav' }]), false);
    queue.add([new File([], 'bad.mp3'), new File(['ok'], 'good.aiff')]);
    await finished;
    assert.equal(rows()[0].error, 'empty file');
    queue.stop();
    assert.deepEqual(rows().map(row => row.status), ['error', 'done']);
    queue.clear();
    assert.deepEqual(rows(), []);
});
