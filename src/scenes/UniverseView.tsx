// ============================================
// UniverseView — Interior hex sphere scene
// ============================================
import React, { useEffect } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Stars, OrbitControls } from '@react-three/drei';
import { Physics, RigidBody } from '@react-three/rapier';
import HexGrid from '../engine/hex/HexGrid';
import HexCellItems, { CellData } from '../components/3d/HexCellItems';
import Molecule from '../components/3d/Molecule';
import LSystemTree from '../components/3d/LSystemTree';
import MathEquation from '../components/3d/MathEquation';
import AudioNode from '../components/3d/AudioNode';
import CyberNode from '../components/3d/CyberNode';
import Nebula from '../components/3d/Nebula';
import Tesseract from '../components/3d/Tesseract';
import PlasmaArc from '../components/3d/PlasmaArc';
import ForceField from '../components/3d/ForceField';
import CrystalStructure from '../components/3d/CrystalStructure';
import ProceduralCloud from '../components/3d/ProceduralCloud';
import GraphNetwork from '../components/3d/GraphNetwork';
import MathBridge from '../components/3d/MathBridge';
import AgentCameraFeed from '../components/3d/AgentCameraFeed';
import AiGeneratedMesh from '../components/3d/AiGeneratedMesh';
import GlbMesh from '../components/3d/GlbMesh';
import { useAgentStore } from '../store/agentStore';
import type { UniverseTheme } from '../types';

interface UniverseViewProps {
    theme: UniverseTheme;
    items: CellData[];
    selectedItemId: string | null;
    onItemClick: (item: CellData) => void;
}

// Agent-driven camera controller via OrbitControls
const CameraController: React.FC = () => {
    const { gl } = useThree();
    const controlsRef = React.useRef<any>(null);
    const cameraYaw = useAgentStore((s) => s.cameraYaw);
    const cameraPitch = useAgentStore((s) => s.cameraPitch);
    const prevYaw = React.useRef(0);
    const prevPitch = React.useRef(0);

    useFrame(() => {
        const c = controlsRef.current || (gl as any).controls;
        if (!c) return;
        if (!controlsRef.current) controlsRef.current = c;

        if (cameraYaw !== prevYaw.current || cameraPitch !== prevPitch.current) {
            const yawDelta = (cameraYaw - prevYaw.current) * (Math.PI / 180);
            const pitchDelta = (cameraPitch - prevPitch.current) * (Math.PI / 180);
            c.setAzimuthalAngle(c.getAzimuthalAngle() + yawDelta);
            c.setPolarAngle(Math.max(0.1, Math.min(Math.PI - 0.1, c.getPolarAngle() + pitchDelta)));
            prevYaw.current = cameraYaw;
            prevPitch.current = cameraPitch;
        }
    });
    return null;
};

// Floating ambient particles
const AmbientParticles: React.FC<{ color: string; timeSpeed: number }> = ({ color, timeSpeed }) => {
    const ref = React.useRef<THREE.Points>(null);
    const count = 400;

    const geo = React.useMemo(() => {
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 5000;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 5000;
            positions[i * 3 + 2] = Math.random() * 400 + 50;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        return g;
    }, []);

    useFrame((_s, delta) => {
        if (ref.current) ref.current.rotation.z += delta * 0.04 * timeSpeed;
    });

    return (
        <points ref={ref} geometry={geo}>
            <pointsMaterial
                color={color}
                size={2.5}
                transparent
                opacity={0.35}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                sizeAttenuation
            />
        </points>
    );
};

