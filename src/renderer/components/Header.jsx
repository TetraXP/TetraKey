import React, { useState, useEffect, useRef } from 'react';
import logoIcon from '../assets/icon.svg';

export default function Header({ onSelectFolder, onExport, onStopAnalysis, onClearQueue, fileCount, canExport, isAnalyzing, pendingCount }) {
    const [showExport, setShowExport] = useState(false);
    const exportRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(event) {
            if (exportRef.current && !exportRef.current.contains(event.target)) {
                setShowExport(false);
            }
        }

        if (showExport) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showExport]);

    return (
        <header className="header">
            <div className="header-left">
                <img src={logoIcon} className="logo" alt="TetraKey" />
                <div className="header-title-row">
                    <h1>TetraKey</h1>
                    <span className="subtitle">Musical Key Detection</span>
                </div>
            </div>

            <div className="header-actions">
                {/* Stop button - only show when analyzing */}
                {(isAnalyzing || pendingCount > 0) && (
                    <button className="btn btn-danger" onClick={onStopAnalysis} title="Stop and clear pending files">
                        ⏹ Stop
                    </button>
                )}

                {/* Clear completed - only show when has files */}
                {fileCount > 0 && !isAnalyzing && pendingCount === 0 && (
                    <button className="header-btn" onClick={onClearQueue} title="Clear all files">
                        🗑️
                    </button>
                )}

                <div className="export-menu" ref={exportRef}>
                    <button
                        className={`header-btn ${showExport ? 'active' : ''}`}
                        onClick={() => setShowExport(!showExport)}
                        disabled={!canExport}
                        title="Export Results"
                    >
                        💾
                    </button>

                    {showExport && canExport && (
                        <div className="export-dropdown">
                            <button onClick={() => { onExport('csv'); setShowExport(false); }}>
                                Export (CSV)
                            </button>
                            <button onClick={() => { onExport('json'); setShowExport(false); }}>
                                Export (JSON)
                            </button>
                        </div>
                    )}
                </div>

                <div className="window-controls">
                    <button className="btn-win" onClick={() => window.electronAPI?.minimize()} title="Minimize">
                        <svg width="10" height="1" viewBox="0 0 10 1"><path d="M0 0h10v1H0z" fill="currentColor" /></svg>
                    </button>
                    <button className="btn-win" onClick={() => window.electronAPI?.maximize()} title="Maximize">
                        <svg width="10" height="10" viewBox="0 0 10 10"><path d="M0 0h10v10H0V0zm1 1v8h8V1H1z" fill="currentColor" /></svg>
                    </button>
                    <button className="btn-win btn-close" onClick={() => window.electronAPI?.close()} title="Close">
                        <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1 0L0 1l4 4-4 4 1 1 4-4 4 4 1-1-4-4 4-4-1-1-4 4-1-1z" fill="currentColor" /></svg>
                    </button>
                </div>
            </div>
        </header>
    );
}
