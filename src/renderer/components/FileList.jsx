import React from 'react';
import KeyDisplay from './KeyDisplay';

export default function FileList({ files, onShowDetails }) {
    if (files.length === 0) {
        return (
            <div className="results-empty">
                <div className="results-empty-icon">📂</div>
                <p>No files analyzed yet</p>
                <p>Drop files or select a folder to begin</p>
            </div>
        );
    }

    return (
        <div className="results-list">
            {files.map((file) => (
                <div
                    key={file.id}
                    className={`file-item ${file.status === 'analyzing' ? 'analyzing' : ''}`}
                >
                    <div className="file-icon">
                        {file.status === 'analyzing' ? '⏳' : '🎵'}
                    </div>

                    <div className="file-info">
                        <div className="file-name" title={file.name}>{file.name}</div>
                        <div className={`file-status ${file.status}`}>
                            {file.status === 'pending' && 'Waiting...'}
                            {file.status === 'analyzing' && (
                                <>
                                    <span className="spinner"></span>
                                    Analyzing...
                                </>
                            )}
                            {file.status === 'done' && '✓ Complete'}
                            {file.status === 'error' && `✗ ${file.error || 'Failed'}`}
                        </div>

                        {file.status === 'analyzing' && (
                            <div className="progress-bar">
                                <div
                                    className="progress-bar-fill"
                                    style={{ width: `${file.progress || 0}%` }}
                                />
                            </div>
                        )}
                    </div>

                    <div className="file-actions">
                        {file.status === 'done' && file.keyInfo && (
                            <>
                                <button
                                    className="btn-details modal-chip"
                                    onClick={() => onShowDetails(file)}
                                    title="View detailed analysis"
                                >
                                    📊
                                </button>
                                <KeyDisplay keyInfo={file.keyInfo} />
                            </>
                        )}
                    </div>
                </div>
            ))
            }
        </div >
    );
}
