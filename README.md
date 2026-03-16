# GME (Gemini Universe Engine)

GME is an immersive 3D multiverse where Gemini AI agents build entire worlds in real-time on a geodesic hexagonal sphere. The Architect agent sees the live 3D canvas, generates a Celestial Blueprint via Imagen 4, extracts 3D objects through Shape3D, and populates the sphere — all autonomously.

Built for the **Gemini Developer Live Agent Challenge 2026**.

---

## Architecture Overview

```mermaid
graph TB
    subgraph CLIENT["Browser Client"]
        FE["React 19 + Vite 6<br/>Three.js / R3F"]
        HEX["HexGrid Engine<br/>5,882-node Geodesic Sphere"]
        STORE["Zustand Store<br/>Agent State"]
        UI["Observer HUD<br/>+ World Inspector"]
    end

    subgraph GATEWAY["Node.js Gateway (Express 5)"]
        GW["Rate Limiter<br/>60 req/min"]
        WS_PROXY["WebSocket Proxy<br/>/ws"]
        REST_PROXY["REST Proxy<br/>/api/architect/*"]
    end

    subgraph ADK["Python ADK Service (FastAPI)"]
        ARCH["ArchitectAgent<br/>Gemini 3.1 Flash Lite"]
        NARR["NarratorAgent<br/>Gemini Live API"]
        EMB["EmbeddingService<br/>gemini-embedding-2"]
        VEC["VectorStore<br/>ChromaDB in-memory"]
        COH["CoherenceEngine<br/>Semantic Scoring"]
        VIS["VisionAnalyzer<br/>Object Isolation"]
        S3D["Shape3DService<br/>TripoSR / Hunyuan3D"]
    end

    subgraph GOOGLE["Google AI APIs"]
        G_FLASH["Gemini 3.1 Flash Lite<br/>Multimodal Vision"]
        G_LIVE["Gemini Live API<br/>Real-time Voice"]
        G_EMB["Gemini Embedding 2<br/>768D Vectors"]
        IMAGEN["Imagen 4<br/>Blueprint Generation"]
    end

    subgraph SHAPE3D["Shape3D VM"]
        TRIPO["TripoSR<br/>Fast 3D Mesh"]
        HUNY["Hunyuan3D<br/>High Quality"]
    end

    FE --> HEX
    FE --> STORE
    FE --> UI
    FE -->|"POST /api/architect/tick"| GW
    FE -->|"GET /api/architect/dream"| GW
    FE -->|"WS /ws"| WS_PROXY

    GW --> REST_PROXY
    REST_PROXY --> ARCH
    WS_PROXY --> NARR

    ARCH --> EMB
    ARCH --> VEC
    ARCH --> COH
    ARCH --> VIS
    ARCH --> S3D

    ARCH --> G_FLASH
    ARCH --> IMAGEN
    NARR --> G_LIVE
    EMB --> G_EMB

    S3D --> TRIPO
    S3D --> HUNY
```

---

## Agent Pipeline

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant GW as Gateway
    participant ARCH as ArchitectAgent
    participant EMB as EmbeddingService
    participant VEC as VectorStore
    participant COH as CoherenceEngine
    participant GM as Gemini 3.1 Flash
    participant NARR as NarratorAgent
    participant LIVE as Gemini Live API

    Note over FE,LIVE: === DREAM PHASE (Once per Universe) ===

    FE->>GW: POST /api/architect/dream {theme}
    GW->>ARCH: dream(theme)
    ARCH->>GM: Imagen 4 — generate Celestial Blueprint
    GM-->>ARCH: base64 JPEG image
    ARCH->>EMB: embed_image(blueprint)
    EMB-->>ARCH: 768D vector
    ARCH->>VEC: store_dream_reference(embedding, theme)
    ARCH-->>GW: {image: base64}
    GW-->>FE: Blueprint received
    FE->>FE: Display Blueprint + trigger Shape3D pipeline

    Note over FE,LIVE: === TICK PHASE (Every ~10s) ===

    FE->>GW: POST /api/architect/tick {userParts, snapshot_jpeg}
    GW->>ARCH: run(universe_id, user_parts)

    ARCH->>EMB: embed_multimodal(text + snapshot)
    EMB-->>ARCH: 768D vector

    ARCH->>VEC: query_memories(embedding, top_k=5)
    VEC-->>ARCH: [relevant past ticks]

    ARCH->>COH: compute_coherence(embedding, dream_ref)
    COH-->>ARCH: coherence_score [0,1]
    ARCH->>COH: compute_novelty(embedding, recent_10)
    COH-->>ARCH: novelty_score [0,1]

    ARCH->>GM: generate_content(snapshot + memory_context + system_prompt)
    GM-->>ARCH: JSON actions array

    ARCH->>VEC: store_memory(embedding, metadata)
    ARCH->>NARR: narrate(thought, actions[:3])
    NARR->>LIVE: generate narration text
    LIVE-->>NARR: narration string

    ARCH-->>GW: {actions, narratorText, tokensUsed, coherenceScore}
    GW-->>FE: Response
    FE->>FE: executeActions() → spawn/update 3D objects
