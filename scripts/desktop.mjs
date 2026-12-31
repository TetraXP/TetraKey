import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { setTimeout } from 'node:timers/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { _electron as electron } from 'playwright-core';

// One second of mono PCM with a sustained A minor triad.
function chord() {
    const rate = 22050;
    const wav = Buffer.alloc(44 + rate * 2);
    wav.write('RIFF');
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.write('WAVEfmt ', 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(rate, 24);
    wav.writeUInt32LE(rate * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(rate * 2, 40);
    for (let i = 0; i < rate; i++) {
        const phase = 2 * Math.PI * i / rate;
        const value = Math.sin(220 * phase) + Math.sin(261.63 * phase) + Math.sin(329.63 * phase);
        wav.writeInt16LE(Math.round(9000 * value), 44 + 2 * i);
    }
    return wav;
}

test('offline desktop analysis, keyboard navigation and export', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'tetrakey-'));
    const binary = process.argv[2];
    let app;
    t.after(async () => {
        try {
            await app?.close();
        } finally {
            await rm(dir, { recursive: true, force: true });
        }
    });
    app = await electron.launch({
        executablePath: binary ? resolve(binary) : (await import('electron')).default,
        args: [`--user-data-dir=${dir}`, ...(binary ? [] : ['.'])],
        env: { ...process.env, NODE_ENV: 'production' },
    });
    const page = await app.firstWindow();
    page.setDefaultTimeout(10000);
    await page.context().setOffline(true);
    await page.reload();
    await page.locator('.drop-zone input').setInputFiles([
        { name: 'broken.wav', mimeType: 'audio/wav', buffer: Buffer.from('bad') },
        { name: 'chord.wav', mimeType: 'audio/wav', buffer: chord() },
    ]);
    await page.getByText('Failed to decode audio').waitFor();
    const details = page.getByRole('button', { name: 'View analysis for chord.wav' });
    await details.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Detailed Analysis' });
    await dialog.waitFor();
    assert.ok(await dialog.evaluate(el => el.contains(document.activeElement)));
    await dialog.getByRole('button', { name: 'Reading the chromagram' }).press('Enter');
    const tip = dialog.getByText(/Each column shows/);
    await tip.waitFor();
    await page.keyboard.press('Escape');
    await tip.waitFor({ state: 'hidden' });
    assert.ok(await dialog.isVisible());
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await details.evaluate(el => el === document.activeElement));

    const filePath = join(dir, 'results.json');
    await app.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, filePath);
    await page.getByRole('button', { name: 'Export results' }).click();
    await page.getByText('Export (JSON)').click();
    // The dialog resolves before the main process finishes writing the file.
    const deadline = Date.now() + 5000;
    let json;
    do {
        try {
            json = await readFile(filePath, 'utf8');
        } catch (error) {
            if (error.code !== 'ENOENT') throw error;
        }
        if (!json) await setTimeout(25);
    } while (!json && Date.now() < deadline);
    const rows = JSON.parse(json);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].filename, 'chord.wav');
    assert.equal(rows[0].key, 'A');
    assert.equal(rows[0].mode, 'minor');
});
