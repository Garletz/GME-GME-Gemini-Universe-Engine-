// ============================================
// GraphNetwork — Data node graph (pure-logic theme)
// ============================================
import React, { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface GraphNetworkProps {
    position?: [number, number, number];
    scale?: number;
    color?: string;
    complexity?: number;
}

const GraphNetwork: React.FC<GraphNetworkProps> = ({
    position = [0, 0, 0],
    scale = 1,
    color = '#38bdf8',
    complexity = 5,
}) => {
    const groupRef = useRef<THREE.Group>(null);
    const nodeCount = Math.floor(8 + complexity * 3);
    const S = 200 * scale;

    const { nodes, edges } = useMemo(() => {
        const nodes = Array.from({ length: nodeCount }, () => ({
            pos: new THREE.Vector3(
                (Math.random() - 0.5) * S * 2,
                (Math.random() - 0.5) * S,
                (Math.random() - 0.5) * S * 2
            ),
            size: (4 + Math.random() * 12) * scale,
        }));

        const edges: [number, number][] = [];
        // Connect each node to 2-4 nearest neighbors
        nodes.forEach((n, i) => {
            const dists = nodes
                .map((m, j) => ({ j, d: n.pos.distanceTo(m.pos) }))
                .filter(({ j }) => j !== i)
                .sort((a, b) => a.d - b.d)
                .slice(0, 2 + Math.floor(Math.random() * 2));
            dists.forEach(({ j }) => edges.push([i, j]));
        });

        return { nodes, edges };
    }, [nodeCount, S, scale]);

    const edgesGeo = useMemo(() => {
        const positions: number[] = [];
        edges.forEach(([a, b]) => {
            const pa = nodes[a].pos;
            const pb = nodes[b].pos;
            positions.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
        });
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        return geo;
    }, [nodes, edges]);

    useFrame(({ clock }) => {
        if (groupRef.current) {
            groupRef.current.rotation.y = clock.elapsedTime * 0.12;
        }
    });

    return (
        <group ref={groupRef} position={new THREE.Vector3(...position)}>
            {/* Edge lines */}
            <lineSegments geometry={edgesGeo}>
                <lineBasicMaterial
                    color={color}
                    transparent
                    opacity={0.4}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </lineSegments>
            {/* Nodes */}
            {nodes.map((node, i) => (
                <mesh key={i} position={node.pos}>
                    <sphereGeometry args={[node.size, 10, 10]} />
                    <meshBasicMaterial
                        color={color}
                        transparent
                        opacity={0.85}
                        blending={THREE.AdditiveBlending}
                    />
                </mesh>
            ))}
        </group>
    );
};

export default GraphNetwork;
