import { create } from 'zustand';
import type { SpawnedObject, MathPrimitive, EnvironmentOverrides, AgentStatus } from '../types';

interface AgentState {
    // Status
    status: AgentStatus;
    isActive: boolean;
    lastThought: string;
    actionLog: { text: string; timestamp: string; image?: string }[];
    narratorDialog: string;
    iteration: number;
    maxIteration: number;
    totalTokensUsed: number;
    coherenceScore: number;
    noveltyScore: number;

    // Scene
    spawnedObjects: SpawnedObject[];
    mathPrimitives: MathPrimitive[];
    environmentOverrides: EnvironmentOverrides;
    nodeElevations: Record<number, number>;

    // AI Mesh Cache
    aiMeshCache: Record<string, [number, number, number, number, number, number][]>;

    // GLB Mesh Cache (from Shape3D)
    glbMeshCache: Record<string, { glb_base64: string; vertices: number; faces: number }>;
    shape3dStatus: 'idle' | 'analyzing' | 'generating' | 'done' | 'error';
    shape3dProgress: { current: number; total: number; currentName: string };
    extractionCount: number;

    // Vision
    currentVision: string | null;
    isolatedVision: string | null;
    liveFeed: string | null;
    multiPOV: string[]; // 3 base64 images for multi-perspective vision

    // Navigation
    targetUniverse: string | null;
    cameraYaw: number;
    cameraPitch: number;

    // Grid
    gridNodes: [number, number, number][];

    // Virtual workspace (scratchpad files)
    files: Record<string, string>;

    // --- Actions ---
    setStatus: (status: AgentStatus) => void;
    setActive: (active: boolean) => void;
    toggleActive: () => void;
    setLastThought: (thought: string) => void;
    logAction: (action: string, image?: string) => void;
    setNarratorDialog: (dialog: string) => void;
    setIteration: (current: number, max: number) => void;
    addTokens: (count: number) => void;
    setMetrics: (coherence: number, novelty: number) => void;

    spawnObject: (obj: Omit<SpawnedObject, 'id'>) => void;
    removeObject: (id: string) => void;
    clearObjects: () => void;

    addMathPrimitive: (primitive: Omit<MathPrimitive, 'id'>) => void;
    clearMathPrimitives: () => void;

    updateEnvironment: (overrides: Partial<EnvironmentOverrides>) => void;
    resetEnvironment: () => void;
    setNodeElevation: (nodeIndex: number, elevation: number) => void;

    // AI Mesh Cache methods
    cacheAiMesh: (promptId: string, points: [number, number, number, number, number, number][]) => void;
    getCachedAiMesh: (promptId: string) => [number, number, number, number, number, number][] | undefined;

    // GLB Mesh Cache methods (Shape3D)
    cacheGlbMesh: (name: string, data: { glb_base64: string; vertices: number; faces: number }) => void;
    getCachedGlbMesh: (name: string) => { glb_base64: string; vertices: number; faces: number } | undefined;
    setShape3dStatus: (status: 'idle' | 'analyzing' | 'generating' | 'done' | 'error') => void;
    setShape3dProgress: (current: number, total: number, currentName: string) => void;
    incrementExtractionCount: () => void;
    resetExtractionCount: () => void;

    setVision: (base64: string | null) => void;
    setIsolatedVision: (vision: string | null) => void;
    setLiveFeed: (base64: string | null) => void;
    setMultiPOV: (views: string[]) => void;
    setTargetUniverse: (id: string | null) => void;
    setCameraRotation: (yaw: number, pitch: number) => void;
    setGridNodes: (nodes: [number, number, number][]) => void;

    writeFile: (name: string, content: string) => void;
    deleteFile: (name: string) => void;

    resetAll: () => void;
}

const nanoid = () => Math.random().toString(36).substring(2, 9);

