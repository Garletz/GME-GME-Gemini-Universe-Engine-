// ============================================
// AudioNode — Pulsing frequency visualizer
// ============================================
import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface AudioNodeProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
    frequency?: number;
    amplitude?: number;
}

const BARS = 32;

const AudioNode: React.FC<AudioNodeProps> = ({
    position = [0, 0, 0],
    scale = 1,
    color = '#f43f5e',
    frequency = 1.0,
    amplitude = 1.0,
}) => {
    const groupRef = useRef<THREE.Group>(null);
    const barsRef = useRef<THREE.Mesh[]>([]);
    const S = 60 * scale;

    const barAngles = useMemo(() =>
        Array.from({ length: BARS }, (_, i) => (i / BARS) * Math.PI * 2), []);

    useFrame(({ clock }) => {
        const t = clock.elapsedTime * frequency;
        if (groupRef.current) groupRef.current.rotation.y = t * 0.2;

        barsRef.current.forEach((bar, i) => {
            if (!bar) return;
            const angle = barAngles[i];
            const h = S * (0.2 + amplitude * 0.8 * Math.abs(Math.sin(t * 2 + angle * 3)));
            bar.scale.y = Math.max(0.1, h / S);
            bar.position.y = h * bar.scale.y * 0.5;
        });
    });

    return (
        <group ref={groupRef} position={new THREE.Vector3(...position)}>
            {barAngles.map((angle, i) => (
                <mesh
                    key={i}
                    position={[Math.cos(angle) * S, 0, Math.sin(angle) * S]}
                    ref={(el: THREE.Mesh | null) => { if (el) barsRef.current[i] = el; }}
                >
                    <boxGeometry args={[S * 0.12, S, S * 0.12]} />
                    <meshBasicMaterial
                        color={color}
                        transparent
                        opacity={0.85}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                    />
                </mesh>
            ))}
            {/* Center glow */}
            <mesh>
                <sphereGeometry args={[S * 0.3, 12, 12]} />
                <meshBasicMaterial color={color} transparent opacity={0.6} />
            </mesh>
            <pointLight color={color} intensity={3} distance={S * 6} />
        </group>
    );
};

export default AudioNode;
