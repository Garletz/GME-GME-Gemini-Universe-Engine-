// ============================================
// UniversePortal — Animated portal ring in SpaceHub
// ============================================
import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import type { UniverseTheme } from '../../types';

interface UniversePortalProps {
    theme: UniverseTheme;
    onClick?: (theme: UniverseTheme) => void;
    isSelected?: boolean;
}

const UniversePortal: React.FC<UniversePortalProps> = ({ theme, onClick, isSelected }) => {
    const ringRef = useRef<THREE.Mesh>(null);
    const orbRef = useRef<THREE.Mesh>(null);
    const innerRef = useRef<THREE.Mesh>(null);
    const glowRef = useRef<THREE.Mesh>(null);

    useFrame(({ clock }) => {
        const t = clock.elapsedTime;
        if (ringRef.current) {
            ringRef.current.rotation.z = t * (isSelected ? 1.8 : 0.6);
            ringRef.current.rotation.x = Math.sin(t * 0.3) * 0.15;
        }
        if (innerRef.current) {
            innerRef.current.rotation.y = -t * 0.8;
        }
        if (orbRef.current) {
            orbRef.current.position.y = theme.position[1] + Math.sin(t * 1.2) * 0.3;
        }
        if (glowRef.current) {
            const mat = glowRef.current.material as THREE.MeshBasicMaterial;
            mat.opacity = (isSelected ? 0.4 : 0.15) + Math.sin(t * 2) * 0.05;
        }
    });

    const pos = new THREE.Vector3(...theme.position);

    return (
        <group
            position={pos}
            onClick={(e) => { e.stopPropagation(); onClick?.(theme); }}
        >
            {/* Outer ring */}
            <mesh ref={ringRef}>
                <torusGeometry args={[2.2, 0.08, 16, 80]} />
                <meshStandardMaterial
                    color={theme.portalColor}
                    emissive={theme.portalColor}
                    emissiveIntensity={isSelected ? 2.5 : 1.0}
                    roughness={0}
                    metalness={1}
                />
            </mesh>

            {/* Inner spinning ring */}
            <mesh ref={innerRef}>
                <torusGeometry args={[1.6, 0.04, 8, 60]} />
                <meshBasicMaterial
                    color={theme.portalEmissive}
                    transparent
                    opacity={0.8}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </mesh>

            {/* Portal face glow */}
            <mesh ref={glowRef}>
                <circleGeometry args={[2.1, 32]} />
                <meshBasicMaterial
                    color={theme.portalColor}
                    transparent
                    opacity={0.2}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    side={THREE.DoubleSide}
                />
            </mesh>

            {/* Center orb */}
            <mesh ref={orbRef}>
                <sphereGeometry args={[0.5, 16, 16]} />
                <meshBasicMaterial
                    color={theme.portalColor}
                    transparent
                    opacity={0.9}
                />
            </mesh>

            {/* Point light */}
            <pointLight
                color={theme.portalColor}
                intensity={isSelected ? 6 : 2}
                distance={12}
            />

            {/* Universe icon label */}
            <Text
                position={[0, -2.8, 0]}
                fontSize={0.6}
                color={theme.accentColor}
                anchorX="center"
                anchorY="middle"
                font={undefined}
            >
                {theme.icon} {theme.name}
            </Text>
            <Text
                position={[0, -3.5, 0]}
                fontSize={0.3}
                color={theme.gridColor}
                anchorX="center"
                anchorY="middle"
            >
                {theme.subtitle}
            </Text>
        </group>
    );
};

export default UniversePortal;
