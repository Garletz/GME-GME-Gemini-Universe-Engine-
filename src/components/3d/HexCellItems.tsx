// ============================================
// HexCellItems — Interactive items on hex grid nodes
// ============================================
import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getGeodesicVertices } from '../../engine/hex/GeodesicMath';
import type { CellData } from '../../types';

const WORLD_RADIUS = 2000;

export type { CellData };

interface HexCellItemsProps {
    items: CellData[];
    gridColor: string;
    onItemClick?: (item: CellData) => void;
    selectedId?: string | null;
}

const TYPE_COLORS: Record<CellData['type'], string> = {
    data: '#38bdf8',
    note: '#fbbf24',
    link: '#a78bfa',
    image: '#34d399',
    code: '#f472b6',
    chart: '#fb923c',
};

const TYPE_ICONS: Record<CellData['type'], string> = {
    data: '◈', note: '✎', link: '⊕', image: '⬡', code: '⟨⟩', chart: '▲',
};

const HexCellItem: React.FC<{
    item: CellData;
    position: THREE.Vector3;
    normal: THREE.Vector3;
    isSelected: boolean;
    onClick: () => void;
}> = ({ item, position, normal, isSelected, onClick }) => {
    const color = TYPE_COLORS[item.type] || '#ffffff';
    const elevated = position.clone().addScaledVector(normal, isSelected ? 80 : 40);

    // Calculate rotation to align with normal
    const quaternion = useMemo(() => {
        const q = new THREE.Quaternion();
        q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal.clone().normalize());
        return q;
    }, [normal]);

    return (
        <group
            position={elevated}
            quaternion={quaternion}
            onClick={(e) => { e.stopPropagation(); onClick(); }}
        >
            {/* Base hexagon marker */}
            <mesh>
                <cylinderGeometry args={[20, 20, 8, 6]} />
                <meshStandardMaterial
                    color={color}
                    emissive={color}
                    emissiveIntensity={isSelected ? 0.8 : 0.3}
                    roughness={0.2}
                    metalness={0.6}
                />
            </mesh>
            {/* Vertical glow pillar */}
            <mesh position={[0, 30, 0]}>
                <cylinderGeometry args={[3, 3, 60, 4]} />
                <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={isSelected ? 0.9 : 0.4}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </mesh>
            {/* Top sphere node */}
            <mesh position={[0, 60, 0]}>
                <sphereGeometry args={[isSelected ? 18 : 12, 10, 10]} />
                <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.9}
                    blending={THREE.AdditiveBlending}
                />
            </mesh>
            {isSelected && (
                <pointLight color={color} intensity={3} distance={400} position={[0, 60, 0]} />
            )}
        </group>
    );
};

const HexCellItems: React.FC<HexCellItemsProps> = ({
    items,
    onItemClick,
    selectedId,
}) => {
    const vertices = useMemo(() => getGeodesicVertices(WORLD_RADIUS, 10), []);

    return (
        <group>
            {items.map((item) => {
                const idx = item.nodeIndex % vertices.length;
                const vertex = vertices[idx];
                if (!vertex) return null;
                return (
                    <HexCellItem
                        key={item.id}
                        item={item}
                        position={vertex.pos}
                        normal={vertex.normal}
                        isSelected={selectedId === item.id}
                        onClick={() => onItemClick?.(item)}
                    />
                );
            })}
        </group>
    );
};

export default HexCellItems;
