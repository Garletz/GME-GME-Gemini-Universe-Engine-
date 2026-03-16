// ============================================
// ObserverHUD — AI Agent monitoring panel
// ============================================
import React, { useState } from 'react';
import { agentEngine } from '../../services/geminiAgentService';
import { useAgentStore } from '../../store/agentStore';
import { ChevronLeft, ChevronRight, Play, Square } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import './ObserverHUD.css';

const STATUS_LABELS: Record<string, string> = {
    idle: 'IDLE', connecting: 'CONNECTING', observing: 'OBSERVING',
    thinking: 'THINKING', executing: 'EXECUTING', error: 'ERROR',
};
const STATUS_COLORS: Record<string, string> = {
    idle: '#64748b', connecting: '#f59e0b', observing: '#10b981',
    thinking: '#6366f1', executing: '#f43f5e', error: '#ef4444',
};

const ObserverHUD: React.FC = () => {
    const [open, setOpen] = useState(true); // Open by default now
    const status = useAgentStore((s) => s.status);
    const isActive = useAgentStore((s) => s.isActive);
    const lastThought = useAgentStore((s) => s.lastThought);
    const actionLog = useAgentStore((s) => s.actionLog);
    const narratorDialog = useAgentStore((s) => s.narratorDialog);
    const iteration = useAgentStore((s) => s.iteration);
    const maxIteration = useAgentStore((s) => s.maxIteration);
    const multiPOV = useAgentStore((s) => s.multiPOV);
    const currentVision = useAgentStore((s) => s.currentVision);
    const coherenceScore = useAgentStore((s) => s.coherenceScore);
    const noveltyScore = useAgentStore((s) => s.noveltyScore);

    const toggle = () => {
        if (!isActive) {
            agentEngine.startArchitectLoop(18000);
        } else {
            agentEngine.stopLoop();
        }
    };

    return (
        <div className={`hud-sidebar ${open ? 'open' : 'closed'}`}>
            {/* Toggle Tab */}
            <button className="hud-sidebar-toggle" onClick={() => setOpen(!open)}>
                {open ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </button>

            {/* Sidebar Content */}
            <div className="hud-content">
                {/* Header: Agent Status & Control */}
                <div className="hud-header">
                    <div className="agent-identity">
                        <div className="status-indicator">
                            <span className="pulse-dot" style={{ background: STATUS_COLORS[status] }} />
                            <span className="status-text" style={{ color: STATUS_COLORS[status] }}>
                                {STATUS_LABELS[status]}
                            </span>
                        </div>
                        <h2 className="agent-name">ARCHITECT_OS v1.1</h2>
                    </div>

                    <div className="hud-controls">
                        <div className="iteration-count">
                            {iteration} / {maxIteration} <small>ITER</small>
                        </div>
                        <div className="coherence-badge" title="Thematic Coherence Score">
                            {(coherenceScore * 100).toFixed(0)}% <small>COH</small>
                        </div>
                        <button
                            className={`power-btn ${isActive ? 'active' : ''}`}
                            onClick={toggle}
                            title={isActive ? "Halt System" : "Boot System"}
                        >
                            {isActive ? <Square size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                        </button>
                    </div>
                </div>

                {/* FIXED AREA: POV CAMERAS */}
                {multiPOV && multiPOV.length > 0 && (
                    <div className="multi-pov-container">
                        <div className="pov-label">MULTI_PERSPECTIVE_INPUT [16:9 x 3]</div>
                        <div className="pov-grid">
                            {multiPOV.map((view, i) => (
                                <div key={i} className="pov-item">
                                    <img
                                        src={`data:image/jpeg;base64,${view}`}
                                        alt={`POV ${i}`}
                                        className="pov-feed"
                                    />
                                    <div className="pov-marker">CAM_0{i + 1}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* SCROLLABLE AREA: Chat / Logs */}
                <div className="hud-scroll-area">
                    {/* Chat Bubble: Narrator (Voice output) */}
                    {narratorDialog && (
                        <div className="chat-bubble narrator">
                            <div className="bubble-label">NARRATOR_STREAM</div>
                            <div className="bubble-text">{narratorDialog}</div>
                        </div>
                    )}

                    {/* Chat Bubble: Architect (Current Thought) */}
                    {lastThought && (
                        <div className="chat-bubble thought">
                            <div className="bubble-label">COGNITIVE_PROCESS</div>
                            <div className="bubble-text markdown-body">
                                <ReactMarkdown>{lastThought}</ReactMarkdown>
                            </div>
                        </div>
                    )}

                    {/* Action Logs - Compact list */}
                    <div className="system-logs">
                        <div className="log-header">EXECUTION_LOG</div>
                        <div className="log-list">
                            {actionLog.map((log, i) => {
                                const isVisionImage = log.text.includes('[IMAGE_VISION]');
                                const isolatedVision = useAgentStore.getState().isolatedVision;
                                
                                return (
                                    <div key={i} className="log-line">
                                        <span className="log-timestamp">[{log.timestamp}]</span>
                                        <span className="log-content">
                                            {log.image ? (
                                                <div className="isolated-vision-log">
                                                    <span>{log.text.includes('[IMAGE_VISION]') ? 'Vision isolée :' : 'Blueprint reçu :'}</span>
                                                    <img 
                                                        src={`data:image/${log.text.includes('[IMAGE_VISION]') ? 'png' : 'jpeg'};base64,${log.image}`} 
                                                        alt="Vision Log" 
                                                        className="isolated-vision-thumb"
                                                    />
                                                </div>
                                            ) : (
                                                log.text
                                            )}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Footer: Token usage / Stats */}
                <div className="hud-footer">
                    <div className="stat-item">
                        <span className="stat-label">TOKENS_USED</span>
                        <span className="stat-value">64.2k</span>
                    </div>
                    <div className="stat-item">
                        <span className="stat-label">LATENCY</span>
                        <span className="stat-value">1.4s</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ObserverHUD;
