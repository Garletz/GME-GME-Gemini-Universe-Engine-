// ============================================
// WarpTransition — Immersive tunnel warp effect
// ============================================
import React, { useRef, useMemo } from 'react';
import { motion } from 'framer-motion';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';

interface WarpTransitionProps {
    color: string;
    direction: 'in' | 'out';
    onComplete?: () => void;
}

const DURATION = 1.2; // seconds

const WarpTunnel: React.FC<{ color: string; direction: 'in' | 'out' }> = ({ color, direction }) => {
    const ringsRef = useRef<THREE.Group>(null);
    const particlesRef = useRef<THREE.Points>(null);
    const startTime = useRef(0);

    const RING_COUNT = 30;

    const rings = useMemo(() =>
        Array.from({ length: RING_COUNT }, (_, i) => ({
            z: -i * 80,
            radius: 60 + Math.random() * 60,
            speed: 0.3 + Math.random() * 0.5,
        })), []);

    const particleGeo = useMemo(() => {
        const count = 600;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const r = 30 + Math.random() * 120;
            positions[i * 3] = Math.cos(angle) * r;
            positions[i * 3 + 1] = Math.sin(angle) * r;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 2000;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        return geo;
    }, []);

    useFrame(({ clock }) => {
        if (startTime.current === 0) startTime.current = clock.elapsedTime;
        const t = clock.elapsedTime - startTime.current;
        const progress = t / DURATION;

        if (ringsRef.current) {
            const speed = direction === 'in' ? 300 : -300;
            ringsRef.current.position.z = progress * speed;
            ringsRef.current.rotation.z = progress * 2;
        }
        if (particlesRef.current) {
            (particlesRef.current.material as THREE.PointsMaterial).opacity =
                direction === 'in'
                    ? Math.min(1, progress * 3)
                    : Math.max(0, 1 - progress * 2);
        }
    });

    return (
        <>
            <group ref={ringsRef}>
                {rings.map((ring, i) => (
                    <mesh key={i} position={[0, 0, ring.z]} rotation={[Math.PI / 2, 0, 0]}>
                        <torusGeometry args={[ring.radius, 1.5, 8, 48]} />
                        <meshBasicMaterial
                            color={color}
                            transparent
                            opacity={0.6 - i * 0.015}
                            blending={THREE.AdditiveBlending}
                            depthWrite={false}
                        />
                    </mesh>
                ))}
            </group>

            <points ref={particlesRef} geometry={particleGeo}>
                <pointsMaterial
                    color={color}
                    size={4}
                    transparent
                    opacity={0}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                    sizeAttenuation
                />
            </points>

            {/* Center flash */}
            <mesh>
                <planeGeometry args={[1000, 1000]} />
                <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.08}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                />
            </mesh>
        </>
    );
};

const WarpTransition: React.FC<WarpTransitionProps> = ({ color, direction, onComplete }) => {
    return (
        <motion.div
            style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#000' }}
            initial={{ opacity: direction === 'in' ? 0 : 1 }}
            animate={{ opacity: direction === 'in' ? 1 : 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION, ease: 'easeInOut' }}
            onAnimationComplete={onComplete}
        >
            <Canvas
                camera={{ position: [0, 0, 200], fov: 90, near: 0.1, far: 5000 }}
                style={{ width: '100%', height: '100%' }}
                gl={{ antialias: false }}
            >
                <WarpTunnel color={color} direction={direction} />
            </Canvas>
        </motion.div>
    );
};

export default WarpTransition;
