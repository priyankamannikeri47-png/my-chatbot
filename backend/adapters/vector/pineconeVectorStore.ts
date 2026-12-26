import { env, redactSecretFromMessage } from "../../config/env.ts";
import { HttpError } from "../../middleware/errorHandler.ts";
import { embedQuery, embedTexts } from "../../services/embeddingService.ts";
import type { KnowledgeDocument, VectorSearchMatch } from "../../types/chat.ts";
import { getPineconeConnectionStatus, getPineconeNamespaceIndex } from "./pineconeClient.ts";
import type { VectorStoreProvider } from "./types.ts";

export function chunkTextForVectors(
  content: string,
  maxChars = 650,
  overlapChars = 90,
): string[] {
  const clean = content.replace(/\r\n/g, "\n").trim();
  if (!clean) return [];

  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < clean.length) {
    const sliceEnd = Math.min(clean.length, cursor + maxChars);
    let breakAt = sliceEnd;

    if (sliceEnd < clean.length) {
      const lastNewline = clean.lastIndexOf("\n", sliceEnd);
      const lastSpace = clean.lastIndexOf(" ", sliceEnd);
      if (lastNewline > cursor + maxChars * 0.5) {
        breakAt = lastNewline;
      } else if (lastSpace > cursor + maxChars * 0.5) {
        breakAt = lastSpace;
      }
    }

    const piece = clean.slice(cursor, breakAt).trim();
    if (piece) chunks.push(piece);
    if (breakAt >= clean.length) break;
    cursor = Math.max(breakAt - overlapChars, cursor + 1);
  }
  return chunks;
}

/**
 * Live Pinecone vector store implementation using dense embeddings
 * (Gemini `gemini-embedding-2` or OpenAI `text-embedding-3-small`)
 * for semantic search and Retrieval-Augmented Generation (RAG).
 */
export class PineconeVectorStore implements VectorStoreProvider {
  readonly id = "pinecone" as const;

  async upsertDocument(doc: KnowledgeDocument): Promise<number> {
    const chunks = chunkTextForVectors(doc.content);
    if (chunks.length === 0) return 0;

    try {
      const status = getPineconeConnectionStatus();
      const targetDim = status.dimension ?? env.embeddingDimensions;
      const { vectors } = await embedTexts(
        chunks.map((c) => `${doc.title} (${doc.category})\n${c}`),
        targetDim,
      );

      const nsIndex = getPineconeNamespaceIndex();
      const records = chunks.map((text, idx) => ({
        id: `${doc.id}#chunk_${idx}`,
        values: vectors[idx],
        metadata: {
          documentId: doc.id,
          userId: doc.userId || "shared",
          title: doc.title,
          category: doc.category,
          chunkIndex: idx,
          excerpt: text.slice(0, 600),
          updatedAt: doc.updatedAt,
        },
      }));

      await nsIndex.upsert({ records });
      return records.length;
    } catch (err) {
      if (err instanceof HttpError) throw err;
      const raw = err instanceof Error ? err.message : "Pinecone upsert failed.";
      throw new HttpError(502, redactSecretFromMessage(raw), "PINECONE_UPSERT_ERROR");
    }
  }

  async deleteDocument(documentId: string): Promise<void> {
    try {
      const nsIndex = getPineconeNamespaceIndex();
      await nsIndex.deleteMany({
        filter: { documentId: { $eq: String(documentId) } },
      });
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Pinecone delete failed.";
      throw new HttpError(502, redactSecretFromMessage(raw), "PINECONE_DELETE_ERROR");
    }
  }

  async search(query: string, topK = 4, userId?: string): Promise<VectorSearchMatch[]> {
    try {
      const status = getPineconeConnectionStatus();
      const targetDim = status.dimension ?? env.embeddingDimensions;
      const { vector } = await embedQuery(query, targetDim);
      if (vector.length === 0) return [];

      const nsIndex = getPineconeNamespaceIndex();
      const res = await nsIndex.query({
        vector,
        topK,
        includeMetadata: true,
        filter: userId
          ? { userId: { $in: ["shared", String(userId)] } }
          : { userId: { $eq: "shared" } },
      });

      const matches: VectorSearchMatch[] = [];
      for (const item of res.matches || []) {
        const meta = (item.metadata || {}) as Record<string, unknown>;
        matches.push({
          documentId: typeof meta.documentId === "string" ? meta.documentId : item.id,
          title: typeof meta.title === "string" ? meta.title : "Indexed Document",
          category: typeof meta.category === "string" ? meta.category : "Knowledge",
          excerpt: typeof meta.excerpt === "string" ? meta.excerpt : "",
          score: typeof item.score === "number" ? Number(item.score.toFixed(4)) : 0,
          chunkIndex: typeof meta.chunkIndex === "number" ? meta.chunkIndex : undefined,
        });
      }
      return matches;
    } catch (err) {
      if (err instanceof HttpError) throw err;
      const raw = err instanceof Error ? err.message : "Pinecone query failed.";
      throw new HttpError(502, redactSecretFromMessage(raw), "PINECONE_QUERY_ERROR");
    }
  }
}