```

---

## Shape3D Pipeline

```mermaid
flowchart LR
    BP["Celestial Blueprint<br/>(Imagen 4 output)"]

    subgraph VISION["VisionAnalyzer — Gemini 3.1 Flash"]
        DET["Object Detection<br/>Detect Nth object in Blueprint"]
        ISO["Image Isolation<br/>White BG, centered crop"]
    end

    subgraph S3D_VM["Shape3D VM"]
        PREPROC["Image Preprocessing<br/>512x512 RGBA, remove BG"]
        TRIPO["TripoSR Model<br/>~60s per mesh"]
        GLB["GLB Mesh Output<br/>vertices + faces"]
    end

    subgraph SPHERE["Hex Sphere"]
        SPAWN["Auto-Spawn<br/>Equatorial zone<br/>nodes 2500–3500"]
        RENDER["GlbMesh.tsx<br/>Three.js Point Cloud<br/>+ Wireframe fallback"]
    end

    BP --> DET
    DET --> ISO
    ISO --> PREPROC
    PREPROC --> TRIPO
    TRIPO --> GLB
    GLB --> SPAWN
    SPAWN --> RENDER

    style VISION fill:#1e293b,stroke:#6366f1
    style S3D_VM fill:#1e293b,stroke:#f59e0b
    style SPHERE fill:#1e293b,stroke:#22c55e
```

---

## Semantic Memory System

```mermaid
flowchart TB
    subgraph TICK["Each Agent Tick"]
        SNAP["WebGL Snapshot<br/>768x768 JPEG"]
        TEXT["Context Text<br/>Universe + Camera State"]
    end

    subgraph EMB_SVC["EmbeddingService"]
        MULTI["embed_multimodal()<br/>text + image"]
        VEC_768["768D Float Vector<br/>gemini-embedding-2-preview"]
    end

    subgraph VS["VectorStore (ChromaDB)"]
        MEM_COL["Memories Collection<br/>per universe_id"]
        DREAM_COL["Dream References<br/>Blueprint embeddings"]
    end

    subgraph COH_ENGINE["CoherenceEngine"]
        COS_SIM["Cosine Similarity<br/>vs Dream Reference"]
        NOV_SCORE["Novelty Score<br/>vs last 10 embeddings"]
        GUIDANCE["Strategy Guidance<br/>for system prompt"]
    end

    SNAP --> MULTI
    TEXT --> MULTI
    MULTI --> VEC_768
    VEC_768 --> VS
    VEC_768 --> COS_SIM
    VEC_768 --> NOV_SCORE

    COS_SIM --> GUIDANCE
    NOV_SCORE --> GUIDANCE
    GUIDANCE -->|"injected into prompt"| ARCH_PROMPT["ArchitectAgent<br/>System Prompt"]

    VS -->|"top-k=5 memories"| MEM_CONTEXT["Memory Context<br/>in user_parts"]
    MEM_CONTEXT --> ARCH_PROMPT
