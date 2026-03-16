// ============================================
// ForceField — Pulsing energy shield sphere
// ============================================
import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface ForceFieldProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
    radius?: number;
}

const ForceField: React.FC<ForceFieldProps> = ({
    position = [0, 0, 0],
    scale = 1,
    color = '#eab308',
    radius = 6,
}) => {
    const outerRef = useRef<THREE.Mesh>(null);
    const innerRef = useRef<THREE.Mesh>(null);
    const r = radius * 60 * scale;

    useFrame(({ clock }) => {
        const t = clock.elapsedTime;
        if (outerRef.current) {
            const mat = outerRef.current.material as THREE.MeshBasicMaterial;
            mat.opacity = 0.12 + Math.sin(t * 2.5) * 0.06;
            outerRef.current.scale.setScalar(1 + Math.sin(t * 1.8) * 0.015);
        }
        if (innerRef.current) {
            const mat = innerRef.current.material as THREE.MeshBasicMaterial;
            mat.opacity = 0.07 + Math.sin(t * 3.0 + 1) * 0.04;
        }
    });

    return (
        <group position={new THREE.Vector3(...position)}>
            {/* Outer shell */}
            <mesh ref={outerRef}>
                <icosahedronGeometry args={[r, 3]} />
                <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.15}
                    wireframe={false}
                    side={THREE.FrontSide}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </mesh>
            {/* Wireframe overlay */}
            <mesh>
                <icosahedronGeometry args={[r * 1.002, 2]} />
                <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.35}
                    wireframe
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </mesh>
            {/* Inner glow */}
            <mesh ref={innerRef}>
                <sphereGeometry args={[r * 0.85, 16, 16]} />
                <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.08}
                    side={THREE.BackSide}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </mesh>
            <pointLight color={color} intensity={2} distance={r * 3} />
        </group>
    );
};

export default ForceField;
