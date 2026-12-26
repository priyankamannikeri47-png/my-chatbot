import crypto from "node:crypto";
import { env, redactSecretFromMessage } from "../../config/env.ts";
import { HttpError } from "../../middleware/errorHandler.ts";
import type {
  ChatMessage,
  Conversation,
  ConversationDetail,
  KnowledgeDocument,
  ReasoningMode,
  UploadedDocumentMetadata,
  UserAccount,
  UserPreferencesRecord,
  UserProfileRecord,
} from "../../types/chat.ts";
import { getMongoDb } from "./mongoClient.ts";
import type { ConversationRepository } from "./types.ts";

function stripMessages(detail: ConversationDetail): Conversation {
  const { messages: _messages, ...summary } = detail;
  return { ...summary };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * MongoDB repository adapter backing AIVO AI collections:
 *   - users
 *   - user_profiles
 *   - user_preferences
 *   - conversations
 *   - messages
 *   - uploaded_documents
 *   - knowledge_documents
 */
export class MongoRepository implements ConversationRepository {
  readonly id = "mongodb" as const;

  private wrapDbError(action: string, err: unknown): never {
    const raw = err instanceof Error ? err.message : "Database operation failed.";
    throw new HttpError(
      503,
      `MongoDB ${action} failed for "${env.mongodbDbName}": ${redactSecretFromMessage(raw)}`,
      "MONGODB_ERROR",
    );
  }

  // 1. User accounts
  async getUserAccount(userId: string): Promise<UserAccount | null> {
    try {
      const db = await getMongoDb();
      const doc = await db
        .collection<UserAccount>("users")
        .findOne({ id: String(userId) }, { projection: { _id: 0 } });
      return doc ?? null;
    } catch (err) {
      this.wrapDbError("getUserAccount", err);
    }
  }

  async getUserAccountByEmail(email: string): Promise<UserAccount | null> {
    try {
      const db = await getMongoDb();
      const doc = await db
        .collection<UserAccount>("users")
        .findOne({ email: String(email).toLowerCase().trim() }, { projection: { _id: 0 } });
      return doc ?? null;
    } catch (err) {
      this.wrapDbError("getUserAccountByEmail", err);
    }
  }

  async upsertUserAccount(account: UserAccount): Promise<UserAccount> {
    try {
      const db = await getMongoDb();
      const clean: UserAccount = {
        id: String(account.id),
        email: String(account.email).toLowerCase().trim(),
        authProvider: account.authProvider === "oauth" ? "oauth" : "local",
        status: account.status === "suspended" ? "suspended" : "active",
        ...(account.passwordHash ? { passwordHash: String(account.passwordHash) } : {}),
        createdAt: account.createdAt,
        updatedAt: account.updatedAt,
        lastLoginAt: account.lastLoginAt,
      };
      await db
        .collection<UserAccount>("users")
        .updateOne({ id: clean.id }, { $set: clean }, { upsert: true });
      return clean;
    } catch (err) {
      this.wrapDbError("upsertUserAccount", err);
    }
  }

  async deleteUserAccountData(userId: string): Promise<void> {
    try {
      const db = await getMongoDb();
      const safeUserId = String(userId);
      const userConvs = await db
        .collection<Conversation>("conversations")
        .find({ userId: safeUserId }, { projection: { id: 1, _id: 0 } })
        .toArray();
      const convIds = userConvs.map((c) => c.id);
      if (convIds.length > 0) {
        await db.collection<ChatMessage>("messages").deleteMany({ conversationId: { $in: convIds } });
      }
      await Promise.all([
        db.collection<Conversation>("conversations").deleteMany({ userId: safeUserId }),
        db.collection<UploadedDocumentMetadata>("uploaded_documents").deleteMany({ userId: safeUserId }),
        db.collection<KnowledgeDocument>("knowledge_documents").deleteMany({ userId: safeUserId }),
        db.collection<UserProfileRecord>("user_profiles").deleteOne({ userId: safeUserId }),
        db.collection<UserPreferencesRecord>("user_preferences").deleteOne({ userId: safeUserId }),
        db.collection<UserAccount>("users").deleteOne({ id: safeUserId }),
      ]);
    } catch (err) {
      this.wrapDbError("deleteUserAccountData", err);
    }
  }

  // 2. User profiles
  async getUserProfile(userId: string): Promise<UserProfileRecord | null> {
    try {
      const db = await getMongoDb();
      const doc = await db
        .collection<UserProfileRecord>("user_profiles")
        .findOne({ userId: String(userId) }, { projection: { _id: 0 } });
      return doc ?? null;
    } catch (err) {
      this.wrapDbError("getUserProfile", err);
    }
  }

  async upsertUserProfile(profile: UserProfileRecord): Promise<UserProfileRecord> {
    try {
      const db = await getMongoDb();
      const clean: UserProfileRecord = {
        userId: String(profile.userId),
        name: String(profile.name).slice(0, 80),
        role: String(profile.role).slice(0, 80),
        bio: String(profile.bio).slice(0, 400),
        accentColor: String(profile.accentColor).slice(0, 20),
        updatedAt: profile.updatedAt,
      };
      await db
        .collection<UserProfileRecord>("user_profiles")
        .updateOne({ userId: clean.userId }, { $set: clean }, { upsert: true });
      return clean;
    } catch (err) {
      this.wrapDbError("upsertUserProfile", err);
    }
  }

  // 3. User preferences
  async getUserPreferences(userId: string): Promise<UserPreferencesRecord | null> {
    try {
      const db = await getMongoDb();
      const doc = await db
        .collection<UserPreferencesRecord>("user_preferences")
        .findOne({ userId: String(userId) }, { projection: { _id: 0 } });
      return doc ?? null;
    } catch (err) {
      this.wrapDbError("getUserPreferences", err);
    }
  }

  async upsertUserPreferences(prefs: UserPreferencesRecord): Promise<UserPreferencesRecord> {
    try {
      const db = await getMongoDb();
      const clean: UserPreferencesRecord = {
        userId: String(prefs.userId),
        theme: prefs.theme === "light" ? "light" : "dark",
        defaultMode: prefs.defaultMode,
        defaultLanguage: prefs.defaultLanguage,
        defaultAnswerLength: prefs.defaultAnswerLength,
        defaultUseKnowledge: Boolean(prefs.defaultUseKnowledge),
        voiceAutoSpeak: Boolean(prefs.voiceAutoSpeak),
        voiceRate: typeof prefs.voiceRate === "number" ? prefs.voiceRate : 1.0,
        voicePitch: typeof prefs.voicePitch === "number" ? prefs.voicePitch : 1.0,
        compactMessages: Boolean(prefs.compactMessages),
        saveChatHistory: prefs.saveChatHistory !== false,
        indexUploadedDocuments: prefs.indexUploadedDocuments !== false,
        updatedAt: prefs.updatedAt,
      };
      await db
        .collection<UserPreferencesRecord>("user_preferences")
        .updateOne({ userId: clean.userId }, { $set: clean }, { upsert: true });
      return clean;
    } catch (err) {
      this.wrapDbError("upsertUserPreferences", err);
    }
  }

  // 4. Chat history
  async listConversations(searchQuery?: string, userId?: string): Promise<Conversation[]> {
    try {
      const db = await getMongoDb();
      const filter: Record<string, unknown> = {};
      if (userId) {
        filter.userId = String(userId);
      }
      const q = searchQuery?.trim();
      if (q) {
        const safeRegex = new RegExp(escapeRegex(q.slice(0, 120)), "i");
        filter.$or = [{ title: safeRegex }, { lastMessagePreview: safeRegex }];
      }

      return await db
        .collection<Conversation>("conversations")
        .find(filter, { projection: { _id: 0 } })
        .sort({ pinned: -1, updatedAt: -1 })
        .limit(200)
        .toArray();
    } catch (err) {
      this.wrapDbError("listConversations", err);
    }
  }

  async getConversation(id: string): Promise<ConversationDetail | null> {
    try {
      const db = await getMongoDb();
      const conv = await db
        .collection<Conversation>("conversations")
        .findOne({ id: String(id) }, { projection: { _id: 0 } });
      if (!conv) return null;

      const messages = await db
        .collection<ChatMessage>("messages")
        .find({ conversationId: conv.id }, { projection: { _id: 0 } })
        .sort({ createdAt: 1 })
        .toArray();

      return { ...conv, messages };
    } catch (err) {
      this.wrapDbError("getConversation", err);
    }
  }

  async createConversation(input?: {
    id?: string;
    userId?: string;
    title?: string;
    mode?: ReasoningMode;
  }): Promise<ConversationDetail> {
    try {
      const db = await getMongoDb();
      const now = new Date().toISOString();
      const conv: Conversation = {
        id: input?.id ? String(input.id) : `conv_${crypto.randomUUID()}`,
        ...(input?.userId ? { userId: String(input.userId) } : {}),
        title: input?.title?.trim() || "New conversation",
        mode: input?.mode || "balanced",
        pinned: false,
        createdAt: now,
        updatedAt: now,
        messageCount: 0,
        lastMessagePreview: "",
      };
      await db.collection<Conversation>("conversations").insertOne({ ...conv });
      return { ...conv, messages: [] };
    } catch (err) {
      this.wrapDbError("createConversation", err);
    }
  }

  async updateConversation(
    id: string,
    patch: Partial<Pick<Conversation, "title" | "mode" | "pinned" | "providerSessionId">>,
  ): Promise<Conversation | null> {
    try {
      const db = await getMongoDb();
      const $set: Record<string, unknown> = { updatedAt: new Date().toISOString() };
      if (typeof patch.title === "string" && patch.title.trim()) {
        $set.title = patch.title.trim().slice(0, 120);
      }
      if (patch.mode) $set.mode = patch.mode;
      if (typeof patch.pinned === "boolean") $set.pinned = patch.pinned;
      if (patch.providerSessionId !== undefined) {
        $set.providerSessionId = patch.providerSessionId;
      }

      const updated = await db
        .collection<Conversation>("conversations")
        .findOneAndUpdate(
          { id: String(id) },
          { $set },
          { returnDocument: "after", projection: { _id: 0 } },
        );
      return updated ?? null;
    } catch (err) {
      this.wrapDbError("updateConversation", err);
    }
  }

  async deleteConversation(id: string): Promise<boolean> {
    try {
      const db = await getMongoDb();
      const safeId = String(id);
      const res = await db.collection<Conversation>("conversations").deleteOne({ id: safeId });
      await db.collection<ChatMessage>("messages").deleteMany({ conversationId: safeId });
      return res.deletedCount > 0;
    } catch (err) {
      this.wrapDbError("deleteConversation", err);
    }
  }

  async deleteAllConversations(userId: string): Promise<number> {
    try {
      const db = await getMongoDb();
      const safeUserId = String(userId);
      const convs = await db
        .collection<Conversation>("conversations")
        .find({ userId: safeUserId }, { projection: { id: 1, _id: 0 } })
        .toArray();
      const ids = convs.map((c) => c.id);
      if (ids.length === 0) return 0;
      await db.collection<ChatMessage>("messages").deleteMany({ conversationId: { $in: ids } });
      const res = await db
        .collection<Conversation>("conversations")
        .deleteMany({ userId: safeUserId });
      return res.deletedCount;
    } catch (err) {
      this.wrapDbError("deleteAllConversations", err);
    }
  }

  async exportConversations(userId: string): Promise<ConversationDetail[]> {
    try {
      const db = await getMongoDb();
      const safeUserId = String(userId);
      const convs = await db
        .collection<Conversation>("conversations")
        .find({ userId: safeUserId }, { projection: { _id: 0 } })
        .sort({ updatedAt: -1 })
        .limit(200)
        .toArray();
      const details: ConversationDetail[] = [];
      for (const conv of convs) {
        const messages = await db
          .collection<ChatMessage>("messages")
          .find({ conversationId: conv.id }, { projection: { _id: 0 } })
          .sort({ createdAt: 1 })
          .toArray();
        details.push({ ...conv, messages });
      }
      return details;
    } catch (err) {
      this.wrapDbError("exportConversations", err);
    }
  }

  async syncConversation(conversation: ConversationDetail): Promise<ConversationDetail> {
    try {
      const db = await getMongoDb();
      const safeId = String(conversation.id);
      const sanitizedMessages: ChatMessage[] = conversation.messages.map((m) => ({
        ...m,
        id: String(m.id),
        conversationId: safeId,
      }));
      const last = sanitizedMessages[sanitizedMessages.length - 1];
      const summary: Conversation = {
        ...stripMessages(conversation),
        id: safeId,
        messageCount: sanitizedMessages.length,
        lastMessagePreview: last
          ? last.content.replace(/\s+/g, " ").trim().slice(0, 110)
          : "",
      };

      await db
        .collection<Conversation>("conversations")
        .updateOne({ id: safeId }, { $set: summary }, { upsert: true });

      await db.collection<ChatMessage>("messages").deleteMany({ conversationId: safeId });
      if (sanitizedMessages.length > 0) {
        await db.collection<ChatMessage>("messages").insertMany(sanitizedMessages);
      }

      return { ...summary, messages: sanitizedMessages };
    } catch (err) {
      this.wrapDbError("syncConversation", err);
    }
  }

  // 5. Messages
  async appendMessage(
    conversationId: string,
    message: Omit<ChatMessage, "conversationId">,
  ): Promise<ChatMessage> {
    try {
      const db = await getMongoDb();
      const safeConvId = String(conversationId);
      const existing = await db
        .collection<Conversation>("conversations")
        .findOne({ id: safeConvId });
      if (!existing) {
        await this.createConversation({ id: safeConvId });
      }

      const stored: ChatMessage = {
        ...message,
        id: String(message.id),
        conversationId: safeConvId,
      };
      await db.collection<ChatMessage>("messages").insertOne({ ...stored });

      const count = await db
        .collection<ChatMessage>("messages")
        .countDocuments({ conversationId: safeConvId });

      await db.collection<Conversation>("conversations").updateOne(
        { id: safeConvId },
        {
          $set: {
            messageCount: count,
            lastMessagePreview: stored.content.replace(/\s+/g, " ").trim().slice(0, 110),
            updatedAt: stored.createdAt,
          },
        },
      );
      return stored;
    } catch (err) {
      this.wrapDbError("appendMessage", err);
    }
  }

  async replaceMessagesFrom(
    conversationId: string,
    keepBeforeMessageId: string,
  ): Promise<ConversationDetail | null> {
    try {
      const detail = await this.getConversation(conversationId);
      if (!detail) return null;
      const idx = detail.messages.findIndex((m) => m.id === keepBeforeMessageId);
      if (idx === -1) return null;

      const kept = detail.messages.slice(0, idx);
      const last = kept[kept.length - 1];
      const db = await getMongoDb();

      await db
        .collection<ChatMessage>("messages")
        .deleteMany({ conversationId: detail.id });
      if (kept.length > 0) {
        await db.collection<ChatMessage>("messages").insertMany(kept);
      }

      const updatedAt = new Date().toISOString();
      const lastMessagePreview = last
        ? last.content.replace(/\s+/g, " ").trim().slice(0, 110)
        : "";
      await db.collection<Conversation>("conversations").updateOne(
        { id: detail.id },
        {
          $set: {
            messageCount: kept.length,
            lastMessagePreview,
            updatedAt,
          },
          $unset: { providerSessionId: "" },
        },
      );

      return {
        ...detail,
        messages: kept,
        messageCount: kept.length,
        lastMessagePreview,
        providerSessionId: undefined,
        updatedAt,
      };
    } catch (err) {
      this.wrapDbError("replaceMessagesFrom", err);
    }
  }

  async deleteMessage(
    conversationId: string,
    messageId: string,
  ): Promise<ConversationDetail | null> {
    try {
      const db = await getMongoDb();
      const safeConvId = String(conversationId);
      const del = await db
        .collection<ChatMessage>("messages")
        .deleteOne({ conversationId: safeConvId, id: String(messageId) });
      if (del.deletedCount === 0) return null;

      const remaining = await db
        .collection<ChatMessage>("messages")
        .find({ conversationId: safeConvId }, { projection: { _id: 0 } })
        .sort({ createdAt: 1 })
        .toArray();
      const last = remaining[remaining.length - 1];
      const lastMessagePreview = last
        ? last.content.replace(/\s+/g, " ").trim().slice(0, 110)
        : "";
      const updatedAt = new Date().toISOString();

      await db.collection<Conversation>("conversations").updateOne(
        { id: safeConvId },
        {
          $set: {
            messageCount: remaining.length,
            lastMessagePreview,
            updatedAt,
          },
          $unset: { providerSessionId: "" },
        },
      );

      const conv = await db
        .collection<Conversation>("conversations")
        .findOne({ id: safeConvId }, { projection: { _id: 0 } });
      if (!conv) return null;
      return { ...conv, messages: remaining };
    } catch (err) {
      this.wrapDbError("deleteMessage", err);
    }
  }

  // 6. Uploaded document metadata & knowledge base notes
  async listUploadedDocuments(userId?: string): Promise<UploadedDocumentMetadata[]> {
    try {
      const db = await getMongoDb();
      const filter = userId ? { userId: String(userId) } : {};
      return await db
        .collection<UploadedDocumentMetadata>("uploaded_documents")
        .find(filter, { projection: { _id: 0 } })
        .sort({ updatedAt: -1 })
        .limit(200)
        .toArray();
    } catch (err) {
      this.wrapDbError("listUploadedDocuments", err);
    }
  }

  async saveUploadedDocumentMetadata(
    meta: UploadedDocumentMetadata,
  ): Promise<UploadedDocumentMetadata> {
    try {
      const db = await getMongoDb();
      const clean: UploadedDocumentMetadata = {
        ...meta,
        id: String(meta.id),
        userId: String(meta.userId),
      };
      await db
        .collection<UploadedDocumentMetadata>("uploaded_documents")
        .updateOne({ id: clean.id }, { $set: clean }, { upsert: true });
      return clean;
    } catch (err) {
      this.wrapDbError("saveUploadedDocumentMetadata", err);
    }
  }

  async deleteUploadedDocumentMetadata(id: string): Promise<boolean> {
    try {
      const db = await getMongoDb();
      const res = await db
        .collection<UploadedDocumentMetadata>("uploaded_documents")
        .deleteOne({ id: String(id) });
      return res.deletedCount > 0;
    } catch (err) {
      this.wrapDbError("deleteUploadedDocumentMetadata", err);
    }
  }

  async listDocuments(userId?: string): Promise<KnowledgeDocument[]> {
    try {
      const db = await getMongoDb();
      const filter = userId
        ? { $or: [{ userId: { $exists: false } }, { userId: String(userId) }] }
        : { userId: { $exists: false } };
      return await db
        .collection<KnowledgeDocument>("knowledge_documents")
        .find(filter, { projection: { _id: 0 } })
        .sort({ updatedAt: -1 })
        .toArray();
    } catch (err) {
      this.wrapDbError("listDocuments", err);
    }
  }

  async getDocument(id: string): Promise<KnowledgeDocument | null> {
    try {
      const db = await getMongoDb();
      const doc = await db
        .collection<KnowledgeDocument>("knowledge_documents")
        .findOne({ id: String(id) }, { projection: { _id: 0 } });
      return doc ?? null;
    } catch (err) {
      this.wrapDbError("getDocument", err);
    }
  }

  async upsertDocument(doc: KnowledgeDocument): Promise<KnowledgeDocument> {
    try {
      const db = await getMongoDb();
      const clean = { ...doc, id: String(doc.id) };
      await db
        .collection<KnowledgeDocument>("knowledge_documents")
        .updateOne({ id: clean.id }, { $set: clean }, { upsert: true });
      return clean;
    } catch (err) {
      this.wrapDbError("upsertDocument", err);
    }
  }

  async deleteDocument(id: string): Promise<boolean> {
    try {
      const db = await getMongoDb();
      const res = await db
        .collection<KnowledgeDocument>("knowledge_documents")
        .deleteOne({ id: String(id) });
      return res.deletedCount > 0;
    } catch (err) {
      this.wrapDbError("deleteDocument", err);
    }
  }
}