```

---

## Hex Sphere Engine

```mermaid
flowchart LR
    subgraph ENGINE["HexGrid Engine (src/engine/hex/)"]
        H3["Uber H3 Library<br/>Resolution 2"]
        CELLS["5,882 Hex Cells<br/>getRes0Cells + cellToChildren"]
        GEO["GeodesicMath<br/>lat/lng → Cartesian XYZ"]
        ELEV["Per-node Elevation<br/>agentStore.nodeElevations"]
        BUFFER["THREE.BufferGeometry<br/>Positions + Normals + Colors"]
    end

    subgraph RENDER["Rendering"]
        MESH["Hex Shell Mesh<br/>AdditiveBlending opacity=0.4"]
        LINES["Line Segments<br/>Cell Outlines opacity=0.2"]
        RAPIER["Rapier Physics<br/>2.2 — per-cell bodies"]
    end

    subgraph AGENT["Agent Interaction"]
        NODES["Grid Nodes Array<br/>5,882 × [x,y,z]"]
        INDEX["nodeIndex 0..5881<br/>in agent actions"]
        RESOLVE["resolvePosition(idx)<br/>→ [x,y,z] on R=2000"]
    end

    H3 --> CELLS
    CELLS --> GEO
    GEO --> ELEV
    ELEV --> BUFFER
    BUFFER --> MESH
    BUFFER --> LINES
    MESH --> RAPIER

    CELLS --> NODES
    NODES --> INDEX
    INDEX --> RESOLVE
    RESOLVE -->|"spawn objects at surface"| SPHERE_SURFACE["R=2030..2150<br/>(surface + offset)"]
```

---

## Data Flow — Frontend to APIs

```mermaid
flowchart TD
    USER["User selects Universe<br/>WarpTransition enters hex sphere"]

    subgraph FE_LAYER["Frontend — React + Three.js"]
        AGENT_ENG["AutonomousAgentEngine<br/>geminiAgentService.ts"]
        STORE["Zustand Store<br/>agentStore.ts"]
        HEX_SCENE["UniverseView.tsx<br/>HexGrid + Objects"]
        HUD["ObserverHUD<br/>– Blueprint viewer<br/>– Action log<br/>– Memory stats"]
    end

    subgraph GW_LAYER["Gateway — Node.js Express 5<br/>Cloud Run :8080"]
        RATE["Rate Limiter<br/>60 req/min"]
        TICK_RT["POST /api/architect/tick"]
        DREAM_RT["POST /api/architect/dream"]
        S3D_RT["POST /api/architect/shape3d-pipeline"]
        WS_RT["WS /ws → ADK sidecar"]
    end

    subgraph ADK_LAYER["ADK Service — Python FastAPI<br/>Cloud Run :5000 (sidecar)"]
        TICK_EP["POST /api/architect/tick"]
        DREAM_EP["POST /api/architect/dream"]
        S3D_EP["POST /api/architect/shape3d-pipeline"]
        WS_EP["WS /ws → Gemini Live"]
    end

    USER --> AGENT_ENG
    AGENT_ENG -->|"every 10s"| RATE
    RATE --> TICK_RT
    TICK_RT --> TICK_EP
    TICK_EP -->|"JSON actions"| STORE
    STORE --> HEX_SCENE
    STORE --> HUD

    AGENT_ENG -->|"once on start"| DREAM_RT
    DREAM_RT --> DREAM_EP
    DREAM_EP -->|"base64 image"| STORE

    STORE -->|"Blueprint triggers"| S3D_RT
    S3D_RT --> S3D_EP
    S3D_EP -->|"GLB base64"| STORE

    AGENT_ENG -->|"WebSocket voice"| WS_RT
    WS_RT --> WS_EP
