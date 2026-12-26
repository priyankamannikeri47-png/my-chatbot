import { Router } from "express";
import { HttpError } from "../middleware/errorHandler.ts";
import { optionalAuth, requireAuth } from "../middleware/requireAuth.ts";
import {
  assertNonEmptyString,
  assertValidId,
  parseReasoningMode,
} from "../middleware/validateRequest.ts";
import { databaseService } from "../services/databaseService.ts";
import { ragService } from "../services/ragService.ts";

export const integrationsRouter = Router();

const VALID_THEMES = new Set(["light", "dark"]);
const VALID_LANGS = new Set(["en", "kn", "hi"]);
const VALID_LENGTHS = new Set(["short", "detailed"]);

// Inspect honest MongoDB & Pinecone connection status + dev-mode status
integrationsRouter.get("/status", optionalAuth, async (req, res, next) => {
  try {
    const mongodb = databaseService.getConnectionStatus();
    const pinecone = ragService.getStatus();
    const uploadedDocuments = req.authUser
      ? await databaseService.listUploadedDocuments(req.authUser.id)
      : [];

    res.json({
      developmentModeActive: !mongodb.connected || !pinecone.connected,
      mongodb,
      pinecone,
      stats: {
        uploadedDocumentMetadataCount: uploadedDocuments.length,
      },
      setupInstructions: {
        mongodb: [
          "Create a MongoDB Atlas cluster or local MongoDB server.",
          "Set MONGODB_URI and MONGODB_DB_NAME=aivo_ai in your server environment (Settings > Secrets).",
          "Set DB_PROVIDER=mongodb to route accounts, profiles, chat history, messages, uploaded document metadata, and preferences to MongoDB.",
          "Click 'Test MongoDB Connection' to verify connectivity and automatically initialize collection indexes.",
        ],
        pinecone: [
          "Create a Pinecone serverless index matching your embedding dimension (e.g., 3072 for gemini-embedding-2 default or 1536 with EMBEDDING_DIMENSIONS=1536 / OpenAI text-embedding-3-small).",
          "Set PINECONE_API_KEY, PINECONE_INDEX, and optional PINECONE_NAMESPACE in server environment secrets.",
          "Ensure GEMINI_API_KEY or OPENAI_API_KEY is available for server-side vector embeddings.",
          "Set VECTOR_PROVIDER=pinecone and click 'Test Pinecone Index' to verify index stats and enable live semantic RAG.",
        ],
      },
    });
  } catch (err) {
    next(err);
  }
});

