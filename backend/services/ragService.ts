import {
  ensureVectorIndexSeeded,
  getActiveVectorStore,
  getPineconeConnectionStatus,
  testPineconeConnection,
} from "../adapters/vector/index.ts";
import { chunkTextForVectors } from "../adapters/vector/pineconeVectorStore.ts";
import type { CitationItem, KnowledgeDocument, VectorSearchMatch } from "../types/chat.ts";
import { runTextAnalysis } from "./aiToolsService.ts";
import { getActiveEmbeddingInfo } from "./embeddingService.ts";

export interface RagQueryResult {
  query: string;
  answer: string;
  provider: string;
  vectorBackend: "pinecone" | "memory";
  matches: VectorSearchMatch[];
  citations: CitationItem[];
}

/**
 * Reusable Retrieval-Augmented Generation (RAG) service.
 * Uses Pinecone semantic vector search when configured and tested,
 * or falls back cleanly to the local keyword chunk index in dev mode.
 */
export const ragService = {
  getStatus() {
    return getPineconeConnectionStatus();
  },

  async testConnection() {
    return testPineconeConnection();
  },

  chunkText(text: string): string[] {
    return chunkTextForVectors(text);
  },

  async indexDocument(doc: KnowledgeDocument): Promise<{
    chunkCount: number;
    vectorBackend: "pinecone" | "memory";
    embeddingModel: string;
  }> {
    await ensureVectorIndexSeeded();
    const store = getActiveVectorStore();
    const chunkCount = await store.upsertDocument(doc);
    const embedInfo = getActiveEmbeddingInfo();
    return {
      chunkCount,
      vectorBackend: store.id,
      embeddingModel: store.id === "pinecone" ? embedInfo.model : "local-keyword-tokens",
    };
  },

  async deleteDocument(documentId: string): Promise<void> {
    await ensureVectorIndexSeeded();
    const store = getActiveVectorStore();
    await store.deleteDocument(documentId);
  },

  async retrieveRelevantContext(
    query: string,
    topK = 4,
    userId?: string,
  ): Promise<{ vectorBackend: "pinecone" | "memory"; matches: VectorSearchMatch[] }> {
    await ensureVectorIndexSeeded();
    const store = getActiveVectorStore();
    const matches = await store.search(query, topK, userId);
    return { vectorBackend: store.id, matches };
  },

  async answerWithRag(query: string, topK = 4, userId?: string): Promise<RagQueryResult> {
    const { vectorBackend, matches } = await this.retrieveRelevantContext(query, topK, userId);
    const citations: CitationItem[] = matches.map((m) => ({
      documentId: m.documentId,
      title: m.title,
      excerpt: m.excerpt,
      score: m.score,
    }));

    if (matches.length === 0) {
      return {
        query,
        answer:
          "No matching passages were found in your indexed documents or knowledge notes. Add documents to your Document Library or upload a document first.",
        provider: "rag-retrieval",
        vectorBackend,
        matches: [],
        citations: [],
      };
    }

    const contextBlock = matches
      .map(
        (m, idx) =>
          `[Source ${idx + 1}: ${m.title} (${m.category}, score ${m.score})]\n${m.excerpt}`,
      )
      .join("\n\n");

    const aiRes = await runTextAnalysis({
      systemInstruction:
        "You are AIVO AI Retrieval-Augmented Assistant. Answer the user's question accurately using the retrieved document passages below. Cite source numbers like [Source 1] inline and state clearly if any detail is missing from the retrieved sources.",
      userPrompt: `Retrieved Context:\n${contextBlock}\n\nQuestion:\n${query}`,
      maxTokens: 1600,
    });

    return {
      query,
      answer: aiRes.text || "Unable to synthesize a grounded answer.",
      provider: aiRes.provider,
      vectorBackend,
      matches,
      citations,
    };
  },
};
