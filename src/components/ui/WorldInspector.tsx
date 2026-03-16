import React from 'react';
import { useAgentStore } from '../../store/agentStore';
import { Trash2, Crosshair, Package, Wind, Zap, Box } from 'lucide-react';

const WorldInspector: React.FC = () => {
    const spawnedObjects = useAgentStore((s) => s.spawnedObjects);
    const mathPrimitives = useAgentStore((s) => s.mathPrimitives);
    const env = useAgentStore((s) => s.environmentOverrides);
    const removeObject = useAgentStore((s) => s.removeObject);
    const setCameraRotation = useAgentStore((s) => s.setCameraRotation);
    const currentVision = useAgentStore((s) => s.currentVision);
    const isolatedVision = useAgentStore((s) => s.isolatedVision);
    const coherenceScore = useAgentStore((s) => s.coherenceScore);
    const noveltyScore = useAgentStore((s) => s.noveltyScore);
    const shape3dStatus = useAgentStore((s) => s.shape3dStatus);

    const handleFocus = (pos: [number, number, number]) => {
        // Basic focus: look at the object's direction
        const angle = Math.atan2(pos[0], pos[2]) * (180 / Math.PI);
        setCameraRotation(angle, 15);
    };

    return (
        <div className="world-inspector">
            <div className="inspector-header">
                <Package size={16} />
                <span>WORLD INSPECTOR</span>
            </div>

            {/* CELESTIAL BLUEPRINT (Original Scene) */}
            {currentVision && (
                <div className="inspector-section mb-4">
                    <div className="section-title text-emerald-400">
                        <Zap size={14} />
                        <span>CELESTIAL BLUEPRINT</span>
                    </div>
                    <div className="blueprint-card mt-2">
                        <img
                            src={`data:image/jpeg;base64,${currentVision}`}
                            alt="Celestial Blueprint"
                            className="blueprint-img"
                        />
                    </div>
                </div>
            )}

            {/* ISOLATED OBJECT (Shape3D Reference) */}
            {isolatedVision && (
                <div className="inspector-section mb-6">
                    <div className="section-title text-blue-400">
                        <Package size={14} />
                        <span>EXTRACTED OBJECT</span>
                    </div>
                    <div className="blueprint-card mt-2 border-blue-500/30">
                        <img
                            src={`data:image/png;base64,${isolatedVision}`}
                            alt="Extracted Object"
                            className="blueprint-img bg-white/10"
                        />
                        <div className="blueprint-shape3d-status mt-1">
                            {shape3dStatus === 'analyzing' && (
                                <span className="shape3d-badge analyzing">🔍 Analyse...</span>
                            )}
                            {shape3dStatus === 'generating' && (
                                <span className="shape3d-badge generating">⚙️ Shape3D VM...</span>
                            )}
                            {shape3dStatus === 'done' && (
                                <span className="shape3d-badge done">✅ Mesh 3D Prêt</span>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <div className="inspector-section">
                <div className="section-title">
                    <Wind size={14} />
                    <span>ENVIRONMENT</span>
                </div>
                <div className="env-grid">
                    <div className="env-item">
                        <span className="label">Vitesse</span>
                        <span className="value">{env.timeSpeed ?? 1}x</span>
                    </div>
                    <div className="env-item">
                        <span className="label">Gravité</span>
                        <span className="value">{env.gravity ?? -9.8}</span>
                    </div>
                    <div className="env-item">
                        <span className="label">Lumière</span>
                        <span className="value">{(env.ambientLightIntensity ?? 0.4).toFixed(1)}</span>
                    </div>
                </div>
            </div>

            <div className="inspector-section flex-1 overflow-hidden flex flex-col">
                <div className="section-title">
                    <Box size={14} />
                    <span>OBJECTS ({spawnedObjects.length})</span>
                </div>

                <div className="object-list custom-scrollbar">
                    {spawnedObjects.length === 0 && (
                        <div className="empty-state">No objects spawned yet</div>
                    )}
                    {spawnedObjects.map((obj) => (
                        <div key={obj.id} className="object-item">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                                    {obj.type === 'glb_mesh' ? <Box size={14} /> : 
                                     obj.type === 'ai_mesh' ? <Zap size={14} /> : 
                                     obj.type === 'nebula' ? <Wind size={14} /> : <Package size={14} />}
                                </div>
                                <div className="object-info">
                                    <div className="flex items-center gap-2">
                                        <span className="object-type">{obj.glbMeshName || obj.type.toUpperCase()}</span>
                                        {(obj.type === 'glb_mesh' || obj.type === 'ai_mesh') && (
                                            <span className="px-1 text-[8px] border border-emerald-500/30 rounded text-emerald-400">3D</span>
                                        )}
                                    </div>
                                    <span className="object-id">INDEX: {obj.position ? 'GRID' : 'N/A'} • #{obj.id.slice(0, 4)}</span>
                                </div>
                            </div>
                            <div className="object-actions">
                                <button
                                    className="action-btn focus"
                                    onClick={() => handleFocus(obj.position)}
                                    title="Focus"
                                >
                                    <Crosshair size={14} />
                                </button>
                                <button
                                    className="action-btn delete"
                                    onClick={() => removeObject(obj.id)}
                                    title="Delete"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {mathPrimitives.length > 0 && (
                <div className="inspector-section h-32">
                    <div className="section-title">
                        <Zap size={14} />
                        <span>MATH ({mathPrimitives.length})</span>
                    </div>
                    <div className="math-count">
                        {mathPrimitives.filter(p => p.type === 'point').length} points,
                        {mathPrimitives.filter(p => p.type === 'line').length} lines
                    </div>
                </div>
            )}

            <div className="inspector-footer">
                Ready for Dream Mode...
            </div>
        </div>
    );
};

export default WorldInspector;