```

---

## Universe Themes

| ID | Name | Key Objects | Color Palette |
|---|---|---|---|
| `wild-nature` | Wild Nature | trees, bioluminescence, organic crystals | #22c55e |
| `deep-space` | Deep Space | nebulae, orbital stations, plasma arcs | #4f46e5 |
| `chemistry-lab` | Chemistry Lab | molecular lattices, atomic nuclei | #06b6d4 |
| `quantum-dimensions` | Quantum Dimensions | tesseracts, fractals, 4D gates | #a855f7 |
| `cyber-architecture` | Cyber Architecture | data cores, mega-towers, neural graphs | #f97316 |
| `music-symphony` | Music Symphony | audio nodes, harmonic waves | #eab308 |
| `pure-logic` | Pure Logic | math equations, geometric primitives | #64748b |
| `raw-energy` | Raw Energy | plasma reactors, force fields | #ef4444 |

---

## Tech Stack

### Frontend
| Library | Version | Role |
|---|---|---|
| React | 19.0 | UI Framework |
| TypeScript | 5.7 | Type Safety |
| Vite | 6.2 | Build Tool |
| Three.js | 0.174 | 3D Rendering Engine |
| React Three Fiber | 9.5 | React ↔ Three.js Bridge |
| Drei | 10.7 | Three.js Helpers |
| Rapier | 2.2 | WebAssembly Physics |
| Zustand | 5.0 | Global State |
| Framer Motion | 12.5 | Warp Transitions |
| H3-js | 4.4 | Uber Hexagonal Indexing |

### Backend
| Service | Stack | Role |
|---|---|---|
| Gateway | Node.js + Express 5 | Proxy, Rate Limiting, WS relay |
| ADK Service | Python + FastAPI + Uvicorn | AI Agents, Embedding, Memory |
| VectorStore | ChromaDB (in-memory) | Semantic Memory |
| Embedding | gemini-embedding-2-preview | 768D Multimodal Vectors |

### Google AI APIs
| API | Model | Usage |
|---|---|---|
| Gemini Generative | gemini-3.1-flash-lite-preview | Architect actions (multimodal) |
| Gemini Generative | gemini-3.1-flash-lite-preview | Narrator text synthesis |
| Gemini Embedding | gemini-embedding-2-preview | 768D semantic vectors |
| Imagen | imagen-4.0-generate-001 | Celestial Blueprint generation |
| Gemini Live API | gemini-3.1-flash-lite-preview | Real-time voice narration |

### Cloud Infrastructure
| Service | Image | Description |
|---|---|---|
| Cloud Run | `gcr.io/.../gateway` | Node.js Gateway (public entry point) |
| Cloud Run (sidecar) | `gcr.io/.../adk-service` | Python ADK service (internal) |
| Cloud Run | `gcr.io/.../frontend` | React front served by Nginx |
| Artifact Registry | Shared repo | Docker image storage |

---

## Project Structure

```text
DataVerse/
├── src/                           # React Frontend
│   ├── App.tsx                    # Root — Hub/Universe router + WarpTransition
│   ├── scenes/
│   │   ├── SpaceHub.tsx           # Entry hub with universe portals
│   │   └── UniverseView.tsx       # Interior hex sphere scene
│   ├── engine/
│   │   └── hex/
│   │       ├── HexGrid.tsx        # 5,882-node geodesic hex mesh
│   │       ├── HexDefinition.ts   # Universe theme definitions
│   │       └── GeodesicMath.ts    # lat/lng → Cartesian helpers
│   ├── components/
│   │   ├── 3d/                    # Spawnable 3D objects
│   │   │   ├── Tesseract.tsx      # 4D rotating hypercube
│   │   │   ├── Molecule.tsx       # PubChem-fetched molecular graphs
│   │   │   ├── LSystemTree.tsx    # Procedural L-System trees
│   │   │   ├── MathBridge.tsx     # Parametric math surfaces
│   │   │   ├── Nebula.tsx         # Particle nebula clouds
│   │   │   ├── PlasmaArc.tsx      # Electric plasma effects
│   │   │   ├── GlbMesh.tsx        # Shape3D GLB mesh renderer
│   │   │   ├── AiGeneratedMesh.tsx# Point cloud mesh renderer
│   │   │   └── ...13 more
│   │   ├── ui/
│   │   │   ├── ObserverHUD.tsx    # AI HUD: Blueprint, log, memory stats
│   │   │   ├── WorldInspector.tsx # Node inspector panel
│   │   │   └── ...
│   │   └── effects/
│   │       └── WarpTransition.tsx # Black-hole warp tunnel (Framer Motion)
│   ├── services/
│   │   ├── geminiAgentService.ts  # AutonomousAgentEngine — main agent loop
│   │   ├── shape3dService.ts      # Shape3D pipeline client
│   │   └── semanticMemoryService.ts
│   ├── store/
│   │   └── agentStore.ts          # Zustand store (agent state + 3D scene state)
│   └── types/index.ts             # Shared TypeScript types
│
├── gateway/                       # Node.js Gateway
│   ├── index.js                   # Express 5 server + WebSocket relay
│   ├── package.json
│   └── Dockerfile
│
├── adk_service/                   # Python ADK Service
│   ├── main.py                    # FastAPI app + WebSocket endpoint
│   ├── agents/
│   │   ├── architect.py           # ArchitectAgent — vision + memory + actions
│   │   └── narrator.py            # NarratorAgent — Gemini Live text synthesis
│   ├── services/
│   │   ├── embedding_service.py   # Gemini Embedding 2 client
│   │   ├── vector_store.py        # ChromaDB wrapper
│   │   ├── coherence_engine.py    # Coherence + novelty scoring
│   │   ├── vision_analyzer.py     # Object detection + isolation (Gemini vision)
│   │   └── shape3d_service.py     # Shape3D VM client (TripoSR/Hunyuan3D)
│   ├── requirements.txt
│   └── Dockerfile
│
├── Dockerfile                     # Frontend build (Node → Nginx)
├── nginx.conf                     # Nginx SPA config (gzip + cache headers)
├── service.yaml                   # Cloud Run multi-container service spec
├── cloudbuild.yaml                # CI/CD — all 3 containers
├── cloudbuild_front.yaml          # Frontend-only Cloud Build
├── deploy.sh                      # Manual deploy helper (reads env vars)
├── .env.example                   # Environment variable template
├── .gitignore
└── DEPLOYMENT.md                  # Full deployment guide
```

---

## Deploying on Google Cloud Platform

This is the reference deployment that runs the full system. The architecture targets **Google Cloud Run** for the three services and assumes you have a GCP project ready.

```mermaid
flowchart LR
    subgraph PREREQ["Prerequisites"]
        SDK["gcloud CLI<br/>authenticated"]
        PROJECT["GCP Project<br/>billing enabled"]
        APIS["APIs enabled:<br/>Cloud Run · Artifact Registry<br/>Cloud Build · Secret Manager"]
    end

    subgraph BUILD["Step 1 — Build Images"]
        AR["Artifact Registry<br/>us-central1-docker.pkg.dev<br/>/PROJECT/dataverse-repo"]
        IMG_FE["frontend:sha<br/>(Node → Nginx)"]
        IMG_GW["gateway:sha<br/>(Node.js Express)"]
        IMG_ADK["adk-service:sha<br/>(Python FastAPI)"]
    end

    subgraph SECRETS["Step 2 — Secrets"]
        SM["Secret Manager<br/>GEMINI_API_KEY<br/>SHAPE3D_API_KEY"]
    end

    subgraph DEPLOY["Step 3 — Deploy"]
        CR_FRONT["Cloud Run<br/>frontdataverse<br/>Nginx SPA"]
        subgraph CR_BACK["Cloud Run — backenddataverse"]
            CR_GW["gateway container<br/>:8080 public"]
            CR_ADK["adk sidecar<br/>:5000 internal"]
        end
    end

    PREREQ --> BUILD
    BUILD --> AR
    AR --> IMG_FE & IMG_GW & IMG_ADK
    IMG_GW & IMG_ADK --> CR_BACK
    IMG_FE --> CR_FRONT
    SM --> CR_ADK
