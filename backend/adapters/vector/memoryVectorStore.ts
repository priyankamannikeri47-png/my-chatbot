import type { KnowledgeDocument, VectorSearchMatch } from "../../types/chat.ts";
import type { VectorStoreProvider } from "./types.ts";

interface IndexedChunk {
  id: string;
  documentId: string;
  userId: string;
  title: string;
  category: string;
  text: string;
  tokens: Set<string>;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
  "have", "has", "had", "into", "about", "what", "when", "where", "how", "why",
  "can", "will", "would", "could", "should", "your", "our", "their", "its", "not",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOP_WORDS.has(token));
}

function splitIntoChunks(content: string, maxChars = 480): string[] {
  const paragraphs = content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return [];

  const chunks: string[] = [];
  let buffer = "";

  for (const para of paragraphs) {
    if (buffer.length + para.length + 2 <= maxChars) {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    } else {
      if (buffer) chunks.push(buffer);
      if (para.length <= maxChars) {
        buffer = para;
      } else {
        for (let i = 0; i < para.length; i += maxChars) {
          chunks.push(para.slice(i, i + maxChars).trim());
        }
        buffer = "";
      }
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

export class MemoryVectorStore implements VectorStoreProvider {
  readonly id = "memory" as const;
  private chunks = new Map<string, IndexedChunk[]>();

  async upsertDocument(doc: KnowledgeDocument): Promise<number> {
    const rawChunks = splitIntoChunks(doc.content);
    const indexed = rawChunks.map((text, index) => ({
      id: `${doc.id}_chunk_${index}`,
      documentId: doc.id,
      userId: doc.userId || "shared",
      title: doc.title,
      category: doc.category,
      text,
      tokens: new Set(tokenize(`${doc.title} ${doc.category} ${text}`)),
    }));
    this.chunks.set(doc.id, indexed);
    return indexed.length;
  }

  async deleteDocument(documentId: string): Promise<void> {
    this.chunks.delete(documentId);
  }

  async search(query: string, topK = 3, userId?: string): Promise<VectorSearchMatch[]> {
    const queryTokens = tokenize(query);
    if (queryTokens.length === 0) return [];

    const scored: VectorSearchMatch[] = [];

    for (const docChunks of this.chunks.values()) {
      for (const chunk of docChunks) {
        if (chunk.userId !== "shared" && (!userId || chunk.userId !== userId)) {
          continue;
        }
        let overlap = 0;
        for (const token of queryTokens) {
          if (chunk.tokens.has(token)) {
            overlap += 1;
          }
        }
        if (overlap > 0) {
          const score = Number((overlap / Math.sqrt(queryTokens.length * Math.max(chunk.tokens.size, 1))).toFixed(3));
          scored.push({
            documentId: chunk.documentId,
            title: chunk.title,
            category: chunk.category,
            excerpt: chunk.text.slice(0, 260),
            score,
          });
        }
      }
    }

    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}
