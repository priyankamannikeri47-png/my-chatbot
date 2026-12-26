import { Router } from "express";
import { getMongoConnectionStatus } from "../adapters/database/index.ts";
import { getPineconeConnectionStatus } from "../adapters/vector/index.ts";
import { getPublicAdapterStatus } from "../config/env.ts";

export const healthRouter = Router();

healthRouter.get("/health", (_req, res) => {
  const mongo = getMongoConnectionStatus();
  const pinecone = getPineconeConnectionStatus();
  res.json({
    ok: true,
    service: "aivo-ai-backend",
    timestamp: new Date().toISOString(),
    storageMode: {
      database: mongo.activeRuntimeStore,
      vectorStore: pinecone.activeRuntimeStore,
    },
  });
});

healthRouter.get("/architecture", (_req, res) => {
  const adapters = getPublicAdapterStatus();
  const mongo = getMongoConnectionStatus();
  const pinecone = getPineconeConnectionStatus();

  adapters.database.active = mongo.activeRuntimeStore === "mongodb" ? "mongodb" : "memory";
  adapters.database.adapters = adapters.database.adapters.map((item) => {
    if (item.id === "mongodb") {
      return { ...item, active: mongo.connected && mongo.activeRuntimeStore === "mongodb" };
    }
    if (item.id === "memory") {
      return { ...item, active: mongo.activeRuntimeStore !== "mongodb" };
    }
    return item;
  });

  adapters.vectorStore.active = pinecone.activeRuntimeStore === "pinecone" ? "pinecone" : "memory";
  adapters.vectorStore.adapters = adapters.vectorStore.adapters.map((item) => {
    if (item.id === "pinecone") {
      return { ...item, active: pinecone.connected && pinecone.activeRuntimeStore === "pinecone" };
    }
    if (item.id === "memory") {
      return { ...item, active: pinecone.activeRuntimeStore !== "pinecone" };
    }
    return item;
  });

  res.json({
    platform: "AIVO AI",
    tagline: "Think Smarter. Explore Further.",
    adapters,
    endpoints: [
      { method: "POST", path: "/api/chat/stream", description: "Server-Sent Events streaming chat turn" },
      { method: "GET", path: "/api/conversations", description: "List and search conversations" },
      { method: "POST", path: "/api/conversations", description: "Create a new conversation" },
      { method: "PATCH", path: "/api/conversations/:id", description: "Rename, pin, or change mode" },
      { method: "DELETE", path: "/api/conversations/:id", description: "Delete a conversation" },
      { method: "GET", path: "/api/knowledge", description: "List indexed knowledge context" },
      { method: "POST", path: "/api/knowledge", description: "Add, embed, and chunk a knowledge note" },
      { method: "POST", path: "/api/knowledge/search", description: "Run semantic / keyword retrieval query" },
      { method: "GET", path: "/api/integrations/status", description: "Honest MongoDB & Pinecone status and setup steps" },
      { method: "POST", path: "/api/integrations/mongodb/test", description: "Run live MongoDB connection & index verification" },
      { method: "POST", path: "/api/integrations/pinecone/test", description: "Run live Pinecone index stats & connection test" },
      { method: "POST", path: "/api/integrations/rag/query", description: "Retrieval-Augmented Generation query across indexed docs" },
      { method: "GET", path: "/api/integrations/documents/metadata", description: "List uploaded document metadata records" },
      { method: "PUT", path: "/api/integrations/user/:userId", description: "Sync user account, profile, and preferences" },
      { method: "GET", path: "/api/tools/status", description: "Inspect readiness of AI tools and external services" },
      { method: "POST", path: "/api/tools/write", description: "AI Writing Assistant generator" },
      { method: "POST", path: "/api/tools/code", description: "AI Coding Assistant generator" },
      { method: "POST", path: "/api/tools/summarize", description: "AI Summarizer text distillation" },
      { method: "POST", path: "/api/tools/study", description: "AI Study Assistant notes, flashcards, and quizzes" },
      { method: "POST", path: "/api/tools/translate", description: "AI Translation Assistant" },
      { method: "POST", path: "/api/tools/search", description: "Live Web Search with citations" },
      { method: "POST", path: "/api/tools/generate-image", description: "AI Image Generation studio" },
      { method: "POST", path: "/api/tools/document/upload", description: "PDF, DOCX, TXT upload, metadata & RAG indexing" },
    ],
  });
});