```

---

### Step 0 — Prerequisites

**Required tools:**
```bash
# Install Google Cloud CLI
# https://cloud.google.com/sdk/docs/install
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
```

**Enable required GCP APIs:**
```bash
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com
```

**Create Artifact Registry repository:**
```bash
gcloud artifacts repositories create dataverse-repo \
  --repository-format=docker \
  --location=us-central1 \
  --description="DataVerse container images"
```

---

### Step 1 — Store API Keys in Secret Manager

Never inject secrets as plain environment variables in production. Use Secret Manager:

```bash
# Gemini API key (from https://aistudio.google.com/)
echo -n "YOUR_GEMINI_API_KEY" | \
  gcloud secrets create GEMINI_API_KEY --data-file=-

# Shape3D VM key (from your Shape3D provider)
echo -n "YOUR_SHAPE3D_API_KEY" | \
  gcloud secrets create SHAPE3D_API_KEY --data-file=-
```

Grant Cloud Run access to read the secrets:
```bash
PROJECT_NUMBER=$(gcloud projects describe $(gcloud config get-value project) --format='value(projectNumber)')

gcloud secrets add-iam-policy-binding GEMINI_API_KEY \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"

gcloud secrets add-iam-policy-binding SHAPE3D_API_KEY \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

---

### Step 2 — Build and Push Docker Images

