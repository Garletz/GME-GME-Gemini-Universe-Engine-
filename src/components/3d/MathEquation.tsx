// ============================================
// MathEquation — Parametric curve renderer
// spiral | helix | wave | torus_knot
// ============================================
import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface MathEquationProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
    equation?: string;
}

function buildCurvePoints(equation: string, scale: number, center: THREE.Vector3): THREE.Vector3[] {
    const points: THREE.Vector3[] = [];
    const S = scale * 100;

    switch (equation) {
        case 'spiral':
            for (let t = 0; t < 12; t += 0.05) {
                points.push(new THREE.Vector3(
                    center.x + Math.cos(t) * t * S * 0.18,
                    center.y + t * S * 0.05,
                    center.z + Math.sin(t) * t * S * 0.18
                ));
            }
            break;
        case 'helix':
            for (let t = 0; t < Math.PI * 6; t += 0.08) {
                points.push(new THREE.Vector3(
                    center.x + Math.cos(t) * S * 0.8,
                    center.y + t * S * 0.15,
                    center.z + Math.sin(t) * S * 0.8
                ));
            }
            break;
        case 'wave':
            for (let x = -S * 1.5; x < S * 1.5; x += S * 0.05) {
                points.push(new THREE.Vector3(
                    center.x + x,
                    center.y + Math.sin(x / (S * 0.3)) * S * 0.5,
                    center.z + Math.cos(x / (S * 0.5)) * S * 0.2
                ));
            }
            break;
        case 'torus_knot':
            for (let t = 0; t < Math.PI * 2; t += 0.02) {
                const p = 3, q = 2;
                const r = Math.cos(q * t) + 2;
                points.push(new THREE.Vector3(
                    center.x + r * Math.cos(p * t) * S * 0.5,
                    center.y + r * Math.sin(p * t) * S * 0.5,
                    center.z + Math.sin(q * t) * S * 0.5
                ));
            }
            break;
        default:
            for (let t = -Math.PI; t < Math.PI; t += 0.08) {
                points.push(new THREE.Vector3(
                    center.x + t * S * 0.5,
                    center.y + Math.sin(t * 3) * S * 0.3,
                    center.z
                ));
            }
    }
    return points;
}

const MathEquation: React.FC<MathEquationProps> = ({
    position = [0, 0, 0],
    scale = 1,
    color = '#c084fc',
    equation = 'spiral',
}) => {
    const groupRef = useRef<THREE.Group>(null);

    const center = useMemo(() => new THREE.Vector3(...position), [position]);

    const { geo, dotGeo } = useMemo(() => {
        const pts = buildCurvePoints(equation || 'spiral', scale, new THREE.Vector3(0, 0, 0));
        const curve = new THREE.CatmullRomCurve3(pts);
        const curvePoints = curve.getPoints(300);

        const positions = new Float32Array(curvePoints.length * 3 * 2);
        for (let i = 0; i < curvePoints.length - 1; i++) {
            const a = curvePoints[i], b = curvePoints[i + 1];
            positions[i * 6 + 0] = a.x; positions[i * 6 + 1] = a.y; positions[i * 6 + 2] = a.z;
            positions[i * 6 + 3] = b.x; positions[i * 6 + 4] = b.y; positions[i * 6 + 5] = b.z;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

        // Sample points along curve
        const dotPositions = new Float32Array(20 * 3);
        for (let i = 0; i < 20; i++) {
            const p = curve.getPoint(i / 19);
            dotPositions[i * 3] = p.x; dotPositions[i * 3 + 1] = p.y; dotPositions[i * 3 + 2] = p.z;
        }
        const dotGeo = new THREE.BufferGeometry();
        dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dotPositions, 3));

        return { geo, dotGeo };
    }, [equation, scale]);

    useFrame(({ clock }) => {
        if (groupRef.current) {
            groupRef.current.rotation.y = clock.elapsedTime * 0.15;
        }
    });

    return (
        <group ref={groupRef} position={center}>
            <lineSegments geometry={geo}>
                <lineBasicMaterial
                    color={color}
                    transparent
                    opacity={0.9}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </lineSegments>
            <points geometry={dotGeo}>
                <pointsMaterial
                    color={color}
                    size={8 * scale}
                    transparent
                    opacity={1}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </points>
        </group>
    );
};

export default MathEquation;
