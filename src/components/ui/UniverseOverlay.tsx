import React from 'react';
import { useAgentStore } from '../../store/agentStore';
import type { UniverseTheme } from '../../types';
import WorldInspector from './WorldInspector';

interface UniverseOverlayProps {
    theme: UniverseTheme;
    onExit: () => void;
    onSwitchUniverse?: (theme: UniverseTheme) => void;
}

const UniverseOverlay: React.FC<UniverseOverlayProps> = ({ theme, onExit }) => {
    const narratorDialog = useAgentStore((s) => s.narratorDialog);
    const status = useAgentStore((s) => s.status);
    const isActive = useAgentStore((s) => s.isActive);

    return (
        <div className="universe-overlay">
            {/* Top header bar */}
            <div className="universe-header">
                <div className="universe-header-left">
                    <div
                        className="universe-indicator"
                        style={{ background: theme.accentColor, color: theme.accentColor }}
                    />
                    <div>
                        <div className="universe-name">{theme.icon} {theme.name}</div>
                        <div className="universe-sublabel">{theme.subtitle.toUpperCase()}</div>
                    </div>
                </div>

                <div className="universe-header-right">
                    {/* Status */}
                    <div className="status-pill">
                        <div
                            className="pulse-dot-sm"
                            style={{ background: status === 'thinking' ? '#6366f1' : status === 'executing' ? '#f43f5e' : '#10b981' }}
                        />
                        <span>{status.toUpperCase()}</span>
                    </div>

                    {/* Exit */}
                    <button id="exit-universe-btn" className="eject-btn" onClick={onExit}>
                        ✕ Exit Universe
                    </button>
                </div>
            </div>

            {/* Left Sidebar: World Inspector */}
            <WorldInspector />

            {/* Center Area (Empty for grid layout) */}
            <div className="universe-center-spacer" />

            {/* Narrator subtitles (moved to a safe spot or grid area) */}
            {narratorDialog && (
                <div className="narrator-subtitles">
                    <div className="narrator-icon">🔊 NARRATOR</div>
                    <div className="narrator-text">{narratorDialog}</div>
                </div>
            )}

            {/* Bottom info bar */}
            <div className="universe-info-bar">
                <span className="info-label">{theme.description}</span>
                <span className="info-coords">
                    R₁=2000 · R₂=3400 · ~5882 nodes
                </span>
            </div>
        </div>
    );
};

export default UniverseOverlay;
