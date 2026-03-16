"""
VisionAnalyzer — Blueprint Object Detection + Isolated Image Generation
Uses gemini-3.1-flash-image-preview (Nano Banana 2) to:
  1. Analyze a Celestial Blueprint and detect the single most iconic object.
  2. Re-generate that object as an isolated image (white BG, centered)
     optimized for Shape3D VM / TripoSR 3D reconstruction.
"""
import os
import io
import json
import base64
import logging
from dataclasses import dataclass

from google import genai
from google.genai import types
from PIL import Image

logger = logging.getLogger("dataverse-vision")

VISION_MODEL = "gemini-3.1-flash-image-preview"
# We extract only the single most iconic object — better quality, faster pipeline
MAX_OBJECTS = 1


@dataclass
class DetectedObject:
    """An object detected in the Blueprint image."""
    name: str
    description: str
    importance: int  # 1-5


@dataclass
class IsolatedObject:
    """An object with its isolated image ready for Shape3D."""
    name: str
    image_base64: str   # PNG base64 (no data: prefix)
    width: int
    height: int


class VisionAnalyzer:
    """
    Analyzes a Blueprint image using Nano Banana 2 to detect objects,
    then generates isolated images of each for Shape3D processing.
    """

    def __init__(self, api_key: str | None = None):
        key = api_key or os.getenv("GOOGLE_API_KEY") or os.getenv("VITE_GEMINI_API_KEY")
        if key:
            self.client = genai.Client(api_key=key)
        else:
            self.client = genai.Client()
        logger.info(f"[VisionAnalyzer] Initialized with model={VISION_MODEL}")

    async def detect_objects(self, blueprint_b64: str, theme: str = "") -> list[DetectedObject]:
        """
        Analyze a Blueprint image and detect a prioritized list of the most iconic 3D objects.
        Respects the universe theme to avoid anomalies.
        """
        logger.info(f"[VisionAnalyzer] Detecting iconic objects in Blueprint (theme='{theme}')...")

        try:
            image_bytes = base64.b64decode(blueprint_b64)
            image_part = types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg")

            theme_constraint = f"STRICTLY follow the theme: '{theme}'. " if theme else ""
            prompt = (
                f"You are analyzing a 3D concept art image (a 'Celestial Blueprint').\n\n"
                f"{theme_constraint}"
                f"Identify the top 5 most iconic and visually prominent 3D objects in this image. "
                f"Focus on concrete, solid 3D objects (trees, rocks, crystals, buildings, creatures, etc.) "
                f"that are CONSISTENT with the theme '{theme}'.\n\n"
                f"CRITICAL: Order them by importance/prominence.\n\n"
                f"Provide for each:\n"
                f"- name: a short 2-3 word label (e.g. 'bioluminescent oak', 'plasma orb')\n"
                f"- description: a concise visual description for recreating this single object\n"
                f"- importance: 1-5 (5 is most important)\n\n"
                f"Return ONLY a valid JSON array of objects, no markdown:\n"
                f'[{{"name": "...", "description": "...", "importance": 5}}, ...]'
            )

            response = self.client.models.generate_content(
                model=VISION_MODEL,
                contents=[
                    types.Content(
                        role="user",
                        parts=[types.Part.from_text(text=prompt), image_part],
                    )
                ],
                config=types.GenerateContentConfig(
                    temperature=0.3,
                    response_mime_type="application/json",
                ),
            )

            raw = response.text.strip()
            objects_data = json.loads(raw)

            if not isinstance(objects_data, list):
                objects_data = [objects_data]

            detected = []
            for obj in objects_data:
                detected.append(DetectedObject(
                    name=obj.get("name", "unknown"),
                    description=obj.get("description", ""),
                    importance=int(obj.get("importance", 5)),
                ))

            # Sort by importance (highest first)
            detected.sort(key=lambda x: x.importance, reverse=True)
            logger.info(f"[VisionAnalyzer] Detected {len(detected)} objects: {[o.name for o in detected]}")
            return detected

        except Exception as e:
            logger.error(f"[VisionAnalyzer] Detection failed: {e}", exc_info=True)
            return []

    async def generate_isolated_image(self, obj: DetectedObject, blueprint_b64: str) -> IsolatedObject | None:
        """
        Use Nano Banana 2 (Gemini Multimodal) to generate an isolated image of the specific object
        found in the blueprint. 
        CRITICAL: We pass the blueprint as context so the IA 'extracts' the object visually.
        Output is optimized for TripoSR: 512x512, pure white background, centered.
        """
        logger.info(f"[VisionAnalyzer] Extracting isolated image for '{obj.name}' from Blueprint...")

        try:
            blueprint_bytes = base64.b64decode(blueprint_b64)
            blueprint_part = types.Part.from_bytes(data=blueprint_bytes, mime_type="image/jpeg")

            prompt = (
                f"Look at the provided 'Celestial Blueprint' image. I need to isolate the object named '{obj.name}'.\n"
                f"Description: {obj.description}\n\n"
                f"TASK: Generate a clean, isolated 3D product-render style image of THIS EXACT OBJECT from the blueprint.\n"
                f"CRITICAL REQUIREMENTS for 3D reconstruction quality:\n"
                f"- Pure white background (#FFFFFF), NO gradients, NO shadows on background\n"
                f"- This EXACT object only, perfectly centered in the frame\n"
                f"- Object fills 75-85% of the frame with clear margins\n"
                f"- Maintain the visual style, colors, and textures from the blueprint\n"
                f"- Slight 3/4 front angle to reveal depth and volume\n"
                f"- High detail texture and surface definition\n"
                f"- Square format, no text, no watermarks\n"
                f"The result must be a standalone image ready for 3D reconstruction."
            )

            response = self.client.models.generate_content(
                model=VISION_MODEL,
                contents=[
                    types.Content(
                        role="user",
                        parts=[types.Part.from_text(text=prompt), blueprint_part],
                    )
                ],
                config=types.GenerateContentConfig(
                    temperature=0.4,
                ),
            )

            # Extract generated image from response parts
            if response.candidates and response.candidates[0].content:
                for part in response.candidates[0].content.parts:
                    if part.inline_data and part.inline_data.mime_type.startswith("image/"):
                        img_bytes = part.inline_data.data
                        img_b64 = self._resize_and_encode(img_bytes, 512)
                        return IsolatedObject(
                            name=obj.name,
                            image_base64=img_b64,
                            width=512,
                            height=512,
                        )

            logger.warning(f"[VisionAnalyzer] No image generated for '{obj.name}'")
            return None

        except Exception as e:
            logger.error(f"[VisionAnalyzer] Image generation failed for '{obj.name}': {e}")
            return None

    async def analyze_and_isolate(self, blueprint_b64: str, theme: str = "", object_index: int = 0) -> list[IsolatedObject]:
        """
        Full pipeline: detect icons, and isolate the Nth object (defined by object_index).
        Returns list with 1 IsolatedObject.
        """
        logger.info(f"[VisionAnalyzer] Pipeline trigger: index={object_index} theme='{theme}'")

        # Step 1: Detect all iconic objects
        detected = await self.detect_objects(blueprint_b64, theme=theme)
        if not detected:
            return []

        # Step 2: Select the object at the requested index
        if object_index >= len(detected):
            logger.warning(f"[VisionAnalyzer] Index {object_index} out of bounds (max={len(detected)-1})")
            # Fallback to last object or wrap around? Let's just return empty to stop auto-iteration
            return []

        target_obj = detected[object_index]
        logger.info(f"[VisionAnalyzer] Target object [{object_index}]: '{target_obj.name}'")

        # Step 3: Generate isolated image USING the blueprint as context (Multimodal)
        result = await self.generate_isolated_image(target_obj, blueprint_b64)
        
        if result:
            return [result]
        return []

    @staticmethod
    def _resize_and_encode(image_bytes: bytes, target_size: int = 512) -> str:
        """Resize image to target_size×target_size and encode to base64 PNG."""
        img = Image.open(io.BytesIO(image_bytes))

        # Convert to RGBA for proper background handling
        if img.mode != "RGBA":
            img = img.convert("RGBA")

        # Create white background canvas
        canvas = Image.new("RGBA", (target_size, target_size), (255, 255, 255, 255))

        # Resize maintaining aspect ratio
        img.thumbnail((target_size, target_size), Image.Resampling.LANCZOS)

        # Center on canvas
        offset_x = (target_size - img.width) // 2
        offset_y = (target_size - img.height) // 2
        canvas.paste(img, (offset_x, offset_y), img)

        # Convert to RGB (white bg) and encode
        final = canvas.convert("RGB")
        buffer = io.BytesIO()
        final.save(buffer, format="PNG")
        return base64.b64encode(buffer.getvalue()).decode("utf-8")
