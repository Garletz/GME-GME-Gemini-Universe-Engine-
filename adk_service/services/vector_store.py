"""
VectorStore — ChromaDB in-process for semantic memory.
One collection per universe, plus a 'dreams' collection for Blueprint references.
"""
import logging
from typing import Optional
import chromadb

logger = logging.getLogger("dataverse-vectorstore")


class VectorStore:
    """
    In-memory ChromaDB-backed vector store for DataVerse agent memories.
    - Per-universe collections for tick memories
    - A shared 'dreams' collection for Blueprint reference embeddings
    """

    def __init__(self):
        self.client = chromadb.Client()  # Ephemeral in-memory
        self._collections: dict[str, chromadb.Collection] = {}
        self._dream_collection = self.client.get_or_create_collection(
            name="dreams",
            metadata={"hnsw:space": "cosine"},
        )
        self._memory_counter: dict[str, int] = {}
        logger.info("[VectorStore] Initialized — ChromaDB in-memory")

    def _get_collection(self, universe_id: str) -> chromadb.Collection:
        """Get or create a collection for a specific universe."""
        safe_name = f"mem_{universe_id.replace('-', '_')}"
        if safe_name not in self._collections:
            self._collections[safe_name] = self.client.get_or_create_collection(
                name=safe_name,
                metadata={"hnsw:space": "cosine"},
            )
            self._memory_counter[safe_name] = 0
            logger.info(f"[VectorStore] Created collection: {safe_name}")
        return self._collections[safe_name]

    def store_memory(
        self,
        embedding: list[float],
        universe_id: str,
        metadata: dict,
    ) -> str:
        """
        Store a tick memory with its embedding and metadata.
        Returns the memory ID.
        """
        collection = self._get_collection(universe_id)
        safe_name = f"mem_{universe_id.replace('-', '_')}"
        self._memory_counter[safe_name] = self._memory_counter.get(safe_name, 0) + 1
        mem_id = f"tick_{self._memory_counter[safe_name]}"

        # ChromaDB metadata values must be str, int, float, or bool
        clean_meta = {}
        for k, v in metadata.items():
            if isinstance(v, (str, int, float, bool)):
                clean_meta[k] = v
            else:
                clean_meta[k] = str(v)

        collection.add(
            ids=[mem_id],
            embeddings=[embedding],
            metadatas=[clean_meta],
            documents=[clean_meta.get("thought", "")],
        )
        count = collection.count()
        logger.info(f"[VectorStore] Stored memory {mem_id} for {universe_id} (total: {count})")
        return mem_id

    def query_memories(
        self,
        embedding: list[float],
        universe_id: str,
        top_k: int = 5,
    ) -> list[dict]:
        """
        Query the most similar memories for a given universe.
        Returns list of {id, thought, metadata, distance}.
        """
        collection = self._get_collection(universe_id)
        count = collection.count()
        if count == 0:
            return []

        actual_k = min(top_k, count)
        results = collection.query(
            query_embeddings=[embedding],
            n_results=actual_k,
            include=["documents", "metadatas", "distances"],
        )

        memories = []
        if results and results["ids"] and results["ids"][0]:
            for i, mem_id in enumerate(results["ids"][0]):
                memories.append({
                    "id": mem_id,
                    "thought": results["documents"][0][i] if results["documents"] else "",
                    "metadata": results["metadatas"][0][i] if results["metadatas"] else {},
                    "distance": results["distances"][0][i] if results["distances"] else 1.0,
                })

        logger.info(f"[VectorStore] Retrieved {len(memories)} memories for {universe_id}")
        return memories

    def store_dream_reference(
        self,
        embedding: list[float],
        theme_id: str,
    ):
        """Store the Blueprint (dream) embedding as a reference for a theme."""
        # Upsert: replace if exists
        self._dream_collection.upsert(
            ids=[f"dream_{theme_id}"],
            embeddings=[embedding],
            metadatas=[{"theme_id": theme_id}],
            documents=[f"Dream reference for {theme_id}"],
        )
        logger.info(f"[VectorStore] Stored dream reference for theme: {theme_id}")

    def get_dream_reference(self, theme_id: str) -> Optional[list[float]]:
        """Retrieve the Blueprint embedding for a theme."""
        try:
            result = self._dream_collection.get(
                ids=[f"dream_{theme_id}"],
                include=["embeddings"],
            )
            if result and result["embeddings"] and len(result["embeddings"]) > 0:
                return result["embeddings"][0]
        except Exception:
            pass
        return None

    def clear_universe(self, universe_id: str):
        """Clear all memories for a universe."""
        safe_name = f"mem_{universe_id.replace('-', '_')}"
        if safe_name in self._collections:
            try:
                self.client.delete_collection(safe_name)
            except Exception:
                pass
            del self._collections[safe_name]
            self._memory_counter[safe_name] = 0
            logger.info(f"[VectorStore] Cleared collection: {safe_name}")

    def get_stats(self, universe_id: str) -> dict:
        """Get memory stats for a universe."""
        collection = self._get_collection(universe_id)
        dream_ref = self.get_dream_reference(universe_id)
        return {
            "universe_id": universe_id,
            "memory_count": collection.count(),
            "has_dream_reference": dream_ref is not None,
        }
