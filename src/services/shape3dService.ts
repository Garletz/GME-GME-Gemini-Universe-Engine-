// ============================================
// shape3dService — Shape3D Pipeline Frontend Orchestrator
// Calls the backend pipeline and caches GLB results
// ============================================
import { useAgentStore } from '../store/agentStore';

export interface Shape3DObject {
    name: string;
    glb_base64: string;
    vertices: number;
    faces: number;
    isolated_image_base64?: string;
}

export interface Shape3DPipelineResult {
    objects: Shape3DObject[];
    total_detected: number;
    total_generated: number;
}

/**
 * Trigger the full Shape3D pipeline:
 * Blueprint → NanoBanana2 Vision → Isolated Images → Shape3D VM → GLB meshes
 * 
 * Called once after the Celestial Blueprint is generated.
 * Results are cached in the agent store for reuse by the Architect.
 */
export async function triggerShape3DPipeline(
    blueprintBase64: string,
    theme: string,
    objectIndex: number = 0
): Promise<Shape3DPipelineResult | null> {
    const store = useAgentStore.getState();
    const gatewayUrl = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:8080';

    store.setShape3dStatus('analyzing');
    store.logAction(`🔮 Analyzing Blueprint object #${objectIndex} with NanoBanana 2...`);

    try {
        const response = await fetch(`${gatewayUrl}/api/architect/shape3d-pipeline`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                blueprint_image: blueprintBase64,
                theme,
                object_index: objectIndex,
            }),
        });

        if (!response.ok) {
            const errText = await response.text();
            store.logAction(`❌ Shape3D pipeline failed: ${response.status}`);
            store.setShape3dStatus('error');
            console.error('[Shape3D] Pipeline error:', errText);
            return null;
        }

        const data: Shape3DPipelineResult = await response.json();

        // Cache each GLB in the store for reuse
        store.setShape3dStatus('generating');
        for (const obj of data.objects) {
            store.cacheGlbMesh(obj.name, {
                glb_base64: obj.glb_base64,
                vertices: obj.vertices,
                faces: obj.faces,
            });
            
            // Set first isolated image as "isolated vision" for UI feedback
            if (obj.isolated_image_base64) {
                store.setIsolatedVision(obj.isolated_image_base64);
            }
            
            store.logAction(`🧊 3D mesh ready: "${obj.name}" (${obj.vertices} vertices, ${obj.faces} faces)`);
        }

        store.setShape3dStatus('done');
        store.logAction(
            `✅ Shape3D pipeline complete: ${data.total_generated} objects generated ` +
            `(available for spawn_glb_mesh)`
        );

        return data;
    } catch (err: any) {
        console.error('[Shape3D] Pipeline failed:', err);
        store.logAction(`❌ Shape3D pipeline error: ${err.message}`);
        store.setShape3dStatus('error');
        return null;
    }
}

/**
 * Get the list of available GLB mesh names from the cache.
 * Used by the SYSTEM_PROMPT to tell the Architect what assets are available.
 */
export function getAvailableGlbNames(): string[] {
    const store = useAgentStore.getState();
    return Object.keys(store.glbMeshCache);
}
