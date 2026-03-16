// ============================================
// PlasmaArc — Electric arc between two points
// ============================================
import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface PlasmaArcProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
    frequency?: number;
    targetPosition?: [number, number, number];
}

function buildArcPoints(
    start: THREE.Vector3,
    end: THREE.Vector3,
    segments: number,
    chaos: number,
    seed: number
): Float32Array {
    const positions = new Float32Array((segments + 1) * 3);
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const lerped = start.clone().lerp(end, t);
        // Noise displacement
        const n = seed + i;
        if (i > 0 && i < segments) {
            lerped.x += (Math.sin(n * 2.3) * 0.5 + Math.cos(n * 7.1) * 0.5) * chaos;
            lerped.y += (Math.sin(n * 5.7) * 0.5 + Math.cos(n * 1.9) * 0.5) * chaos;
            lerped.z += (Math.sin(n * 3.4) * 0.5 + Math.cos(n * 6.2) * 0.5) * chaos;
        }
        positions[i * 3] = lerped.x;
        positions[i * 3 + 1] = lerped.y;
        positions[i * 3 + 2] = lerped.z;
    }
    return positions;
}

const PlasmaArc: React.FC<PlasmaArcProps> = ({
    position = [0, 0, 0],
    scale = 1,
    color = '#eab308',
    frequency = 2.0,
    targetPosition,
}) => {
    const linesRef = useRef<THREE.Line[]>([]);
    const groupRef = useRef<THREE.Group>(null);
    const ARCS = 4;
    const SEGMENTS = 24;
    const LENGTH = 300 * scale;

    const start = useMemo(() => new THREE.Vector3(...position), [position]);
    const end = useMemo(() =>
        targetPosition
            ? new THREE.Vector3(...targetPosition)
            : new THREE.Vector3(position[0], position[1] + LENGTH, position[2]),
        [position, targetPosition, LENGTH]);

    const materialColor = color || '#eab308';

    const geos = useMemo(() =>
        Array.from({ length: ARCS }, () => new THREE.BufferGeometry()), []);

    const materials = useMemo(() =>
        Array.from({ length: ARCS }, (_, i) => new THREE.LineBasicMaterial({
            color: materialColor,
            transparent: true,
            opacity: 0.4 + i * 0.15,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })), [materialColor]);

    const lines = useMemo(() =>
        geos.map((geo, i) => new THREE.Line(geo, materials[i])), [geos, materials]);

    useFrame(({ clock }) => {
        const t = clock.elapsedTime * frequency;
        lines.forEach((line, i) => {
            const seed = t + i * 2.71;
            const chaos = LENGTH * 0.15;
            const positions = buildArcPoints(start, end, SEGMENTS, chaos, seed);
            line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        });
    });

    return (
        <group ref={groupRef}>
            {lines.map((line, i) => (
                <primitive key={i} object={line} />
            ))}
            {/* Glow at origin */}
            <mesh position={start}>
                <sphereGeometry args={[20 * scale, 8, 8]} />
                <meshBasicMaterial color={materialColor} transparent opacity={0.8} />
            </mesh>
            <pointLight position={[start.x, start.y, start.z]} color={materialColor} intensity={3} distance={600 * scale} />
        </group>
    );
};

export default PlasmaArc;
