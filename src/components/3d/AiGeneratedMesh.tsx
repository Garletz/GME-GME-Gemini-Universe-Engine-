import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface AiGeneratedMeshProps {
    position?: [number, number, number];
    scale?: number;
    points3D?: [number, number, number, number, number, number][]; // [x,y,z, r,g,b]
}

const AiGeneratedMesh: React.FC<AiGeneratedMeshProps> = ({
    position = [0, 0, 0],
    scale = 1,
    points3D = []
}) => {
    const pointsRef = useRef<THREE.Points>(null);

    // Si on a pas encore reçu le point cloud (temps de génération), on affiche un loader temporaire
    const isLoading = points3D.length === 0;

    const geometry = useMemo(() => {
        const geo = new THREE.BufferGeometry();
        if (points3D.length > 0) {
            const positions = new Float32Array(points3D.length * 3);
            const colors = new Float32Array(points3D.length * 3);

            points3D.forEach((pt, i) => {
                // pt: [x, y, z, r, g, b] (RGB de 0 à 1)
                positions[i * 3] = pt[0] * scale;
                positions[i * 3 + 1] = pt[1] * scale;
                positions[i * 3 + 2] = pt[2] * scale;

                colors[i * 3] = pt[3] || 1;
                colors[i * 3 + 1] = pt[4] || 1;
                colors[i * 3 + 2] = pt[5] || 1;
            });

            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            geo.computeBoundingSphere();
        }
        return geo;
    }, [points3D, scale]);

    // Légère rotation continue
    useFrame((state) => {
        if (pointsRef.current && !isLoading) {
            pointsRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.2) * 0.1;
        }
    });

    return (
        <group position={position}>
            {isLoading ? (
                // Hologram Loader en attendant le retour de Imagen
                <mesh>
                    <octahedronGeometry args={[20 * scale, 0]} />
                    <meshBasicMaterial color="#00ffff" wireframe transparent opacity={0.5} />
                </mesh>
            ) : (
                <points ref={pointsRef} geometry={geometry}>
                    <pointsMaterial
                        size={6 * scale}
                        vertexColors
                        transparent
                        opacity={0.9}
                        sizeAttenuation
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                    />
                </points>
            )}
        </group>
    );
};

export default AiGeneratedMesh;