export const useAgentStore = create<AgentState>()((set, get) => ({
    // Initial state
    status: 'idle',
    isActive: false,
    lastThought: 'Awaiting activation...',
    actionLog: [],
    narratorDialog: '',
    iteration: 0,
    maxIteration: 20,
    totalTokensUsed: 0,
    coherenceScore: 0,
    noveltyScore: 0,

    spawnedObjects: [],
    mathPrimitives: [],
    environmentOverrides: {},
    nodeElevations: {},
    aiMeshCache: {},

    glbMeshCache: {},
    shape3dStatus: 'idle',
    shape3dProgress: { current: 0, total: 0, currentName: '' },
    extractionCount: 0,

    currentVision: null,
    isolatedVision: null,
    liveFeed: null,

    targetUniverse: null,
    cameraYaw: 0,
    cameraPitch: 0,

    gridNodes: [],
    files: {},

    multiPOV: [],

    // --- Implementations ---
    setStatus: (status) => set({ status }),
    setActive: (active) => set({ isActive: active }),
    toggleActive: () => set((state) => ({ isActive: !state.isActive })),
    setLastThought: (thought) => set({ lastThought: thought }),
    logAction: (action, image) =>
        set((state) => ({
            actionLog: [
                {
                    text: action,
                    timestamp: new Date().toLocaleTimeString([], { hour12: false, minute: '2-digit', second: '2-digit' }),
                    image,
                },
                ...state.actionLog,
            ].slice(0, 100),
        })),
    setNarratorDialog: (dialog) => set({ narratorDialog: dialog }),
    setIteration: (current, max) => set({ iteration: current, maxIteration: max }),
    addTokens: (count) => set((state) => ({ totalTokensUsed: state.totalTokensUsed + count })),
    setMetrics: (coherence, novelty) => set({ coherenceScore: coherence, noveltyScore: novelty }),

    spawnObject: (obj) =>
        set((state) => ({
            spawnedObjects: [...state.spawnedObjects, { ...obj, id: nanoid() }],
        })),
    removeObject: (id) =>
        set((state) => ({
            spawnedObjects: state.spawnedObjects.filter((o) => o.id !== id),
        })),
    clearObjects: () => set({ spawnedObjects: [] }),

    addMathPrimitive: (primitive) =>
        set((state) => ({
            mathPrimitives: [...state.mathPrimitives, { ...primitive, id: nanoid() }],
        })),
    clearMathPrimitives: () => set({ mathPrimitives: [] }),

    updateEnvironment: (overrides) =>
        set((state) => ({
            environmentOverrides: { ...state.environmentOverrides, ...overrides },
        })),
    resetEnvironment: () => set({ environmentOverrides: {} }),
    setNodeElevation: (nodeIndex, elevation) =>
        set((state) => ({
            nodeElevations: { ...state.nodeElevations, [nodeIndex]: elevation },
        })),

    cacheAiMesh: (promptId, points) =>
        set((state) => ({
            aiMeshCache: { ...state.aiMeshCache, [promptId]: points },
        })),
    getCachedAiMesh: (promptId: string) => get().aiMeshCache[promptId],

    cacheGlbMesh: (name, data) =>
        set((state) => ({
            glbMeshCache: { ...state.glbMeshCache, [name]: data },
        })),
    getCachedGlbMesh: (name: string) => get().glbMeshCache[name],
    setShape3dStatus: (status) => set({ shape3dStatus: status }),
    setShape3dProgress: (current, total, currentName) =>
        set({ shape3dProgress: { current, total, currentName } }),
    incrementExtractionCount: () => set((state) => ({ extractionCount: state.extractionCount + 1 })),
    resetExtractionCount: () => set({ extractionCount: 0 }),

    setVision: (base64) => set({ currentVision: base64 }),
    setIsolatedVision: (vision) => set({ isolatedVision: vision }),
    setLiveFeed: (base64) => set({ liveFeed: base64 }),
    setMultiPOV: (views) => set({ multiPOV: views }),
    setTargetUniverse: (id) => set({ targetUniverse: id }),
    setCameraRotation: (yaw, pitch) => set({ cameraYaw: yaw, cameraPitch: pitch }),
    setGridNodes: (nodes) => set({ gridNodes: nodes }),

    writeFile: (name, content) =>
        set((state) => ({ files: { ...state.files, [name]: content } })),
    deleteFile: (name) =>
        set((state) => {
            const newFiles = { ...state.files };
            delete newFiles[name];
            return { files: newFiles };
        }),

    resetAll: () =>
        set({
            spawnedObjects: [],
            mathPrimitives: [],
            environmentOverrides: {},
            nodeElevations: {},
            aiMeshCache: {},
            glbMeshCache: {},
            shape3dStatus: 'idle',
            shape3dProgress: { current: 0, total: 0, currentName: '' },
            files: {},
            actionLog: [],
            iteration: 0,
            totalTokensUsed: 0,
            coherenceScore: 0,
            noveltyScore: 0,
            narratorDialog: '',
            lastThought: 'Awaiting activation...',
            status: 'idle',
            isActive: false,
            targetUniverse: null, // Critical fix for navigation
            multiPOV: [],
            extractionCount: 0,
        }),
}));
