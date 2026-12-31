import React from 'react';
import KeyDisplay from './KeyDisplay';

export default function FileList({ files, onShowDetails }) {
    if (files.length === 0) {
        return (
            <div className="results-empty">
                <div className="results-empty-icon"><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 19V5h7l2 3h9v11z" /></svg></div>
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
                        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M9 17V6l11-2v11M9 17a3 3 0 1 1-3-3h3m11 1a3 3 0 1 1-3-3h3" /></svg>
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
                            {file.status === 'done' && 'Complete'}
                            {file.status === 'error' && `${file.error || 'Failed'}`}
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
                                    aria-label={`View analysis for ${file.name}`}
                                    title="View detailed analysis"
                                >
                                    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h16M6 16V9m6 7V4m6 12v-5" /></svg>
                                </button>
                                <KeyDisplay keyInfo={file.keyInfo} />
                            </>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}
