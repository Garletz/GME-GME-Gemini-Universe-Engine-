// ============================================
// Tesseract — 4D Hypercube projected into 3D
// Rotating in 4D space for "N-Dimensions" universe
// ============================================
import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface TesseractProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
}

// 4D tesseract vertices
const VERTICES_4D: [number, number, number, number][] = [];
for (let i = 0; i < 16; i++) {
    VERTICES_4D.push([
        i & 1 ? 1 : -1,
        i & 2 ? 1 : -1,
        i & 4 ? 1 : -1,
        i & 8 ? 1 : -1,
    ]);
}

// Edges: connect vertices that differ in exactly one coordinate
const EDGES_4D: [number, number][] = [];
for (let a = 0; a < 16; a++) {
    for (let b = a + 1; b < 16; b++) {
        let diff = 0;
        for (let d = 0; d < 4; d++) {
            if ((a >> d & 1) !== (b >> d & 1)) diff++;
        }
        if (diff === 1) EDGES_4D.push([a, b]);
    }
}

function rotate4D(v: [number, number, number, number], t: number): [number, number, number, number] {
    // Rotate in XW plane
    const cosXW = Math.cos(t * 0.7);
    const sinXW = Math.sin(t * 0.7);
    const x = v[0] * cosXW - v[3] * sinXW;
    const w = v[0] * sinXW + v[3] * cosXW;

    // Rotate in YZ plane
    const cosYZ = Math.cos(t * 0.4);
    const sinYZ = Math.sin(t * 0.4);
    const y = v[1] * cosYZ - v[2] * sinYZ;
    const z = v[1] * sinYZ + v[2] * cosYZ;

    return [x, y, z, w];
}

function project4Dto3D(v: [number, number, number, number], w: number): THREE.Vector3 {
    const dist = 3;
    const scale = dist / (dist - v[3]);
    return new THREE.Vector3(v[0] * scale, v[1] * scale, v[2] * scale).multiplyScalar(w);
}

const Tesseract: React.FC<TesseractProps> = ({ position = [0, 0, 0], scale = 1, color = '#a855f7' }) => {
    const groupRef = useRef<THREE.Group>(null);
    const linesRef = useRef<THREE.LineSegments>(null);
    const innerRef = useRef<THREE.LineSegments>(null);

    const SIZE = 200 * scale;

    const geo = useMemo(() => new THREE.BufferGeometry(), []);
    const innerGeo = useMemo(() => new THREE.BufferGeometry(), []);

    useFrame(({ clock }) => {
        const t = clock.elapsedTime;
        if (!linesRef.current) return;

        const projected = VERTICES_4D.map((v) => {
            const rot = rotate4D(v, t);
            return project4Dto3D(rot, SIZE);
        });

        const positions: number[] = [];
        const innerPositions: number[] = [];

        EDGES_4D.forEach(([a, b]) => {
            // Outer (XYZ) edges
            const vA = projected[a];
            const vB = projected[b];
            // Detect "inner" cube by w coordinate (original)
            const isInner = VERTICES_4D[a][3] > 0 && VERTICES_4D[b][3] > 0;

            if (isInner) {
                innerPositions.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z);
            } else {
                positions.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z);
            }
        });

        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        innerGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerPositions, 3));

        if (groupRef.current) {
            groupRef.current.rotation.y = t * 0.1;
        }
    });

    return (
        <group ref={groupRef} position={new THREE.Vector3(...position)}>
            {/* Outer edges */}
            <lineSegments ref={linesRef} geometry={geo}>
                <lineBasicMaterial
                    color={color}
                    transparent
                    opacity={0.9}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </lineSegments>
            {/* Inner cube edges — brighter */}
            <lineSegments ref={innerRef} geometry={innerGeo}>
                <lineBasicMaterial
                    color={color}
                    transparent
                    opacity={1}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </lineSegments>
            {/* Center glow sphere */}
            <mesh>
                <sphereGeometry args={[SIZE * 0.08, 16, 16]} />
                <meshBasicMaterial color={color} transparent opacity={0.6} />
            </mesh>
        </group>
    );
};

export default Tesseract;
