"""
DataVerse ADK Service — ArchitectAgent + NarratorAgent
FastAPI server exposing POST /tick
Integrated with Gemini Embedding 2 + ChromaDB for semantic memory.
"""
from __future__ import annotations
import os
import json
import base64
import asyncio
import logging
from typing import Any, Optional, List

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

from services.embedding_service import EmbeddingService
from services.vector_store import VectorStore
from agents.architect import ArchitectAgent
from agents.narrator import NarratorAgent

# ── Logging ──
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("dataverse-adk")

# ── App ──
app = FastAPI(title="DataVerse ADK Service", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Initialize shared services ──
embedding_dim = int(os.getenv("EMBEDDING_DIM", "768"))
memory_top_k = int(os.getenv("MEMORY_TOP_K", "5"))

embedding_service = EmbeddingService(dimension=embedding_dim)
vector_store = VectorStore()

# ── Singleton agents (with injected services) ──
architect = ArchitectAgent(
    embedding_service=embedding_service,
    vector_store=vector_store,
)
narrator = NarratorAgent()


# ── Request/Response models ──
class UserPart(BaseModel):
    text: str | None = None
    inlineData: dict | None = None  # { mimeType, data }


class TickRequest(BaseModel):
    systemInstruction: str | None = None
    userParts: list[UserPart]
    actionSchema: dict | None = None
    universe: str | None = None
    iteration: int = 0
    maxIteration: int = 30


class TickResponse(BaseModel):
    actions: list[dict]
    narratorText: str | None = None
    tokensUsed: int | None = None
    coherenceScore: float | None = None
    noveltyScore: float | None = None
    memoriesUsed: int | None = None


# ── Health ──
@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "dataverse-adk",
        "version": "2.0.0",
        "agents": ["architect", "narrator"],
        "embedding_model": "gemini-embedding-2-preview",
        "embedding_dim": embedding_dim,
    }


