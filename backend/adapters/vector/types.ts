import type { KnowledgeDocument, VectorSearchMatch } from "../../types/chat.ts";

export interface VectorStoreProvider {
  readonly id: "memory" | "pinecone";
  upsertDocument(doc: KnowledgeDocument): Promise<number>;
  deleteDocument(documentId: string): Promise<void>;
  search(query: string, topK?: number, userId?: string): Promise<VectorSearchMatch[]>;
}
