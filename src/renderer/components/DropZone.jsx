import React, { useRef, useState } from 'react';
import { formats } from '../utils/queue.mjs';

export default function DropZone({ onFilesAdded }) {
    const [isDragOver, setIsDragOver] = useState(false);
    const input = useRef(null);

    return (
        <div
            className={`drop-zone ${isDragOver ? 'drag-over' : ''}`}
            onDragOver={() => setIsDragOver(true)}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={event => {
                setIsDragOver(false);
                onFilesAdded(event.dataTransfer.files);
            }}
            onClick={() => input.current.click()}
            onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    input.current.click();
                }
            }}
            role="button"
            tabIndex={0}
        >
            <input
                ref={input}
                type="file"
                multiple
                accept={formats.map(format => '.' + format).join(',')}
                hidden
                onChange={event => {
                    onFilesAdded(event.target.files);
                    event.target.value = '';
                }}
            />
            <div className="drop-zone-icon">♪</div>
            <span className="drop-title">Drop audio files here</span>
            <p>or click to browse</p>
            <div className="drop-zone-formats">
                {formats.map(format => (
                    <span key={format} className="format-badge">{format}</span>
                ))}
            </div>
        </div>
    );
}
