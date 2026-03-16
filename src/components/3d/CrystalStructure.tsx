// ============================================
// CrystalStructure — Procedural crystal cluster
// ============================================
import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface CrystalStructureProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
    complexity?: number;
}

const CrystalStructure: React.FC<CrystalStructureProps> = ({
    position = [0, 0, 0],
    scale = 1,
    color = '#2dd4bf',
    complexity = 3,
}) => {
    const groupRef = useRef<THREE.Group>(null);

    const crystals = useMemo(() => {
        const count = Math.floor(5 + complexity * 3);
        return Array.from({ length: count }, (_, i) => {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
            const dist = (40 + Math.random() * 60) * scale;
            const height = (60 + Math.random() * 120) * scale;
            const radius = (8 + Math.random() * 16) * scale;
            return {
                position: new THREE.Vector3(
                    Math.cos(angle) * dist,
                    Math.random() * 30 * scale,
                    Math.sin(angle) * dist
                ),
                height,
                radius,
                rotation: Math.random() * Math.PI,
                tilt: (Math.random() - 0.5) * 0.4,
            };
        });
    }, [complexity, scale]);

    useFrame(({ clock }) => {
        if (groupRef.current) {
            groupRef.current.rotation.y = clock.elapsedTime * 0.08;
        }
    });

    return (
        <group ref={groupRef} position={new THREE.Vector3(...position)}>
            {crystals.map((c, i) => (
                <mesh
                    key={i}
                    position={c.position}
                    rotation={new THREE.Euler(c.tilt, c.rotation, 0)}
                    castShadow
                >
                    <coneGeometry args={[c.radius, c.height, 6, 1]} />
                    <meshPhysicalMaterial
                        color={color}
                        emissive={color}
                        emissiveIntensity={0.2}
                        transparent
                        opacity={0.75}
                        roughness={0}
                        metalness={0.1}
                        transmission={0.5}
                        ior={1.8}
                    />
                </mesh>
            ))}
            {/* Center glow */}
            <pointLight color={color} intensity={3} distance={500 * scale} />
        </group>
    );
};

export default CrystalStructure;
