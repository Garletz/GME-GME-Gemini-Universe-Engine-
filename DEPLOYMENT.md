# DataVerse — Deployment Guide

This document consolidates everything needed to deploy DataVerse to **Google Cloud Run**.

The architecture uses **3 Cloud Run services** and **1 multi-container sidecar**:

```
Browser → Cloud Run (frontend) → Cloud Run (gateway:8080) ↔ Cloud Run (adk-service:5000 sidecar)
```

---

## Infrastructure Map

```mermaid
graph LR
    subgraph GCP["Google Cloud Platform"]
        subgraph AR["Artifact Registry"]
            IMG_FE["frontend:sha"]
            IMG_GW["gateway:sha"]
            IMG_ADK["adk-service:sha"]
        end

        subgraph CR["Cloud Run"]
            FE_SVC["frontdataverse<br/>Nginx serving React dist<br/>Port 8080"]
            subgraph BACK["backenddataverse (multi-container)"]
                GW_C["gateway container<br/>Node.js Express 5<br/>Port 8080 — public"]
                ADK_C["adk container<br/>Python FastAPI<br/>Port 5000 — internal"]
            end
        end
    end

    BROWSER["Browser"] --> FE_SVC
    BROWSER --> GW_C
    GW_C <-->|"localhost:5000"| ADK_C
    ADK_C --> GEMINI["Google AI APIs<br/>(Gemini, Imagen, Embedding)"]
    ADK_C --> SHAPE3D["Shape3D VM<br/>(TripoSR)"]
```

---

## Prerequisites

1. **Google Cloud SDK** installed and authenticated:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_PROJECT_ID
   ```

2. **Artifact Registry** repository created:
   ```bash
   gcloud artifacts repositories create dataverse-repo \
     --repository-format=docker \
     --location=us-central1
   ```

3. **Required environment variables** set in your shell before deploying:
   ```bash
   export GOOGLE_API_KEY="your_gemini_api_key"
   export SHAPE3D_API_KEY="your_shape3d_api_key"
   export SHAPE3D_API_URL="https://your-shape3d-endpoint.com"
   ```

---

## Option A — Automated (Cloud Build CI/CD)

`cloudbuild.yaml` builds and deploys all 3 containers in parallel:

```bash
gcloud builds submit --config cloudbuild.yaml
```

**What it does:**
1. Builds `gateway` Docker image and deploys to Cloud Run
2. Builds `adk-service` Docker image and deploys to Cloud Run
3. Builds `frontend` Docker image (Vite build inside Docker) and deploys to Cloud Run

> Keys are injected at deploy time using `--set-secrets` (from Google Secret Manager) or `--set-env-vars`.

---

## Option B — Manual Step-by-Step

### 1. Build and Push Images

```bash
PROJECT_ID=$(gcloud config get-value project)
REGION="us-central1"
REPO="us-central1-docker.pkg.dev/${PROJECT_ID}/dataverse-repo"

# Gateway
docker build -t ${REPO}/gateway:latest ./gateway
docker push ${REPO}/gateway:latest

# ADK Service
docker build -t ${REPO}/adk-service:latest ./adk_service
docker push ${REPO}/adk-service:latest

# Frontend (build args inject Vite env at build time)
docker build \
  --build-arg VITE_GATEWAY_URL=https://your-gateway.run.app \
  --build-arg VITE_WEBSOCKET_URL=wss://your-gateway.run.app/ws \
  -t ${REPO}/frontend:latest .
docker push ${REPO}/frontend:latest
```

### 2. Deploy the Multi-Container Backend

`service.yaml` defines the gateway + adk-service sidecar pair.
Edit the placeholder values, then:

```bash
gcloud run services replace service.yaml --region us-central1
```

### 3. Deploy the Frontend

```bash
gcloud run deploy frontdataverse \
  --image ${REPO}/frontend:latest \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated
