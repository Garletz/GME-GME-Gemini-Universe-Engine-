"""
EmbeddingService — Gemini Embedding 2 Multimodal
Centralizes all calls to gemini-embedding-2-preview.
Supports text, image, and aggregated (text+image) embeddings.
"""
import os
import logging
import numpy as np
from numpy.linalg import norm
from typing import Optional

from google import genai
from google.genai import types

logger = logging.getLogger("dataverse-embedding")

# Default embedding dimension (MRL — Matryoshka Representation Learning)
DEFAULT_DIM = 768
MODEL_NAME = "gemini-embedding-2-preview"


class EmbeddingService:
    """
    Wraps Gemini Embedding 2 Preview for multimodal embeddings.
    All vectors are L2-normalized before returning.
    """

    def __init__(self, api_key: str | None = None, dimension: int = DEFAULT_DIM):
        self.dimension = dimension
        key = api_key or os.getenv("GOOGLE_API_KEY") or os.getenv("VITE_GEMINI_API_KEY")
        if key:
            self.client = genai.Client(api_key=key)
        else:
            self.client = genai.Client()
        logger.info(f"[EmbeddingService] Initialized — dim={self.dimension}, model={MODEL_NAME}")

    def _normalize(self, vec: list[float]) -> list[float]:
        """L2-normalize a vector (required for dims < 3072)."""
        arr = np.array(vec, dtype=np.float32)
        n = norm(arr)
        if n > 0:
            arr = arr / n
        return arr.tolist()

    def embed_text(self, text: str, task_type: str = "RETRIEVAL_DOCUMENT") -> list[float]:
        """
        Embed a text string.
        task_type: RETRIEVAL_DOCUMENT (for storage), RETRIEVAL_QUERY (for search),
                   SEMANTIC_SIMILARITY, CLASSIFICATION, CLUSTERING
        """
        try:
            result = self.client.models.embed_content(
                model=MODEL_NAME,
                contents=text,
                config=types.EmbedContentConfig(
                    task_type=task_type,
                    output_dimensionality=self.dimension,
                ),
            )
            vec = result.embeddings[0].values
            return self._normalize(vec)
        except Exception as e:
            logger.error(f"[EmbeddingService] embed_text failed: {e}")
            return [0.0] * self.dimension

    def embed_image(self, image_bytes: bytes, mime_type: str = "image/jpeg") -> list[float]:
        """
        Embed a single image.
        """
        try:
            result = self.client.models.embed_content(
                model=MODEL_NAME,
                contents=[
                    types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
                ],
                config=types.EmbedContentConfig(
                    output_dimensionality=self.dimension,
                ),
            )
            vec = result.embeddings[0].values
            return self._normalize(vec)
        except Exception as e:
            logger.error(f"[EmbeddingService] embed_image failed: {e}")
            return [0.0] * self.dimension

    def embed_multimodal(
        self,
        text: str,
        image_bytes: Optional[bytes] = None,
        mime_type: str = "image/jpeg",
    ) -> list[float]:
        """
        Embed text + image together as ONE aggregated vector.
        Uses a single Content entry with multiple parts → produces 1 embedding.
        If no image is provided, falls back to text-only embedding.
        """
        try:
            parts = [types.Part.from_text(text=text)]
            if image_bytes:
                parts.append(
                    types.Part.from_bytes(data=image_bytes, mime_type=mime_type)
                )

            result = self.client.models.embed_content(
                model=MODEL_NAME,
                contents=[
                    types.Content(role="user", parts=parts),
                ],
                config=types.EmbedContentConfig(
                    output_dimensionality=self.dimension,
                ),
            )
            vec = result.embeddings[0].values
            return self._normalize(vec)
        except Exception as e:
            logger.error(f"[EmbeddingService] embed_multimodal failed: {e}")
            # Fallback: try text-only
            if image_bytes:
                return self.embed_text(text)
            return [0.0] * self.dimension

    def embed_batch_texts(
        self, texts: list[str], task_type: str = "RETRIEVAL_DOCUMENT"
    ) -> list[list[float]]:
        """
        Batch embed multiple text strings in one API call.
        """
        try:
            result = self.client.models.embed_content(
                model=MODEL_NAME,
                contents=texts,
                config=types.EmbedContentConfig(
                    task_type=task_type,
                    output_dimensionality=self.dimension,
                ),
            )
            return [self._normalize(e.values) for e in result.embeddings]
        except Exception as e:
            logger.error(f"[EmbeddingService] embed_batch_texts failed: {e}")
            return [[0.0] * self.dimension for _ in texts]
