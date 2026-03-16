import json
import base64
import logging
from typing import Optional

from google import genai
from google.genai import types

from services.embedding_service import EmbeddingService
from services.vector_store import VectorStore
from services.coherence_engine import CoherenceEngine
from services.vision_analyzer import VisionAnalyzer
from services.shape3d_service import Shape3DService

logger = logging.getLogger("dataverse-architect")


class ArchitectAgent:
    """
    DataVerse Architect Agent
    Uses Gemini 2.5 Flash with multimodal vision to generate actions.
    Integrates Gemini Embedding 2 for semantic memory + coherence scoring.
    """

    def __init__(
        self,
        embedding_service: Optional[EmbeddingService] = None,
        vector_store: Optional[VectorStore] = None,
        vision_analyzer: Optional[VisionAnalyzer] = None,
        shape3d_service: Optional[Shape3DService] = None,
    ):
        import os

        api_key = os.getenv("GOOGLE_API_KEY") or os.getenv("VITE_GEMINI_API_KEY")
        if not api_key:
            logger.warning(
                "GOOGLE_API_KEY / VITE_GEMINI_API_KEY not found. Agent will fail if no ADC is present."
            )
            self.client = genai.Client()
        else:
            self.client = genai.Client(api_key=api_key)

        self.model_name = "gemini-3.1-flash-lite-preview"

        # Embedding services (injected by main.py)
        self.embedding_service = embedding_service
        self.vector_store = vector_store

        # Shape3D pipeline services (injected by main.py)
        self.vision_analyzer = vision_analyzer or VisionAnalyzer(api_key=api_key)
        self.shape3d_service = shape3d_service or Shape3DService()

        # Track recent embeddings for novelty calculation
        self._recent_embeddings: dict[str, list[list[float]]] = {}

    # ─────────────────────────────────────────
    # Point Cloud generation (Text → 3D)
    # ─────────────────────────────────────────
    async def _generate_point_cloud(self, prompt: str) -> list[list[float]]:
        """
        Generate a 3D Point Cloud from a text prompt via Gemini.
        """
        logger.info(f"Generating 3D Point Cloud for prompt: '{prompt}'")
        try:
            layout_prompt = (
                f"Create a JSON array of 100 3D points [x, y, z, r, g, b] representing a '{prompt}'. "
                "XYZ between -100 and 100, RGB between 0 and 1. Do not use markdown."
            )
            resp = self.client.models.generate_content(
                model=self.model_name,
                contents=layout_prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json"
                ),
            )
            raw_data = json.loads(resp.text)

            # Densify the base points
            dense_cloud = []
            for pt in raw_data:
                if len(pt) >= 6:
                    ox, oy, oz, r, g, b = pt[:6]
                    import random

                    for _ in range(25):
                        dense_cloud.append(
                            [
                                ox + random.uniform(-10, 10),
                                oy + random.uniform(-10, 10),
                                oz + random.uniform(-10, 10),
                                min(1.0, max(0.0, r + random.uniform(-0.1, 0.1))),
                                min(1.0, max(0.0, g + random.uniform(-0.1, 0.1))),
                                min(1.0, max(0.0, b + random.uniform(-0.1, 0.1))),
                            ]
                        )

            if not dense_cloud:
                raise ValueError("Generated cloud was empty.")

            return dense_cloud

        except Exception as e:
            logger.error(f"Failed to generate 3D asset: {e}")
            import random

            fallback = []
            for _ in range(1000):
                import math

                theta = random.uniform(0, math.pi * 2)
                phi = random.uniform(0, math.pi)
                rad = random.uniform(0, 100)
                fallback.append(
                    [
                        rad * math.sin(phi) * math.cos(theta),
                        rad * math.sin(phi) * math.sin(theta),
                        rad * math.cos(phi),
                        0.0,
                        1.0,
                        1.0,
                    ]
                )
            return fallback

    # ─────────────────────────────────────────
    # Texture generation
    # ─────────────────────────────────────────
    async def _generate_texture(self, prompt: str) -> str:
        """Generate a Base64 SVG texture for the environment surface."""
        logger.info(f"Generating Texture Image for prompt: '{prompt}'")
        try:
            tex_prompt = (
                f"Create a simple data:image/svg+xml;base64,... SVG representing a seamless texture of '{prompt}'. "
                "Just return the raw data URI string, nothing else. No markdown block."
            )
            resp = self.client.models.generate_content(
                model=self.model_name, contents=tex_prompt
            )
            raw_uri = resp.text.strip()
            if raw_uri.startswith("```"):
                raw_uri = raw_uri.split("```")[1].strip()
            if raw_uri.startswith("svg\n"):
                raw_uri = raw_uri[4:]

            if raw_uri.lstrip().startswith("<svg"):
                b64 = base64.b64encode(raw_uri.encode("utf-8")).decode("utf-8")
                return f"data:image/svg+xml;base64,{b64}"

            return raw_uri
        except Exception as e:
            logger.error(f"Failed to generate texture: {e}")
            return ""

    # ─────────────────────────────────────────
    # Dream — Imagen 3 + Embedding
    # ─────────────────────────────────────────
    async def dream(self, theme: str, snapshots: list[str] = None) -> str:
        """
        Generate an inspiration image via Imagen 4 and embed it as a reference.
        If a universe snapshot is provided, the blueprint is generated to match
        the current universe's background color and atmosphere.
        Returns base64 image string.
        """
        logger.info(f"Dreaming for theme: '{theme}'")
        try:
            # ── BUILD THE 'CELESTIAL BLUEPRINT' (Reference Plan) ──
            # We skip background extraction from snapshots because it often "poisons" the prompt 
            # with the current (dark/empty) state of the universe.
            # The Blueprint must be a pure, high-key reference image.

            # ── Build Imagen prompt using universe context ──
            # ── Theme-specific backgrounds and lighting ──
            theme_backgrounds = {
                "wild-nature": "Daylight jungle with vibrant greens and golden sunlight.",
                "deep-space": "A brilliant white nebula space with gold and purple nebular clouds.",
                "chemistry-lab": "Bright white lab with glowing teal chemical lattices.",
                "quantum-dimensions": "Prismatic infinite space with glowing white geometric lines.",
                "cyber-architecture": "Bright daytime digital city with orange and cyan accents.",
                "music-symphony": "Brilliant concert hall made of golden liquid light rays.",
                "pure-logic": "Clinical white space with silver mathematical monuments.",
                "raw-energy": "High-intensity white and blue plasma field."
            }
            bg_instruction = theme_backgrounds.get(theme, "Brilliant, high-key, sun-drenched environment.")

            # ── Theme-specific randomized landmarks ──
            import random
            landmarks = {
                "wild-nature": [
                    "a towering bioluminescent tree of life",
                    "a floating jungle island with waterfalls",
                    "a massive organic crystal formation",
                    "a field of giant glowing mushrooms"
                ],
                "deep-space": [
                    "a massive crystalline solar forge",
                    "a high-tech orbital ring station",
                    "a shimmering energy supernova core",
                    "a cluster of floating diamond asteroids"
                ],
                "chemistry-lab": [
                    "a giant recursive molecular lattice",
                    "a forest of glass test-tubes and liquid chrome",
                    "a massive atomic nucleus monument",
                    "a cluster of glowing chemical crystals"
                ],
                "quantum-dimensions": [
                    "a shifting 4D glass tesseract",
                    "a brilliant fractal monument",
                    "a gateway of infinitely nested cubes",
                    "a spiral of golden geometric ley-lines"
                ],
                "cyber-architecture": [
                    "a massive neon-lit data processing tower",
                    "a cluster of floating server-monoliths",
                    "a vertical city-grid with holographic roads",
                    "a giant digital circuit-tree"
                ],
                "music-symphony": [
                    "a giant celestial harp made of energy",
                    "a cluster of vibrating golden tuning forks",
                    "a massive pipe-organ carved from light",
                    "a spiral of liquid gold sound-waves"
                ],
                "pure-logic": [
                    "a monolithic golden ratio monument",
                    "a recursive silver grid cathedral",
                    "a series of massive floating calculus equations",
                    "a crystalline binary data core"
                ],
                "raw-energy": [
                    "a massive plasma reactor core",
                    "a cluster of white-hot electrical pylons",
                    "a swirling vortex of pure blue energy",
                    "a monolithic battery made of lightning"
                ]
            }
            choices = landmarks.get(theme, ["a majestic central structure"])
            landmark_choice = random.choice(choices)

            import uuid
            salt = str(uuid.uuid4())[:8] # Diversity injector

            prompt = (
                f"A miniature universe contained within a crystal glass sphere. Unique ID: {salt}. "
                f"The sphere rests on a pure white surface, flooded with bright, high-key studio lighting. "
                f"Inside the sphere is a tiny {theme} world featuring {landmark_choice}. "
                f"Vibrant colors, sharp 3D render style, macro photography. Environment is {bg_instruction}. "
                f"CRITICAL: The entire image must be BLINDINGLY BRIGHT. NO DARK SHADOWS. NO BLACK TONES. "
                f"Everything must be clearly visible against a high-contrast white background."
            )

            logger.info(f"Calling Imagen 3 API with salt: {salt}...")
            response = self.client.models.generate_images(
                model="imagen-4.0-generate-001",
                prompt=prompt,
                config=types.GenerateImagesConfig(
                    number_of_images=1,
                    output_mime_type="image/jpeg",
                    aspect_ratio="16:9",
                ),
            )
            
            if response.generated_images:
                logger.info(f"[Dream] Successfully generated {len(response.generated_images)} images.")
                img_bytes = response.generated_images[0].image.image_bytes
                b64_image = base64.b64encode(img_bytes).decode("utf-8")
                logger.info(f"[Dream] Base64 image length: {len(b64_image)}")

                # ── Embed the dream image as a reference vector ──
                if self.embedding_service and self.vector_store:
                    try:
                        dream_embedding = self.embedding_service.embed_image(
                            img_bytes, "image/jpeg"
                        )
                        self.vector_store.store_dream_reference(
                            dream_embedding, theme
                        )
                        logger.info(
                            f"[Dream] Blueprint embedded and stored for theme: {theme}"
                        )
                    except Exception as emb_err:
                        logger.error(f"[Dream] Failed to embed blueprint: {emb_err}")

                return b64_image

            return ""
        except Exception as e:
            logger.error(f"Failed to dream: {e}")
            return ""


    # ─────────────────────────────────────────
    # Semantic Memory helpers
    # ─────────────────────────────────────────
    def _extract_first_snapshot(self, user_parts: list[dict]) -> bytes | None:
        """Extract the first image from user_parts for embedding."""
        for p in user_parts:
            if "inlineData" in p and p["inlineData"]:
                data_str = p["inlineData"].get("data", "")
                if data_str:
                    try:
                        return base64.b64decode(data_str)
                    except Exception:
                        pass
        return None

    def _build_memory_context(
        self, memories: list[dict], coherence: float, novelty: float,
        iteration: int, max_iteration: int,
    ) -> str:
        """Build the memory and coherence context string for the prompt."""
        lines = []

        # Semantic memories
        if memories:
            lines.append("\n## Semantic Memory (most relevant past ticks)")
            for mem in memories:
                meta = mem.get("metadata", {})
                coh = meta.get("coherence_score", "?")
                it = meta.get("iteration", "?")
                thought = mem.get("thought", "")[:120]
                dist = mem.get("distance", 0)
                similarity = f"{1.0 - dist:.2f}" if isinstance(dist, (int, float)) else "?"
                lines.append(
                    f"- [Tick {it}, coherence={coh}, similarity={similarity}] \"{thought}\""
                )

        # Coherence guidance
        guidance = CoherenceEngine.format_guidance(
            coherence, novelty, iteration, max_iteration
        )
        if guidance:
            lines.append(f"\n## Coherence Report\n{guidance}")

        return "\n".join(lines)

    # ─────────────────────────────────────────
    # Main run — Tick with semantic RAG
    # ─────────────────────────────────────────
    async def run(
        self,
        universe_id: str,
        user_parts: list[dict],
        system_instruction_override: str | None = None,
        action_schema: dict | None = None,
        iteration: int = 0,
        max_iteration: int = 30,
    ) -> tuple[list[dict], int, dict]:
        """
        Run one architect tick with semantic memory integration.
        Returns: (actions, tokens_used, memory_info)
        """
        memory_info = {"coherence_score": -1.0, "novelty_score": 1.0, "memories_used": 0}

        try:
            # ── Step 1: Extract snapshot + build embedding ──
            current_embedding = None
            snapshot_bytes = self._extract_first_snapshot(user_parts)

            if self.embedding_service:
                # Build context text for embedding
                context_text = ""
                for p in user_parts:
                    if "text" in p and p["text"]:
                        context_text = p["text"][:500]  # Trim for embedding
                        break

                try:
                    current_embedding = self.embedding_service.embed_multimodal(
                        text=context_text,
                        image_bytes=snapshot_bytes,
                        mime_type="image/jpeg",
                    )
                    logger.info(f"[Tick] Embedded multimodal context ({len(current_embedding)}D)")
                except Exception as emb_err:
                    logger.error(f"[Tick] Embedding failed: {emb_err}")

            # ── Step 2: Retrieve semantic memories ──
            memories = []
            if current_embedding and self.vector_store:
                try:
                    memories = self.vector_store.query_memories(
                        embedding=current_embedding,
                        universe_id=universe_id,
                        top_k=5,
                    )
                    memory_info["memories_used"] = len(memories)
                except Exception as mem_err:
                    logger.error(f"[Tick] Memory query failed: {mem_err}")

            # ── Step 3: Compute coherence + novelty ──
            coherence = -1.0
            novelty = 1.0

            if current_embedding and self.vector_store:
                # Coherence vs dream Blueprint
                dream_ref = self.vector_store.get_dream_reference(universe_id)
                coherence = CoherenceEngine.compute_coherence(
                    current_embedding, dream_ref
                )
                memory_info["coherence_score"] = coherence

                # Novelty vs recent ticks
                recent = self._recent_embeddings.get(universe_id, [])
                novelty = CoherenceEngine.compute_novelty(current_embedding, recent)
                memory_info["novelty_score"] = novelty

            # ── Step 4: Inject memory context into user_parts ──
            memory_context = self._build_memory_context(
                memories, coherence, novelty, iteration, max_iteration
            )
            if memory_context:
                # Append memory context to the first text part
                for p in user_parts:
                    if "text" in p and p["text"]:
                        p["text"] += memory_context
                        break

            # ── Step 5: Build and send to Gemini ──
            config_dict = {
                "temperature": 0.3,
                "response_mime_type": "application/json",
            }
            if system_instruction_override:
                config_dict["system_instruction"] = system_instruction_override

            if action_schema:
                config_dict["response_schema"] = action_schema

            config = types.GenerateContentConfig(**config_dict)

            formatted_parts = []
            for p in user_parts:
                if "text" in p and p["text"]:
                    formatted_parts.append(p["text"])
                if "inlineData" in p and p["inlineData"]:
                    mime = p["inlineData"].get("mimeType", "image/jpeg")
                    data = p["inlineData"].get("data", "")
                    try:
                        bytes_data = base64.b64decode(data)
                        formatted_parts.append(
                            types.Part.from_bytes(data=bytes_data, mime_type=mime)
                        )
                    except Exception as e:
                        logger.error(f"Failed to decode image data: {e}")

            contents = [
                types.Content(
                    role="user",
                    parts=[
                        types.Part.from_text(text=p) if isinstance(p, str) else p
                        for p in formatted_parts
                    ],
                )
            ]

            logger.info(f"Architect thinking... Model: {self.model_name}")
            response = self.client.models.generate_content(
                model=self.model_name,
                contents=contents,
                config=config,
            )

            tokens = 0
            if response.usage_metadata:
                tokens = response.usage_metadata.total_token_count

            text_resp = response.text

            try:
                actions = json.loads(text_resp)
                if isinstance(actions, dict):
                    if "actions" in actions:
                        actions = actions["actions"]
                    else:
                        actions = [actions]
                if not isinstance(actions, list):
                    actions = []

                # ── Post-process thematic AI actions (Text-To-3D) ──
                for action in actions:
                    if action.get("type") == "spawn_ai_mesh" and "prompt" in action:
                        points_3d = await self._generate_point_cloud(action["prompt"])
                        action["points3D"] = points_3d

                    elif action.get("type") == "update_env" and action.get(
                        "surfaceTexture"
                    ):
                        tex_desc = action["surfaceTexture"]
                        if tex_desc and not tex_desc.startswith("data:"):
                            b64_tex = await self._generate_texture(tex_desc)
                            if b64_tex:
                                action["surfaceTexture"] = b64_tex

            except Exception as e:
                logger.error(f"Failed to parse architect JSON: {text_resp} -> {e}")
                actions = [{"type": "thought", "message": text_resp[:300]}]

            # ── Step 6: Store this tick as a memory ──
            if current_embedding and self.vector_store:
                try:
                    thought = next(
                        (a.get("message", "") for a in actions if a.get("type") == "thought"),
                        "",
                    )
                    action_types = ",".join(
                        a.get("type", "") for a in actions if a.get("type") != "thought"
                    )
                    self.vector_store.store_memory(
                        embedding=current_embedding,
                        universe_id=universe_id,
                        metadata={
                            "thought": thought[:200],
                            "action_types": action_types[:200],
                            "iteration": iteration,
                            "coherence_score": round(coherence, 3),
                            "novelty_score": round(novelty, 3),
                        },
                    )

                    # Track recent embeddings for novelty (keep last 10)
                    if universe_id not in self._recent_embeddings:
                        self._recent_embeddings[universe_id] = []
                    self._recent_embeddings[universe_id].append(current_embedding)
                    if len(self._recent_embeddings[universe_id]) > 10:
                        self._recent_embeddings[universe_id] = self._recent_embeddings[universe_id][-10:]

                except Exception as store_err:
                    logger.error(f"[Tick] Failed to store memory: {store_err}")

            return actions, tokens, memory_info

        except Exception as e:
            logger.error(f"Architect runtime error: {e}", exc_info=True)
            raise

    # ─────────────────────────────────────────
    # Shape3D Pipeline — Blueprint → 3D Objects
    # ─────────────────────────────────────────
    async def analyze_blueprint_and_generate_3d(
        self, blueprint_b64: str, theme: str = "", object_index: int = 0
    ) -> list[dict]:
        """
        Full pipeline:
        1. Nano Banana 2 analyzes the Blueprint and detects the Nth object
        2. Nano Banana 2 generates isolated image for that object (white BG, centered)
        3. Shape3D VM converts it to a GLB mesh (sequentially)
        Returns list of { name, glb_base64, vertices, faces } dicts.
        """
        logger.info(f"[Shape3D Pipeline] Starting for theme='{theme}', index={object_index}...")

        # Step 1+2: Detect objects and generate isolated images (passed theme and index)
        isolated_objects = await self.vision_analyzer.analyze_and_isolate(
            blueprint_b64, theme=theme, object_index=object_index
        )

        if not isolated_objects:
            logger.warning("[Shape3D Pipeline] No objects isolated from Blueprint.")
            return []

        # Step 3: Send each isolated image to Shape3D (sequential)
        items = [(obj.name, obj.image_base64) for obj in isolated_objects]
        shape3d_results = await self.shape3d_service.generate_batch_sequential(
            items, model="triposr"
        )

        # Convert to dicts for JSON serialization
        results = []
        for i, r in enumerate(shape3d_results):
            # Find matching isolated object to get its image
            matching_isolated = isolated_objects[i] if i < len(isolated_objects) else None
            
            results.append({
                "name": r.name,
                "glb_base64": r.glb_base64,
                "vertices": r.vertices,
                "faces": r.faces,
                "isolated_image_base64": matching_isolated.image_base64 if matching_isolated else None
            })

        logger.info(
            f"[Shape3D Pipeline] Complete: {len(results)} 3D objects generated "
            f"from {len(isolated_objects)} isolated images"
        )
        return results