// Live connection test for MongoDB (uses server-side process.env.MONGODB_URI only)
integrationsRouter.post("/mongodb/test", async (_req, res, next) => {
  try {
    const result = await databaseService.testConnection();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Live connection test for Pinecone (uses server-side process.env.PINECONE_API_KEY only)
integrationsRouter.post("/pinecone/test", async (_req, res, next) => {
  try {
    const result = await ragService.testConnection();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Retrieval-Augmented Generation (RAG) endpoint using Pinecone (when connected) or dev keyword index
integrationsRouter.post("/rag/query", requireAuth, async (req, res, next) => {
  try {
    const query = assertNonEmptyString(req.body?.query, "RAG query", 2000);
    const rawTopK = Number(req.body?.topK);
    const topK = Number.isInteger(rawTopK) && rawTopK >= 1 && rawTopK <= 8 ? rawTopK : 4;
    const result = await ragService.answerWithRag(query, topK, req.authUser!.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// List uploaded document metadata stored in active DB (MongoDB or dev memory store) — strictly scoped to authenticated user
integrationsRouter.get("/documents/metadata", requireAuth, async (req, res, next) => {
  try {
    const documents = await databaseService.listUploadedDocuments(req.authUser!.id);
    res.json({
      store: databaseService.getActiveStoreId(),
      documents,
    });
  } catch (err) {
    next(err);
  }
});

// Fetch user account, profile, and preferences from active repository — only for authenticated owner
integrationsRouter.get("/user/:userId", requireAuth, async (req, res, next) => {
  try {
    const userId = assertValidId(req.params.userId, "userId");
    if (userId !== req.authUser!.id) {
      throw new HttpError(403, "You can only access your own account data.", "FORBIDDEN");
    }
    const [account, profile, preferences] = await Promise.all([
      databaseService.getUserAccount(userId),
      databaseService.getUserProfile(userId),
      databaseService.getUserPreferences(userId),
    ]);
    res.json({
      store: databaseService.getActiveStoreId(),
      account,
      profile,
      preferences,
    });
  } catch (err) {
    next(err);
  }
});

// Sync user profile and preferences to active repository — only for authenticated owner
integrationsRouter.put("/user/:userId", requireAuth, async (req, res, next) => {
  try {
    const userId = assertValidId(req.params.userId, "userId");
    if (userId !== req.authUser!.id) {
      throw new HttpError(403, "You can only update your own account data.", "FORBIDDEN");
    }
    const body = (req.body || {}) as Record<string, unknown>;

    let account = null;
    if (body.account && typeof body.account === "object") {
      const rawAcc = body.account as Record<string, unknown>;
      const email = assertNonEmptyString(rawAcc.email, "Email", 160);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new HttpError(400, "Please provide a valid email address.", "INVALID_EMAIL");
      }
      account = await databaseService.syncUserAccount({
        id: userId,
        email,
        authProvider: rawAcc.authProvider === "oauth" ? "oauth" : "local",
      });
    }

    let profile = null;
    if (body.profile && typeof body.profile === "object") {
      const rawProf = body.profile as Record<string, unknown>;
      profile = await databaseService.saveUserProfile({
        userId,
        name: assertNonEmptyString(rawProf.name, "Name", 80),
        role: typeof rawProf.role === "string" ? rawProf.role.trim().slice(0, 80) : "",
        bio: typeof rawProf.bio === "string" ? rawProf.bio.trim().slice(0, 400) : "",
        accentColor:
          typeof rawProf.accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(rawProf.accentColor.trim())
            ? rawProf.accentColor.trim()
            : "#4F6EF7",
      });
    }

    let preferences = null;
    if (body.preferences && typeof body.preferences === "object") {
      const rawPrefs = body.preferences as Record<string, unknown>;
      const theme =
        typeof rawPrefs.theme === "string" && VALID_THEMES.has(rawPrefs.theme)
          ? (rawPrefs.theme as "light" | "dark")
          : "dark";
      const defaultLanguage =
        typeof rawPrefs.defaultLanguage === "string" && VALID_LANGS.has(rawPrefs.defaultLanguage)
          ? (rawPrefs.defaultLanguage as "en" | "kn" | "hi")
          : "en";
      const defaultAnswerLength =
        typeof rawPrefs.defaultAnswerLength === "string" &&
        VALID_LENGTHS.has(rawPrefs.defaultAnswerLength)
          ? (rawPrefs.defaultAnswerLength as "short" | "detailed")
          : "detailed";

      preferences = await databaseService.saveUserPreferences({
        userId,
        theme,
        defaultMode: parseReasoningMode(rawPrefs.defaultMode, "balanced"),
        defaultLanguage,
        defaultAnswerLength,
        defaultUseKnowledge: Boolean(rawPrefs.defaultUseKnowledge ?? true),
        voiceAutoSpeak: Boolean(rawPrefs.voiceAutoSpeak ?? true),
        voiceRate: typeof rawPrefs.voiceRate === "number" ? rawPrefs.voiceRate : 1.0,
        voicePitch: typeof rawPrefs.voicePitch === "number" ? rawPrefs.voicePitch : 1.0,
        compactMessages: Boolean(rawPrefs.compactMessages ?? false),
        saveChatHistory: rawPrefs.saveChatHistory !== false,
        indexUploadedDocuments: rawPrefs.indexUploadedDocuments !== false,
      });
    }

    res.json({
      store: databaseService.getActiveStoreId(),
      account,
      profile,
      preferences,
    });
  } catch (err) {
    next(err);
  }
});