```bash
PROJECT_ID=$(gcloud config get-value project)
REGION="us-central1"
REPO="${REGION}-docker.pkg.dev/${PROJECT_ID}/dataverse-repo"

# Authenticate Docker with Artifact Registry
gcloud auth configure-docker ${REGION}-docker.pkg.dev

# --- Gateway (Node.js) ---
docker build -t ${REPO}/gateway:latest ./gateway
docker push ${REPO}/gateway:latest

# --- ADK Service (Python FastAPI) ---
docker build -t ${REPO}/adk-service:latest ./adk_service
docker push ${REPO}/adk-service:latest

# --- Frontend (Vite build → Nginx) ---
# VITE_GATEWAY_URL will be the final Cloud Run URL of the backend
docker build \
  --build-arg VITE_GATEWAY_URL=https://backenddataverse-HASH-uc.a.run.app \
  --build-arg VITE_WEBSOCKET_URL=wss://backenddataverse-HASH-uc.a.run.app/ws \
  -t ${REPO}/frontend:latest .
docker push ${REPO}/frontend:latest
```

> You can also trigger a full automated build using Cloud Build:
> ```bash
> gcloud builds submit --config cloudbuild.yaml
> ```

---

### Step 3 — Deploy the Backend (Multi-Container Sidecar)

The backend uses a **Cloud Run multi-container sidecar** pattern: the Node.js gateway is the public-facing container (`port 8080`), and the Python ADK service runs as a sidecar on `port 5000` accessible only via `localhost`.

Edit `service.yaml` to replace image references and the ALLOWED_ORIGINS, then deploy:

```bash
gcloud run services replace service.yaml --region us-central1

# Make it publicly accessible
gcloud run services add-iam-policy-binding backenddataverse \
  --region=us-central1 \
  --member="allUsers" \
  --role="roles/run.invoker"
```

Retrieve the backend URL:
```bash
BACKEND_URL=$(gcloud run services describe backenddataverse \
  --region=us-central1 \
  --format='value(status.url)')
echo "Backend: ${BACKEND_URL}"
```

---

### Step 4 — Deploy the Frontend

```bash
PROJECT_ID=$(gcloud config get-value project)
REPO="us-central1-docker.pkg.dev/${PROJECT_ID}/dataverse-repo"

gcloud run deploy frontdataverse \
  --image ${REPO}/frontend:latest \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated \
  --port 8080
```

---

### Step 5 — (Optional) Shape3D VM on Compute Engine

Shape3D requires a **GPU VM** running the TripoSR / Hunyuan3D inference server. We have open-sourced the complete VM inference server code and setup guide here:

