import React, { useRef, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const Tooltip = ({ children }) => {
    const anchorRef = useRef(null);
    const [style, setStyle] = useState(null);
    const [arrowStyle, setArrowStyle] = useState({});

    useLayoutEffect(() => {
        if (!anchorRef.current) return;

        const updatePosition = () => {
            const anchor = anchorRef.current.parentElement;
            if (!anchor) return;

            const rect = anchor.getBoundingClientRect();
            const viewportHeight = window.innerHeight;

            // Positioning logic
            // Default to bottom unless near edge
            let isTop = false;
            if (rect.bottom > viewportHeight - 180) {
                isTop = true;
            }

            // Calculate Style
            const css = {
                position: 'fixed',
                left: rect.left + rect.width / 2, // Center horizontally
                zIndex: 99999, // Max z-index
                backgroundColor: '#2d3748',
                padding: '12px',
                borderRadius: '8px',
                fontSize: '12px',
                width: '240px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
                border: '1px solid #4a5568',
                textAlign: 'left',
                lineHeight: '1.5',
                cursor: 'default',
                whiteSpace: 'normal',
                pointerEvents: 'auto',
                userSelect: 'text',
                color: '#e2e8f0',
            };

            if (isTop) {
                css.top = rect.top - 12;
                css.transform = 'translate(-50%, -100%)';
            } else {
                css.top = rect.bottom + 12;
                css.transform = 'translate(-50%, 0)';
            }

            setStyle(css);

            // Arrow Style
            setArrowStyle(isTop ? {
                bottom: '-5px',
                top: 'auto',
                borderTop: 'none',
                borderBottom: '1px solid #4a5568',
                borderLeft: 'none',
                borderRight: '1px solid #4a5568',
                backgroundColor: '#2d3748'
            } : {
                top: '-5px',
                borderTop: '1px solid #4a5568',
                borderLeft: '1px solid #4a5568',
                backgroundColor: '#2d3748'
            });
        };

        updatePosition();
        window.addEventListener('resize', updatePosition);
        window.addEventListener('scroll', updatePosition, true);

        return () => {
            window.removeEventListener('resize', updatePosition);
            window.removeEventListener('scroll', updatePosition, true);
        };
    }, []);

    const content = (
        <div style={style} onClick={(e) => e.stopPropagation()}>
            {children}
            <div style={{
                width: '10px',
                height: '10px',
                position: 'absolute',
                left: '50%',
                marginLeft: '-5px',
                transform: 'rotate(45deg)',
                ...arrowStyle
            }} />
        </div>
    );

    return (
        <>
            <span ref={anchorRef} style={{ display: 'none' }} />
            {style && createPortal(content, document.body)}
        </>
    );
};

export default Tooltip;
