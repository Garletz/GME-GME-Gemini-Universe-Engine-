// ============================================
// MathBridge — Renders all MathPrimitives from the store
// (points, lines, vectors, curves)
// ============================================
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useAgentStore } from '../../store/agentStore';
import type { MathPrimitive } from '../../types';

const PointMesh: React.FC<{ primitive: MathPrimitive }> = ({ primitive }) => {
    const geo = useMemo(() => {
        const g = new THREE.BufferGeometry();
        const positions = new Float32Array(primitive.points.flat());
        g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        return g;
    }, [primitive.points]);

    return (
        <group>
            <points geometry={geo}>
                <pointsMaterial
                    color={primitive.color}
                    size={18}
                    transparent
                    opacity={primitive.opacity ?? 1}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    sizeAttenuation
                />
            </points>
            {/* Glow sphere at each point */}
            {primitive.points.map((p, i) => (
                <mesh key={i} position={new THREE.Vector3(...p)}>
                    <sphereGeometry args={[12, 8, 8]} />
                    <meshBasicMaterial
                        color={primitive.color}
                        transparent
                        opacity={0.5}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                    />
                </mesh>
            ))}
        </group>
    );
};

const LineMesh: React.FC<{ primitive: MathPrimitive }> = ({ primitive }) => {
    const geo = useMemo(() => {
        const positions = new Float32Array(primitive.points.flat());
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        return g;
    }, [primitive.points]);

    const mat = useMemo(() => new THREE.LineBasicMaterial({
        color: primitive.color,
        transparent: true,
        opacity: primitive.opacity ?? 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    }), [primitive.color, primitive.opacity]);

    const lineObj = useMemo(() => new THREE.Line(geo, mat), [geo, mat]);

    return <primitive object={lineObj} />;
};

const VectorMesh: React.FC<{ primitive: MathPrimitive }> = ({ primitive }) => {
    if (primitive.points.length < 2) return null;
    const [start, end] = primitive.points;
    const dir = new THREE.Vector3(...end).sub(new THREE.Vector3(...start));
    const length = dir.length();
    const mid = new THREE.Vector3(...start).lerp(new THREE.Vector3(...end), 0.5);

    const geo = useMemo(() => {
        const g = new THREE.BufferGeometry();
        const pos = new Float32Array([...start, ...end]);
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        return g;
    }, [start, end]);

    const mat = useMemo(() => new THREE.LineBasicMaterial({
        color: primitive.color,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    }), [primitive.color]);

    const lineObj = useMemo(() => new THREE.Line(geo, mat), [geo, mat]);

    return (
        <group>
            <primitive object={lineObj} />
            {/* Arrow head cone */}
            <mesh
                position={new THREE.Vector3(...end)}
                quaternion={new THREE.Quaternion().setFromUnitVectors(
                    new THREE.Vector3(0, 1, 0),
                    dir.clone().normalize()
                )}
            >
                <coneGeometry args={[12, 40, 8]} />
                <meshBasicMaterial color={primitive.color} transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} />
            </mesh>
        </group>
    );
};

const CurveMesh: React.FC<{ primitive: MathPrimitive }> = ({ primitive }) => {
    const geo = useMemo(() => {
        if (primitive.points.length < 2) return new THREE.BufferGeometry();
        const pts = primitive.points.map((p) => new THREE.Vector3(...p));
        const curve = new THREE.CatmullRomCurve3(pts);
        const curvePoints = curve.getPoints(200);
        const positions: number[] = [];
        for (let i = 0; i < curvePoints.length - 1; i++) {
            const a = curvePoints[i], b = curvePoints[i + 1];
            positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        return g;
    }, [primitive.points]);

    return (
        <lineSegments geometry={geo}>
            <lineBasicMaterial
                color={primitive.color}
                transparent
                opacity={primitive.opacity ?? 0.85}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
            />
        </lineSegments>
    );
};

const MathBridge: React.FC = () => {
    const mathPrimitives = useAgentStore((s) => s.mathPrimitives);

    return (
        <group>
            {mathPrimitives.map((prim) => {
                switch (prim.type) {
                    case 'point': return <PointMesh key={prim.id} primitive={prim} />;
                    case 'line': return <LineMesh key={prim.id} primitive={prim} />;
                    case 'vector': return <VectorMesh key={prim.id} primitive={prim} />;
                    case 'curve': return <CurveMesh key={prim.id} primitive={prim} />;
                    default: return null;
                }
            })}
        </group>
    );
};

export default MathBridge;