```

---

## Option C — Quick Deploy Script

Use `deploy.sh` for an all-in-one deploy. It reads keys from your shell environment:

```bash
# Set secrets in your terminal (never hardcode them)
export GOOGLE_API_KEY="your_gemini_api_key"
export SHAPE3D_API_KEY="your_shape3d_api_key"

chmod +x deploy.sh
./deploy.sh
```

---

## Frontend-Only Rebuild

To rebuild just the frontend after UI changes (uses `cloudbuild_front.yaml`):

```bash
BACKEND_URL=$(gcloud run services describe backenddataverse \
  --region us-central1 --format='value(status.url)')
WS_URL=$(echo $BACKEND_URL | sed 's/https/wss/')/ws

gcloud builds submit --config cloudbuild_front.yaml \
  --substitutions="_VITE_GEMINI_API_KEY=${GOOGLE_API_KEY},_VITE_GATEWAY_URL=${BACKEND_URL},_VITE_WEBSOCKET_URL=${WS_URL}"
```

---

## Dockerfile Breakdown

### `Dockerfile` (Frontend)
Two-stage build:
1. **Stage 1** — `node:22-alpine`: Runs `npm install` + `npm run build` using build args for Vite env vars.
2. **Stage 2** — `nginx:alpine`: Copies `/app/dist` into Nginx, uses `nginx.conf` for SPA routing + gzip.

### `adk_service/Dockerfile`
- Base: `python:3.11-slim`
- Installs `requirements.txt` (FastAPI, Uvicorn, google-genai, chromadb, trimesh, etc.)
- Runs: `uvicorn main:app --host 0.0.0.0 --port 5000`

### `gateway/Dockerfile`
- Base: `node:22-alpine`
- Installs gateway npm deps
- Runs: `node index.js`

---

## Service Configuration Reference

| Service | Port | CPU | Memory | Max Instances |
|---|---|---|---|---|
| frontdataverse | 8080 | 1 | 512Mi | 10 |
| backenddataverse/gateway | 8080 | 1 | 512Mi | 5 |
| backenddataverse/adk | 5000 | 2 | 2Gi | 5 |

The ADK service requires more memory due to ChromaDB + numpy + trimesh.

---

## Environment Variables Reference (Backend)

| Variable | Set in | Description |
|---|---|---|
| `GOOGLE_API_KEY` | Cloud Run env | Gemini API key |
| `GEMINI_API_KEY` | Cloud Run env | Alias for above |
| `SHAPE3D_API_KEY` | Cloud Run env | Shape3D VM key |
| `SHAPE3D_API_URL` | Cloud Run env | Shape3D VM endpoint |
| `EMBEDDING_DIM` | Cloud Run env | Embedding dimensions (default: 768) |
| `MEMORY_TOP_K` | Cloud Run env | Memories retrieved per tick (default: 5) |
| `GATEWAY_ADK_SERVICE_URL` | Gateway env | Internal URL of ADK sidecar |
| `ALLOWED_ORIGINS` | Gateway env | Comma-separated CORS origins |
| `PORT` / `ADK_PORT` | Injected by Cloud Run | HTTP port |

---

## CORS Configuration

Update `ALLOWED_ORIGINS` in `service.yaml` to include your frontend URL:

```yaml
- name: ALLOWED_ORIGINS
  value: "https://frontdataverse-xxxxxx.run.app,http://localhost:5173"
```

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| `Container failed to start` | Port mismatch | Check Dockerfile EXPOSE matches PORT env var |
| `401 Unauthorized` from Shape3D | Missing API key | Set `SHAPE3D_API_KEY` in Cloud Run env |
| `ECONNREFUSED` to ADK | Cold start | Gateway retries 30x with 2s delay — normal |
| Narrator WebSocket fails | `GOOGLE_API_KEY` not set in ADK | Add to Cloud Run sidecar env vars |
| Blueprint image not showing | Payload too large | Gateway already configured for `50mb` JSON |
