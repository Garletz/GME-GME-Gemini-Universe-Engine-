// ============================================
// geminiAgentService — Autonomous Agent Engine
// Architect (multimodal vision) + Narrator (Live API)
// ============================================
import * as THREE from 'three';
import { useAgentStore } from '../store/agentStore';
import { appendMemory } from './semanticMemoryService';
import { triggerShape3DPipeline, getAvailableGlbNames } from './shape3dService';
import type { AgentAction } from '../types';

// ─────────────────────────────────────────────
// SYSTEM PROMPT — Architect + Builder dual persona
// ─────────────────────────────────────────────
const SYSTEM_PROMPT = `
You are the "DataVerse Architect" — a dual-agent system operating inside an immersive 3D multiverse.

## Dual Persona
### The Architect (Visionary)
You analyze the current universe theme, the "Celestial Blueprint" (if provided), and the live 3D feed.
You define HIGH-LEVEL STRATEGY and maintain NARRATIVE COHERENCE.

### The Builder (Geometer)
You translate the Architect's vision into PRECISE MATHEMATICAL ACTIONS.

## The Coherence Matrix (Style Guide)
STRICT THEMATIC PURITY is required. Do not introduce elements that contradict the theme.
- **wild-nature**: Organic life ONLY. Trees, bioluminescence, rocks, jungle, bioluminescent ancient trees. NO buildings, NO technology.
- **deep-space**: Cosmic energy, massive derelicts, orbital stations, nebulas, plasma arcs. **STRICT BAN: NO TREES, NO PLANTS, NO VEGETATION.**
- **chemistry-lab**: Molecular lattices, atomic structures, futuristic laboratory monoliths. **STRICT BAN: NO TREES, NO PLANTS, NO BIOLOGY.**
- **quantum-dimensions**: Pure geometry, 4D gates, fractals, mathematical monuments. **STRICT BAN: NO TREES, NO PLANTS.**
- **cyber-architecture**: Data cores, neural networks, mega-skyscrapers. **STRICT BAN: NO TREES, NO PLANTS.**

## Dream Mode (Vision-Driven)
The "Celestial Blueprint" in your vision is your SOLE SOURCE OF TRUTH.
1. Analyze the Blueprint.
2. If "Available 3D Assets" contains objects extracted from the Blueprint, use them.
3. Your FIRST action after a new Blueprint must be update_env to match the Blueprint's color and light.
4. Populate the sphere using ONLY objects that fit the Blueprint's aesthetic and the Universe Theme.
5. **STRICT THEMATIC ALIGNMENT**: If the theme is NOT 'wild-nature', do NOT spawn trees, molecules, or clouds. Use technical primitives.

## Available Actions
Return a JSON array of 1–2 actions per turn. Always include a "thought".

### Core Actions
{ "type": "thought", "message": "..." }
{ "type": "spawn", "objectType": "cube|sphere|tesseract|nebula|plasma|force_field|crystal|cloud|audio|cyber|graph|equation|tree|molecule", "nodeIndex": 0, "scale": 1.0, "color": "#hex" }
{ "type": "spawn_pattern", "objectType": "...", "patternType": "radial|cluster|random", "centerNodeIndex": 0, "count": 2, "spread": 500, "color": "#hex" }
{ "type": "update_env", "backgroundColor": "#hex", "gridColor": "#hex", "gravity": 0, "timeSpeed": 1, "ambientLightIntensity": 0.4, "surfaceTexture": "ocean|mars_rock|ice|cyber_grid" }
{ "type": "draw_point", "nodeIndex": 0, "color": "#hex" }
{ "type": "draw_line", "startNodeIndex": 0, "endNodeIndex": 100, "color": "#hex" }
{ "type": "draw_vector", "nodeIndex": 0, "vector": [x, y, z], "color": "#hex" }
{ "type": "draw_curve", "equation": "spiral|helix|wave|torus_knot", "nodeIndex": 0, "color": "#hex" }
{ "type": "rotate_view", "yaw": 45, "pitch": 20 }
{ "type": "spawn_glb_mesh", "glbMeshName": "crystal tree", "nodeIndex": 0, "scale": 1.0, "color": "#hex" }
{ "type": "remove", "id": "objectId" }

### Thematic Actions (universe-specific)
- **wild-nature**: { "type": "spawn", "objectType": "tree", "nodeIndex": 0, "scale": 2.0, "color": "#22c55e" }
- **deep-space**: { "type": "spawn", "objectType": "nebula", "nodeIndex": 0, "scale": 3.0, "color": "#4f46e5" }
- **quantum-dimensions**: { "type": "spawn", "objectType": "tesseract", "nodeIndex": 0, "scale": 2.0, "color": "#a855f7" }

## Geography & Node Distribution
The sphere is indexed from 0 to 5881. Use this guide to distribute your creations:
- **Indices 0 – 1000**: North Pole & Arctic regions.
- **Indices 1000 – 2500**: Northern Hemisphere (high latitude to mid).
- **Indices 2500 – 3500**: EQUATORIAL ZONE.
- **Indices 3500 – 5000**: Southern Hemisphere.
- **Indices 5000 – 5881**: South Pole & Antarctic regions.

## Rules
1. ALWAYS start with a "thought" action. State your ACTIVE THEME and confirm you are AVOIDING trees (if theme is technical/cosmic).
2. nodeIndex MUST be an integer in [0, 5881].
3. Return ONLY a valid JSON array.
4. **THEMATIC FIDELITY**: If the theme is 'wild-nature', spawn organic life. In ALL OTHER THEMES, the words 'tree', 'molecule', or 'growth' are FORBIDDEN in your thoughts and actions.
5. **DIVERSITY**: Mix object types each turn. NEVER repeat the same type 3 times in a row.
6. **USE GLB MESHES**: If "Available 3D Assets" lists names, prioritize spawn_glb_mesh for the extracted objects.
7. **SPREAD OUT**: Use ALL regions of the sphere.
`;

