import type { CellData } from '../types';

// Sample data seeds per universe — in production, the AI agent creates this content
export function generateUniverseItems(): Record<string, CellData[]> {
    return {
        'music-symphony': [
            { id: 'ms-1', nodeIndex: 100, type: 'data', title: 'Harmonic Series', description: 'Overtone frequencies of a vibrating string: f, 2f, 3f, 4f...', tags: ['harmonics', 'acoustics'], createdByAgent: true },
            { id: 'ms-2', nodeIndex: 250, type: 'note', title: 'Rhythm Analysis', description: 'Agent observation: rhythmic patterns follow Fibonacci spacing.', tags: ['rhythm', 'math'], createdByAgent: true },
            { id: 'ms-3', nodeIndex: 400, type: 'code', title: 'Wave Generator', description: 'sin(2πft + φ) — parametric sound wave equation', tags: ['wave', 'synthesis'], createdByAgent: true },
        ],
        'deep-space': [
            { id: 'ds-1', nodeIndex: 150, type: 'data', title: 'Pulsar PSR B1919+21', description: 'First discovered pulsar, period 1.3373 seconds.', tags: ['pulsar', 'neutron-star'], createdByAgent: true },
            { id: 'ds-2', nodeIndex: 300, type: 'chart', title: 'Hubble Constant', description: 'H₀ ≈ 70 km/s/Mpc — rate of universal expansion.', tags: ['cosmology', 'expansion'], createdByAgent: true },
            { id: 'ds-3', nodeIndex: 500, type: 'note', title: 'Dark Matter Halo', description: 'Invisible scaffolding holding galaxies together.', tags: ['dark-matter', 'gravity'], createdByAgent: true },
        ],
        'quantum-dimensions': [
            { id: 'qd-1', nodeIndex: 200, type: 'code', title: 'Schrödinger Equation', description: 'iℏ∂/∂t|ψ⟩ = Ĥ|ψ⟩ — evolution of quantum states', tags: ['quantum', 'equation'], createdByAgent: true },
            { id: 'qd-2', nodeIndex: 350, type: 'data', title: '4D Tesseract Vertices', description: '16 vertices projected from 4D to 3D space.', tags: ['tesseract', 'geometry'], createdByAgent: true },
        ],
        'wild-nature': [
            { id: 'wn-1', nodeIndex: 180, type: 'data', title: 'Fibonacci Phyllotaxis', description: 'Sunflower seeds follow golden angle: 137.5°', tags: ['fibonacci', 'biology'], createdByAgent: true },
            { id: 'wn-2', nodeIndex: 320, type: 'note', title: 'L-System Axiom', description: 'F→FF+[+F-F-F]-[-F+F+F] — branching tree grammar', tags: ['l-system', 'fractal'], createdByAgent: true },
        ],
        'pure-logic': [
            { id: 'pl-1', nodeIndex: 220, type: 'code', title: 'Mandelbrot Set', description: 'z_{n+1} = z_n² + c — infinitely complex boundary', tags: ['fractal', 'complex'], createdByAgent: true },
            { id: 'pl-2', nodeIndex: 450, type: 'data', title: 'P vs NP', description: 'The greatest unsolved problem in computer science.', tags: ['complexity', 'cs-theory'], createdByAgent: true },
        ],
        'cyber-architecture': [
            { id: 'ca-1', nodeIndex: 190, type: 'data', title: 'Megacity Grid', description: 'Urban node network with 10k connection points.', tags: ['urban', 'network'], createdByAgent: true },
            { id: 'ca-2', nodeIndex: 380, type: 'note', title: 'Neon Manifesto', description: 'In 2089, every building is a node. Every street is a protocol.', tags: ['cyberpunk', 'future'], createdByAgent: true },
        ],
        'raw-energy': [
            { id: 're-1', nodeIndex: 210, type: 'data', title: 'Plasma Field Intensity', description: 'E = 4.7×10⁶ V/m — lightning bolt field strength', tags: ['plasma', 'electricity'], createdByAgent: true },
            { id: 're-2', nodeIndex: 410, type: 'chart', title: 'Energy Cascade', description: 'Kolmogorov turbulence: E(k) ∝ k^(-5/3)', tags: ['turbulence', 'thermodynamics'], createdByAgent: true },
        ],
        'chemistry-lab': [
            { id: 'cl-1', nodeIndex: 240, type: 'data', title: 'Caffeine (CID: 2519)', description: 'C₈H₁₀N₄O₂ — the world\'s most consumed psychoactive.', tags: ['molecule', 'caffeine'], createdByAgent: true },
            { id: 'cl-2', nodeIndex: 390, type: 'data', title: 'Buckminsterfullerene', description: 'C₆₀ — 60 carbon atoms in a perfect sphere.', tags: ['fullerene', 'carbon'], createdByAgent: true },
        ],
    };
}
