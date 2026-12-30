import React from 'react';

export default function ChangelogModal({ onClose }) {
    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content changelog-modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <div className="modal-title">
                        <h2>Patch Notes</h2>
                    </div>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>
                <div className="modal-body changelog-body">
                    <h3>v1.2.4</h3>
                    <div className="changelog-section">
                        <h4>Maintenance</h4>
                        <ul>
                            <li>Removed unused assets, debug logging and dead code. Fixed React dependency warnings.</li>
                        </ul>
                    </div>
                    <hr className="divider" />
                    <h3>v1.2.3</h3>
                    <div className="changelog-section">
                        <h4>Header</h4>
                        <ul>
                            <li>Adjusted logo spacing and removed duplicate help controls.</li>
                        </ul>
                    </div>
                    <hr className="divider" />
                    <h3>v1.2.2</h3>
                    <div className="changelog-section">
                        <h4>Chromagram</h4>
                        <ul>
                            <li>Added the Magma palette and an analysis tip. Simplified the legend and fixed clipped tooltips.</li>
                        </ul>
                    </div>
                    <hr className="divider" />
                    <h3>v1.2.1</h3>
                    <div className="changelog-section">
                        <h4>Modal scrolling</h4>
                        <ul>
                            <li>Changed how the analysis panel renders during scrolling. Tooltips now flip at window edges.</li>
                            <li>Updated the Tk icon and the close buttons.</li>
                        </ul>
                    </div>
                    <hr className="divider" />
                    <h3>v1.2.0</h3>
                    <div className="changelog-section">
                        <h4>Analysis and export</h4>
                        <ul>
                            <li>Moved the filename into the analysis panel and grouped the key, confidence and mix controls. Adjusted the compatible key labels, color swatches and chart corners.</li>
                            <li>Fixed tooltip stacking across file rows. Tooltip text can be copied. Clicking outside dismisses the tooltip or export menu.</li>
                        </ul>
                    </div>
                    <hr className="divider" />
                    <h3>v1.1.0</h3>
                    <div className="changelog-section">
                        <h4>Batch controls</h4>
                        <ul>
                            <li>Added a frameless window with custom controls and hid the Electron menu bar.</li>
                            <li>Kept the progress bar visible between files. The dismiss button cancels pending work during a batch and hides the bar afterward.</li>
                            <li>Removed Reload and moved Clear and Export to the toolbar.</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}
