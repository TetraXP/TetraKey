import React, { useEffect, useRef, useState, useCallback } from 'react';
import { CAMELOT_COLORS, getCompatibleKeys, MUSICAL_KEYS } from '../../shared/keyMappings';
import Tooltip from './Tooltip';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const COLOR_PALETTES = {
    default: {
        name: 'Default (Cyan)',
        getColor: (v, h) => {
            const i = Math.pow(v, 0.6), b = h ? 1.3 : 1;
            return `rgb(${Math.min(255, Math.floor((20 + i * 80) * b))}, ${Math.min(255, Math.floor((40 + i * 215) * b))}, ${Math.min(255, Math.floor((60 + i * 195) * b))})`;
        },
        gradient: 'linear-gradient(to right, rgb(20, 40, 60), rgb(40, 120, 130), rgb(80, 200, 180), rgb(100, 255, 255))',
    },
    heat: {
        name: 'Heat (Red-Yellow)',
        getColor: (v, h) => {
            const i = Math.pow(v, 0.5), b = h ? 1.2 : 1;
            return `rgb(${Math.min(255, Math.floor((20 + i * 235) * b))}, ${Math.min(255, Math.floor((10 + i * 180) * b))}, ${Math.min(255, Math.floor(20 + i * 30))})`;
        },
        gradient: 'linear-gradient(to right, rgb(20, 10, 20), rgb(120, 40, 20), rgb(220, 120, 20), rgb(255, 220, 50))',
    },
    magma: {
        name: 'Magma (High Contrast)',
        getColor: (v, h) => {
            const i = Math.pow(v, 0.6);
            // Approximation of Magma colormap
            if (i < 0.2) return `rgb(${Math.floor(i * 80)}, 0, ${Math.floor(i * 150 + 20)})`; // Deep purple
            if (i < 0.5) return `rgb(${Math.floor(50 + (i - 0.2) * 400)}, ${Math.floor(20 + (i - 0.2) * 100)}, ${Math.floor(80 + (i - 0.2) * 100)})`; // Purple to Red
            if (i < 0.8) return `rgb(${Math.floor(170 + (i - 0.5) * 200)}, ${Math.floor(50 + (i - 0.5) * 350)}, ${Math.floor(110 - (i - 0.5) * 100)})`; // Red to Orange
            return `rgb(255, ${Math.floor(155 + (i - 0.8) * 500)}, ${Math.floor(80 + (i - 0.8) * 800)})`; // Orange to Yellow
        },
        gradient: 'linear-gradient(to right, rgb(10,0,20), rgb(90,20,100), rgb(250,100,60), rgb(255,255,180))',
    },
    viridis: {
        name: 'Viridis (Colorblind)',
        getColor: (v, h) => {
            const t = Math.pow(v, 0.6), b = h ? 1.15 : 1;
            return `rgb(${Math.min(255, Math.floor((68 + t * 185) * b))}, ${Math.min(255, Math.floor((1 + t * 230) * b))}, ${Math.min(255, Math.floor((84 + t * 53) * b))})`;
        },
        gradient: 'linear-gradient(to right, rgb(68, 1, 84), rgb(59, 82, 139), rgb(33, 145, 140), rgb(94, 201, 98), rgb(253, 231, 37))',
    },
    plasma: {
        name: 'Plasma (Colorblind)',
        getColor: (v, h) => {
            const t = Math.pow(v, 0.6), b = h ? 1.15 : 1;
            return `rgb(${Math.min(255, Math.floor((13 + t * 227) * b))}, ${Math.min(255, Math.floor((8 + t * 241) * b))}, ${Math.min(255, Math.floor((135 - t * 100) * b))})`;
        },
        gradient: 'linear-gradient(to right, rgb(13, 8, 135), rgb(126, 3, 168), rgb(204, 71, 120), rgb(248, 149, 64), rgb(240, 249, 33))',
    },
    grayscale: {
        name: 'Grayscale',
        getColor: (v, h) => {
            const i = Math.pow(v, 0.5), b = h ? 1.3 : 1;
            const c = Math.min(255, Math.floor((30 + i * 225) * b));
            return `rgb(${c}, ${c}, ${c})`;
        },
        gradient: 'linear-gradient(to right, rgb(30, 30, 30), rgb(100, 100, 100), rgb(180, 180, 180), rgb(255, 255, 255))',
    },
};

