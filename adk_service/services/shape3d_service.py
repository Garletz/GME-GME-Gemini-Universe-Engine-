"""
Shape3DService — Sequential API client for Shape3D VM.
Enforces 1 request at a time (single GPU constraint) via asyncio.Lock.
Communicates with shape3d.opendatahive.com (TripoSR / Hunyuan3D).
"""
import os
import asyncio
import logging
from dataclasses import dataclass

import httpx
import trimesh
import base64
import io

logger = logging.getLogger("dataverse-shape3d")

DEFAULT_API_URL = "https://shape3d.opendatahive.com"
TRIPOSR_TIMEOUT = 60   # seconds
HUNYUAN_TIMEOUT = 120   # seconds


@dataclass
class Shape3DResult:
    """Result from a Shape3D generation."""
    name: str
    glb_base64: str
    vertices: int
    faces: int


class Shape3DService:
    """
    Client for the Shape3D VM API.
    Uses an asyncio.Lock to enforce sequential processing (single GPU).
    """

    def __init__(self):
        self.api_url = os.getenv("SHAPE3D_API_URL", DEFAULT_API_URL)
        self.api_key = os.getenv("SHAPE3D_API_KEY", "")
        self._lock = asyncio.Lock()
        self._http_client = httpx.AsyncClient(timeout=HUNYUAN_TIMEOUT)

        if not self.api_key:
            logger.warning("[Shape3D] SHAPE3D_API_KEY not set! Calls will fail with 401.")
        logger.info(f"[Shape3D] Initialized — URL={self.api_url}")

    def _decimate_mesh(self, glb_b64: str, target_faces: int = 25000) -> tuple[str, int, int]:
        """
        Reduces the polygon count of a GLB mesh using Quadratic Decimation.
        Returns (new_glb_b64, new_vertices, new_faces).
        """
        try:
            # Load glb from base64
            data=base64.b64decode(glb_b64)
            scene = trimesh.load(io.BytesIO(data), file_type='glb')
            
            # Trimesh.load returns a Scene if multiple meshes exist
            if isinstance(scene, trimesh.Scene):
                mesh = scene.dump(concatenate=True)
            else:
                mesh = scene

            current_faces = len(mesh.faces)
            logger.info(f"[DEBUG-OPT] Object '{glb_b64[:10]}...' has {current_faces} faces.")
            if current_faces <= target_faces:
                logger.info(f"[DEBUG-OPT] No decimation needed for {current_faces} faces.")
                return glb_b64, len(mesh.vertices), current_faces

            logger.info(f"[DEBUG-OPT] DECIMATING mesh from {current_faces} to {target_faces} faces...")
            
            # Simplify
            simplified = mesh.simplify_quadratic(target_faces)
            
            # Export back to GLB
            out_buffer = io.BytesIO()
            simplified.export(out_buffer, file_type='glb')
            new_b64 = base64.b64encode(out_buffer.getvalue()).decode('utf-8')
            
            logger.info(f"[DEBUG-OPT] Decimation COMPLETE: {len(simplified.faces)} faces remaining.")
            return new_b64, len(simplified.vertices), len(simplified.faces)
            
        except Exception as e:
            logger.error(f"[Shape3D] Decimation failed: {e}")
            return glb_b64, 0, 0 # Fallback to original if metadata fail

    async def generate_triposr(
        self,
        image_base64: str,
        name: str = "object",
        remove_background: bool = True,
        mc_resolution: int = 256,
    ) -> Shape3DResult | None:
        """
        Generate a 3D mesh using TripoSR (fast, ~3-8s).
        Acquires the GPU lock to ensure sequential processing.
        """
        async with self._lock:
            logger.info(f"[Shape3D] TripoSR generating '{name}'...")
            try:
                response = await self._http_client.post(
                    f"{self.api_url}/generate_triposr",
                    headers={
                        "Content-Type": "application/json",
                        "Authorization": f"Bearer {self.api_key}",
                    },
                    json={
                        "image": image_base64,
                        "remove_background": remove_background,
                        "foreground_ratio": 0.85,
                        "mc_resolution": mc_resolution,
                    },
                    timeout=TRIPOSR_TIMEOUT,
                )

                if response.status_code != 200:
                    logger.error(f"[Shape3D] TripoSR error {response.status_code}: "
                                 f"{response.text[:200]}")
                    return None

                data = response.json()

                if "error" in data:
                    logger.error(f"[Shape3D] TripoSR returned error: {data['error']}")
                    return None

                # Bypass destructive trimesh decimation to preserve textures/vertex colors
                opt_b64 = data.get("glb_base64", "")
                v_count, f_count = 0, 0

                result = Shape3DResult(
                    name=name,
                    glb_base64=opt_b64,
                    vertices=data.get("vertices", 0),
                    faces=f_count or data.get("faces", 0),
                )
                logger.info(f"[Shape3D] TripoSR done '{name}': "
                            f"{result.vertices} vertices, {result.faces} faces")
                return result

            except httpx.TimeoutException:
                logger.error(f"[Shape3D] TripoSR timeout for '{name}' (>{TRIPOSR_TIMEOUT}s)")
                return None
            except Exception as e:
                logger.error(f"[Shape3D] TripoSR failed for '{name}': {e}")
                return None

    async def generate_hunyuan(
        self,
        image_base64: str,
        name: str = "object",
        remove_background: bool = True,
        steps: int = 30,
        seed: int = 1234,
    ) -> Shape3DResult | None:
        """
        Generate a 3D mesh using Hunyuan3D (quality, ~30-90s).
        Acquires the GPU lock to ensure sequential processing.
        """
        async with self._lock:
            logger.info(f"[Shape3D] Hunyuan generating '{name}'...")
            try:
                response = await self._http_client.post(
                    f"{self.api_url}/generate_hunyuan",
                    headers={
                        "Content-Type": "application/json",
                        "Authorization": f"Bearer {self.api_key}",
                    },
                    json={
                        "image": image_base64,
                        "remove_background": remove_background,
                        "seed": seed,
                        "steps": steps,
                        "textured": True,  # Ensure textures are generated for realistic rendering
                    },
                    timeout=HUNYUAN_TIMEOUT,
                )

                if response.status_code != 200:
                    logger.error(f"[Shape3D] Hunyuan error {response.status_code}: "
                                 f"{response.text[:200]}")
                    return None

                data = response.json()

                if "error" in data:
                    logger.error(f"[Shape3D] Hunyuan returned error: {data['error']}")
                    return None

                # Bypass destructive trimesh decimation to preserve textures
                stats = data.get("stats", {})
                opt_b64 = data.get("glb_base64", "")
                v_count, f_count = 0, 0

                result = Shape3DResult(
                    name=name,
                    glb_base64=opt_b64,
                    vertices=stats.get("vertices", 0),
                    faces=f_count or stats.get("faces", 0),
                )
                logger.info(f"[Shape3D] Hunyuan done '{name}': "
                            f"{result.vertices} vertices, {result.faces} faces")
                return result

            except httpx.TimeoutException:
                logger.error(f"[Shape3D] Hunyuan timeout for '{name}' (>{HUNYUAN_TIMEOUT}s)")
                return None
            except Exception as e:
                logger.error(f"[Shape3D] Hunyuan failed for '{name}': {e}")
                return None

    async def generate_batch_sequential(
        self,
        items: list[tuple[str, str]],  # [(name, image_base64), ...]
        model: str = "triposr",
    ) -> list[Shape3DResult]:
        """
        Process multiple objects sequentially through Shape3D.
        Returns results as they complete (order preserved).
        """
        results: list[Shape3DResult] = []
        total = len(items)

        for i, (name, image_b64) in enumerate(items):
            logger.info(f"[Shape3D] Processing {i+1}/{total}: '{name}' via {model}")

            if model == "hunyuan":
                result = await self.generate_hunyuan(image_b64, name=name)
            else:
                result = await self.generate_triposr(image_b64, name=name)

            if result and result.glb_base64:
                results.append(result)
                logger.info(f"[Shape3D] ✓ '{name}' done ({i+1}/{total})")
            else:
                logger.warning(f"[Shape3D] ✗ '{name}' failed, skipping ({i+1}/{total})")

        logger.info(f"[Shape3D] Batch complete: {len(results)}/{total} succeeded")
        return results

    async def close(self):
        """Close the HTTP client."""
        await self._http_client.aclose()
