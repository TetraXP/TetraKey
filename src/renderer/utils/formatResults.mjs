function csvField(value) {
    return `"${String(value).replaceAll('"', '""')}"`;
}

export function formatResults(files, format) {
    const rows = files.filter(file => file.status === 'done' && file.keyInfo)
        .map(({ name, keyInfo: { key, mode, camelot, openKey, confidence } }) => ({
            filename: name, key, mode, camelot, openKey, confidence,
        }));

    if (!rows.length) return null;
    if (format === 'json') return JSON.stringify(rows, null, 2);

    const header = 'Filename,Key,Mode,Camelot,Open Key,Confidence';
    const lines = rows.map(row => [
        row.filename, row.key, row.mode, row.camelot, row.openKey, row.confidence ?? 'N/A',
    ].map(csvField).join(','));
    return [header, ...lines].join('\n');
}
