import React, { useState, useCallback, useEffect } from 'react';
import Header from './components/Header';
import DropZone from './components/DropZone';
import FileList from './components/FileList';
import AnalysisModal from './components/AnalysisModal';
import ChangelogModal from './components/ChangelogModal';
import { analyzeAudioKey } from './utils/audioAnalysis';
import iconSvg from './assets/icon.svg';

export default function App() {
    useEffect(() => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, 512, 512);
            const data = canvas.toDataURL('image/png');
            if (window.electronAPI && window.electronAPI.saveIcon) {
                window.electronAPI.saveIcon(data);
                console.log('Sent icon to main process');
            }
        };
        img.src = iconSvg;
    }, []);

    const [files, setFiles] = useState([]);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [showBatchProgress, setShowBatchProgress] = useState(false);
    const [showChangelog, setShowChangelog] = useState(false);

    // Get counts for stats
    const completedCount = files.filter(f => f.status === 'done').length;
    const errorCount = files.filter(f => f.status === 'error').length;
    const pendingCount = files.filter(f => f.status === 'pending').length;

    // Add files to the queue
    const handleFilesAdded = useCallback((newFiles) => {
        setFiles(prev => [...prev, ...newFiles]);
        setShowBatchProgress(true);
    }, []);

    // Select folder for batch analysis
    const handleSelectFolder = useCallback(async () => {
        if (!window.electronAPI) {
            console.warn('Electron API not available');
            return;
        }

        const folderPath = await window.electronAPI.selectFolder();
        if (!folderPath) return;

        // Start scanning - main process will stream results
        await window.electronAPI.scanFolder(folderPath);
    }, []);

    // Listen for scan progress from main process
    useEffect(() => {
        if (!window.electronAPI) return;

        const handleScanProgress = (filesBatch) => {
            if (!filesBatch || filesBatch.length === 0) return;

            const newFiles = filesBatch.map(file => ({
                id: `${file.name}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                name: file.name,
                path: file.path,
                status: 'pending',
                key: null,
            }));

            setFiles(prev => [...prev, ...newFiles]);
            setShowBatchProgress(true);
        };

        window.electronAPI.onScanProgress(handleScanProgress);

        return () => {
            window.electronAPI.removeScanListener();
        };
    }, []);

    // Process next file in queue
    const processNextFile = useCallback(async () => {
        const pendingFiles = files.filter(f => f.status === 'pending');
        if (pendingFiles.length === 0) {
            setIsAnalyzing(false);
            return;
        }

        setIsAnalyzing(true);
        const fileToProcess = pendingFiles[0];

        // Update status to analyzing
        setFiles(prev => prev.map(f =>
            f.id === fileToProcess.id ? { ...f, status: 'analyzing', progress: 0 } : f
        ));

        try {
            let fileData;

            // Use pre-read fileData (Uint8Array from DropZone)
            if (fileToProcess.fileData) {
                fileData = fileToProcess.fileData;
            }
            // Or read from path using Electron
            else if (fileToProcess.path && window.electronAPI) {
                const buffer = await window.electronAPI.readFile(fileToProcess.path);
                if (!buffer) throw new Error('Failed to read file');
                fileData = buffer;
            } else {
                throw new Error('No file data available');
            }

            // Analyze the audio
            const result = await analyzeAudioKey(fileData, (progress) => {
                setFiles(prev => prev.map(f =>
                    f.id === fileToProcess.id ? { ...f, progress } : f
                ));
            });

            // Update with result (includes keyInfo and chromagramData)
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
        }

        // Reset analyzing state so next file can be processed or new drops accepted
        setIsAnalyzing(false);
    }, [files]);

    // Auto-process files when added - with delay for UI responsiveness
    useEffect(() => {
        const hasPending = files.some(f => f.status === 'pending');
        const hasAnalyzing = files.some(f => f.status === 'analyzing');

        if (hasPending && !hasAnalyzing) {
            // Small delay to let UI render and stay responsive
            const timer = setTimeout(() => {
                processNextFile();
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [files, processNextFile]);

    // Export results
    const handleExport = useCallback(async (format) => {
        const completedFiles = files.filter(f => f.status === 'done' && f.keyInfo);

        if (completedFiles.length === 0) return;

        let data;

        if (format === 'csv') {
            const header = 'Filename,Key,Mode,Camelot,Open Key,Confidence';
            const rows = completedFiles.map(f =>
                `"${f.name}","${f.keyInfo.key}","${f.keyInfo.mode}","${f.keyInfo.camelot}","${f.keyInfo.openKey}","${f.keyInfo.confidence || 'N/A'}"`
            );
            data = [header, ...rows].join('\n');
        } else {
            data = JSON.stringify(completedFiles.map(f => ({
                filename: f.name,
                key: f.keyInfo.key,
                mode: f.keyInfo.mode,
                camelot: f.keyInfo.camelot,
                openKey: f.keyInfo.openKey,
                confidence: f.keyInfo.confidence,
            })), null, 2);
        }

        if (window.electronAPI) {
            await window.electronAPI.saveExport(data, format);
        } else {
            // Fallback for browser
            const blob = new Blob([data], { type: format === 'csv' ? 'text/csv' : 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `tetrakey-results.${format}`;
            a.click();
            URL.revokeObjectURL(url);
        }
    }, [files]);

    // Show details modal
    const handleShowDetails = useCallback((file) => {
        setSelectedFile(file);
    }, []);

    // Stop analysis - clear all pending files
    const handleStopAnalysis = useCallback(() => {
        setFiles(prev => prev.filter(f => f.status === 'done' || f.status === 'error'));
        setIsAnalyzing(false);
    }, []);

    // Clear all files
    const handleClearQueue = useCallback(() => {
        setFiles([]);
        setSelectedFile(null);
        setShowBatchProgress(false);
    }, []);

    // Dismiss progress bar and stop if running
    const handleDismissProgress = useCallback(() => {
        if (isAnalyzing) {
            setFiles(prev => prev.filter(f => f.status === 'done' || f.status === 'error'));
            setIsAnalyzing(false);
        }
        setShowBatchProgress(false);
    }, [isAnalyzing]);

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
                <div className="footer-version" onClick={() => setShowChangelog(true)}>v1.2.2</div>
            </footer>

            {/* Analysis Modal */}
            {selectedFile && (
                <AnalysisModal
                    file={selectedFile}
                    chromagramData={selectedFile.chromagramData}
                    onClose={() => setSelectedFile(null)}
                />
            )}

            {/* Changelog Modal */}
            {showChangelog && (
                <ChangelogModal onClose={() => setShowChangelog(false)} />
            )}
        </div>
    );
}
