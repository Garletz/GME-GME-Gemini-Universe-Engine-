// ============================================
// Nebula — Particle system billboard cloud
// ============================================
import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface NebulaProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
    density?: number;
}

const Nebula: React.FC<NebulaProps> = ({
    position = [0, 0, 0],
    scale = 1,
    color = '#6366f1',
    density = 3,
}) => {
    const pointsRef = useRef<THREE.Points>(null);
    const count = Math.floor(800 * density);
    const SIZE = 400 * scale;

    const { positions, colors, sizes } = useMemo(() => {
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const sizes = new Float32Array(count);
        const baseColor = new THREE.Color(color);

        for (let i = 0; i < count; i++) {
            // Gaussian-like distribution
            const r = SIZE * Math.pow(Math.random(), 0.5);
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);

            positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.4;
            positions[i * 3 + 2] = r * Math.cos(phi);

            const intensity = 0.4 + Math.random() * 0.6;
            colors[i * 3] = baseColor.r * intensity;
            colors[i * 3 + 1] = baseColor.g * intensity;
            colors[i * 3 + 2] = baseColor.b * intensity;

            sizes[i] = 4 + Math.random() * 18;
        }
        return { positions, colors, sizes };
    }, [count, SIZE, color]);

    const geometry = useMemo(() => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        return geo;
    }, [positions, colors, sizes]);

    useFrame(({ clock }) => {
        if (!pointsRef.current) return;
        pointsRef.current.rotation.y = clock.elapsedTime * 0.03;
        pointsRef.current.rotation.x = Math.sin(clock.elapsedTime * 0.01) * 0.1;
    });

    return (
        <points ref={pointsRef} position={new THREE.Vector3(...position)} geometry={geometry}>
            <pointsMaterial
                vertexColors
                size={6}
                transparent
                opacity={0.7}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
                sizeAttenuation
            />
        </points>
    );
};

export default Nebula;