👉 **[Shape3D Inference Server Repository](https://github.com/Garletz/dualgradletriposr-hunyuan3d)**

If you want to run your own instance:

```bash
# Create a GPU VM (NVIDIA T4)
gcloud compute instances create shape3d-vm \
  --zone=us-central1-a \
  --machine-type=n1-standard-4 \
  --accelerator="type=nvidia-tesla-t4,count=1" \
  --image-family=debian-11 \
  --image-project=debian-cloud \
  --boot-disk-size=100GB \
  --maintenance-policy=TERMINATE

# SSH in and install CUDA + the Shape3D inference server
gcloud compute ssh shape3d-vm --zone=us-central1-a
```

Once the server is running, expose it and set `SHAPE3D_API_URL` in your Cloud Run sidecar to its IP/endpoint. The ADK service calls `POST /generate` with a base64 JPEG and receives a GLB mesh.

---

### GCP Services Summary

| Service | Role | Pricing Tier |
|---|---|---|
| **Cloud Run** | Hosts frontend, gateway, and ADK sidecar | Pay-per-request, scales to zero |
| **Artifact Registry** | Stores Docker images | ~$0.10/GB/month |
| **Cloud Build** | CI/CD — builds all 3 images on commit | 120 free minutes/day |
| **Secret Manager** | Stores `GEMINI_API_KEY`, `SHAPE3D_API_KEY` | ~$0.06/secret/month |
| **Compute Engine** (optional) | GPU VM for Shape3D TripoSR inference | N1+T4 ~$0.35/hr (preemptible) |
| **Google AI Studio** | Gemini API keys (Gemini, Imagen, Embedding) | Free tier + pay-per-token |

---

### Environment Variables Reference

| Variable | Set in | Description |
|---|---|---|
| `GOOGLE_API_KEY` | Secret Manager | Gemini API key (all AI calls) |
| `GEMINI_API_KEY` | Secret Manager | Alias for `GOOGLE_API_KEY` |
| `SHAPE3D_API_KEY` | Secret Manager | Shape3D VM authentication key |
| `SHAPE3D_API_URL` | Cloud Run env | Shape3D VM endpoint |
| `EMBEDDING_DIM` | Cloud Run env | Vector dimensions — default `768` |
| `MEMORY_TOP_K` | Cloud Run env | Memories retrieved per tick — default `5` |
| `GATEWAY_ADK_SERVICE_URL` | Gateway env | Internal sidecar URL — `http://localhost:5000` |
| `ALLOWED_ORIGINS` | Gateway env | Comma-separated CORS allowlist |
| `VITE_GATEWAY_URL` | Frontend build arg | Backend Cloud Run URL |
| `VITE_WEBSOCKET_URL` | Frontend build arg | Backend WebSocket URL (`wss://...`) |
---

## Key Features

### Autonomous Dual-Agent System
- **ArchitectAgent**: Uses Gemini 3.1 Flash Lite with multimodal vision. Reads a 768x768 WebGL snapshot of the live 3D scene at each tick and outputs a JSON array of typed actions.
- **NarratorAgent**: Connects to Gemini Live API via WebSocket and delivers real-time voiced narration of the Architect's actions.

### Semantic Memory with RAG
- Each universe tick is embedded as a 768D multimodal vector using Gemini Embedding 2.
- The vector is stored in ChromaDB. The top-5 most similar past ticks are retrieved and injected into the next prompt, giving the agent long-term thematic memory.
- **CoherenceEngine** computes cosine similarity between the current state and the original Celestial Blueprint, guiding the agent to stay on-theme.

### Celestial Blueprint Pipeline
1. **Dream**: Imagen 4 generates a universe-specific reference image (the Blueprint).
2. **Analyze**: Gemini Vision detects and isolates individual 3D objects in the Blueprint.
3. **Mesh**: Shape3D VM (TripoSR) converts each isolated image into a GLB 3D mesh.
4. **Spawn**: Meshes are auto-placed on the hex sphere in the equatorial zone (nodes 2500–3500).

### Geodesic Hex Sphere
- Built with [Uber H3](https://h3geo.org/) at resolution 2 — exactly **5,882 hexagonal cells**.
- Each cell maps to a node index `[0, 5881]` that the agent references in actions.
- Per-node elevation and real-time color updates reflect agent-spawned objects.
- Rendered with `THREE.BufferGeometry` using vertex colors and additive blending.

### Immersive 3D Components
13 procedurally generated object types, including:
- **Tesseract**: Real 4D→3D rotation using quaternion math
- **Molecule**: Live data from PubChem API
- **LSystemTree**: Parametric L-System with configurable axiom and rules
- **MathBridge**: Parametric differential geometry surfaces
- **PlasmaArc**: Electric arc particle systems

---

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for the full deployment guide to Google Cloud Run.

---

## License

MIT
