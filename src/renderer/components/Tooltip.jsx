import React, { useId } from 'react';

export default function Tooltip({ label, children, className, title, iconOnly = false }) {
    const id = useId();
    return (
        <>
            <button type="button" className={className} popovertarget={id} aria-label={iconOnly ? title : undefined}>
                {label}
            </button>
            <div id={id} popover="auto" className="key-tip">
                <strong>{title}</strong>
                {children}
            </div>
        </>
    );
}
