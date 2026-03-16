// ============================================
// UniverseSelector — Quick-switch dropdown
// ============================================
import React, { useState } from 'react';
import { universeThemes } from '../../config/universeThemes';
import type { UniverseTheme } from '../../types';

interface UniverseSelectorProps {
    currentTheme: UniverseTheme;
    onSwitch: (theme: UniverseTheme) => void;
}

const UniverseSelector: React.FC<UniverseSelectorProps> = ({ currentTheme, onSwitch }) => {
    const [open, setOpen] = useState(false);

    return (
        <div className="universe-selector">
            <button
                className="universe-selector-toggle"
                id="universe-selector-toggle"
                onClick={() => setOpen((o) => !o)}
            >
                <span>{currentTheme.icon}</span>
                <span>{currentTheme.name.toUpperCase()}</span>
                <span style={{ marginLeft: 'auto' }}>{open ? '▴' : '▾'}</span>
            </button>

            {open && (
                <div className="universe-selector-dropdown">
                    {universeThemes.map((theme) => (
                        <button
                            key={theme.id}
                            className={`universe-selector-item ${theme.id === currentTheme.id ? 'active' : ''}`}
                            onClick={() => {
                                setOpen(false);
                                if (theme.id !== currentTheme.id) onSwitch(theme);
                            }}
                        >
                            <div
                                className="selector-item-dot"
                                style={{ color: theme.accentColor, background: theme.accentColor }}
                            />
                            <div className="selector-item-info">
                                <span className="selector-item-icon">{theme.icon}</span>
                                <span className="selector-item-name">{theme.name}</span>
                            </div>
                            {theme.id === currentTheme.id && (
                                <span className="selector-item-active">●</span>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default UniverseSelector;
