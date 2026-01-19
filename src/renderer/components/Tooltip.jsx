import React, { useRef, useLayoutEffect, useState } from 'react';

const Tooltip = ({ children }) => {
    const tooltipRef = useRef(null);
    const [position, setPosition] = useState('bottom');

    useLayoutEffect(() => {
        if (tooltipRef.current) {
            const rect = tooltipRef.current.getBoundingClientRect();
            const viewportHeight = window.innerHeight;

            // If dragging below the viewport, flip to top
            if (rect.bottom > viewportHeight - 10) {
                setPosition('top');
            }
        }
    }, []);

    const isTop = position === 'top';

    // Arrow styles based on position
    const arrowStyle = isTop
        ? {
            bottom: '-5px',
            top: 'auto',
            borderTop: 'none',
            borderBottom: '1px solid #4a5568',
            borderLeft: 'none',
            borderRight: '1px solid #4a5568',
            backgroundColor: '#2d3748'
        }
        : {
            top: '-5px',
            borderTop: '1px solid #4a5568',
            borderLeft: '1px solid #4a5568',
            backgroundColor: '#2d3748'
        };

    // Wrapper offset based on position
    const wrapperStyle = isTop
        ? { bottom: 'calc(100% + 10px)', top: 'auto', transform: 'translateX(-50%)' }
        : { top: 'calc(100% + 10px)', transform: 'translateX(-50%)' };

    return (
        <div
            ref={tooltipRef}
            style={{
                position: 'absolute',
                left: '50%',
                backgroundColor: '#2d3748',
                padding: '12px',
                borderRadius: '8px',
                fontSize: '12px',
                width: '240px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
                zIndex: 9999,
                border: '1px solid #4a5568',
                textAlign: 'left',
                lineHeight: '1.5',
                cursor: 'default',
                whiteSpace: 'normal',
                pointerEvents: 'auto',
                userSelect: 'text',
                color: '#e2e8f0',
                ...wrapperStyle
            }}
            onClick={(e) => e.stopPropagation()}
        >
            {children}
            <div style={{
                width: '10px',
                height: '10px',
                position: 'absolute',
                left: '50%',
                marginLeft: '-5px',
                transform: 'rotate(45deg)',
                ...arrowStyle
            }}></div>
        </div>
    );
};

export default Tooltip;
