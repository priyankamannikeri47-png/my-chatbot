import crypto from "node:crypto";

/**
 * Centralized server-side environment configuration for AIVO AI.
 * Keeps all secrets strictly on the server and exposes non-sensitive
 * readiness flags for adapter selection.
 */

export type LLMProviderName = "gemini" | "openai";
export type DBProviderName = "memory" | "mongodb";
export type VectorProviderName = "memory" | "pinecone";
export type EmbeddingProviderName = "auto" | "gemini" | "openai";

function parseLLMProvider(value: string | undefined): LLMProviderName {
  return value === "openai" ? "openai" : "gemini";
}

function parseDBProvider(value: string | undefined): DBProviderName {
  return value === "mongodb" ? "mongodb" : "memory";
}

function parseVectorProvider(value: string | undefined): VectorProviderName {
  return value === "pinecone" ? "pinecone" : "memory";
}

function parseEmbeddingProvider(value: string | undefined): EmbeddingProviderName {
  if (value === "gemini" || value === "openai") return value;
  return "auto";
}

function parseOptionalInt(value: string | undefined): number | undefined {
  if (!value?.trim()) return undefined;
  const n = Number(value.trim());
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

const RUNTIME_EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");

export const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  appUrl: process.env.APP_URL || "",
  sessionSecret: process.env.SESSION_SECRET?.trim() || RUNTIME_EPHEMERAL_SECRET,

  // Active AI provider configuration
  llmProvider: parseLLMProvider(process.env.LLM_PROVIDER),
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || "",
  geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",

  // OpenAI API adapter configuration
  openaiApiKey: process.env.OPENAI_API_KEY?.trim() || "",
  openaiModel: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",

  // MongoDB repository adapter configuration
  dbProvider: parseDBProvider(process.env.DB_PROVIDER),
  mongodbUri: process.env.MONGODB_URI?.trim() || "",
  mongodbDbName: process.env.MONGODB_DB_NAME?.trim() || "aivo_ai",

  // Pinecone vector store & embedding adapter configuration
  vectorProvider: parseVectorProvider(process.env.VECTOR_PROVIDER),
  pineconeApiKey: process.env.PINECONE_API_KEY?.trim() || "",
  pineconeIndex: process.env.PINECONE_INDEX?.trim() || "",
  pineconeNamespace: process.env.PINECONE_NAMESPACE?.trim() || "aivo-default",
  embeddingProvider: parseEmbeddingProvider(process.env.EMBEDDING_PROVIDER),
  embeddingDimensions: parseOptionalInt(process.env.EMBEDDING_DIMENSIONS),
};

export function isMongoConfigured(): boolean {
  return env.mongodbUri.length > 0 && /^mongodb(\+srv)?:\/\//i.test(env.mongodbUri);
}

export function isPineconeConfigured(): boolean {
  return env.pineconeApiKey.length > 0 && env.pineconeIndex.length > 0;
}

export function redactSecretFromMessage(message: string): string {
  return message
    .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, "mongodb$1://***:***@")
    .replace(/sk-[a-zA-Z0-9_-]{10,}/g, "sk-***")
    .replace(/pcsk_[a-zA-Z0-9_-]{10,}/g, "pcsk_***")
    .replace(/AIza[a-zA-Z0-9_-]{10,}/g, "AIza***");
}

export function getPublicAdapterStatus() {
  const geminiReady = env.geminiApiKey.length > 0 && env.geminiApiKey !== "MY_GEMINI_API_KEY";
  const openaiReady = env.openaiApiKey.length > 0 && env.openaiApiKey !== "MY_OPENAI_API_KEY";
  const mongoConfigured = isMongoConfigured();
  const pineconeConfigured = isPineconeConfigured();

  const openaiActive = env.llmProvider === "openai" || openaiReady;

  return {
    llm: {
      active: openaiActive ? "openai" : "gemini",
      adapters: [
        {
          id: "openai",
          name: "OpenAI API",
          configured: openaiReady,
          active: openaiActive,
          role: "Streaming Chat Completions backend (activates automatically with OPENAI_API_KEY)",
          envVars: ["OPENAI_API_KEY", "OPENAI_MODEL", "LLM_PROVIDER"],
        },
        {
          id: "gemini",
          name: "Gemini Interactions API",
          configured: geminiReady,
          active: !openaiActive,
          role: "Built-in streaming backend active when OPENAI_API_KEY is not configured",
          envVars: ["GEMINI_API_KEY"],
        },
      ],
    },
    database: {
      active: env.dbProvider === "mongodb" && mongoConfigured ? "mongodb" : "memory",
      adapters: [
        {
          id: "memory",
          name: "In-Memory Development Store",
          configured: true,
          active: env.dbProvider !== "mongodb" || !mongoConfigured,
          role: "Development-mode persistence synced with browser cache",
          envVars: [],
        },
        {
          id: "mongodb",
          name: "MongoDB Atlas / Server",
          configured: mongoConfigured,
          active: false, // Truthfulness: only confirmed connected after live connection test
          role: "Users, profiles, chat history, messages, uploaded document metadata & preferences",
          envVars: ["DB_PROVIDER", "MONGODB_URI", "MONGODB_DB_NAME"],
        },
      ],
    },
    vectorStore: {
      active: env.vectorProvider === "pinecone" && pineconeConfigured ? "pinecone" : "memory",
      adapters: [
        {
          id: "memory",
          name: "Local Keyword Index",
          configured: true,
          active: env.vectorProvider !== "pinecone" || !pineconeConfigured,
          role: "Development-mode chunk retrieval when Pinecone is not configured",
          envVars: [],
        },
        {
          id: "pinecone",
          name: "Pinecone Vector Index (RAG)",
          configured: pineconeConfigured,
          active: false, // Truthfulness: only confirmed connected after live index test
          role: "Dense embeddings, semantic search, and Retrieval-Augmented Generation",
          envVars: ["VECTOR_PROVIDER", "PINECONE_API_KEY", "PINECONE_INDEX", "PINECONE_NAMESPACE"],
        },
      ],
    },
  };
}
