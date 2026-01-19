import React from 'react';
import { CAMELOT_COLORS } from '../../shared/keyMappings';
import Tooltip from './Tooltip';

export default function KeyDisplay({ keyInfo }) {
    const [showHelp, setShowHelp] = React.useState(false);
    if (!keyInfo) return null;

    const bgColor = CAMELOT_COLORS[keyInfo.camelot] || '#6366f1';
    const label = `${keyInfo.key}${keyInfo.mode === 'minor' ? 'm' : ''}`;
    const isLong = label.length > 2;

    React.useEffect(() => {
        const handleClickOutside = (event) => {
            if (showHelp) {
                setShowHelp(false);
            }
        };

        if (showHelp) {
            document.addEventListener('click', handleClickOutside);
        }

        return () => {
            document.removeEventListener('click', handleClickOutside);
        };
    }, [showHelp]);

    return (
        <div className="key-display" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
                className="modal-chip info"
                onClick={(e) => { e.stopPropagation(); setShowHelp(!showHelp); }}
                title=""
            >
                <span>{keyInfo.camelot}</span>
                <span className="modal-chip-separator">•</span>
                <span>{keyInfo.openKey}</span>

                {showHelp && (
                    <Tooltip>
                        <strong style={{ display: 'block', marginBottom: '4px', color: '#fff' }}>Harmonic Mixing Keys</strong>
                        <div style={{ marginBottom: '8px', color: '#a1a1aa' }}>
                            <span style={{ color: '#a78bfa' }}>Camelot Code ({keyInfo.camelot}):</span> Adjacent numbers mix comfortably.
                        </div>
                        <div>
                            <span style={{ color: '#22d3ee' }}>Open Key ({keyInfo.openKey}):</span> Alternative notation.
                        </div>
                    </Tooltip>
                )}
            </div>

            <div
                className="camelot-badge"
                style={{
                    backgroundColor: bgColor,
                    width: '40px',
                    height: '40px',
                    minWidth: '40px',
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: '8px',
                    flex: '0 0 40px'
                }}
                title={`${keyInfo.key} ${keyInfo.mode}`}
            >
                <span style={{ fontSize: label.length > 2 ? '14px' : '18px', fontWeight: '800', textShadow: 'none' }}>{label}</span>
            </div>
        </div>
    );
}