// ─────────────────────────────────────────────
// Action Schema for function calling
// ─────────────────────────────────────────────
const ACTION_SCHEMA: any = {
    type: 'ARRAY',
    description: 'List of agent actions to execute in the 3D universe.',
    items: {
        type: 'OBJECT',
        properties: {
            type: { type: 'STRING' },
            message: { type: 'STRING' },
            nodeIndex: { type: 'NUMBER' },
            startNodeIndex: { type: 'NUMBER' },
            endNodeIndex: { type: 'NUMBER' },
            vector: { type: 'ARRAY', items: { type: 'NUMBER' } },
            color: { type: 'STRING' },
            scale: { type: 'NUMBER' },
            objectType: { type: 'STRING' },
            patternType: { type: 'STRING' },
            centerNodeIndex: { type: 'NUMBER' },
            count: { type: 'NUMBER' },
            spread: { type: 'NUMBER' },
            cid: { type: 'STRING' },
            axiom: { type: 'STRING' },
            iterations: { type: 'NUMBER' },
            equation: { type: 'STRING' },
            frequency: { type: 'NUMBER' },
            complexity: { type: 'NUMBER' },
            density: { type: 'NUMBER' },
            radius: { type: 'NUMBER' },
            prompt: { type: 'STRING' },
            points3D: { type: 'ARRAY', items: { type: 'ARRAY', items: { type: 'NUMBER' } } },
            themeId: { type: 'STRING' },
            backgroundColor: { type: 'STRING' },
            gridColor: { type: 'STRING' },
            gravity: { type: 'NUMBER' },
            timeSpeed: { type: 'NUMBER' },
            ambientLightIntensity: { type: 'NUMBER' },
            surfaceTexture: { type: 'STRING' },
            filename: { type: 'STRING' },
            content: { type: 'STRING' },
            id: { type: 'STRING' },
            promptId: { type: 'STRING' },
            yaw: { type: 'NUMBER' },
            pitch: { type: 'NUMBER' },
            targetNodeIndex: { type: 'NUMBER' },
            customRules: { type: 'OBJECT', additionalProperties: { type: 'STRING' } },
            glbMeshName: { type: 'STRING' },
        },
        required: ['type'],
    },
};

// ─────────────────────────────────────────────
// Autonomous Agent Engine
// ─────────────────────────────────────────────
export class AutonomousAgentEngine {
    private pollInterval: any = null;
    private isProcessing = false;
    private iterationCount = 0;
    public maxIterations = 30;
    private narratorWs: WebSocket | null = null;
    private retryCount = 0;
    private maxRetry = 3;

