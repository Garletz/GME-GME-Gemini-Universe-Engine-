// ============================================
// CyberNode — Cyberpunk data node with rings
// ============================================
import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface CyberNodeProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
    complexity?: number;
}

const CyberNode: React.FC<CyberNodeProps> = ({
    position = [0, 0, 0],
    scale = 1,
    color = '#f59e0b',
    complexity = 3,
}) => {
    const ring1Ref = useRef<THREE.Mesh>(null);
    const ring2Ref = useRef<THREE.Mesh>(null);
    const ring3Ref = useRef<THREE.Mesh>(null);
    const coreRef = useRef<THREE.Mesh>(null);
    const S = 60 * scale;

    useFrame(({ clock }) => {
        const t = clock.elapsedTime;
        if (ring1Ref.current) ring1Ref.current.rotation.y = t * 0.9;
        if (ring2Ref.current) {
            ring2Ref.current.rotation.x = t * 0.7;
            ring2Ref.current.rotation.z = t * 0.3;
        }
        if (ring3Ref.current) ring3Ref.current.rotation.z = -t * 0.5;
        if (coreRef.current) {
            const mat = coreRef.current.material as THREE.MeshBasicMaterial;
            mat.opacity = 0.6 + Math.sin(t * 3) * 0.3;
        }
    });

    const ringMat = (
        <meshBasicMaterial
            color={color}
            transparent
            opacity={0.8}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
        />
    );

    return (
        <group position={new THREE.Vector3(...position)}>
            {/* Core sphere */}
            <mesh ref={coreRef}>
                <octahedronGeometry args={[S * 0.35, 0]} />
                <meshBasicMaterial color={color} transparent opacity={0.9} />
            </mesh>

            {/* Orbit rings */}
            <mesh ref={ring1Ref}>
                <torusGeometry args={[S * 0.7, S * 0.04, 8, 40]} />
                {ringMat}
            </mesh>
            <mesh ref={ring2Ref}>
                <torusGeometry args={[S * 0.9, S * 0.025, 8, 40]} />
                {ringMat}
            </mesh>
            {complexity > 2 && (
                <mesh ref={ring3Ref}>
                    <torusGeometry args={[S * 1.15, S * 0.018, 8, 40]} />
                    {ringMat}
                </mesh>
            )}

            {/* Glow */}
            <pointLight color={color} intensity={4} distance={S * 8} />
        </group>
    );
};

export default CyberNode;
