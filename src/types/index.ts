// ============================================
// DataVerse — Shared Types
// ============================================

export type ViewMode = 'hub' | 'universe';

export type AgentStatus = 'idle' | 'connecting' | 'observing' | 'thinking' | 'executing' | 'error';

export interface UniverseTheme {
    id: string;
    name: string;
    subtitle: string;
    icon: string;
    gridColor: string;
    backgroundColor: string;
    accentColor: string;
    portalColor: string;
    portalEmissive: string;
    position: [number, number, number];
    description: string;
}

export interface HexCoord {
    u: number;
    v: number;
}

export interface CellData {
    id: string;
    nodeIndex: number;
    type: 'data' | 'note' | 'link' | 'image' | 'code' | 'chart';
    title: string;
    description: string;
    tags: string[];
    content?: string;
    url?: string;
    createdByAgent?: boolean;
}

export type SpawnedObjectType =
    | 'cube' | 'sphere' | 'light' | 'particle_system'
    | 'molecule' | 'tree' | 'equation' | 'audio'
    | 'cyber' | 'nebula' | 'tesseract' | 'plasma'
    | 'cloud' | 'force_field' | 'crystal' | 'graph' | 'ai_mesh' | 'glb_mesh';

export interface SpawnedObject {
    id: string;
    type: SpawnedObjectType;
    position: [number, number, number];
    color?: string;
    scale?: number;
    text?: string;
    // Molecule
    cid?: string;
    // LSystem Tree
    iterations?: number;
    axiom?: string;
    // Math / wave
    equation?: string;
    frequency?: number;
    amplitude?: number;
    // Network
    complexity?: number;
    // Particle
    density?: number;
    targetNodeIndex?: number;
    radius?: number;
    // AI Mesh
    points3D?: [number, number, number, number, number, number][]; // [x,y,z,r,g,b]
    // Custom L-System rules
    customRules?: Record<string, string>;
    // GLB Mesh (from Shape3D)
    glbMeshName?: string;
}

export interface MathPrimitive {
    id: string;
    type: 'point' | 'line' | 'vector' | 'curve';
    points: [number, number, number][];
    color: string;
    opacity?: number;
    label?: string;
    equation?: string;
}

export interface EnvironmentOverrides {
    backgroundColor?: string;
    gridColor?: string;
    gravity?: number;
    ambientLightIntensity?: number;
    timeSpeed?: number;
    surfaceTexture?: string; // Base64 or URL for the sphere's texture
}

export interface AgentAction {
    type: string;
    nodeIndex?: number;
    startNodeIndex?: number;
    endNodeIndex?: number;
    vector?: [number, number, number];
    color?: string;
    scale?: number;
    objectType?: SpawnedObjectType;
    patternType?: 'radial' | 'cluster' | 'random';
    centerNodeIndex?: number;
    count?: number;
    spread?: number;
    cid?: string;
    axiom?: string;
    iterations?: number;
    equation?: string;
    frequency?: number;
    complexity?: number;
    density?: number;
    radius?: number;
    points3D?: [number, number, number, number, number, number][];
    themeId?: string;
    backgroundColor?: string;
    gridColor?: string;
    ambientLightIntensity?: number;
    gravity?: number;
    timeSpeed?: number;
    surfaceTexture?: string;
    message?: string;
    filename?: string;
    content?: string;
    id?: string;
    prompt?: string;
    promptId?: string;
    yaw?: number;
    pitch?: number;
    targetNodeIndex?: number;
    customRules?: Record<string, string>;
    // GLB Mesh
    glbMeshName?: string;
}
