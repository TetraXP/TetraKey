import React, { useState, useCallback, useEffect } from 'react';
import Header from './components/Header';
import DropZone from './components/DropZone';
import FileList from './components/FileList';
import AnalysisModal from './components/AnalysisModal';
import ChangelogModal from './components/ChangelogModal';
import { analyzeAudioKey } from './utils/audioAnalysis';
import { formatResults } from './utils/formatResults.mjs';

export default function App() {
    const [files, setFiles] = useState([]);
    const [decoderBusy, setDecoderBusy] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [showBatchProgress, setShowBatchProgress] = useState(false);
    const [showChangelog, setShowChangelog] = useState(false);

    const completedCount = files.filter(f => f.status === 'done').length;
    const errorCount = files.filter(f => f.status === 'error').length;
    const isAnalyzing = files.some(f => f.status === 'analyzing');
    const pendingCount = files.filter(f => f.status === 'pending').length;

    const handleFilesAdded = useCallback((newFiles) => {
        setFiles(prev => [...prev, ...newFiles]);
        setShowBatchProgress(true);
    }, []);

    const handleSelectFolder = useCallback(async () => {
        if (!window.electronAPI) {
            console.warn('Electron API not available');
            return;
        }

        try {
            const folderPath = await window.electronAPI.selectFolder();
            if (folderPath) await window.electronAPI.scanFolder(folderPath);
        } catch (error) {
            console.error('Folder scan failed:', error);
        }
    }, []);

    useEffect(() => {
        if (!window.electronAPI) return;

        return window.electronAPI.onScanProgress(batch => {
            handleFilesAdded(batch.map(file => ({
                ...file,
                id: crypto.randomUUID(),
                status: 'pending',
            })));
        });
    }, [handleFilesAdded]);

    const processNextFile = useCallback(async () => {
        const fileToProcess = files.find(f => f.status === 'pending');
        if (!fileToProcess) return;

        // Stop removes rows immediately, but the shared decoder must finish before the next file.
        setDecoderBusy(true);
        setFiles(prev => prev.map(f =>
            f.id === fileToProcess.id ? { ...f, status: 'analyzing', progress: 0 } : f
        ));

        try {
            const fileData = fileToProcess.fileData ?? await window.electronAPI.readFile(fileToProcess.path);
            const result = await analyzeAudioKey(fileData, (progress) => {
                setFiles(prev => prev.map(f =>
                    f.id === fileToProcess.id ? { ...f, progress } : f
                ));
            });

            setFiles(prev => prev.map(f =>
                f.id === fileToProcess.id ? {
                    ...f,
                    status: 'done',
                    keyInfo: result.keyInfo,
                    chromagramData: result.chromagramData,
                    progress: 100
                } : f
            ));
        } catch (error) {
            console.error('Analysis failed:', error);
            setFiles(prev => prev.map(f =>
                f.id === fileToProcess.id ? { ...f, status: 'error', error: error.message } : f
            ));
        } finally {
            setDecoderBusy(false);
        }
    }, [files]);

    useEffect(() => {
        if (!pendingCount || decoderBusy) return;
        const timer = setTimeout(processNextFile, 100);
        return () => clearTimeout(timer);
    }, [pendingCount, decoderBusy, processNextFile]);

    const handleExport = useCallback(async (format) => {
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
    }, [files]);

    const handleShowDetails = useCallback((file) => {
        setSelectedFile(file);
    }, []);

    const handleStopAnalysis = useCallback(() => {
        setFiles(prev => prev.filter(f => f.status === 'done' || f.status === 'error'));
    }, []);

    const handleClearQueue = useCallback(() => {
        setFiles([]);
        setSelectedFile(null);
        setShowBatchProgress(false);
    }, []);

    const handleDismissProgress = useCallback(() => {
        if (isAnalyzing) handleStopAnalysis();
        setShowBatchProgress(false);
    }, [isAnalyzing, handleStopAnalysis]);

    return (
        <div className="app">
            <Header
                onSelectFolder={handleSelectFolder}
                onExport={handleExport}
                onStopAnalysis={handleStopAnalysis}
                onClearQueue={handleClearQueue}
                fileCount={files.length}
                canExport={completedCount > 0}
                isAnalyzing={isAnalyzing}
                pendingCount={pendingCount}
            />

            <main className="main-content">
                <DropZone
                    onFilesAdded={handleFilesAdded}
                />

                <div className="results-panel">
                    <div className="results-header">
                        <h2>
                            Results
                            {files.length > 0 && (
                                <span className="results-count">{files.length}</span>
                            )}
                        </h2>
                    </div>

                    {files.length > 0 && (
                        <div className={`batch-progress-container ${showBatchProgress ? 'visible' : ''}`}>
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
                                        onClick={handleDismissProgress}
                                        title="Hide progress"
                                    >
                                        ✕
                                    </button>
                                </div>
                                <div className="progress-bar">
                                    <div
                                        className="progress-bar-fill"
                                        style={{ width: `${files.length ? ((completedCount + errorCount) / files.length) * 100 : 0}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    <FileList files={files} onShowDetails={handleShowDetails} />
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
                <div className="footer-version" onClick={() => setShowChangelog(true)}>v1.2.4</div>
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
