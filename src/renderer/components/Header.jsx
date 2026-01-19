import React, { useState } from 'react';

export default function Header({ onSelectFolder, onExport, onStopAnalysis, onClearQueue, fileCount, canExport, isAnalyzing, pendingCount }) {
    const [showExport, setShowExport] = useState(false);

    return (
        <header className="header">
            <div className="header-left">
                <div className="logo">TK</div>
                <div className="header-title">
                    <h1>TetraKey</h1>
                    <p>Musical Key Detection</p>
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
                    <button className="btn btn-icon" onClick={onClearQueue} title="Clear all files">
                        🗑️
                    </button>
                )}

                <button className="btn btn-secondary" onClick={onSelectFolder}>
                    📁 Select Folder
                </button>

                <div className="export-menu">
                    <button
                        className="btn btn-primary"
                        onClick={() => setShowExport(!showExport)}
                        disabled={!canExport}
                    >
                        💾 Export
                    </button>

                    {showExport && canExport && (
                        <div className="export-dropdown">
                            <button onClick={() => { onExport('csv'); setShowExport(false); }}>
                                Export as CSV
                            </button>
                            <button onClick={() => { onExport('json'); setShowExport(false); }}>
                                Export as JSON
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}
