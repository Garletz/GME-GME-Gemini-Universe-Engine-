"""
CoherenceEngine — Measures scene-to-Blueprint convergence and pattern novelty.
Uses cosine similarity on embeddings to guide the Architect agent.
"""
import logging
import numpy as np
from numpy.linalg import norm

logger = logging.getLogger("dataverse-coherence")


class CoherenceEngine:
    """
    Computes real-time metrics to guide the Architect:
    - coherence: how close the current scene is to the dream Blueprint
    - novelty: how different this tick is from recent ticks (prevents repetition)
    """

    @staticmethod
    def cosine_similarity(a: list[float], b: list[float]) -> float:
        """Compute cosine similarity between two vectors."""
        va = np.array(a, dtype=np.float32)
        vb = np.array(b, dtype=np.float32)
        na, nb = norm(va), norm(vb)
        if na == 0 or nb == 0:
            return 0.0
        return float(np.dot(va, vb) / (na * nb))

    @classmethod
    def compute_coherence(
        cls, scene_embedding: list[float], dream_embedding: list[float] | None
    ) -> float:
        """
        Coherence score: cosine similarity between current scene and dream Blueprint.
        Returns 0.0 to 1.0 (higher = closer to Blueprint).
        Returns -1.0 if no dream reference exists.
        """
        if dream_embedding is None:
            return -1.0
        raw = cls.cosine_similarity(scene_embedding, dream_embedding)
        # Clamp to [0, 1] since cosine can technically go negative
        return max(0.0, min(1.0, raw))

    @classmethod
    def compute_novelty(
        cls,
        current_embedding: list[float],
        past_embeddings: list[list[float]],
    ) -> float:
        """
        Novelty score: inverse average similarity to recent ticks.
        Returns 0.0 to 1.0 (higher = more novel / diverse).
        Returns 1.0 if no past embeddings.
        """
        if not past_embeddings:
            return 1.0

        similarities = [
            cls.cosine_similarity(current_embedding, past)
            for past in past_embeddings
        ]
        avg_similarity = sum(similarities) / len(similarities)
        # Novelty = 1 - avg_similarity (high similarity → low novelty)
        return max(0.0, min(1.0, 1.0 - avg_similarity))

    @classmethod
    def format_guidance(
        cls,
        coherence: float,
        novelty: float,
        iteration: int,
        max_iteration: int,
    ) -> str:
        """
        Generate human-readable guidance for the Architect's prompt context.
        """
        lines = []

        # Coherence guidance
        if coherence < 0:
            lines.append("No Blueprint available — build freely and creatively.")
        elif coherence < 0.25:
            lines.append(
                f"Coherence: {coherence:.2f}/1.0 — Very far from the Blueprint. "
                "Establish the core mood: dominant colors, background atmosphere, and major structures."
            )
        elif coherence < 0.50:
            lines.append(
                f"Coherence: {coherence:.2f}/1.0 — Foundation visible. "
                "Add secondary elements, depth layers, and thematic details to converge."
            )
        elif coherence < 0.75:
            lines.append(
                f"Coherence: {coherence:.2f}/1.0 — Good progress. "
                "Refine details, lighting, and spatial harmony. Fill empty zones."
            )
        else:
            lines.append(
                f"Coherence: {coherence:.2f}/1.0 — Excellent match with the Blueprint! "
                "Focus on polish, subtle animations, and unique flourishes."
            )

        # Novelty guidance
        if novelty < 0.3:
            lines.append(
                f"Novelty: {novelty:.2f} — WARNING: You are repeating patterns. "
                "Try a completely different region, object type, or spatial arrangement."
            )
        elif novelty < 0.6:
            lines.append(
                f"Novelty: {novelty:.2f} — Moderate variety. Consider exploring untouched "
                "regions or introducing a new structural element."
            )
        else:
            lines.append(f"Novelty: {novelty:.2f} — Good diversity. Keep innovating.")

        # Progress guidance
        progress = iteration / max_iteration if max_iteration > 0 else 0
        if progress > 0.8:
            lines.append(
                f"Progress: {iteration}/{max_iteration} — Final iterations! "
                "Focus on cohesion and finishing touches, not new structures."
            )
        elif progress > 0.5:
            lines.append(
                f"Progress: {iteration}/{max_iteration} — Past halfway. "
                "Consolidate existing work while adding refinements."
            )

        return "\n".join(lines)
