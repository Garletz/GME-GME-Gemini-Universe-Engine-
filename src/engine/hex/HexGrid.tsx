import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import * as h3 from 'h3-js';
import { useAgentStore } from '../../store/agentStore';

// Converts latitude and longitude to 3D Cartesian coordinates
function latLngToVector3(lat: number, lng: number, radius: number) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lng + 180) * (Math.PI / 180);

    const x = -(radius * Math.sin(phi) * Math.cos(theta));
    const y = (radius * Math.cos(phi));
    const z = (radius * Math.sin(phi) * Math.sin(theta));

    return new THREE.Vector3(x, y, z);
}

const WORLD_RADIUS = 2000;

const HexGrid = ({
    gridColor = '#00ff40',
}: {
    gridColor?: string;
    surfaceTexture?: string; // Kept for prop compatibility
}) => {
    const meshRef = useRef<THREE.Mesh>(null); // Sphere

    const nodeElevations = useAgentStore(state => state.nodeElevations);
    const setGridNodes = useAgentStore(state => state.setGridNodes);

    const H3_RESOLUTION = 2; // Resolution 2 provides exactly 5,882 cells

    // 1. Uber H3 Grid generation (Sphere)
    const { hexBufferGeo, hexLinesGeo, hexCells } = useMemo(() => {
        const res0Cells = h3.getRes0Cells();
        const allCells = res0Cells.flatMap(c => h3.cellToChildren(c, H3_RESOLUTION));

        const generatedPositions: number[] = [];
        const generatedNormals: number[] = [];
        const generatedColors: number[] = [];
        const linePositions: number[] = [];
        const cells: any[] = [];

        const baseCol = new THREE.Color(gridColor).multiplyScalar(0.4);

        allCells.forEach((cellId, index) => {
            const [centerLat, centerLng] = h3.cellToLatLng(cellId);
            const elevationAmount = (nodeElevations[index] || 0) * 80;
            const cellRadius = WORLD_RADIUS + elevationAmount;

            let cellCenter = latLngToVector3(centerLat, centerLng, cellRadius);
            const boundaryVertices = h3.cellToBoundary(cellId);
            const cellOuterPoints = boundaryVertices.map(([lat, lng]) => latLngToVector3(lat, lng, cellRadius));

            const normal = cellCenter.clone().normalize();
            const gapSize = 8;
            const scaledPoints = cellOuterPoints.map(p => {
                const dirToCenter = cellCenter.clone().sub(p).normalize();
                return p.clone().add(dirToCenter.multiplyScalar(gapSize));
            });

            const flatCenter = cellCenter.clone();
            const vertStart = generatedPositions.length / 3;

            for (let i = 0; i < scaledPoints.length; i++) {
                const nextI = (i + 1) % scaledPoints.length;
                const p2 = scaledPoints[i];
                const p3 = scaledPoints[nextI];

                generatedPositions.push(flatCenter.x, flatCenter.y, flatCenter.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
                generatedNormals.push(normal.x, normal.y, normal.z, normal.x, normal.y, normal.z, normal.x, normal.y, normal.z);
                generatedColors.push(baseCol.r, baseCol.g, baseCol.b, baseCol.r, baseCol.g, baseCol.b, baseCol.r, baseCol.g, baseCol.b);
                linePositions.push(p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
            }

            const vertCount = (generatedPositions.length / 3) - vertStart;
            cells.push({ center: cellCenter, vertStart, vertCount });
        });

        const bufferGeo = new THREE.BufferGeometry();
        bufferGeo.setAttribute('position', new THREE.Float32BufferAttribute(generatedPositions, 3));
        bufferGeo.setAttribute('normal', new THREE.Float32BufferAttribute(generatedNormals, 3));
        bufferGeo.setAttribute('color', new THREE.Float32BufferAttribute(generatedColors, 3));

        const linesGeo = new THREE.BufferGeometry();
        linesGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));

        return { hexBufferGeo: bufferGeo, hexLinesGeo: linesGeo, hexCells: cells };
    }, [gridColor, nodeElevations]);


    useEffect(() => {
        const nodes: [number, number, number][] = [];
        hexCells.forEach((cell: any) => nodes.push([cell.center.x, cell.center.y, cell.center.z]));
        setGridNodes(nodes);
    }, [hexCells, setGridNodes]);

    useFrame((state) => {
        if (meshRef.current) {
            (meshRef.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.05 + Math.sin(state.clock.elapsedTime * 0.5) * 0.03;
        }
    });

    return (
        <group>
            {/* 1. MAIN HEX SHELL (SPHERE) */}
            <mesh ref={meshRef} geometry={hexBufferGeo}>
                <meshStandardMaterial
                    vertexColors
                    transparent
                    opacity={0.4}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                />
            </mesh>
            <lineSegments geometry={hexLinesGeo}>
                <lineBasicMaterial color={gridColor} transparent opacity={0.2} blending={THREE.AdditiveBlending} />
            </lineSegments>
        </group>
    );
};

export default HexGrid;
export { WORLD_RADIUS };
