import React from 'react';
import { CAMELOT_COLORS } from '../../shared/keyMappings';

export default function KeyDisplay({ keyInfo }) {
    if (!keyInfo) return null;

    const bgColor = CAMELOT_COLORS[keyInfo.camelot] || '#6366f1';

    return (
        <div className="key-display">
            <div className="key-info">
                <div className="key-name">{keyInfo.display}</div>
                <div className="key-notation">Open Key: {keyInfo.openKey}</div>
            </div>
            <div
                className="camelot-badge"
                style={{ backgroundColor: bgColor }}
                title={`Camelot: ${keyInfo.camelot}`}
            >
                {keyInfo.camelot}
            </div>
        </div>
    );
}
