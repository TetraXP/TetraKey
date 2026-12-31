import React, { useId, useLayoutEffect, useRef } from 'react';

export default function Modal({ title, className, children, onClose }) {
    const dialog = useRef(null);
    const titleId = useId();

    useLayoutEffect(() => {
        const element = dialog.current;
        element.showModal();
        return () => element.close();
    }, []);

    return (
        <dialog
            ref={dialog}
            className={`modal-content ${className}`}
            aria-labelledby={titleId}
            closedby="any"
            onClose={event => {
                if (!event.currentTarget.open) onClose();
            }}
        >
            <div className="modal-header">
                <h2 id={titleId}>{title}</h2>
                <button className="modal-close" aria-label={`Close ${title}`} onClick={() => dialog.current.close()}>×</button>
            </div>
            <div className="modal-body">{children}</div>
        </dialog>
    );
}
