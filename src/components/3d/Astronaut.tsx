// ============================================
// Astronaut — Floating player character in SpaceHub
// ============================================
import React, { forwardRef } from 'react';
import * as THREE from 'three';

const Astronaut = forwardRef<THREE.Group, { isVisible?: boolean }>(
    ({ isVisible = true }, ref) => {
        if (!isVisible) return null;

        return (
            <group ref={ref}>
                {/* Body */}
                <mesh position={[0, 0.5, 0]}>
                    <capsuleGeometry args={[0.4, 0.8, 8, 16]} />
                    <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.4} />
                </mesh>

                {/* Helmet */}
                <mesh position={[0, 1.35, 0]}>
                    <sphereGeometry args={[0.45, 16, 16]} />
                    <meshStandardMaterial color="#cbd5e1" roughness={0.1} metalness={0.6} transparent opacity={0.9} />
                </mesh>

                {/* Visor */}
                <mesh position={[0, 1.35, 0.3]}>
                    <sphereGeometry args={[0.35, 12, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
                    <meshStandardMaterial color="#7c3aed" roughness={0} metalness={1} transparent opacity={0.6} side={THREE.DoubleSide} />
                </mesh>

                {/* Backpack */}
                <mesh position={[0, 0.5, -0.45]}>
                    <boxGeometry args={[0.6, 0.8, 0.25]} />
                    <meshStandardMaterial color="#94a3b8" roughness={0.5} metalness={0.3} />
                </mesh>

                {/* Thruster glow */}
                <pointLight position={[0, -0.3, 0]} color="#7c3aed" intensity={1.5} distance={3} />
            </group>
        );
    }
);

Astronaut.displayName = 'Astronaut';
export default Astronaut;
