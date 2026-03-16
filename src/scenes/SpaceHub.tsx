// ============================================
// SpaceHub — Exterior Hub with astronaut navigation and portals
// ============================================
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Stars, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import Astronaut from '../components/3d/Astronaut';
import AgentCameraFeed from '../components/3d/AgentCameraFeed';
import UniversePortal from '../components/3d/UniversePortal';
import { useAgentStore } from '../store/agentStore';
import { universeThemes } from '../config/universeThemes';
import type { UniverseTheme } from '../types';

interface SpaceHubProps {
    onEnterUniverse: (theme: UniverseTheme) => void;
}

const HubScene: React.FC<{ onEnterUniverse: (theme: UniverseTheme) => void }> = ({ onEnterUniverse }) => {
    const { camera } = useThree();
    const playerRef = useRef<THREE.Group>(null);
    const controlsRef = useRef<any>(null);
    const [selectedTheme, setSelectedTheme] = useState<UniverseTheme | null>(null);
    const [keys, setKeys] = useState({ w: false, a: false, s: false, d: false });

    const appState = useRef({
        moveTarget: new THREE.Vector3(),
        isAutoMoving: false,
        targetRot: 0,
    });

    useEffect(() => {
        camera.position.set(0, 12, 30);
    }, [camera]);

    useEffect(() => {
        const map: Record<string, string> = {
            arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd',
        };
        const onDown = (e: KeyboardEvent) => {
            const k = map[e.key.toLowerCase()] || e.key.toLowerCase();
            if (['w', 'a', 's', 'd'].includes(k)) setKeys(prev => ({ ...prev, [k]: true }));
        };
        const onUp = (e: KeyboardEvent) => {
            const k = map[e.key.toLowerCase()] || e.key.toLowerCase();
            if (['w', 'a', 's', 'd'].includes(k)) setKeys(prev => ({ ...prev, [k]: false }));
        };
        window.addEventListener('keydown', onDown);
        window.addEventListener('keyup', onUp);
        return () => { window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); };
    }, []);

    const handlePortalClick = useCallback((theme: UniverseTheme) => {
        setSelectedTheme(theme);
        appState.current.moveTarget.set(...theme.position);
        appState.current.isAutoMoving = true;
    }, []);

    const targetUniverse = useAgentStore((s) => s.targetUniverse);
    useEffect(() => {
        if (targetUniverse) {
            const theme = universeThemes.find(t => t.id === targetUniverse);
            if (theme) handlePortalClick(theme);
        }
    }, [targetUniverse, handlePortalClick]);

    useFrame((_state, delta) => {
        if (!playerRef.current) return;
        const speed = 8 * delta;

        if (keys.w || keys.s || keys.a || keys.d) {
            appState.current.isAutoMoving = false;
            setSelectedTheme(null);
            if (keys.w) playerRef.current.position.z -= speed;
            if (keys.s) playerRef.current.position.z += speed;
            if (keys.a) playerRef.current.position.x -= speed;
            if (keys.d) playerRef.current.position.x += speed;
            const mx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
            const mz = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
            if (mx !== 0 || mz !== 0) appState.current.targetRot = Math.atan2(mx, mz);
        } else if (!appState.current.isAutoMoving) {
            const rotSpeed = useAgentStore.getState().isActive ? 0.4 : 0.2;
            appState.current.targetRot += delta * rotSpeed;
        }

        playerRef.current.position.y = Math.sin(_state.clock.elapsedTime * 0.7) * 0.35;

        if (appState.current.isAutoMoving) {
            playerRef.current.position.lerp(appState.current.moveTarget, 0.07);
            const dx = appState.current.moveTarget.x - playerRef.current.position.x;
            const dz = appState.current.moveTarget.z - playerRef.current.position.z;
            if (Math.abs(dx) > 0.1 || Math.abs(dz) > 0.1) {
                appState.current.targetRot = Math.atan2(dx, dz);
            }
            if (playerRef.current.position.distanceTo(appState.current.moveTarget) < 1.0) {
                appState.current.isAutoMoving = false;
                if (selectedTheme) {
                    onEnterUniverse(selectedTheme);
                    useAgentStore.getState().setTargetUniverse(null);
                }
            }
        }

        const tq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, appState.current.targetRot, 0));
        playerRef.current.quaternion.slerp(tq, 0.1);

        if (controlsRef.current) {
            controlsRef.current.target.lerp(playerRef.current.position, 0.06);
            controlsRef.current.update();
        }
    });

    return (
        <>
            <Astronaut ref={playerRef} isVisible />
            <AgentCameraFeed />
            {universeThemes.map((theme) => (
                <UniversePortal
                    key={theme.id}
                    theme={theme}
                    onClick={handlePortalClick}
                    isSelected={selectedTheme?.id === theme.id}
                />
            ))}
            <OrbitControls
                ref={controlsRef}
                enablePan
                enableZoom
                enableRotate
                minDistance={5}
                maxDistance={60}
                maxPolarAngle={Math.PI / 2.1}
                makeDefault
            />
        </>
    );
};

const SpaceHub: React.FC<SpaceHubProps> = ({ onEnterUniverse }) => {
    const envOverrides = useAgentStore((s) => s.environmentOverrides);
    const bgColor = envOverrides.backgroundColor || '#030712';

    return (
        <Canvas
            camera={{ position: [0, 12, 30], fov: 60, near: 0.1, far: 500 }}
            style={{ width: '100%', height: '100%', background: bgColor }}
            dpr={[1, 1.5]}
            performance={{ min: 0.5 }}
            gl={{ preserveDrawingBuffer: true, antialias: true }}
        >
            <ambientLight intensity={0.3} />
            <pointLight position={[20, 30, 20]} intensity={1.5} color="#ffffff" />
            <pointLight position={[-20, 10, -20]} intensity={0.6} color="#6366f1" />

            <Stars radius={250} depth={100} count={10000} factor={5} saturation={0.3} fade speed={0.6} />

            {/* Central beacon */}
            <pointLight position={[0, 5, 0]} intensity={4} color="#10b981" distance={25} />
            <mesh position={[0, -0.5, 0]}>
                <cylinderGeometry args={[0.3, 0.5, 0.5, 6]} />
                <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.8} />
            </mesh>

            <HubScene onEnterUniverse={onEnterUniverse} />
        </Canvas>
    );
};

export default SpaceHub;
