// ============================================
// AgentCameraFeed — Captures 3 perspectives at 1024x576 (16:9) @ 1 FPS
// Stores a list of base64 images in the agent store
// ============================================
import React from 'react';
import * as THREE from 'three';
import { useThree, useFrame } from '@react-three/fiber';
import { useAgentStore } from '../../store/agentStore';

const WIDTH = 640;
const HEIGHT = 360;
const CAPTURE_INTERVAL = 3.0; // Capturer toutes les 3s pour éviter de saturer le GPU

const AgentCameraFeed: React.FC = () => {
    const { gl, scene, camera: mainCamera } = useThree();
    const isActive = useAgentStore((s) => s.isActive);
    const setMultiPOV = useAgentStore((s) => s.setMultiPOV);

    // Render target and buffers
    const renderTarget = React.useRef(new THREE.WebGLRenderTarget(WIDTH, HEIGHT));
    const buffer = React.useRef(new Uint8Array(WIDTH * HEIGHT * 4));

    // Canvas for conversion
    const canvas2d = React.useRef<HTMLCanvasElement | null>(null);
    const ctx2d = React.useRef<CanvasRenderingContext2D | null>(null);
    const tempCanvas = React.useRef<HTMLCanvasElement | null>(null);
    const tempCtx = React.useRef<CanvasRenderingContext2D | null>(null);
    const lastCapture = React.useRef(0);

    // Secondary cameras for multi-POV
    const sideCameras = React.useRef<THREE.PerspectiveCamera[]>([]);

    React.useEffect(() => {
        canvas2d.current = document.createElement('canvas');
        canvas2d.current.width = WIDTH;
        canvas2d.current.height = HEIGHT;
        ctx2d.current = canvas2d.current.getContext('2d', { willReadFrequently: true });

        tempCanvas.current = document.createElement('canvas');
        tempCanvas.current.width = WIDTH;
        tempCanvas.current.height = HEIGHT;
        tempCtx.current = tempCanvas.current.getContext('2d', { willReadFrequently: true });

        // Initialize 3 cams (Left, Center, Right)
        for (let i = 0; i < 3; i++) {
            const cam = new THREE.PerspectiveCamera(65, WIDTH / HEIGHT, 1, 20000);
            sideCameras.current.push(cam);
        }

        return () => { renderTarget.current.dispose(); };
    }, []);

    useFrame(({ clock }) => {
        if (!isActive) return;
        if (!canvas2d.current || !ctx2d.current || !tempCanvas.current || !tempCtx.current) return;

        const elapsed = clock.elapsedTime;
        if (elapsed - lastCapture.current < CAPTURE_INTERVAL) return;

        // Safety check for WebGL context
        if (gl.getContext().isContextLost()) {
            console.warn('[DataVerse] WebGL Context Lost. Skipping capture.');
            return;
        }

        lastCapture.current = elapsed;

        const capturedViews: string[] = [];

        // Capture order: Center (1), then Left (0), then Right (2)
        // This puts Center at index 0 for snapshots[0] used in dream()
        const camOrder = [1, 0, 2];

        camOrder.forEach((camIdx) => {
            const cam = sideCameras.current[camIdx];
            cam.position.copy(mainCamera.position);
            cam.quaternion.copy(mainCamera.quaternion);

            // Apply rotation offsets: Left (-35deg), Center (0), Right (+35deg)
            const angleOffset = (camIdx - 1) * (35 * (Math.PI / 180));
            cam.rotateY(angleOffset);

            // Render
            const prevRT = gl.getRenderTarget();
            gl.setRenderTarget(renderTarget.current);
            gl.clear();
            gl.render(scene, cam);
            gl.setRenderTarget(prevRT);

            // Read pixels
            gl.readRenderTargetPixels(renderTarget.current, 0, 0, WIDTH, HEIGHT, buffer.current);

            // Flip Y and encode
            const imgData = new ImageData(new Uint8ClampedArray(buffer.current.buffer), WIDTH, HEIGHT);
            tempCtx.current!.putImageData(imgData, 0, 0);
            ctx2d.current!.save();
            ctx2d.current!.translate(0, HEIGHT);
            ctx2d.current!.scale(1, -1);
            ctx2d.current!.drawImage(tempCanvas.current!, 0, 0);
            ctx2d.current!.restore();

            capturedViews.push(canvas2d.current!.toDataURL('image/jpeg', 0.75).split(',')[1]);
        });

        setMultiPOV(capturedViews);
    });

    return null;
};

export default AgentCameraFeed;
