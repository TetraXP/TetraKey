import React from 'react';
import changelog from '../../../CHANGELOG.md?raw';

const sections = changelog.split(/^## /m).slice(1).map(section => {
    const [heading, ...changes] = section.trim().split(/\r?\n- /);
    return { heading: heading.trim(), changes };
});

export default function ChangelogModal({ onClose }) {
    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content changelog-modal" onClick={event => event.stopPropagation()}>
                <div className="modal-header">
                    <h2>Patch Notes</h2>
                    <button className="modal-close" aria-label="Close patch notes" onClick={onClose}>×</button>
                </div>
                <div className="modal-body changelog-body">
                    {sections.map(({ heading, changes }) => (
                        <section className="changelog-section" key={heading}>
                            <h3>{heading}</h3>
                            <ul>{changes.map(change => <li key={change}>{change}</li>)}</ul>
                        </section>
                    ))}
                </div>
            </div>
        </div>
    );
}
