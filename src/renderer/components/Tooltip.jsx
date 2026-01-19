import React from 'react';

const Tooltip = ({ children }) => (
    <div style={{
        position: 'absolute',
        top: 'calc(100% + 12px)',
        left: '50%',
        transform: 'translateX(-50%)',
        backgroundColor: '#2d3748',
        padding: '12px',
        borderRadius: '8px',
        fontSize: '12px',
        width: '240px',
        boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
        zIndex: 100,
        border: '1px solid #4a5568',
        textAlign: 'left',
        lineHeight: '1.5',
        cursor: 'default',
        whiteSpace: 'normal',
        pointerEvents: 'auto',
        userSelect: 'text'
    }}
        onClick={(e) => e.stopPropagation()}
    >
        {children}
        <div style={{
            width: '10px',
            height: '10px',
            background: '#2d3748',
            position: 'absolute',
            top: '-6px',
            left: '50%',
            transform: 'translateX(-50%) rotate(45deg)',
            borderTop: '1px solid #4a5568',
            borderLeft: '1px solid #4a5568'
        }}></div>
    </div>
);

export default Tooltip;
