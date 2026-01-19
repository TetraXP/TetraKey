import React, { useState, useCallback, useRef } from 'react';

const SUPPORTED_FORMATS = ['mp3', 'wav', 'flac', 'm4a', 'ogg', 'aiff', 'aif'];

export default function DropZone({ onFilesAdded }) {
    const [isDragOver, setIsDragOver] = useState(false);
    const inputRef = useRef(null);

    const handleDragOver = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(true);
    }, []);

    const handleDragLeave = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(false);
    }, []);

    const processFiles = useCallback(async (fileList) => {
        const files = Array.from(fileList);
        const audioFiles = [];

        for (const file of files) {
            const ext = file.name.split('.').pop().toLowerCase();
            if (!SUPPORTED_FORMATS.includes(ext)) continue;

            // Read file data immediately to prevent stale references
            try {
                const arrayBuffer = await file.arrayBuffer();
                audioFiles.push({
                    id: `${file.name}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                    name: file.name,
                    path: file.path || null,
                    fileData: new Uint8Array(arrayBuffer), // Store as Uint8Array
                    status: 'pending',
                    key: null,
                });
            } catch (err) {
                console.error('Failed to read file:', file.name, err);
            }
        }

        if (audioFiles.length > 0) {
            onFilesAdded(audioFiles);
        }
    }, [onFilesAdded]);

    const handleDrop = useCallback((e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(false);

        if (e.dataTransfer?.files?.length > 0) {
            processFiles(e.dataTransfer.files);
        }
    }, [processFiles]);

    const handleClick = () => {
        if (inputRef.current) {
            inputRef.current.click();
        }
    };

    const handleInputChange = (e) => {
        if (e.target.files?.length > 0) {
            processFiles(e.target.files);
        }
        e.target.value = '';
    };

    return (
        <div
            className={`drop-zone ${isDragOver ? 'drag-over' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={handleClick}
            role="button"
            tabIndex={0}
        >
            <input
                ref={inputRef}
                type="file"
                multiple
                accept=".mp3,.wav,.flac,.m4a,.ogg,.aiff,.aif"
                style={{ display: 'none' }}
                onChange={handleInputChange}
            />

            <div className="drop-zone-icon">♪</div>

            <h3>Drop audio files here</h3>
            <p>or click to browse</p>

            <div className="drop-zone-formats">
                {SUPPORTED_FORMATS.slice(0, 6).map(format => (
                    <span key={format} className="format-badge">{format}</span>
                ))}
            </div>
        </div>
    );
}
