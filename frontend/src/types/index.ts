export type MessageRole = "user" | "assistant" | "system";
export type ReasoningMode = "fast" | "balanced" | "deep";
export type ResponseLanguage = "en" | "kn" | "hi";
export type AnswerLength = "short" | "detailed";
export type WorkspaceView =
  | "home"
  | "tools"
  | "chat"
  | "history"
  | "voice"
  | "writing"
  | "coding"
  | "translate"
  | "summarizer"
  | "study"
  | "document"
  | "vision"
  | "image-gen"
  | "search"
  | "knowledge"
  | "architecture"
  | "settings"
  | "profile"
  | "help";

export interface ToolsStatusResponse {
  textAi: {
    ready: boolean;
    activeProvider: "openai" | "gemini" | "none";
    openaiConfigured: boolean;
    geminiConfigured: boolean;
    model: string;
    missingEnv: string[];
    note: string;
  };
  webSearch: {
    ready: boolean;
    serviceName: string;
    missingEnv: string[];
    note: string;
  };
  imageGeneration: {
    ready: boolean;
    requiresPaidKey: boolean;
    serviceName: string;
    missingEnv: string[];
    note: string;
  };
  documentParser: {
    ready: boolean;
    supportedFormats: string[];
    maxFileSizeMb: number;
    note: string;
  };
}

export interface AuthenticatedAccount {
  id: string;
  email: string;
  authProvider: "local" | "oauth";
  status: "active" | "suspended";
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface UserProfile {
  name: string;
  role: string;
  email: string;
  bio: string;
  accentColor: string;
}

export interface AppSettings {
  theme?: "light" | "dark";
  defaultMode: ReasoningMode;
  defaultLanguage: ResponseLanguage;
  defaultAnswerLength: AnswerLength;
  defaultUseKnowledge: boolean;
  voiceAutoSpeak: boolean;
  voiceRate: number;
  voicePitch: number;
  compactMessages: boolean;
  saveChatHistory: boolean;
  indexUploadedDocuments: boolean;
}

export interface AuthSessionResponse {
  token: string;
  expiresAt: string;
  account: AuthenticatedAccount;
  profile: {
    userId: string;
    name: string;
    role: string;
    bio: string;
    accentColor: string;
    updatedAt: string;
  };
  preferences: AppSettings & { userId: string; updatedAt: string };
}

export interface CitationItem {
  documentId: string;
  title: string;
  excerpt: string;
  score?: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  createdAt: string;
  mode?: ReasoningMode;
  provider?: string;
  citations?: CitationItem[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  mode: ReasoningMode;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  lastMessagePreview: string;
}

export interface ConversationDetail extends ConversationSummary {
  messages: ChatMessage[];
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  content: string;
  category: string;
  createdAt: string;
  updatedAt: string;
  chunkCount: number;
}

export interface VectorSearchMatch {
  documentId: string;
  title: string;
  category: string;
  excerpt: string;
  score: number;
}

export interface AdapterItem {
  id: string;
  name: string;
  configured: boolean;
  active: boolean;
  role: string;
  envVars: string[];
}

export interface ArchitectureInfo {
  platform: string;
  tagline: string;
  adapters: {
    llm: { active: string; adapters: AdapterItem[] };
    database: { active: string; adapters: AdapterItem[] };
    vectorStore: { active: string; adapters: AdapterItem[] };
  };
  endpoints: Array<{
    method: string;
    path: string;
    description: string;
  }>;
}

export type IntegrationConnectionState =
  | "not_configured"
  | "configured_untested"
  | "connected"
  | "error";

export interface MongoConnectionStatus {
  service: "mongodb";
  configured: boolean;
  tested: boolean;
  connected: boolean;
  status: IntegrationConnectionState;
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
  status: IntegrationConnectionState;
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

export interface UploadedDocumentMetadataItem {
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

export interface IntegrationStatusResponse {
  developmentModeActive: boolean;
  mongodb: MongoConnectionStatus;
  pinecone: PineconeConnectionStatus;
  stats: {
    uploadedDocumentMetadataCount: number;
  };
  setupInstructions: {
    mongodb: string[];
    pinecone: string[];
  };
}

export interface RagQueryResponse {
  query: string;
  answer: string;
  provider: string;
  vectorBackend: "pinecone" | "memory";
  matches: VectorSearchMatch[];
  citations: CitationItem[];
}
