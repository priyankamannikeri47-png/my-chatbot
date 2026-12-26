export type MessageRole = "user" | "assistant" | "system";
export type ReasoningMode = "fast" | "balanced" | "deep";

export interface CitationItem {
  documentId: string;
  title: string;
  excerpt: string;
  score?: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  userId?: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  mode?: ReasoningMode;
  provider?: string;
  citations?: CitationItem[];
}

export interface Conversation {
  id: string;
  userId?: string;
  title: string;
  mode: ReasoningMode;
  pinned: boolean;
  providerSessionId?: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  lastMessagePreview: string;
}

export interface ConversationDetail extends Conversation {
  messages: ChatMessage[];
}

export interface KnowledgeDocument {
  id: string;
  userId?: string;
  title: string;
  category: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  chunkCount: number;
  pineconeIndexed?: boolean;
  embeddingModel?: string;
}

export interface UploadedDocumentMetadata {
  id: string;
  userId: string;
  fileName: string;
  fileType: "pdf" | "docx" | "txt";
  mimeType: string;
  sizeBytes: number;
  pageCount?: number;
  wordCount: number;
  charCount: number;
  sha256: string;
  pineconeIndexed: boolean;
  chunkCount: number;
  embeddingModel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserAccount {
  id: string;
  email: string;
  authProvider: "local" | "oauth";
  status: "active" | "suspended";
  passwordHash?: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export type SafeUserAccount = Omit<UserAccount, "passwordHash">;

export interface UserProfileRecord {
  userId: string;
  name: string;
  role: string;
  bio: string;
  accentColor: string;
  updatedAt: string;
}

export interface UserPreferencesRecord {
  userId: string;
  theme: "light" | "dark";
  defaultMode: ReasoningMode;
  defaultLanguage: "en" | "kn" | "hi";
  defaultAnswerLength: "short" | "detailed";
  defaultUseKnowledge: boolean;
  voiceAutoSpeak: boolean;
  voiceRate: number;
  voicePitch: number;
  compactMessages: boolean;
  saveChatHistory: boolean;
  indexUploadedDocuments: boolean;
  updatedAt: string;
}

export interface VectorSearchMatch {
  documentId: string;
  title: string;
  category: string;
  excerpt: string;
  score: number;
  chunkIndex?: number;
}

export type ConnectionState =
  | "not_configured"
  | "configured_untested"
  | "connected"
  | "error";

export interface MongoConnectionStatus {
  service: "mongodb";
  configured: boolean;
  tested: boolean;
  connected: boolean;
  status: ConnectionState;
  dbProviderEnv: "memory" | "mongodb";
  databaseName: string;
  activeRuntimeStore: "mongodb" | "memory_fallback";
  collections: string[];
  lastTestedAt: string | null;
  latencyMs: number | null;
  message: string;
  error: string | null;
}

export interface PineconeConnectionStatus {
  service: "pinecone";
  configured: boolean;
  tested: boolean;
  connected: boolean;
  status: ConnectionState;
  vectorProviderEnv: "memory" | "pinecone";
  indexName: string;
  namespace: string;
  embeddingProvider: string;
  activeRuntimeStore: "pinecone" | "memory_fallback";
  dimension: number | null;
  totalVectorCount: number | null;
  namespaceVectorCount: number | null;
  lastTestedAt: string | null;
  latencyMs: number | null;
  message: string;
  error: string | null;
}
