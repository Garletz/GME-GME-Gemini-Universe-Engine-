import * as THREE from 'three';

export interface GeodesicVertex {
    index: number;
    pos: THREE.Vector3;
    normal: THREE.Vector3;
}

const vertexCache = new Map<string, GeodesicVertex[]>();

/**
 * Generates unique vertices from an Icosahedron geometry.
 * Used to create anchor points for the agent on the hex sphere.
 */
export function getGeodesicVertices(radius: number, detail: number): GeodesicVertex[] {
    const key = `${radius}-${detail}`;
    if (vertexCache.has(key)) return vertexCache.get(key)!;

    const geo = new THREE.IcosahedronGeometry(radius, detail);
    const posAttr = geo.attributes.position;

    const uniquePositions: THREE.Vector3[] = [];
    const hash = new Set<string>();

    for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const y = posAttr.getY(i);
        const z = posAttr.getZ(i);
        const k = `${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`;
        if (!hash.has(k)) {
            hash.add(k);
            uniquePositions.push(new THREE.Vector3(x, y, z));
        }
    }

    geo.dispose();

    const center = new THREE.Vector3(0, 0, 0);
    const result = uniquePositions.map((pos, index) => {
        const normal = pos.clone().sub(center).normalize();
        return { index, pos, normal };
    });

    vertexCache.set(key, result);
    return result;
}

/**
 * Returns indices of spaced-out vertices around a base point.
 */
export function getSpacedClusterIndices(
    baseIndex: number,
    count: number,
    vertices: GeodesicVertex[],
    spreadFactor = 8
): number[] {
    if (vertices.length === 0) return [];
    const startPos = vertices[baseIndex % vertices.length].pos;
    const sorted = [...vertices].sort(
        (a, b) => a.pos.distanceToSquared(startPos) - b.pos.distanceToSquared(startPos)
    );
    const list: number[] = [];
    for (let i = 0; i < count; i++) {
        let sortedIndex = i === 0 ? 0 : i * spreadFactor;
        if (sortedIndex >= sorted.length) sortedIndex = sorted.length - 1;
        list.push(sorted[sortedIndex].index);
    }
    return list;
}
