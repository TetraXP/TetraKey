import React from 'react';
import { CAMELOT_COLORS, getCompatibleKeys, MUSICAL_KEYS } from '../../shared/keyMappings.mjs';
import Tooltip from './Tooltip';

function shortName({ key, mode }) {
    return key + (mode === 'minor' ? 'm' : '');
}

function Notation({ info }) {
    const label = <>{info.camelot} <span aria-hidden="true">•</span> {info.openKey}</>;
    return (
        <Tooltip className="modal-chip info" title={`Harmonic mixing keys, ${info.camelot} and ${info.openKey}`} label={label}>
            Camelot and Open Key label the same key on two mixing wheels.
            Adjacent numbers with the same letter share most of their notes.
        </Tooltip>
    );
}

function MixKeys({ info }) {
    const matches = getCompatibleKeys(info.camelot)
        .filter(code => code !== info.camelot)
        .map(code => MUSICAL_KEYS.find(key => key.camelot === code));
    if (!matches.length) return null;
    const label = (
        <>
            Mix
            {matches.map(key => (
                <span className="compatible-key" key={key.camelot} style={{ '--key-color': CAMELOT_COLORS[key.camelot] }}>
                    {shortName(key)}
                </span>
            ))}
        </>
    );
    return (
        <Tooltip className="mix-keys" title={`Compatible keys for ${shortName(info)}`} label={label}>
            {matches.map(shortName).join(', ')} are the two neighboring keys and the relative {info.mode === 'major' ? 'minor' : 'major'}.
        </Tooltip>
    );
}

export default function KeyDisplay({ keyInfo, filename }) {
    const label = shortName(keyInfo);
    const badge = (
        <span
            className={filename ? 'result-camelot' : 'camelot-badge'}
            style={{ '--key-color': CAMELOT_COLORS[keyInfo.camelot] }}
            title={keyInfo.display}
        >
            {label}
        </span>
    );

    if (!filename) {
        return <div className="key-display"><Notation info={keyInfo} />{badge}</div>;
    }

    return (
        <div className="analysis-result-card">
            {badge}
            <div className="result-info">
                <div className="result-filename" title={filename}>{filename}</div>
                <div className="result-controls">
                    <Notation info={keyInfo} />
                    <Tooltip
                        className={`modal-chip confidence${keyInfo.confidence > 80 ? ' high' : ''}`}
                        title={`Key profile match, ${keyInfo.confidence}%`}
                        label={`${keyInfo.confidence}%`}
                    >
                        The score scales the closest key correlation to 0–100. A sparse intro or a key change can skew the result.
                    </Tooltip>
                    <MixKeys info={keyInfo} />
                </div>
            </div>
        </div>
    );
}
