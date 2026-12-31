import React, { useEffect, useRef, useState } from 'react';
import KeyDisplay from './KeyDisplay';
import Modal from './Modal';
import Tooltip from './Tooltip';
import { NOTE_NAMES } from '../utils/keyProfiles.mjs';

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
        getColor: (v) => {
            const i = Math.pow(v, 0.6);
            if (i < 0.2) return `rgb(${Math.floor(i * 80)}, 0, ${Math.floor(i * 150 + 20)})`;
            if (i < 0.5) return `rgb(${Math.floor(50 + (i - 0.2) * 400)}, ${Math.floor(20 + (i - 0.2) * 100)}, ${Math.floor(80 + (i - 0.2) * 100)})`;
            if (i < 0.8) return `rgb(${Math.floor(170 + (i - 0.5) * 200)}, ${Math.floor(50 + (i - 0.5) * 350)}, ${Math.floor(110 - (i - 0.5) * 100)})`;
            return `rgb(255, ${Math.floor(155 + (i - 0.8) * 500)}, ${Math.floor(80 + (i - 0.8) * 800)})`;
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
    const paletteId = React.useId();

    const palette = COLOR_PALETTES[colorPalette];
    const leftPad = 40, bottomPad = 30, topPad = 10, rightPad = 15;

    useEffect(() => {
        if (!chromaRef.current || !chromagramData?.frames) return;
        const canvas = chromaRef.current;
        const ctx = canvas.getContext('2d');
        const { width, height } = canvas;
        const { frames, frameSeconds } = chromagramData;
        if (!frames.length) return;
        const span = frames.length * frameSeconds;

        ctx.fillStyle = '#0a0a0f';
        ctx.fillRect(0, 0, width, height);

        const cw = width - leftPad - rightPad, ch = height - bottomPad - topPad;
        const fw = cw / frames.length, rh = ch / 12;

        frames.forEach((frame, x) => {
            frame.forEach((v, p) => {
                const hl = hoveredNote === p;
                ctx.fillStyle = palette.getColor(v, hl);
                ctx.fillRect(leftPad + x * fw, topPad + (11 - p) * rh, Math.ceil(fw) + 1, Math.ceil(rh));
            });
        });

        ctx.strokeStyle = 'rgba(139, 92, 246, 0.12)';
        for (let i = 0; i <= 12; i++) {
            ctx.beginPath();
            ctx.moveTo(leftPad, topPad + i * rh);
            ctx.lineTo(width - rightPad, topPad + i * rh);
            ctx.stroke();
        }

        if (hoveredNote !== null) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.lineWidth = 2;
            ctx.strokeRect(leftPad, topPad + (11 - hoveredNote) * rh, cw, rh);
        }

        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        NOTE_NAMES.forEach((n, i) => {
            ctx.fillStyle = hoveredNote === i ? '#fff' : '#a1a1aa';
            ctx.font = hoveredNote === i ? 'bold 12px "Inter Variable", sans-serif' : '11px "Inter Variable", sans-serif';
            ctx.fillText(n, leftPad - 8, topPad + (11 - i) * rh + rh / 2);
        });

        ctx.fillStyle = '#71717a';
        ctx.font = '10px "Inter Variable", sans-serif';
        ctx.textAlign = 'center';
        for (let i = 0; i <= 6; i++) ctx.fillText(`${(span * i / 6).toFixed(2)}s`, leftPad + (cw / 6) * i, height - bottomPad + 10);

        if (hoveredTime !== null) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(leftPad + (hoveredTime / span) * cw, topPad);
            ctx.lineTo(leftPad + (hoveredTime / span) * cw, height - bottomPad);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    }, [chromagramData, hoveredNote, hoveredTime, colorPalette, palette]);

    useEffect(() => {
        if (!barRef.current || !chromagramData?.chromagram) return;
        const canvas = barRef.current;
        const ctx = canvas.getContext('2d');
        const { width, height } = canvas;
        const { chromagram } = chromagramData;

        ctx.fillStyle = '#0a0a0f';
        ctx.fillRect(0, 0, width, height);

        const topPad = 25, bottomPad = 35;
        const chartWidth = width - leftPad - rightPad;
        const chartHeight = height - topPad - bottomPad;
        const barWidth = chartWidth / 12;

        ctx.strokeStyle = 'rgba(139, 92, 246, 0.12)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const y = topPad + (chartHeight / 4) * i;
            ctx.beginPath();
            ctx.moveTo(leftPad, y);
            ctx.lineTo(width - rightPad, y);
            ctx.stroke();
        }

        chromagram.forEach((v, i) => {
            const barHeight = v * chartHeight;
            const x = leftPad + i * barWidth;
            const y = topPad + chartHeight - barHeight;
            const isHovered = hoveredNote === i;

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

            ctx.fillStyle = isHovered ? '#ffffff' : '#a1a1aa';
            ctx.font = isHovered ? 'bold 11px "Inter Variable", sans-serif' : '11px "Inter Variable", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(NOTE_NAMES[i], x + barWidth / 2, height - bottomPad + 8);

            if (isHovered && barHeight > 15) {
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 11px "Inter Variable", sans-serif';
                ctx.textBaseline = 'bottom';
                ctx.fillText(`${Math.round(v * 100)}%`, x + barWidth / 2, y - 5);
            }
        });

        ctx.fillStyle = '#71717a';
        ctx.font = '10px "Inter Variable", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let i = 0; i <= 4; i++) {
            const pct = 100 - i * 25;
            const y = topPad + (chartHeight / 4) * i;
            ctx.fillText(`${pct}%`, leftPad - 8, y);
        }
    }, [chromagramData, hoveredNote]);

    function clearHover() {
        setHoveredNote(null);
        setHoveredTime(null);
        setHoveredEnergy(null);
    }

    function handleChromaMove(event) {
        const canvas = event.currentTarget;
        const rect = canvas.getBoundingClientRect();
        const x = (event.clientX - rect.left) * canvas.width / rect.width - leftPad;
        const y = (event.clientY - rect.top) * canvas.height / rect.height - topPad;
        const width = canvas.width - leftPad - rightPad;
        const height = canvas.height - topPad - bottomPad;
        if (x < 0 || x >= width || y < 0 || y >= height) return clearHover();

        const { frames, frameSeconds } = chromagramData;
        const frame = Math.floor(x / width * frames.length);
        const note = 11 - Math.floor(y / height * 12);
        setHoveredNote(note);
        setHoveredTime(frame * frameSeconds);
        setHoveredEnergy(Math.round(frames[frame][note] * 100));
    }

    function handleBarMove(event) {
        const canvas = event.currentTarget;
        const rect = canvas.getBoundingClientRect();
        const x = (event.clientX - rect.left) * canvas.width / rect.width - leftPad;
        const note = Math.floor(x / (canvas.width - leftPad - rightPad) * 12);
        setHoveredNote(note >= 0 && note < 12 ? note : null);
    }

    return (
        <Modal title="Detailed Analysis" className="analysis-modal" onClose={onClose}>
            <KeyDisplay keyInfo={file.keyInfo} filename={file.name} />
            <div className="analysis-section">
                <div className="section-header">
                    <h3>Chromagram Over Time</h3>
                    <div className="theme-icon-dropdown">
                        <button className="theme-trigger" popovertarget={paletteId} aria-label="Choose color palette" title={palette.name}>
                            <span className="theme-swatch-icon" style={{ background: palette.gradient }} />
                        </button>
                        <div id={paletteId} popover="auto" className="theme-popup">
                            {Object.entries(COLOR_PALETTES).map(([key, theme]) => (
                                <button
                                    key={key}
                                    className="theme-option"
                                    aria-pressed={colorPalette === key}
                                    aria-label={theme.name}
                                    title={theme.name}
                                    popovertarget={paletteId}
                                    popovertargetaction="hide"
                                    onClick={() => setColorPalette(key)}
                                >
                                    <span className="theme-swatch-icon" style={{ background: theme.gradient }} />
                                </button>
                            ))}
                        </div>
                        <Tooltip className="help-trigger" iconOnly title="Reading the chromagram" label="?">
                            Each column shows one frame. The brightest pitch class in that frame sets the scale for the other eleven.
                        </Tooltip>
                    </div>
                </div>
                <div className="chromagram-container">
                    <canvas ref={chromaRef} width={660} height={280} className="chromagram-canvas" onMouseMove={handleChromaMove} onMouseLeave={clearHover} />
                    {hoveredNote !== null && hoveredTime !== null && (
                        <div className="chroma-tooltip">
                            <div className="tooltip-note">{NOTE_NAMES[hoveredNote]}</div>
                            <div className="tooltip-time">{hoveredTime.toFixed(2)}s</div>
                            {hoveredEnergy !== null && <div className="tooltip-energy">{hoveredEnergy}% of frame peak</div>}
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
                    <canvas ref={barRef} width={660} height={140} className="bar-canvas" onMouseMove={handleBarMove} onMouseLeave={clearHover} />
                </div>
            </div>
        </Modal>
    );
}