const SpawnedObjects: React.FC = () => {
    const objects = useAgentStore((s) => s.spawnedObjects);
    const glbMeshCache = useAgentStore((s) => s.glbMeshCache);

    return (
        <group>
            {objects.map((obj) => {
                const pos = new THREE.Vector3(...obj.position);
                const normal = pos.clone().normalize();

                // Calculate rotation to align the local Y axis with the normal
                const quaternion = new THREE.Quaternion();
                quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);

                return (
                    <group key={obj.id} position={pos} quaternion={quaternion}>
                        {(() => {
                            const localPos: [number, number, number] = [0, 0, 0];
                            switch (obj.type) {
                                case 'molecule':
                                    return <Molecule position={localPos} scale={obj.scale} cid={obj.cid} />;
                                case 'tree':
                                    return <LSystemTree position={localPos} scale={obj.scale} axiom={obj.axiom} iterations={obj.iterations} color={obj.color} />;
                                case 'equation':
                                    return <MathEquation position={localPos} scale={obj.scale} equation={obj.equation} color={obj.color} />;
                                case 'audio':
                                    return <AudioNode position={localPos} scale={obj.scale} color={obj.color} frequency={obj.frequency} amplitude={obj.amplitude} />;
                                case 'cyber':
                                    return <CyberNode position={localPos} scale={obj.scale} color={obj.color} complexity={obj.complexity} />;
                                case 'nebula':
                                    return <Nebula position={localPos} scale={obj.scale} color={obj.color} density={obj.density} />;
                                case 'tesseract':
                                    return <Tesseract position={localPos} scale={obj.scale} color={obj.color} />;
                                case 'plasma':
                                    return <PlasmaArc position={localPos} scale={obj.scale} color={obj.color} frequency={obj.frequency} />;
                                case 'force_field':
                                    return <ForceField position={localPos} scale={obj.scale} color={obj.color} radius={obj.radius} />;
                                case 'crystal':
                                    return <CrystalStructure position={localPos} scale={obj.scale} color={obj.color} complexity={obj.complexity} />;
                                case 'cloud':
                                    return <ProceduralCloud position={localPos} scale={obj.scale} color={obj.color} density={obj.density} />;
                                case 'graph':
                                    return <GraphNetwork position={localPos} scale={obj.scale} color={obj.color} complexity={obj.complexity} />;
                                case 'cube':
                                    return (
                                        <mesh scale={obj.scale || 1}>
                                            <boxGeometry args={[100, 100, 100]} />
                                            <meshStandardMaterial color={obj.color || '#ffffff'} roughness={0.2} metalness={0.8} />
                                        </mesh>
                                    );
                                case 'sphere':
                                    return (
                                        <mesh scale={obj.scale || 1}>
                                            <sphereGeometry args={[60, 32, 32]} />
                                            <meshStandardMaterial color={obj.color || '#ffffff'} roughness={0.2} metalness={0.8} />
                                        </mesh>
                                    );
                                case 'ai_mesh':
                                    return <AiGeneratedMesh position={localPos} scale={obj.scale} points3D={obj.points3D} />;
                                case 'glb_mesh': {
                                    const glbData = obj.glbMeshName ? glbMeshCache[obj.glbMeshName] : null;
                                    if (!glbData) return null;
                                    return (
                                        <GlbMesh
                                            glbBase64={glbData.glb_base64}
                                            cacheKey={obj.glbMeshName}
                                            position={localPos}
                                            scale={obj.scale || 1}
                                            color={obj.color}
                                            faces={glbData.faces}
                                            maxMeshes={objects.filter(o => o.type === 'glb_mesh').length}
                                        />
                                    );
                                }
                                default:
                                    return null;
                            }
                        })()}
                    </group>
                );
            })}
        </group>
    );
};

const UniverseView: React.FC<UniverseViewProps> = ({ theme, items, selectedItemId, onItemClick }) => {
    const envOverrides = useAgentStore((s) => s.environmentOverrides);
    const bgColor = envOverrides.backgroundColor || theme.backgroundColor;
    const gridColor = envOverrides.gridColor || theme.gridColor;
    const timeSpeed = envOverrides.timeSpeed ?? 1;
    const gravity = envOverrides.gravity ?? -9.81;
    const ambientIntensity = envOverrides.ambientLightIntensity ?? 0.4;
    const surfaceTexture = envOverrides.surfaceTexture;

    return (
        <Canvas
            camera={{ position: [0, 3000, 7500], fov: 50, near: 1, far: 30000 }}
            style={{ width: '100%', height: '100%' }}
            dpr={[1, 1.5]}
            performance={{ min: 0.5 }}
            gl={{ preserveDrawingBuffer: true, antialias: false }}
        >
            <color attach="background" args={[bgColor]} />

            <ambientLight intensity={ambientIntensity} />
            <pointLight position={[0, 500, 200]} intensity={0.9} />
            <pointLight position={[200, 100, -200]} intensity={0.6} color={theme.accentColor} />
            <pointLight position={[-300, 200, 100]} intensity={0.4} color={gridColor} />

            <Stars
                radius={8000}
                depth={200}
                count={8000}
                factor={4}
                saturation={0.3}
                fade
                speed={timeSpeed}
            />

            <AmbientParticles color={theme.accentColor} timeSpeed={timeSpeed} />
            <AgentCameraFeed />

            {/* @ts-ignore */}
            <Physics gravity={[0, gravity * 10, 0]}>
                {/* @ts-ignore */}
                <RigidBody type="fixed" colliders="trimesh">
                    <HexGrid gridColor={gridColor} surfaceTexture={surfaceTexture} />
                </RigidBody>

                <HexCellItems items={items} gridColor={gridColor} onItemClick={onItemClick} selectedId={selectedItemId} />
            </Physics>

            <SpawnedObjects />
            <MathBridge />

            <CameraController />
            <OrbitControls
                enablePan={false}
                enableZoom
                enableRotate
                zoomSpeed={1.5}
                rotateSpeed={0.8}
                minDistance={2100}
                maxDistance={12000}
                makeDefault
            />
        </Canvas>
    );
};

export default UniverseView;
