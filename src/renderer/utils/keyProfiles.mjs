export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Krumhansl–Kessler profiles, starting at the tonic.
const profiles = [
    ['major', [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]],
    ['minor', [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]],
];

function pearsonCorrelation(x, y) {
    const meanX = x.reduce((sum, value) => sum + value, 0) / x.length;
    const meanY = y.reduce((sum, value) => sum + value, 0) / y.length;
    let covariance = 0, varianceX = 0, varianceY = 0;
    for (let i = 0; i < x.length; i++) {
        const dx = x[i] - meanX;
        const dy = y[i] - meanY;
        covariance += dx * dy;
        varianceX += dx * dx;
        varianceY += dy * dy;
    }
    const scale = Math.sqrt(varianceX * varianceY);
    return scale === 0 ? 0 : covariance / scale;
}

export function correlateWithProfiles(chromagram) {
    let bestCorrelation = -Infinity;
    let key, mode;
    for (let shift = 0; shift < 12; shift++) {
        const shifted = chromagram.map((_, i) => chromagram[(i + shift) % 12]);
        for (const [name, profile] of profiles) {
            const correlation = pearsonCorrelation(shifted, profile);
            if (correlation > bestCorrelation) {
                bestCorrelation = correlation;
                key = NOTE_NAMES[shift];
                mode = name;
            }
        }
    }

    return {
        key,
        mode,
        confidence: Math.max(0, Math.min(100, (bestCorrelation + 1) * 50)),
    };
}
