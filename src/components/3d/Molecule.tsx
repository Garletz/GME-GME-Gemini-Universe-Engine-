// ============================================
// Molecule — 3D molecule from PubChem CID
// Fetches JSON data and renders atoms + bonds
// ============================================
import React, { useRef, useEffect, useState, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface MoleculeProps {
    position?: [number, number, number];
    scale?: number;
    cid?: string;
}

interface AtomData {
    x: number; y: number; z: number;
    element: string;
}

interface BondData {
    a1: number; a2: number; order: number;
}

const ELEMENT_COLORS: Record<string, string> = {
    H: '#ffffff', C: '#404040', N: '#3b82f6', O: '#ef4444',
    F: '#22c55e', Cl: '#22c55e', Br: '#a16207', S: '#eab308',
    P: '#f97316', default: '#a855f7',
};
const ELEMENT_RADIUS: Record<string, number> = {
    H: 15, C: 22, N: 20, O: 20, F: 18, Cl: 25, Br: 28, S: 26, default: 22,
};

const Molecule: React.FC<MoleculeProps> = ({
    position = [0, 0, 0],
    scale = 1,
    cid = '2519', // Caffeine default
}) => {
    const groupRef = useRef<THREE.Group>(null);
    const [atoms, setAtoms] = useState<AtomData[]>([]);
    const [bonds, setBonds] = useState<BondData[]>([]);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (!cid) return;
        const url = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/JSON`;

        fetch(url)
            .then((r) => r.json())
            .then((data) => {
                const compound = data?.PC_Compounds?.[0];
                if (!compound) { setError(true); return; }

                const conformer = compound.coords?.[0]?.conformers?.[0];
                const elements = compound.atoms?.element || [];
                const atomX = conformer?.x || [];
                const atomY = conformer?.y || [];
                const atomZ = conformer?.z || Array(atomX.length).fill(0);

                const ELEMENT_MAP: Record<number, string> = {
                    1: 'H', 6: 'C', 7: 'N', 8: 'O', 9: 'F', 15: 'P', 16: 'S', 17: 'Cl', 35: 'Br',
                };

                const newAtoms: AtomData[] = atomX.map((x: number, i: number) => ({
                    x: x * 60, y: (atomY[i] || 0) * 60, z: (atomZ[i] || 0) * 60,
                    element: ELEMENT_MAP[elements[i]] || 'C',
                }));

                const aids = compound.bonds?.aid1 || [];
                const aid2s = compound.bonds?.aid2 || [];
                const orders = compound.bonds?.order || [];
                const newBonds: BondData[] = aids.map((a1: number, i: number) => ({
                    a1: a1 - 1, a2: aid2s[i] - 1, order: orders[i] || 1,
                }));

                setAtoms(newAtoms);
                setBonds(newBonds);
            })
            .catch(() => setError(true));
    }, [cid]);

    // Fallback geometry if fetch fails
    const fallbackGeo = useMemo(() => {
        const atoms: AtomData[] = [
            { x: 0, y: 0, z: 0, element: 'C' },
            { x: 80, y: 0, z: 0, element: 'O' },
            { x: -80, y: 0, z: 0, element: 'N' },
            { x: 0, y: 80, z: 0, element: 'C' },
        ];
        return atoms;
    }, []);

    const displayAtoms = atoms.length > 0 ? atoms : (error ? fallbackGeo : []);

    useFrame(({ clock }) => {
        if (groupRef.current) {
            groupRef.current.rotation.y = clock.elapsedTime * 0.2;
            groupRef.current.rotation.x = Math.sin(clock.elapsedTime * 0.1) * 0.2;
        }
    });

    return (
        <group ref={groupRef} position={new THREE.Vector3(...position)} scale={scale}>
            {/* Atoms */}
            {displayAtoms.map((atom, i) => {
                const color = ELEMENT_COLORS[atom.element] || ELEMENT_COLORS.default;
                const r = (ELEMENT_RADIUS[atom.element] || ELEMENT_RADIUS.default);
                return (
                    <mesh key={i} position={[atom.x, atom.y, atom.z]}>
                        <sphereGeometry args={[r, 16, 16]} />
                        <meshPhongMaterial color={color} emissive={color} emissiveIntensity={0.2} shininess={80} />
                    </mesh>
                );
            })}
            {/* Bonds */}
            {bonds.map((bond, i) => {
                const a = displayAtoms[bond.a1];
                const b = displayAtoms[bond.a2];
                if (!a || !b) return null;
                const start = new THREE.Vector3(a.x, a.y, a.z);
                const end = new THREE.Vector3(b.x, b.y, b.z);
                const mid = start.clone().lerp(end, 0.5);
                const dir = end.clone().sub(start);
                const len = dir.length();
                const quat = new THREE.Quaternion().setFromUnitVectors(
                    new THREE.Vector3(0, 1, 0),
                    dir.clone().normalize()
                );
                return (
                    <mesh key={`bond-${i}`} position={mid} quaternion={quat}>
                        <cylinderGeometry args={[5, 5, len, 8]} />
                        <meshPhongMaterial color="#888" shininess={40} />
                    </mesh>
                );
            })}
        </group>
    );
};

export default Molecule;