# ── Main tick endpoint ──
@app.post("/api/architect/tick", response_model=TickResponse)
async def tick(request: TickRequest):
    """
    Runs one agent tick with semantic memory:
    1. ArchitectAgent embeds the scene, retrieves memories, scores coherence.
    2. ArchitectAgent generates actions with enriched context.
    3. ArchitectAgent stores tick as a new memory.
    4. NarratorAgent generates a 1-sentence narration.
    """
    logger.info(f"[Tick] universe={request.universe} iteration={request.iteration}")

    try:
        # Run architect with memory integration
        actions, tokens, memory_info = await architect.run(
            universe_id=request.universe or "hub",
            user_parts=[p.model_dump() for p in request.userParts],
            system_instruction_override=request.systemInstruction,
            iteration=request.iteration,
            max_iteration=request.maxIteration,
        )

        # Run narrator asynchronously
        thought = next(
            (a.get("message", "") for a in actions if a.get("type") == "thought"), ""
        )
        narrator_text = await narrator.narrate(thought, actions[:3])

        return TickResponse(
            actions=actions,
            narratorText=narrator_text,
            tokensUsed=tokens,
            coherenceScore=memory_info.get("coherence_score"),
            noveltyScore=memory_info.get("novelty_score"),
            memoriesUsed=memory_info.get("memories_used", 0),
        )

    except Exception as e:
        logger.error(f"[Tick] Error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


class DreamRequest(BaseModel):
    theme: str
    snapshots: Optional[list[str]] = None


@app.post("/api/architect/dream")
async def dream_route(request: DreamRequest):
    """
    Generates an inspiration image for the given theme.
    Also embeds the image as a dream reference vector.
    """
    logger.info(f"[Dream] theme={request.theme}")
    try:
        b64_image = await architect.dream(request.theme, snapshots=request.snapshots)
        return {"image": b64_image}
    except Exception as e:
        logger.error(f"[Dream] Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ── Memory stats endpoint (debug) ──
@app.get("/api/memory/stats")
async def memory_stats(universe: str = "hub"):
    """Get memory stats for a given universe."""
    stats = vector_store.get_stats(universe)
    return stats


# ── Shape3D Pipeline — Blueprint → 3D Objects ──
class Shape3DPipelineRequest(BaseModel):
    blueprint_image: str  # base64 encoded Blueprint image
    theme: str = ""
    object_index: int = 0


class Shape3DObject(BaseModel):
    name: str
    glb_base64: str
    vertices: int
    faces: int


class Shape3DPipelineResponse(BaseModel):
    objects: list[dict]
    total_detected: int
    total_generated: int


@app.post("/api/architect/shape3d-pipeline", response_model=Shape3DPipelineResponse)
async def shape3d_pipeline(request: Shape3DPipelineRequest):
    """
    Full Shape3D pipeline:
    1. Nano Banana 2 analyzes the Blueprint image and detects up to 5 objects.
    2. Nano Banana 2 generates isolated images (white BG, centered) for each.
    3. Shape3D VM converts each to a GLB mesh (sequentially, 1 GPU).
    Returns reusable 3D assets for the sphere.
    """
    logger.info(f"[Shape3D Pipeline] Starting for theme='{request.theme}'")

    try:
        results = await architect.analyze_blueprint_and_generate_3d(
            blueprint_b64=request.blueprint_image,
            theme=request.theme,
            object_index=request.object_index,
        )

        return Shape3DPipelineResponse(
            objects=results,
            total_detected=len(results),  # simplified (actual detection may differ)
            total_generated=len(results),
        )

    except Exception as e:
        logger.error(f"[Shape3D Pipeline] Error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


# ── WebSocket for Live Narrator ──
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """
    Relays WebSocket messages between the client and Gemini Multimodal Live API.
    """
    await websocket.accept()
    logger.info("[WS] Client connected")

    api_key = os.getenv("GOOGLE_API_KEY")
    if not api_key:
        logger.error("[WS] GOOGLE_API_KEY not set")
        await websocket.close(code=1008)
        return

    try:
        from google import genai

        client = genai.Client(
            api_key=api_key, http_options={"api_version": "v1alpha"}
        )

        async with client.aio.live.connect(model="gemini-3.1-flash-lite-preview") as session:

            async def receive_from_client():
                try:
                    while True:
                        data = await websocket.receive_text()
                        msg = json.loads(data)

                        # Forward to Gemini
                        if "clientContent" in msg:
                            await session.send(
                                msg["clientContent"], end_of_turn=True
                            )
                        elif msg.get("type") == "init":
                            await session.send(msg.get("config", {}))
                        else:
                            await session.send(msg)
                except WebSocketDisconnect:
                    logger.info("[WS] Client disconnected")
                except Exception as e:
                    logger.error(f"[WS] Error receiving from client: {e}")

            async def send_to_client():
                try:
                    async for message in session.receive():
                        if hasattr(message, "model_dump_json"):
                            await websocket.send_text(message.model_dump_json())
                        else:
                            await websocket.send_text(json.dumps(message))
                except Exception as e:
                    logger.error(f"[WS] Error sending to client: {e}")

            # Run both relay tasks
            await asyncio.gather(receive_from_client(), send_to_client())

    except Exception as e:
        logger.error(f"[WS] Fatal error: {e}", exc_info=True)
        try:
            await websocket.close()
        except:
            pass


# ── Entry point ──
if __name__ == "__main__":
    import os

    adk_port = int(os.getenv("ADK_PORT", os.getenv("PORT", "5000")))
    logger.info(f"🚀 Starting ADK Service v2.0 on port {adk_port}")
    logger.info(f"   Embedding: gemini-embedding-2-preview ({embedding_dim}D)")
    logger.info(f"   Memory: ChromaDB in-memory, top_k={memory_top_k}")
    uvicorn.run("main:app", host="0.0.0.0", port=adk_port, reload=False)
