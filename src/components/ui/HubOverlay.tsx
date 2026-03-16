// ============================================
// HubOverlay — Logo + navigation hints in hub
// ============================================
import React from 'react';

const HubOverlay: React.FC = () => (
    <div className="hub-overlay" style={{ pointerEvents: 'none', position: 'absolute', inset: 0, zIndex: 10 }}>
        {/* Top left: Logo */}
        <div style={{ pointerEvents: 'auto', padding: '24px', display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div className="logo-hex" />
            <div>
                <div className="hub-title">DataVerse</div>
                <span className="hub-subtitle">MULTIVERSE 3D · AI AGENT</span>
            </div>
        </div>

        {/* Bottom center: controls hint */}
        <div style={{
            position: 'absolute',
            bottom: '24px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            background: 'rgba(10,12,20,0.75)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '12px',
            padding: '10px 22px',
            pointerEvents: 'auto',
        }}>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                {['W', 'A', 'S', 'D'].map(k => (
                    <div key={k} className="key">{k}</div>
                ))}
            </div>
            <span className="hint-text">Navigate</span>
            <div style={{ width: 1, height: 20, background: 'rgba(255,255,255,0.1)' }} />
            <span className="hint-text">🖱 Click portal → Enter</span>
        </div>
    </div>
);

export default HubOverlay;
