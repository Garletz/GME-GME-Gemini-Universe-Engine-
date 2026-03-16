// ============================================
// semanticMemoryService — Backend-driven semantic memory
// Memory is now managed server-side via ChromaDB + Gemini Embedding 2.
// This file is a thin local cache for UI display only.
// ============================================

interface MemoryEntry {
    id: string;
    thought: string;
    action: string;
    log: string;
    timestamp: number;
}

// Local cache of recent memories (for UI display, not for RAG)
const localCache: MemoryEntry[] = [];
const MAX_LOCAL_CACHE = 20;

/**
 * Append a memory to the local cache only.
 * The actual semantic memory is now stored server-side at each tick
 * via ChromaDB + Gemini Embedding 2 multimodal embeddings.
 */
export async function appendMemory(thought: string, action: string, log: string) {
    localCache.unshift({
        id: `local_${Date.now()}`,
        thought,
        action,
        log,
        timestamp: Date.now(),
    });
    if (localCache.length > MAX_LOCAL_CACHE) {
        localCache.length = MAX_LOCAL_CACHE;
    }
}

/**
 * Retrieve memories from local cache (fallback only).
 * The real semantic retrieval happens server-side and is injected
 * into the tick response by the ArchitectAgent.
 */
export async function retrieveRelevantMemories(_query: string, limit = 3): Promise<MemoryEntry[]> {
    return localCache.slice(0, limit);
}
