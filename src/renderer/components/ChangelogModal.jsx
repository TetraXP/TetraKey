import React from 'react';
import Modal from './Modal';
import changelog from '../../../CHANGELOG.md?raw';

const sections = changelog.split(/^## /m).slice(1).map(section => {
    const [heading, ...changes] = section.trim().split(/\r?\n- /);
    return { heading: heading.trim(), changes };
});

export default function ChangelogModal({ onClose }) {
    return (
        <Modal className="changelog-modal" title="Patch Notes" onClose={onClose}>
            {sections.map(({ heading, changes }) => (
                <section className="changelog-section" key={heading}>
                    <h3>{heading}</h3>
                    <ul>{changes.map(change => <li key={change}>{change}</li>)}</ul>
                </section>
            ))}
        </Modal>
    );
}
