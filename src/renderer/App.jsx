import React, { useState, useRef } from 'react';
import { version } from '../../package.json';
import { createAnalysisQueue } from './utils/queue.mjs';
import Header from './components/Header';
import DropZone from './components/DropZone';
import FileList from './components/FileList';
import AnalysisModal from './components/AnalysisModal';
import ChangelogModal from './components/ChangelogModal';
import { analyzeAudioKey } from './utils/audioAnalysis';
import { formatResults } from './utils/formatResults.mjs';

export default function App() {
    const [files, setFiles] = useState([]);
    const [queue] = useState(() => createAnalysisQueue(analyzeAudioKey, setFiles));
    const folder = useRef(null);
    const [selectedFile, setSelectedFile] = useState(null);
    const [showBatchProgress, setShowBatchProgress] = useState(false);
    const [showChangelog, setShowChangelog] = useState(false);

    const completedCount = files.filter(f => f.status === 'done').length;
    const errorCount = files.filter(f => f.status === 'error').length;
    const active = completedCount + errorCount < files.length;

    function addFiles(files) {
        if (queue.add(files)) setShowBatchProgress(true);
    }

    async function handleExport(format) {
        const data = formatResults(files, format);
        if (!data) return;

        if (window.electronAPI) {
            await window.electronAPI.saveExport(data, format);
        } else {
            const blob = new Blob([data], { type: format === 'csv' ? 'text/csv' : 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `tetrakey-results.${format}`;
            a.click();
            URL.revokeObjectURL(url);
        }
    }

    function clearQueue() {
        queue.clear();
        setSelectedFile(null);
        setShowBatchProgress(false);
    }

    return (
        <div className="app">
            <input
                ref={folder}
                type="file"
                webkitdirectory=""
                hidden
                onChange={event => {
                    addFiles(event.target.files);
                    event.target.value = '';
                }}
            />
            <Header
                onSelectFolder={() => folder.current.click()}
                onExport={handleExport}
                onStopAnalysis={queue.stop}
                onClearQueue={clearQueue}
                fileCount={files.length}
                canExport={completedCount > 0}
                active={active}
            />

            <main className="main-content">
                <DropZone onFilesAdded={addFiles} />

                <div className="results-panel">
                    <div className="results-header">
                        <h2>
                            Results
                            {files.length > 0 && (
                                <span className="results-count">{files.length}</span>
                            )}
                        </h2>
                    </div>

                    {files.length > 0 && showBatchProgress && (
                        <div className="batch-progress-container">
                            <div className="batch-progress">
                                <div className="batch-progress-header">
                                    <div className="batch-info">
                                        <span className="batch-progress-text">Batch Analysis</span>
                                        <span className="batch-separator">•</span>
                                        <span className="batch-progress-count">
                                            {completedCount + errorCount} / {files.length}
                                        </span>
                                    </div>
                                    <button
                                        className="progress-close-btn"
                                        onClick={() => setShowBatchProgress(false)}
                                        aria-label="Hide progress"
                                        title="Hide progress"
                                    >
                                        ×
                                    </button>
                                </div>
                                <div className="progress-bar">
                                    <div
                                        className="progress-bar-fill"
                                        style={{ width: `${((completedCount + errorCount) / files.length) * 100}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    <FileList files={files} onShowDetails={setSelectedFile} />
                </div>
            </main>

            <footer className="footer">
                <div className="footer-stats">
                    <div className="footer-stat">
                        <span>Total:</span>
                        <span className="footer-stat-value">{files.length}</span>
                    </div>
                    <div className="footer-stat">
                        <span>Analyzed:</span>
                        <span className="footer-stat-value">{completedCount}</span>
                    </div>
                    {errorCount > 0 && (
                        <div className="footer-stat">
                            <span>Errors:</span>
                            <span className="footer-stat-value" style={{ color: 'var(--error)' }}>{errorCount}</span>
                        </div>
                    )}
                </div>
                <button className="footer-version" onClick={() => setShowChangelog(true)}>v{version}</button>
            </footer>

            {selectedFile && (
                <AnalysisModal
                    file={selectedFile}
                    chromagramData={selectedFile.chromagramData}
                    onClose={() => setSelectedFile(null)}
                />
            )}

            {showChangelog && (
                <ChangelogModal onClose={() => setShowChangelog(false)} />
            )}
        </div>
    );
}