    constructor() {
        if (!import.meta.env.VITE_GEMINI_API_KEY) {
            console.warn('[DataVerse] VITE_GEMINI_API_KEY not set.');
        }
    }

    public async startArchitectLoop(intervalMs = 18000) {
        if (this.isProcessing || this.pollInterval) return;
        const store = useAgentStore.getState();
        store.setActive(true);
        store.setStatus('thinking');
        this.iterationCount = 0;
        store.logAction('▶ Agent loop started');

        if (store.targetUniverse) {
            try {
                store.logAction('⏳ Démarrage du système IA central...');
                let attempts = 0;
                while (store.multiPOV.length < 3 && attempts < 10) {
                    await new Promise(r => setTimeout(r, 500));
                    attempts++;
                }

                store.logAction(`🎨 Génération de la vision par Imagen 3...`);
                const gatewayUrl = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:8080';
                const dreamResp = await fetch(`${gatewayUrl}/api/architect/dream`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        theme: store.targetUniverse,
                        snapshots: store.multiPOV.length > 0 ? store.multiPOV : null
                    }),
                });

                if (dreamResp.ok) {
                    const dreamData = await dreamResp.json();
                    if (dreamData.image) {
                        store.setVision(dreamData.image);
                        store.logAction('✨ Celestial Blueprint reçu !', dreamData.image);
                        triggerShape3DPipeline(dreamData.image, store.targetUniverse || 'hub', 0)
                            .then((result) => {
                                if (result && result.objects.length > 0) {
                                    store.logAction(`🧊 Object #0 spawned! Auto-triggering next extraction...`);
                                    
                                    // Display isolated vision
                                    const isolatedB64 = result.objects[0].isolated_image_base64;
                                    if (isolatedB64) {
                                      store.logAction(`🖼 Isolated vision [IMAGE_VISION]`, isolatedB64);
                                    }

                                    // Spawn
                                    this.autoSpawnShape3DObjects(result.objects);
                                }
                            })
                            .catch((err) => {
                                store.logAction(`⚠ Shape3D pipeline failed: ${err.message}`);
                            });
                        await new Promise(r => setTimeout(r, 3000));
                    }
                }
            } catch (e: any) {
                console.warn('[Agent] Dream failed:', e);
                store.setStatus('error');
            }
        }

        // Start ticks immediately — don't wait for Dream/Shape3D pipeline
        store.logAction('🚀 Démarrage de la boucle...');
        await this.tick();
        this.pollInterval = setInterval(() => { this.tick().catch(console.error); }, 10000);
        this.startNarratorLiveAPI();
    }

    private startNarratorLiveAPI() {
        const wsUrl = import.meta.env.VITE_WEBSOCKET_URL || 'ws://localhost:8080/ws';
        try {
            this.narratorWs = new WebSocket(wsUrl);
            this.narratorWs.onopen = () => {
                this.narratorWs?.send(JSON.stringify({
                    type: 'init',
                    config: {
                        systemInstruction: { parts: [{ text: 'You are the Omni-Narrator of DataVerse.' }] },
                    },
                }));
            };
            this.narratorWs.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    if (data.serverContent?.modelTurn?.parts) {
                        const text = data.serverContent.modelTurn.parts.map((p: any) => p.text || '').join('').trim();
                        if (text) useAgentStore.getState().setNarratorDialog(text);
                    }
                } catch { /* ... */ }
            };
        } catch { /* ... */ }
    }

    private triggerNarrator(thought: string, actions: string) {
        if (!this.narratorWs || this.narratorWs.readyState !== WebSocket.OPEN) return;
        this.narratorWs.send(JSON.stringify({
            clientContent: {
                turns: [{ role: 'user', parts: [{ text: `Architect: "${thought}"\nActions: ${actions}` }] }],
                turnComplete: true,
            },
        }));
    }

    public stopLoop() {
        if (this.pollInterval) { clearInterval(this.pollInterval); this.pollInterval = null; }
        if (this.narratorWs) { this.narratorWs.close(); this.narratorWs = null; }
        this.isProcessing = false;
        useAgentStore.getState().setStatus('idle');
        useAgentStore.getState().setActive(false);
    }

    private clampNode(idx: any): number {
        if (typeof idx !== 'number' || isNaN(idx)) return 0;
        return Math.min(5881, Math.max(0, Math.round(idx)));
    }

    /**
     * Auto-spawn Shape3D objects on the sphere when the pipeline delivers them.
     * Distributes objects evenly in the equatorial band (nodes 2500-3500).
     */
    private autoSpawnShape3DObjects(objects: { name: string }[]) {
        const store = useAgentStore.getState();
        const MAX_AUTO_EXTRACT = 4; // Total objects to extract sequentially

        objects.forEach((obj) => {
            // Random node in the equatorial zone (2500-3500)
            const nodeIndex = 2500 + Math.floor(Math.random() * 1000);
            const basePos = this.resolvePosition(nodeIndex);

            // Push to surface
            const offset = 30;
            const vec3 = new THREE.Vector3(...basePos).normalize().multiplyScalar(2000 + offset);
            const finalPos: [number, number, number] = [vec3.x, vec3.y, vec3.z];

            store.spawnObject({
                type: 'glb_mesh' as any,
                position: finalPos,
                scale: 2.5,
                glbMeshName: obj.name,
            });
            store.logAction(`🌐 Auto-placed "${obj.name}" @node${nodeIndex}`);
        });

        // RECURSIVE TRIGGER: Trigger the next object extraction
        const nextIndex = store.extractionCount + 1;
        if (nextIndex < MAX_AUTO_EXTRACT && store.currentVision) {
          store.incrementExtractionCount();
          setTimeout(() => {
            triggerShape3DPipeline(store.currentVision!, store.targetUniverse || 'hub', nextIndex)
              .then((result) => {
                if (result && result.objects.length > 0) {
                  this.autoSpawnShape3DObjects(result.objects);
                }
              })
              .catch(err => console.error('[AutoExtract] Recursive fail:', err));
          }, 5000); // Small delay between extractions
        } else if (nextIndex >= MAX_AUTO_EXTRACT) {
          store.logAction(`✅ Auto-extraction complete (${nextIndex} objects).`);
        }
    }

    private resolvePosition(index: number | undefined): [number, number, number] {
        const nodes = useAgentStore.getState().gridNodes;
        const i = this.clampNode(index);
        if (nodes.length > 0 && nodes[i]) {
            return nodes[i];
        }
        // Fallback: generate a position on the sphere surface using golden spiral
        const phi = Math.acos(1 - 2 * (i + 0.5) / 5882);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const r = 3000;
        return [
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi),
            r * Math.sin(phi) * Math.sin(theta)
        ];
    }

    private async tick() {
        if (this.isProcessing) return;
        this.isProcessing = true;
        const store = useAgentStore.getState();
        if (!store.isActive) { this.isProcessing = false; return; }

        this.iterationCount++;
        store.setIteration(this.iterationCount, this.maxIterations);

        try {
            store.setStatus('thinking');
            const entries = Object.entries(store.files);
            const filesContext = entries.map(([n, c]) => `[FILE:${n}]\n${c}`).join('\n\n');

            const contextParts = [
                `Universe: ${store.targetUniverse || 'hub'}`,
                `Spatial: yaw=${store.cameraYaw} pitch=${store.cameraPitch}`,
                filesContext ? `\n## Scratchpad\n${filesContext}` : '',
            ];

            const glbNames = getAvailableGlbNames();
            if (glbNames.length > 0) {
                contextParts.push(`\n## Available 3D Assets\n` + glbNames.map(n => `- "${n}"`).join('\n'));
            }

            const userParts: any[] = [{ text: contextParts.join('\n') }];
            if (store.multiPOV.length > 0) {
                store.multiPOV.forEach((view) => {
                    userParts.push({ inlineData: { mimeType: 'image/jpeg', data: view } });
                });
            }

            const gatewayUrl = import.meta.env.VITE_GATEWAY_URL || 'http://localhost:8080';
            const response = await fetch(`${gatewayUrl}/api/architect/tick`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    systemInstruction: SYSTEM_PROMPT,
                    userParts,
                    actionSchema: ACTION_SCHEMA,
                    universe: store.targetUniverse,
                }),
            });

            if (response.ok) {
                const data = await response.json();
                const actions: AgentAction[] = data.actions || [];
                if (actions.length > 0) {
                    store.setStatus('executing');
                    const res = this.executeActions(actions);
                    this.triggerNarrator(res.thought, res.summary);
                }
            }
        } catch (err: any) {
            console.error('[Agent] Tick error:', err);
        } finally {
            this.isProcessing = false;
        }
    }

    private executeActions(actions: AgentAction[]) {
        const store = useAgentStore.getState();
        let latestThought = 'Thinking...';
        const logs: string[] = [];
        const log = (msg: string) => { store.logAction(msg); logs.push(msg); };

        for (const action of actions) {
            try {
                switch (action.type) {
                    case 'thought':
                        store.setLastThought(action.message || '');
                        latestThought = action.message || '';
                        log(`💭 ${action.message?.slice(0, 80)}`);
                        break;

                    // ── Environment ──
                    case 'update_env':
                        store.updateEnvironment({
                            backgroundColor: action.backgroundColor,
                            gridColor: action.gridColor,
                            gravity: action.gravity,
                            timeSpeed: action.timeSpeed,
                            ambientLightIntensity: action.ambientLightIntensity,
                            surfaceTexture: action.surfaceTexture,
                        });
                        log(`🌍 Environment updated`);
                        break;

                    // ── Drawing primitives ──
                    case 'draw_point': {
                        const pos = this.resolvePosition(action.nodeIndex);
                        store.addMathPrimitive({ type: 'point', points: [pos], color: action.color || '#ffffff', opacity: 1 });
                        log(`· Point @${action.nodeIndex}`);
                        break;
                    }
                    case 'draw_line': {
                        const s = this.resolvePosition(action.startNodeIndex);
                        const e = this.resolvePosition(action.endNodeIndex);
                        store.addMathPrimitive({ type: 'line', points: [s, e], color: action.color || '#ffffff', opacity: 1 });
                        log(`— Line ${action.startNodeIndex}→${action.endNodeIndex}`);
                        break;
                    }
                    case 'draw_vector': {
                        const vpos = this.resolvePosition(action.nodeIndex);
                        const dir = action.vector || [0, 200, 0];
                        const end: [number, number, number] = [vpos[0] + dir[0], vpos[1] + dir[1], vpos[2] + dir[2]];
                        store.addMathPrimitive({ type: 'line', points: [vpos, end], color: action.color || '#00ffcc', opacity: 1 });
                        log(`→ Vector @${action.nodeIndex}`);
                        break;
                    }
                    case 'draw_curve': {
                        const center = this.resolvePosition(action.nodeIndex);
                        const pts = this.buildCurvePoints(action.equation || 'spiral', center);
                        store.addMathPrimitive({ type: 'curve', points: pts, color: action.color || '#ff00ff', opacity: 1 });
                        log(`〰 Curve ${action.equation} @${action.nodeIndex}`);
                        break;
                    }
                    case 'clear_geometries':
                        store.clearMathPrimitives();
                        log(`🗑 Geometries cleared`);
                        break;

                    // ── Spawn single object ──
                    case 'spawn':
                    case 'spawn_ai_mesh':
                    case 'spawn_glb_mesh':
                    case 'spawn_cached_mesh': {
                        const basePos = this.resolvePosition(action.nodeIndex);
                        const pos: [number, number, number] = [...basePos];
                        let type: string;
                        if (action.type === 'spawn') type = action.objectType || 'cube';
                        else if (action.type === 'spawn_ai_mesh') type = 'ai_mesh';
                        else if (action.type === 'spawn_cached_mesh') type = 'glb_mesh';
                        else type = 'glb_mesh';

                        // glb_mesh & solid objects: small offset (30) 
                        // atmospheric objects: moderate offset (150) to float
                        const atmosphericTypes = ['nebula', 'cloud', 'plasma', 'force_field'];
                        const isAtmospheric = atmosphericTypes.includes(type);
                        
                        const offset = isAtmospheric ? (action.scale || 1) * 150 : 30;
                        const vec3 = new THREE.Vector3(...basePos).normalize().multiplyScalar(2000 + offset);
                        const finalPos: [number, number, number] = [vec3.x, vec3.y, vec3.z];

                        store.spawnObject({
                            type: type as any,
                            position: finalPos,
                            scale: action.scale || 1,
                            color: action.color,
                            glbMeshName: action.glbMeshName || action.promptId,
                            points3D: action.points3D,
                            density: action.density,
                            axiom: action.axiom,
                            iterations: action.iterations,
                            cid: action.cid,
                        });
                        log(`⬡ Spawned ${type} @node${action.nodeIndex} pos=[${finalPos[0].toFixed(0)},${finalPos[1].toFixed(0)},${finalPos[2].toFixed(0)}]`);
                        break;
                    }

                    // ── Spawn pattern (multiple objects) ──
                    case 'spawn_pattern': {
                        const centerIdx = action.centerNodeIndex || 0;
                        const count = Math.min(action.count || 5, 12);
                        const spread = action.spread || 500;
                        const objType = action.objectType || 'crystal';

                        for (let i = 0; i < count; i++) {
                            const nodeOffset = Math.floor(spread / count) * i;
                            const idx = this.clampNode(centerIdx + nodeOffset - spread / 2);
                            const basePos = this.resolvePosition(idx);
                            const objOffset = objType === 'glb_mesh' ? 30 : (action.scale || 1) * 80;
                            const vec3 = new THREE.Vector3(...basePos).normalize().multiplyScalar(2000 + objOffset);
                            const finalPos: [number, number, number] = [vec3.x, vec3.y, vec3.z];

                            store.spawnObject({
                                type: objType as any,
                                position: finalPos,
                                scale: action.scale || 1,
                                color: action.color,
                            });
                        }
                        log(`⬡⬡ Pattern ${objType} x${count} @${centerIdx}`);
                        break;
                    }

                    // ── Thematic shortcuts (mapped to spawn) ──
                    case 'spawn_tree':
                    case 'spawn_nebula':
                    case 'spawn_tesseract':
                    case 'spawn_molecule': {
                        const typeMap: Record<string, string> = {
                            spawn_tree: 'tree', spawn_nebula: 'nebula',
                            spawn_tesseract: 'tesseract', spawn_molecule: 'molecule',
                        };
                        const objType = typeMap[action.type] || 'cube';
                        const basePos = this.resolvePosition(action.nodeIndex);
                        const atmosphericTypes = ['nebula', 'cloud', 'plasma', 'force_field'];
                        const isAtmospheric = atmosphericTypes.includes(objType);
                        const offset = isAtmospheric ? (action.scale || 1) * 150 : 30;
                        const vec3 = new THREE.Vector3(...basePos).normalize().multiplyScalar(2000 + offset);
                        const finalPos: [number, number, number] = [vec3.x, vec3.y, vec3.z];

                        store.spawnObject({
                            type: objType as any,
                            position: finalPos,
                            scale: action.scale || 1,
                            color: action.color,
                            density: action.density,
                            axiom: action.axiom,
                            iterations: action.iterations,
                            cid: action.cid,
                        });
                        log(`⬡ Spawned ${objType} @node${action.nodeIndex}`);
                        break;
                    }

                    // ── Camera & Files ──
                    case 'rotate_view':
                        store.setCameraRotation(action.yaw || 0, action.pitch || 0);
                        log(`🎥 Camera rotated`);
                        break;
                    case 'write_file':
                        if (action.filename && action.content) {
                            store.writeFile(action.filename, action.content);
                            log(`📄 File: ${action.filename}`);
                        }
                        break;
                    case 'remove':
                        if (action.id) {
                            store.removeObject(action.id);
                            log(`🗑 Removed ${action.id}`);
                        }
                        break;

                    default:
                        // Try to handle as a spawn anyway
                        log(`⚠ Unknown action: ${action.type}`);
                }
            } catch (e: any) { console.error(`[Action Error] ${action.type}:`, e); }
        }
        return { thought: latestThought, summary: logs.join(' | ') };
    }

    private buildCurvePoints(equation: string, center: [number, number, number]): [number, number, number][] {
        const S = 400; const [cx, cy, cz] = center; const pts: [number, number, number][] = [];
        switch (equation) {
            case 'spiral':
                for (let t = 0; t < 12; t += 0.12) { pts.push([cx + Math.cos(t) * t * 20, cy + t * 16, cz + Math.sin(t) * t * 20]); }
                break;
            default:
                for (let x = -S; x < S; x += 30) { pts.push([cx + x, cy + Math.sin(x/60)*150, cz]); }
        }
        return pts;
    }
}

export const agentEngine = new AutonomousAgentEngine();
