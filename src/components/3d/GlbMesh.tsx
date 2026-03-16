import React, { useMemo, useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Global singleton cache for parsed GLB assets
const g_glbAssetCache: Record<string, { scene: THREE.Group; pointCloudGeo?: THREE.BufferGeometry }> = {};

interface GlbMeshProps {
    glbBase64: string;
    cacheKey?: string;   // Unique ID/Name to avoid using huge base64 as cache key
    position?: [number, number, number];
    scale?: number;
    color?: string;
    faces?: number;      // Face count from Shape3D metadata
    maxMeshes?: number;   // Current total mesh count on sphere (for perf decision)
}

/**
 * Renders a GLB mesh from base64 data.
 */
const GlbMesh: React.FC<GlbMeshProps> = ({
    glbBase64,
    cacheKey,
    position = [0, 0, 0],
    scale = 1,
    color,
    faces = 0,
    maxMeshes = 0,
}) => {
    const groupRef = useRef<THREE.Group>(null);
    const [loadedScene, setLoadedScene] = useState<THREE.Group | null>(null);
    const [pointCloudGeo, setPointCloudGeo] = useState<THREE.BufferGeometry | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [entryScale, setEntryScale] = useState(0); // For scale-up effect
    
    // Stable cache key
    const effectiveKey = useMemo(() => cacheKey || (glbBase64 ? glbBase64.substring(0, 32) : 'none'), [cacheKey, glbBase64]);

    // Decision: mesh vs point cloud
    const usePointCloud = faces > 500_000 || maxMeshes > 50;

    useEffect(() => {
        if (!glbBase64) return;

        // 1. Check Cache
        if (g_glbAssetCache[effectiveKey]) {
            const cached = g_glbAssetCache[effectiveKey];
            if (usePointCloud && cached.pointCloudGeo) {
                setPointCloudGeo(cached.pointCloudGeo);
            } else if (!usePointCloud) {
                const cloned = cached.scene.clone();
                if (color) {
                    cloned.traverse((child) => {
                        if (child instanceof THREE.Mesh && child.material) {
                            const mat = (Array.isArray(child.material) ? child.material[0] : child.material) as THREE.MeshStandardMaterial;
                            const newMat = mat.clone();
                            newMat.color.lerp(new THREE.Color(color), 0.3);
                            newMat.emissive = new THREE.Color(color);
                            newMat.emissiveIntensity = 0.4;
                            child.material = newMat;
                        }
                    });
                }
                setLoadedScene(cloned);
            }
            setIsLoading(false);
            return;
        }

        // 2. Load and Parse
        setIsLoading(true);
        try {
            const binary = atob(glbBase64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            const buffer = bytes.buffer;

            const loader = new GLTFLoader();
            loader.parse(buffer, '', (gltf) => {
                const model = gltf.scene;

                // Recalculate normals for consistent lighting (Shape3D meshes can have weird normals)
                model.traverse((child) => {
                    if (child instanceof THREE.Mesh && child.geometry) {
                        child.geometry.computeVertexNormals();
                    }
                });

                // Normalize scale: target size = 250 units
                const box = new THREE.Box3().setFromObject(model);
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z);
                const normalizedScale = maxDim > 0 ? (250 * scale) / maxDim : scale;
                model.scale.setScalar(normalizedScale);

                // Bottom-align to Y=0
                const box2 = new THREE.Box3().setFromObject(model);
                model.position.y -= box2.min.y;

                // Normalize and Apply Materials
                const meshColor = color || '#ffffff';
                if (usePointCloud) {
                    const geo = meshToPointCloudGeometry(model, 5000);
                    g_glbAssetCache[effectiveKey] = { scene: model, pointCloudGeo: geo };
                    setPointCloudGeo(geo);
                } else {
                    model.traverse((child) => {
                        if (child instanceof THREE.Mesh && child.material) {
                            const origMat = (Array.isArray(child.material) ? child.material[0] : child.material) as THREE.MeshStandardMaterial;
                            const newMat = origMat.clone();
                            
                            // If the original material is too dark (typical of some generator outputs), 
                            // blend it with the target color to ensure visibility.
                            const blendFactor = color ? 0.3 : 0.0;
                            newMat.color.lerp(new THREE.Color(meshColor), blendFactor);
                            
                            // Always add an emissive glow to prevent "black object" look in space
                            newMat.emissive = new THREE.Color(meshColor);
                            newMat.emissiveIntensity = color ? 0.5 : 0.2;
                            newMat.roughness = 0.3;
                            newMat.metalness = 0.7;
                            
                            child.material = newMat;
                        }
                    });
                    g_glbAssetCache[effectiveKey] = { scene: model };
                    setLoadedScene(model.clone());
                }
                setIsLoading(false);
            }, (error) => {
                console.error('[GlbMesh] Parse error:', error);
                setIsLoading(false);
            });
        } catch (e) {
            console.error('[GlbMesh] Base64 error:', e);
            setIsLoading(false);
        }
    }, [glbBase64, effectiveKey, scale, color, usePointCloud]);

    // Entry animation
    useFrame((_state, delta) => {
        if (groupRef.current && !isLoading) {
            if (entryScale < 1) {
                const next = Math.min(1, entryScale + delta * 3); // Faster pop-in
                setEntryScale(next);
                groupRef.current.scale.setScalar(next);
            }
            groupRef.current.rotation.y += 0.002;
        }
    });

    return (
        <group ref={groupRef} position={position} scale={[0,0,0]}>
            {isLoading ? (
                <mesh>
                    <icosahedronGeometry args={[60 * scale, 1]} />
                    <meshBasicMaterial color="#00ffcc" wireframe transparent opacity={0.4} />
                </mesh>
            ) : usePointCloud && pointCloudGeo ? (
                <points geometry={pointCloudGeo}>
                    <pointsMaterial
                        size={4 * scale}
                        color={color || '#00ffcc'}
                        transparent
                        opacity={0.85}
                        sizeAttenuation
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                    />
                </points>
            ) : loadedScene ? (
                <primitive object={loadedScene} />
            ) : null}
        </group>
    );
};

function meshToPointCloudGeometry(model: THREE.Group, maxPoints: number = 5000): THREE.BufferGeometry {
    const allVertices: number[] = [];
    model.traverse((child) => {
        if (child instanceof THREE.Mesh && child.geometry) {
            const positions = child.geometry.attributes.position;
            if (positions) {
                for (let i = 0; i < positions.count; i++) {
                    allVertices.push(positions.getX(i), positions.getY(i), positions.getZ(i));
                }
            }
        }
    });
    const totalVertices = allVertices.length / 3;
    const stride = Math.max(1, Math.floor(totalVertices / maxPoints));
    const sampledPositions: number[] = [];
    for (let i = 0; i < totalVertices; i += stride) {
        sampledPositions.push(allVertices[i * 3], allVertices[i * 3 + 1], allVertices[i * 3 + 2]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(sampledPositions, 3));
    return geometry;
}

export default GlbMesh;