export default function AnalysisModal({ file, chromagramData, onClose }) {
    const chromaRef = useRef(null);
    const barRef = useRef(null);
    const [hoveredNote, setHoveredNote] = useState(null);
    const [hoveredTime, setHoveredTime] = useState(null);
    const [hoveredEnergy, setHoveredEnergy] = useState(null);
    const [colorPalette, setColorPalette] = useState('default');
    const [legendHover, setLegendHover] = useState(null);
    const [activePopup, setActivePopup] = useState(null);

    const palette = COLOR_PALETTES[colorPalette];
    const lp = 40, bp = 30, tp = 10, rp = 15;

    // Close popups on outside click is now handled by the modal container click handler


    // Draw chromagram
    useEffect(() => {
        if (!chromaRef.current || !chromagramData?.frames) return;
        const canvas = chromaRef.current;
        const ctx = canvas.getContext('2d');
        const { width, height } = canvas;
        const { frames } = chromagramData;
        if (!frames.length) return;

        ctx.fillStyle = '#0a0a0f';
        ctx.fillRect(0, 0, width, height);

        const cw = width - lp - rp, ch = height - bp - tp;
        const fw = cw / frames.length, rh = ch / 12;

        frames.forEach((frame, x) => {
            frame.forEach((v, p) => {
                const hl = hoveredNote === p;
                ctx.fillStyle = palette.getColor(v, hl);
                ctx.fillRect(lp + x * fw, tp + (11 - p) * rh, Math.ceil(fw) + 1, Math.ceil(rh));
            });
        });

        ctx.strokeStyle = 'rgba(139, 92, 246, 0.12)';
        for (let i = 0; i <= 12; i++) {
            ctx.beginPath();
            ctx.moveTo(lp, tp + i * rh);
            ctx.lineTo(width - rp, tp + i * rh);
            ctx.stroke();
        }

        if (hoveredNote !== null) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.lineWidth = 2;
            ctx.strokeRect(lp, tp + (11 - hoveredNote) * rh, cw, rh);
        }

        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        NOTE_NAMES.forEach((n, i) => {
            ctx.fillStyle = hoveredNote === i ? '#fff' : '#a1a1aa';
            ctx.font = hoveredNote === i ? 'bold 12px Inter, sans-serif' : '11px Inter, sans-serif';
            ctx.fillText(n, lp - 8, tp + (11 - i) * rh + rh / 2);
        });

        ctx.fillStyle = '#71717a';
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'center';
        for (let i = 0; i <= 6; i++) ctx.fillText(`${i * 5}s`, lp + (cw / 6) * i, height - bp + 10);

        if (hoveredTime !== null) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(lp + (hoveredTime / 30) * cw, tp);
            ctx.lineTo(lp + (hoveredTime / 30) * cw, height - bp);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    }, [chromagramData, hoveredNote, hoveredTime, colorPalette, legendHover, palette]);

    // Draw bar chart - matching chromagram style
    useEffect(() => {
        if (!barRef.current || !chromagramData?.chromagram) return;
        const canvas = barRef.current;
        const ctx = canvas.getContext('2d');
        const { width, height } = canvas;
        const { chromagram } = chromagramData;

        // Background to match chromagram
        ctx.fillStyle = '#0a0a0f';
        ctx.fillRect(0, 0, width, height);

        // Matching padding with chromagram
        const leftPad = 40, rightPad = 15, topPad = 25, bottomPad = 35;
        const chartWidth = width - leftPad - rightPad;
        const chartHeight = height - topPad - bottomPad;
        const barWidth = chartWidth / 12;

        // Draw subtle grid lines
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.12)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const y = topPad + (chartHeight / 4) * i;
            ctx.beginPath();
            ctx.moveTo(leftPad, y);
            ctx.lineTo(width - rightPad, y);
            ctx.stroke();
        }

        // Draw bars
        chromagram.forEach((v, i) => {
            const barHeight = v * chartHeight;
            const x = leftPad + i * barWidth;
            const y = topPad + chartHeight - barHeight;
            const isHovered = hoveredNote === i;

            // Bar gradient
            const gradient = ctx.createLinearGradient(x, y + barHeight, x, y);
            gradient.addColorStop(0, isHovered ? '#a78bfa' : '#8b5cf6');
            gradient.addColorStop(1, isHovered ? '#22d3ee' : '#06b6d4');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.roundRect(x + 5, y, barWidth - 10, barHeight, 5);
            ctx.fill();

            if (isHovered) {
                ctx.shadowColor = '#8b5cf6';
                ctx.shadowBlur = 15;
                ctx.fill();
                ctx.shadowBlur = 0;
            }

            // Note labels
            ctx.fillStyle = isHovered ? '#ffffff' : '#a1a1aa';
            ctx.font = isHovered ? 'bold 11px Inter, sans-serif' : '11px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(NOTE_NAMES[i], x + barWidth / 2, height - bottomPad + 8);

            // Percentage on hover
            if (isHovered && barHeight > 15) {
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 11px Inter, sans-serif';
                ctx.textBaseline = 'bottom';
                ctx.fillText(`${Math.round(v * 100)}%`, x + barWidth / 2, y - 5);
            }
        });

        // Y-axis percentage labels
        ctx.fillStyle = '#71717a';
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let i = 0; i <= 4; i++) {
            const pct = 100 - i * 25;
            const y = topPad + (chartHeight / 4) * i;
            ctx.fillText(`${pct}%`, leftPad - 8, y);
        }
    }, [chromagramData, hoveredNote]);

    const rafRef = useRef(null);

    const handleChromaMove = useCallback((e) => {
        const canvas = chromaRef.current;
        if (!canvas || !chromagramData?.frames) return;

        const rect = canvas.getBoundingClientRect();
        const clientX = e.clientX;
        const clientY = e.clientY;

        if (rafRef.current) return;

        rafRef.current = requestAnimationFrame(() => {
            const x = (clientX - rect.left) * (canvas.width / rect.width);
            const y = (clientY - rect.top) * (canvas.height / rect.height);
            const cw = canvas.width - lp - rp, ch = canvas.height - bp - tp;

            if (x >= lp && x <= canvas.width - rp && y >= tp && y <= canvas.height - bp) {
                const rx = x - lp, ry = y - tp;
                const fi = Math.floor((rx / cw) * chromagramData.frames.length);
                const ni = 11 - Math.floor((ry / ch) * 12);

                const newNote = Math.max(0, Math.min(11, ni));
                // Quantize time to 0.1s to reduce updates
                const newTime = Number(((rx / cw) * 30).toFixed(1));

                setHoveredNote(prev => prev !== newNote ? newNote : prev);
                setHoveredTime(prev => prev !== newTime ? newTime : prev);

                if (chromagramData.frames[fi]) {
                    const newEnergy = Math.round(chromagramData.frames[fi][ni] * 100);
                    setHoveredEnergy(prev => prev !== newEnergy ? newEnergy : prev);
                }
            } else {
                setHoveredNote(null); setHoveredTime(null); setHoveredEnergy(null);
            }
            rafRef.current = null;
        });
    }, [chromagramData]);

    const handleBarMove = useCallback((e) => {
        const canvas = barRef.current;
        if (!canvas) return;

        const clientX = e.clientX;
        const rect = canvas.getBoundingClientRect();

        // Simple debounce for bar chart is usually enough, but RAF is safer
        requestAnimationFrame(() => {
            const x = (clientX - rect.left) * (canvas.width / rect.width);
            const leftPad = 40, rightPad = 15;
            const chartWidth = canvas.width - leftPad - rightPad;
            const barWidth = chartWidth / 12;
            const ni = Math.floor((x - leftPad) / barWidth);
            const newNote = ni >= 0 && ni < 12 ? ni : null;
            setHoveredNote(prev => prev !== newNote ? newNote : prev);
        });
    }, []);

    if (!file) return null;
    const keyInfo = file.keyInfo;
    const bgColor = keyInfo ? (CAMELOT_COLORS[keyInfo.camelot] || '#8b5cf6') : '#8b5cf6';
    const compatibleKeys = keyInfo ? getCompatibleKeys(keyInfo.camelot) : [];

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content analysis-modal" onClick={(e) => {
                e.stopPropagation();
                setActivePopup(null);
            }}>
                <div className="modal-header">
                    <div className="modal-title">
                        <h2>Detailed Analysis</h2>
                    </div>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>

                <div className="modal-body">
                    {keyInfo && (
                        <div className="analysis-result-card">
                            <div className="result-key">
                                <div className="result-camelot" style={{ backgroundColor: bgColor, flexDirection: 'column', gap: '0', borderRadius: '12px', width: '68px', height: '68px', minWidth: '68px' }}>
                                    <span style={{ fontSize: (keyInfo.key.length + (keyInfo.mode === 'minor' ? 1 : 0)) > 2 ? '28px' : '36px', lineHeight: '1', fontWeight: '700' }}>{keyInfo.key}{keyInfo.mode === 'minor' ? 'm' : ''}</span>
                                </div>
                                <div className="result-info" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '4px', minWidth: 0 }}>

                                    <div className="result-filename" style={{
                                        fontSize: '13px',
                                        fontWeight: '500',
                                        color: 'var(--text-secondary)',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        marginBottom: '4px',
                                        textAlign: 'left'
                                    }} title={file.name}>
                                        {file.name}
                                    </div>

                                    <div style={{ display: 'flex', flexDirection: 'row', flexWrap: 'nowrap', gap: '8px', alignItems: 'center' }}>

                                        <div
                                            className="modal-chip info"
                                            onClick={(e) => { e.stopPropagation(); setActivePopup(activePopup === 'camelot' ? null : 'camelot'); }}
                                            title=""
                                        >
                                            <span>{keyInfo.camelot}</span>
                                            <span className="modal-chip-separator">•</span>
                                            <span>{keyInfo.openKey}</span>
                                            {activePopup === 'camelot' && (
                                                <Tooltip>
                                                    <strong style={{ display: 'block', marginBottom: '8px', color: '#fff' }}>Harmonic Mixing Keys</strong>
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', color: '#a1a1aa', fontSize: '12px' }}>
                                                        <div>
                                                            <span style={{ color: '#c084fc', fontWeight: 600 }}>Camelot Code ({keyInfo.camelot})</span>: Adjacent numbers mix comfortably.
                                                        </div>
                                                        <div>
                                                            <span style={{ color: '#22d3ee', fontWeight: 600 }}>Open Key ({keyInfo.openKey})</span>: Alternative notation.
                                                        </div>
                                                    </div>
                                                </Tooltip>
                                            )}
                                        </div>

                                        <div
                                            className="modal-chip confidence"
                                            onClick={(e) => { e.stopPropagation(); setActivePopup(activePopup === 'confidence' ? null : 'confidence'); }}
                                            title=""
                                            style={{
                                                color: keyInfo.confidence > 80 ? 'var(--success)' : 'var(--text-secondary)',
                                                fontWeight: '600'
                                            }}
                                        >
                                            {keyInfo.confidence}%
                                            {activePopup === 'confidence' && (
                                                <Tooltip>
                                                    <strong style={{ display: 'block', marginBottom: '4px', color: '#fff' }}>Detection Confidence</strong>
                                                    <div style={{ color: '#a1a1aa' }}>
                                                        How certain the algorithm is about this key. &gt;80% is very reliable.
                                                    </div>
                                                </Tooltip>
                                            )}
                                        </div>

                                        {compatibleKeys.length > 0 && (
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '8px',
                                                    marginLeft: '4px',
                                                    cursor: 'pointer',
                                                    position: 'relative'
                                                }}
                                                onClick={(e) => { e.stopPropagation(); setActivePopup(activePopup === 'mix' ? null : 'mix'); }}
                                            >
                                                <span className="mix-label" style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text-secondary)' }}>Mix:</span>
                                                {compatibleKeys.filter(k => k !== keyInfo.camelot).map(k => {
                                                    const match = MUSICAL_KEYS.find(mk => mk.camelot === k);
                                                    const label = match ? `${match.key}${match.mode === 'minor' ? 'm' : ''}` : k;
                                                    const color = CAMELOT_COLORS[k] || '#6366f1';
                                                    return (
                                                        <span
                                                            key={k}
                                                            className="compatible-key"
                                                            style={{
                                                                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                                                border: `1px solid ${color}`,
                                                                color: color,
                                                                width: '32px',
                                                                minWidth: '32px',
                                                                height: '32px',
                                                                padding: 0,
                                                                textShadow: `0 0 10px ${color}60`,
                                                                fontWeight: '800',
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                borderRadius: '8px',
                                                                flex: '0 0 32px'
                                                            }}
                                                        >
                                                            <span style={{ fontSize: label.length > 2 ? '10px' : '12px' }}>{label}</span>
                                                        </span>
                                                    );
                                                })}
                                                {activePopup === 'mix' && (
                                                    <Tooltip>
                                                        <strong style={{ display: 'block', marginBottom: '4px', color: '#fff' }}>Compatible Keys</strong>
                                                        <div style={{ color: '#a1a1aa' }}>
                                                            These keys are harmonically compatible with {keyInfo.key}{keyInfo.mode === 'minor' ? 'm' : ''}. Good for mixing!
                                                        </div>
                                                    </Tooltip>
                                                )}
                                            </div>
                                        )}


                                    </div>
                                </div>
                            </div>
                        </div>
                    )}


                    <div className="analysis-section">
                        <div className="section-header">
                            <div className="header-left">
                                <h3>Chromagram Over Time</h3>
                            </div>
                            <div className="theme-icon-dropdown" style={{ position: 'relative', display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <div
                                    className="theme-trigger"
                                    onClick={(e) => { e.stopPropagation(); setActivePopup(activePopup === 'theme' ? null : 'theme'); }}
                                    title={COLOR_PALETTES[colorPalette].name}
                                >
                                    <div className="theme-swatch-icon" style={{ background: COLOR_PALETTES[colorPalette].gradient }}></div>
                                </div>
                                {activePopup === 'theme' && (
                                    <div className="theme-popup">
                                        {Object.entries(COLOR_PALETTES).map(([k, t]) => (
                                            <div
                                                key={k}
                                                className={`theme-option ${colorPalette === k ? 'active' : ''}`}
                                                onClick={() => { setColorPalette(k); setActivePopup(null); }}
                                                title={t.name}
                                            >
                                                <div className="theme-swatch-icon" style={{ background: t.gradient }}></div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div
                                    className="help-trigger"
                                    onClick={(e) => { e.stopPropagation(); setActivePopup(activePopup === 'help' ? null : 'help'); }}
                                    style={{
                                        width: '28px', height: '28px', borderRadius: '6px', background: 'rgba(255,255,255,0.1)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '14px',
                                        cursor: 'pointer', color: '#e2e8f0', border: '1px solid rgba(255,255,255,0.1)'
                                    }}
                                >
                                    ?
                                    {activePopup === 'help' && (
                                        <Tooltip>
                                            <strong style={{ display: 'block', marginBottom: '4px', color: '#fff' }}>Analysis Tip</strong>
                                            <div style={{ color: '#a1a1aa' }}>
                                                Bright bands = strong pitches. The detected key shows the most prominent notes.
                                            </div>
                                        </Tooltip>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div className="chromagram-container">
                            <canvas ref={chromaRef} width={660} height={280} className="chromagram-canvas" onMouseMove={handleChromaMove} onMouseLeave={() => { setHoveredNote(null); setHoveredTime(null); setHoveredEnergy(null); }} />
                            {hoveredNote !== null && hoveredTime !== null && (
                                <div className="chroma-tooltip">
                                    <div className="tooltip-note">{NOTE_NAMES[hoveredNote]}</div>
                                    <div className="tooltip-time">{hoveredTime.toFixed(1)}s</div>
                                    {hoveredEnergy !== null && <div className="tooltip-energy">{hoveredEnergy}% energy</div>}
                                </div>
                            )}
                        </div>
                        <div className="chromagram-legend">
                            <span>Low</span>
                            <div className="chromagram-gradient-interactive" style={{ background: palette.gradient, cursor: 'default' }} />
                            <span>High</span>
                        </div>
                    </div>

                    <div className="analysis-section">
                        <div className="section-header">
                            <h3>Pitch Class Distribution</h3>
                        </div>
                        <div className="bar-chart-container">
                            <canvas ref={barRef} width={660} height={140} className="bar-canvas" onMouseMove={handleBarMove} onMouseLeave={() => setHoveredNote(null)} />
                        </div>
                    </div>
                </div>


            </div>
        </div>
    );
}
