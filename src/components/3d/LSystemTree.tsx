// ============================================
// LSystemTree — Procedural L-System tree
// ============================================
import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface LSystemTreeProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
    axiom?: string;
    iterations?: number;
    customRules?: Record<string, string>;
}

interface Branch {
    start: THREE.Vector3;
    end: THREE.Vector3;
    depth: number;
}

const DEFAULT_AXIOM = 'F';
const ANGLE_DEG = 25;

function generateLSystem(axiom: string, iterations: number, rules: Record<string, string>): string {
    let result = axiom;
    for (let i = 0; i < Math.min(iterations, 5); i++) {
        result = result.split('').map((c) => rules[c] || c).join('');
        if (result.length > 100000) break; // Higher safety cap
    }
    return result;
}

function drawLSystem(sentence: string, scale: number): Branch[] {
    const branches: Branch[] = [];
    const stack: { pos: THREE.Vector3; dir: THREE.Vector3; up: THREE.Vector3; depth: number }[] = [];
    const ANGLE = (ANGLE_DEG * Math.PI) / 180;
    const STEP = 60 * scale;

    let pos = new THREE.Vector3(0, 0, 0);
    let dir = new THREE.Vector3(0, 1, 0);
    let up = new THREE.Vector3(0, 0, 1);
    let depth = 0;

    const rotate = (axis: THREE.Vector3, angle: number) => {
        const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
        dir.applyQuaternion(q);
        up.applyQuaternion(q);
    };

    for (const c of sentence) {
        switch (c) {
            case 'F': {
                const next = pos.clone().addScaledVector(dir, STEP);
                branches.push({ start: pos.clone(), end: next, depth });
                pos = next;
                break;
            }
            case '+': rotate(up, ANGLE); break;
            case '-': rotate(up, -ANGLE); break;
            case '[': stack.push({ pos: pos.clone(), dir: dir.clone(), up: up.clone(), depth }); depth++; break;
            case ']':
                if (stack.length) { const s = stack.pop()!; pos = s.pos; dir = s.dir; up = s.up; depth = s.depth; }
                break;
        }
    }
    return branches;
}

const LSystemTree: React.FC<LSystemTreeProps> = ({
    position = [0, 0, 0],
    scale = 1,
    color = '#22c55e',
    axiom = DEFAULT_AXIOM,
    iterations = 3,
    customRules = { F: 'FF+[+F-F-F]-[-F+F+F]' }
}) => {
    const groupRef = useRef<THREE.Group>(null);

    const geometry = useMemo(() => {
        const sentence = generateLSystem(axiom || DEFAULT_AXIOM, iterations || 3, customRules);
        const branches = drawLSystem(sentence, scale);
        const positions: number[] = [];
        branches.forEach((b) => {
            positions.push(b.start.x, b.start.y, b.start.z);
            positions.push(b.end.x, b.end.y, b.end.z);
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        return geo;
    }, [axiom, iterations, scale]);

    useFrame(({ clock }) => {
        if (groupRef.current) {
            groupRef.current.rotation.y = clock.elapsedTime * 0.08;
        }
    });

    return (
        <group ref={groupRef} position={new THREE.Vector3(...position)}>
            <lineSegments geometry={geometry}>
                <lineBasicMaterial
                    color={color}
                    transparent
                    opacity={0.85}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </lineSegments>
        </group>
    );
};

export default LSystemTree;
