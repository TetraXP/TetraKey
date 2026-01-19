// Camelot Wheel and musical key mappings
// Used for harmonic mixing by DJs

export const MUSICAL_KEYS = [
    { key: 'C', mode: 'major', camelot: '8B', openKey: '1d' },
    { key: 'C', mode: 'minor', camelot: '5A', openKey: '1m' },
    { key: 'C#', mode: 'major', camelot: '3B', openKey: '8d' },
    { key: 'C#', mode: 'minor', camelot: '12A', openKey: '8m' },
    { key: 'D', mode: 'major', camelot: '10B', openKey: '3d' },
    { key: 'D', mode: 'minor', camelot: '7A', openKey: '3m' },
    { key: 'D#', mode: 'major', camelot: '5B', openKey: '10d' },
    { key: 'D#', mode: 'minor', camelot: '2A', openKey: '10m' },
    { key: 'E', mode: 'major', camelot: '12B', openKey: '5d' },
    { key: 'E', mode: 'minor', camelot: '9A', openKey: '5m' },
    { key: 'F', mode: 'major', camelot: '7B', openKey: '12d' },
    { key: 'F', mode: 'minor', camelot: '4A', openKey: '12m' },
    { key: 'F#', mode: 'major', camelot: '2B', openKey: '7d' },
    { key: 'F#', mode: 'minor', camelot: '11A', openKey: '7m' },
    { key: 'G', mode: 'major', camelot: '9B', openKey: '2d' },
    { key: 'G', mode: 'minor', camelot: '6A', openKey: '2m' },
    { key: 'G#', mode: 'major', camelot: '4B', openKey: '9d' },
    { key: 'G#', mode: 'minor', camelot: '1A', openKey: '9m' },
    { key: 'A', mode: 'major', camelot: '11B', openKey: '4d' },
    { key: 'A', mode: 'minor', camelot: '8A', openKey: '4m' },
    { key: 'A#', mode: 'major', camelot: '6B', openKey: '11d' },
    { key: 'A#', mode: 'minor', camelot: '3A', openKey: '11m' },
    { key: 'B', mode: 'major', camelot: '1B', openKey: '6d' },
    { key: 'B', mode: 'minor', camelot: '10A', openKey: '6m' },
];

// Alternative spellings (flats to sharps)
export const FLAT_TO_SHARP = {
    'Db': 'C#',
    'Eb': 'D#',
    'Gb': 'F#',
    'Ab': 'G#',
    'Bb': 'A#',
};

// Get key info from essentia key output
export function getKeyInfo(key, scale) {
    // Normalize key name (convert flats to sharps)
    let normalizedKey = key;
    if (FLAT_TO_SHARP[key]) {
        normalizedKey = FLAT_TO_SHARP[key];
    }

    // Normalize mode
    const mode = scale.toLowerCase().includes('minor') ? 'minor' : 'major';

    const keyInfo = MUSICAL_KEYS.find(k => k.key === normalizedKey && k.mode === mode);

    if (keyInfo) {
        return {
            key: normalizedKey,
            mode: mode,
            display: `${normalizedKey} ${mode.charAt(0).toUpperCase() + mode.slice(1)}`,
            camelot: keyInfo.camelot,
            openKey: keyInfo.openKey,
        };
    }

    // Fallback if key not found
    return {
        key: key,
        mode: mode,
        display: `${key} ${mode.charAt(0).toUpperCase() + mode.slice(1)}`,
        camelot: '?',
        openKey: '?',
    };
}

// Camelot wheel colors for visual display
export const CAMELOT_COLORS = {
    '1A': '#FF6B6B', '1B': '#FF8E8E',
    '2A': '#FF9F43', '2B': '#FFB976',
    '3A': '#FECA57', '3B': '#FFD97D',
    '4A': '#48DBFB', '4B': '#7BE4FC',
    '5A': '#1DD1A1', '5B': '#5CDDB8',
    '6A': '#10AC84', '6B': '#4BC9A8',
    '7A': '#00D2D3', '7B': '#4DE0E0',
    '8A': '#54A0FF', '8B': '#82BAFF',
    '9A': '#5F27CD', '9B': '#8854D9',
    '10A': '#C44EE0', '10B': '#D47DEA',
    '11A': '#F368E0', '11B': '#F791E9',
    '12A': '#FF6B9D', '12B': '#FF8FB5',
};

// Get compatible keys for harmonic mixing
export function getCompatibleKeys(camelot) {
    if (!camelot || camelot === '?') return [];

    const num = parseInt(camelot);
    const letter = camelot.slice(-1);

    const compatible = [];

    // Same position (perfect match)
    compatible.push(camelot);

    // +1 position
    const nextNum = num === 12 ? 1 : num + 1;
    compatible.push(`${nextNum}${letter}`);

    // -1 position
    const prevNum = num === 1 ? 12 : num - 1;
    compatible.push(`${prevNum}${letter}`);

    // Switch between A and B (relative major/minor)
    const otherLetter = letter === 'A' ? 'B' : 'A';
    compatible.push(`${num}${otherLetter}`);

    return compatible;
}
