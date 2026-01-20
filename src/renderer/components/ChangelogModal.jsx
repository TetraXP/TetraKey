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
                    <h3>v1.2.4 - Codebase Cleanup</h3>
                    <div className="changelog-section">
                        <h4>🧹 Cleanup</h4>
                        <ul>
                            <li>Removed unused assets (~454KB saved)</li>
                            <li>Removed dead code and console spam</li>
                        </ul>
                    </div>
                    <hr className="divider" />

                    <h3>v1.2.3 - Final Polish</h3>
                    <div className="changelog-section">
                        <h4>✨ Visual Adjustments</h4>
                        <ul>
                            <li><strong>Header Alignment</strong>: Perfected logo sizing and padding.</li>
                            <li><strong>General Cleanup</strong>: Removed redundant UI elements.</li>
                        </ul>
                    </div>
                    <hr className="divider" />

                    <h3>v1.2.2 - Final Polish</h3>
                    <div className="changelog-section">
                        <h4>✨ Polish & Enhancements</h4>
                        <ul>
                            <li><strong>Chromagram</strong>: Added "Magma" high-contrast palette.</li>
                            <li><strong>UI Cleanup</strong>: Simplified legend and tooltips.</li>
                            <li><strong>Fixes</strong>: Resolved z-index clipping issues.</li>
                        </ul>
                    </div>
                    <hr className="divider" />

                    <h3>v1.2.1 - Performance & Polish</h3>
                    <div className="changelog-section">
                        <h4>🛠 Fixes & Improvements</h4>
                        <ul>
                            <li><strong>Modal Performance</strong>: Optimized scroll rendering for silky smooth interaction.</li>
                            <li><strong>Smart Tooltips</strong>: Tooltips now intelligently flip to stay within window bounds.</li>
                            <li><strong>Unified Branding</strong>: Custom "Tk" icon and standardized UI elements.</li>
                        </ul>
                    </div>

                    <hr className="divider" />

                    <h3>v1.2.0 - Branding & UI Refinement</h3>

                    <div className="changelog-section">
                        <h4>✨ Branding Update</h4>
                        <ul>
                            <li><strong>New Icon</strong>: sleek "Tk" rounded square icon with transparent background.</li>
                            <li><strong>Taskbar Integration</strong>: App now displays proper branding in OS taskbar and window list.</li>
                        </ul>
                    </div>

                    <div className="changelog-section">
                        <h4>✨ Component Standardization</h4>
                        <ul>
                            <li><strong>Analysis Modal Overhaul</strong>: Compact layout, interactive chips, and smart info organization.</li>
                            <li><strong>Intelligent Tooltips</strong>: Solved z-index issues, interactive text selection, and easy dismiss.</li>
                            <li><strong>List View Polish</strong>: Consistent hover effects and stacking fixes.</li>
                        </ul>
                    </div>

                    <div className="changelog-section">
                        <h4>🎨 Visual Refinements</h4>
                        <ul>
                            <li><strong>Mix Keys</strong>: Improved readability with transparent backgrounds.</li>
                            <li><strong>UI Logic</strong>: Moved "Tip" to a compact help icon.</li>
                            <li><strong>Styling</strong>: Rounded corners for Chromagram, Color Selector, and Tooltips.</li>
                            <li><strong>Export Menu</strong>: Added click-outside behavior and visual improvements.</li>
                        </ul>
                    </div>

                    <hr className="divider" />

                    <h3>v1.1.0 - UI Polish Update</h3>
                    <div className="changelog-section">
                        <h4>✨ New Features & UI Overhaul</h4>
                        <ul>
                            <li><strong>Frameless Window</strong>: Custom header and window controls.</li>
                            <li><strong>Progress Bar</strong>: Smooth animations and dismissal.</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}
