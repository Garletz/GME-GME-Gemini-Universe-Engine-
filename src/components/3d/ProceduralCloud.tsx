// ============================================
// ProceduralCloud — Volumetric-like particle cloud
// ============================================
import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface ProceduralCloudProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
    density?: number;
}

const ProceduralCloud: React.FC<ProceduralCloudProps> = ({
    position = [0, 0, 0],
    scale = 1,
    color = '#a5f3fc',
    density = 3,
}) => {
    const groupRef = useRef<THREE.Group>(null);
    const count = Math.floor(200 * density);
    const SIZE = 120 * scale;

    const geometry = useMemo(() => {
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            // Ellipsoid distribution
            const u = Math.random();
            const v = Math.random();
            const r = SIZE * Math.cbrt(Math.random());
            const theta = 2 * Math.PI * u;
            const phi = Math.acos(2 * v - 1);
            positions[i * 3] = r * Math.sin(phi) * Math.cos(theta) * 1.8;
            positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.6;
            positions[i * 3 + 2] = r * Math.cos(phi) * 1.8;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        return geo;
    }, [count, SIZE]);

    useFrame(({ clock }) => {
        if (groupRef.current) {
            groupRef.current.rotation.y = clock.elapsedTime * 0.025;
        }
    });

    return (
        <group ref={groupRef} position={new THREE.Vector3(...position)}>
            <points geometry={geometry}>
                <pointsMaterial
                    color={color}
                    size={12 * scale}
                    transparent
                    opacity={0.5}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    sizeAttenuation
                />
            </points>
        </group>
    );
};

export default ProceduralCloud;
